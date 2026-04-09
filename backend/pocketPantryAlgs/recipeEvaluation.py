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
    pantryScoreMap = {
        item['item_id']: item['score'] 
        for item in ingredientScores
    }
    #print("pantryScoreMap", pantryScoreMap)
    recipeScores = {}

    recipesList = userRecipes.get('recipes',[])
    for recipe in recipesList:
        currRecipeScore = 0.0
        currIngredientList = recipe.get('extendedIngredients',[])
        recipeID = recipe.get('id')
        #print("currIngredientList", currIngredientList)
        for ingredient in currIngredientList:
            ing_id = ingredient.get('id')
            if ing_id in pantryScoreMap:
                currRecipeScore += pantryScoreMap[ing_id]
        
        # I added this to normalize the score by the number of ingredients in the recipe
        # This prevents recipes with many ingredients from always having higher scores
        # Cus without it, a 10-ingredient recipe that matches 2 pantry items gets a higher score than a 2-ingredient recipe that matches 1 pantry item
        ingredientCount = len(currIngredientList)
        if ingredientCount > 0:
            currRecipeScore /= ingredientCount
        
        
        recipeScores[recipeID] = currRecipeScore
    
    return recipeScores


# go through every ingredient 
# check if the ingredient tag matches with the ingredient id of a pantry item score 
# sum




