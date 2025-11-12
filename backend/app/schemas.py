from pydantic import BaseModel, EmailStr, Field
from typing import Optional

class UserBase(BaseModel):
    username: str = Field(..., max_length=100)
    email: EmailStr

class UserCreate(UserBase):
    password: str = Field(..., min_length=8)

class UserOut(UserBase):
    user_id: int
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
    disliked_ingredients: list[str] = []
    max_calories: Optional[int] = None
    max_fat: Optional[int] = None
    max_carbs: Optional[int] = None
    max_protein: Optional[int] = None


class UserPreferencesResponse(BaseModel):
    message: str
    preferences: UserPreferences
