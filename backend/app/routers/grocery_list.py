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
    
    item = models.GroceryListItem(
        user_id=user_id,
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
    """Update a grocery list item (name, quantity, or checked status)"""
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
    if payload.item_name is not None:
        item.item_name = payload.item_name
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
