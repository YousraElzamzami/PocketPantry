from db.rds_db import SessionLocal
from pocketPantryAlgs.recipeEvaluation import recipe_evaluation_function
from pocketPantryAlgs.historyRecommender import recommend_from_cook_history
import logging
from db import models

logger = logging.getLogger(__name__)

async def update_recipe_scores_background_task(user_id:int):
    """
    This function is just a way we can call the recipe evaluation function as a background task so it also 
    doesn't block the main ui thread 
    """
    db = SessionLocal()
    try:
        logger.info(f"BACKGROUND: Starting recipe score update for user {user_id}")
        # recipe pool is already built from get_personalized_recipes which now grabs
        # every preference-matching recipe from the DB with no limit — so the pool
        # is comprehensive enough that we just need to score what's already there
        calculated_scores = await recipe_evaluation_function(db, user_id)
        logger.info(f"BACKGROUND: Saving {len(calculated_scores)} scores to DB...")
        # 2. SAVE TO DATABASE (The "Side Effect")
        for recipe_id, score_val in calculated_scores.items():
            # Create the object with the data we want
            score_entry = models.UserRecipeScores( # Ensure this matches your class name in models.py
                user_id=user_id,
                recipe_id=recipe_id,
                recipe_score=score_val  # <--- Make sure this matches the column name in models.py
            )

            db.merge(score_entry)

        # commit all changes at once
        db.commit()
        logger.info("BACKGROUND: Score update complete.")
    except Exception as e:
        logger.error(f"BACKGROUND ERROR: {e}")
        db.rollback() # Undo changes if it crashes
    finally:
        db.close()


async def update_recipe_history_background_task(user_id:int, recipe_id:int):
    # this should only result in an update generating a new list of history recommended recipes if 
    # this recipe hasn't been cooked already by the user
    # we check the cookedEvent shit if it exists, if the recipe has been cooked already, this function does nothing 
    # else
        # we should simply add recipes to this instead of completely replacing the list that has been generated previously 
        # this should stack 
        # the newly added recipes should be at the beginning of hte list 
        # this is where we are gonna insert new shit and do the database shit 
    db = SessionLocal()
    try:
        previous_cooks = (
            db.query(models.CookedRecipeEvent)
            .filter(
                models.CookedRecipeEvent.user_id == user_id,
                models.CookedRecipeEvent.recipe_id == recipe_id
            )
            .count()
        )
        if previous_cooks > 1:
            logger.info(f"BACKGROUND: User {user_id} has cooked recipe {recipe_id} before, skipping history update")
            return
        logger.info(f"BACKGROUND: First time cooking recipe {recipe_id} for user {user_id}, updating history recommendations")
        await recommend_from_cook_history(db, user_id)
        logger.info(f"BACKGROUND: History recommendation update complete for user {user_id}")

    except Exception as e:
        logger.error(f"BACKGROUND ERROR (history): {e}")
        db.rollback()
    finally:
        db.close()


