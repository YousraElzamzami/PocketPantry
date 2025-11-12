from typing import Generator
from backend.db.rds_db import SessionLocal

def get_db() -> Generator:
    """Database session dependency"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()