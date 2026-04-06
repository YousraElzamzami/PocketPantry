from sqlalchemy.orm import Session
from sqlalchemy import desc
from db import models
from fastapi import HTTPException
from sqlalchemy import or_, func, cast, String
import os, httpx
""" 
 3/24/36 Demo 4 File
 I worked on this file by myself, and used generative AI to help me debug some of 
 the issues I ran into about integrating this feature as an asynchronous function in our app to prevent the usage of this function
 from blocking our mobile application's UI thread. 

 """
# cuisine based recommendations 
# get the cuisines of these previously cooked recipes (this will be stored in the database)
# make a set of the cuisines
# call a complex query based upon the cuisines listed
# ensure that there are recipes of each cuisine that is called in the result that will be returned 
# by parsing through the results 
# insert these recommendations for the user into the database in the background_tasks 
# return the list of these recommedations in the format that is returned for recipe evaluation 
# this should only be called when a user has cooked a new recipe to generate a new list 
# this list of recipes in the ids should be sorted chronologically already when inserted into the database 
# return the list already 
async def recommend_from_cook_history(
    db: Session,
    user_id: int,
    limit: int = 10,
    lookback: int = 20,
):
    SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")

    # 1. Get recently cooked recipe IDs
    recent = (
        db.query(models.CookedRecipeEvent.recipe_id)
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .order_by(desc(models.CookedRecipeEvent.cooked_at))
        .limit(lookback)
        .all()
    )
    cooked_ids = [r[0] for r in recent]
    if not cooked_ids:
        return []

    # 2. Get cuisines from local DB - Mena changed this to use local DB instead of API
    local_recipes = (
        db.query(models.Recipe)
        .filter(models.Recipe.recipe_id.in_(cooked_ids))
        .all()
    )
    
    # 3. Tally cuisines across all cooked recipes
    cuisine_counts = {}
    for recipe in local_recipes:
        if recipe.cuisines:
            for cuisine in recipe.cuisines:
                key = cuisine.lower()
                cuisine_counts[key] = cuisine_counts.get(key, 0) + 1

    if not cuisine_counts:
        print(f"No cuisines found for user {user_id}'s cook history")
        return []

    top_cuisines = [
        cuisine for cuisine, _ in
        sorted(cuisine_counts.items(), key=lambda x: x[1], reverse=True)[:3]
    ]
    print(f"Top cuisines for user {user_id}: {top_cuisines}")

    # 4. Get pantry recipe IDs to exclude - Mena changed this
    pantry_recipes = db.query(models.UserRecipe).filter(
        models.UserRecipe.user_id == user_id
    ).first()
    
    pantry_ids = set()
    if pantry_recipes and pantry_recipes.recipe_ids:
        pantry_ids = set(int(rid) for rid in pantry_recipes.recipe_ids.split(",") if rid.strip())
    
    # 5. Search local DB for recipes with ANY of the top cuisines
    
    
    # Get all candidates first, then filter in Python
    # This avoids the PostgreSQL error with set-returning functions in WHERE
    db_candidates_query = (
        db.query(models.Recipe)
        .filter(
            models.Recipe.recipe_id.notin_(cooked_ids),  # Exclude already cooked
            models.Recipe.recipe_id.notin_(pantry_ids) if pantry_ids else True,  # Exclude pantry recs
            models.Recipe.cuisines.isnot(None)
        )
        .limit(limit * 5)  # Get extra for filtering
        .all()
    )
    
    # Filter by cuisine
    db_candidates = []
    for recipe in db_candidates_query:
        if recipe.cuisines:
            recipe_cuisines = [c.lower() if isinstance(c, str) else str(c).lower() for c in recipe.cuisines]
            if any(cuisine.lower() in ' '.join(recipe_cuisines) for cuisine in top_cuisines):
                db_candidates.append(recipe)
                if len(db_candidates) >= limit * 2:
                    break
    
    # Track which cuisines are represented
    rec_ids = []
    represented_cuisines = set()
    
    for recipe in db_candidates:
        if recipe.cuisines:
            for cuisine in recipe.cuisines:
                represented_cuisines.add(cuisine.lower())
        rec_ids.append(recipe.recipe_id)
        if len(rec_ids) >= limit:
            break
    
    print(f"Found {len(rec_ids)} recipes in local DB for user {user_id}")
    print(f"Represented cuisines: {represented_cuisines}")
    
    # 6. API fallback for missing cuisines
    missing_cuisines = [c for c in top_cuisines if c not in represented_cuisines]
    
    if missing_cuisines:
        print(f"Cuisines missing from DB: {missing_cuisines}, fetching from API")
        
        user_prefs = db.query(models.DietaryRestriction).filter(
            models.DietaryRestriction.user_id == user_id
        ).first()
        
        seen = set(rec_ids)
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                for cuisine in missing_cuisines:
                    params = {
                        "cuisine": cuisine,
                        "instructionsRequired": "true",
                        "sort": "random",
                        "number": 3,
                        "apiKey": SPOONACULAR_API_KEY
                    }
                    
                    if user_prefs:
                        if user_prefs.diet_type:
                            diets = [d.strip() for d in user_prefs.diet_type.split(",") if d.strip().lower() != "none"]
                            if diets:
                                params["diet"] = ",".join(diets)
                        if user_prefs.allergy_type:
                            allergies = [a.strip() for a in user_prefs.allergy_type.split(",") if a.strip().lower() != "none"]
                            if allergies:
                                params["intolerances"] = ",".join(allergies)
                    
                    response = await client.get(
                        "https://api.spoonacular.com/recipes/complexSearch",
                        params=params
                    )
                    
                    if response.status_code == 200:
                        for r in response.json().get("results", []):
                            if r["id"] not in seen and r["id"] not in pantry_ids:
                                seen.add(r["id"])
                                rec_ids.append(r["id"])
                    else:
                        print(f"API failed for {cuisine}: {response.status_code}")
        except httpx.TimeoutException:
            print("API timeout on missing cuisines, using DB results only")
        except Exception as e:
            print(f"API error: {e}, using DB results only")

    # store in database 
    cache = db.query(models.HistoryRecommendationCache).filter(
        models.HistoryRecommendationCache.user_id == user_id
    ).first()

    if cache and cache.recipe_ids:
        existing_ids = [i for i in cache.recipe_ids.split(",") if i]
        new_ids_str = [str(i) for i in rec_ids]
        seen = set(new_ids_str)
        deduped_existing = [i for i in existing_ids if i not in seen]
        cache.recipe_ids = ",".join(new_ids_str + deduped_existing)
    else:
        db.add(models.HistoryRecommendationCache(
            user_id=user_id,
            recipe_ids=",".join(str(i) for i in rec_ids),
            top_cuisines=",".join(top_cuisines)
        ))

    db.commit()

    print(f"Returning {len(rec_ids)} history recommendations for user {user_id}")
    return rec_ids
