from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
import httpx
import os
import logging
from db import models
from app.dependencies import get_db
#from .mockData import MOCK_RECIPE_DB
from pocketPantryAlgs.historyRecommender import recommend_from_cook_history
from pocketPantryAlgs.ingredientGraph import graph_based_recommendations
from pocketPantryAlgs.hybridRecommender import hybrid_recommendations

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/recipes",
    tags=["recipes"]
)

SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")

@router.get("/test")
async def test_endpoint():
    """Test endpoint that returns mock data immediately"""
    return {
        "results": [
            {"id": 1, "title": "Test Recipe 1"},
            {"id": 2, "title": "Test Recipe 2"},
            {"id": 3, "title": "Test Recipe 3"}
        ]
    }

@router.get("/search")
async def search_recipes(query: str, maxFat: int = None, number: int = 5, db: Session = Depends(get_db)):
    """Search for recipes - checks local DB first, then falls back to Spoonacular API"""
    
    logger.info(f"Searching recipes: query={query}, maxFat={maxFat}, number={number}")
    
    try:
        # 1. Search local database first
        search_term = f"%{query.lower()}%"
        db_recipes = db.query(models.Recipe).filter(
            models.Recipe.title.ilike(search_term)
        ).limit(number * 2).all()  # Get extra for better results
        
        db_results = []
        for recipe in db_recipes:
            db_results.append({
                "id": recipe.recipe_id,
                "title": recipe.title,
                "image": recipe.image,
                "readyInMinutes": recipe.ready_in_minutes,
                "servings": recipe.servings,
                "summary": recipe.summary
            })
        
        logger.info(f"Found {len(db_results)} recipes in local database")
        
        # If we have enough results from DB, return them
        if len(db_results) >= number:
            logger.info("Returning results from local database (no API call needed)")
            return {"results": db_results[:number]}
        
        # 2. If not enough results, call Spoonacular API for additional recipes
        logger.info(f"Only found {len(db_results)} in DB, calling API for more...")
        
        # Validate API key
        if not SPOONACULAR_API_KEY:
            logger.warning("SPOONACULAR_API_KEY is not set, returning DB results only")
            return {"results": db_results}
        
        # Build params dict, excluding None values
        params = {
            "query": query,
            "number": number,
            "apiKey": SPOONACULAR_API_KEY
        }
        
        # Set a 25-second timeout for external API calls
        async with httpx.AsyncClient(timeout=25.0) as client:
            logger.info("Making request to Spoonacular API...")
            response = await client.get(
                f"https://api.spoonacular.com/recipes/complexSearch",
                params=params
            )
            
            logger.info(f"Spoonacular API response status: {response.status_code}")
            
            if response.status_code != 200:
                logger.error(f"Spoonacular API error: {response.text}")
                # Return DB results if API fails
                logger.info("API failed, returning DB results only")
                return {"results": db_results}
            
            api_data = response.json()
            api_results = api_data.get('results', [])
            
            # Save API results to database for future use
            for api_recipe in api_results:
                try:
                    recipe_id = api_recipe.get('id')
                    if recipe_id:
                        # Check if recipe already exists
                        existing = db.query(models.Recipe).filter(
                            models.Recipe.recipe_id == recipe_id
                        ).first()
                        
                        if not existing:
                            # Create minimal recipe entry from search results
                            new_recipe = models.Recipe(
                                recipe_id=recipe_id,
                                title=api_recipe.get('title'),
                                image=api_recipe.get('image'),
                                servings=api_recipe.get('servings'),
                                ready_in_minutes=api_recipe.get('readyInMinutes')
                            )
                            db.add(new_recipe)
                            logger.info(f"Saved recipe {recipe_id} from search to database")
                except Exception as e:
                    logger.error(f"Failed to save search recipe to DB: {e}")
            
            # Commit all new recipes
            try:
                db.commit()
            except Exception as e:
                logger.error(f"Failed to commit search recipes: {e}")
                db.rollback()
            
            # Combine DB and API results, removing duplicates
            db_ids = {r['id'] for r in db_results}
            combined_results = db_results.copy()
            
            for api_recipe in api_results:
                if api_recipe['id'] not in db_ids:
                    combined_results.append(api_recipe)
            
            logger.info(f"Returning {len(combined_results[:number])} total recipes (DB + API)")
            return {"results": combined_results[:number]}
            
    except httpx.TimeoutException:
        logger.error("Timeout while calling Spoonacular API")
        raise HTTPException(status_code=504, detail="External API timeout")
    except httpx.RequestError as e:
        logger.error(f"Request error: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Failed to connect to recipe API: {str(e)}")
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.get("/personalized/{user_id}")
async def get_personalized_recipes(user_id: int,  db: Session = Depends(get_db)):
    """Get personalized recipes based on user preferences and save to user_recipe table"""
    
    # Validate API key
    if not SPOONACULAR_API_KEY:
        logger.error("SPOONACULAR_API_KEY is not set")
        raise HTTPException(status_code=500, detail="API key not configured")
    
    # Fetch user preferences
    user_prefs = db.query(models.DietaryRestriction).filter(
        models.DietaryRestriction.user_id == user_id
    ).first()
    
    if not user_prefs:
        logger.warning(f"No preferences found for user {user_id}")
        # Return default recipes if no preferences
        user_prefs = models.DietaryRestriction(user_id=user_id)
    
    logger.info(f"Fetching personalized recipes for user {user_id}")
    
    # Part 1: Match recipes from database first
    from app.routers.recipe_matcher import match_recipes_from_db
    
    # Extract user preferences for DB matching
    diets = [d.strip() for d in user_prefs.diet_type.split(',') if d.strip().lower() != 'none'] if user_prefs.diet_type else []
    allergies = [a.strip() for a in user_prefs.allergy_type.split(',') if a.strip().lower() != 'none'] if user_prefs.allergy_type else []
    cuisines = [c.strip() for c in user_prefs.favorite_cuisines.split(',') if c.strip().lower() != 'none'] if user_prefs.favorite_cuisines else []
    disliked = [d.strip() for d in user_prefs.disliked_ingredients.split(',') if d.strip()] if user_prefs.disliked_ingredients else []
    
    logger.info("🔍 Part 1: Matching recipes from database...")
    db_recipe_ids = match_recipes_from_db(
        db=db,
        dietary_restrictions=diets,
        favorite_cuisines=cuisines,
        allergies=allergies,
        disliked_ingredients=disliked,
        max_calories=user_prefs.max_calories,
        limit=20  # Limit to 20 DB recipes for performance
    )
    
    logger.info(f"✅ Found {len(db_recipe_ids)} matching recipes in database")
    
    # Part 2: Determine API call limit based on DB results
    # If DB has matches: limit=5, else: limit=10
    api_limit = 5 if len(db_recipe_ids) > 0 else 10
    logger.info(f"📡 Part 2: Calling API with limit={api_limit} (DB had {len(db_recipe_ids)} matches)")
    
    # Build query parameters based on user preferences
    params = {
        "instructionsRequired": "true",
        "ignorePantry": "false",
        "sort": "random",
        "number": api_limit,
        "apiKey": SPOONACULAR_API_KEY
    }
    
    # Add diet type if specified (comma-separated is OK)
    if user_prefs.diet_type:
        # Remove 'None' if present and clean up
        diets = [d.strip() for d in user_prefs.diet_type.split(',') if d.strip().lower() != 'none']
        if diets:
            params["diet"] = ','.join(diets)
            logger.info(f"Using diet filter: {params['diet']}")
    
    # Add intolerances (allergies) if specified (comma-separated is OK for this param)
    if user_prefs.allergy_type:
        # Remove 'None' if present and clean up
        allergies = [a.strip() for a in user_prefs.allergy_type.split(',') if a.strip().lower() != 'none']
        if allergies:
            params["intolerances"] = ','.join(allergies)
            logger.info(f"Using intolerances filter: {params['intolerances']}")
    
    # Add cuisine filter if specified
    if user_prefs.favorite_cuisines:
        cuisines = [c.strip() for c in user_prefs.favorite_cuisines.split(',') if c.strip().lower() != 'none']
        if cuisines:
            params["cuisine"] = ','.join(cuisines)
            logger.info(f"Using cuisine filter: {params['cuisine']}")
    
    # Add disliked ingredients if specified
    if user_prefs.disliked_ingredients:
        params["excludeIngredients"] = user_prefs.disliked_ingredients
    
    # Add nutritional constraints if specified
    if user_prefs.max_calories:
        params["maxCalories"] = user_prefs.max_calories
    if user_prefs.min_fat:
        params["minFat"] = user_prefs.min_fat
    if user_prefs.min_carbs:
        params["minCarbs"] = user_prefs.min_carbs
    if user_prefs.min_protein:
        params["minProtein"] = user_prefs.min_protein
    
    logger.info(f"Final Spoonacular API params: {params}")
    print("\n" + "="*80)
    print("SPOONACULAR API REQUEST")
    print("="*80)
    print(f"Parameters: {params}")
    print("="*80 + "\n")
    
    api_recipe_ids = []
    
    try:
        # Call Spoonacular API
        async with httpx.AsyncClient(timeout=25.0) as client:
            response = await client.get(
                "https://api.spoonacular.com/recipes/complexSearch",
                params=params
            )
            
            logger.info(f"Spoonacular API response status: {response.status_code}")
            logger.info(f"Spoonacular API URL: {response.url}")
            print(f"\nFull API URL: {response.url}\n")
            
            if response.status_code != 200:
                logger.error(f"Spoonacular API error: {response.text}")
                
                # If API quota reached (402), only use DB recipes
                if response.status_code == 402:
                    logger.warning("⚠️  API quota reached - using only database recipes")
                    if len(db_recipe_ids) == 0:
                        raise HTTPException(
                            status_code=503,
                            detail="API quota reached and no matching recipes found in database. Please try again later."
                        )
                    # Continue with only DB recipes
                else:
                    raise HTTPException(
                        status_code=response.status_code,
                        detail=f"Spoonacular API error: {response.text}"
                    )
            else:
                data = response.json()
                api_recipes = data.get('results', [])
                api_recipe_ids = [recipe['id'] for recipe in api_recipes]
                logger.info(f"✅ Retrieved {len(api_recipe_ids)} recipes from API")
            
            # STEP 3: Combine DB + API recipe IDs (remove duplicates)
            all_recipe_ids = list(dict.fromkeys(db_recipe_ids + api_recipe_ids))  # Preserves order, removes duplicates
            logger.info(f"📊 Total recipes: {len(all_recipe_ids)} (DB: {len(db_recipe_ids)}, API: {len(api_recipe_ids)})")
            
            if len(all_recipe_ids) == 0:
                logger.warning("No recipes found from DB or API")
                raise HTTPException(
                    status_code=404,
                    detail="No recipes found matching your preferences"
                )
            
            # Convert to comma-separated string for storage
            recipe_ids_str = ','.join(str(rid) for rid in all_recipe_ids)
            
            # Convert to expected response format
            recipes = [{"id": rid} for rid in all_recipe_ids]
            
            # Check if user already has recipes saved
            existing = db.query(models.UserRecipe).filter(
                models.UserRecipe.user_id == user_id
            ).first()
            
            if existing:
                # Update existing row
                existing.recipe_ids = recipe_ids_str
            else:
                # Create new row
                user_recipe = models.UserRecipe(
                    user_id=user_id,
                    recipe_ids=recipe_ids_str
                )
                db.add(user_recipe)
            
            db.commit()
            logger.info(f"✅ SUCCESS: Saved {len(all_recipe_ids)} recipe IDs to user_recipe table")
            logger.info(f"  - DB recipes: {len(db_recipe_ids)}")
            logger.info(f"  - API recipes: {len(api_recipe_ids)}")
            logger.info(f"  - Total unique: {len(all_recipe_ids)}")
            logger.info(f"="*50)
            logger.info(f"GET /recipes/personalized/{user_id} - COMPLETE")
            logger.info(f"="*50)
            
            # this could be another place to call the algorithm to run as a background task,
            # but it would need to happen after the stuff in this function has been completed
            
            return {
                "user_id": user_id,
                "recipes": recipes,
                "count": len(recipes),
                "db_count": len(db_recipe_ids),
                "api_count": len(api_recipe_ids)
            }
            
    except httpx.TimeoutException:
        logger.error("Timeout while calling Spoonacular API")
        raise HTTPException(status_code=504, detail="External API timeout")
    except httpx.RequestError as e:
        logger.error(f"Request error: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Failed to connect to recipe API: {str(e)}")
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.get("/{recipe_id}/information")
async def get_recipe_information(
    recipe_id: int,
    includeNutrition: bool = True,
    db: Session = Depends(get_db)
):
    """Get detailed information about a specific recipe - checks database first, then API"""
