"""
Recipe matching utilities for efficiently finding recipes that match user preferences.
Uses PostgreSQL JSONB operators for optimal performance.
"""

from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func, cast
from sqlalchemy.dialects.postgresql import ARRAY
from db import models
from typing import List, Optional
import logging

logger = logging.getLogger(__name__)


def match_recipes_from_db(
    db: Session,
    dietary_restrictions: List[str] = None,
    favorite_cuisines: List[str] = None,
    allergies: List[str] = None,
    disliked_ingredients: List[str] = None,
    max_calories: Optional[int] = None,
    limit: int = 100
) -> List[int]:
    """
    Efficiently query the database for recipes matching user preferences.
    
    Uses PostgreSQL JSONB containment operators for fast filtering:
    - @> checks if left JSONB contains right JSONB
    - ?| checks if any array element exists in JSONB array
    
    Args:
        db: Database session
        dietary_restrictions: List of diet types (e.g., ["vegan", "gluten free"])
        favorite_cuisines: List of preferred cuisines (e.g., ["italian", "mexican"])
        allergies: List of allergens to avoid (e.g., ["dairy", "nuts"])
        disliked_ingredients: List of ingredient names to avoid
        max_calories: Maximum calories per serving
        limit: Maximum number of recipes to return
    
    Returns:
        List of recipe IDs that match the criteria
    """
    
    query = db.query(models.Recipe.recipe_id)
    
    filters = []
    
    # Filter by dietary restrictions - recipe must contain ALL user's diet types
    if dietary_restrictions and len(dietary_restrictions) > 0:
        # Convert to lowercase for case-insensitive matching
        diet_lower = [d.lower() for d in dietary_restrictions]
        
        # Recipe's diets array should contain all of user's dietary restrictions
        # Using @> operator: recipe.diets @> user_diets
        for diet in diet_lower:
            filters.append(
                func.jsonb_path_exists(
                    models.Recipe.diets,
                    f'$[*] ? (@ like_regex "{diet}" flag "i")'
                )
            )
    
    # Filter by favorite cuisines - recipe should match AT LEAST ONE favorite cuisine
    if favorite_cuisines and len(favorite_cuisines) > 0:
        cuisine_lower = [c.lower() for c in favorite_cuisines]
        
        # Recipe's cuisines should overlap with user's favorite cuisines
        cuisine_conditions = []
        for cuisine in cuisine_lower:
            cuisine_conditions.append(
                func.jsonb_path_exists(
                    models.Recipe.cuisines,
                    f'$[*] ? (@ like_regex "{cuisine}" flag "i")'
                )
            )
        
        if cuisine_conditions:
            filters.append(or_(*cuisine_conditions))
    
    # Filter by allergies - recipe must NOT contain allergens in ingredients
    if allergies and len(allergies) > 0:
        allergy_lower = [a.lower() for a in allergies]
        
        for allergen in allergy_lower:
            # Check extended_ingredients for allergen mentions
            filters.append(
                ~func.jsonb_path_exists(
                    models.Recipe.extended_ingredients,
                    f'$[*].name ? (@ like_regex "{allergen}" flag "i")'
                )
            )
    
    # Filter by disliked ingredients
    if disliked_ingredients and len(disliked_ingredients) > 0:
        disliked_lower = [d.lower() for d in disliked_ingredients]
        
        for disliked in disliked_lower:
            filters.append(
                ~func.jsonb_path_exists(
                    models.Recipe.extended_ingredients,
                    f'$[*].name ? (@ like_regex "{disliked}" flag "i")'
                )
            )
    
    # Filter by max calories
    if max_calories:
        # Nutrition is stored as JSONB, extract calories
        filters.append(
            func.cast(
                func.jsonb_extract_path_text(models.Recipe.nutrition, 'nutrients', '0', 'amount'),
                func.Integer
            ) <= max_calories
        )
    
    # Apply all filters
    if filters:
        query = query.filter(and_(*filters))
    
    # Execute query and get recipe IDs
    recipe_ids = [row[0] for row in query.limit(limit).all()]
    
    logger.info(f"Found {len(recipe_ids)} matching recipes from database")
    
    return recipe_ids


def get_matching_recipe_count(
    db: Session,
    dietary_restrictions: List[str] = None,
    favorite_cuisines: List[str] = None,
) -> int:
    """
    Get count of recipes matching user preferences without loading full data.
    Useful for determining if API call is needed.
    
    Args:
        db: Database session
        dietary_restrictions: List of diet types
        favorite_cuisines: List of preferred cuisines
    
    Returns:
        Count of matching recipes
    """
    
    query = db.query(func.count(models.Recipe.recipe_id))
    
    filters = []
    
    if dietary_restrictions and len(dietary_restrictions) > 0:
        diet_lower = [d.lower() for d in dietary_restrictions]
        for diet in diet_lower:
            filters.append(
                func.jsonb_path_exists(
                    models.Recipe.diets,
                    f'$[*] ? (@ like_regex "{diet}" flag "i")'
                )
            )
    
    if favorite_cuisines and len(favorite_cuisines) > 0:
        cuisine_lower = [c.lower() for c in favorite_cuisines]
        cuisine_conditions = []
        for cuisine in cuisine_lower:
            cuisine_conditions.append(
                func.jsonb_path_exists(
                    models.Recipe.cuisines,
                    f'$[*] ? (@ like_regex "{cuisine}" flag "i")'
                )
            )
        if cuisine_conditions:
            filters.append(or_(*cuisine_conditions))
    
    if filters:
        query = query.filter(and_(*filters))
    
    count = query.scalar()
    return count or 0
