from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import date, timedelta, datetime
import dateutil.parser
from sqlalchemy import func, or_
import os
import requests
from app.services.background_jobs import update_recipe_scores_background_task, update_recipe_history_background_task
# Imports based on your project structure
from db.rds_db import SessionLocal
from db import models 
import logging
from app.routers.auth_helpers import decode_token
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from calendar import monthrange
from .mockData import MOCK_RECIPE_DB 

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/pantry",
    tags=["pantry"],
    responses={404: {"description": "Not found"}},
)
SPOON_API_KEY = os.getenv("SPOONACULAR_API_KEY") 

bearer = HTTPBearer(auto_error = True)

# get db since it's not in rds_db.py
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# schema
class PantryAddRequest(BaseModel):
    user_id: int
    item_name: str
    item_id: int | None = None  # Optional spoonacular_id from grocery list
    expiration_date: str | None = None
    category: str | None = None
    #should never be true but adding just in case
    force_create: bool = False


@router.post("/add")
def add_to_pantry(request: PantryAddRequest, background_task: BackgroundTasks, db: Session = Depends(get_db)):
    print("CATEGORY RECEIVED:", request.category)
    logger.info(f"PANTRY: Received request to add item: {request.item_name}, item_id: {request.item_id}")
    # normalize incoming name
    normalized_name = request.item_name.strip().lower()
    
    # If item_id (spoonacular_id) is provided, prioritize lookup by ID
    if request.item_id:
        logger.info(f"Looking up store item by spoonacular_id: {request.item_id}")
        store_item = (
            db.query(models.StoreItem)
            .filter(models.StoreItem.spoonacular_id == request.item_id)
            .first()
        )
        if store_item:
            logger.info(f"Found existing store item by spoonacular_id: {store_item.item_name} (id: {store_item.item_id})")
        else:
            logger.info(f"No store item found with spoonacular_id: {request.item_id}")
    else:
        # Check if item exists in StoreItem by name
        store_item = (
            db.query(models.StoreItem)
            .filter(func.lower(models.StoreItem.item_name) == normalized_name)
            .first()
        )
    
    
    #fuzzy finder: check if we have a similar item
    # We only do this check if we aren't "forcing" the creation AND no item_id was provided
    # If item_id is provided (from grocery list), we trust that ID and skip fuzzy matching
    if not store_item and not request.force_create and not request.item_id:
        suggestions = db.query(models.StoreItem).filter(
            or_(
                # Case A: Input "Motts Apple Sauce" contains existing item "Apple Sauce"
                func.strpos(normalized_name, func.lower(models.StoreItem.item_name)) > 0,
                # Case B: Existing item "Green Apple" contains input "Apple"
                models.StoreItem.item_name.ilike(f"%{normalized_name}%")
            )
        ).order_by(func.length(models.StoreItem.item_name).desc()).limit(3).all()

        # If we found matches, STOP and tell the frontend.
        if suggestions:
            return {
                "status": "ambiguous",
                "matches": [s.item_name for s in suggestions]
            }
    
    
    
    #If not, create it
    if not store_item:
        # If item_id (spoonacular_id) was provided, use it directly
        if request.item_id:
            logger.info(f"Creating new store item with spoonacular_id: {request.item_id}")
            spoon_id = request.item_id
            real_name = request.item_name
            image = ""
        else:
            # No item_id provided, do Spoonacular API lookup
            url = f"https://api.spoonacular.com/food/ingredients/search"
            params = {
                "query": normalized_name,
                "number": 1,
                "apiKey": SPOON_API_KEY
            }

            spoon_res = requests.get(url, params=params)
            data = spoon_res.json()

            # If Spoonacular found nothing = reject
            if not data.get("results"):
                raise HTTPException(
                    status_code=400,
                    detail=f"Ingredient '{request.item_name}' not found in database or Spoonacular."
                )

            result = data["results"][0]
            spoon_id = result["id"]
            real_name = result["name"]
            image = result.get("image", "")

        # Only create if it doesn't exist by spoonacular_id
        if not store_item:
            # 3. Create a real StoreItem entry with the actual Spoonacular ID
            store_item = models.StoreItem(
                item_name=real_name,
                spoonacular_id=spoon_id,
                image_url=image,  # FIX: store ONLY filename
                #shelf_life=7  # can improve later using proper shelf life table
            )
            print("inserting into database")
            db.add(store_item)
            db.commit()
            db.refresh(store_item)

    if request.expiration_date:
        # Use the date from the UI
        final_exp_date = dateutil.parser.parse(request.expiration_date).date()
    else:
        # Fallback to default logic
        final_exp_date = date.today() + timedelta(days= 7)
        
    #Link User and Item in PantryItem
    new_pantry_item = models.PantryItem(
        user_id=request.user_id,
        item_id=store_item.item_id,
        date_added=date.today(),
        expiration_date=final_exp_date,
        category=request.category
    )
    
    db.add(new_pantry_item)
    db.commit()
    db.refresh(new_pantry_item)
    
    background_task.add_task(update_recipe_scores_background_task, request.user_id)
    
    return {
        "status": "success", 
        "item": store_item.item_name, 
        "pantry_id": new_pantry_item.pantry_item_id
    }