#    if recipe_id in MOCK_RECIPE_DB:
#        logger.info(f"Returning MOCK details for recipe {recipe_id}")
#       print("hello")
#       return MOCK_RECIPE_DB[recipe_id]
    
    # First, try to get from database
    db_recipe = db.query(models.Recipe).filter(
        models.Recipe.recipe_id == recipe_id
    ).first()
    
    if db_recipe:
        # Check if we have complete recipe data (not just search results)
        # Search results only save basic fields, full details include instructions and ingredients
        has_complete_data = (
            db_recipe.extended_ingredients is not None and 
            db_recipe.analyzed_instructions is not None
        )
        
        if has_complete_data:
            logger.info(f"Recipe {recipe_id} found in database with complete data, returning cached version")
            # Convert database model to dict format matching Spoonacular API
            # NOTE* this needs to now include cuisines when inserting into database
            return {
                "id": db_recipe.recipe_id,
                "title": db_recipe.title,
                "image": db_recipe.image,
                "servings": db_recipe.servings,
                "readyInMinutes": db_recipe.ready_in_minutes,
                "summary": db_recipe.summary,
                "instructions": db_recipe.instructions,
                "analyzedInstructions": db_recipe.analyzed_instructions,
                "extendedIngredients": db_recipe.extended_ingredients,
                "nutrition": db_recipe.nutrition
            }
        else:
            logger.info(f"Recipe {recipe_id} found in database but has incomplete data, fetching full details from API")
    
    # If not in database, fetch from API
    logger.info(f"Recipe {recipe_id} not in database, fetching from Spoonacular API")
    SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")
    if not SPOONACULAR_API_KEY:
        logger.error("Spoonacular API key not configured")
        raise HTTPException(status_code=500, detail="API key not configured")
    
    logger.info(f"Fetching recipe information for recipe {recipe_id}, Nutrition: (includeNutrition={includeNutrition})")
    
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            response = await client.get(
                f"https://api.spoonacular.com/recipes/{recipe_id}/information",
                params={
                    "includeNutrition": "true" if includeNutrition else "false",
                    "apiKey": SPOONACULAR_API_KEY
                }
            )
            
            if response.status_code != 200:
                logger.error(f"Spoonacular API error: {response.text}")
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Spoonacular API error: {response.text}"
                )
                #if response.status_code == 402:
                    #logger.error("Spooonacular API: Hit Request limit for the day")
                    #if recipe_id in MOCK_RECIPE_DB:
                    #    return MOCK_RECIPE_DB.get(recipe_id)
                
                #logger.error(f"Spoonacular API error: {response.text}")
                #logger.info("🔄 Serving Default Mock Recipe (Banana Bread) as fallback")
                #fallback_recipe = MOCK_RECIPE_DB[999005].copy()
                #fallback_recipe['title'] = f"[Demo] {fallback_recipe['title']}" # Optional: mark as demo
                #return fallback_recipe
            
                
            data = response.json()
            logger.info(f"Successfully fetched recipe {recipe_id}")
            
            # Save to database for future use
            try:
                save_recipe_to_db(data, db)
            except Exception as e:
                logger.error(f"Failed to save recipe {recipe_id} to database: {e}")
            
            return data
            
    except httpx.TimeoutException:
        logger.error("Timeout while calling Spoonacular API")
        raise HTTPException(status_code=504, detail="External API timeout")
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

