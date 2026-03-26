from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
import logging



from db import models
from app.dependencies import get_db

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/history",
    tags=["recipe_history"]
)


@router.get("/{user_id}")
def get_recipe_history(
    user_id: int,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    # Pull events newest -> oldest
    events = (
        db.query(models.CookedRecipeEvent)
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .order_by(desc(models.CookedRecipeEvent.cooked_at))
        .offset(offset)
        .limit(limit)
        .all()
    )

    total = (
        db.query(func.count(models.CookedRecipeEvent.id))
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .scalar()
    )

    # Return "cards"
    cards = []
    for e in events:
        r = e.recipe  # should exist because FK to recipe.recipe_id
        if not r:
            # If somehow missing, still return something usable
            cards.append({
                "event_id": e.id,
                "cooked_at": e.cooked_at,
                "recipe": {
                    "id": e.recipe_id
                }
            })
            continue

        cards.append({
            "event_id": e.id,
            "cooked_at": e.cooked_at,
            "recipe": {
                "id": r.recipe_id,
                "title": r.title,
                "image": r.image,
                "ready_in_minutes": r.ready_in_minutes,
                "servings": r.servings,
            }
        })
        
    return {
        "user_id": user_id,
        "total": total,
        "limit": limit,
        "offset": offset,
        "cards": cards
    }


@router.get("/{user_id}/recipe/{recipe_id}")
def get_recipe_cooking_history(
    user_id: int,
    recipe_id: int,
    db: Session = Depends(get_db)
):
    """
    Returns all the times a specific recipe has been cooked by this user.
    """
    events = (
        db.query(models.CookedRecipeEvent)
        .filter(
            models.CookedRecipeEvent.user_id == user_id,
            models.CookedRecipeEvent.recipe_id == recipe_id
        )
        .order_by(desc(models.CookedRecipeEvent.cooked_at))
        .all()
    )

    history = []
    for e in events:
        history.append({
            "event_id": e.id,
            "cooked_at": e.cooked_at,
            "recipe_id": e.recipe_id
        })

    return {
        "user_id": user_id,
        "recipe_id": recipe_id,
        "history": history,
        "total_times_cooked": len(history)
    }


@router.get("/{user_id}/counts")
def get_cooked_counts(
    user_id: int,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db)
):
    """
    Returns how many times each recipe has been cooked by this user.
    Useful for "most cooked" views.
    """
    rows = (
        db.query(
            models.CookedRecipeEvent.recipe_id,
            func.count(models.CookedRecipeEvent.id).label("cook_count"),
            func.max(models.CookedRecipeEvent.cooked_at).label("last_cooked_at"),
        )
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .group_by(models.CookedRecipeEvent.recipe_id)
        .order_by(desc("cook_count"), desc("last_cooked_at"))
        .limit(limit)
        .all()
    )

    # Pull recipe metadata for these recipe_ids
    recipe_ids = [r.recipe_id for r in rows]
    recipes = (
        db.query(models.Recipe)
        .filter(models.Recipe.recipe_id.in_(recipe_ids))
        .all()
    )
    recipe_map = {r.recipe_id: r for r in recipes}

    cooked_counts = []
    for row in rows:
        recipe = recipe_map.get(row.recipe_id)
        cooked_counts.append({
            "recipe_id": row.recipe_id,
            "cook_count": int(row.cook_count),
            "last_cooked_at": row.last_cooked_at,
            "recipe": None if not recipe else {
                "id": recipe.recipe_id,
                "title": recipe.title,
                "image": recipe.image,
                "ready_in_minutes": recipe.ready_in_minutes,
                "servings": recipe.servings,
            }
        })

    return {
        "user_id": user_id,
        "cooked_counts": cooked_counts
    }

