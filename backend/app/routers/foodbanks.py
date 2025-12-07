from fastapi import APIRouter, HTTPException
import os
import httpx
from pydantic import BaseModel

router = APIRouter(
    prefix="/foodbanks",
    tags=["foodbanks"],
)

#Key from your .env
GOOGLE_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY")

class LocationRequest(BaseModel):
    latitude: float
    longitude: float
    radius: int = 10000  # Default to 10km search radius

@router.post("/search")
async def find_foodbanks(location: LocationRequest):
    #Check if key is loaded
    if not GOOGLE_API_KEY:
        print("❌ Error: GOOGLE_MAPS_API_KEY is missing in .env")
        raise HTTPException(status_code=500, detail="Server missing Google API Key")
    
    print(f"🔍 Searching Google Maps for food banks near {location.latitude}, {location.longitude}...")

    # Google Places API Endpoint (Nearby Search)
    url = "https://maps.googleapis.com/maps/api/place/nearbysearch/json"
    
    params = {
        "location": f"{location.latitude},{location.longitude}",
        "radius": location.radius,
        "keyword": "food bank", 
        "key": GOOGLE_API_KEY
    }

    async with httpx.AsyncClient() as client:
        try:
            #request to Google
            response = await client.get(url, params=params)
            data = response.json()
            
            # Debug Log
            status = data.get("status")
            print(f"📨 Google API Status: {status}")

            #Handle Google Errors
            if status not in ["OK", "ZERO_RESULTS"]:
                error_msg = data.get("error_message", "Unknown Google API Error")
                print(f"Google Error Detail: {error_msg}")
                raise HTTPException(status_code=400, detail=f"Google Error: {error_msg}")

            if status == "ZERO_RESULTS":
                print("⚠️ Google found 0 food banks in this area.")
                return {"results": []}

            # data for the frontend
            results = []
            for place in data.get("results", []):
                geo = place.get("geometry", {}).get("location", {})
                
                # Check open status safely
                is_open = None
                if place.get("opening_hours"):
                    is_open = place["opening_hours"].get("open_now")

                results.append({
                    "id": place.get("place_id"),
                    "name": place.get("name"),
                    "latitude": geo.get("lat"),
                    "longitude": geo.get("lng"),
                    "address": place.get("vicinity", "Address not available"),
                    "rating": place.get("rating"),
                    "is_open": is_open
                })
            
            print(f"Found {len(results)} food banks!")
            return {"results": results}

        except Exception as e:
            print(f"Internal Server Error: {e}")
            raise HTTPException(status_code=500, detail=str(e))