def save_recipe_to_db(recipe_data: dict, db: Session):
    """Helper function to save or update recipe details in the database"""
    recipe_id = recipe_data.get('id')
    
    # Check if recipe already exists
    existing_recipe = db.query(models.Recipe).filter(
        models.Recipe.recipe_id == recipe_id
    ).first()
    
    if existing_recipe:
        # Update existing recipe
        existing_recipe.title = recipe_data.get('title')
        existing_recipe.image = recipe_data.get('image')
        existing_recipe.servings = recipe_data.get('servings')
        existing_recipe.ready_in_minutes = recipe_data.get('readyInMinutes')
        existing_recipe.summary = recipe_data.get('summary')
        existing_recipe.instructions = recipe_data.get('instructions')
        existing_recipe.analyzed_instructions = recipe_data.get('analyzedInstructions')
        existing_recipe.extended_ingredients = recipe_data.get('extendedIngredients')
        existing_recipe.nutrition = recipe_data.get('nutrition')
        existing_recipe.cuisines = recipe_data.get('cuisines')
        existing_recipe.diets = recipe_data.get('diets')
        logger.info(f"Updated recipe {recipe_id} in database")
    else:
        # Create new recipe
        new_recipe = models.Recipe(
            recipe_id=recipe_id,
            title=recipe_data.get('title'),
            image=recipe_data.get('image'),
            servings=recipe_data.get('servings'),
            ready_in_minutes=recipe_data.get('readyInMinutes'),
            summary=recipe_data.get('summary'),
            instructions=recipe_data.get('instructions'),
            analyzed_instructions=recipe_data.get('analyzedInstructions'),
            extended_ingredients=recipe_data.get('extendedIngredients'),
            nutrition=recipe_data.get('nutrition'),
            cuisines=recipe_data.get('cuisines'),
            diets=recipe_data.get('diets')
        )
        db.add(new_recipe)
        logger.info(f"Saved new recipe {recipe_id} to database")
    
    db.commit()


