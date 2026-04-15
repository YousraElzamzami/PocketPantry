import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, ChefHat } from 'lucide-react-native';
import { useAuth } from '../src/contexts/AuthContext';
import { useRouter } from 'expo-router';

import StatsCard from '../src/components/StatsCard';
import ExpiringItemsList from '../src/components/ExpiringItemsList';
import RecipeHistoryCarousel from '../src/components/RecipeHistoryCarousel';
import LikedRecipesCarousel from '../src/components/LikedRecipesCarousel';
import ExpirationAlertBanner from '../src/components/ExpirationAlertBanner';
import ImpactCard from '../src/components/ImpactCard';
import BottomNav from '../src/components/BottomNav';
import AddItemModal from '../src/components/AddItemModal';


import { useFocusEffect } from "@react-navigation/native";
import { API_URL } from '../src/services/api';

import { useLocalSearchParams } from 'expo-router';

interface Item {
  id: number;
  name: string;
  daysLeft: number;
  category: string;
}

interface Recipe {
  id: number;
  matchRate: number;
  time: string;
  name: string;
}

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

type LikedRecipe = {
  recipe_id: number;
  title?: string;
  image?: string;
  ready_in_minutes?: number;
  servings?: number;
  date_added: string;
};

let pantryCache: Item[] = [];

