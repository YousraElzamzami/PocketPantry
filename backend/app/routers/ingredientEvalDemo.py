from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.dependencies import get_db
from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function

router = APIRouter(
    prefix="/ingredientEval",
    tags=["ingredientEval"],
)

@router.get("/scores/{user_id}")
def get_ingredient_scores(
    user_id: int,
    db: Session = Depends(get_db),   # fastAPI gives you a real Session here
):
    scores = ingredient_evaluation_function(db, user_id)
    return {
        "user_id": user_id,
        "ingredients": scores,
        "count": len(scores),
    }
