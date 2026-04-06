"""
One-time script to populate the Recipe table with baseline recipes.

This ensures the hybrid recommendation algorithm has a diverse pool of candidates
from day one, without requiring API calls for every new user.

Strategy:
- Fetch 1000-1500 recipes from Spoonacular covering diverse categories
- Save to global Recipe table (not UserRecipe)
- Run once during deployment

Categories covered:
- Cuisines: Italian, Mexican, Asian, American, Mediterranean, Indian, etc.
- Diets: Vegetarian, vegan, gluten-free, keto, paleo
- Meal types: Breakfast, lunch, dinner, snacks, desserts
- Cook times: Quick (<30min), medium (30-60min), long (60+ min)

Usage:
    python -m scripts.seed_recipes
    
Run from the backend directory.

Environment variables required:
    SPOONACULAR_API_KEY - Your Spoonacular API key

Optional arguments:
    --limit N          Maximum recipes to fetch (default: 1000)
    --batch-size N     Recipes per API call (default: 100, max: 100)
    --dry-run          Print what would be fetched without making API calls
"""

import os
import sys
import time
import argparse
from typing import List, Dict, Any

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import httpx
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from db.rds_db import SessionLocal
from db import models

load_dotenv()

SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")
BASE_URL = "https://api.spoonacular.com/recipes/complexSearch"

# Recipe categories to ensure diversity
RECIPE_CATEGORIES = [
    # Cuisines
    {"cuisine": "italian", "number": 80},
    {"cuisine": "mexican", "number": 60},
    {"cuisine": "chinese", "number": 60},
    {"cuisine": "japanese", "number": 50},
    {"cuisine": "indian", "number": 60},
    {"cuisine": "thai", "number": 50},
    {"cuisine": "mediterranean", "number": 60},
    {"cuisine": "american", "number": 70},
    {"cuisine": "french", "number": 50},
    {"cuisine": "greek", "number": 40},
    {"cuisine": "korean", "number": 40},
    {"cuisine": "middle eastern", "number": 40},
    
    # Diets
    {"diet": "vegetarian", "number": 80},
    {"diet": "vegan", "number": 60},
    {"diet": "gluten free", "number": 50},
    {"diet": "ketogenic", "number": 40},
    {"diet": "paleo", "number": 40},
    
    # Meal types
    {"type": "breakfast", "number": 60},
    {"type": "lunch", "number": 60},
    {"type": "dinner", "number": 60},
    {"type": "dessert", "number": 50},
    {"type": "snack", "number": 40},
    {"type": "appetizer", "number": 40},
    
    # Quick recipes (important for busy users)
    {"maxReadyTime": 30, "number": 80},
]


def fetch_recipe_batch(
    params: Dict[str, Any],
    session: httpx.Client,
    offset: int = 0
) -> List[Dict]:
    """
    Fetch a batch of recipes from Spoonacular API.
    
    Args:
        params: Query parameters for the API
        session: HTTP client session
        offset: Pagination offset
        
    Returns:
        List of recipe dictionaries
    """
    request_params = {
        **params,
        "apiKey": SPOONACULAR_API_KEY,
        "addRecipeInformation": "true",
        "fillIngredients": "true",
        "instructionsRequired": "true",
        "offset": offset
    }
    
    try:
        response = session.get(BASE_URL, params=request_params, timeout=30.0)
        
        if response.status_code == 402:
            print("⚠️  API quota reached. Stopping.")
            return []
        
        if response.status_code != 200:
            print(f"❌ API error {response.status_code}: {response.text}")
            return []
        
        data = response.json()
        return data.get("results", [])
        
    except httpx.TimeoutException:
        print("⏱️  Request timeout, skipping batch")
        return []
    except Exception as e:
        print(f"❌ Error fetching batch: {e}")
        return []


def save_recipe_to_db(recipe_data: Dict, db: Session) -> bool:
    """
    Save a recipe to the database if it doesn't already exist.
    
    Args:
        recipe_data: Recipe data from Spoonacular API
        db: Database session
        
    Returns:
        True if recipe was saved, False if it already existed or failed
    """
    recipe_id = recipe_data.get("id")
    
    if not recipe_id:
        return False
    
    # Check if recipe already exists
    existing = db.query(models.Recipe).filter(
        models.Recipe.recipe_id == recipe_id
    ).first()
    
    if existing:
        return False
    
    try:
        # Create new recipe
        recipe = models.Recipe(
            recipe_id=recipe_id,
            title=recipe_data.get("title"),
            image=recipe_data.get("image"),
            servings=recipe_data.get("servings"),
            ready_in_minutes=recipe_data.get("readyInMinutes"),
            summary=recipe_data.get("summary"),
            cuisines=recipe_data.get("cuisines"),
            diets=recipe_data.get("diets"),
            instructions=recipe_data.get("instructions"),
            analyzed_instructions=recipe_data.get("analyzedInstructions"),
            extended_ingredients=recipe_data.get("extendedIngredients"),
            nutrition=recipe_data.get("nutrition")
        )
        
        db.add(recipe)
        db.commit()
        return True
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error saving recipe {recipe_id}: {e}")
        return False


