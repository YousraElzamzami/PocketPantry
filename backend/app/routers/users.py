from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.schemas import UserCreate, UserOut, UserPreferences, UserPreferencesResponse, UserUpdate
from app.dependencies import get_db
from app.routers.auth_helpers import get_password_hash, decode_token
from app.routers.recipe_matcher import match_recipes_from_db, get_matching_recipe_count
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
        db.query(models.DietaryRestriction)
        .filter(models.DietaryRestriction.user_id == user_id)
        .first()
        is not None
    )

    user.has_preferences = has_prefs

    return user


@router.put("/me", response_model=UserOut)
def update_user_info(
    payload: UserUpdate,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
):
    """Update current user's information (username, email, password)"""
    token = credentials.credentials
    token_data = decode_token(token)
    user_id = token_data.user_id
    
    # Get the current user
    user = db.query(models.User).filter(models.User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Update username if provided
    if payload.username is not None:
        user.username = payload.username
    
    # Update email if provided (check uniqueness)
    if payload.email is not None:
        email_lower = payload.email.lower()
        # Check if email is already taken by another user
        existing_user = db.query(models.User).filter(
            models.User.email == email_lower,
            models.User.user_id != user_id
        ).first()
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already in use")
        user.email = email_lower
    
    # Update password if provided
    if payload.password is not None:
        user.password_hash = get_password_hash(payload.password)
    
    db.commit()
    db.refresh(user)
    
    # Check preferences for response
    has_prefs = (
        db.query(models.DietaryRestriction)
        .filter(models.DietaryRestriction.user_id == user_id)
        .first()
        is not None
    )
    user.has_preferences = has_prefs
    
    return user


@router.post("/preferences", response_model=UserPreferencesResponse, status_code=status.HTTP_200_OK)
def save_user_preferences(preferences: UserPreferences, db: Session = Depends(get_db),):
    """Save user preferences to temporary table"""
    print("\n" + "="*50)
    print("USER PREFERENCES RECEIVED")
    print("="*50)
    print(f"User ID: {preferences.user_id}")
    print(f"Dietary Restrictions: {preferences.dietary_restrictions}")
    print(f"Allergies: {preferences.allergies}")
    print(f"Favorite Cuisines: {preferences.favorite_cuisines}")
    print(f"Favorite Ingredients: {preferences.favorite_ingredients}")
    print(f"Disliked Ingredients: {preferences.disliked_ingredients}")
    print(f"Max Calories: {preferences.max_calories}")
    print(f"Min Fat: {preferences.min_fat}g")
    print(f"Min Carbs: {preferences.min_carbs}g")
    print(f"Min Protein: {preferences.min_protein}g")
    print("="*50 + "\n")
    
    # Convert arrays to comma-separated strings
    diets_str = ",".join(preferences.dietary_restrictions) if preferences.dietary_restrictions else None
    allergies_str = ",".join(preferences.allergies) if preferences.allergies else None
    cuisines_str = ",".join(preferences.favorite_cuisines) if preferences.favorite_cuisines else None
    ingredients_str = ",".join(preferences.favorite_ingredients) if preferences.favorite_ingredients else None
    disliked_str = ",".join(preferences.disliked_ingredients) if preferences.disliked_ingredients else None
    
    # Check if preferences already exist
    existing_prefs = db.query(models.DietaryRestriction).filter(
        models.DietaryRestriction.user_id == preferences.user_id
    ).first()
    
    if existing_prefs:
        # UPDATE existing preferences
        existing_prefs.diet_type = diets_str
        existing_prefs.allergy_type = allergies_str
        existing_prefs.favorite_cuisines = cuisines_str
        existing_prefs.favorite_ingredients = ingredients_str
        existing_prefs.disliked_ingredients = disliked_str
        existing_prefs.max_calories = preferences.max_calories
        existing_prefs.min_fat = preferences.min_fat
        existing_prefs.min_carbs = preferences.min_carbs
        existing_prefs.min_protein = preferences.min_protein
        temp_prefs = existing_prefs
        #Cleared old recipe scores for user
        # Clear old recommended recipes and scores
        db.query(models.UserRecipe).filter(
            models.UserRecipe.user_id == preferences.user_id).delete()
        db.query(models.UserRecipeScores).filter(
            models.UserRecipeScores.user_id == preferences.user_id).delete()
        print(f"🗑️  updated prefrences & deleted old alg for {preferences.user_id}")
    else:
        # INSERT new preferences
        temp_prefs = models.DietaryRestriction(
            user_id=preferences.user_id,
            diet_type=diets_str,
            allergy_type=allergies_str,
            favorite_cuisines=cuisines_str,
            favorite_ingredients=ingredients_str,
            disliked_ingredients=disliked_str,
            max_calories=preferences.max_calories,
            min_fat=preferences.min_fat,
            min_carbs=preferences.min_carbs,
            min_protein=preferences.min_protein
        )
        db.add(temp_prefs)
    
    db.commit()
    db.refresh(temp_prefs)

    # Match recipes from database based on user preferences
    try:
        matching_recipe_ids = match_recipes_from_db(
            db=db,
            dietary_restrictions=preferences.dietary_restrictions,
            favorite_cuisines=preferences.favorite_cuisines,
            allergies=preferences.allergies,
            disliked_ingredients=preferences.disliked_ingredients,
            max_calories=preferences.max_calories,
            limit=100
        )
        
        matching_count = len(matching_recipe_ids)
        print(f"✓ Found {matching_count} matching recipes in database")
        
        if matching_recipe_ids:
            print(f"  Sample recipe IDs: {matching_recipe_ids[:5]}")
    except Exception as e:
        print(f"⚠️  Error matching recipes from database: {e}")
        matching_recipe_ids = []
        matching_count = 0

    return {
        "message": f"Preferences saved successfully to temp table (User ID: {temp_prefs.user_id})",
        "preferences": preferences,
        "db_matched_recipes": matching_count,
        "recipe_ids": matching_recipe_ids[:20] if matching_recipe_ids else []
    }

@router.get("/preferences/{user_id}")
def get_user_preferences(
    user_id: int,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db)   
    ):
    """Get user preferences"""
    prefs = db.query(models.DietaryRestriction).filter(
        models.DietaryRestriction.user_id == user_id
    ).first()
    
    if not prefs:
        return None
    
    return {
        "dietary_restrictions": prefs.diet_type.split(',') if prefs.diet_type else [],
        "allergies": prefs.allergy_type.split(',') if prefs.allergy_type else [],
        "favorite_cuisines": prefs.favorite_cuisines.split(',') if prefs.favorite_cuisines else [],
        "favorite_ingredients": prefs.favorite_ingredients.split(',') if prefs.favorite_ingredients else [],
        "disliked_ingredients": prefs.disliked_ingredients.split(',') if prefs.disliked_ingredients else [],
        "max_calories": prefs.max_calories,
        "min_fat": prefs.min_fat,
        "min_carbs": prefs.min_carbs,
        "min_protein": prefs.min_protein,
    }