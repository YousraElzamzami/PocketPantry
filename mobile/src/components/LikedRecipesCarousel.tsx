import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Clock, Users, Heart } from 'lucide-react-native';
import { useRouter } from 'expo-router';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.7;

type LikedRecipe = {
  recipe_id: number;
  title?: string;
  image?: string;
  ready_in_minutes?: number;
  servings?: number;
  date_added: string;
};

interface LikedRecipesCarouselProps {
  recipes: LikedRecipe[];
}

export default function LikedRecipesCarousel({ recipes }: LikedRecipesCarouselProps) {
  const router = useRouter();

  const handleRecipePress = (recipeId: number) => {
    router.push(`/recipe-card?recipeId=${recipeId}` as any);
  };

  if (!recipes || recipes.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Heart color="#D1D5DB" size={48} />
        <Text style={styles.emptyText}>No favorite recipes yet</Text>
        <Text style={styles.emptySubtext}>Start exploring recipes and save your favorites!</Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      snapToInterval={CARD_WIDTH + 12}
      decelerationRate="fast"
    >
      {recipes.map((recipe) => (
        <TouchableOpacity
          key={recipe.recipe_id}
          style={styles.card}
          onPress={() => handleRecipePress(recipe.recipe_id)}
          activeOpacity={0.9}
        >
          <View style={styles.imageContainer}>
            {recipe.image ? (
              <Image source={{ uri: recipe.image }} style={styles.image} />
            ) : (
              <View style={styles.placeholderImage}>
                <Heart color="#D1D5DB" size={40} />
              </View>
            )}
            <View style={styles.heartBadge}>
              <Heart color="#EF4444" size={16} fill="#EF4444" />
            </View>
          </View>

          <View style={styles.cardContent}>
            <Text style={styles.title} numberOfLines={2}>
              {recipe.title || 'Untitled Recipe'}
            </Text>

            <View style={styles.metaContainer}>
              {recipe.ready_in_minutes && (
                <View style={styles.metaItem}>
                  <Clock color="#6B7280" size={14} />
                  <Text style={styles.metaText}>{recipe.ready_in_minutes} min</Text>
                </View>
              )}
              {recipe.servings && (
                <View style={styles.metaItem}>
                  <Users color="#6B7280" size={14} />
                  <Text style={styles.metaText}>{recipe.servings} servings</Text>
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 160,
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  cardContent: {
    padding: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
    lineHeight: 22,
  },
  metaContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#6B7280',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 12,
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});
