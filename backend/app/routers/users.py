from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from backend.app.schemas import UserCreate, UserOut
from backend.app.dependencies import get_db
from backend.app.routers.auth_helpers import get_password_hash, decode_token
from backend.db import models

router = APIRouter(prefix="/users", tags=["users"])
bearer = HTTPBearer(auto_error=True)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserCreate, db: Session = Depends(get_db)):
    """
    Register a new user:
    - Validates unique email
    - Hashes password using pbkdf2_sha256 (via auth_helpers)
    """
    existing = db.query(models.User).filter(models.User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed = get_password_hash(payload.password)
    user = models.User(
        email=payload.email.lower(),
        username=payload.username,
        password_hash=hashed,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/me", response_model=UserOut)
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """
    Return the authenticated user's profile:
    - Decodes JWT (sub=user_id, email=email)
    - Loads user from DB
    """
    token = credentials.credentials
    data = decode_token(token)  # raises 401 if invalid/expired

    user = (
        db.query(models.User)
        .filter(
            models.User.user_id == data.user_id,
            models.User.email == data.email,
        )
        .first()
    )
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user
