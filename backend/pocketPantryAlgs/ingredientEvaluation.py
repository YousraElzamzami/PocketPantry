from datetime import datetime, date
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from db.rds_db import SessionLocal
from db import models


CONSTANT_SCORE = 10.0

def fetch_pantry_items(db: Session, user_id: int) -> List[models.PantryItem]:
    """
    fetch all pantry items for the given user.
    """
    return (
        db.query(models.PantryItem)
        .filter(models.PantryItem.user_id == user_id)
        .all()
    )


def calculate_days_until_expiration(pantry_item: models.PantryItem) -> int:
    """
    Returns number of days until expiration:
    >0  : days left
    =0  : expires today
    <0  : already expired
    """
    # today = datetime.utcnow().date() also works
    today: date = date.today()

    exp_date = pantry_item.expiration_date  # already a Date
    delta = exp_date - today
    return delta.days


def ingredient_evaluation_function(db: Session, user_id: int) -> List[Dict[str, Any]]:
    """
    Core evaluation algorithm based on pantry items.

    - Retrieve all PantryItem rows for the given user.
    - Compare each item's expiration_date to the current date.
    - Use constant 10.
    - If item is expired, score = 0.
    - Else score = CONSTANT_SCORE * (1 / (days_left + 1)).
    """
    pantry_items = fetch_pantry_items(db, user_id)
    results: List[Dict[str, Any]] = []

    for item in pantry_items:
        days_left = calculate_days_until_expiration(item)
        expired = days_left < 0

        if expired:
            score = 0.0
        else:
            # closer to expiration → larger score
            score = CONSTANT_SCORE * (1.0 / (days_left + 1))

            # FUTURE: quantity, opened/closed, confidence, etc.
        results.append(
            {
                "pantry_item_id": item.pantry_item_id,
                "item_id": item.store_item.spoonacular_id if item.store_item else None,
                "item_name": item.store_item.item_name if item.store_item else None,
                "expiration_date": item.expiration_date,
                "days_until_expiration": days_left,
                "expired": expired,
                "score": score,
            }
        )

    return results


def evaluate_ingredients_for_user(user_id: int) -> List[Dict[str, Any]]:
    """
    convenience wrapper that opens its own DB session (for manual testing).
    """
    db = SessionLocal()
    try:
        scores = ingredient_evaluation_function(db, user_id)
        #print so i can just see it live 
        #print(scores)
        return scores
    finally:
        db.close()
