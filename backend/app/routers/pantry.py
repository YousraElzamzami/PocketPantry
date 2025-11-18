from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import date, timedelta
import dateutil.parser

# Imports based on your project structure
from db.rds_db import SessionLocal
from db import models 

router = APIRouter(
    prefix="/pantry",
    tags=["pantry"],
    responses={404: {"description": "Not found"}},
)

# get db since it's not in rds_db.py
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# schema
class PantryAddRequest(BaseModel):
    user_id: int
    item_name: str
    expiration_date: str | None = None

@router.post("/add")
def add_to_pantry(request: PantryAddRequest, db: Session = Depends(get_db)):
    
    # Check if item exists in StoreItem
    store_item = db.query(models.StoreItem).filter(models.StoreItem.item_name == request.item_name).first()
    
    #If not, create it
    if not store_item:
        store_item = models.StoreItem(
            item_name=request.item_name,
            shelf_life=7,  # Default shelf life
            image_url=""
        )
        db.add(store_item)
        db.commit()
        db.refresh(store_item)

    if request.expiration_date:
        # Use the date from the UI
        final_exp_date = dateutil.parser.parse(request.expiration_date).date()
    else:
        # Fallback to default logic
        final_exp_date = date.today() + timedelta(days=store_item.shelf_life or 7)
        
    #Link User and Item in PantryItem
    new_pantry_item = models.PantryItem(
        user_id=request.user_id,
        item_id=store_item.item_id,
        date_added=date.today(),
        expiration_date=final_exp_date
    )
    
    db.add(new_pantry_item)
    db.commit()
    db.refresh(new_pantry_item)
    
    return {
        "status": "success", 
        "item": store_item.item_name, 
        "pantry_id": new_pantry_item.pantry_item_id
    }