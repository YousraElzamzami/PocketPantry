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
import { Heart, Search } from 'lucide-react-native';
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
  const [recommendationMode, setRecommendationMode] = useState<'pantry' | 'history' | 'quick' | 'trending'>('pantry');
  const [historyRecipes, setHistoryRecipes] = useState<Recipe[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [quickRecipes, setQuickRecipes] = useState<Recipe[]>([]);
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [trendingRecipes, setTrendingRecipes] = useState<Recipe[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(false);
  const [trendingError, setTrendingError] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const [displayedRecipes, setDisplayedRecipes] = useState(20);
  const [displayedHistory, setDisplayedHistory] = useState(20);
  const [displayedQuick, setDisplayedQuick] = useState(20);
  const [displayedTrending, setDisplayedTrending] = useState(20);
  const RECIPES_PER_PAGE = 10;
  const loadHistoryRecipes = async () => {
    if (!user) return;

    setHistoryLoading(true);
    setHistoryError(null);

    try {
      const response = await fetch(`${API_URL}/recipes/${user.user_id}/getHistoryRecommendations?limit=50`);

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

  const loadQuickRecipes = async () => {
    if (!user) return;

    setQuickLoading(true);
    setQuickError(null);

    try {
      const response = await fetch(`${API_URL}/recipes/${user.user_id}/getQuickAndEasy?limit=50`);

      if (!response.ok) {
        throw new Error(`Failed to fetch quick recipes: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.recipes || data.recipes.length === 0) {
        setQuickRecipes([]);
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
            : `Quick and easy recipe ready in ${recipe.readyInMinutes} minutes!`,
        };
      });

      setQuickRecipes(recipesWithInfo);
    } catch (err: any) {
      setQuickError(err.message || 'Failed to load quick recipes');
    } finally {
      setQuickLoading(false);
      setRefreshing(false);
    }
  };

  const loadTrendingRecipes = async () => {
    if (!user) return;

    setTrendingLoading(true);
    setTrendingError(null);

    try {
      const response = await fetch(`${API_URL}/recipes/${user.user_id}/getTrending?limit=50`);

      if (!response.ok) {
        throw new Error(`Failed to fetch trending recipes: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.recipes || data.recipes.length === 0) {
        setTrendingRecipes([]);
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
            : `A trending recipe loved by the community!`,
        };
      });

      setTrendingRecipes(recipesWithInfo);
    } catch (err: any) {
      setTrendingError(err.message || 'Failed to load trending recipes');
    } finally {
      setTrendingLoading(false);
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
      if (Array.isArray(data)) {
        const favoriteIds = new Set(data.map((fav: any) => fav.recipe_id));
        setFavorites(favoriteIds);
      } else {
        setFavorites(new Set());
      }
    } catch (err) {
      console.error('Error loading favorites:', err);
      setFavorites(new Set());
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

      // Call hybrid recommendation algorithm for dynamic, pantry-aware recommendations
      const response = await fetch(`${API_URL}/recipes/${user.user_id}/getHybridRecommendations?limit=100`);


      if (!response.ok) {
        console.error(`❌ API Error: ${response.status} ${response.statusText}`);
        console.error(`❌ Response text: ${await response.text()}`);
        throw new Error(`Failed to fetch recipes: ${response.statusText}`);
      }
      const data = await response.json();


      // Map the recipes to include servings, time, and calories
      // Hybrid algorithm returns recipes already sorted by score
      const recipesWithInfo = data.recipes.map((recipe: any) => {
        console.log('Processing recipe:', recipe.id, 'score:', recipe.score);

        // Extract calories from nutrition if available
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
          pantry_score: recipe.score || 0,
          description: recipe.summary
            ? recipe.summary.replace(/<[^>]*>/g, '').substring(0, 150) + '...'
            : `A delicious recipe personalized for you based on your pantry and preferences.`,
        };
      });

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
      // Pre-load all recipe types in background
      if (historyRecipes.length === 0) {
        loadHistoryRecipes();
      }
      if (quickRecipes.length === 0) {
        loadQuickRecipes();
      }
      if (trendingRecipes.length === 0) {
        loadTrendingRecipes();
      }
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
    } else if (recommendationMode === 'history') {
      loadHistoryRecipes();
    } else if (recommendationMode === 'quick') {
      loadQuickRecipes();
    } else if (recommendationMode === 'trending') {
      loadTrendingRecipes();
    }
  };

  if ((loading && !refreshing && recommendationMode === 'pantry') ||
    (historyLoading && !refreshing && recommendationMode === 'history') ||
    (quickLoading && !refreshing && recommendationMode === 'quick') ||
    (trendingLoading && !refreshing && recommendationMode === 'trending')) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.loadingEmoji}>🍽️</Text>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Cooking up some delicious ideas...</Text>
        <Text style={styles.loadingSubtext}>Finding the perfect recipes for you</Text>
      </View>
    );
  }

