from fastapi import APIRouter, HTTPException
import httpx
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/recipes",
    tags=["recipes"]
)

SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")

@router.get("/test")
async def test_endpoint():
    """Test endpoint that returns mock data immediately"""
    return {
        "results": [
            {"id": 1, "title": "Test Recipe 1"},
            {"id": 2, "title": "Test Recipe 2"},
            {"id": 3, "title": "Test Recipe 3"}
        ]
    }

@router.get("/search")
async def search_recipes(query: str = "pasta", maxFat: int = 25, number: int = 2):
    """Search for recipes from Spoonacular API based on query parameters"""
    
    # Validate API key
    if not SPOONACULAR_API_KEY:
        logger.error("SPOONACULAR_API_KEY is not set")
        raise HTTPException(status_code=500, detail="API key not configured")
    
    logger.info(f"Searching recipes: query={query}, maxFat={maxFat}, number={number}")
    
    try:
        # Set a 25-second timeout for external API calls
        async with httpx.AsyncClient(timeout=25.0) as client:
            logger.info("Making request to Spoonacular API...")
            response = await client.get(
                f"https://api.spoonacular.com/recipes/complexSearch",
                params={
                    "query": query,
                    "maxFat": maxFat,
                    "number": number,
                    "apiKey": SPOONACULAR_API_KEY
                }
            )
            
            logger.info(f"Spoonacular API response status: {response.status_code}")
            
            if response.status_code != 200:
                logger.error(f"Spoonacular API error: {response.text}")
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Spoonacular API error: {response.text}"
                )
            
            data = response.json()
            logger.info(f"Successfully retrieved {len(data.get('results', []))} recipes")
            return data
            
    except httpx.TimeoutException:
        logger.error("Timeout while calling Spoonacular API")
        raise HTTPException(status_code=504, detail="External API timeout")
    except httpx.RequestError as e:
        logger.error(f"Request error: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Failed to connect to recipe API: {str(e)}")
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")