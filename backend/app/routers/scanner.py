from fastapi import APIRouter, HTTPException
import os
import requests
from pydantic import BaseModel

router = APIRouter(
    prefix="/scanner",
    tags=["scanner"],
)

SPOON_API_KEY = os.getenv("SPOONACULAR_API_KEY")

class BarcodeRequest(BaseModel):
    upc: str

@router.post("/lookup")
def lookup_product(request: BarcodeRequest):
    if not SPOON_API_KEY:
        raise HTTPException(status_code=500, detail="Server missing API Key")

    #Call Spoonacular's UPC Endpoint
    url = f"https://api.spoonacular.com/food/products/upc/{request.upc}"
    params = {
        "apiKey": SPOON_API_KEY
    }

    response = requests.get(url, params=params)
    data = response.json()

    #Check if product exists (Spoonacular returns 'status': 'failure' if not found)
    if response.status_code != 200 or data.get("status") == "failure":
         raise HTTPException(status_code=404, detail="Product not found")

    # Spoonacular categories look like ["grocery", "sauces", "ketchup"]
    # We try to grab the first useful one, or default to "Pantry"
    category = "Pantry"
    if data.get("breadcrumbs"):
        category = data["breadcrumbs"][0]
        
    return {
        "status": "success",
        "name": data.get("title", "Unknown Item"),
        "image": data.get("image", ""),
        "category": category.capitalize()
    }