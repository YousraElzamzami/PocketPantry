
from fastapi import FastAPI
from db.rds_db import engine, Base, SessionLocal
from app.routers import users, auth
from sqlalchemy import text

app = FastAPI(title="fastApiAuthenticationDemo")

# Dev-only. For production, prefer Alembic migrations.
Base.metadata.create_all(bind=engine)

app.include_router(users.router)
app.include_router(auth.router)

@app.get("/health")
def health():
    return {"status": "ok"}


try:
    with SessionLocal() as s:
        s.execute(text("SELECT 1"))
    print("✅ DB connection OK")
except Exception as e:
    print("❌ DB connection failed:", e)