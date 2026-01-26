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

#our original spoonacular lookup formatted into its own function
async def search_spoonacular(upc: str):
    
    if not SPOON_API_KEY:
        return None

    url = f"https://api.spoonacular.com/food/products/upc/{upc}"
    params = {
        "apiKey": SPOON_API_KEY
    }

    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, params=params, timeout=5.0)
            data = response.json()

            if response.status_code == 200 and data.get("status") != "failure":
                category = "Pantry"
                if data.get("breadcrumbs"):
                    category = data["breadcrumbs"][0].capitalize()

                return {
                    "status": "success",
                    "source": "Spoonacular",
                    "name": data.get("title"),
                    "image": data.get("image", ""),
                    "category": category
                }
    except Exception as e:
        print(f"Spoonacular Lookup Failed: {e}")

    return None

@router.post("/lookup")
async def lookup_product(request: BarcodeRequest):
    print(f"Scanning UPC: {request.upc}")
    
    #attempt with OFF first then spoonacular

    result = await search_open_food_facts(request.upc)
    if result:
        print(f"Found in OpenFoodFacts: {result['name']}")
        return result
    
    print(" Not in OFF, trying Spoonacular")
    result = await search_spoonacular(request.upc)
    if result:
        print(f"Found in Spoonacular: {result['name']}")
        return result
    
    #failsafe
    print("Product not found in any database.")
    raise HTTPException(status_code=404, detail="Product not found")