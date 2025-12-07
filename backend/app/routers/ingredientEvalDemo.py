from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.dependencies import get_db
from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function
from pocketPantryAlgs.recipeEvaluation import recipe_evaluation_function

router = APIRouter(
    prefix="/ingredientEval",
    tags=["ingredientEval"],
)

@router.get("/scores/{user_id}")  # fastAPI gives you a real Session here
def get_ingredient_scores(user_id: int, db: Session = Depends(get_db),):
    scores = ingredient_evaluation_function(db, user_id)
    return {
        "user_id": user_id,
        "ingredients": scores,
        "count": len(scores),
    }

# query for ingredients in pantry specifically 
@router.get("/userRecipes/{user_id}")
async def get_user_recipe_scores(  user_id: int,
    db: Session = Depends(get_db),):
    recipes = await recipe_evaluation_function(db, user_id)

    return {
        "userRecipeScores": recipes,
    }
    