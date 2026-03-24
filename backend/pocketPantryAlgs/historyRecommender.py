from sqlalchemy.orm import Session
from sqlalchemy import desc
from db import models
from fastapi import HTTPException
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

    # 2. Bulk fetch cooked recipes to extract cuisines
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            response = await client.get(
                "https://api.spoonacular.com/recipes/informationBulk",
                params={
                    "ids": ",".join(str(i) for i in cooked_ids),  # must be comma-separated string
                    "includeNutrition": "false",                   # only need cuisines, keep it cheap
                    "apiKey": SPOONACULAR_API_KEY
                }
            )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="External API timeout")

    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail=f"informationBulk failed: {response.text}")

    # 3. Tally cuisines across all cooked recipes
    cuisine_counts = {}
    for recipe in response.json():
        for cuisine in recipe.get("cuisines", []):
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

    # 4. Fetch dietary restrictions, deliberately skipping favorite_cuisines
    user_prefs = db.query(models.DietaryRestriction).filter(
        models.DietaryRestriction.user_id == user_id
    ).first()

    params = {
        "cuisine": ",".join(top_cuisines),
        "instructionsRequired": "true",
        "sort": "random",
        "number": limit,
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
        if user_prefs.disliked_ingredients:
            params["excludeIngredients"] = user_prefs.disliked_ingredients
        if user_prefs.max_calories:
            params["maxCalories"] = user_prefs.max_calories
        if user_prefs.min_protein:
            params["minProtein"] = user_prefs.min_protein
        if user_prefs.min_fat:
            params["minFat"] = user_prefs.min_fat
        if user_prefs.min_carbs:
            params["minCarbs"] = user_prefs.min_carbs

   # 5. Single complexSearch with all cuisines combined
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            response = await client.get(
                "https://api.spoonacular.com/recipes/complexSearch",
                params=params
            )
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="External API timeout")

    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail=f"complexSearch failed: {response.text}")

    results = response.json().get("results", [])
    rec_ids = [r["id"] for r in results]

    # Check which top cuisines got zero representation in the results
    represented = set()
    for r in results:
        for c in r.get("cuisines", []):
            represented.add(c.lower())

    missing_cuisines = [c for c in top_cuisines if c not in represented]

    # Only make extra calls for cuisines completely missing from results
    if missing_cuisines:
        print(f"Cuisines missing from results: {missing_cuisines}, fetching individually")
        seen = set(rec_ids)
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                for cuisine in missing_cuisines:
                    cuisine_params = {**params, "cuisine": cuisine, "number": 2}
                    response = await client.get(
                        "https://api.spoonacular.com/recipes/complexSearch",
                        params=cuisine_params
                    )
                    if response.status_code != 200:
                        print(f"Fallback complexSearch failed for {cuisine}: {response.status_code}")
                        continue
                    for r in response.json().get("results", []):
                        if r["id"] not in seen:
                            seen.add(r["id"])
                            rec_ids.append(r["id"])
        except httpx.TimeoutException:
            print("Timeout on fallback cuisine fetch, returning partial results")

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
