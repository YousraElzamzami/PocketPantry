"""
Hybrid Multi-Criteria Recipe Recommendation Algorithm

This module implements the unified recommendation system described in RECOMMENDATION_ARCHITECTURE.md:
    Score(recipe) = 0.40 × ExpirationUrgency(recipe)
                  + 0.35 × IngredientCoverage(recipe)
                  + 0.25 × CuisineHistoryMatch(recipe)

Key design decisions:
- History match uses positional ranking (not binary) to preserve ordering information
- Expiration urgency uses normalized sum to prevent recipe-size bias
- All components normalized to [0, 1] using min-max scaling
- Output format anchored to ingredientGraph module's structure
"""

from typing import List, Dict, Set, Optional, Tuple
from sqlalchemy.orm import Session
from db import models
import logging
import os
import httpx

from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function
from pocketPantryAlgs.historyRecommender import recommend_from_cook_history
from pocketPantryAlgs.ingredientGraph import (
    IngredientGraph,
    flexible_recipe_match,
    calculate_recipe_importance
)

logger = logging.getLogger(__name__)

SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")


def min_max_normalize(scores: List[float]) -> List[float]:
    """
    Normalize scores to [0, 1] range using min-max scaling.
    
    Args:
        scores: List of raw scores
        
    Returns:
        List of normalized scores in [0, 1] range
    """
    if not scores:
        return []
    
    min_score = min(scores)
    max_score = max(scores)
    
    # Handle edge case where all scores are identical
    if max_score == min_score:
        return [0.5] * len(scores)
    
    return [(s - min_score) / (max_score - min_score) for s in scores]


def calculate_expiration_urgency_score(
    recipe: models.Recipe,
    pantry_scores: Dict[int, float]
) -> float:
    """
    Calculate expiration urgency score for a recipe.
    
    Uses normalized sum: sums urgency scores of matching ingredients,
    then divides by ingredient count to prevent recipe-size bias.
    
    Args:
        recipe: Recipe model
        pantry_scores: Map of ingredient_id -> urgency_score
        
    Returns:
        Raw urgency score (will be normalized later across all recipes)
    """
    if not recipe.extended_ingredients:
        return 0.0
    
    total_urgency = 0.0
    matching_count = 0
    
    for ing in recipe.extended_ingredients:
        if isinstance(ing, dict) and 'id' in ing:
            ing_id = ing['id']
            if ing_id in pantry_scores:
                total_urgency += pantry_scores[ing_id]
                matching_count += 1
    
    # Normalize by number of ingredients in recipe to prevent size bias
    ingredient_count = len(recipe.extended_ingredients)
    if ingredient_count == 0:
        return 0.0
    
    # Return average urgency per ingredient
    return total_urgency / ingredient_count


def calculate_history_match_score(
    recipe_id: int,
    history_recipe_ids: List[int]
) -> float:
    """
    Calculate cuisine history match score using positional ranking.
    
    Preserves ranking information from history recommender:
    - Rank 1 of N → score closer to 1.0
    - Rank N of N → score closer to 0.0
    - Not in list → score = 0.0
    
    Args:
        recipe_id: Recipe ID to score
        history_recipe_ids: Ordered list of history-recommended recipe IDs
        
    Returns:
        Positional score in [0, 1] range
    """
    if not history_recipe_ids or recipe_id not in history_recipe_ids:
        return 0.0
    
    # Find position (0-indexed)
    rank = history_recipe_ids.index(recipe_id)
    total = len(history_recipe_ids)
    
    # Convert to score: earlier positions get higher scores
    # rank=0 → score=1.0, rank=N-1 → score≈0.0
    return 1.0 - (rank / total)


