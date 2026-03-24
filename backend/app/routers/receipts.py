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

import pytesseract
from PIL import Image
import io
import re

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

    # Read the image file bytes
    content = await file.read()

    # Call Gemini 1.5 Flash (USED AI Here to come up with best prompt)
    
    #handle types "online vs not"
    mime_type = file.content_type or "image/jpeg"
    
    receipt_items = []

    # Call Gemini Flash (USED AI Here to come up with best prompt)
    if client:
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
            print("Gemini parse successful")

        except Exception as e:
            print(f"Gemini Error: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to analyze receipt: {str(e)}")
        
    else:
        print("No Gemini Key")
        
    #Fallback self managed parser
    if not receipt_items:
        print("Initiating Fallback Local OCR...")
        try:
            # Convert raw bytes to an Image object for Tesseract
            image = Image.open(io.BytesIO(content))
            
            # Extract raw text
            raw_text = pytesseract.image_to_string(image)
            
            # Heuristics
            lines = raw_text.split('\n')
            ignore_words = {
                'tax', 'total', 'cash', 'change', 'visa', 'mastercard', 'master', 'amex',
                'subtotal', 'balance', 'amount', 'due', 'paid', 'store', 'receipt',
                'purchase', 'purchased', 'item', 'items', 'payment', 'method', 'card', 
                'contactless', 'units', 'sold', 'bag', 'auth', 'appr', 'save', 'discount', 
                'coupon', 'www', 'com', 'org', 'net', 'rd', 'road', 'st', 'street', 'ave', 'avenue', 'blvd', 'dr', 'drive', 
                'ln', 'lane', 'hwy', 'highway', 'corner', 'plaza', 'mall', 'center', 
                'ste', 'suite', 'pkwy'
            }
            
            for line in lines:
                clean_line = line.strip().lower()
                    
                # Skip lines containing financial words
                if any(bad_word in clean_line for bad_word in ignore_words):
                    continue
                    
                # Regex: Remove numbers, dollar signs, decimals, and weird symbols: "1  APPLES  $1.99" -> "APPLES"
                clean_line = re.sub(r'[\d\$\.\,\%\#\@\!\*]', '', clean_line).strip()
                
                # Clean up any extra spaces left behind by the regex
                clean_line = " ".join(clean_line.split())
                
                # Skip empty lines
                if not clean_line:
                    continue
                
                words_in_line = clean_line.split()
                
                #Skip if the line contains any of our ignore words
                if any(bad_word in words_in_line for bad_word in ignore_words):
                    continue
                    
                # Skip if it's too long (grocery items are rarely more than 4 words, addresses are longer)
                if len(words_in_line) > 4:
                    continue
                    
                # Skip random 1, 2, or 3 letter OCR glitches (like "Ptl", "F")
                if len(clean_line) > 3:
                    receipt_items.append(clean_line.title())
                    
            print("Local OCR parse complete!")

        except Exception as e:
            print(f"Local OCR failed: {e}")
            raise HTTPException(status_code=500, detail="Both AI and Local parsing failed.")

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