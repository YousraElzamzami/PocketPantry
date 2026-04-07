"""
Ingredient Graph-Based Recipe Recommendation Algorithm

This module implements a graph-based approach to recipe recommendations where:
- Nodes represent ingredients
- Edges represent co-occurrence in recipes (weighted by frequency)
- Enables ingredient substitution suggestions
- Allows flexible recipe matching even with missing ingredients
"""

from collections import defaultdict
from typing import Dict, List, Tuple, Set, Optional
from sqlalchemy.orm import Session
from db import models
import logging

logger = logging.getLogger(__name__)


class IngredientGraph:
    """
    Graph data structure for ingredient relationships
    """
    
    def __init__(self):
        # ingredient_id -> {other_ingredient_id: co-occurrence_count}
        self.graph: Dict[int, Dict[int, int]] = defaultdict(lambda: defaultdict(int))
        self.ingredient_names: Dict[int, str] = {}
        self.recipe_count = 0
        
    def build_from_recipes(self, recipes: List[models.Recipe]):
        """
        Build ingredient similarity graph by analyzing recipe co-occurrences
        
        Complexity: O(R × I²) where R = recipes, I = avg ingredients per recipe
        """
        logger.info(f"Building ingredient graph from {len(recipes)} recipes")
        self.recipe_count = len(recipes)
        
        for recipe in recipes:
            if not recipe.extended_ingredients:
                continue
                
            ingredients = recipe.extended_ingredients
            
            # Extract ingredient IDs and names
            ing_ids = []
            for ing in ingredients:
                if isinstance(ing, dict) and 'id' in ing:
                    ing_id = ing['id']
                    ing_ids.append(ing_id)
                    
                    # Store ingredient name for later reference
                    if ing_id not in self.ingredient_names and 'name' in ing:
                        self.ingredient_names[ing_id] = ing['name']
            
            # Build co-occurrence matrix
            for i in range(len(ing_ids)):
                for j in range(i + 1, len(ing_ids)):
                    ing1, ing2 = ing_ids[i], ing_ids[j]
                    
                    # Increment co-occurrence count (symmetric)
                    self.graph[ing1][ing2] += 1
                    self.graph[ing2][ing1] += 1
        
        logger.info(f"Graph built with {len(self.graph)} ingredient nodes")
        
    def get_similar_ingredients(
        self, 
        ingredient_id: int, 
        top_k: int = 5
    ) -> List[Tuple[int, int]]:
        """
        Get ingredients most similar to the given ingredient
        
        Returns: List of (ingredient_id, similarity_score) tuples
        Complexity: O(N log N) where N = connected ingredients
        """
        if ingredient_id not in self.graph:
            return []
        
        similar = self.graph[ingredient_id].items()
        # Sort by co-occurrence count (descending)
        sorted_similar = sorted(similar, key=lambda x: x[1], reverse=True)
        
        return sorted_similar[:top_k]
    
    def find_substitutes(
        self,
        missing_ingredient_id: int,
        available_ingredients: Set[int],
        top_k: int = 3
    ) -> List[Tuple[int, int, str]]:
        """
        Find available ingredients that could substitute for missing ingredient
        
        Returns: List of (ingredient_id, similarity_score, ingredient_name) tuples
        Complexity: O(N log N) where N = similar ingredients
        """
        similar_ingredients = self.get_similar_ingredients(
            missing_ingredient_id, 
            top_k=20  # Get more candidates to filter
        )
        
        # Filter to only available ingredients
        viable_substitutes = []
        for ing_id, similarity in similar_ingredients:
            if ing_id in available_ingredients:
                ing_name = self.ingredient_names.get(ing_id, f"Ingredient {ing_id}")
                viable_substitutes.append((ing_id, similarity, ing_name))
                
                if len(viable_substitutes) >= top_k:
                    break
        
        return viable_substitutes
    
    def calculate_ingredient_centrality(self, ingredient_id: int) -> float:
        """
        Calculate how "central" an ingredient is in the graph
        (similar to PageRank - ingredients that connect to many others are more important)
        
        Returns: Centrality score (0-1)
        """
        if ingredient_id not in self.graph:
            return 0.0
        
        # Number of unique ingredients this connects to
        connections = len(self.graph[ingredient_id])
        
        # Total co-occurrence count
        total_cooccurrence = sum(self.graph[ingredient_id].values())
        
        # Normalize by recipe count
        if self.recipe_count == 0:
            return 0.0
            
        centrality = (connections * 0.5 + total_cooccurrence * 0.5) / self.recipe_count
        
        return min(centrality, 1.0)  # Cap at 1.0