def calculate_favorites_match_score(
    recipe: models.Recipe,
    favorite_recipes: List[models.Recipe]
) -> float:
    """
    Calculate favorites match score based on cuisine and diet similarity to liked recipes.
    
    Scores recipes based on how similar they are to the user's favorited recipes:
    - Matches cuisines from favorites
    - Matches diets from favorites
    - Higher score for more overlapping characteristics
    
    Args:
        recipe: Recipe to score
        favorite_recipes: List of user's favorited recipes
        
    Returns:
        Similarity score in [0, 1] range
    """
    if not favorite_recipes:
        return 0.0
    
    # Extract cuisines and diets from favorites
    favorite_cuisines = set()
    favorite_diets = set()
    
    for fav in favorite_recipes:
        if fav.cuisines:
            favorite_cuisines.update(c.lower() for c in fav.cuisines)
        if fav.diets:
            favorite_diets.update(d.lower() for d in fav.diets)
    
    # Score current recipe based on overlap
    score = 0.0
    matches = 0
    total_checks = 0
    
    # Check cuisine overlap (60% weight)
    if favorite_cuisines and recipe.cuisines:
        recipe_cuisines = set(c.lower() for c in recipe.cuisines)
        cuisine_overlap = len(recipe_cuisines & favorite_cuisines)
        if cuisine_overlap > 0:
            matches += cuisine_overlap
        total_checks += 1
    
    # Check diet overlap (40% weight)
    if favorite_diets and recipe.diets:
        recipe_diets = set(d.lower() for d in recipe.diets)
        diet_overlap = len(recipe_diets & favorite_diets)
        if diet_overlap > 0:
            matches += diet_overlap * 0.67  # Slightly lower weight
        total_checks += 1
    
    if total_checks == 0:
        return 0.0
    
    # Normalize to [0, 1]
    # More matches = higher score
    max_possible = len(favorite_cuisines) + len(favorite_diets)
    if max_possible > 0:
        score = min(1.0, matches / max_possible * 2)  # Scale up for better distribution
    
    return score


async def fetch_recipes_by_ingredient(
    ingredient_id: int,
    ingredient_name: str,
    db: Session,
    limit: int = 5
) -> List[models.Recipe]:
    """
    Fetch recipes from Spoonacular API that use a specific ingredient.
    Stores fetched recipes in the database for future use.
    
    Args:
        ingredient_id: Spoonacular ingredient ID
        ingredient_name: Name of the ingredient (for logging)
        db: Database session
        limit: Number of recipes to fetch
        
    Returns:
        List of Recipe objects fetched and stored in DB
    """
    if not SPOONACULAR_API_KEY:
        logger.warning("SPOONACULAR_API_KEY not set, cannot fetch recipes by ingredient")
        return []
    
    logger.info(f"Fetching recipes for niche ingredient: {ingredient_name} (ID: {ingredient_id})")
    
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            # Use findByIngredients endpoint
            response = await client.get(
                "https://api.spoonacular.com/recipes/findByIngredients",
                params={
                    "ingredients": ingredient_id,
                    "number": limit,
                    "ranking": 2,  # Maximize used ingredients
                    "apiKey": SPOONACULAR_API_KEY
                }
            )
            
            if response.status_code != 200:
                logger.error(f"Spoonacular API error for ingredient {ingredient_id}: {response.status_code}")
                return []
            
            results = response.json()
            logger.info(f"Found {len(results)} recipes for ingredient {ingredient_name}")
            
            # If no results by ID, try searching by name as fallback
            if len(results) == 0 and ingredient_name:
                logger.info(f"No recipes found by ID, trying search by name: {ingredient_name}")
                # Try complexSearch with the ingredient name
                search_response = await client.get(
                    "https://api.spoonacular.com/recipes/complexSearch",
                    params={
                        "query": ingredient_name,
                        "number": limit,
                        "addRecipeInformation": True,
                        "apiKey": SPOONACULAR_API_KEY
                    }
                )
                
                if search_response.status_code == 200:
                    search_data = search_response.json()
                    search_results = search_data.get('results', [])
                    logger.info(f"Found {len(search_results)} recipes by name search")
                    # Convert to same format as findByIngredients
                    results = [{"id": r.get("id"), "title": r.get("title")} for r in search_results]
            
            # Fetch full recipe details and store in DB
            fetched_recipes = []
            for recipe_summary in results:
                recipe_id = recipe_summary.get('id')
                if not recipe_id:
                    continue
                
                # Check if recipe already exists in DB
                existing = db.query(models.Recipe).filter(
                    models.Recipe.recipe_id == recipe_id
                ).first()
                
                if existing:
                    fetched_recipes.append(existing)
                    continue
                
                # Fetch full recipe details
                detail_response = await client.get(
                    f"https://api.spoonacular.com/recipes/{recipe_id}/information",
                    params={"apiKey": SPOONACULAR_API_KEY}
                )
                
                if detail_response.status_code != 200:
                    logger.warning(f"Failed to fetch details for recipe {recipe_id}")
                    continue
                
                recipe_data = detail_response.json()
                
                # Create and store recipe in DB
                new_recipe = models.Recipe(
                    recipe_id=recipe_data.get('id'),
                    title=recipe_data.get('title'),
                    image=recipe_data.get('image'),
                    servings=recipe_data.get('servings'),
                    ready_in_minutes=recipe_data.get('readyInMinutes'),
                    summary=recipe_data.get('summary'),
                    cuisines=recipe_data.get('cuisines', []),
                    diets=recipe_data.get('diets', []),
                    instructions=recipe_data.get('instructions'),
                    extended_ingredients=recipe_data.get('extendedIngredients', [])
                )
                
                db.add(new_recipe)
                fetched_recipes.append(new_recipe)
            
            # Commit all new recipes
            if fetched_recipes:
                db.commit()
                logger.info(f"Stored {len(fetched_recipes)} new recipes for ingredient {ingredient_name}")
            
            return fetched_recipes
            
    except httpx.TimeoutException:
        logger.error(f"Timeout fetching recipes for ingredient {ingredient_id}")
        return []
    except Exception as e:
        logger.error(f"Error fetching recipes for ingredient {ingredient_id}: {e}")
        return []