@router.get("/user/{user_id}/recipes")
async def get_user_recipes_bulk(user_id: int, db: Session = Depends(get_db)):
    """Get detailed recipe information for all recipes saved for a user"""
    
    logger.info(f"="*50)
    logger.info(f"GET /recipes/user/{user_id}/recipes - START")
    logger.info(f"="*50)
    
    # Validate API key
    if not SPOONACULAR_API_KEY:
        logger.error("SPOONACULAR_API_KEY is not set")
        raise HTTPException(status_code=500, detail="API key not configured")
    
    # Fetch recipe IDs from user_recipe table
    user_recipes = db.query(models.UserRecipe).filter(
        models.UserRecipe.user_id == user_id
    ).all()
    
    if not user_recipes:
        logger.warning(f"No recipes found for user {user_id}")
        # Import mock data for new users
        from .mockData import MOCK_RECIPE_DB
        mock_recipes = list(MOCK_RECIPE_DB.values())
        return {
            "user_id": user_id,
            "recipes": mock_recipes,
            "count": len(mock_recipes)
        }
    
    # Log the actual UserRecipe objects
    for i, ur in enumerate(user_recipes):
        logger.info(f"UserRecipe {i}: user_id={ur.user_id}, recipe_ids={ur.recipe_ids}")
    
    # Extract recipe IDs from comma-separated text field
    recipe_ids = []
    for ur in user_recipes:
        if ur.recipe_ids:
            # Split comma-separated recipe IDs and convert to integers
            ids = [int(id.strip()) for id in ur.recipe_ids.split(',') if id.strip().isdigit()]
            recipe_ids.extend(ids)
            logger.info(f"Extracted recipe IDs from user {ur.user_id}: {ids}")
    
    logger.info(f"Total recipe IDs extracted: {recipe_ids}")
    
    # First, check which recipes are already in the database
    cached_recipes = []
    missing_recipe_ids = []

    # NOTE* this needs to now include cuisines 
    for rid in recipe_ids:
        db_recipe = db.query(models.Recipe).filter(models.Recipe.recipe_id == rid).first()
        if db_recipe and db_recipe.title:  # Make sure it has data
            cached_recipes.append({
                "id": db_recipe.recipe_id,
                "title": db_recipe.title,
                "image": db_recipe.image,
                "servings": db_recipe.servings,
                "readyInMinutes": db_recipe.ready_in_minutes,
                "summary": db_recipe.summary,
                "instructions": db_recipe.instructions,
                "analyzedInstructions": db_recipe.analyzed_instructions,
                "extendedIngredients": db_recipe.extended_ingredients,
                "nutrition": db_recipe.nutrition
            })
            logger.info(f"Recipe {rid} found in database cache")
        else:
            missing_recipe_ids.append(rid)
    
    logger.info(f"Found {len(cached_recipes)} recipes in DB, {len(missing_recipe_ids)} need API fetch")
    
    # If all recipes are cached, skip API call entirely
    if not missing_recipe_ids:
        logger.info("All recipes found in database - skipping API call")
        recipes = cached_recipes
    else:
        # Only fetch missing recipes from API
        ids_param = ",".join(str(id) for id in missing_recipe_ids)
        logger.info(f"Fetching {len(missing_recipe_ids)} recipes from API: {ids_param}")
        
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                response = await client.get(
                    "https://api.spoonacular.com/recipes/informationBulk",
                    params={
                        "ids": ids_param,
                        "includeNutrition": "true",
                        "apiKey": SPOONACULAR_API_KEY
                    }
                )
                
                if response.status_code != 200:
                    logger.error(f"Spoonacular API error: {response.text}")
                    
                    if response.status_code == 402:
                        logger.warning("⚠️  API limit reached - using cached recipes only")
                        # Just use what we have cached
                        recipes = cached_recipes
                    else:
                        # For other errors, still return cached recipes if we have any
                        if cached_recipes:
                            logger.warning(f"API error but returning {len(cached_recipes)} cached recipes")
                            recipes = cached_recipes
                        else:
                            raise HTTPException(
                                status_code=response.status_code,
                                detail=f"Spoonacular API error: {response.text}"
                            )
                else:
                    api_recipes = response.json()
                    logger.info(f"Retrieved {len(api_recipes)} recipes from API")
                    
                    # Save API recipes to database
                    for recipe in api_recipes:
                        try:
                            save_recipe_to_db(recipe, db)
                        except Exception as e:
                            logger.error(f"Failed to save recipe {recipe.get('id')} to database: {e}")
                    
                    # Combine cached + API recipes
                    recipes = cached_recipes + api_recipes
                    
        except httpx.TimeoutException:
            logger.error("Timeout while calling Spoonacular API")
            if cached_recipes:
                logger.warning(f"Timeout but returning {len(cached_recipes)} cached recipes")
                recipes = cached_recipes
            else:
                raise HTTPException(status_code=504, detail="External API timeout")
        except httpx.RequestError as e:
            logger.error(f"Request error: {str(e)}")
            if cached_recipes:
                logger.warning(f"Request error but returning {len(cached_recipes)} cached recipes")
                recipes = cached_recipes
            else:
                raise HTTPException(status_code=502, detail=f"Failed to connect to recipe API: {str(e)}")
    
    # Now adds scores to recipes
    # Gets scores from user_recipe_scores table
    recipe_scores_query = db.query(models.UserRecipeScores).filter(
        models.UserRecipeScores.user_id == user_id,
        models.UserRecipeScores.recipe_id.in_(recipe_ids)
    ).all()
    # Map of recipe_id -> score
    score_map = {score.recipe_id: score.recipe_score for score in recipe_scores_query}
    logger.info(f"Found scores for {len(score_map)} recipes")
    # Add scores to recipes
    for recipe in recipes:
        recipe_id = recipe['id']
        recipe['pantry_score'] = score_map.get(recipe_id, 0.0)  # Mena - Assuming 0 if no score, feel free to change
    # Sort by score (highest score first)
    recipes.sort(key=lambda r: r.get('pantry_score', 0), reverse=True)
    logger.info(f"Everything works, now sorted by score")
    
    return {
        "user_id": user_id,
        "recipes": recipes,
        "count": len(recipes)
    }


