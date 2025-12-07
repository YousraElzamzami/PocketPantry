from db.rds_db import SessionLocal
from pocketPantryAlgs.recipeEvaluation import recipe_evaluation_function
from app.routers.recipes import get_personalized_recipes
import logging

logger = logging.getLogger(__name__)


async def generate_recipes_background_task(user_id: int):
    """
    This function calls the existing recipe generation logic. This logic is stored here to ensure that it's
    performed as a backgorund task and doesn't block the main UI thread
    """
    db = SessionLocal()
    
    try:
        logger.info(f"BACKGROUND: Starting recipe generation for user {user_id}")
        # 2. Call the existing function manually.
        # Even though it has 'Depends(get_db)', we can override it 
        # by passing 'db' explicitly.
        await get_personalized_recipes(user_id=user_id, db=db)
        
        logger.info(f"BACKGROUND: Finished recipe generation for user {user_id}")
        
    except Exception as e:
        logger.error(f"BACKGROUND ERROR: Could not generate recipes: {e}")
        
    finally:
        # 3. Always close the session when done
        db.close()


async def recipe_evaluation_background_task(user_id:int):
    """
    This function is just a way we can call the recipe evaluation function as a background task so it also 
    doesn't block the main ui thread 
    """
    db = SessionLocal()
    try:
        logger.info(f"BACKGROUND: Starting recipe generation for user {user_id}")
    except Exception as e:
        logger.error(f"BACKGROUND ERROR: Could not evaluate recipes: {e}")
    finally:
        db.close()