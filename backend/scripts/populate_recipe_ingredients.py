"""
One-time script to populate the recipe_ingredients table with spoonacular_id directly
from the extended_ingredients JSON stored in the recipe table.

Usage: python -m scripts.populate_recipe_ingredients
Run from the backend directory.
"""

import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import Session
from db.rds_db import SessionLocal
from db import models


def populate_recipe_ingredients():
    db: Session = SessionLocal()
    
    try:
        # Get all recipes with extended_ingredients
        recipes = db.query(models.Recipe).filter(
            models.Recipe.extended_ingredients.isnot(None)
        ).all()
        
        print(f"Found {len(recipes)} recipes with extended_ingredients")
        
        inserted_count = 0
        skipped_count = 0
        seen_pairs = set()  # Track (recipe_id, spoonacular_id) pairs to avoid duplicates
        
        for recipe in recipes:
            if not recipe.extended_ingredients:
                continue
            
            for ing in recipe.extended_ingredients:
                spoonacular_id = ing.get("id")
                if not spoonacular_id:
                    continue
                
                pair = (recipe.recipe_id, spoonacular_id)
                
                # Skip if we've already seen this pair in this run
                if pair in seen_pairs:
                    skipped_count += 1
                    continue
                
                seen_pairs.add(pair)
                
                # Insert new record
                recipe_ingredient = models.RecipeIngredients(
                    recipe_id=recipe.recipe_id,
                    spoonacular_id=spoonacular_id,
                    ingredient_name=ing.get("name", "Unknown"),
                    req_quantity=ing.get("amount", 0),
                    measurement_unit=ing.get("unit", "")
                )
                db.add(recipe_ingredient)
                inserted_count += 1
                print(f"  Added {ing.get('name')} (spoonacular_id: {spoonacular_id}) to recipe {recipe.recipe_id}")
        
        db.commit()
        print(f"\n=== Done! Inserted {inserted_count} recipe ingredients, skipped {skipped_count} duplicates ===")
        
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    populate_recipe_ingredients()