return (
  <SafeAreaView style={styles.container} edges={['top']}>
    {/* Header */}
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <Text style={styles.headerTitle}>Recipes</Text>
        <TouchableOpacity
          style={styles.searchButton}
          onPress={() => router.push('/search')}
        >
          <Search size={20} color="#333" />
        </TouchableOpacity>
      </View>
      <Text style={styles.headerSubtitle}>
        Hi {user?.username || 'there'}, we found some recipes just for you!
      </Text>
    </View>

    {/* Error Message */}
    {(error || historyError || quickError || trendingError) && (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          ⚠️ {recommendationMode === 'pantry' ? error : 
               recommendationMode === 'history' ? historyError :
               recommendationMode === 'quick' ? quickError : trendingError}
        </Text>
        <TouchableOpacity style={styles.retryButton} 
          onPress={() => {
            if (recommendationMode === 'pantry') loadRecipes();
            else if (recommendationMode === 'history') loadHistoryRecipes();
            else if (recommendationMode === 'quick') loadQuickRecipes();
            else if (recommendationMode === 'trending') loadTrendingRecipes();
          }}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )}

    {/* Mode Toggle */}
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={false}
      style={styles.toggleScrollView}
      contentContainerStyle={styles.toggleContainer}
    >
      <TouchableOpacity
        style={[
          styles.toggleBubble,
          recommendationMode === 'pantry' && styles.toggleBubbleActive,
        ]}
        onPress={() => setRecommendationMode('pantry')}
      >
        <Text
          style={[
            styles.toggleBubbleText,
            recommendationMode === 'pantry' && styles.toggleBubbleTextActive,
          ]}
        >
          Recommended
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.toggleBubble,
          recommendationMode === 'history' && styles.toggleBubbleActive,
        ]}
        onPress={() => {
          setRecommendationMode('history');
          if (historyRecipes.length === 0 && !historyLoading) {
            loadHistoryRecipes();
          }
        }}
      >
        <Text
          style={[
            styles.toggleBubbleText,
            recommendationMode === 'history' && styles.toggleBubbleTextActive,
          ]}
        >
          Based on History
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.toggleBubble,
          recommendationMode === 'quick' && styles.toggleBubbleActive,
        ]}
        onPress={() => {
          setRecommendationMode('quick');
          if (quickRecipes.length === 0 && !quickLoading) {
            loadQuickRecipes();
          }
        }}
      >
        <Text
          style={[
            styles.toggleBubbleText,
            recommendationMode === 'quick' && styles.toggleBubbleTextActive,
          ]}
        >
          Quick & Easy
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.toggleBubble,
          recommendationMode === 'trending' && styles.toggleBubbleActive,
        ]}
        onPress={() => {
          setRecommendationMode('trending');
          if (trendingRecipes.length === 0 && !trendingLoading) {
            loadTrendingRecipes();
          }
        }}
      >
        <Text
          style={[
            styles.toggleBubbleText,
            recommendationMode === 'trending' && styles.toggleBubbleTextActive,
          ]}
        >
          Trending
        </Text>
      </TouchableOpacity>
    </ScrollView>

    {/* Recipe List */}
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.scrollViewContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4CAF50']} />
      }
    >
      {(() => {
        const currentRecipes = 
          recommendationMode === 'pantry' ? recipes :
          recommendationMode === 'history' ? historyRecipes :
          recommendationMode === 'quick' ? quickRecipes : trendingRecipes;
        
        const currentDisplayCount = 
          recommendationMode === 'pantry' ? displayedRecipes :
          recommendationMode === 'history' ? displayedHistory :
          recommendationMode === 'quick' ? displayedQuick : displayedTrending;
        
        if (currentRecipes.length === 0) {
          return (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No recipes found</Text>
              <Text style={styles.emptySubtext}>
                {recommendationMode === 'history'
                  ? 'Cook a few recipes to get history-based recommendations'
                  : recommendationMode === 'quick'
                  ? 'No quick recipes available at the moment'
                  : recommendationMode === 'trending'
                  ? 'No trending recipes yet - be the first to cook!'
                  : 'Update your pantry or dietary preferences to get personalized recommendations'}
              </Text>
            </View>
          );
        }
        
        const displayedRecipesList = currentRecipes.slice(0, currentDisplayCount);
        
        return displayedRecipesList.map((recipe) => (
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
      })()}

      {/* Load More Button */}
      {(() => {
        const currentRecipes = 
          recommendationMode === 'pantry' ? recipes :
          recommendationMode === 'history' ? historyRecipes :
          recommendationMode === 'quick' ? quickRecipes : trendingRecipes;
        
        const currentDisplayCount = 
          recommendationMode === 'pantry' ? displayedRecipes :
          recommendationMode === 'history' ? displayedHistory :
          recommendationMode === 'quick' ? displayedQuick : displayedTrending;
        
        const hasMore = currentRecipes.length > currentDisplayCount;
        
        if (hasMore && currentRecipes.length > 0) {
          return (
            <TouchableOpacity
              style={styles.loadMoreButton}
              onPress={() => {
                if (recommendationMode === 'pantry') {
                  setDisplayedRecipes(prev => prev + RECIPES_PER_PAGE);
                } else if (recommendationMode === 'history') {
                  setDisplayedHistory(prev => prev + RECIPES_PER_PAGE);
                } else if (recommendationMode === 'quick') {
                  setDisplayedQuick(prev => prev + RECIPES_PER_PAGE);
                } else {
                  setDisplayedTrending(prev => prev + RECIPES_PER_PAGE);
                }
              }}
            >
              <Text style={styles.loadMoreText}>
                Load More ({currentRecipes.length - currentDisplayCount} remaining)
              </Text>
            </TouchableOpacity>
          );
        }
        return null;
      })()}

      {/* Bottom Padding */}
      <View style={styles.bottomPadding} />
    </ScrollView>

      <BottomNav />
    </SafeAreaView >
  );
}

const styles = StyleSheet.create({
  toggleScrollView: {
    marginTop: 10,
    marginBottom: 12,
    maxHeight: 50,
  },
  toggleContainer: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    gap: 10,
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
  toggleBubble: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    alignSelf: 'flex-start',
  },
  toggleBubbleActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  toggleBubbleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
    lineHeight: 16,
  },
  toggleBubbleTextActive: {
    color: '#FFFFFF',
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
  loadingEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  loadingSubtext: {
    marginTop: 8,
    fontSize: 14,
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
  scrollViewContent: {
    paddingTop: 0,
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
  loadMoreButton: {
    backgroundColor: '#059669',
    marginHorizontal: 15,
    marginTop: 15,
    marginBottom: 10,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  loadMoreText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  recipeCardWrapper: {
    position: 'relative',
    marginHorizontal: 15,
    marginTop: 5,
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