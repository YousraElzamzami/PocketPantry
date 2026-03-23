import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { ChevronLeft, Heart } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../src/services/api';

interface FavoriteRecipe {
  id: number;
  title: string;
  image?: string;
  readyInMinutes?: number;
  servings?: number;
}

export default function FavoritesScreen() {
  const router = useRouter();
  const [favorites, setFavorites] = useState<FavoriteRecipe[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFavorites = async () => {
    const token = await AsyncStorage.getItem('userToken');
    console.log('Token exists:', !!token, 'Token preview:', token?.substring(0, 20));
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      // Get list of favorited recipe IDs
      const response = await fetch(`${API_URL}/favorites`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        console.error('Favorites API error:', response.status, response.statusText);
        const errorText = await response.text();
        console.error('Error details:', errorText);
        setFavorites([]);
        setLoading(false);
        return;
      }

      const favData = await response.json();
      console.log('Favorites response:', favData);  // Debug log

      if (!Array.isArray(favData) || favData.length === 0) {
        setFavorites([]);
        setLoading(false);
        return;
      }

      // Fetch recipe details for each favorite
      const recipePromises = favData.map(async (fav: any) => {
        const recipeRes = await fetch(
          `${API_URL}/recipes/${fav.recipe_id}/information?includeNutrition=false`
        );
        return recipeRes.json();
      });

      const recipes = await Promise.all(recipePromises);
      setFavorites(recipes);
    } catch (err) {
      console.error('Error loading favorites:', err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadFavorites();
    }, [])
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ChevronLeft color="#111827" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Recipe Favorites</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#059669" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft color="#111827" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Recipe Favorites</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content}>
        {favorites.length === 0 ? (
          <View style={styles.emptyState}>
            <Heart color="#D1D5DB" size={64} />
            <Text style={styles.emptyTitle}>No Favorites Yet</Text>
            <Text style={styles.emptySubtitle}>
              Start favoriting recipes to see them here!
            </Text>
          </View>
        ) : (
          favorites.map((recipe) => (
            <TouchableOpacity
              key={recipe.id}
              style={styles.recipeCard}
              onPress={() => router.push(`/recipe-card?recipeId=${recipe.id}`)}
            >
              {recipe.image && (
                <Image source={{ uri: recipe.image }} style={styles.recipeImage} />
              )}
              <View style={styles.recipeInfo}>
                <Text style={styles.recipeTitle} numberOfLines={2}>
                  {recipe.title}
                </Text>
                {recipe.readyInMinutes && (
                  <Text style={styles.recipeTime}>
                    🕐 {recipe.readyInMinutes} min
                    🍽️ {recipe.servings && (
                      <Text style={styles.recipeServings}>
                        {recipe.servings} servings
                      </Text>
                    )}
                  </Text>
                )}
              </View>
              <Heart color="#059669" size={20} fill="#059669" />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
    minWidth: 40,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  recipeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  recipeImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  recipeInfo: {
    flex: 1,
    marginLeft: 12,
  },
  recipeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  recipeTime: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 4,
  },
  recipeServings: {
    fontSize: 13,
    color: '#6B7280',
  },
});