def find_unused_pantry_ingredients(
    pantry_ingredient_ids: Set[int],
    all_recipes: List[models.Recipe],
    min_urgency_score: float = 2.0,
    pantry_scores: Dict[int, float] = None,
    db: Session = None,
    user_id: int = None
) -> List[Tuple[int, str, float]]:
    """
    Identify pantry ingredients that don't appear in any recipe in the database.
    Prioritizes ingredients with high urgency scores (expiring soon).
    
    Args:
        pantry_ingredient_ids: Set of ingredient IDs in user's pantry
        all_recipes: List of all recipes in database
        min_urgency_score: Minimum urgency score to consider (default 2.0, lowered from 5.0)
        pantry_scores: Map of ingredient_id -> urgency_score
        db: Database session (optional, for getting ingredient names from pantry)
        user_id: User ID (optional, for getting ingredient names from pantry)
        
    Returns:
        List of (ingredient_id, ingredient_name, urgency_score) for unused ingredients
    """
    # Build set of all ingredient IDs used in recipes
    used_ingredient_ids = set()
    ingredient_names = {}
    
    for recipe in all_recipes:
        if recipe.extended_ingredients:
            for ing in recipe.extended_ingredients:
                if isinstance(ing, dict) and 'id' in ing:
                    ing_id = ing['id']
                    used_ingredient_ids.add(ing_id)
                    if ing_id not in ingredient_names and 'name' in ing:
                        ingredient_names[ing_id] = ing['name']
    
    # Get ingredient names from user's pantry if db session provided
    pantry_ingredient_names = {}
    if db and user_id:
        pantry_items = db.query(models.PantryItem).filter(
            models.PantryItem.user_id == user_id
        ).all()
        for item in pantry_items:
            if item.store_item and item.store_item.spoonacular_id:
                pantry_ingredient_names[item.store_item.spoonacular_id] = item.store_item.item_name
    
    # Find pantry ingredients not used in any recipe
    unused_ingredients = []
    for ing_id in pantry_ingredient_ids:
        if ing_id not in used_ingredient_ids:
            urgency = pantry_scores.get(ing_id, 0.0) if pantry_scores else 0.0
            
            # Only include if urgency meets threshold
            if urgency >= min_urgency_score:
                # Prefer pantry name, fallback to recipe name, then generic
                ing_name = pantry_ingredient_names.get(ing_id) or ingredient_names.get(ing_id) or f"Ingredient {ing_id}"
                unused_ingredients.append((ing_id, ing_name, urgency))
    
    # Sort by urgency (highest first)
    unused_ingredients.sort(key=lambda x: x[2], reverse=True)
    
    return unused_ingredients


