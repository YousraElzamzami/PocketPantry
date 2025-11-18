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
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { fetchRecipes } from '../src/services/api';

interface Recipe {
  id: number;
  title: string;
  image?: string;
  imageType?: string;
  nutrition?: {
    nutrients: Array<{
      name: string;
      amount: number;
      unit: string;
    }>;
  };
}

export default function RecipesScreen() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const params = useLocalSearchParams();
  const userId = params.userId as string;

  const loadRecipes = async () => {
    try {
      setError(null);
      console.log('Loading test recipes...');
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Fake test recipe data
      const testRecipes: Recipe[] = [
        {
          id: 1,
          title: 'Grilled Chicken Salad',
          image: 'https://img.spoonacular.com/recipes/654959-312x231.jpg',
          nutrition: {
            nutrients: [
              { name: 'Fat', amount: 12.5, unit: 'g' },
              { name: 'Carbohydrates', amount: 15.3, unit: 'g' },
              { name: 'Protein', amount: 35.2, unit: 'g' },
              { name: 'Calories', amount: 320, unit: '' },
            ],
          },
        },
        {
          id: 2,
          title: 'Vegetarian Buddha Bowl',
          image: 'https://img.spoonacular.com/recipes/716429-312x231.jpg',
          nutrition: {
            nutrients: [
              { name: 'Fat', amount: 18.2, unit: 'g' },
              { name: 'Carbohydrates', amount: 45.8, unit: 'g' },
              { name: 'Protein', amount: 12.5, unit: 'g' },
              { name: 'Calories', amount: 380, unit: '' },
            ],
          },
        },
        {
          id: 3,
          title: 'Salmon with Roasted Vegetables',
          image: 'https://img.spoonacular.com/recipes/648279-312x231.jpg',
          nutrition: {
            nutrients: [
              { name: 'Fat', amount: 22.1, unit: 'g' },
              { name: 'Carbohydrates', amount: 12.4, unit: 'g' },
              { name: 'Protein', amount: 38.6, unit: 'g' },
              { name: 'Calories', amount: 420, unit: '' },
            ],
          },
        },
        {
          id: 4,
          title: 'Quinoa Power Bowl',
          image: 'https://img.spoonacular.com/recipes/655806-312x231.jpg',
          nutrition: {
            nutrients: [
              { name: 'Fat', amount: 14.5, unit: 'g' },
              { name: 'Carbohydrates', amount: 52.3, unit: 'g' },
              { name: 'Protein', amount: 18.7, unit: 'g' },
              { name: 'Calories', amount: 410, unit: '' },
            ],
          },
        },
        {
          id: 5,
          title: 'Mediterranean Pasta',
          image: 'https://img.spoonacular.com/recipes/654897-312x231.jpg',
          nutrition: {
            nutrients: [
              { name: 'Fat', amount: 16.8, unit: 'g' },
              { name: 'Carbohydrates', amount: 58.2, unit: 'g' },
              { name: 'Protein', amount: 14.3, unit: 'g' },
              { name: 'Calories', amount: 450, unit: '' },
            ],
          },
        },
      ];
      
      console.log('Test recipes loaded:', testRecipes.length);
      setRecipes(testRecipes);
    } catch (err: any) {
      console.error('Error loading recipes:', err);
      setError(err.message || 'Failed to load recipes');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadRecipes();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadRecipes();
  };

  const getNutrientValue = (recipe: Recipe, nutrientName: string): string => {
    if (!recipe.nutrition?.nutrients) return 'N/A';
    const nutrient = recipe.nutrition.nutrients.find(
      (n) => n.name.toLowerCase() === nutrientName.toLowerCase()
    );
    return nutrient ? `${nutrient.amount.toFixed(1)}${nutrient.unit}` : 'N/A';
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading your personalized recipes...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Recipe Recommendations</Text>
        <Text style={styles.headerSubtitle}>
          {userId ? `Hello ${userId}, ` : ''}we found some recipes just for you!
        </Text>
      </View>

      {/* Error Message */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadRecipes()}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Recipe List */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4CAF50']} />
        }
      >
        {recipes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No recipes found</Text>
            <Text style={styles.emptySubtext}>Try adjusting your search criteria</Text>
          </View>
        ) : (
          recipes.map((recipe) => (
            <TouchableOpacity
              key={recipe.id}
              style={styles.recipeCard}
              onPress={() => {
                // Navigate to recipe detail (to be implemented)
                console.log('Recipe selected:', recipe.id);
              }}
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

                {/* Nutritional Info */}
                {recipe.nutrition && (
                  <View style={styles.nutritionContainer}>
                    <View style={styles.nutritionItem}>
                      <Text style={styles.nutritionLabel}>Fat</Text>
                      <Text style={styles.nutritionValue}>
                        {getNutrientValue(recipe, 'fat')}
                      </Text>
                    </View>
                    <View style={styles.nutritionItem}>
                      <Text style={styles.nutritionLabel}>Carbs</Text>
                      <Text style={styles.nutritionValue}>
                        {getNutrientValue(recipe, 'carbohydrates')}
                      </Text>
                    </View>
                    <View style={styles.nutritionItem}>
                      <Text style={styles.nutritionLabel}>Protein</Text>
                      <Text style={styles.nutritionValue}>
                        {getNutrientValue(recipe, 'protein')}
                      </Text>
                    </View>
                    <View style={styles.nutritionItem}>
                      <Text style={styles.nutritionLabel}>Calories</Text>
                      <Text style={styles.nutritionValue}>
                        {getNutrientValue(recipe, 'calories')}
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              {/* Arrow Icon */}
              <Text style={styles.arrowIcon}>›</Text>
            </TouchableOpacity>
          ))
        )}

        {/* Bottom Padding */}
        <View style={styles.bottomPadding} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
    paddingTop: 60,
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
    marginHorizontal: 15,
    marginTop: 15,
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
    marginBottom: 10,
  },
  nutritionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  nutritionItem: {
    alignItems: 'center',
  },
  nutritionLabel: {
    fontSize: 10,
    color: '#999',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  nutritionValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4CAF50',
  },
  arrowIcon: {
    fontSize: 32,
    color: '#ccc',
    paddingRight: 15,
  },
  bottomPadding: {
    height: 20,
  },
});