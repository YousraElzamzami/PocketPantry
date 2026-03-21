import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import { Bell, ChefHat, MapPin, FileText, History} from 'lucide-react-native';
import { useAuth } from '../src/contexts/AuthContext';
import { useRouter } from 'expo-router';

import StatsCard from '../src/components/StatsCard';
import ActionButtons from '../src/components/ActionButtons';
import ExpiringItemsList from '../src/components/ExpiringItemsList';
import RecipeCard from '../src/components/RecipeCard';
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

let pantryCache: Item[] = [];

export default function HomeScreen() {
  const router = useRouter();
  const { user, token } = useAuth() as any;

  // Pantry items for logged-in user
  const [expiringItems, setExpiringItems] = useState<Item[]>(pantryCache);

  // Static recipes (placeholder until backend recommendations exist)
  const [suggestedRecipes] = useState<Recipe[]>([
    { id: 1, name: 'Strawberry Smoothie', matchRate: 95, time: '5 min' },
    { id: 2, name: 'Grilled Chicken Salad', matchRate: 87, time: '20 min' }
  ]);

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
  
  // Load pantry items
  const loadPantryItems = async () => {
    if (!user) return;

    try {
      const response = await fetch(`${API_URL}/pantry/user/${user.user_id}`);

      if (response.ok) {
        const data = await response.json();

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

  // useEffect(() => {
  //   if (user) {
  //     loadPantryItems();
  //     checkNotifications();
  //   }
  // }, [user]);

  useFocusEffect(
    React.useCallback(() => {
      if (user) {
        loadPantryItems();
        checkNotifications();
      }
    }, [user])
  );

  // const checkForExpiredItems = () => {
  //   const expired = expiringItems.filter(item => item.daysLeft <= 0);

  //   if (expired.length === 0) return;

  //   setTimeout(() => {
  //     // SCENARIO 1: Multiple Items Expired
  //     if (expired.length > 1) {
  //       const names = expired.map(i => i.name).join(", ");
  //       Alert.alert(
  //         `⚠️ ${expired.length} Items Expired!`,
  //         `The following items have expired: ${names}.`,
  //         [
  //           { text: "Ignore", style: "cancel" },
  //           {
  //             text: "Cook Something 🍳",
  //             onPress: () => router.push('/recipes')
  //           },
  //           {
  //             text: "Remove All 🗑️", 
  //             style: 'destructive',
  //             onPress: () => handleBulkDelete(expired)
  //           }
  //         ]
  //       );
  //     } 
  //     // SCENARIO 2: Single Item (Keep the original logic)
  //     else {
  //       const item = expired[0];
  //       Alert.alert(
  //         "⚠️ Item Expired!",
  //         `Your ${item.name} has expired. What would you like to do?`,
  //         [
  //           { text: "Ignore", style: "cancel" },
  //           {
  //             text: "Cook it Now 🍳",
  //             onPress: () => router.push('/recipes')
  //           },
  //           {
  //             text: "Quick Remove 🗑️",
  //             style: 'destructive',
  //             onPress: () => handleRealDelete(item.id)
  //           }
  //         ]
  //       );
  //     }
  //   }, 500);
  // };
  const checkNotifications = async () => {
    if (!user) return;

    try {
      const response = await fetch(`${API_URL}/notifications/expiration-check/${user.user_id}`);
      const data = await response.json();

      if (data.has_alert) {
         // Wait a tiny bit for no race
         setTimeout(() => {
            Alert.alert(
                "⚠️ Expiration Alert",
                data.message, 
                [
                    { text: "Ignore", style: "cancel" },
                    {
                      text: "Cook Something 🍳",
                      onPress: () => router.push('/recipes')
                    },
                    { 
                        text: "Clean Up 🗑️", 
                        style: 'destructive',
                        // Pass the list of expired items from backend directly to bulk delete
                        onPress: () => handleBulkDelete(data.expired_items) 
                    }
                ]
            );
         }, 1000);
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
      Alert.alert("Cleaned Up", "All expired items removed.");
    } catch (error) {
      console.error("Bulk delete error", error);
    }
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
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header (restored original) */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>PocketPantry</Text>
          <Text style={styles.headerSubtitle}>Your smart food assistant</Text>
        </View>

        <TouchableOpacity style={styles.notificationButton}>
          <Bell color="#4B5563" size={24} />
          <View style={styles.notificationBadge} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>

        <StatsCard
          itemCount={expiringItems.length}
          expiringCount={expiringItems.filter(item => item.daysLeft <= 3).length}
        />

        <ActionButtons
          //onScanPress={() => console.log('Scan pressed')}
          onScanPress={() => router.push('/scanner')}
          onAddManuallyPress={() => setIsModalVisible(true)}
        />

        <TouchableOpacity 
          style={{
            flexDirection: 'row', 
            alignItems: 'center', 
            justifyContent: 'center',
            backgroundColor: '#E0F2FE', 
            padding: 12, 
            borderRadius: 12, 
            marginTop: 10,
            marginBottom: 20,
            borderWidth: 1,
            borderColor: '#BAE6FD'
          }}
          onPress={() => router.push('/map')}
        >
          <MapPin color="#0284C7" size={20} style={{marginRight: 8}} />
          <Text style={{color: '#0284C7', fontWeight: 'bold', fontSize: 16}}>
            Find Nearby Food Banks
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={{
            flexDirection: 'row', 
            alignItems: 'center', 
            justifyContent: 'center',
            backgroundColor: '#DCFCE7', // Light Green background
            padding: 12, 
            borderRadius: 12, 
            marginBottom: 20,
            borderWidth: 1,
            borderColor: '#86EFAC'
          }}
          onPress={() => router.push('/receipts' as any)} // Cast to any to avoid TS route check for new file
        >
          <FileText color="#059669" size={20} style={{marginRight: 8}} />
          <Text style={{color: '#059669', fontWeight: 'bold', fontSize: 16}}>
            Scan Receipt
          </Text>
        </TouchableOpacity>
        

        <TouchableOpacity 
          style={{
            flexDirection: 'row', 
            alignItems: 'center', 
            justifyContent: 'center',
            backgroundColor: '#FEF3C7', // Light Amber background
            padding: 12, 
            borderRadius: 12, 
            marginBottom: 20,
            borderWidth: 1,
            borderColor: '#FDE68A'
          }}
          onPress={() => router.push('/recipe-history' as any)} 
        >
          <History color="#D97706" size={20} style={{marginRight: 8}} />
          <Text style={{color: '#D97706', fontWeight: 'bold', fontSize: 16}}>
            Recipe History
          </Text>
        </TouchableOpacity>
        

        <TouchableOpacity 
          style={{
            flexDirection: 'row', 
            alignItems: 'center', 
            justifyContent: 'center',
            backgroundColor: '#FEF3C7', // Light Amber background
            padding: 12, 
            borderRadius: 12, 
            marginBottom: 20,
            borderWidth: 1,
            borderColor: '#FDE68A'
          }}
          onPress={() => router.push('/recipe-history' as any)} 
        >
          <History color="#D97706" size={20} style={{marginRight: 8}} />
          <Text style={{color: '#D97706', fontWeight: 'bold', fontSize: 16}}>
            Recipe History
          </Text>
        </TouchableOpacity>

        <ExpiringItemsList
          items={[...expiringItems]
            .sort((a, b) => a.daysLeft - b.daysLeft)
            .slice(0, 4)} 
          onDeleteItem={handleDeleteItem}
        />

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <ChefHat color="#059669" size={20} />
              <Text style={styles.sectionTitle}>Recipe Ideas</Text>
            </View>
            <TouchableOpacity>
              <Text style={styles.viewAllButton}>See More</Text>
            </TouchableOpacity>
          </View>

          {suggestedRecipes.map(recipe => (
            <RecipeCard key={recipe.id} recipe={recipe} />
          ))}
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
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  notificationButton: { position: 'relative', padding: 8 },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    backgroundColor: '#EF4444',
    borderRadius: 4,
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
});
