# PocketPantry

## Overview
PocketPantry is a smart food management app that helps users track pantry items, reduce food waste, and discover recipe recommendations based on available ingredients.

## Project Structure
```
senior-design-teamname/
├── backend/           # FastAPI backend with PostgreSQL database
├── mobile/            # Expo React Native mobile app
├── UI/                # Legacy React Native UI components (migrated into mobile/)
└── README.md
```
## Spring 2026 Final Demo Goals 
- Minimize API calls related to the Recipe Recommendation algorithm more efficient 
   - Decrease total calls between Prefrence form and Recipe Recommendation
- Standardize database organization and clean up unused tables 
- Increase number of recommended recipes per user 
- Creating an expiration estimator function for items that a user is trying to add to their pantry
- Clean up barcode scanner to actualy handle items not in the DB (make it meaningful)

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
