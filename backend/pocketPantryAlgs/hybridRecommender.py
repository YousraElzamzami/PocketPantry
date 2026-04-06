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

from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function
from pocketPantryAlgs.historyRecommender import recommend_from_cook_history
from pocketPantryAlgs.ingredientGraph import (
    IngredientGraph,
    flexible_recipe_match,
    calculate_recipe_importance
)

logger = logging.getLogger(__name__)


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
    
    # 2. Get user's pantry and calculate ingredient urgency scores
    pantry_scores_list = ingredient_evaluation_function(db, user_id)
    pantry_scores = {
        item['item_id']: item['score'] 
        for item in pantry_scores_list 
        if item['item_id'] is not None
    }
    pantry_ingredient_ids = set(pantry_scores.keys())
    logger.info(f"User has {len(pantry_ingredient_ids)} ingredients in pantry")
    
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
    
    # 5. Score each recipe on all three components
    candidate_recipes = []
    
    for recipe in all_recipes:
        # Skip already cooked recipes
        if recipe.recipe_id in cooked_ids:
            continue
        
        # Calculate ingredient coverage
        coverage_score, substitutions, has_subs = calculate_ingredient_coverage_score(
            recipe,
            pantry_ingredient_ids,
            graph,
            max_substitutions
        )
        
        # Note: We don't filter out recipes with 0 coverage
        # The weighted scoring will naturally rank them lower
        # This ensures recommendations work even with empty/small pantries
        
        # Calculate expiration urgency
        urgency_score = calculate_expiration_urgency_score(recipe, pantry_scores)
        
        # Calculate favorites match
        favorites_score = calculate_favorites_match_score(recipe, favorite_recipes)
        
        # Calculate recipe importance (for metadata)
        importance = calculate_recipe_importance(recipe, graph)
        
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
    
    # 6. Normalize each component score to [0, 1] using min-max scaling
    urgency_scores = [r['raw_scores']['urgency'] for r in candidate_recipes]
    coverage_scores = [r['raw_scores']['coverage'] for r in candidate_recipes]
    favorites_scores = [r['raw_scores']['favorites'] for r in candidate_recipes]
    
    normalized_urgency = min_max_normalize(urgency_scores)
    normalized_coverage = min_max_normalize(coverage_scores)
    normalized_favorites = min_max_normalize(favorites_scores)
    
    # 7. Calculate final weighted scores
    for i, candidate in enumerate(candidate_recipes):
        norm_urgency = normalized_urgency[i]
        norm_coverage = normalized_coverage[i]
        norm_favorites = normalized_favorites[i]
        
        # Weighted combination
        # Support both 'history' and 'favorites' keys for backward compatibility
        favorites_weight = weights.get('favorites', weights.get('history', 0.0))
        final_score = (
            weights['expiration'] * norm_urgency +
            weights['coverage'] * norm_coverage +
            favorites_weight * norm_favorites
        )
        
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
    
    logger.info(f"Returning top {limit} hybrid recommendations")
    
    return candidate_recipes[:limit]
