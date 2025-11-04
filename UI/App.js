import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Camera, Search, Clock, ChefHat, Package, User, Bell, Plus, TrendingDown, X } from 'lucide-react-native';

export default function App() {
  const [expiringItems, setExpiringItems] = useState([
    { id: 1, name: 'Milk', daysLeft: 2, category: 'Dairy' },
    { id: 2, name: 'Strawberries', daysLeft: 3, category: 'Produce' },
    { id: 3, name: 'Chicken Breast', daysLeft: 4, category: 'Meat' }
  ]);

  const [suggestedRecipes] = useState([
    { id: 1, name: 'Strawberry Smoothie', matchRate: 95, time: '5 min' },
    { id: 2, name: 'Grilled Chicken Salad', matchRate: 87, time: '20 min' }
  ]);


  // Modal state
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [expirationDate, setExpirationDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const categories = ['Dairy', 'Produce', 'Meat', 'Grains', 'Snacks', 'Beverages', 'Other'];

  //date
  const calculateDaysLeft = (expDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expDate);
    exp.setHours(0, 0, 0, 0);
    const diffTime = exp - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const handleAddItem = () => {
    // Validation
    if (!itemName.trim()) {
      Alert.alert('Error', 'Please enter an item name');
      return;
    }
    if (!itemCategory) {
      Alert.alert('Error', 'Please select a category');
      return;
    }

    const daysLeft = calculateDaysLeft(expirationDate);

    // Create new item
    const newItem = {
      id: Date.now(),
      name: itemName.trim(),
      category: itemCategory,
      daysLeft: daysLeft,
      expirationDate: expirationDate.toISOString(),
      dateAdded: new Date().toISOString(),
    };


    // Add to list
    setExpiringItems([...expiringItems, newItem]);

    // Reset form and close modal
    setItemName('');
    setItemCategory('');
    setExpirationDate(new Date());
    setIsModalVisible(false);

    Alert.alert('Success', `${newItem.name} added to your pantry!`);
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
        {/* Quick Stats Card */}
        <View style={styles.statsCard}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>24</Text>
              <Text style={styles.statLabel}>Items Stored</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, styles.statOrange]}>3</Text>
              <Text style={styles.statLabel}>Expiring Soon</Text>
            </View>
          </View>
        </View>

        {/* Quick Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.primaryButton}>
            <Camera color="#FFFFFF" size={32} />
            <Text style={styles.primaryButtonText}>Scan Item</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.secondaryButton}
            onPress={() => setIsModalVisible(true)}
          >
            <Plus color="#059669" size={32} />
            <Text style={styles.secondaryButtonText}>Add Manually</Text>
          </TouchableOpacity>
        </View>

        {/* Expiring Soon Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Clock color="#F97316" size={20} />
              <Text style={styles.sectionTitle}>Expiring Soon</Text>
            </View>
            <TouchableOpacity>
              <Text style={styles.viewAllButton}>View All</Text>
            </TouchableOpacity>
          </View>
          
          {expiringItems.map(item => (
            <TouchableOpacity key={item.id} style={styles.expiringItem}>
              <View style={styles.expiringItemLeft}>
                <View style={[
                  styles.expiringDot,
                  item.daysLeft <= 2 ? styles.dotRed : styles.dotOrange
                ]} />
                <View>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemCategory}>{item.category}</Text>
                </View>
              </View>
              <Text style={[
                styles.daysLeft,
                item.daysLeft <= 2 ? styles.daysLeftRed : styles.daysLeftOrange
              ]}>
                {item.daysLeft} days
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recipe Suggestions */}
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
            <View key={recipe.id} style={styles.recipeCard}>
              <View style={styles.recipeHeader}>
                <Text style={styles.recipeName}>{recipe.name}</Text>
                <View style={styles.matchBadge}>
                  <Text style={styles.matchText}>{recipe.matchRate}% Match</Text>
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
          ))}
        </View>

        {/* Impact Tracker */}
        <View style={styles.impactCard}>
          <View style={styles.impactHeader}>
            <TrendingDown color="#FFFFFF" size={24} />
            <Text style={styles.impactTitle}>Your Impact</Text>
          </View>
          <Text style={styles.impactText}>
            You've prevented <Text style={styles.impactBold}>12 items</Text> from going to waste this month!
          </Text>
          <View style={styles.impactStats}>
            <Text style={styles.impactStatsText}>
              That's <Text style={styles.impactBold}>8.5 lbs</Text> of food saved 🌱
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem}>
          <View style={styles.navIconActive}>
            <Search color="#059669" size={20} />
          </View>
          <Text style={styles.navTextActive}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <View style={styles.navIconInactive}>
            <Package color="#9CA3AF" size={20} />
          </View>
          <Text style={styles.navTextInactive}>My Pantry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <View style={styles.navIconInactive}>
            <ChefHat color="#9CA3AF" size={20} />
          </View>
          <Text style={styles.navTextInactive}>Recipes</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem}>
          <View style={styles.navIconInactive}>
            <User color="#9CA3AF" size={20} />
          </View>
          <Text style={styles.navTextInactive}>Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Add Item Modal */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Item</Text>
              <TouchableOpacity onPress={() => setIsModalVisible(false)}>
                <X color="#6B7280" size={24} />
              </TouchableOpacity>
            </View>

            {/* Form */}
            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              {/* Item Name */}
              <Text style={styles.inputLabel}>Item Name *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g., Milk, Eggs, Bread"
                value={itemName}
                onChangeText={setItemName}
                placeholderTextColor="#9CA3AF"
              />

              {/* Category */}
              <Text style={styles.inputLabel}>Category *</Text>
              <View style={styles.categoryContainer}>
                {categories.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryButton,
                      itemCategory === cat && styles.categoryButtonActive
                    ]}
                    onPress={() => setItemCategory(cat)}
                  >
                    <Text style={[
                      styles.categoryButtonText,
                      itemCategory === cat && styles.categoryButtonTextActive
                    ]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Expiration Date */}
            <Text style={styles.inputLabel}>Expiration Date *</Text>
            <TouchableOpacity 
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateButtonText}>{formatDate(expirationDate)}</Text>
              <Text style={styles.daysLeftPreview}>
                ({calculateDaysLeft(expirationDate)} days from now)
              </Text>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={expirationDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selectedDate) {
                    setExpirationDate(selectedDate);
                  }
                }}
                minimumDate={new Date()}
              />
            )}

            {Platform.OS === 'ios' && showDatePicker && (
              <TouchableOpacity 
                style={styles.doneButton}
                onPress={() => setShowDatePicker(false)}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </TouchableOpacity>
            )}

              {/* Add Button */}
              <TouchableOpacity style={styles.addButton} onPress={handleAddItem}>
                <Text style={styles.addButtonText}>Add to Pantry</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.cancelButton} 
                onPress={() => setIsModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>


  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0FDF4',
  },
  header: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#047857',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  notificationButton: {
    position: 'relative',
    padding: 8,
  },
  notificationBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 12,
    height: 12,
    backgroundColor: '#EF4444',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  statsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#059669',
  },
  statOrange: {
    color: '#F97316',
  },
  statLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  secondaryButtonText: {
    color: '#059669',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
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
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  expiringItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  expiringItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  expiringDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotRed: {
    backgroundColor: '#EF4444',
  },
  dotOrange: {
    backgroundColor: '#F97316',
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  itemCategory: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  daysLeft: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  daysLeftRed: {
    color: '#DC2626',
  },
  daysLeftOrange: {
    color: '#EA580C',
  },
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
  impactCard: {
    backgroundColor: '#2563EB',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  impactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  impactTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  impactText: {
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 12,
    opacity: 0.9,
  },
  impactBold: {
    fontWeight: 'bold',
  },
  impactStats: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
  },
  impactStatsText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  bottomNav: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  navIconActive: {
    width: 40,
    height: 40,
    backgroundColor: '#D1FAE5',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconInactive: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextActive: {
    fontSize: 11,
    fontWeight: '500',
    color: '#059669',
  },
  navTextInactive: {
    fontSize: 11,
    fontWeight: '500',
    color: '#9CA3AF',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingHorizontal: 24,
    paddingBottom: 40,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  modalForm: {
    //flex: 1,
    paddingBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 16,
  },
  textInput: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryButton: {
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryButtonActive: {
    backgroundColor: '#D1FAE5',
    borderColor: '#059669',
  },
  categoryButtonText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  categoryButtonTextActive: {
    color: '#059669',
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: '#059669',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  cancelButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
  dateButton: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dateButtonText: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '600',
  },
  daysLeftPreview: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  doneButton: {
    backgroundColor: '#059669',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  doneButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});