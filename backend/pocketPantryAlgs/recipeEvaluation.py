from datetime import datetime, date
from typing import List, Dict, Any

from sqlalchemy.orm import Session
from db.rds_db import SessionLocal
from db import models

from pocketPantryAlgs.ingredientEvaluation import ingredient_evaluation_function


def fetch_user_recipes(db: Session, user_id: int) -> List[models.UserRecipe]:
    return (
        db.query(models.UserRecipe)
        .filter(models.UserRecipe.user_id == user_id)
        .all()
    )



