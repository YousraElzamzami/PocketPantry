from fastapi import APIRouter
import httpx
import os

router = APIRouter(
    prefix="/recipes",
    tags=["recipes"]
)

SPOONACULAR_API_KEY = os.getenv("SPOONACULAR_API_KEY")

@router.get("/search")
async def search_recipes(query: str = "pasta", maxFat: int = 25, number: int = 2):
    """Search for recipes from Spoonacular API based on query parameters"""
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"https://api.spoonacular.com/recipes/complexSearch",
            params={
                "query": query,
                "maxFat": maxFat,
                "number": number,
                "apiKey": SPOONACULAR_API_KEY
            }
        )
        return response.json()