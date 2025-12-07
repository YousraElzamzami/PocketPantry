from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv
from db.rds_db import engine, Base, SessionLocal
from app.routers import users, auth, recipes, pantry, ingredientEvalDemo, notifications, scanner, foodbanks
from sqlalchemy import text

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

from db.rds_db import engine, Base
from db import models  
Base.metadata.create_all(bind=engine)


app.include_router(users.router)
app.include_router(auth.router)
app.include_router(recipes.router)
app.include_router(pantry.router)
app.include_router(ingredientEvalDemo.router)
app.include_router(notifications.router)
app.include_router(scanner.router)
app.include_router(foodbanks.router)

@app.get("/")
def read_root():
    return {"message": "Hello from PocketPantry Backend"}

@app.get("/health")
def health():
    return {"status": "ok"}

try:
    with SessionLocal() as s:
        s.execute(text("SELECT 1"))
    print("✅ DB connection OK, yayayay")
except Exception as e:
    print("DB connection failed:", e)
