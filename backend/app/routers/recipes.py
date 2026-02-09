from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
import httpx
import os
import logging
from db import models
from app.dependencies import get_db
#from .mockData import MOCK_RECIPE_DB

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
async def search_recipes(query: str, maxFat: int = None, number: int = 5):
    """Search for recipes from Spoonacular API based on query parameters"""
    
    # Validate API key
    if not SPOONACULAR_API_KEY:
        logger.error("SPOONACULAR_API_KEY is not set")
        raise HTTPException(status_code=500, detail="API key not configured")
    
    logger.info(f"Searching recipes: query={query}, maxFat={maxFat}, number={number}")
    
    try:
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
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Spoonacular API error: {response.text}"
                )
            
            data = response.json()
            logger.info(f"Successfully retrieved {len(data.get('results', []))} recipes")
            return data
            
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
    
    # Build query parameters based on user preferences
    # Removed expensive flags (addRecipeInformation, addRecipeInstructions, addRecipeNutrition) for now to save onAPI costs
    # We can still fetch these later in /user/{user_id}/recipes endpoint.
    params = {
        "instructionsRequired": "true",
        "ignorePantry": "false",
        "sort": "random",
        "number": 10,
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
                
                # If API limit reached (402), use mock data for testing
                #if response.status_code == 402:
                #    logger.warning("⚠️  API limit reached - using mock test data")
                #    recipes = [
                    #    {
                    #        "id": r_id,
                    #        "title": data["title"],
                    #        "image": data.get("image", ""),
                    #        "imageType": "jpg"
                    #    }
                        #for r_id, data in MOCK_RECIPE_DB.items()
                    #]
                    #recipes = [
                        #{"id": 999001, "title": "Grilled Chicken with Roasted Vegetables"},
                       # {"id": 999002, "title": "Creamy Tomato Pasta"},
                      #  {"id": 999003, "title": "Asian Stir-Fry Bowl"},
                       # {"id": 999004, "title": "Mediterranean Quinoa Salad"},
                       # {"id": 999005, "title": "Chocolate Chip Banana Bread"}
                   # ]
                #else:
                #    raise HTTPException(
                #        status_code=response.status_code,
                #        detail=f"Spoonacular API error: {response.text}"
                #    )
            else:
                data = response.json()
                recipes = data.get('results', [])
                logger.info(f"Retrieved {len(recipes)} personalized recipes") 
            
            # If no recipes found, log the full response for debugging
            if len(recipes) == 0:
                logger.warning(f"No recipes found! Full API response: {data}")
            
            # Extract recipe IDs and join as comma-separated string
            recipe_ids = [str(recipe['id']) for recipe in recipes]
            recipe_ids_str = ','.join(recipe_ids)
            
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
            logger.info(f"✅ SUCCESS: Saved {len(recipes)} recipe IDs to user_recipe table: {recipe_ids_str}")
            logger.info(f"="*50)
            logger.info(f"GET /recipes/personalized/{user_id} - COMPLETE")
            logger.info(f"="*50)

            # this could be another place to call the algorithm to run as a background task,
            # but it would need to happen after the stuff in this function has been completed
            
            return {
                "user_id": user_id,
                "recipes": recipes,
                "count": len(recipes)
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
        logger.info(f"Recipe {recipe_id} found in database, returning cached version")
        # Convert database model to dict format matching Spoonacular API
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
                
                logger.error(f"Spoonacular API error: {response.text}")
                logger.info("🔄 Serving Default Mock Recipe (Banana Bread) as fallback")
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
            nutrition=recipe_data.get('nutrition')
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
        return {
            "user_id": user_id,
            "recipes": [],
            "count": 0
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
    # Convert recipe IDs to strings for API call
    recipe_ids_str = [str(id) for id in recipe_ids]
    ids_param = ",".join(recipe_ids_str)
    logger.info(f"Recipe IDs as string: {recipe_ids_str}")
    
    logger.info(f"Fetching bulk recipe info for user {user_id}, recipe IDs: {ids_param}")
    
    try:
        # Call Spoonacular informationBulk endpoint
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
                
                # If API limit reached (402), return mock recipe data
                if response.status_code == 402:
                    logger.warning("⚠️  API limit reached - returning mock recipe details")
                    recipes = [
                        {
                            "id": 999001,
                            "title": "Grilled Chicken with Roasted Vegetables",
                            "image": "https://spoonacular.com/recipeImages/999001-312x231.jpg",
                            "servings": 4,
                            "readyInMinutes": 45,
                            "summary": "A healthy and delicious grilled chicken recipe with seasonal roasted vegetables.",
                            "nutrition": {
                                "nutrients": [
                                    {"name": "Calories", "amount": 350, "unit": "kcal"},
                                    {"name": "Fat", "amount": 12, "unit": "g"},
                                    {"name": "Carbohydrates", "amount": 25, "unit": "g"},
                                    {"name": "Protein", "amount": 35, "unit": "g"}
                                ]
                            }
                        },
                        {
                            "id": 999002,
                            "title": "Creamy Tomato Pasta",
                            "image": "https://spoonacular.com/recipeImages/999002-312x231.jpg",
                            "servings": 2,
                            "readyInMinutes": 25,
                            "summary": "Quick and easy pasta with a rich tomato cream sauce.",
                            "nutrition": {
                                "nutrients": [
                                    {"name": "Calories", "amount": 450, "unit": "kcal"},
                                    {"name": "Fat", "amount": 18, "unit": "g"},
                                    {"name": "Carbohydrates", "amount": 55, "unit": "g"},
                                    {"name": "Protein", "amount": 15, "unit": "g"}
                                ]
                            }
                        },
                        {
                            "id": 999003,
                            "title": "Asian Stir-Fry Bowl",
                            "image": "https://spoonacular.com/recipeImages/999003-312x231.jpg",
                            "servings": 3,
                            "readyInMinutes": 30,
                            "summary": "Colorful vegetable stir-fry with your choice of protein over rice.",
                            "nutrition": {
                                "nutrients": [
                                    {"name": "Calories", "amount": 380, "unit": "kcal"},
                                    {"name": "Fat", "amount": 10, "unit": "g"},
                                    {"name": "Carbohydrates", "amount": 48, "unit": "g"},
                                    {"name": "Protein", "amount": 22, "unit": "g"}
                                ]
                            }
                        },
                        {
                            "id": 999004,
                            "title": "Mediterranean Quinoa Salad",
                            "image": "https://spoonacular.com/recipeImages/999004-312x231.jpg",
                            "servings": 4,
                            "readyInMinutes": 20,
                            "summary": "Fresh and healthy quinoa salad with Mediterranean flavors.",
                            "nutrition": {
                                "nutrients": [
                                    {"name": "Calories", "amount": 280, "unit": "kcal"},
                                    {"name": "Fat", "amount": 8, "unit": "g"},
                                    {"name": "Carbohydrates", "amount": 42, "unit": "g"},
                                    {"name": "Protein", "amount": 12, "unit": "g"}
                                ]
                            }
                        },
                        {
                            "id": 999005,
                            "title": "Chocolate Chip Banana Bread",
                            "image": "https://spoonacular.com/recipeImages/999005-312x231.jpg",
                            "servings": 8,
                            "readyInMinutes": 60,
                            "summary": "Moist and delicious banana bread loaded with chocolate chips.",
                            "nutrition": {
                                "nutrients": [
                                    {"name": "Calories", "amount": 320, "unit": "kcal"},
                                    {"name": "Fat", "amount": 14, "unit": "g"},
                                    {"name": "Carbohydrates", "amount": 45, "unit": "g"},
                                    {"name": "Protein", "amount": 5, "unit": "g"}
                                ]
                            }
                        }
                    ]
                else:
                    raise HTTPException(
                        status_code=response.status_code,
                        detail=f"Spoonacular API error: {response.text}"
                    )
            else:
                recipes = response.json()
                logger.info(f"Retrieved detailed info for {len(recipes)} recipes")
            
            # Save each recipe to the database
            for recipe in recipes:
                try:
                    save_recipe_to_db(recipe, db)
                except Exception as e:
                    logger.error(f"Failed to save recipe {recipe.get('id')} to database: {e}")
            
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
            
    except httpx.TimeoutException:
        logger.error("Timeout while calling Spoonacular API")
        raise HTTPException(status_code=504, detail="External API timeout")
    except httpx.RequestError as e:
        logger.error(f"Request error: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Failed to connect to recipe API: {str(e)}")
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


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