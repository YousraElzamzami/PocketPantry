import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { Camera, Search, Clock, ChefHat, Package, User, Bell, Plus, TrendingDown } from 'lucide-react-native';
import StatsCard from '../components/StatsCard';
import ActionButtons from '../components/ActionButtons';
import ExpiringItemsList from '../components/ExpiringItemsList';
import RecipeCard from '../components/RecipeCard';
import ImpactCard from '../components/ImpactCard';
import BottomNav from '../components/BottomNav';
import AddItemModal from '../components/AddItemModal';
import { styles } from '../styles/homeStyles';
import { Platform } from 'react-native';

export default function HomeScreen() {
  const [expiringItems, setExpiringItems] = useState([
    { id: 1, name: 'Milk', daysLeft: 2, category: 'Dairy' },
    { id: 2, name: 'Strawberries', daysLeft: 3, category: 'Produce' },
    { id: 3, name: 'Chicken Breast', daysLeft: 4, category: 'Meat' }
  ]);

  const [suggestedRecipes] = useState([
    { id: 1, name: 'Strawberry Smoothie', matchRate: 95, time: '5 min' },
    { id: 2, name: 'Grilled Chicken Salad', matchRate: 87, time: '20 min' }
  ]);

  const [isModalVisible, setIsModalVisible] = useState(false);

  const handleAddItem = async (newItem) => {
    try {
      //Determine the correct URL based on device
      const baseUrl = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';
      
      //Send the data to  backend
      const response = await fetch(`${baseUrl}/pantry/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: 3,           // Hardcoded user ID for now
          item_name: newItem.name,
          expiration_date: newItem.expirationDate
        }),
      });

      const data = await response.json();

      if (response.ok) {
        //If Backend succeeds, update the UI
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

  const handleDeleteItem = (itemId) => {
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
          onScanPress={() => console.log('Scan pressed')}
          onAddManuallyPress={() => setIsModalVisible(true)}
        />

        <ExpiringItemsList 
          items={expiringItems}
          onDeleteItem={handleDeleteItem}
        />

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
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

        <ImpactCard />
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