from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import  text
from datetime import date

from db.rds_db import SessionLocal
from db import models 

router = APIRouter(
    prefix="/notifications",
    tags=["notifications"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.get("/expiration-check/{user_id}")
def check_user_expirations(user_id: int, db: Session = Depends(get_db)):
    today = date.today()

    
    # Let the database engine do the math. 
    expired_items = (
        db.query(models.PantryItem)
        # Join so we get the names 
        .join(models.StoreItem)
        .filter(
            models.PantryItem.user_id == user_id,
            models.PantryItem.expiration_date <= today
        )
        .all()
    )

    # If nothing is expired, return empty immediately
    if not expired_items:
        return {"has_alert": False, "expired_items": []}

    # Format the data 
    alert_data = [
        {
            "id": item.pantry_item_id,
            "name": item.store_item.item_name,
            "days_overdue": (today - item.expiration_date).days
        }
        for item in expired_items
    ]
    
    names_list = [x["name"] for x in alert_data]
    
    #multiple vs plural
    if len(alert_data) == 1:
        msg = f"Your {names_list[0]} has expired. What would you like to do?"
    else:
        names_str = ", ".join(names_list)
        msg = f"The following items have expired: {names_str}."

    return {
        "has_alert": True,
        "count": len(alert_data),
        "message": msg,
        "expired_items": alert_data
    }