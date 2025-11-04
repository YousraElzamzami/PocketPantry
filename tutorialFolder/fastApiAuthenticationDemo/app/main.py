from fastapi import FastAPI
from db.rds_db import engine, Base
from app.routers import users, auth

app = FastAPI(title="fastApiAuthenticationDemo")

Base.metadata.create_all(bind=engine)

app.include_router(users.router)
app.include_router(auth.router)

