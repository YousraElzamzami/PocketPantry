# app/routers/user_settings.py

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from db.rds_db import SessionLocal
from db import models
from app.routers.auth_helpers import decode_token

router = APIRouter(
    prefix="/user/settings",
    tags=["user-settings"],
)

bearer = HTTPBearer(auto_error=True)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class AiExpirationToggleRequest(BaseModel):
    enabled: bool


@router.get("/ai-expiration")
def get_ai_expiration(
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
):
    token_data = decode_token(credentials.credentials)
    user_id = token_data.user_id

    user = db.query(models.User).filter(models.User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {"ai_enabled": user.ai_enabled}


@router.put("/ai-expiration")
def set_ai_expiration(
    body: AiExpirationToggleRequest,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
):
    token_data = decode_token(credentials.credentials)
    user_id = token_data.user_id

    user = db.query(models.User).filter(models.User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.ai_enabled = body.enabled
    db.commit()
    db.refresh(user)

    return {"ai_enabled": user.ai_enabled}
