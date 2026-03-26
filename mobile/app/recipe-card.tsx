import React, { useEffect, useState } from 'react';
import CookRecipeButton from './cookRecipeButton';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { API_URL } from '../src/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Heart, Check, Plus, ShoppingCart, Clock } from 'lucide-react-native';

interface RecipeDetail {
  id: number;
  title: string;
  image?: string;
  servings: number;
  readyInMinutes: number;
  summary?: string;
  instructions?: string;
  analyzedInstructions?: any[];
  extendedIngredients?: any[];
  nutrition?: {
    nutrients: Array<{
      name: string;
      amount: number;
      unit: string;
    }>;
  };
}

export default function RecipeCardScreen() {
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const params = useLocalSearchParams();
  const recipeId = params.recipeId as string;
  const [isCooking, setIsCooking] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [pantryIds, setPantryIds] = useState<Set<number>>(new Set());
  const [groceryIds, setGroceryIds] = useState<Set<number>>(new Set());
  const [isAddingAll, setIsAddingAll] = useState(false);
  const [cookingHistory, setCookingHistory] = useState<string[]>([]);
  useEffect(() => {
    loadRecipeDetail();
  }, [recipeId]);

  useEffect(() => {
    checkIfFavorited();
    checkPantryIngredients();
  }, [recipeId]);

  const checkIfFavorited = async () => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token || !recipeId) return;

    try {
      const response = await fetch(`${API_URL}/favorites/check/${recipeId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setIsFavorite(data.is_favorited);
    } catch (err) {
      console.error('Error checking favorite status:', err);
    }
  };

  const checkPantryIngredients = async () => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token || !recipeId) return;

    try {
      const response = await fetch(`${API_URL}/pantry/check-ingredients/${recipeId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      console.log('Pantry check response:', data);
      setPantryIds(new Set(data.pantry_ids));
      setGroceryIds(new Set(data.grocery_ids || []));
    } catch (err) {
      console.error('Error checking pantry ingredients:', err);
    }
  };

  const addToGroceryList = async (ingredient: any) => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      Alert.alert('Error', 'Please log in to add items to your grocery list.');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/grocery-list`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          item_id: ingredient.id,
          item_name: ingredient.name || ingredient.original
        })
      });

      if (response.ok) {
        Alert.alert('Added!', `${ingredient.name || ingredient.original} added to grocery list.`);
        // Update grocery IDs to show cart icon
        if (ingredient.id) {
          setGroceryIds(prev => new Set([...prev, ingredient.id]));
        }
      } else {
        const errorData = await response.json();
        Alert.alert('Error', errorData.detail || 'Could not add item.');
      }
    } catch (err) {
      console.error('Error adding to grocery list:', err);
      Alert.alert('Error', 'Could not add item to grocery list.');
    }
  };

  const addAllToGroceryList = async () => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      Alert.alert('Error', 'Please log in to add items to your grocery list.');
      return;
    }

    if (!recipe?.extendedIngredients || recipe.extendedIngredients.length === 0) {
      Alert.alert('Error', 'No ingredients to add.');
      return;
    }

    // Filter out ingredients already in pantry or grocery list
    const ingredientsToAdd = recipe.extendedIngredients.filter(
      (ingredient: any) => 
        ingredient.id && 
        !pantryIds.has(ingredient.id) && 
        !groceryIds.has(ingredient.id)
    );

    if (ingredientsToAdd.length === 0) {
      Alert.alert('All Ingredients Already Added', 'All ingredients are already in your pantry or grocery list.');
      return;
    }

    setIsAddingAll(true);

    try {
      let successCount = 0;
      const newGroceryIds = new Set(groceryIds);

      for (const ingredient of ingredientsToAdd) {
        const response = await fetch(`${API_URL}/grocery-list`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            item_id: ingredient.id,
            item_name: ingredient.name || ingredient.original
          })
        });

        if (response.ok) {
          successCount++;
          newGroceryIds.add(ingredient.id);
        }
      }

      setGroceryIds(newGroceryIds);
      Alert.alert('Success!', `Added ${successCount} ingredient${successCount !== 1 ? 's' : ''} to grocery list.`);
    } catch (err) {
      console.error('Error adding all to grocery list:', err);
      Alert.alert('Error', 'Could not add all items to grocery list.');
    } finally {
      setIsAddingAll(false);
    }
  };

  const loadRecipeDetail = async () => {
    if (!recipeId) {
      setError('Recipe ID is required');
      setLoading(false);
      return;
    }

    try {
      setError(null);
      console.log(`Loading recipe detail for recipe ${recipeId}...`);

      // Call backend to get full recipe information
      const url = `${API_URL}/recipes/${recipeId}/information?includeNutrition=true`;
      console.log(" FETCHING URL:", url);
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Failed to fetch recipe: ${response.statusText}, server returned ${response.status}`);
      }

      const data = await response.json();
      console.log('Recipe detail loaded:', data);
      setRecipe(data);
    } catch (err: any) {
      console.error('Error loading recipe detail:', err);
      setError(err.message || 'Failed to load recipe details');
    } finally {
      setLoading(false);
    }
  };

  const getNutrientValue = (name: string) => {
    if (!recipe?.nutrition?.nutrients) return '-';
    const nutrient = recipe.nutrition.nutrients.find(n => n.name === name);
    return nutrient ? `${Math.round(nutrient.amount)}${nutrient.unit}` : '-';
  };

  const handleCookAction = async () => {
    if (!recipeId) return;

    setIsCooking(true); // Start the button spinner

    try {
      // 1. Get the token from storage
      const token = await AsyncStorage.getItem('userToken');

      if (!token) {
        Alert.alert("Error", "You must be logged in to update your pantry.");
        setIsCooking(false);
        return;
      }

      console.log("Cooking recipe...");

      // 2. Call the API with the Token in the Header
      // Note: We do NOT need to send a body. The backend reads the User ID from the token.
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
      const response = await fetch(`${API_URL}/pantry/cook/${recipeId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({}),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || 'Failed to update pantry');
      }

      // 3. Handle Success/Warning messages
      if (result.status === 'warning') {
        Alert.alert("Notice", result.message);
      } else {
        const count = result.removed_items ? result.removed_items.length : 0;
        Alert.alert(
          "Bon Appétit! 👨‍🍳",
          `We removed ${count} ingredients from your pantry.`
        );
      }

      // 4. Refresh pantry ingredient status to update UI
      await checkPantryIngredients();

    } catch (error: any) {
      console.error('Cook error:', error);
      if (error.name === 'AbortError') {
        Alert.alert("Timeout", "The request took too long. Please try again.");
      } else {
        Alert.alert("Error", error.message || "Could not update pantry.");
      }
    } finally {
      setIsCooking(false); // Stop the button spinner
    }
  };

  const handleViewHistory = async () => {
    const token = await AsyncStorage.getItem('userToken');
    const userStr = await AsyncStorage.getItem('user');
    if (!token || !recipeId || !userStr) return;

    const user = JSON.parse(userStr);
    const userId = user.user_id;

    try {
      // Fetch cooking history for this recipe
      const response = await fetch(`${API_URL}/history/${userId}/recipe/${recipeId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch cooking history');
      }

      const data = await response.json();
      
      // Check if the recipe has been cooked
      if (data.history && data.history.length > 0) {
        // Format the dates nicely
        const formattedDates = data.history.map((entry: any) => {
          const date = new Date(entry.cooked_at || entry.date);
          return date.toLocaleDateString('en-US', { 
            month: 'long', 
            day: 'numeric', 
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
          });
        });
        
        setCookingHistory(formattedDates);
        
        // Display the cooking history
        const historyMessage = `You've cooked this recipe ${formattedDates.length} time${formattedDates.length > 1 ? 's' : ''}:\n\n${formattedDates.join('\n')}`;
        Alert.alert('Recipe History', historyMessage);
      } else {
        // Recipe hasn't been cooked yet
        Alert.alert(
          'Recipe History', 
          "Once you've cooked this recipe, you'll be able to see all the times you've made it and track your cooking journey!"
        );
      }
    } catch (err) {
      console.error('Error fetching cooking history:', err);
      // Show the informative message if there's an error
      Alert.alert(
        'Recipe History', 
        "Once you've cooked this recipe, you'll be able to see all the times you've made it and track your cooking journey!"
      );
    }
  };

  const handleFavorite = async () => {
    console.log('handleFavorite called, recipeId:', recipeId);
    const token = await AsyncStorage.getItem('userToken');
    console.log('Token:', token ? 'exists' : 'null');
    if (!token) {
      Alert.alert("Error", "You must be logged in to favorite recipes.");
      return;
    }

    try {
      if (isFavorite) {
        // Remove from favorites
        await fetch(`${API_URL}/favorites/${recipeId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      } else {
        // Add to favorites
        await fetch(`${API_URL}/favorites`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ recipe_id: parseInt(recipeId) })
        });
      }
      
    } catch (err) {
      console.error('Error toggling favorite:', err);
      Alert.alert("Error", "Could not update favorite.");
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading recipe...</Text>
      </View>
    );
  }

  if (error || !recipe) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>⚠️</Text>
        <Text style={styles.errorMessage}>{error || 'Recipe not found'}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadRecipeDetail}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={handleViewHistory} style={styles.iconButton}>
            <Clock color="#059669" size={24} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleFavorite} style={styles.iconButton}>
            <Heart
              color="#059669"
              size={24}
              fill={isFavorite ? "#059669" : "transparent"}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Recipe Image */}
        {recipe.image && (
          <Image source={{ uri: recipe.image }} style={styles.recipeImage} />
        )}

        {/* Recipe Title */}
        <View style={styles.contentSection}>
          <Text style={styles.recipeTitle}>{recipe.title}</Text>

          {/* Quick Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Servings</Text>
              <Text style={styles.statValue}>{recipe.servings}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Time</Text>
              <Text style={styles.statValue}>{recipe.readyInMinutes} min</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Calories</Text>
              <Text style={styles.statValue}>{getNutrientValue('Calories')}</Text>
            </View>
          </View>

          {/* Nutrition Info */}
          {recipe.nutrition && (
            <View style={styles.nutritionSection}>
              <Text style={styles.sectionTitle}>Nutrition Facts</Text>
              <View style={styles.nutritionGrid}>
                <View style={styles.nutritionItem}>
                  <Text style={styles.nutritionLabel}>Protein</Text>
                  <Text style={styles.nutritionValue}>{getNutrientValue('Protein')}</Text>
                </View>
                <View style={styles.nutritionItem}>
                  <Text style={styles.nutritionLabel}>Fat</Text>
                  <Text style={styles.nutritionValue}>{getNutrientValue('Fat')}</Text>
                </View>
                <View style={styles.nutritionItem}>
                  <Text style={styles.nutritionLabel}>Carbs</Text>
                  <Text style={styles.nutritionValue}>{getNutrientValue('Carbohydrates')}</Text>
                </View>
                <View style={styles.nutritionItem}>
                  <Text style={styles.nutritionLabel}>Fiber</Text>
                  <Text style={styles.nutritionValue}>{getNutrientValue('Fiber')}</Text>
                </View>
              </View>
            </View>
          )}

          {/* Ingredients */}
          {recipe.extendedIngredients && recipe.extendedIngredients.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Ingredients</Text>
                <TouchableOpacity 
                  style={[styles.addAllButton, isAddingAll && styles.addAllButtonDisabled]}
                  onPress={addAllToGroceryList}
                  disabled={isAddingAll}
                >
                  {isAddingAll ? (
                    <ActivityIndicator size="small" color="#4CAF50" />
                  ) : (
                    <ShoppingCart color="#4CAF50" size={16} />
                  )}
                  <Text style={styles.addAllButtonText}>
                    {isAddingAll ? 'Adding...' : 'Add All'}
                  </Text>
                </TouchableOpacity>
              </View>
              {recipe.extendedIngredients.map((ingredient: any, index: number) => {
                const inPantry = ingredient.id && pantryIds.has(ingredient.id);
                const inGrocery = ingredient.id && groceryIds.has(ingredient.id);
                return (
                  <View key={index} style={styles.ingredientItem}>
                    {inPantry ? (
                      <View style={styles.checkIcon}>
                        <Check color="#4CAF50" size={18} />
                      </View>
                    ) : inGrocery ? (
                      <View style={styles.cartIcon}>
                        <ShoppingCart color="#2196F3" size={18} />
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.addIcon}
                        onPress={() => addToGroceryList(ingredient)}
                      >
                        <Plus color="#FF9800" size={18} />
                      </TouchableOpacity>
                    )}
                    <Text style={[
                      styles.ingredientText,
                      inPantry && styles.ingredientInPantry,
                      inGrocery && !inPantry && styles.ingredientInGrocery
                    ]}>
                      {ingredient.original}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Instructions */}
          {recipe.analyzedInstructions && recipe.analyzedInstructions.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Instructions</Text>
              <View style={styles.sectionSpacer} />
              {recipe.analyzedInstructions[0].steps.map((step: any, index: number) => (
                <View key={index} style={styles.instructionStep}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{step.number}</Text>
                  </View>
                  <Text style={styles.stepText}>{step.step}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Summary */}
          {recipe.summary && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About This Recipe</Text>
              <View style={styles.sectionSpacer} />
              <Text style={styles.summaryText}>
                {recipe.summary.replace(/<[^>]*>/g, '')}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>
      {recipe && (
        <CookRecipeButton
          recipeTitle={recipe.title}
          onConfirm={handleCookAction}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  header: {
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heartButton: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  recipeImage: {
    width: '100%',
    height: 250,
    backgroundColor: '#e0e0e0',
  },
  contentSection: {
    padding: 20,
  },
  recipeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statBox: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#999',
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  nutritionSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  nutritionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  nutritionItem: {
    width: '48%',
    padding: 10,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginTop: 10,
  },
  nutritionLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  nutritionValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  sectionSpacer: {
    height: 12,
  },
  addAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  addAllButtonDisabled: {
    opacity: 0.6,
  },
  addAllButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4CAF50',
  },
  ingredientItem: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center',
  },
  ingredientBullet: {
    fontSize: 16,
    color: '#4CAF50',
    marginRight: 10,
    fontWeight: 'bold',
  },
  ingredientText: {
    fontSize: 15,
    color: '#333',
    flex: 1,
  },
  ingredientInPantry: {
    color: '#4CAF50',
  },
  checkIcon: {
    width: 24,
    height: 24,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addIcon: {
    width: 24,
    height: 24,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    borderRadius: 12,
  },
  cartIcon: {
    width: 24,
    height: 24,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ingredientInGrocery: {
    color: '#2196F3',
  },
  instructionStep: {
    flexDirection: 'row',
    marginBottom: 15,
  },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  summaryText: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 48,
    marginBottom: 10,
  },
  errorMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomPadding: {
    height: 30,
  },

});