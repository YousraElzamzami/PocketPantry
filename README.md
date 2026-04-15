# PocketPantry

## Overview
**PocketPantry** is an intelligent food management mobile application that helps users reduce food waste, track pantry inventory, and discover personalized recipe recommendations. The app uses advanced algorithms to prioritize recipes based on ingredient expiration dates, ensuring users cook with items before they spoil.

### The Problem
- **40% of food in the US goes to waste** annually
- Consumers struggle to track what's in their pantry
- Expired ingredients lead to unnecessary waste and spending
- Finding recipes that match available ingredients is time-consuming

### Our Solution
PocketPantry combines smart pantry management with AI-powered recipe recommendations to create a closed-loop system that:
- **Tracks** pantry items with expiration dates
- **Recommends** recipes prioritized by ingredient urgency
- **Reduces** food waste through intelligent cooking suggestions
- **Personalizes** recommendations based on dietary preferences and cooking history

---

## Key Features

### 🥫 Smart Pantry Management
- **Manual Entry**: Add items with expiration dates
- **Barcode Scanner**: Quickly add items by scanning product barcodes
- **Receipt Scanner**: Bulk add items from grocery receipts using OCR
- **AI Expiration Suggestions**: Automatically predict expiration dates using Google GenAI
- **Category Organization**: Organize items by category (dairy, produce, etc.)
- **Expiration Alerts**: Visual warnings for items expiring soon

### 🍳 Intelligent Recipe Recommendations
- **Urgency-Based Scoring**: Recipes ranked by ingredient expiration dates
  - Items expiring in 0-3 days get highest priority
  - Algorithm ensures you use ingredients before they spoil
- **Preference Filtering**: Recipes matched to your dietary needs
  - Diet types (vegetarian, vegan, keto, paleo, etc.)
  - Allergies and intolerances
  - Favorite cuisines
  - Disliked ingredients
  - Nutritional constraints (calories, protein, carbs, fat)
- **Dual-Source System**: Combines local database with Spoonacular API
- **Smart Caching**: Reduces API calls by storing recipe data locally

### 📖 Recipe Interaction
- **Detailed Recipe View**: Complete instructions, ingredients, nutrition facts
- **Pantry Integration**: Visual indicators show which ingredients you have
  - ✅ Green checkmark = in your pantry
  - 🛒 Blue cart = in grocery list
  - ➕ Orange plus = tap to add to grocery list
- **One-Click Cooking**: "Cook Recipe" button automatically:
  - Removes used ingredients from pantry
  - Logs cooking event in history
  - Updates user statistics
  - Triggers recipe score recalculation
- **Favorites**: Save recipes for quick access
- **Cooking History**: Track when you've made each recipe

### 🛒 Grocery List Management
- **Smart Additions**: Add missing recipe ingredients with one tap
- **Bulk Add**: "Add All" button for entire recipe ingredient lists
- **Checklist**: Mark items as purchased
- **Quick Pantry Transfer**: Move grocery items to pantry after shopping

### 📊 Impact Tracking
- **Items Saved**: Count of pantry items currently tracked
- **Recipes Tried**: Total recipes cooked through the app
- **Waste Reduced**: Items used before expiration (environmental impact)
- **Member Since**: Track your journey with PocketPantry

### 🎯 Personalization Engine
- **Dietary Preferences**: Comprehensive preference management
- **History-Based Learning**: System learns from your cooking patterns
- **Cuisine Recommendations**: Suggests recipes based on what you cook most
- **User Settings**: Customize app behavior (AI suggestions, notifications)

### 🗺️ Food Bank Locator
- **Map Integration**: Find nearby food banks
- **Donation Support**: Connect with local food donation networks

---

## Project Structure
```
senior-design-teamname/
├── backend/              # FastAPI backend server
│   ├── app/
│   │   ├── routers/      # API endpoints (18 router modules)
│   │   ├── services/     # Background jobs and utilities
│   │   └── schemas.py    # Pydantic data models
│   ├── db/
│   │   ├── models.py     # SQLAlchemy ORM models (14 tables)
│   │   └── rds_db.py     # Database connection
│   ├── pocketPantryAlgs/ # Core algorithms
│   │   ├── recipeEvaluation.py      # Urgency scoring
│   │   ├── ingredientEvaluation.py  # Expiration analysis
│   │   └── historyRecommender.py    # Pattern-based recommendations
│   └── main.py           # FastAPI application entry point
├── mobile/               # React Native mobile app
│   ├── app/              # Screens (20+ screens)
│   └── src/
│       ├── components/   # Reusable UI components
│       ├── contexts/     # Global state management
│       └── utils/        # Helper functions
└── README.md
```

