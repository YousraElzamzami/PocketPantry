from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv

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

from app.routers import users, auth, recipes
app.include_router(users.router)
app.include_router(auth.router)
app.include_router(recipes.router)

@app.get("/")
def read_root():
    return {"message": "Hello from PocketPantry Backend"}