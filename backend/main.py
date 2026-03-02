from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv
from db.rds_db import engine, Base, SessionLocal
from app.routers import users, auth, recipes, pantry, ingredientEvalDemo, notifications, scanner, foodbanks, favorites, grocery_list, receipts
from sqlalchemy import text
from db import models  
import logging
import sys
from app.routers.pantry_expiration import router as pantry_expiration_router
from app.routers import recipe_history
from app.routers import user_settings


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)], 
    force=True  
)

logger = logging.getLogger(__name__)

load_dotenv()  # Load environment variables

app = FastAPI(title="PocketPantry Backend")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


Base.metadata.create_all(bind=engine)
app.include_router(recipe_history.router)
app.include_router(users.router)
app.include_router(auth.router)
app.include_router(recipes.router)
app.include_router(pantry.router)
app.include_router(ingredientEvalDemo.router)
app.include_router(notifications.router)
app.include_router(scanner.router)
app.include_router(foodbanks.router)
#Pantry Recommendation System 
app.include_router(pantry_expiration_router)
app.include_router(favorites.router)
app.include_router(grocery_list.router)
#Pantry Recommendation System 
app.include_router(pantry_expiration_router)
app.include_router(receipts.router)

app.include_router(user_settings.router)

@app.get("/")
def read_root():
    return {"message": "Hello from PocketPantry Backend"}

@app.get("/health")
def health():
    return {"status": "ok"}

