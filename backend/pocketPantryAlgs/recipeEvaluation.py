from datetime import datetime, date
from typing import List, Dict, Any

from sqlalchemy.orm import Session
from db.rds_db import SessionLocal
from db import models
from app.routers.recipes import get_user_recipes_bulk
from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function



async def recipe_evaluation_function(db:Session, user_id:int ):
    userRecipes = await get_user_recipes_bulk(user_id, db)
    #print(userRecipes)
    ingredientScores = ingredient_evaluation_function(db, user_id)
    pantryScoreMap = {
        item['item_id']: item['score'] 
        for item in ingredientScores
    }
    recipeScores = {}

    recipesList = userRecipes.get('recipes',[])
    for recipe in recipesList:
        currRecipeScore = 0.0
        currIngredientList = recipe.get('extendedIngredients',[])
        recipeID = recipe.get('id')

        for ingredient in currIngredientList:
            ing_id = ingredient.get('id')
            if ing_id in pantryScoreMap:
                currRecipeScore += pantryScoreMap[ing_id]
        
        recipeScores[recipeID] = currRecipeScore
    
    # sort the scores 
    
    return recipeScores


# go through every ingredient 
# check if the ingredient tag matches with the ingredient id of a pantry item score 
# sum




