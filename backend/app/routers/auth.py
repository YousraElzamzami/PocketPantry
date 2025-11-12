# app/routers/auth.py
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.schemas import Token
from backend.app.dependencies import get_db
from backend.db import models
from backend.app.routers.auth_helpers import verify_password, create_access_token, get_password_hash, decode_token



router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/token", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """
    Exchange email+password for a JWT.
    - form_data.username holds the **email** (OAuth2PasswordRequestForm naming quirk)
    - Content-Type must be application/x-www-form-urlencoded (Swagger handles it)
    """
    #converting email to lowercase for case-insensitive comparison
    email = form_data.username.lower()
    user = db.query(models.User).filter(func.lower(models.User.email) == email).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(user_id=user.user_id, email=user.email)
    return {"access_token": token, "token_type": "bearer"}
