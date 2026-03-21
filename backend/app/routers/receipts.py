from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from google import genai
from google.genai import types
from pydantic import BaseModel
import os
import json
from typing import List

from db.rds_db import SessionLocal
from db import models 

router = APIRouter(
    prefix="/receipts",
    tags=["receipts"],
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
client = None
if GEMINI_API_KEY:
    client = genai.Client(api_key=GEMINI_API_KEY)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Output Schema
class ReceiptItem(BaseModel):
    original_name: str      
    suggested_name: str | None 
    status: str             
    

@router.post("/parse", response_model=List[ReceiptItem])
async def parse_receipt(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not client:
        raise HTTPException(status_code=500, detail="Server missing GEMINI_API_KEY")

    # Read the image file bytes
    content = await file.read()

    # Call Gemini 1.5 Flash (USED AI Here to come up with best prompt)
    
    #handle types "online vs not"
    mime_type = file.content_type or "image/jpeg"

    # Call Gemini Flash (USED AI Here to come up with best prompt)
    try:
        prompt = """
        Analyze this image of a grocery receipt. 
        Extract all food and grocery items. Ignore taxes, totals, and non-food items.
        Return ONLY a raw JSON object with a single key 'items' containing a list of strings.
        Example: {"items": ["Bananas", "Milk", "Sourdough Bread"]}
        Do not include markdown formatting like ```json.
        """

    # The SDK allows passing bytes directly via types.Part
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=[
                types.Content(
                    parts=[
                        types.Part.from_text(text=prompt),
                        types.Part.from_bytes(data=content, mime_type=mime_type)
                    ]
                )
            ]
        )
        
    # Clean up
        text_response = response.text.replace("```json", "").replace("```", "").strip()
        data = json.loads(text_response)
        receipt_items = data.get("items", [])

    except Exception as e:
        print(f"Gemini Error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to analyze receipt: {str(e)}")

    #Match against Database (Fuzzy Logic)
    results = []
    
    for raw_name in receipt_items:
        clean_name = raw_name.strip()
        normalized = clean_name.lower()
        
        # A. Exact Match
        store_item = db.query(models.StoreItem).filter(
            func.lower(models.StoreItem.item_name) == normalized
        ).first()

        if store_item:
            results.append({
                "original_name": clean_name,
                "suggested_name": store_item.item_name,
                "status": "exact"
            })
            continue

        # B. Fuzzy Match
        suggestion = db.query(models.StoreItem).filter(
            or_(
                func.strpos(normalized, func.lower(models.StoreItem.item_name)) > 0,
                models.StoreItem.item_name.ilike(f"%{normalized}%")
            )
        ).order_by(func.length(models.StoreItem.item_name).desc()).first()

        if suggestion:
            results.append({
                "original_name": clean_name,
                "suggested_name": suggestion.item_name,
                "status": "match"
            })
        else:
            results.append({
                "original_name": clean_name,
                "suggested_name": clean_name,
                "status": "new"
            })

    return results

'''
[
  { "original_name": "Bananas", "suggested_name": "Bananas", "status": "exact" },
  { "original_name": "Heinz Ketchup", "suggested_name": "Ketchup", "status": "match" },
  { "original_name": "Dragonfruit", "suggested_name": "Dragonfruit", "status": "new" }
]
'''