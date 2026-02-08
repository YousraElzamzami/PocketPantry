"""
grocery_list.py: API endpoints for managing user grocery lists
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

router = APIRouter(prefix="/grocery-list", tags=["grocery-list"])
bearer = HTTPBearer()


@router.post("", response_model=schemas.GroceryListItemOut, status_code=status.HTTP_201_CREATED)
def add_grocery_item(
    payload: schemas.GroceryListItemCreate,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Add an item to user's grocery list"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    # item_id is the spoonacular_id - validate it's provided
    if not payload.item_id:
        raise HTTPException(status_code=400, detail="This item cannot be added to your grocery list. Please select a valid ingredient.")
    
    # Check if item already exists in user's grocery list
    existing = db.query(models.GroceryListItem).filter(
        models.GroceryListItem.user_id == user_id,
        models.GroceryListItem.item_id == payload.item_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Item already in your grocery list")
    
    item = models.GroceryListItem(
        user_id=user_id,
        item_id=payload.item_id,  # This is the spoonacular_id
        item_name=payload.item_name,
        quantity=payload.quantity,
        is_checked=0,
        date_added=date.today()
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    
    return item


@router.get("", response_model=List[schemas.GroceryListItemOut])
def get_grocery_list(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Get all grocery list items for the current user"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    items = db.query(models.GroceryListItem).filter(
        models.GroceryListItem.user_id == user_id
    ).order_by(models.GroceryListItem.date_added.desc()).all()
    
    return items


@router.put("/{item_id}", response_model=schemas.GroceryListItemOut)
def update_grocery_item(
    item_id: int,
    payload: schemas.GroceryListItemUpdate,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Update a grocery list item (quantity or checked status)"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    item = db.query(models.GroceryListItem).filter(
        models.GroceryListItem.item_id == item_id,
        models.GroceryListItem.user_id == user_id
    ).first()
    
    if not item:
        raise HTTPException(status_code=404, detail="Grocery item not found")
    
    # Update fields if provided
    if payload.quantity is not None:
        item.quantity = payload.quantity
    if payload.is_checked is not None:
        item.is_checked = payload.is_checked
    
    db.commit()
    db.refresh(item)
    
    return item


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_grocery_item(
    item_id: int,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Delete a grocery list item"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    item = db.query(models.GroceryListItem).filter(
        models.GroceryListItem.item_id == item_id,
        models.GroceryListItem.user_id == user_id
    ).first()
    
    if not item:
        raise HTTPException(status_code=404, detail="Grocery item not found")
    
    db.delete(item)
    db.commit()
    
    return None


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def clear_grocery_list(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Clear all items from user's grocery list"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    db.query(models.GroceryListItem).filter(
        models.GroceryListItem.user_id == user_id
    ).delete()
    db.commit()
    
    return None

@router.get("/search/{query}")
def search_grocery_items(query: str, db: Session = Depends(get_db)):
    """Search store_item table for autocomplete suggestions, returns spoonacular_id as item_id"""
    import os
    import requests
    
    normalized = query.strip().lower()
    
    if len(normalized) < 2:
        return {"results": []}
    
    # 1. Check StoreItem first (only items with spoonacular_id)
    store_items = (
        db.query(models.StoreItem)
        .filter(
            models.StoreItem.item_name.ilike(f"%{normalized}%"),
            models.StoreItem.spoonacular_id.isnot(None)
        )
        .limit(5)
        .all()
    )
    
    # Return spoonacular_id as item_id
    results = [{"name": item.item_name, "item_id": item.spoonacular_id} for item in store_items]
    
    if results:
        return {"results": results}
    
    # 2. Fallback → Spoonacular
    SPOON_API_KEY = os.getenv("SPOONACULAR_API_KEY")
    url = "https://api.spoonacular.com/food/ingredients/search"
    params = {
        "query": normalized,
        "number": 5,
        "apiKey": SPOON_API_KEY
    }
    
    spoon_res = requests.get(url, params=params).json()
    
    if spoon_res.get("results"):
        # Spoonacular returns "id" which is the spoonacular ingredient ID
        spoon_results = [{"name": r["name"], "item_id": r["id"]} for r in spoon_res["results"]]
        return {"results": spoon_results}
    
    return {"results": []}