def flexible_recipe_match(
    recipe: models.Recipe,
    pantry_ingredient_ids: Set[int],
    graph: IngredientGraph,
    max_substitutions: int = 2
) -> Tuple[Optional[models.Recipe], float, List[Dict]]:
    """
    Match recipe against pantry with flexible ingredient substitutions
    
    Args:
        recipe: Recipe to match
        pantry_ingredient_ids: Set of ingredient IDs in user's pantry
        graph: Built ingredient graph
        max_substitutions: Maximum number of ingredients that can be substituted
    
    Returns:
        (recipe, quality_score, substitution_list) or (None, 0, []) if no match
        
    Complexity: O(I × S) where I = ingredients, S = substitution search
    """
    if not recipe.extended_ingredients:
        return None, 0.0, []
    
    # Extract recipe ingredient IDs
    recipe_ing_ids = []
    recipe_ing_map = {}
    for ing in recipe.extended_ingredients:
        if isinstance(ing, dict) and 'id' in ing:
            ing_id = ing['id']
            recipe_ing_ids.append(ing_id)
            recipe_ing_map[ing_id] = ing.get('name', f"Ingredient {ing_id}")
    
    # Find missing ingredients
    missing_ingredients = [
        ing_id for ing_id in recipe_ing_ids 
        if ing_id not in pantry_ingredient_ids
    ]
    
    # Too many missing ingredients?
    if len(missing_ingredients) > max_substitutions:
        return None, 0.0, []
    
    # Perfect match - no substitutions needed
    if len(missing_ingredients) == 0:
        return recipe, 100.0, []
    
    # Try to find substitutes for each missing ingredient
    substitution_quality = 0.0
    substitutions = []
    
    for missing_id in missing_ingredients:
        substitutes = graph.find_substitutes(
            missing_id, 
            pantry_ingredient_ids,
            top_k=1
        )
        
        if not substitutes:
            # Can't substitute this ingredient - recipe not viable
            return None, 0.0, []
        
        # Use best substitute
        sub_id, similarity, sub_name = substitutes[0]
        substitution_quality += similarity
        
        substitutions.append({
            'original_id': missing_id,
            'original_name': recipe_ing_map.get(missing_id, f"Ingredient {missing_id}"),
            'substitute_id': sub_id,
            'substitute_name': sub_name,
            'confidence': min(similarity / 20.0, 1.0)  # Normalize to 0-1
        })
    
    # Calculate overall quality score
    # Higher similarity scores = better substitutions
    avg_substitution_quality = substitution_quality / len(missing_ingredients) if missing_ingredients else 0
    
    # Penalize recipes with more substitutions
    substitution_penalty = (max_substitutions - len(missing_ingredients)) / max_substitutions
    
    quality_score = (avg_substitution_quality * 0.7 + substitution_penalty * 30)
    
    return recipe, quality_score, substitutions


def calculate_recipe_importance(recipe: models.Recipe, graph: IngredientGraph) -> float:
    """
    Calculate recipe importance based on ingredient centrality
    Recipes using "hub" ingredients are more versatile
    
    Complexity: O(I) where I = ingredients in recipe
    """
    if not recipe.extended_ingredients:
        return 0.0
    
    total_centrality = 0.0
    count = 0
    
    for ing in recipe.extended_ingredients:
        if isinstance(ing, dict) and 'id' in ing:
            centrality = graph.calculate_ingredient_centrality(ing['id'])
            total_centrality += centrality
            count += 1
    
    return total_centrality / count if count > 0 else 0.0


async def graph_based_recommendations(
    db: Session,
    user_id: int,
    limit: int = 10,
    max_substitutions: int = 2
) -> List[Dict]:
    """
    Generate recipe recommendations using graph-based ingredient analysis
    
    This algorithm:
    1. Builds ingredient co-occurrence graph from all recipes
    2. Finds recipes that match user's pantry (with substitutions allowed)
    3. Scores recipes based on substitution quality, importance, and urgency
    4. Returns top recommendations with substitution suggestions
    
    Complexity: O(R × I² + R × I × S) where:
        R = total recipes
        I = avg ingredients per recipe
        S = substitution search depth
    """
    logger.info(f"Generating graph-based recommendations for user {user_id}")
    
    # 1. Build ingredient graph from all recipes
    all_recipes = db.query(models.Recipe).all()
    graph = IngredientGraph()
    graph.build_from_recipes(all_recipes)
    
    # 2. Get user's pantry
    pantry_items = db.query(models.PantryItem).filter(
        models.PantryItem.user_id == user_id
    ).all()
    
    pantry_ingredient_ids = set()
    for item in pantry_items:
        if item.store_item and item.store_item.spoonacular_id:
            pantry_ingredient_ids.add(item.store_item.spoonacular_id)
    
    logger.info(f"User has {len(pantry_ingredient_ids)} unique ingredients in pantry")
    
    # 3. Get user's already cooked recipes to exclude
    from sqlalchemy import desc
    cooked_events = db.query(models.CookedRecipeEvent.recipe_id).filter(
        models.CookedRecipeEvent.user_id == user_id
    ).all()
    cooked_ids = set(r[0] for r in cooked_events)
    
    # 4. Score each recipe
    scored_recipes = []
    
    for recipe in all_recipes:
        # Skip already cooked recipes
        if recipe.recipe_id in cooked_ids:
            continue
        
        # Try flexible matching with substitutions
        matched_recipe, substitution_score, substitutions = flexible_recipe_match(
            recipe,
            pantry_ingredient_ids,
            graph,
            max_substitutions=max_substitutions
        )
        
        if not matched_recipe:
            continue
        
        # Calculate additional scoring factors
        importance = calculate_recipe_importance(recipe, graph)
        
        # Get expiration urgency from pantry items
        expiration_urgency = 0.0
        if recipe.extended_ingredients:
            from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function
            pantry_scores = ingredient_evaluation_function(db, user_id)
            pantry_score_map = {item['item_id']: item['score'] for item in pantry_scores}
            
            for ing in recipe.extended_ingredients:
                if isinstance(ing, dict) and 'id' in ing:
                    expiration_urgency += pantry_score_map.get(ing['id'], 0)
        
        # Combined score
        total_score = (
            substitution_score * 0.4 +      # How good are substitutions?
            importance * 30.0 +              # How versatile is recipe?
            expiration_urgency * 0.3         # How urgent are ingredients?
        )
        
        scored_recipes.append({
            'recipe': recipe,
            'score': total_score,
            'substitutions': substitutions,
            'has_substitutions': len(substitutions) > 0,
            'importance': importance,
            'expiration_urgency': expiration_urgency
        })
    
    # 5. Sort by score and return top N
    scored_recipes.sort(key=lambda x: x['score'], reverse=True)
    
    logger.info(f"Found {len(scored_recipes)} viable recipes, returning top {limit}")
    
    return scored_recipes[:limit]
