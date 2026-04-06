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
        
        # Get all existing recipe-ingredient pairs from database
        print("Loading existing recipe-ingredient pairs from database...")
        existing_pairs = set()
        existing_records = db.query(
            models.RecipeIngredients.recipe_id,
            models.RecipeIngredients.spoonacular_id
        ).all()
        for record in existing_records:
            existing_pairs.add((record[0], record[1]))
        
        print(f"Found {len(existing_pairs)} existing recipe-ingredient pairs in database")
        
        inserted_count = 0
        skipped_count = 0
        seen_in_batch = set()  # Track pairs we're adding in this batch
        
        for recipe in recipes:
            if not recipe.extended_ingredients:
                continue
            
            for ing in recipe.extended_ingredients:
                spoonacular_id = ing.get("id")
                if not spoonacular_id:
                    continue
                
                pair = (recipe.recipe_id, spoonacular_id)
                
                # Skip if already exists in database
                if pair in existing_pairs:
                    skipped_count += 1
                    continue
                
                # Skip if we're already adding this pair in this batch
                # (handles duplicate ingredients within same recipe)
                if pair in seen_in_batch:
                    skipped_count += 1
                    continue
                
                seen_in_batch.add(pair)
                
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