#create a get scored recipes router to connect to the frontend 
@router.get("/storedRecipeScores/{user_id}")
def get_user_recipe_scores(user_id:int, db: Session = Depends(get_db)):
    results = (
        db.query(models.UserRecipeScores)
        .filter(models.UserRecipeScores.user_id == user_id)
        .order_by(models.UserRecipeScores.recipe_score.desc()) # Sort high to low
        .all()
    )
    return {
        "user_id": user_id,
        "scored_recipes": [
            {
                "recipe_id": row.recipe_id,
                "score": row.recipe_score
            }
            for row in results
        ]
    }
#this exists for testing the algorithm purpose
@router.get("/{user_id}/testingHistoryRecommendations")
async def history_recommendations(
    user_id: int,
    db: Session = Depends(get_db)
):
    rec_ids = await recommend_from_cook_history(db, user_id)
    return {"user_id": user_id, "recommendation_ids": rec_ids}


@router.get("/{user_id}/getHistoryRecommendations")
async def get_history_recommendations(user_id:int, db: Session = Depends(get_db)):
    logger.info(f"="*50)
    logger.info(f"GET /recipes/{user_id}/getHistoryRecommendations - START")
    logger.info(f"="*50)
    cache = db.query(models.HistoryRecommendationCache).filter(
        models.HistoryRecommendationCache.user_id == user_id
    ).first()

    if not cache or not cache.recipe_ids:
        logger.warning(f"No history recommendations found for user {user_id}")
        return {"user_id": user_id, "recipes": [], "count": 0}

    recipe_ids = [int(i) for i in cache.recipe_ids.split(",") if i.strip().isdigit()]
    logger.info(f"Found {len(recipe_ids)} cached history recommendation IDs for user {user_id}")

    # Bulk fetch all recipes from DB in single query
    db_recipes = db.query(models.Recipe).filter(
        models.Recipe.recipe_id.in_(recipe_ids)
    ).all()
    
    # Create map for fast lookup
    db_recipe_map = {r.recipe_id: r for r in db_recipes}
    
    cached_recipes = []
    missing_recipe_ids = []

    for rid in recipe_ids:
        db_recipe = db_recipe_map.get(rid)
        if db_recipe and db_recipe.title:
            cached_recipes.append({
                "id": db_recipe.recipe_id,
                "title": db_recipe.title,
                "image": db_recipe.image,
                "servings": db_recipe.servings,
                "readyInMinutes": db_recipe.ready_in_minutes,
                "summary": db_recipe.summary,
                "instructions": db_recipe.instructions,
                "analyzedInstructions": db_recipe.analyzed_instructions,
                "extendedIngredients": db_recipe.extended_ingredients,
                "nutrition": db_recipe.nutrition
            })
        else:
            missing_recipe_ids.append(rid)

    logger.info(f"Found {len(cached_recipes)} in DB, {len(missing_recipe_ids)} need API fetch")

    if not missing_recipe_ids:
        logger.info("All history recipes found in database - skipping API call")
        recipes = cached_recipes
    else:
        if not SPOONACULAR_API_KEY:
            logger.error("SPOONACULAR_API_KEY is not set")
            raise HTTPException(status_code=500, detail="API key not configured")

        ids_param = ",".join(str(i) for i in missing_recipe_ids)
        logger.info(f"Fetching {len(missing_recipe_ids)} history recipes from API: {ids_param}")

        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                response = await client.get(
                    "https://api.spoonacular.com/recipes/informationBulk",
                    params={
                        "ids": ids_param,
                        "includeNutrition": "true",
                        "apiKey": SPOONACULAR_API_KEY
                    }
                )

            if response.status_code != 200:
                logger.error(f"Spoonacular API error: {response.text}")
                if cached_recipes:
                    logger.warning(f"API error but returning {len(cached_recipes)} cached recipes")
                    recipes = cached_recipes
                else:
                    raise HTTPException(status_code=response.status_code, detail=f"Spoonacular API error: {response.text}")
            else:
                api_recipes = response.json()
                logger.info(f"Retrieved {len(api_recipes)} recipes from API")

                for recipe in api_recipes:
                    try:
                        save_recipe_to_db(recipe, db)
                    except Exception as e:
                        logger.error(f"Failed to save recipe {recipe.get('id')} to database: {e}")

                recipes = cached_recipes + api_recipes

        except httpx.TimeoutException:
            logger.error("Timeout while calling Spoonacular API")
            if cached_recipes:
                recipes = cached_recipes
            else:
                raise HTTPException(status_code=504, detail="External API timeout")
        except httpx.RequestError as e:
            logger.error(f"Request error: {str(e)}")
            if cached_recipes:
                recipes = cached_recipes
            else:
                raise HTTPException(status_code=502, detail=f"Failed to connect to recipe API: {str(e)}")

    # Preserve the order from the cache (newest recommendations first)
    order_map = {rid: idx for idx, rid in enumerate(recipe_ids)}
    recipes.sort(key=lambda r: order_map.get(r["id"], len(recipe_ids)))

    logger.info(f"GET /recipes/{user_id}/getHistoryRecommendations - COMPLETE")

    return {
        "user_id": user_id,
        "recipes": recipes,
        "count": len(recipes)
    }