def calculate_ingredient_coverage_score(
    recipe: models.Recipe,
    pantry_ingredient_ids: Set[int],
    graph: IngredientGraph,
    max_substitutions: int = 2
) -> Tuple[float, List[Dict], bool]:
    """
    Calculate ingredient coverage score using graph-based flexible matching.
    
    Args:
        recipe: Recipe to score
        pantry_ingredient_ids: Set of ingredient IDs in user's pantry
        graph: Built ingredient graph
        max_substitutions: Maximum allowed substitutions
        
    Returns:
        Tuple of (coverage_score, substitutions, has_substitutions)
        Returns (0.0, [], False) if recipe not viable
    """
    matched_recipe, substitution_score, substitutions = flexible_recipe_match(
        recipe,
        pantry_ingredient_ids,
        graph,
        max_substitutions=max_substitutions
    )
    
    if not matched_recipe:
        return 0.0, [], False
    
    return substitution_score, substitutions, len(substitutions) > 0


async def hybrid_recommendations(
    db: Session,
    user_id: int,
    limit: int = 10,
    max_substitutions: int = 2,
    weights: Optional[Dict[str, float]] = None
) -> List[Dict]:
    """
    Generate hybrid recipe recommendations using multi-criteria scoring.
    
    Combines three scoring components:
    1. Expiration urgency (default weight: 0.40)
    2. Ingredient coverage (default weight: 0.35)
    3. Favorites match (default weight: 0.25)
    
    Args:
        db: Database session
        user_id: User ID
        limit: Number of recommendations to return
        max_substitutions: Maximum ingredient substitutions allowed
        weights: Optional custom weights dict with keys:
                 'expiration', 'coverage', 'favorites' (or 'history' for backward compatibility)
                 
    Returns:
        List of scored recipes in format:
        [
            {
                'recipe': Recipe,
                'score': float,
                'component_scores': {
                    'expiration_urgency': float,
                    'ingredient_coverage': float,
                    'favorites_match': float
                },
                'substitutions': List[Dict],
                'has_substitutions': bool,
                'importance': float
            },
            ...
        ]
        
    Complexity: O(R × I²) for graph build + O(R × I) for scoring
    """
    logger.info(f"Generating hybrid recommendations for user {user_id}")
    
    # Set default weights if not provided
    if weights is None:
        weights = {
            'expiration': 0.40,
            'coverage': 0.35,
            'favorites': 0.25
        }
    
    # Validate weights sum to 1.0
    weight_sum = sum(weights.values())
    if abs(weight_sum - 1.0) > 0.01:
        logger.warning(f"Weights sum to {weight_sum}, normalizing to 1.0")
        weights = {k: v / weight_sum for k, v in weights.items()}
    
    # 1. Build ingredient graph from all recipes
    all_recipes = db.query(models.Recipe).all()
    graph = IngredientGraph()
    graph.build_from_recipes(all_recipes)
    logger.info(f"Built ingredient graph with {len(all_recipes)} recipes")
    
    # 2. Get user's pantry ingredient IDs and pre-calculated recipe urgency scores - Using Bella's algorithm
    # Fetch pantry items to get ingredient IDs
    pantry_items = db.query(models.PantryItem).filter(
        models.PantryItem.user_id == user_id
    ).all()
    
    pantry_ingredient_ids = set()
    for item in pantry_items:
        if item.store_item and item.store_item.spoonacular_id:
            pantry_ingredient_ids.add(item.store_item.spoonacular_id)
    
    logger.info(f"User has {len(pantry_ingredient_ids)} ingredients in pantry")
    
    # Retrieve pre-calculated recipe urgency scores from database
    stored_urgency_scores = db.query(models.UserRecipeScores).filter(
        models.UserRecipeScores.user_id == user_id
    ).all()
    
    recipe_urgency_map = {
        score.recipe_id: score.recipe_score 
        for score in stored_urgency_scores
    }
    logger.info(f"Retrieved {len(recipe_urgency_map)} pre-calculated urgency scores from database")
    
    # 3. Get user's favorited recipes
    favorite_recipe_ids = db.query(models.FavoriteRecipe.recipe_id).filter(
        models.FavoriteRecipe.user_id == user_id
    ).all()
    favorite_ids = [r[0] for r in favorite_recipe_ids]
    
    # Fetch full recipe objects for favorites
    favorite_recipes = []
    if favorite_ids:
        favorite_recipes = db.query(models.Recipe).filter(
            models.Recipe.recipe_id.in_(favorite_ids)
        ).all()
    logger.info(f"User has {len(favorite_recipes)} favorited recipes")
    
    # 4. Get already cooked recipes to exclude
    from sqlalchemy import desc
    cooked_events = db.query(models.CookedRecipeEvent.recipe_id).filter(
        models.CookedRecipeEvent.user_id == user_id
    ).all()
    cooked_ids = set(r[0] for r in cooked_events)
    logger.info(f"Excluding {len(cooked_ids)} already-cooked recipes")
    
    # 4.5. ADDING A API FALLBACK: Check for niche ingredients and fetch recipes
    unused_ingredients = find_unused_pantry_ingredients(
        pantry_ingredient_ids,
        all_recipes,
        min_urgency_score=2.0,
        pantry_scores=pantry_scores,
        db=db,
        user_id=user_id
    )
    
    # Track recipe IDs fetched for niche ingredients (to boost their scores later)
    niche_recipe_ids = set()
    
    if unused_ingredients:
        logger.info(f"Found {len(unused_ingredients)} niche/unused ingredients in pantry")
        
        # Fetch recipes for top 2 most urgent niche ingredients
        for ing_id, ing_name, urgency in unused_ingredients[:2]:
            logger.info(f"Fetching recipes for niche ingredient: {ing_name} (urgency: {urgency:.2f})")
            new_recipes = await fetch_recipes_by_ingredient(ing_id, ing_name, db, limit=5)
            
            if new_recipes:
                # Track these recipe IDs for score boosting
                existing_recipe_ids = {r.recipe_id for r in all_recipes}
                recipes_to_add = []
                
                for recipe in new_recipes:
                    niche_recipe_ids.add(recipe.recipe_id)
                    # Only add if not already in all_recipes
                    if recipe.recipe_id not in existing_recipe_ids:
                        recipes_to_add.append(recipe)
                
                # Add unique recipes to all_recipes list and rebuild graph
                if recipes_to_add:
                    all_recipes.extend(recipes_to_add)
                    logger.info(f"Added {len(recipes_to_add)} new recipes, rebuilding graph...")
                    graph = IngredientGraph()
                    graph.build_from_recipes(all_recipes)
                else:
                    logger.info(f"All {len(new_recipes)} fetched recipes already exist in database")
    
    # 5. MULTI-CRITERIA SCORING: Score each recipe on three components
    # This is the core of our hybrid recommendation algorithm
    candidate_recipes = []
    
    for recipe in all_recipes:
        # Skip already cooked recipes to avoid repetition
        if recipe.recipe_id in cooked_ids:
            continue
        
        # COMPONENT 1: INGREDIENT COVERAGE (35% weight)
        # Uses graph-based flexible matching to determine if user can make this recipe
        # Considers exact matches + intelligent substitutions based on co-occurrence patterns
        # Returns: quality score (0-100), list of substitutions, and whether substitutions were needed
        coverage_score, substitutions, has_subs = calculate_ingredient_coverage_score(
            recipe,
            pantry_ingredient_ids,
            graph,
            max_substitutions
        )
        
        # Note: We don't filter out recipes with 0 coverage
        # The weighted scoring will naturally rank them lower
        # This ensures recommendations work even with empty/small pantries
        
        # COMPONENT 2: EXPIRATION URGENCY (40% weight)
        # Retrieves pre-calculated urgency score from database (calculated by Bella'sbackground task)
        # This score represents the average urgency of ingredients in the recipe
        # Higher score = recipe uses ingredients that are expiring soon
        # Falls back to 0.0 if no score exists (new recipes not yet scored)
        urgency_score = recipe_urgency_map.get(recipe.recipe_id, 0.0)
        
        # COMPONENT 3: FAVORITES MATCH (25% weight)
        # Analyzes similarity to user's favorited recipes based on:
        # - Cuisine types (e.g., Italian, Mexican, Asian)
        # - Dietary attributes (e.g., vegetarian, gluten-free, dairy-free)
        # Returns similarity score based on overlap with favorite characteristics
        favorites_score = calculate_favorites_match_score(recipe, favorite_recipes)
        
        # METADATA: Calculate recipe importance based on ingredient centrality
        # Recipes using "hub" ingredients (common across many recipes) are more versatile
        # This is used for metadata/display but doesn't affect ranking
        importance = calculate_recipe_importance(recipe, graph)
        
        # Store all raw scores and metadata for this recipe
        candidate_recipes.append({
            'recipe': recipe,
            'raw_scores': {
                'urgency': urgency_score,
                'coverage': coverage_score,
                'favorites': favorites_score
            },
            'substitutions': substitutions,
            'has_substitutions': has_subs,
            'importance': importance
        })
    
    logger.info(f"Found {len(candidate_recipes)} viable candidate recipes")
    
    if not candidate_recipes:
        logger.warning("No viable recipes found")
        return []
    
    # 6. NORMALIZATION: Scale all component scores to [0, 1] range
    # This is critical because the three components have different scales:
    # - Urgency: typically 0-10 range
    # - Coverage: 0-100 range
    # - Favorites: 0-1 range
    # Min-max normalization ensures fair comparison and prevents any single component from dominating
    urgency_scores = [r['raw_scores']['urgency'] for r in candidate_recipes]
    coverage_scores = [r['raw_scores']['coverage'] for r in candidate_recipes]
    favorites_scores = [r['raw_scores']['favorites'] for r in candidate_recipes]
    
    normalized_urgency = min_max_normalize(urgency_scores)
    normalized_coverage = min_max_normalize(coverage_scores)
    normalized_favorites = min_max_normalize(favorites_scores)
    
    # 7. WEIGHTED COMBINATION: Calculate final hybrid score
    # Combines the three normalized components using configurable weights
    # Default: 40% urgency + 35% coverage + 25% favorites = 100%
    for i, candidate in enumerate(candidate_recipes):
        norm_urgency = normalized_urgency[i]
        norm_coverage = normalized_coverage[i]
        norm_favorites = normalized_favorites[i]
        
        # Apply weights to each normalized component
        # Support both 'history' and 'favorites' keys for backward compatibility
        favorites_weight = weights.get('favorites', weights.get('history', 0.0))
        final_score = (
            weights['expiration'] * norm_urgency +
            weights['coverage'] * norm_coverage +
            favorites_weight * norm_favorites
        )
        
        # SPECIAL CASE: Smart boost for niche ingredient recipes
        # If this recipe was fetched specifically for a niche/unused ingredient,
        # give it a boost to ensure it appears in recommendations
        # This helps users discover recipes for ingredients they might otherwise waste
        if candidate['recipe'].recipe_id in niche_recipe_ids:
            # Boost by 0.2 to push them into top results without completely overriding scoring
            final_score += 0.2
            logger.debug(f"Boosting niche recipe: {candidate['recipe'].title[:40]} (score: {final_score:.3f})")
        
        candidate['score'] = final_score
        candidate['component_scores'] = {
            'expiration_urgency': norm_urgency,
            'ingredient_coverage': norm_coverage,
            'favorites_match': norm_favorites
        }
        
        # Keep raw urgency for backward compatibility
        candidate['expiration_urgency'] = candidate['raw_scores']['urgency']
        
        # Remove raw_scores from output
        del candidate['raw_scores']
    
    # 8. Sort by final score and return top N
    candidate_recipes.sort(key=lambda x: x['score'], reverse=True)
    
    # Debug: Log top 10 recipes with their scores
    logger.info(f"Top 10 recipe scores:")
    for i, rec in enumerate(candidate_recipes[:10]):
        recipe = rec['recipe']
        ing_ids = []
        if recipe.extended_ingredients:
            ing_ids = [ing.get('id') for ing in recipe.extended_ingredients if isinstance(ing, dict) and ing.get('id')]
        logger.info(f"  {i+1}. {recipe.title[:50]} - Score: {rec['score']:.3f} (urgency:{rec['component_scores']['expiration_urgency']:.2f}, coverage:{rec['component_scores']['ingredient_coverage']:.2f}) - Ingredients: {ing_ids[:5]}...")
    
    logger.info(f"Returning top {limit} hybrid recommendations")
    
    return candidate_recipes[:limit]
