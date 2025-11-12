"""
models.py : Defines ORM models (tables) for PocketPantry using SQLAlchemy.

- Each class maps directly to a table in the AWS RDS PostgreSQL database.

"""
from sqlalchemy import Column, Integer, String, Date, Float, ForeignKey, Text
from sqlalchemy.orm import relationship
from .rds_db import Base


# User Table 
class User(Base): 
    __tablename__ = "user"
    
    user_id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False) 

    pantry_items = relationship("PantryItem", back_populates="user")
    allergies = relationship("Allergy", back_populates="user")
    restrictions = relationship("UserRestriction", back_populates="user")

# Temporary User Preferences Table - stores all form data
class TempUserPreferences(Base):
    __tablename__ = "temp_user_preferences"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, nullable=False)
    dietary_restrictions = Column(Text, nullable=True)  # Comma-separated
    allergies = Column(Text, nullable=True)  # Comma-separated
    favorite_cuisines = Column(Text, nullable=True)  # Comma-separated
    disliked_ingredients = Column(Text, nullable=True)  # Comma-separated
    max_calories = Column(Integer, nullable=True)
    max_fat = Column(Integer, nullable=True)
    max_carbs = Column(Integer, nullable=True)
    max_protein = Column(Integer, nullable=True)

# User Restriction Table 
class UserRestriction(Base):
    __tablename__ = "user_restriction"

    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key=True)
    diet_id = Column(Integer, ForeignKey("dietary_restriction.diet_id"), primary_key=True)

    user = relationship("User", back_populates="restrictions")
    diet = relationship("DietaryRestriction", back_populates="user_restrictions")

# Dietary Restriction Table 
class DietaryRestriction(Base):
    __tablename__ = "dietary_restriction"

    diet_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255))
    edamam_tag = Column(String(255))
    filter_type = Column(String(100))

    user_restrictions = relationship("UserRestriction", back_populates="diet")

# Allergy Table 
# consider how this will work if the user has a treenut allergy, a peanut allergy, 
# a fish allergy, a shellfish allergy, milk allergy, because there are multiple items that
# would be associated with each allergy 
class Allergy(Base):
    __tablename__ = "allergy"

    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key=True)
    item_id = Column(Integer, ForeignKey("store_item.item_id"), primary_key=True)

    user = relationship("User", back_populates="allergies")

# Pantry Item Table 
# the primary key should actually be the combination of the (user_id,item_id) tuple 
class PantryItem(Base):
    __tablename__ = "pantry_item"

    pantry_item_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("user.user_id"))
    item_id = Column(Integer, ForeignKey("store_item.item_id"))
    date_added = Column(Date)
    expiration_date = Column(Date)

    user = relationship("User", back_populates="pantry_items")
    store_item = relationship("StoreItem", back_populates="pantry_items")

# Store Item Table 
class StoreItem(Base):
    __tablename__ = "store_item"

    item_id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(255))
    shelf_life = Column(Integer)
    image_url = Column(String(500))

    pantry_items = relationship("PantryItem", back_populates="store_item")
    recipe_ingredients = relationship("RecipeIngredients", back_populates="store_item")

# Recipe Ingredients Table 
class RecipeIngredients(Base):
    __tablename__ = "recipe_ingredients"
    recipe_id = Column(Integer, ForeignKey("recipe.recipe_id"), primary_key=True)
    item_id = Column(Integer, ForeignKey("store_item.item_id"), primary_key=True)
    req_quantity = Column(Float)
    measurement_unit = Column(String(50))

    recipe = relationship("Recipe", back_populates="ingredients")
    store_item = relationship("StoreItem", back_populates="recipe_ingredients")

# Recipe Table 
# how will we track the filters from the api if we're statically storing recipes in here 
class Recipe(Base):
    __tablename__ = "recipe"

    recipe_id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255))
    instructions = Column(String)
    prep_time = Column(String)

    ingredients = relationship("RecipeIngredients", back_populates="recipe")