@router.get("/{user_id}/getQuickAndEasy")
async def get_quick_and_easy_recipes(user_id: int, limit: int = 20, db: Session = Depends(get_db)):
    """
    Get quick recipes (under 30 minutes) from local DB.
    Excludes pantry and history recommendations for variety.
    """
    logger.info(f"GET /recipes/{user_id}/getQuickAndEasy - START")
    
    # Get pantry recipe IDs to exclude
    pantry_recipes = db.query(models.UserRecipe).filter(
        models.UserRecipe.user_id == user_id
    ).first()
    
    exclude_ids = set()
    if pantry_recipes and pantry_recipes.recipe_ids:
        exclude_ids = set(int(rid) for rid in pantry_recipes.recipe_ids.split(",") if rid.strip())
    
    # Get history recipe IDs to exclude
    history_cache = db.query(models.HistoryRecommendationCache).filter(
        models.HistoryRecommendationCache.user_id == user_id
    ).first()
    
    if history_cache and history_cache.recipe_ids:
        history_ids = set(int(rid) for rid in history_cache.recipe_ids.split(",") if rid.strip())
        exclude_ids.update(history_ids)
    
    # Get user dietary preferences
    user_prefs = db.query(models.DietaryRestriction).filter(
        models.DietaryRestriction.user_id == user_id
    ).first()
    
    # Query for quick recipes (under 30 minutes)
    query = db.query(models.Recipe).filter(
        models.Recipe.ready_in_minutes.isnot(None),
        models.Recipe.ready_in_minutes <= 30,
        models.Recipe.ready_in_minutes > 0
    )
    
    if exclude_ids:
        query = query.filter(models.Recipe.recipe_id.notin_(exclude_ids))
    
    quick_recipes = query.limit(limit * 3).all()
    
    # Filter by dietary preferences
    filtered_recipes = []
    if user_prefs:
        disliked = set()
        if user_prefs.disliked_ingredients:
            disliked = set(i.strip().lower() for i in user_prefs.disliked_ingredients.split(","))
        
        for recipe in quick_recipes:
            # Check diets
            if user_prefs.diet_type and recipe.diets:
                user_diets = [d.strip().lower() for d in user_prefs.diet_type.split(",") if d.strip().lower() != "none"]
                recipe_diets = [d.lower() for d in recipe.diets]
                if user_diets and not any(d in recipe_diets for d in user_diets):
                    continue
            
            # Check disliked ingredients
            if disliked and recipe.extended_ingredients:
                ingredient_names = [ing.get("name", "").lower() for ing in recipe.extended_ingredients]
                if any(d in " ".join(ingredient_names) for d in disliked):
                    continue
            
            filtered_recipes.append(recipe)
            if len(filtered_recipes) >= limit:
                break
    else:
        filtered_recipes = quick_recipes[:limit]
    
    # Format response
    recipes = []
    for recipe in filtered_recipes:
        recipes.append({
            "id": recipe.recipe_id,
            "title": recipe.title,
            "image": recipe.image,
            "servings": recipe.servings,
            "readyInMinutes": recipe.ready_in_minutes,
            "summary": recipe.summary,
            "instructions": recipe.instructions,
            "analyzedInstructions": recipe.analyzed_instructions,
            "extendedIngredients": recipe.extended_ingredients,
            "nutrition": recipe.nutrition
        })
    
    logger.info(f"Found {len(recipes)} quick & easy recipes for user {user_id}")
    
    return {
        "user_id": user_id,
        "recipes": recipes,
        "count": len(recipes)
    }


