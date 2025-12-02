from pydantic import BaseModel, EmailStr, Field
from typing import Optional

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
    favorite_ingredients: list[str] = []
    disliked_ingredients: list[str] = []
    min_calories: Optional[int] = None
    min_fat: Optional[int] = None
    min_carbs: Optional[int] = None
    min_protein: Optional[int] = None


class UserPreferencesResponse(BaseModel):
    message: str
    preferences: UserPreferences
