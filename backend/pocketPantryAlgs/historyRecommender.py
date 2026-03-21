from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from db import models


def recommend_from_cook_history(
    db: Session,
    user_id: int,
    limit: int = 10,
    lookback: int = 20,
):
    # recent cooked recipe ids
    recent = (
        db.query(models.CookedRecipeEvent.recipe_id)
        .filter(models.CookedRecipeEvent.user_id == user_id)
        .order_by(desc(models.CookedRecipeEvent.cooked_at))
        .limit(lookback)
        .all()
    )
    cooked_ids = [r[0] for r in recent]
    if not cooked_ids:
        return []

    cooked_set = set(cooked_ids)

    # ingredient ids from cooked recipes
    cooked_item_rows = (
        db.query(models.RecipeIngredients.item_id)
        .filter(models.RecipeIngredients.recipe_id.in_(cooked_set))
        .distinct()
        .all()
    )

    # grab the cuisines of recently cooked recipes as well 
    # grab recipes that are of same cuisine 
    # prioritize same cuisine over overlapping ingredients 
    # score recipes based on their similar ingredients and same cuisines 
    # top 10 recipes from this function are what are recommended based on a user's history 

    cooked_item_ids = [r[0] for r in cooked_item_rows]
    if not cooked_item_ids:
        return []

    # candidate recipes by overlap count that use similar ingredients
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

    return rec_ids