@router.get("/{user_id}/getTrending")
async def get_trending_recipes(user_id: int, limit: int = 20, db: Session = Depends(get_db)):
    """
    Get trending recipes based on how many times they've been cooked across all users.
    Excludes pantry and history recommendations for variety.
    """
    logger.info(f"GET /recipes/{user_id}/getTrending - START")
    
    from sqlalchemy import func
    
    # Get pantry recipe IDs to exclude
    pantry_recipes = db.query(models.UserRecipe).filter(
        models.UserRecipe.user_id == user_id
    ).first()
    
    exclude_ids = set()
    if pantry_recipes and pantry_recipes.recipe_ids:
        exclude_ids = set(int(rid) for rid in pantry_recipes.recipe_ids.split(",") if rid.strip())
    
    # Get history recipe IDs to exclude
    history_cache = db.query(models.HistoryRecommendationCache).filter(
        models.HistoryRecommendationCache.user_id == user_id
    ).first()
    
    if history_cache and history_cache.recipe_ids:
        history_ids = set(int(rid) for rid in history_cache.recipe_ids.split(",") if rid.strip())
        exclude_ids.update(history_ids)
    
    # Get user dietary preferences
    user_prefs = db.query(models.DietaryRestriction).filter(
        models.DietaryRestriction.user_id == user_id
    ).first()
    
    # Get most cooked recipes across all users
    trending_query = (
        db.query(
            models.CookedRecipeEvent.recipe_id,
            func.count(models.CookedRecipeEvent.id).label("cook_count")
        )
        .group_by(models.CookedRecipeEvent.recipe_id)
        .order_by(func.count(models.CookedRecipeEvent.id).desc())
    )
    
    if exclude_ids:
        trending_query = trending_query.filter(
            models.CookedRecipeEvent.recipe_id.notin_(exclude_ids)
        )
    
    trending_results = trending_query.limit(limit * 3).all()
    
    if not trending_results:
        logger.warning(f"No trending recipes found for user {user_id}")
        return {"user_id": user_id, "recipes": [], "count": 0}
    
    # Get recipe IDs
    recipe_ids = [r.recipe_id for r in trending_results]
    
    # Bulk fetch recipe details
    db_recipes = db.query(models.Recipe).filter(
        models.Recipe.recipe_id.in_(recipe_ids)
    ).all()
    
    # Create map and preserve order
    recipe_map = {r.recipe_id: r for r in db_recipes}
    
    # Filter by dietary preferences
    filtered_recipes = []
    if user_prefs:
        disliked = set()
        if user_prefs.disliked_ingredients:
            disliked = set(i.strip().lower() for i in user_prefs.disliked_ingredients.split(","))
        
        for rid in recipe_ids:
            recipe = recipe_map.get(rid)
            if not recipe:
                continue
                
            # Check diets
            if user_prefs.diet_type and recipe.diets:
                user_diets = [d.strip().lower() for d in user_prefs.diet_type.split(",") if d.strip().lower() != "none"]
                recipe_diets = [d.lower() for d in recipe.diets]
                if user_diets and not any(d in recipe_diets for d in user_diets):
                    continue
            
            # Check disliked ingredients
            if disliked and recipe.extended_ingredients:
                ingredient_names = [ing.get("name", "").lower() for ing in recipe.extended_ingredients]
                if any(d in " ".join(ingredient_names) for d in disliked):
                    continue
            
            filtered_recipes.append(recipe)
            if len(filtered_recipes) >= limit:
                break
    else:
        filtered_recipes = [recipe_map.get(rid) for rid in recipe_ids[:limit] if recipe_map.get(rid)]
    
    recipes = []
    for recipe in filtered_recipes:
        if recipe:
            recipes.append({
                "id": recipe.recipe_id,
                "title": recipe.title,
                "image": recipe.image,
                "servings": recipe.servings,
                "readyInMinutes": recipe.ready_in_minutes,
                "summary": recipe.summary,
                "instructions": recipe.instructions,
                "analyzedInstructions": recipe.analyzed_instructions,
                "extendedIngredients": recipe.extended_ingredients,
                "nutrition": recipe.nutrition
            })
    
    logger.info(f"Found {len(recipes)} trending recipes for user {user_id}")
    
    return {
        "user_id": user_id,
        "recipes": recipes,
        "count": len(recipes)
    }


