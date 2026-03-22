/*
create smth similar to the recipe card to display the info of
previously cooked recipes in a list 
shows a scrollable list of cooked recipe logs (title + cooked date + basic info).
assumes backend endpoint returns:
{ user_id, total, limit, offset, cards: [ { event_id, cooked_at, recipe: { id, title, image, ready_in_minutes, servings } } ] }
*/


import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../src/services/api';
import { useAuth } from '../src/contexts/AuthContext';
import BottomNav from '../src/components/BottomNav';

type HistoryCard = {
  event_id: number;
  cooked_at: string; // ISO string
  recipe: {
    id: number;
    title?: string;
    image?: string;
    ready_in_minutes?: number;
    servings?: number;
  };
};

export default function RecipeHistoryScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [cards, setCards] = useState<HistoryCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatCookedDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const loadHistory = async () => {
    if (!user) {
      setError('Please log in to see your recipe history');
      setLoading(false);
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const token = await AsyncStorage.getItem('userToken');

      // If you later protect /history with auth, keep this.
      const res = await fetch(`${API_URL}/history/${user.user_id}?limit=50&offset=0`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Failed to fetch history: ${res.status} ${txt}`);
      }

      const data = await res.json();
      setCards(data.cards || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [user?.user_id]);

  useFocusEffect(
    useCallback(() => {
      // reload when coming back (so newly cooked recipes show up)
      loadHistory();
    }, [user?.user_id])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadHistory();
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading your recipe history...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Recipe History</Text>
        </View>
        <Text style={styles.headerSubtitle}>
          {user?.username ? `Here’s what you’ve cooked, ${user.username}.` : 'Here’s what you’ve cooked.'}
        </Text>
      </View>

      {/* error */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadHistory}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4CAF50']} />
        }
      >
        {cards.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No history yet</Text>
            <Text style={styles.emptySubtext}>Cook a recipe to start your history.</Text>
          </View>
        ) : (
          cards.map((card) => (
            <TouchableOpacity
              key={card.event_id}
              style={styles.card}
              onPress={() => router.push(`/recipe-card?recipeId=${card.recipe.id}`)}
            >
              {/* Optional thumbnail */}
              {card.recipe.image ? (
                <Image source={{ uri: card.recipe.image }} style={styles.thumb} resizeMode="cover" />
              ) : (
                <View style={styles.thumbPlaceholder}>
                  <Text style={styles.thumbPlaceholderText}>🍽️</Text>
                </View>
              )}

              <View style={styles.cardInfo}>
                <Text style={styles.recipeTitle} numberOfLines={2}>
                  {card.recipe.title || `Recipe ${card.recipe.id}`}
                </Text>

                <Text style={styles.cookedAtText}>
                  Cooked: {formatCookedDate(card.cooked_at)}
                </Text>

                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Text style={styles.metaLabel}>Servings</Text>
                    <Text style={styles.metaValue}>{card.recipe.servings ?? '-'}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Text style={styles.metaLabel}>Time</Text>
                    <Text style={styles.metaValue}>
                      {card.recipe.ready_in_minutes ?? '-'}{card.recipe.ready_in_minutes ? ' min' : ''}
                    </Text>
                  </View>
                </View>
              </View>

              <Text style={styles.arrowIcon}>›</Text>
            </TouchableOpacity>
          ))
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>

      <BottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  loadingText: { marginTop: 15, fontSize: 16, color: '#666' },

  header: {
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#4CAF50',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  headerSubtitle: { fontSize: 14, color: '#fff', opacity: 0.9, marginTop: 4 },

  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 15,
    margin: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#f44336',
  },
  errorText: { fontSize: 14, color: '#c62828', marginBottom: 10 },
  retryButton: {
    backgroundColor: '#f44336',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  retryButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  scrollView: { flex: 1 },

  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#666', marginBottom: 8 },
  emptySubtext: { fontSize: 14, color: '#999' },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginHorizontal: 15,
    marginTop: 15,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },

  thumb: { width: 92, height: 92, backgroundColor: '#e0e0e0' },
  thumbPlaceholder: {
    width: 92,
    height: 92,
    backgroundColor: '#eaf7ec',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbPlaceholderText: { fontSize: 22 },

  cardInfo: { flex: 1, padding: 14 },
  recipeTitle: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 6 },
  cookedAtText: { fontSize: 12, color: '#666' },

  metaRow: { flexDirection: 'row', marginTop: 10 },
  metaItem: { marginRight: 18 },
  metaLabel: { fontSize: 10, color: '#999', textTransform: 'uppercase', marginBottom: 2 },
  metaValue: { fontSize: 13, fontWeight: '600', color: '#4CAF50' },

  arrowIcon: { fontSize: 32, color: '#ccc', paddingRight: 15 },
  bottomPadding: { height: 20 },
});
