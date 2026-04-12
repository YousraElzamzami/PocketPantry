from datetime import datetime, date
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from db.rds_db import SessionLocal
from db import models
from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function



async def recipe_evaluation_function(db:Session, user_id:int ):
    from app.routers.recipes import get_user_recipes_bulk

    userRecipes = await get_user_recipes_bulk(user_id, db)
    #print(userRecipes)
    ingredientScores = ingredient_evaluation_function(db, user_id)
    # skip pantry items with no spoonacular ID — they can never match a recipe
    # ingredient, and including them would put a None key in the map which could
    # cause false matches if a recipe ingredient also comes back with id=None
    pantryScoreMap = {
        item['item_id']: item['score']
        for item in ingredientScores
        if item['item_id'] is not None
    }
    #print("pantryScoreMap", pantryScoreMap)
    recipeScores = {}

    recipesList = userRecipes.get('recipes',[])
    for recipe in recipesList:
        currRecipeScore = 0.0
        # using `or []` instead of .get(..., []) because the key is always present
        # in the dict but its value can be None — recipes saved as stubs from the
        # API search only store id/title/image and leave extended_ingredients as NULL.
        # .get() default only fires when the key is missing, not when the value is None,
        # so without this `for ingredient in None` would crash the whole scoring task
        currIngredientList = recipe.get('extendedIngredients') or []
        recipeID = recipe.get('id')
        #print("currIngredientList", currIngredientList)
        matched_count = 0
        for ingredient in currIngredientList:
            ing_id = ingredient.get('id')
            if ing_id in pantryScoreMap:
                currRecipeScore += pantryScoreMap[ing_id]
                matched_count += 1

        # multiply by matched_count so recipes covering more pantry items rank higher —
        # a recipe using 3 expiring items scores much higher than one using just 1
        currRecipeScore *= matched_count

        recipeScores[recipeID] = currRecipeScore
    
    return recipeScores


# go through every ingredient 
# check if the ingredient tag matches with the ingredient id of a pantry item score 
# sum




