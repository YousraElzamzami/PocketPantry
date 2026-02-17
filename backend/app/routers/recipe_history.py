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
    """
    Returns the user's cooked recipe history, newest first.
    Cook events are written elsewhere (your cook endpoint).
    """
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

    history = []
    for e in events:
        r = e.recipe  # uses relationship CookedRecipeEvent.recipe
        history.append({
            "event_id": e.id,
            "recipe_id": e.recipe_id,
            "cooked_at": e.cooked_at,
            "recipe": None if not r else {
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
        "history": history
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


@router.get("/{user_id}/recommendations")
def recommend_from_history(
    user_id: int,
    limit: int = Query(10, ge=1, le=50),
    lookback: int = Query(20, ge=1, le=200),
    db: Session = Depends(get_db)
):
    """
    Starter recommendation approach (history-based):
    - Use user's recent cooked recipes (lookback)
    - Recommend other stored recipes that share ingredients (RecipeIngredients overlap)
    - Exclude recipes already cooked
    """
    recent = (
        db.query(models.CookedRecipeEvent.recipe_id)
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .order_by(desc(models.CookedRecipeEvent.cooked_at))
        .limit(lookback)
        .all()
    )
    cooked_recipe_ids = [row[0] for row in recent]

    if not cooked_recipe_ids:
        return {
            "user_id": user_id,
            "recommendations": [],
            "message": "No cooked history yet."
        }

    cooked_set = set(cooked_recipe_ids)

    # Extract ingredient item_ids from cooked recipes
    cooked_item_ids = (
        db.query(models.RecipeIngredients.item_id)
        .filter(models.RecipeIngredients.recipe_id.in_(cooked_set))
        .distinct()
        .all()
    )
    cooked_item_ids = [row[0] for row in cooked_item_ids]

    if not cooked_item_ids:
        return {
            "user_id": user_id,
            "recommendations": [],
            "message": "Cooked recipes have no RecipeIngredients rows yet (ingredient mapping not populated)."
        }

    # Find candidates with overlap
    candidate_rows = (
        db.query(
            models.RecipeIngredients.recipe_id.label("recipe_id"),
            func.count(models.RecipeIngredients.item_id).label("overlap_count"),
        )
        .filter(models.RecipeIngredients.item_id.in_(cooked_item_ids))
        .group_by(models.RecipeIngredients.recipe_id)
        .order_by(desc("overlap_count"))
        .all()
    )

    rec_ids = []
    for row in candidate_rows:
        rid = row.recipe_id
        if rid in cooked_set:
            continue
        rec_ids.append(rid)
        if len(rec_ids) >= limit:
            break

    if not rec_ids:
        return {
            "user_id": user_id,
            "recommendations": [],
            "message": "No new similar recipes found among stored recipes."
        }

    rec_recipes = db.query(models.Recipe).filter(models.Recipe.recipe_id.in_(rec_ids)).all()
    rec_map = {r.recipe_id: r for r in rec_recipes}

    recommendations = []
    for rid in rec_ids:
        r = rec_map.get(rid)
        if not r:
            continue
        recommendations.append({
            "id": r.recipe_id,
            "title": r.title,
            "image": r.image,
            "ready_in_minutes": r.ready_in_minutes,
            "servings": r.servings
        })

    return {
        "user_id": user_id,
        "based_on_recent_cooked": list(cooked_set),
        "recommendations": recommendations
    }