---

## Tech Stack

### Backend
- **Framework**: FastAPI (async Python web framework)
- **Database**: PostgreSQL (AWS RDS)
- **ORM**: SQLAlchemy with JSONB support
- **Authentication**: JWT tokens with bcrypt password hashing
- **External APIs**: 
  - Spoonacular API (recipe data)
  - Google GenAI (expiration predictions)
- **Key Libraries**: httpx, python-jose, passlib, pytesseract

### Frontend
- **Framework**: React Native (Expo)
- **Language**: TypeScript
- **Navigation**: Expo Router (file-based routing)
- **State Management**: React Context API + AsyncStorage
- **UI Components**: Custom components with Lucide icons
- **Device Features**: Camera, location, barcode scanning

### Database Schema
**14 Tables:**
- `user` - User accounts and authentication
- `dietary_restriction` - User preferences and constraints
- `pantry_item` - User's pantry inventory
- `store_item` - Master ingredient catalog
- `recipe` - Cached recipe data (JSONB fields)
- `recipe_ingredients` - Recipe-ingredient relationships
- `user_recipe` - Personalized recipe pools
- `user_recipe_scores` - Algorithm-calculated urgency scores
- `favorite_recipes` - User's saved recipes
- `grocery_list_items` - Shopping list
- `cooked_recipe_event` - Cooking history log
- `history_recommendation_cache` - Pattern-based recommendations
- `pantry_impact_log` - Waste reduction tracking
- `expiration_recommendation_cache` - AI prediction cache

---

## Core Algorithms

### 1. Recipe Urgency Scoring Algorithm
**Location**: `backend/pocketPantryAlgs/recipeEvaluation.py`

Calculates a score for each recipe based on ingredient expiration urgency:
```python
Score Calculation:
- Expired (0 days):        +20 points
- Expiring soon (1-3 days): +15 points
- Expiring (4-7 days):      +10 points
- Expiring later (8-14):    +5 points
- Available (15+ days):     +2 points
```

### 2. Recipe Matcher
**Location**: `backend/app/routers/recipe_matcher.py`

Filters recipes from database based on user preferences:
- Dietary restrictions (vegetarian, vegan, etc.)
- Allergies and intolerances
- Favorite cuisines
- Disliked ingredients
- Nutritional constraints

### 3. History-Based Recommender
**Location**: `backend/pocketPantryAlgs/historyRecommender.py`

Analyzes cooking patterns to suggest similar recipes:
- Extracts top cuisines from cooking history
- Identifies favorite ingredients
- Generates recommendations based on patterns

---

## How It Works: Complete Workflow

### 1. User Onboarding
```
Sign Up → Set Dietary Preferences → Ready to Use
```

### 2. Build Pantry
```
Add Items (Manual/Barcode/Receipt) → AI Suggests Expiration → Save to Pantry
```

### 3. Get Recommendations
```
System Fetches Recipes → Filters by Preferences → Scores by Urgency → Displays Ranked List
```

### 4. Cook & Update
```
View Recipe → Check Ingredients → Add Missing to Grocery → Cook → Auto-Update Pantry
```

### 5. Continuous Learning
```
Cooking History → Pattern Analysis → Improved Recommendations → Reduced Waste
```

---

## Spring 2026 Achievements ✅
- ✅ **Optimized API efficiency** - Database-first approach reduces external API calls
- ✅ **Increased recipe pool** - Removed artificial limits, users get full personalized catalog
- ✅ **AI expiration estimator** - Google GenAI integration with caching
- ✅ **Enhanced barcode scanner** - Handles items not in database
- ✅ **Background job processing** - Async score recalculation for performance
- ✅ **Comprehensive impact tracking** - Waste reduction metrics
- ✅ **History-based recommendations** - Learning from user behavior

## UI Migration to Expo (Completed) ✅

### What Was Migrated
- **Login & Signup Screens** - User authentication with JWT tokens
- **Home Screen** - Dashboard with pantry items, stats, and quick actions
- **Recipe Screen** - Personalized recipe recommendations
- **Components** - Reusable UI components (BottomNav, AddItemModal, StatsCard, etc.)
- **Authentication Context** - Persistent user state across app navigation

