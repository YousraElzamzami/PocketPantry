from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import date

class UserBase(BaseModel):
    username: str = Field(..., max_length=100)
    email: EmailStr

class UserCreate(UserBase):
    password: str = Field(..., min_length=8)

class UserOut(UserBase):
    user_id: int
    has_preferences: bool | None = None
    class Config:
        from_attributes = True  # Pydantic v2 ORM mode

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    user_id: int | None = None
    email: EmailStr | None = None

# User Preferences schemas
class UserPreferences(BaseModel):
    user_id: Optional[int] = None
    dietary_restrictions: list[str] = []
    allergies: list[str] = []
    favorite_cuisines: list[str] = []
    favorite_ingredients: list[str] = []
    disliked_ingredients: list[str] = []
    max_calories: Optional[int] = None
    min_fat: Optional[int] = None
    min_carbs: Optional[int] = None
    min_protein: Optional[int] = None


class UserPreferencesResponse(BaseModel):
    message: str
    preferences: UserPreferences
    db_matched_recipes: Optional[int] = 0
    recipe_ids: list[int] = []

# User Update schema
class UserUpdate(BaseModel):
    username: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None

# Favorite Recipe schemas
class FavoriteRecipeCreate(BaseModel):
    recipe_id: int

class FavoriteRecipeOut(BaseModel):
    user_id: int
    recipe_id: int
    date_added: date
    
    class Config:
        from_attributes = True

# Grocery List Item schemas
class GroceryListItemCreate(BaseModel):
    item_id: int  
    item_name: str
    quantity: Optional[str] = None

class GroceryListItemUpdate(BaseModel):
    quantity: Optional[str] = None
    is_checked: Optional[int] = None

class GroceryListItemOut(BaseModel):
    user_id: int
    item_id: int  
    item_name: str
    quantity: Optional[str] = None
    is_checked: int
    date_added: date
    
    class Config:
        from_attributes = True
