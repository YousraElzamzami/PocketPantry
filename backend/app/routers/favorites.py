"""
favorites.py: API endpoints for managing user favorite recipes
"""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from datetime import date
from typing import List

from db import models
from app.dependencies import get_db
from app import schemas
from app.routers.auth_helpers import decode_token

router = APIRouter(prefix="/favorites", tags=["favorites"])
bearer = HTTPBearer()


@router.post("", response_model=schemas.FavoriteRecipeOut, status_code=status.HTTP_201_CREATED)
def add_favorite_recipe(
    payload: schemas.FavoriteRecipeCreate,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Add a recipe to user's favorites"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    # Check if already favorited
    existing = db.query(models.FavoriteRecipe).filter(
        models.FavoriteRecipe.user_id == user_id,
        models.FavoriteRecipe.recipe_id == payload.recipe_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Recipe already in favorites")
    
    # Add to favorites
    favorite = models.FavoriteRecipe(
        user_id=user_id,
        recipe_id=payload.recipe_id,
        date_added=date.today()
    )
    db.add(favorite)
    db.commit()
    db.refresh(favorite)
    
    return favorite


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_favorite_recipe(
    recipe_id: int,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Remove a recipe from user's favorites"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    favorite = db.query(models.FavoriteRecipe).filter(
        models.FavoriteRecipe.user_id == user_id,
        models.FavoriteRecipe.recipe_id == recipe_id
    ).first()
    
    if not favorite:
        raise HTTPException(status_code=404, detail="Favorite not found")
    
    db.delete(favorite)
    db.commit()
    
    return None


@router.get("", response_model=List[schemas.FavoriteRecipeOut])
def get_favorite_recipes(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Get all favorite recipes for the current user"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    favorites = db.query(models.FavoriteRecipe).filter(
        models.FavoriteRecipe.user_id == user_id
    ).all()
    
    return favorites


@router.get("/details/{user_id}")
def get_favorite_recipes_with_details(
    user_id: int,
    db: Session = Depends(get_db),
):
    """Get favorite recipes with full recipe details for carousel display"""
    favorites = (
        db.query(models.FavoriteRecipe)
        .join(models.Recipe, models.FavoriteRecipe.recipe_id == models.Recipe.recipe_id)
        .filter(models.FavoriteRecipe.user_id == user_id)
        .order_by(models.FavoriteRecipe.date_added.desc())
        .limit(10)
        .all()
    )
    
    result = []
    for fav in favorites:
        recipe = db.query(models.Recipe).filter(models.Recipe.recipe_id == fav.recipe_id).first()
        if recipe:
            result.append({
                "recipe_id": recipe.recipe_id,
                "title": recipe.title,
                "image": recipe.image,
                "ready_in_minutes": recipe.ready_in_minutes,
                "servings": recipe.servings,
                "date_added": fav.date_added
            })
    
    return result


@router.get("/check/{recipe_id}")
def check_if_favorited(
    recipe_id: int,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Check if a recipe is favorited by the user"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    favorite = db.query(models.FavoriteRecipe).filter(
        models.FavoriteRecipe.user_id == user_id,
        models.FavoriteRecipe.recipe_id == recipe_id
    ).first()
    
    return {"is_favorited": favorite is not None}
