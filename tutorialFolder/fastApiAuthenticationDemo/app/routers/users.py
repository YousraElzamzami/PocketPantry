# app/routers/users.py
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.schemas import UserCreate, UserOut
from app.crud import get_user_by_email, create_user, get_user_by_id
from app.routers.auth_helpers import get_password_hash, decode_token
from app.dependencies import get_db

router = APIRouter(prefix="/users", tags=["users"])
bearer_scheme = HTTPBearer(auto_error=True)

@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserCreate, db: Session = Depends(get_db)):
    if get_user_by_email(db, payload.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = create_user(
        db,
        username=payload.username,
        email=payload.email,
        password_hash=get_password_hash(payload.password),
    )
    return user

@router.get("/me", response_model=UserOut)
def read_me(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    token = credentials.credentials
    data = decode_token(token)
    user = get_user_by_id(db, data.user_id) if data.user_id else None
    if not user or user.email != data.email:
        raise HTTPException(status_code=401, detail="User not found")
    return user
