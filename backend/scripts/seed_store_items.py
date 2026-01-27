import os, sys
sys.path.append(os.path.dirname(os.path.dirname(__file__)))

import requests
from dotenv import load_dotenv
from db.rds_db import SessionLocal
from db import models

load_dotenv()
API_KEY = os.getenv("SPONACULAR_API_KEY")
BASE_URL = "https://api.spoonacular.com/food/ingredients/search"

# Yousra 11/12 bulk call update:
# loop seeds batches of common categories (produce, proteins, etc.)
# each query adds 50–100 ingredients to cover all major foods quickly.
# cause spoonacular can't return everything in one call
BULK_KEYWORDS = [
    "chicken", "beef", "pork", "fish", "shrimp", "eggs", "tofu", "lentils",
    "apple", "banana", "tomato", "onion", "garlic", "carrot", "potato",
    "spinach", "broccoli", "avocado", "mushroom", "pepper",
    "rice", "pasta", "bread", "flour", "oats", "tortilla",
    "milk", "cheese", "yogurt", "butter", "cream", "almond milk",
    "salt", "pepper", "olive oil", "sugar", "honey", "vinegar",
    "soy sauce", "ketchup", "mayonnaise", "hot sauce",
    "baking powder", "yeast", "vanilla", "cinnamon", "ginger",
    "tomato sauce", "beans", "corn", "peanut butter", "jam", "pickles",
    "basil", "oregano", "parsley", "cilantro", "chili", "paprika",
]

def seed_store_items():
    session = SessionLocal()
    batch_size = 50

    for keyword in BULK_KEYWORDS:
        print(f"Fetching ingredients for '{keyword}'...")
        offset = 0

        while True:
            resp = requests.get(BASE_URL, params={
                "apiKey": API_KEY,
                "query": keyword,
                "number": batch_size,
                "offset": offset
            })
            data = resp.json()
            results = data.get("results", [])
            if not results:
                print(f"Finished '{keyword}' batch.")
                break

            for item in results:
                if not session.query(models.StoreItem).filter_by(spoonacular_id=item["id"]).first():
                    store_item = models.StoreItem(
                        spoonacular_id=item["id"],
                        item_name=item["name"],
                        aisle=item.get("aisle"),
                        possible_units=", ".join(item.get("possibleUnits", [])) if item.get("possibleUnits") else None,
                        image_url=item.get("image")
                    )
                    session.add(store_item)

            session.commit()
            offset += batch_size

    session.close()
    print("Finished seeding StoreItem table with bulk ingredients!")

if __name__ == "__main__":
    seed_store_items()