"""
models.py : Defines ORM models (tables) for PocketPantry using SQLAlchemy.

- Each class maps directly to a table in the AWS RDS PostgreSQL database.

"""
from sqlalchemy import Column, Integer, String, Date, Float, ForeignKey, Text, Boolean, DateTime, UniqueConstraint, func
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import JSONB
from .rds_db import Base
from datetime import datetime


# User Table 
class User(Base): 
    __tablename__ = "user"
    
    user_id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False) 
    created_at = Column(Date, nullable=True) 
    ai_enabled = Column(Boolean, default=True, nullable=False)

    pantry_items = relationship("PantryItem", back_populates="user")
    recipe_scores = relationship("UserRecipeScores", back_populates="user")
    favorite_recipes = relationship("FavoriteRecipe", back_populates="user")
    grocery_list_items = relationship("GroceryListItem", back_populates="user")
    pantry_impact_logs = relationship("PantryImpactLog", back_populates="user")
   # cooked_recipes = relationship("CookedRecipeLog", back_populates="user")
    cooked_recipe_events = relationship("CookedRecipeEvent", back_populates="user")
    history_recommendation_cache = relationship("HistoryRecommendationCache", back_populates="user", uselist=False)
    

class DietaryRestriction(Base):
    __tablename__ = "dietary_restriction"
    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key = True, nullable=False)
    diet_type = Column(Text, nullable=True)  # Comma-separated
    allergy_type = Column(Text, nullable=True)  # Comma-separated
    favorite_cuisines = Column(Text, nullable=True)  # Comma-separated
    favorite_ingredients = Column(Text, nullable=True)  # Comma-separated
    disliked_ingredients = Column(Text, nullable=True)  # Comma-separated
    max_calories = Column(Integer, nullable=True)
    min_fat = Column(Integer, nullable=True)
    min_carbs = Column(Integer, nullable=True)
    min_protein = Column(Integer, nullable=True)


# Pantry Item Table 
# the primary key should actually be the combination of the (user_id,item_id) tuple 
class PantryItem(Base):
    __tablename__ = "pantry_item"
    pantry_item_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("user.user_id"))
    item_id = Column(Integer, ForeignKey("store_item.item_id"))
    date_added = Column(Date)
    expiration_date = Column(Date)
    category = Column(String(100), nullable=True)

    user = relationship("User", back_populates="pantry_items")
    store_item = relationship("StoreItem", back_populates="pantry_items")

# Store Item Table 
class StoreItem(Base):
    __tablename__ = "store_item"

    item_id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(255))
    spoonacular_id = Column(Integer, nullable=True)
    image_url = Column(String(500))

    pantry_items = relationship("PantryItem", back_populates="store_item")

# Recipe Ingredients Table 
class RecipeIngredients(Base):
    __tablename__ = "recipe_ingredients"
    recipe_id = Column(Integer, ForeignKey("recipe.recipe_id"), primary_key=True)
    spoonacular_id = Column(Integer, primary_key=True)
    ingredient_name = Column(String(255))
    req_quantity = Column(Float)
    measurement_unit = Column(String(50))

    recipe = relationship("Recipe", back_populates="ingredients")

# Recipe Table 
# how will we track the filters from the api if we're statically storing recipes in here 
class Recipe(Base):
    __tablename__ = "recipe"
    recipe_id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)  # renamed from 'name'
    image = Column(String(500))
    servings = Column(Integer)
    ready_in_minutes = Column(Integer)
    summary = Column(Text)
    instructions = Column(Text)
    analyzed_instructions = Column(JSONB)
    extended_ingredients = Column(JSONB)
    nutrition = Column(JSONB)
    cuisines = Column(JSONB)
    diets = Column(JSONB)
    
    ingredients = relationship("RecipeIngredients", back_populates="recipe")
    cooked_recipe_events = relationship("CookedRecipeEvent", back_populates="recipe")

# User Recipe Table - stores recommended recipes for each user based upon their dietary restrictions 
class UserRecipe(Base):
    __tablename__ = "user_recipe"

    user_id = Column(Integer, primary_key=True)  # No FK constraint - TODO: change this later
    recipe_ids = Column(Text, nullable=True)  # Comma-separated Spoonacular recipe IDs - Mena: I feel like this will be easier than a row for each recipe

# Table that will store the score for each recipe that a user has been uniquely recommended for pantry specific recommendations 
class UserRecipeScores(Base):
    __tablename__ = "user_recipe_scores"
    #primary key is (user_id, recipe_id)
    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key=True)
    recipe_id = Column(Integer, primary_key=True)
    recipe_score = Column(Float, nullable=True)
    user = relationship("User", back_populates="recipe_scores")

# Favorite Recipes Table - stores user's favorited recipes
class FavoriteRecipe(Base):
    __tablename__ = "favorite_recipes"
    
    # Composite primary key (user_id, recipe_id)
    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key=True)
    recipe_id = Column(Integer, primary_key=True)  # Spoonacular recipe ID
    date_added = Column(Date, nullable=False)
    
    user = relationship("User", back_populates="favorite_recipes")

# Grocery List Items Table - stores user's grocery list
class GroceryListItem(Base):
    __tablename__ = "grocery_list_items"
    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key=True)
    item_id = Column(Integer, primary_key=True)  # Spoonacular ingredient ID
    item_name = Column(String(255), nullable=False)
    quantity = Column(String(100), nullable=True)  # e.g., "2 lbs", "1 cup"
    is_checked = Column(Boolean, default=False)  
    date_added = Column(Date, nullable=False)
    
    user = relationship("User", back_populates="grocery_list_items")

# Pantry Impact Log Table
# Logs every pantry item deletions so we can compute "impact" without changing core pantry logic.
# We still hard-delete pantry items bc we dont want to interfer with the recipe algorithm,
# but we record a lightweight event each time an item is removed.
# counted_as_saved is True when the item was deleted on/before its expiration date.
class PantryImpactLog(Base):
    __tablename__ = "pantry_impact_log"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("user.user_id"), nullable=False)
    pantry_item_id = Column(Integer, nullable=True)
    deleted_date = Column(Date, nullable=False)
    expiration_date = Column(Date, nullable=True)
    counted_as_saved = Column(Boolean, nullable=False)

    user = relationship("User", back_populates="pantry_impact_logs")


class ExpirationRecommendationCache(Base):
    __tablename__ = "expiration_recommendation_cache"

    id = Column(Integer, primary_key=True, index=True)
    normalized_name = Column(String(255), nullable=False, unique=True)
    storage = Column(String(20), nullable=False)  # pantry/fridge/freezer
    days_to_expire = Column(Integer, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
#creating recipe history table to store recommendations based on previously cooked recipes 
class CookedRecipeEvent(Base):
    __tablename__ = "cooked_recipe_event"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("user.user_id"), nullable=False)
    recipe_id = Column(Integer, ForeignKey("recipe.recipe_id"), nullable=False)
    cooked_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    
    user = relationship("User", back_populates="cooked_recipe_events")
    recipe = relationship("Recipe", back_populates="cooked_recipe_events") 

class HistoryRecommendationCache(Base):
    __tablename__ = "history_recommendation_cache"

    user_id = Column(Integer, ForeignKey("user.user_id"), primary_key=True)
    recipe_ids = Column(Text, nullable=False)               # comma-separated Spoonacular IDs, consistent with UserRecipe
    top_cuisines = Column(Text, nullable=True)              # comma-separated cuisines used to generate these recs
    user = relationship("User", back_populates="history_recommendation_cache")