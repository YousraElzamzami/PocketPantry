from fastapi import APIRouter, HTTPException
import os
import requests
import httpx
from pydantic import BaseModel

router = APIRouter(
    prefix="/scanner",
    tags=["scanner"],
)

SPOON_API_KEY = os.getenv("SPOONACULAR_API_KEY")

class BarcodeRequest(BaseModel):
    upc: str
    
"""
    Before, we had our barcode lookups be enabled by the spoonacular barcode database, which was fine but seemed to be very basic or limited
    so the change I'm making now is to run through open food facts first then use spoonacular if open food facts somehow fails
"""

#Open Food Facts lookup
async def search_open_food_facts(upc: str):
    
    url = f"https://world.openfoodfacts.org/api/v0/product/{upc}.json"
    
    # API requires a User-Agent so they know who is using their API
    headers = {
        "User-Agent": "PocketPantry/1.0 (daffawarsa@gmail.com)"
    }

    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers, timeout=5.0)
            data = response.json()
            
            if data.get("status") == 1:
                product = data.get("product", {})
                
                # Extract best available name
                name = product.get("product_name") or product.get("generic_name") or "Unknown Product"
                
                # We try to grab the first readable tag
                category = "Pantry"
                if product.get("categories_tags"):
                    raw_cat = product["categories_tags"][0]
                    category = raw_cat.replace("en:", "").replace("-", " ").capitalize()

                return {
                    "status": "success",
                    "source": "OpenFoodFacts",
                    "name": name,
                    "image": product.get("image_url", ""),
                    "category": category
                }
    except Exception as e:
        print(f"OFF Lookup Failed: {e}")
    
    return None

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