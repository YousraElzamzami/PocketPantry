from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.services.background_jobs import generate_recipes_background_task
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
    token = credentials.credentials
    token_data = decode_token(token)  # returns TokenData

    user_id = token_data.user_id
    email = token_data.email

    user = (
        db.query(models.User)
        .filter(
            models.User.user_id == user_id,
            models.User.email == email,
        )
        .first()
    )
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    # check if the user already has preferences 
    has_prefs = (
        db.query(models.TempUserPreferences)
        .filter(models.TempUserPreferences.user_id == user_id)
        .first()
        is not None
    )

    user.has_preferences = has_prefs

    return user


@router.post("/preferences", response_model=UserPreferencesResponse, status_code=status.HTTP_200_OK)
def save_user_preferences(preferences: UserPreferences, background_tasks: BackgroundTasks, db: Session = Depends(get_db),):
    """Save user preferences to temporary table"""
    print("\n" + "="*50)
    print("USER PREFERENCES RECEIVED")
    print("="*50)
    print(f"User ID: {preferences.user_id}")
    print(f"Dietary Restrictions: {preferences.dietary_restrictions}")
    print(f"Allergies: {preferences.allergies}")
    print(f"Favorite Ingredients: {preferences.favorite_ingredients}")
    print(f"Disliked Ingredients: {preferences.disliked_ingredients}")
    print(f"Min Calories: {preferences.min_calories}")
    print(f"Min Fat: {preferences.min_fat}g")
    print(f"Min Carbs: {preferences.min_carbs}g")
    print(f"Min Protein: {preferences.min_protein}g")
    print("="*50 + "\n")
    
    # Convert arrays to comma-separated strings
    diets_str = ",".join(preferences.dietary_restrictions) if preferences.dietary_restrictions else None
    allergies_str = ",".join(preferences.allergies) if preferences.allergies else None
    ingredients_str = ",".join(preferences.favorite_ingredients) if preferences.favorite_ingredients else None
    disliked_str = ",".join(preferences.disliked_ingredients) if preferences.disliked_ingredients else None
    
    # Save to temp table
    temp_prefs = models.TempUserPreferences(
        user_id=preferences.user_id,
        diet_type=diets_str,
        allergy_type=allergies_str,
        favorite_ingredients=ingredients_str,
        disliked_ingredients=disliked_str,
        max_calories=preferences.min_calories,
        min_fat=preferences.min_fat,
        min_carbs=preferences.min_carbs,
        min_protein=preferences.min_protein
    )
    
    db.add(temp_prefs)
    db.commit()
    db.refresh(temp_prefs)
    
    print(f"✓ Preferences saved to temp table for user: {temp_prefs.user_id}")
    print("="*50 + "\n")
    background_tasks.add_task(generate_recipes_background_task, preferences.user_id)

    return {
        "message": f"Preferences saved successfully to temp table (User ID: {temp_prefs.user_id})",
        "preferences": preferences
    }