@router.get("/user/{user_id}")
def get_user_pantry(user_id: int, db: Session = Depends(get_db)):

    BASE = "https://spoonacular.com/cdn/ingredients_500x500/"

    items = (
        db.query(models.PantryItem)
        .filter(models.PantryItem.user_id == user_id)
        .all()
    )

    # FIX: must live inside this function
    def fix_image(url):
        if not url:
            return None
        if url.startswith("http"):
            return url
        return f"{BASE}{url}"
    
    
    # Healthy habits section to help direct users in a nutritional sense (feedback from professor)
    categories_present = set()
    for i in items:
        if i.category:
            categories_present.add(i.category.lower())
            
    # habits = []
    # if not items:
    #     habits.append("🛒 Time for a grocery run to fill up your PocketPantry!")
    # else:
    #     if "produce" not in categories_present:
    #         habits.append("🍎 Consider stocking up on fresh produce!")
    #     if "dairy" not in categories_present:
    #         habits.append("🥛 Running low on dairy or calcium-rich items.")
    #     if "grains" not in categories_present:
    #         habits.append("🌾 Don't forget some healthy whole grains!")
    #         
    #     # If they have all the targeted categories
    #     if not habits:
    #         habits.append("🌟 Your pantry is looking wonderfully balanced!")

    
    return {
        "items": [
            {
                "pantry_item_id": i.pantry_item_id,
                "name": i.store_item.item_name,
                "spoonacular_id": i.store_item.spoonacular_id,
                "image_url": fix_image(i.store_item.image_url),
                "expiration_date": i.expiration_date,
                "category": i.category
            }
            for i in items
        ],
        "healthy_habits": []
    }

@router.delete("/{pantry_item_id}")
def delete_pantry_item(pantry_item_id: int, background_task: BackgroundTasks, db: Session = Depends(get_db)):

    item = db.query(models.PantryItem).filter(models.PantryItem.pantry_item_id == pantry_item_id).first()

    if not item:
        raise HTTPException(status_code=404, detail="Pantry item not found")

    user_id = item.user_id

    # imapct log (always log the deletion)
    deleted_date = date.today()
    exp = item.expiration_date

    counted_as_saved = bool(exp and deleted_date <= exp)

    db.add(
        models.PantryImpactLog(
            user_id=item.user_id,
            pantry_item_id=item.pantry_item_id,
            deleted_date=deleted_date,
            expiration_date=exp,
            counted_as_saved=counted_as_saved,
        )
    )

    db.delete(item)
    db.commit()

    # re-score after deletion — a removed item changes urgency rankings
    background_task.add_task(update_recipe_scores_background_task, user_id)

    return {"status": "deleted", "id": pantry_item_id}

class PantryUpdateRequest(BaseModel):
    item_name: str | None = None
    expiration_date: str | None = None
    category: str | None = None

@router.put("/{pantry_item_id}")
def update_pantry_item(pantry_item_id: int, request: PantryUpdateRequest, background_task: BackgroundTasks, db: Session = Depends(get_db)):
    item = (
        db.query(models.PantryItem)
        .filter(models.PantryItem.pantry_item_id == pantry_item_id)
        .first()
    )

    if not item:
        raise HTTPException(status_code=404, detail="Pantry item not found")
    # for autofill
    if request.item_name:
        new_name = request.item_name.strip().lower()

        # try to find a storeitem with this name
        store_item = (
            db.query(models.StoreItem)
            .filter(func.lower(models.StoreItem.item_name) == new_name)
            .first()
        )

        # if not found, try spoonacular
        if not store_item:
            spoon = requests.get(
                "https://api.spoonacular.com/food/ingredients/search",
                params={"query": new_name, "number": 1, "apiKey": SPOON_API_KEY},
            ).json()

            if not spoon.get("results"):
                raise HTTPException(status_code=400, detail="ingredient not found")

            result = spoon["results"][0]
            spoon_id = result["id"]
            real_name = result["name"]
            image = result.get("image", "")

            # check if a storeitem already uses this spoonacular id
            store_item = (
                db.query(models.StoreItem)
                .filter(models.StoreItem.spoonacular_id == spoon_id)
                .first()
            )

            # if still nothing, create a storeitem entry
            if not store_item:
                store_item = models.StoreItem(
                    item_name=real_name,
                    spoonacular_id=spoon_id,
                    image_url=image,
                    #shelf_life=7
                )
                db.add(store_item)
                db.commit()
                db.refresh(store_item)

        # relink pantry item so it points to this ingredient
        item.item_id = store_item.item_id
    # Update expiration date
    if request.expiration_date:
        item.expiration_date = dateutil.parser.parse(request.expiration_date).date()

    # Update category
    if request.category:
        item.category = request.category

    db.commit()
    db.refresh(item)

    background_task.add_task(update_recipe_scores_background_task, item.user_id)

    return {"status": "updated", "id": pantry_item_id}

