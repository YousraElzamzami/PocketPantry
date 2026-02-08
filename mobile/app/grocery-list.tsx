import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { ChevronLeft, Plus, Trash2, ShoppingBag } from 'lucide-react-native';
import { API_URL } from '../src/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface GroceryItem {
  item_id: number;
  item_name: string;
  quantity?: string;
  is_checked: number;
  date_added: string;
}

export default function GroceryListScreen() {
  const router = useRouter();
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [newItem, setNewItem] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<{ name: string, item_id: number | null }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const autofillTimeoutRef = useRef<any>(null);

  const loadGroceryList = async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (!token) return;

      const res = await fetch(`${API_URL}/grocery-list`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (err) {
      console.log('Load grocery list failed:', err);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadGroceryList();
    }, [])
  );

  const runAutofill = async (text: string) => {
    if (!text || text.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/grocery-list/search/${encodeURIComponent(text)}`);
      if (!res.ok) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        setSuggestions(data.results);
        setShowSuggestions(true);
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    } catch (err) {
      console.log("Autofill failed:", err);
    }
  };

  const handleInputChange = (text: string) => {
    setNewItem(text);
    setSelectedItemId(null); // Reset selection when user types
    if (autofillTimeoutRef.current) clearTimeout(autofillTimeoutRef.current);
    autofillTimeoutRef.current = setTimeout(() => runAutofill(text), 300);
  };

  const addItem = async () => {
    if (!newItem.trim()) return;
    
    if (!selectedItemId) {
      Alert.alert('Select an item', 'Please select an item from the suggestions list.');
      return;
    }

    try {
      const token = await AsyncStorage.getItem('userToken');
      if (!token) {
        Alert.alert('Error', 'Please log in to add items to your grocery list.');
        return;
      }

      const res = await fetch(`${API_URL}/grocery-list`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          item_id: selectedItemId,
          item_name: newItem.trim(),
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        Alert.alert('Error', errorData.detail || 'Could not add item to grocery list.');
        return;
      }

      const newGroceryItem = await res.json();
      setItems([newGroceryItem, ...items]);
      setNewItem('');
      setSelectedItemId(null);
      setShowSuggestions(false);
    } catch (err) {
      console.log('Add item failed:', err);
      Alert.alert('Error', 'Could not add item. Please try again.');
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (!token) return;

      const res = await fetch(`${API_URL}/grocery-list/${itemId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (res.ok) {
        setItems(items.filter((item) => item.item_id !== itemId));
      }
    } catch (err) {
      console.log('Delete failed:', err);
    }
  };

  const clearAll = () => {
    Alert.alert(
      'Clear List',
      'Are you sure you want to clear all items?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: async () => {
          try {
            const token = await AsyncStorage.getItem('userToken');
            if (!token) return;

            await fetch(`${API_URL}/grocery-list`, {
              method: 'DELETE',
              headers: {
                'Authorization': `Bearer ${token}`,
              },
            });
            setItems([]);
          } catch (err) {
            console.log('Clear failed:', err);
          }
        }},
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft color="#111827" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Grocery List</Text>
        {items.length > 0 && (
          <TouchableOpacity onPress={clearAll}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        )}
        {items.length === 0 && <View style={{ width: 24 }} />}
      </View>

      <View style={styles.content}>
        {/* Add Item Input */}
        <View style={styles.addItemContainer}>
          <TextInput
            style={styles.input}
            value={newItem}
            onChangeText={handleInputChange}
            placeholder="Add an item..."
            placeholderTextColor="#9CA3AF"
            onSubmitEditing={addItem}
            returnKeyType="done"
          />
          {showSuggestions && suggestions.length > 0 && (
            <ScrollView style={styles.suggestionsContainer} nestedScrollEnabled>
              {suggestions.map((s, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={() => {
                    if (s.item_id === null) {
                      Alert.alert('Invalid item', 'This item cannot be added. Please select a valid ingredient.');
                      return;
                    }
                    setNewItem(s.name);
                    setSelectedItemId(s.item_id);
                    setShowSuggestions(false);
                  }}
                  style={styles.suggestionItem}
                >
                  <Text style={[styles.suggestionText, s.item_id === null && { color: '#9CA3AF' }]}>{s.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <TouchableOpacity style={styles.addButton} onPress={addItem}>
            <Plus color="#FFFFFF" size={20} />
          </TouchableOpacity>
        </View>

        {/* Items List */}
        <ScrollView style={styles.itemsList}>
          {items.length === 0 ? (
            <View style={styles.emptyState}>
              <ShoppingBag color="#D1D5DB" size={64} />
              <Text style={styles.emptyTitle}>Your list is empty</Text>
              <Text style={styles.emptySubtitle}>
                Add items to start building your grocery list
              </Text>
            </View>
          ) : (
            items.map((item) => (
              <View key={item.item_id} style={styles.itemCard}>
                <Text style={styles.itemText}>{item.item_name}</Text>
                <TouchableOpacity onPress={() => removeItem(item.item_id)}>
                  <Trash2 color="#EF4444" size={20} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </ScrollView>
      </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  clearText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  addItemContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: '#111827',
  },
  addButton: {
    backgroundColor: '#10B981',
    width: 48,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsList: {
    flex: 1,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  itemText: {
    fontSize: 16,
    color: '#111827',
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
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
  suggestionsContainer: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 60,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    zIndex: 1000,
    maxHeight: 150,
    overflow: 'hidden',
  },
  suggestionItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  suggestionText: {
    fontSize: 16,
    color: '#374151',
  },
});