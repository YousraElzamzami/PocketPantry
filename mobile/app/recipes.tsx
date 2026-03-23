import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Heart } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import BottomNav from '../src/components/BottomNav';
import { API_URL } from '../src/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback } from 'react';

interface Recipe {
  id: number;
  title: string;
  image?: string;
  imageType?: string;
  servings?: number;
  readyInMinutes?: number;
  calories?: number;
  pantry_score?: number;
}

export default function RecipesScreen() {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [recommendationMode, setRecommendationMode] = useState<'pantry' | 'history'>('pantry');
  const [historyRecipes, setHistoryRecipes] = useState<Recipe[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const loadHistoryRecipes = async () => {
    if (!user) return;

    setHistoryLoading(true);
    setHistoryError(null);

    try {
      const response = await fetch(`${API_URL}/recipes/${user.user_id}/getHistoryRecommendations`);

      if (!response.ok) {
        throw new Error(`Failed to fetch history recommendations: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.recipes || data.recipes.length === 0) {
        setHistoryRecipes([]);
        return;
      }

      const recipesWithInfo = data.recipes.map((recipe: any) => {
        let calories = 0;
        if (recipe.nutrition && recipe.nutrition.nutrients) {
          const calorieNutrient = recipe.nutrition.nutrients.find(
            (n: any) => n.name === 'Calories'
          );
          calories = calorieNutrient ? Math.round(calorieNutrient.amount) : 0;
        }

        return {
          id: recipe.id,
          title: recipe.title,
          image: recipe.image,
          servings: recipe.servings,
          readyInMinutes: recipe.readyInMinutes,
          calories: calories,
          description: recipe.summary
            ? recipe.summary.replace(/<[^>]*>/g, '').substring(0, 150) + '...'
            : `A recipe recommendation based on your cooking history.`,
        };
      });

      setHistoryRecipes(recipesWithInfo);
    } catch (err: any) {
      setHistoryError(err.message || 'Failed to load history recommendations');
    } finally {
    setHistoryLoading(false);
    setRefreshing(false);
    }
  };
  const handleFavorite = async (recipeId: number) => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      Alert.alert("Error", "You must be logged in to favorite recipes.");
      return;
    }

    const isFavorited = favorites.has(recipeId);

    try {
      if (isFavorited) {
        // Remove from favorites
        await fetch(`${API_URL}/favorites/${recipeId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        setFavorites(prev => {
          const newFavorites = new Set(prev);
          newFavorites.delete(recipeId);
          return newFavorites;
        });
      } else {
        // Add to favorites
        await fetch(`${API_URL}/favorites`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ recipe_id: recipeId })
        });
        setFavorites(prev => {
          const newFavorites = new Set(prev);
          newFavorites.add(recipeId);
          return newFavorites;
        });
      }
    } catch (err) {
      console.error('Error toggling favorite:', err);
      Alert.alert("Error", "Could not update favorite.");
    }
  };

  const loadFavorites = async () => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/favorites`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      // data is an array of { user_id, recipe_id, date_added }
      const favoriteIds = new Set(data.map((fav: any) => fav.recipe_id));
      setFavorites(favoriteIds);
    } catch (err) {
      console.error('Error loading favorites:', err);
    }
  };

  const loadRecipes = async () => {
    if (!user) {
      setError('Please log in to see personalized recipes');
      setLoading(false);
      return;
    }


    setLoading(true);
    setError(null);

    try {

      // Call backend to get saved recipes SORTED BY SCORE from database
      const response = await fetch(`${API_URL}/recipes/user/${user.user_id}/recipes`);


      if (!response.ok) {
        console.error(`❌ API Error: ${response.status} ${response.statusText}`);
        console.error(`❌ Response text: ${await response.text()}`);
        throw new Error(`Failed to fetch recipes: ${response.statusText}`);
      }
      const data = await response.json();


      // Map the recipes to include servings, time, and calories
      const recipesWithInfo = data.recipes.map((recipe: any) => {
        console.log('Processing recipe:', recipe.id, 'servings:', recipe.servings, 'time:', recipe.readyInMinutes);

        // Extract calories from nutrition if available
        let calories = 0;
        if (recipe.nutrition && recipe.nutrition.nutrients) {
          const calorieNutrient = recipe.nutrition.nutrients.find(
            (n: any) => n.name === 'Calories'
          );
          calories = calorieNutrient ? Math.round(calorieNutrient.amount) : 0;
          console.log('Found calories:', calories);
        } else {
          console.log('No nutrition data for recipe:', recipe.id);
        }

        return {
          id: recipe.id,
          title: recipe.title,
          image: recipe.image,
          servings: recipe.servings,
          readyInMinutes: recipe.readyInMinutes,
          calories: calories,
          pantry_score: recipe.pantry_score || 0,
          description: recipe.summary
            ? recipe.summary.replace(/<[^>]*>/g, '').substring(0, 150) + '...'
            : `A delicious recipe personalized for you based on your preferences.`,
          //score: scoreMap[recipe.id] || 0
        };
      });
      // sort recipes based on score 
      //recipesWithInfo.sort((a: any, b: any) => b.score - a.score);

      setRecipes(recipesWithInfo);
    } catch (err: any) {
      setError(err.message || 'Failed to load recipes');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadRecipes();
    }
  }, [user]);

  useFocusEffect(
  useCallback(() => {
    loadFavorites();
  }, [])
);

  const onRefresh = () => {
    setRefreshing(true);
    if (recommendationMode === 'pantry') {
      loadRecipes();
    } else {
      loadHistoryRecipes();
    }
  };

  if ((loading && !refreshing && recommendationMode === 'pantry') ||
    (historyLoading && !refreshing && recommendationMode === 'history')) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading your personalized recipes...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Recipe Recommendations</Text>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => router.push('/search')}
          >
            <Text style={styles.searchIcon}>🔍</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtitle}>
          Hi {user?.username || 'there'}, we found some recipes just for you!
        </Text>
      </View>

      {/* Error Message */}
      {(recommendationMode === 'pantry' ? error : historyError) && (
        <View style={styles.errorContainer}>
      <Text style={styles.errorText}>
        ⚠️ {recommendationMode === 'pantry' ? error : historyError}
      </Text>
      <TouchableOpacity style={styles.retryButton} 
        onPress={() => recommendationMode === 'pantry' ? loadRecipes() : loadHistoryRecipes()}>
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  )}

      {/* Mode Toggle */}
  <View style={styles.toggleContainer}>
    <TouchableOpacity
      style={[
        styles.toggleButton,
        styles.toggleButtonLeft,
        recommendationMode === 'pantry' && styles.toggleButtonActive,
        ]}
      onPress={() => setRecommendationMode('pantry')}
    >
      <Text style={[
      styles.toggleButtonText,
      recommendationMode === 'pantry' && styles.toggleButtonTextActive,
      ]}>
      🥦 Pantry Mode
      </Text>
      <Text style={[
      styles.toggleButtonSubtext,
      recommendationMode === 'pantry' && styles.toggleButtonSubtextActive,
      ]}>
      Use what you have
      </Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={[
        styles.toggleButton,
        styles.toggleButtonRight,
        recommendationMode === 'history' && styles.toggleButtonActive,
      ]}
      onPress={() => {
        setRecommendationMode('history');
        loadHistoryRecipes();
      }}
      >
      <Text style={[
      styles.toggleButtonText,
      recommendationMode === 'history' && styles.toggleButtonTextActive,
      ]}>
        📋 History Mode
      </Text>
      <Text style={[
        styles.toggleButtonSubtext,
        recommendationMode === 'history' && styles.toggleButtonSubtextActive,
      ]}>
      Based on past meals
      </Text>
    </TouchableOpacity>
    </View>

      {/* Recipe List */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4CAF50']} />
        }
      >
    {(recommendationMode === 'pantry' ? recipes : historyRecipes).length === 0 ? (
      <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>No recipes found</Text>
      <Text style={styles.emptySubtext}>
        {recommendationMode === 'history'
          ? 'Cook some recipes to get history-based recommendations'
          : 'Try adjusting your search criteria'}
      </Text>
    </View>
    ) : (
     (recommendationMode === 'pantry' ? recipes : historyRecipes).map((recipe) => (
            <View key={recipe.id} style={styles.recipeCardWrapper}>
              <TouchableOpacity
                key={recipe.id}
                style={styles.recipeCard}
                onPress={() => router.push(`/recipe-card?recipeId=${recipe.id}`)}
              >
                {/* Recipe Image */}
                {recipe.image && (
                  <Image
                    source={{ uri: recipe.image }}
                    style={styles.recipeImage}
                    resizeMode="cover"
                  />
                )}

                {/* Recipe Info */}
                <View style={styles.recipeInfo}>
                  <Text style={styles.recipeTitle} numberOfLines={2}>
                    {recipe.title}
                  </Text>

                  {/* Recipe Stats */}
                  <View style={styles.recipeStats}>
                    <View style={styles.statItem}>
                      <Text style={styles.statLabel}>Servings</Text>
                      <Text style={styles.statValue}>{recipe.servings || '-'}</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statLabel}>Time</Text>
                      <Text style={styles.statValue}>{recipe.readyInMinutes || '-'} min</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statLabel}>Calories</Text>
                      <Text style={styles.statValue}>{recipe.calories || '-'}</Text>
                    </View>
                  </View>
                </View>

                {/* Arrow Icon */}
                <Text style={styles.arrowIcon}>›</Text>
              </TouchableOpacity>

              {/* Heart Button */}
              <TouchableOpacity
                style={styles.heartButton}
                onPress={() => handleFavorite(recipe.id)}
              >
                <Heart
                  color="#059669"
                  size={24}
                  fill={favorites.has(recipe.id) ? "#059669" : "transparent"}
                />
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* Bottom Padding */}
        <View style={styles.bottomPadding} />
      </ScrollView>

      <BottomNav />
    </SafeAreaView >
  );
}

const styles = StyleSheet.create({
  toggleContainer: {
  flexDirection: 'row',
  marginHorizontal: 15,
  marginTop: 15,
  marginBottom: 5,
  borderRadius: 12,
  backgroundColor: '#e8f5e9',
  padding: 4,
  },
  toggleButton: {
  flex: 1,
  paddingVertical: 10,
  paddingHorizontal: 8,
  alignItems: 'center',
  borderRadius: 9,
  },
  toggleButtonLeft: {
  marginRight: 2,
  },
  toggleButtonRight: {
  marginLeft: 2,
  },
  toggleButtonActive: {
  backgroundColor: '#4CAF50',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.15,
  shadowRadius: 3,
  elevation: 2,
  },
  toggleButtonText: {
  fontSize: 14,
  fontWeight: '600',
  color: '#4CAF50',
  },
  toggleButtonTextActive: {
  color: '#fff',
  },
  toggleButtonSubtext: {
  fontSize: 11,
  color: '#81C784',
  marginTop: 2,
  },
  toggleButtonSubtextActive: {
  color: '#c8e6c9',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  header: {
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#4CAF50',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
    marginTop: 4,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 15,
    margin: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: {
    fontSize: 14,
    color: '#c62828',
    marginBottom: 10,
  },
  retryButton: {
    backgroundColor: '#f44336',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
  },
  recipeCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  recipeImage: {
    width: 120,
    height: 120,
    backgroundColor: '#e0e0e0',
  },
  recipeInfo: {
    flex: 1,
    padding: 15,
  },
  recipeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  recipeStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statLabel: {
    fontSize: 10,
    color: '#999',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4CAF50',
  },
  arrowIcon: {
    fontSize: 32,
    color: '#ccc',
    paddingRight: 15,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  searchButton: {
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  searchIcon: {
    fontSize: 18,
  },
  bottomPadding: {
    height: 20,
  },
  recipeCardWrapper: {
    position: 'relative',
    marginHorizontal: 15,
    marginTop: 15,
    overflow: 'visible',
  },
  heartButton: {
    position: 'absolute',
    top: 3,
    left: 3,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 10,
  },
});