export default function HomeScreen() {
  const router = useRouter();
  const { user, token } = useAuth() as any;

  // Pantry items for logged-in user
  const [expiringItems, setExpiringItems] = useState<Item[]>(pantryCache);

  // Healthy habits rotation
  const [habitMessages, setHabitMessages] = useState<string[]>([]);
  const [currentMsgIndex, setCurrentMsgIndex] = useState(0);

  // Recipe history
  const [recipeHistory, setRecipeHistory] = useState<HistoryCard[]>([]);

  // Liked recipes
  const [likedRecipes, setLikedRecipes] = useState<LikedRecipe[]>([]);

  // Expiration alert
  const [expirationAlert, setExpirationAlert] = useState<{
    hasAlert: boolean;
    message: string;
    expiredItems: any[];
  } | null>(null);

  // Rotate the message every 5 seconds
  useEffect(() => {
    if (habitMessages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentMsgIndex((prev) => (prev + 1) % habitMessages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [habitMessages]);

  const [isModalVisible, setIsModalVisible] = useState(false);


  const params = useLocalSearchParams();
  const [scannedData, setScannedData] = useState<{ name: string; category: string } | null>(null);

  // Listen for return from Scanner
  useEffect(() => {
    // Debug Log
    if (params.scannedName) {
        console.log("📥 Home Received Scan:", params.scannedName, params.scannedCategory);
    }

    if (params.scannedName) {
      const name = Array.isArray(params.scannedName) 
        ? params.scannedName[0] 
        : params.scannedName;
        
      const category = Array.isArray(params.scannedCategory) 
        ? params.scannedCategory[0] 
        : params.scannedCategory;

      // Only update if we have a valid name
      if (name && name !== "null") {
          setScannedData({
            name: name,
            category: category || 'Other'
          });
          
          setIsModalVisible(true);
          
          // Clear params to prevent loops
          router.setParams({ scannedName: null, scannedCategory: null });
      }
    }
  }, [params.scannedName]);

  // Listen for manual add trigger from quick actions
  useEffect(() => {
    if (params.openAddModal === 'true') {
      setIsModalVisible(true);
      router.setParams({ openAddModal: null });
    }
  }, [params.openAddModal]);
  
  // Load pantry items
  const loadPantryItems = async () => {
    if (!user) return;

    try {
      const response = await fetch(`${API_URL}/pantry/user/${user.user_id}`);

      if (response.ok) {
        const data = await response.json();

        if (data.healthy_habits) {
            setHabitMessages(data.healthy_habits);
            setCurrentMsgIndex(0);
        }

        const items: Item[] = data.items.map((item: any) => ({
          id: item.pantry_item_id,
          name: item.name,
          category: item.category || "Other",
          daysLeft: Math.ceil(
            (new Date(item.expiration_date).getTime() -
              new Date().getTime()) /
            (1000 * 60 * 60 * 24)
          ),
        }));
        pantryCache = items;
        setExpiringItems(items);
      }
    } catch (error) {
      console.error('Error loading pantry items:', error);
    }
  };

  // Load recipe history
  const loadRecipeHistory = async () => {
    if (!user) return;

    try {
      const response = await fetch(`${API_URL}/history/${user.user_id}`);
      if (response.ok) {
        const data = await response.json();
        if (data.cards && Array.isArray(data.cards)) {
          setRecipeHistory(data.cards.slice(0, 10));
        } else {
          setRecipeHistory([]);
        }
      }
    } catch (error) {
      console.error('Failed to load recipe history:', error);
      setRecipeHistory([]);
    }
  };

  const loadLikedRecipes = async () => {
    if (!user) return;

    try {
      const response = await fetch(`${API_URL}/favorites/details/${user.user_id}`);
      if (response.ok) {
        const data = await response.json();
        setLikedRecipes(data);
      }
    } catch (error) {
      console.error('Failed to load liked recipes:', error);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      if (user) {
        loadPantryItems();
        loadRecipeHistory();
        loadLikedRecipes();
        checkNotifications();
      }
    }, [user])
  );

  const checkNotifications = async () => {
    if (!user) return;

    try {
      const response = await fetch(`${API_URL}/notifications/expiration-check/${user.user_id}`);
      const data = await response.json();

      if (data.has_alert) {
        setExpirationAlert({
          hasAlert: true,
          message: data.message,
          expiredItems: data.expired_items || [],
        });
      } else {
        setExpirationAlert(null);
      }
    } catch (error) {
      console.error("Notification check failed:", error);
    }
  };

  const handleBulkDelete = async (itemsToDelete: any[]) => {
    const idsToDelete = new Set(itemsToDelete.map(i => i.id));
    setExpiringItems(prev => prev.filter(item => !idsToDelete.has(item.id)));
    pantryCache = pantryCache.filter(item => !idsToDelete.has(item.id));

    //Send delete requests to backend in background
    try {
      // Run all delete requests at the same time
      await Promise.all(
        itemsToDelete.map(item => 
          fetch(`${API_URL}/pantry/${item.id}`, { method: 'DELETE' })
        )
      );
      setExpirationAlert(null);
      loadPantryItems();
    } catch (error) {
      console.error("Bulk delete error", error);
    }
  };

  const dismissExpirationAlert = () => {
    setExpirationAlert(null);
  };

  // Add a new pantry item
  const handleAddItem = async (newItem: any, force = false) => {
    try {
      const response = await fetch(`${API_URL}/pantry/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.user_id,
          item_name: newItem.name,
          expiration_date: newItem.expirationDate,
          category: newItem.category ,
          force_create: force
        }),
      });

      const data = await response.json();

      // NEW CASE: Found Similar Items
      if (data.status === "ambiguous") {
        const suggestion = data.matches[0];
        
        Alert.alert(
            "Similar Item Found",
            `We already have "${suggestion}" in the database. To keep things organized, please use that instead.`,
            [
                {
                    text: "Cancel",
                    style: "cancel",
                    onPress: () => console.log("User cancelled addition")
                    // Do nothing -> Item is NOT added.
                },
                {
                    text: `Use "${suggestion}"`,
                    onPress: () => {
                        // Resubmit using the EXISTING name
                        // This triggers the "Exact Match" logic in backend
                        handleAddItem({ ...newItem, name: suggestion }, false);
                    }
                }
            ]
        );
        return; 
      }
      //regular code
      if (data.status === "success") {
        const itemForUI = {
          ...newItem,
          id: data.pantry_id || newItem.id
        };

        setExpiringItems(prev => [...prev, itemForUI]);
        setIsModalVisible(false);
        Alert.alert('Success', `${newItem.name} saved to database!`);
        loadPantryItems();
        checkNotifications();
      } else {
        Alert.alert('Error', 'Backend rejected the item');
      }
    } catch (error) {
      console.error("Network Error:", error);
      Alert.alert('Connection Error', 'Is your backend server running?');
    }
  };

  const handleRealDelete = async (itemId: number) => {
    try {
      const response = await fetch(`${API_URL}/pantry/${itemId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Remove from UI immediately
        setExpiringItems(prev => prev.filter(item => item.id !== itemId));
        pantryCache = pantryCache.filter(item => item.id !== itemId);
      } else {
        Alert.alert("Error", "Could not delete item from database.");
      }
    } catch (error) {
      console.error("Delete error:", error);
      Alert.alert("Error", "Connection failed.");
    }
  };

  const handleDeleteItem = (itemId: number) => {
    Alert.alert("Delete Item", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => handleRealDelete(itemId),
          // setExpiringItems(prev => prev.filter(item => item.id !== itemId)),
      }
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" />

      {/* Header (restored original) */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>PocketPantry</Text>
          <Text style={styles.headerSubtitle}>Hello, {user?.username || 'there'}!</Text>
        </View>

        <TouchableOpacity onPress={() => router.push('/map' as any)}>
          <MapPin color="#059669" size={24} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>

        <StatsCard
          itemCount={expiringItems.length}
          expiringCount={expiringItems.filter(item => item.daysLeft <= 3).length}
        />
        {/* RESTORED HEALTHY HABITS BANNER*/}
        {habitMessages.length > 0 && (
          <View style={styles.habitBanner}>
            <Text style={styles.habitText}>
              {habitMessages[currentMsgIndex]}
            </Text>
          </View>
        )}

        {/* --- EXPIRATION ALERT BANNER --- */}
        {expirationAlert?.hasAlert && (
          <ExpirationAlertBanner
            message={expirationAlert.message}
            onCookRecipe={() => router.push('/recipes')}
            onCleanUp={() => handleBulkDelete(expirationAlert.expiredItems)}
            onDismiss={dismissExpirationAlert}
          />
        )}

        {/* Expiring Soon Section */}
        <ExpiringItemsList
          items={expiringItems.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 4)}
          onDeleteItem={handleDeleteItem}
        />

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ChefHat color="#059669" size={20} />
              <Text style={styles.sectionTitle}>Recipe History</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/recipe-history' as any)}>
              <Text style={styles.viewAllButton}>See All</Text>
            </TouchableOpacity>
          </View>

          <RecipeHistoryCarousel cards={recipeHistory} />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ChefHat color="#EF4444" size={20} />
              <Text style={styles.sectionTitle}>Liked Recipes</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/favorites' as any)}>
              <Text style={styles.viewAllButton}>See All</Text>
            </TouchableOpacity>
          </View>

          <LikedRecipesCarousel recipes={likedRecipes} />
        </View>

        {user?.user_id != null && <ImpactCard userId={user.user_id} />}
      </ScrollView>

      <BottomNav />

      <AddItemModal
        visible={isModalVisible}
        onClose={() => {
          setIsModalVisible(false)
          setScannedData(null); // Reset so we don't scan the same thing twice
          router.setParams({ scannedName: null }); 
        }}
        onAddItem={handleAddItem}
        initialValues={scannedData}
        aiEnabled={user?.ai_enabled ?? true} 
        token={token || (user as any)?.access_token || (user as any)?.token || ""}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    fontFamily: Platform.OS === 'ios' ? 'Avenir-Heavy' : 'sans-serif-medium',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: Platform.OS === 'ios' ? 'Avenir' : 'sans-serif',
    marginTop: 2,
  },
  mapButton: { 
    padding: 8,
    backgroundColor: '#D1FAE5',
    borderRadius: 12,
  },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 20 },
  section: { marginBottom: 24 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  viewAllButton: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
  },
  habitBanner: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitText: {
    color: '#B45309',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
