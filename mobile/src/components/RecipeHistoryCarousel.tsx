import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Clock, Users, ChefHat } from 'lucide-react-native';
import { useRouter } from 'expo-router';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.7;

type HistoryCard = {
  event_id: number;
  cooked_at: string;
  recipe: {
    id: number;
    title?: string;
    image?: string;
    ready_in_minutes?: number;
    servings?: number;
  };
};

interface RecipeHistoryCarouselProps {
  cards: HistoryCard[];
}

export default function RecipeHistoryCarousel({ cards }: RecipeHistoryCarouselProps) {
  const router = useRouter();

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    
    // Reset time to midnight for accurate day comparison
    const cookedDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const diffMs = todayDate.getTime() - cookedDate.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  if (!cards || cards.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <ChefHat color="#9CA3AF" size={48} />
        <Text style={styles.emptyText}>No recipes cooked yet</Text>
        <Text style={styles.emptySubtext}>Start cooking to build your history!</Text>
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
      {cards.map((card) => (
        <TouchableOpacity
          key={card.event_id}
          style={styles.card}
          onPress={() => router.push(`/recipe-card?recipeId=${card.recipe.id}`)}
          activeOpacity={0.9}
        >
          {card.recipe.image ? (
            <Image
              source={{ uri: card.recipe.image }}
              style={styles.recipeImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.placeholderImage}>
              <ChefHat color="#9CA3AF" size={40} />
            </View>
          )}

          <View style={styles.cardContent}>
            <Text style={styles.recipeTitle} numberOfLines={2}>
              {card.recipe.title || 'Untitled Recipe'}
            </Text>

            <View style={styles.metaContainer}>
              {card.recipe.ready_in_minutes && (
                <View style={styles.metaItem}>
                  <Clock color="#6B7280" size={14} />
                  <Text style={styles.metaText}>{card.recipe.ready_in_minutes} min</Text>
                </View>
              )}
              {card.recipe.servings && (
                <View style={styles.metaItem}>
                  <Users color="#6B7280" size={14} />
                  <Text style={styles.metaText}>{card.recipe.servings} servings</Text>
                </View>
              )}
            </View>

            <View style={styles.dateContainer}>
              <Text style={styles.dateText}>Cooked {formatDate(card.cooked_at)}</Text>
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 20,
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
  recipeImage: {
    width: '100%',
    height: 140,
    backgroundColor: '#F3F4F6',
  },
  placeholderImage: {
    width: '100%',
    height: 140,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    padding: 12,
  },
  recipeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    lineHeight: 20,
  },
  metaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  dateContainer: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  dateText: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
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
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
});
