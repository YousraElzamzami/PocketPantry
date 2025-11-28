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
import { Bell } from 'lucide-react-native';
import { useAuth } from '../src/contexts/AuthContext';
import StatsCard from '../src/components/StatsCard';
import ActionButtons from '../src/components/ActionButtons';
import ExpiringItemsList from '../src/components/ExpiringItemsList';
import RecipeCard from '../src/components/RecipeCard';
import ImpactCard from '../src/components/ImpactCard';
import BottomNav from '../src/components/BottomNav';
import AddItemModal from '../src/components/AddItemModal';

const API_URL = 'http://192.168.1.163:8000';

interface Item {
  id: number;
  name: string;
  daysLeft: number;
  category: string;
}

interface Recipe {
  id: number;
  name: string;
  matchRate: number;
  time: string;
}

export default function HomeScreen() {
  const { user } = useAuth();
  
  // Start with empty items for new users
  const [expiringItems, setExpiringItems] = useState<Item[]>([]);

  // Empty recipes for new users
  const [suggestedRecipes] = useState<Recipe[]>([]);

  const [isModalVisible, setIsModalVisible] = useState(false);
  
  // Load user's pantry items on mount
  useEffect(() => {
    if (user) {
      loadPantryItems();
    }
  }, [user]);
  
  const loadPantryItems = async () => {
    if (!user) return;
    
    try {
      const response = await fetch(`${API_URL}/pantry/${user.user_id}`);
      if (response.ok) {
        const data = await response.json();
        // Transform backend data to match UI format
        const items = data.map((item: any) => ({
          id: item.pantry_id,
          name: item.item_name,
          category: item.category || 'Other',
          daysLeft: Math.ceil((new Date(item.expiration_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)),
        }));
        setExpiringItems(items);
      }
    } catch (error) {
      console.error('Error loading pantry items:', error);
    }
  };

  const handleAddItem = async (newItem: any) => {
    try {
      const response = await fetch(`${API_URL}/pantry/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: user?.user_id,
          item_name: newItem.name,
          expiration_date: newItem.expirationDate
        }),
      });

      const data = await response.json();

      if (response.ok) {
        const itemForUI = {
          ...newItem,
          id: data.pantry_id || newItem.id 
        };

        setExpiringItems([...expiringItems, itemForUI]);
        setIsModalVisible(false);
        Alert.alert('Success', `${newItem.name} saved to database!`);
      } else {
        Alert.alert('Error', 'Backend rejected the item');
        console.log(data);
      }
    } catch (error) {
      console.error("Network Error:", error);
      Alert.alert('Connection Error', 'Is your backend server running?');
    }
  };

  const handleDeleteItem = (itemId: number) => {
    Alert.alert(
      'Delete Item',
      'Are you sure you want to remove this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setExpiringItems(expiringItems.filter(item => item.id !== itemId));
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Hi, {user?.username || 'there'}! 👋</Text>
          <Text style={styles.headerSubtitle}>Welcome to PocketPantry</Text>
        </View>
        <TouchableOpacity style={styles.notificationButton}>
          <Bell color="#4B5563" size={24} />
          <View style={styles.notificationBadge} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {expiringItems.length === 0 ? (
          // Empty state for new users
          <View style={styles.emptyStateContainer}>
            <Text style={styles.emptyStateTitle}>Welcome to PocketPantry! 🎉</Text>
            <Text style={styles.emptyStateText}>
              Start by adding items to your pantry to track expiration dates and get personalized recipe recommendations.
            </Text>
            
            <ActionButtons 
              onScanPress={() => console.log('Scan pressed')}
              onAddManuallyPress={() => setIsModalVisible(true)}
            />
            
            <View style={styles.emptyFeatures}>
              <View style={styles.featureItem}>
                <Text style={styles.featureIcon}>📅</Text>
                <Text style={styles.featureText}>Track expiration dates</Text>
              </View>
              <View style={styles.featureItem}>
                <Text style={styles.featureIcon}>🍳</Text>
                <Text style={styles.featureText}>Get recipe suggestions</Text>
              </View>
              <View style={styles.featureItem}>
                <Text style={styles.featureIcon}>🌱</Text>
                <Text style={styles.featureText}>Reduce food waste</Text>
              </View>
            </View>
          </View>
        ) : (
          // Existing content for users with items
          <>
            <StatsCard 
              itemCount={expiringItems.length}
              expiringCount={expiringItems.filter(item => item.daysLeft <= 3).length}
            />

            <ActionButtons 
              onScanPress={() => console.log('Scan pressed')}
              onAddManuallyPress={() => setIsModalVisible(true)}
            />

            <ExpiringItemsList 
              items={expiringItems}
              onDeleteItem={handleDeleteItem}
            />

            {suggestedRecipes.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Recipe Ideas</Text>
                  <TouchableOpacity>
                    <Text style={styles.viewAllButton}>See More</Text>
                  </TouchableOpacity>
                </View>
                
                {suggestedRecipes.map(recipe => (
                  <RecipeCard key={recipe.id} recipe={recipe} />
                ))}
              </View>
            )}

            <ImpactCard />
          </>
        )}
      </ScrollView>

      <BottomNav />

      <AddItemModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onAddItem={handleAddItem}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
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
  notificationButton: {
    position: 'relative',
    padding: 8,
  },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    backgroundColor: '#EF4444',
    borderRadius: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  section: {
    marginBottom: 24,
  },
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
  emptyStateContainer: {
    flex: 1,
    paddingTop: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 12,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  emptyFeatures: {
    width: '100%',
    marginTop: 32,
    gap: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  featureIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  featureText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
});