def seed_recipes(limit: int = 1000, batch_size: int = 100, dry_run: bool = False):
    """
    Main seeding function.
    
    Args:
        limit: Maximum number of recipes to fetch
        batch_size: Number of recipes per API call (max 100)
        dry_run: If True, print what would be fetched without making API calls
    """
    if not SPOONACULAR_API_KEY:
        print("❌ SPOONACULAR_API_KEY not found in environment variables")
        sys.exit(1)
    
    if batch_size > 100:
        print("⚠️  Batch size capped at 100 (Spoonacular API limit)")
        batch_size = 100
    
    print("="*80)
    print("RECIPE SEEDING SCRIPT")
    print("="*80)
    print(f"Target: {limit} recipes")
    print(f"Batch size: {batch_size}")
    print(f"Dry run: {dry_run}")
    print(f"Categories: {len(RECIPE_CATEGORIES)}")
    print("="*80)
    
    if dry_run:
        print("\n🔍 DRY RUN MODE - No API calls or database changes will be made\n")
        for i, category in enumerate(RECIPE_CATEGORIES, 1):
            print(f"{i}. {category}")
        print(f"\nTotal recipes to fetch: {sum(c.get('number', 0) for c in RECIPE_CATEGORIES)}")
        return
    
    db = SessionLocal()
    total_fetched = 0
    total_saved = 0
    total_skipped = 0
    api_calls = 0
    
    try:
        with httpx.Client() as client:
            for category_idx, category in enumerate(RECIPE_CATEGORIES, 1):
                if total_saved >= limit:
                    print(f"\n✅ Reached target of {limit} recipes, stopping")
                    break
                
                category_name = str(category)
                target_count = category.get("number", 50)
                
                print(f"\n[{category_idx}/{len(RECIPE_CATEGORIES)}] Fetching {target_count} recipes for: {category_name}")
                
                category_fetched = 0
                category_saved = 0
                offset = 0
                
                while category_saved < target_count and total_saved < limit:
                    # Prepare params for this batch
                    params = {
                        **{k: v for k, v in category.items() if k != "number"},
                        "number": min(batch_size, target_count - category_saved)
                    }
                    
                    print(f"  Fetching batch (offset={offset})...", end=" ")
                    recipes = fetch_recipe_batch(params, client, offset)
                    api_calls += 1
                    
                    if not recipes:
                        print("No results, moving to next category")
                        break
                    
                    print(f"Got {len(recipes)} recipes")
                    category_fetched += len(recipes)
                    total_fetched += len(recipes)
                    
                    # Save recipes to database
                    for recipe in recipes:
                        if save_recipe_to_db(recipe, db):
                            category_saved += 1
                            total_saved += 1
                            print(f"    ✓ Saved: {recipe.get('title', 'Unknown')[:50]}")
                        else:
                            total_skipped += 1
                    
                    offset += len(recipes)
                    
                    # Rate limiting: Spoonacular allows 150 requests/minute
                    # Sleep briefly to avoid hitting rate limits
                    time.sleep(0.5)
                
                print(f"  Category complete: {category_saved} saved, {category_fetched - category_saved} duplicates")
        
        print("\n" + "="*80)
        print("SEEDING COMPLETE")
        print("="*80)
        print(f"Total API calls: {api_calls}")
        print(f"Total recipes fetched: {total_fetched}")
        print(f"Total recipes saved: {total_saved}")
        print(f"Total duplicates skipped: {total_skipped}")
        print("="*80)
        
    except KeyboardInterrupt:
        print("\n\n⚠️  Interrupted by user")
        print(f"Progress: {total_saved} recipes saved before interruption")
    except Exception as e:
        print(f"\n❌ Fatal error: {e}")
        raise
    finally:
        db.close()


def main():
    parser = argparse.ArgumentParser(
        description="Seed Recipe table with diverse baseline recipes"
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=1000,
        help="Maximum number of recipes to fetch (default: 1000)"
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=100,
        help="Recipes per API call (default: 100, max: 100)"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print what would be fetched without making API calls"
    )
    
    args = parser.parse_args()
    
    seed_recipes(
        limit=args.limit,
        batch_size=args.batch_size,
        dry_run=args.dry_run
    )


if __name__ == "__main__":
    main()
