from db.rds_db import SessionLocal
from pocketPantryAlgs.recipeEvaluation import recipe_evaluation_function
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

            # this tells SQLAlchemy: "Find the row with this (user_id, recipe_id). 
            # if it exists, update it. If not, insert it."
            db.merge(score_entry)

        # commit all changes at once
        db.commit()
        logger.info("BACKGROUND: Score update complete.")
    except Exception as e:
        logger.error(f"BACKGROUND ERROR: {e}")
        db.rollback() # Undo changes if it crashes
    finally:
        db.close()