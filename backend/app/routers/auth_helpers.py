from datetime import datetime, timedelta, timezone
import os
from typing import Optional

from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import HTTPException, status

from app.schemas import TokenData

# --- Password hashing (no 72-byte limit issues) ---
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

def get_password_hash(plain: str) -> str:
    return pwd_context.hash(plain)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

# --- JWT settings (env-configurable) ---
JWT_SECRET = os.getenv("JWT_SECRET", os.getenv("SECRET_KEY", "change_me"))  # backward compat
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRES_MIN = int(os.getenv("JWT_EXPIRES_MIN", "30"))

def create_access_token(*, user_id: int, email: str, expires_minutes: Optional[int] = None) -> str:
    exp_min = expires_minutes if expires_minutes is not None else JWT_EXPIRES_MIN
    expire = datetime.now(timezone.utc) + timedelta(minutes=exp_min)
    payload = {"sub": str(user_id), "email": email, "exp": expire}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> TokenData:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        sub = payload.get("sub")
        email = payload.get("email")

        if not sub or not email:
            # missing or malformed claims
            raise JWTError("missing claims")

        # Map into your Pydantic schema
        return TokenData(user_id=int(sub), email=email)

    except JWTError:
        # Make sure this is HTTPException, not the truncated `HTTPExcept`
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
