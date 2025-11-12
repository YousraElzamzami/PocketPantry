from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.schemas import UserCreate, UserOut, UserPreferences, UserPreferencesResponse
from app.dependencies import get_db
from app.routers.auth_helpers import get_password_hash, decode_token
from db import models

router = APIRouter(prefix="/users", tags=["users"])
bearer = HTTPBearer(auto_error=True)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserCreate, db: Session = Depends(get_db)):
    """
    Register a new user:
    - Validates unique email
    - Hashes password using pbkdf2_sha256 (via auth_helpers)
    """
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed = get_password_hash(payload.password)
    user = models.User(
        email=payload.email,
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


@router.post("/preferences", response_model=UserPreferencesResponse, status_code=status.HTTP_200_OK)
def save_user_preferences(preferences: UserPreferences):
    """Save user preferences (placeholder - no auth/db for now)"""
    print("\n" + "="*50)
    print("USER PREFERENCES RECEIVED")
    print("="*50)
    print(f"Dietary Restrictions: {preferences.dietary_restrictions}")
    print(f"Allergies: {preferences.allergies}")
    print(f"Favorite Cuisines: {preferences.favorite_cuisines}")
    print(f"Disliked Ingredients: {preferences.disliked_ingredients}")
    print(f"Max Calories: {preferences.max_calories}")
    print(f"Max Fat: {preferences.max_fat}g")
    print(f"Max Carbs: {preferences.max_carbs}g")
    print(f"Max Protein: {preferences.max_protein}g")
    print("="*50 + "\n")
    
    return {
        "message": "Preferences saved successfully",
        "preferences": preferences
    }