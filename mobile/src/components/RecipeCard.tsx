import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Clock, Heart } from 'lucide-react-native';

interface Recipe {
  id: number;
  name: string;
  matchRate: number;
  time: string;
  isFavorite?: boolean;
}

interface RecipeCardProps {
  recipe: Recipe;
  onFavorite?: (recipeId: number, isFavorite: boolean) => void;
}

export default function RecipeCard({ recipe, onFavorite }: RecipeCardProps) {
  const [isFavorite, setIsFavorite] = useState(recipe.isFavorite || false);

  const handleFavoritePress = () => {
    const newFavoriteState = !isFavorite;
    setIsFavorite(newFavoriteState);
    onFavorite?.(recipe.id, newFavoriteState);
  };

  return (
    <View style={styles.recipeCard}>
      <View style={styles.recipeHeader}>
        <Text style={styles.recipeName}>{recipe.name}</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            onPress={handleFavoritePress}
            style={styles.heartButton}
          >
            <Heart 
              color="#FFFFFF" 
              size={24} 
              fill={isFavorite ? "#FFFFFF" : "transparent"}
            />
          </TouchableOpacity>
          <View style={styles.matchBadge}>
            <Text style={styles.matchText}>{recipe.matchRate}% Match</Text>
          </View>
        </View>
      </View>
      <View style={styles.recipeFooter}>
        <View style={styles.recipeTime}>
          <Clock color="#FFFFFF" size={16} />
          <Text style={styles.recipeTimeText}>{recipe.time}</Text>
        </View>
        <TouchableOpacity style={styles.viewRecipeButton}>
          <Text style={styles.viewRecipeText}>View Recipe</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  recipeCard: {
    backgroundColor: '#059669',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  recipeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  recipeName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    flex: 1,
    marginRight: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heartButton: {
    padding: 4,
  },
  matchBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  matchText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  recipeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recipeTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recipeTimeText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  viewRecipeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  viewRecipeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
});