@router.get("/{user_id}/getGraphBasedRecommendations")
async def get_graph_based_recommendations(
    user_id: int,
    limit: int = 10,
    max_substitutions: int = 2,
    db: Session = Depends(get_db)
):
    """
    Get recipe recommendations using graph-based ingredient analysis
    
    This advanced algorithm:
    - Builds an ingredient co-occurrence graph from all recipes
    - Finds recipes that match user's pantry with intelligent substitutions
    - Scores recipes based on substitution quality, ingredient importance, and expiration urgency
    - Returns recommendations with substitution suggestions
    
    Args:
        user_id: User ID
        limit: Number of recommendations to return (default 10)
        max_substitutions: Maximum ingredient substitutions allowed per recipe (default 2)
    
    Returns:
        {
            "user_id": int,
            "recipes": [
                {
                    "id": int,
                    "title": str,
                    "image": str,
                    "score": float,
                    "has_substitutions": bool,
                    "substitutions": [
                        {
                            "original_name": str,
                            "substitute_name": str,
                            "confidence": float (0-1)
                        }
                    ],
                    "importance": float,
                    ...
                }
            ],
            "count": int
        }
    """
    try:
        logger.info(f"Getting graph-based recommendations for user {user_id}")
        
        # Call graph-based recommendation algorithm
        recommendations = await graph_based_recommendations(
            db=db,
            user_id=user_id,
            limit=limit,
            max_substitutions=max_substitutions
        )
        
        # Format response
        recipes = []
        for rec in recommendations:
            recipe = rec['recipe']
            recipes.append({
                "id": recipe.recipe_id,
                "title": recipe.title,
                "image": recipe.image,
                "servings": recipe.servings,
                "readyInMinutes": recipe.ready_in_minutes,
                "summary": recipe.summary,
                "instructions": recipe.instructions,
                "analyzedInstructions": recipe.analyzed_instructions,
                "extendedIngredients": recipe.extended_ingredients,
                "nutrition": recipe.nutrition,
                # Graph-specific fields
                "score": rec['score'],
                "has_substitutions": rec['has_substitutions'],
                "substitutions": rec['substitutions'],
                "importance": rec['importance'],
                "expiration_urgency": rec['expiration_urgency']
            })
        
        logger.info(f"Returning {len(recipes)} graph-based recommendations for user {user_id}")
        
        return {
            "user_id": user_id,
            "recipes": recipes,
            "count": len(recipes),
            "algorithm": "graph_based_with_substitutions"
        }
        
    except Exception as e:
        logger.error(f"Error generating graph-based recommendations for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{user_id}/getHybridRecommendations")
async def get_hybrid_recommendations(
    user_id: int,
    limit: int = 10,
    max_substitutions: int = 2,
    db: Session = Depends(get_db)
):
    """
    Get recipe recommendations using hybrid multi-criteria scoring algorithm.
    
    This is the unified recommendation system that combines:
    - Expiration urgency (40% weight) - Prioritizes recipes using expiring ingredients
    - Ingredient coverage (35% weight) - Maximizes pantry utilization with substitutions
    - Cuisine history match (25% weight) - Aligns with user's cooking preferences
    
    All components are normalized to [0, 1] and combined using weighted scoring.
    
    Args:
        user_id: User ID
        limit: Number of recommendations to return (default 10)
        max_substitutions: Maximum ingredient substitutions allowed per recipe (default 2)
    
    Returns:
        {
            "user_id": int,
            "recipes": [
                {
                    "id": int,
                    "title": str,
                    "image": str,
                    "score": float,
                    "component_scores": {
                        "expiration_urgency": float (0-1),
                        "ingredient_coverage": float (0-1),
                        "cuisine_history_match": float (0-1)
                    },
                    "has_substitutions": bool,
                    "substitutions": [...],
                    "importance": float,
                    ...
                }
            ],
            "count": int,
            "algorithm": "hybrid_multi_criteria"
        }
    """
    try:
        logger.info(f"Getting hybrid recommendations for user {user_id}")
        
        # Call hybrid recommendation algorithm with custom weights
        # Balanced approach: pantry optimization + user likes
        recommendations = await hybrid_recommendations(
            db=db,
            user_id=user_id,
            limit=limit,
            max_substitutions=max_substitutions,
            weights={
                'expiration': 0.40,  # Prioritize expiring ingredients
                'coverage': 0.35,    # Maximize pantry usage
                'favorites': 0.25    # Consider user's liked recipes
            }
        )
        
        # Format response
        recipes = []
        for rec in recommendations:
            recipe = rec['recipe']
            recipes.append({
                "id": recipe.recipe_id,
                "title": recipe.title,
                "image": recipe.image,
                "servings": recipe.servings,
                "readyInMinutes": recipe.ready_in_minutes,
                "summary": recipe.summary,
                "instructions": recipe.instructions,
                "analyzedInstructions": recipe.analyzed_instructions,
                "extendedIngredients": recipe.extended_ingredients,
                "nutrition": recipe.nutrition,
                # Hybrid-specific fields
                "score": rec['score'],
                "component_scores": rec['component_scores'],
                "has_substitutions": rec['has_substitutions'],
                "substitutions": rec['substitutions'],
                "importance": rec['importance'],
                "expiration_urgency": rec['expiration_urgency']
            })
        
        logger.info(f"Returning {len(recipes)} hybrid recommendations for user {user_id}")
        
        return {
            "user_id": user_id,
            "recipes": recipes,
            "count": len(recipes),
            "algorithm": "hybrid_multi_criteria",
            "weights": {
                "expiration_urgency": 0.40,
                "ingredient_coverage": 0.35,
                "cuisine_history_match": 0.25
            }
        }
        
    except Exception as e:
        logger.error(f"Error generating hybrid recommendations for user {user_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


"""
#rec_ids = recommend_from_cook_history(db=db, user_id=user_id, limit=limit, lookback=lookback)

    if not rec_ids:
        return {"user_id": user_id, "recommendations": [], "message": "No recommendations yet."}
    
    recipes = db.query(models.Recipe).filter(models.Recipe.recipe_id.in_(rec_ids)).all()
    recipe_map = {r.recipe_id: r for r in recipes}

    return {
        "user_id": user_id,
        "recommendations": [
            {
                "id": rid,
                "title": recipe_map[rid].title,
                "image": recipe_map[rid].image,
                "ready_in_minutes": recipe_map[rid].ready_in_minutes,
                "servings": recipe_map[rid].servings,
            }
            for rid in rec_ids
            if rid in recipe_map
        ],
    }
"""