### Key Features Implemented
- ✅ **User Authentication** - Login/signup with JWT token management
- ✅ **Persistent User State** - Auth context with AsyncStorage for user data persistence
- ✅ **Navigation** - Instant screen transitions without slide animations
- ✅ **Bottom Navigation** - Connected Home, Recipes, and Profile screens 
- ✅ **Empty State** - Welcome screen for new users with manual item addition (new)
- ✅ **Date Picker** - Improved visibility and styling for expiration dates (new)
- ✅ **Profile Management** - User settings with logout functionality (new)
- ✅ **MVP Algorithm Integration** - MVP Algorithm displays recommended recipes based on user's pantry item expiration
  

## API Configuration

### Backend Server
```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### API Endpoints
- **Base URL**: `http://localhost:8000` (development)
- **Health Check**: `GET /health`
- **API Docs**: `http://localhost:8000/docs`

### Mobile App API URLs

#### Development Setup
**For iOS Simulator/Android Emulator**:
```typescript
const API_URL = 'http://localhost:8000';
```

**For Physical Device Testing**:
```typescript
const API_URL = 'http://computer_ip:8000'; // Your computer's IP
```

#### Files with API Configuration
- `/mobile/app/login.tsx`
- `/mobile/app/signup.tsx`
- `/mobile/app/home.tsx`
- `/mobile/app/recipes.tsx`
- `/mobile/app/recipe-card.tsx`
- `/mobile/src/screens/PrefForm.js`

## Getting Started

### Prerequisites
- Node.js & npm
- Python 3.8+
- PostgreSQL
- Expo Go app (for physical device testing)

### Backend Setup
1. Navigate to backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the server:
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```
4. Verify it's running:
   ```bash
   curl http://localhost:8000/health
   ```

### Mobile App Setup
1. Navigate to mobile directory:
   ```bash
   cd mobile
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start Expo development server:
   ```bash
   npx expo start --clear
   ```
4. Test on device:
   - **Physical Device**: Scan QR code with Expo Go app
   - **iOS Simulator**: Press `i` in Expo terminal
   - **Android Emulator**: Press `a` in Expo terminal
   - **Web**: Press `w` in Expo terminal

### Important Notes
- **Network Configuration**: When testing on physical devices, ensure your computer and device are on the same WiFi network
- **IP Address**: Update `const API_URL` to your current computer's IP if it changes
- **Backend Must Be Running**: Always start the backend server before testing the mobile app
- **Authentication**: User data persists across app restarts using AsyncStorage

## Migration Details

### From UI/ to mobile/app/
The following components were migrated from the legacy `UI/src/` structure to the Expo `mobile/app/` structure:

#### Screens
- `UI/src/screens/LoginScreen.js` → `mobile/app/login.tsx`
- `UI/src/screens/SignupScreen.js` → `mobile/app/signup.tsx`
- `UI/src/screens/HomeScreen.js` → `mobile/app/home.tsx`
- `UI/src/screens/RecipeScreen.js` → `mobile/app/recipes.tsx`

#### Components
- `UI/src/components/` → `mobile/src/components/`
- All components converted to TypeScript
- Updated to use Expo Router navigation
- Integrated with authentication context

#### Utilities
- `UI/src/utils/` → `mobile/src/utils/`
- Date utilities and helper functions

### Navigation Changes
- **From**: React Navigation
- **To**: Expo Router with file-based routing
- **Animation**: Disabled slide animations for instant transitions
- **State Management**: Added authentication context for persistent user data

## Troubleshooting

### Common Issues

**Network Request Failed**
- Ensure backend is running: `curl http://localhost:8000/health`
- Check IP address for physical device testing
- Verify device and computer are on same WiFi network

**Module Resolution Errors**
- Clear Metro cache: `npx expo start --clear`
- Check import paths in auth context

**Authentication Issues**
- Verify AsyncStorage is installed: `npx expo install @react-native-async-storage/async-storage`
- Check auth context provider in `_layout.tsx`

## Development Commands

```bash
# Backend
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Mobile
cd mobile
npm start                    # Start Expo
npx expo start --clear       # Start with cache cleared
npx expo install <package>   # Install Expo-compatible packages
```

## Current Status
- ✅ UI migration complete
- ✅ Authentication system implemented
- ✅ Navigation working
- ✅ API integration functional
- ✅ Physical device testing configured