@router.get("/validate/{query}")
def validate_item(query: str):
    normalized = query.strip().lower()

    # 1. Check StoreItem first
    store_items = (
        SessionLocal()
        .query(models.StoreItem)
        .filter(models.StoreItem.item_name.ilike(f"%{normalized}%"))
        .limit(5)
        .all()
    )

    results = [{"name": item.item_name} for item in store_items]

    if results:
        return {"results": results}

    # 2. Fallback → Spoonacular
    url = "https://api.spoonacular.com/food/ingredients/search"
    params = {
        "query": normalized,
        "number": 5,
        "apiKey": SPOON_API_KEY
    }

    spoon_res = requests.get(url, params=params).json()

    if spoon_res.get("results"):
        spoon_results = [{"name": r["name"]} for r in spoon_res["results"]]
        return {"results": spoon_results}

    return {"results": []}


# modify this to now insert the date and time and recipe_id of what the user cooked 
@router.post("/cook/{recipeID}")
def cook_recipe(recipeID: int, backgroundTask: BackgroundTasks, db: Session = Depends(get_db), credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    token = credentials.credentials
    token_data = decode_token(token)
    userID = token_data.user_id
    logger.info(f"Cooking Recipe {recipeID} for User {userID}")
    
    
    data = None
    if recipeID in MOCK_RECIPE_DB:
        logger.info(f" Recipe {recipeID} found in Mock Data. Using local ingredients.")
        data = MOCK_RECIPE_DB[recipeID]
    else:
        # Check database cache (Note: Added this so that the button works even if we run out of API calls)
        db_recipe = db.query(models.Recipe).filter(models.Recipe.recipe_id == recipeID).first()
        if db_recipe and db_recipe.extended_ingredients:
            logger.info(f"Recipe {recipeID} found in database cache. Using cached ingredients.")
            data = {"extendedIngredients": db_recipe.extended_ingredients}
        else:
            # Fallback to API
            url = f"https://api.spoonacular.com/recipes/{recipeID}/information"
            params = {
                "apiKey": SPOON_API_KEY,
                "includeNutrition": False
            }
            resp = requests.get(url, params=params)

            if not resp.ok:
                raise HTTPException(status_code=400, detail="Could not fetch recipe information from Spoonacular")
            data = resp.json()

    # Process ingredients
    ingredients = data.get("extendedIngredients", [])
    removed_items_names = []
    
    # Iterate through recipe ingredients
    for ingredient in ingredients:
        spoon_id = ingredient.get("id")
        
        if not spoon_id:
            continue
            
        # find a matching item in the User's Pantry using the token's user_id
        # fetch recipe details from Spoonacular
        # remove the ingredients that this recipe uses from the user's pantry etnrees
        # logger info 
        pantry_item = (
            db.query(models.PantryItem)
            .join(models.StoreItem)
            .filter(
                models.PantryItem.user_id == userID, # <--- Used here
                models.StoreItem.spoonacular_id == spoon_id
            )
            .first() 
        )
        
        if pantry_item:
            item_name = pantry_item.store_item.item_name
            removed_items_names.append(item_name)
            
            # --- Start of integration with impact widget (Yousra)
            # Has no effect on deletion, just logs any PantryItem deletion (manual delete, recipe-used) so the impact widget stays accurate
            deleted_date = date.today()
            exp = pantry_item.expiration_date 
            counted_as_saved = bool(exp and deleted_date <= exp)
            db.add(
                models.PantryImpactLog(
                    user_id=pantry_item.user_id,
                    pantry_item_id=pantry_item.pantry_item_id,
                    deleted_date=deleted_date,
                    expiration_date=exp,
                    counted_as_saved=counted_as_saved,
                    )
                )
           # ---  End of Integration 
           
            db.delete(pantry_item)

    # insert cooked event row for recipe history feature 
    cooked_event = models.CookedRecipeEvent(
        user_id=userID,
        recipe_id=recipeID,
        cooked_at=datetime.now(),
    )
    db.add(cooked_event)

    db.commit()

    # Re-score recipes for this user
    backgroundTask.add_task(update_recipe_scores_background_task, userID)
    
    # make history recommender call?
    backgroundTask.add_task(update_recipe_history_background_task, userID, recipeID)
    
    if not removed_items_names:
        return {
            "status": "warning", 
            "message": "Recipe cooked, but no matching ingredients were found in your pantry to remove."
        }
        
    return {
        "status": "success", 
        "message": "Ingredients removed from pantry",
        "removed_items": removed_items_names
    }

@router.get("/impact/monthly/{user_id}")
def get_monthly_impact(user_id: int, db: Session = Depends(get_db)):
    today = date.today()
    start = date(today.year, today.month, 1)
    end = date(today.year, today.month, monthrange(today.year, today.month)[1])

    saved_count = (
        db.query(models.PantryImpactLog)
        .filter(
            models.PantryImpactLog.user_id == user_id,
            models.PantryImpactLog.counted_as_saved == True,
            models.PantryImpactLog.deleted_date >= start,
            models.PantryImpactLog.deleted_date <= end,
        )
        .count()
    )

    return {"items_saved": saved_count}


@router.get("/stats/{user_id}")
def get_user_stats(user_id: int, db: Session = Depends(get_db)):
    """Get user stats for settings page: items saved (pantry count) and recipes tried"""
    
    # Count items currently in pantry
    pantry_count = (
        db.query(models.PantryItem)
        .filter(models.PantryItem.user_id == user_id)
        .count()
    )
    
    # Count recipes cooked (unique recipes)
    recipes_tried = (
        db.query(models.CookedRecipeEvent.recipe_id)
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .distinct()
        .count()
    )
    
    # Count items saved from waste (used before expiration)
    waste_reduced = (
        db.query(models.PantryImpactLog)
        .filter(
            models.PantryImpactLog.user_id == user_id,
            models.PantryImpactLog.counted_as_saved == True
        )
        .count()
    )
    
    user = db.query(models.User).filter(models.User.user_id == user_id).first()
    member_since = user.created_at.isoformat() if user and user.created_at else None
    
    return {
        "items_saved": pantry_count,
        "recipes_tried": recipes_tried,
        "waste_reduced": waste_reduced,
        "member_since": member_since
    }


@router.get("/check-ingredients/{recipe_id}")
def check_pantry_ingredients(
    recipe_id: int,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db)
):
    """
    Check which recipe ingredients the user has in their pantry or grocery list.
    Returns pantry_ids and grocery_ids for the frontend to determine icon state.
    """
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    # Get recipe ingredients from recipe_ingredients table
    recipe_ingredients = (
        db.query(models.RecipeIngredients)
        .filter(models.RecipeIngredients.recipe_id == recipe_id)
        .all()
    )
    
    # Get user's pantry items (spoonacular_ids)
    pantry_items = (
        db.query(models.StoreItem.spoonacular_id, models.StoreItem.item_name)
        .join(models.PantryItem, models.PantryItem.item_id == models.StoreItem.item_id)
        .filter(models.PantryItem.user_id == user_id)
        .all()
    )
    logger.info(f"User {user_id} pantry items: {[(item[0], item[1]) for item in pantry_items]}")
    pantry_spoonacular_ids = {item[0] for item in pantry_items if item[0] is not None}
    logger.info(f"Pantry spoonacular_ids: {pantry_spoonacular_ids}")
    
    # Get user's grocery list items (item_id is spoonacular_id)
    grocery_items = (
        db.query(models.GroceryListItem.item_id)
        .filter(models.GroceryListItem.user_id == user_id)
        .all()
    )
    grocery_spoonacular_ids = {item[0] for item in grocery_items if item[0] is not None}
    
    # Build result with status for each ingredient
    result = []
    for ri in recipe_ingredients:
        result.append({
            "spoonacular_id": ri.spoonacular_id,
            "item_name": ri.ingredient_name,
            "in_pantry": ri.spoonacular_id in pantry_spoonacular_ids,
            "in_grocery": ri.spoonacular_id in grocery_spoonacular_ids
        })
    
    return {
        "ingredients": result,
        "pantry_ids": list(pantry_spoonacular_ids),
        "grocery_ids": list(grocery_spoonacular_ids)
    }
