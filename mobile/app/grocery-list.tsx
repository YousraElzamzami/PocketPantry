
// Demo 4 - Yousra Elzamzami 
// I contributed to this file, buidling off the intial work done by Mena. 
import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator, // Yousra Integration
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { ChevronLeft, Plus, Trash2, ShoppingBag, Check, CheckCheck } from 'lucide-react-native';
import { API_URL } from '../src/services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Modal, Button } from 'react-native';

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

  // Yousra - Integration
  const [buyingAll, setBuyingAll] = useState(false);
  const [buyAllProgress, setBuyAllProgress] = useState({ done: 0, total: 0 });
  const [buyAllSummary, setBuyAllSummary] = useState<null | {
    added: string[];
    failed: { name: string; reason: string }[];
  }>(null);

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
        // Yousra - Bug Fix
        setItems(prev => prev.filter(i => i.item_id !== itemId));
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
        {
          text: 'Clear', style: 'destructive', onPress: async () => {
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
          }
        },
      ]
    );
  };

  //Yousra Integration
  const getSuggestedExpirationDate = async (itemName: string) => {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) return null;

    try {
      const res = await fetch(`${API_URL}/pantry/expiration/recommend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: itemName,
          category: null,
        }),
      });

      if (!res.ok) return null;

      const data = await res.json();
      return data?.suggested_date || null;
    } catch (e) {
      console.log('Expiration recommend failed:', e);
      return null;
    }
  };

  // Yousra Integration
  const buyItem = async (item: GroceryItem, silent = false) => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const userDataStr = await AsyncStorage.getItem('user');
      console.log('buyItem called for:', item.item_name);
      console.log('token:', token ? 'exists' : 'missing');
      console.log('userData:', userDataStr);

      if (!token || !userDataStr) {
        console.log('Missing token or userData');
        return;
      }

      //Yousra Integration
      const userData = JSON.parse(userDataStr);
      console.log('Sending to grocery-list/buy:', { item_name: item.item_name, item_id: item.item_id });

      // Add to pantry
      const suggestedDate = await getSuggestedExpirationDate(item.item_name);
      const pantryRes = await fetch(`${API_URL}/pantry/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          user_id: userData.user_id,
          item_name: item.item_name,
          item_id: item.item_id, // spoonacular_id
          expiration_date: suggestedDate, // Yousra Integration - if null should go to fall back of 7
          category: 'Other',
        }),
      });

      console.log('Pantry response status:', pantryRes.status);
      const responseData = await pantryRes.json();
      console.log('Pantry response data:', responseData);

      if (responseData.status === 'success') {
        // Remove from grocery list
        const deleteRes = await fetch(`${API_URL}/grocery-list/${item.item_id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        });
        console.log('Delete response status:', deleteRes.status);
        //Yousra - Bug Fix
        if (deleteRes.ok) {
          setItems(prev => prev.filter(i => i.item_id !== item.item_id));
        }
        // Yousra Integration
        if (!silent) {
          Alert.alert('Added!', `${item.item_name} moved to pantry.`);
        }
      } else if (responseData.status === 'ambiguous') {
        if (!silent) {
          Alert.alert(
            'Similar item found',
            `Did you mean: ${responseData.matches.join(', ')}?`,
            [
              {
                text: 'No',
                style: 'cancel',
              },
              {
                text: 'Yes',
                onPress: async () => {
                  // User confirmed - add the first match to pantry
                  const firstMatch = responseData.matches[0];
                  // Remove from grocery list since user confirmed
                  const deleteRes = await fetch(`${API_URL}/grocery-list/${item.item_id}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${token}` },
                  });
                  if (deleteRes.ok) {
                    setItems(prev => prev.filter(i => i.item_id !== item.item_id));
                    Alert.alert('Added!', `${firstMatch} moved to pantry.`);
                  }
                },
              },
            ]
          );
        }
      } else {
        if (!silent) {
          Alert.alert('Error', responseData.detail || 'Could not add item to pantry.');
        }
      }
    } catch (err) {
      console.log('Buy item failed:', err);
      if (!silent) {
        Alert.alert('Error', 'Could not complete purchase.');
      }
    }
  };

  const CONCURRENCY = 4;


  // Yousra Integration Part 2 
  const [showBuyAllModal, setShowBuyAllModal] = useState(false);
  const [buyAllModalData, setBuyAllModalData] = useState<{
    added: string[];
    failed: { name: string; reason?: string; similar?: string[] }[];
  } | null>(null);


  const buyAllItems = () => {
    if (items.length === 0) return;

    Alert.alert('Buy All Items', 'Move all items to your pantry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy All',
        onPress: async () => {
          // Yousra Integration
          setBuyingAll(true);
          setBuyAllSummary(null);
          setBuyAllProgress({ done: 0, total: items.length });

          // Yousra Integration
          const added: string[] = [];
          const failed: { name: string; reason?: string; similar?: string[] }[] = [];
          // snapshot so it doesn't change mid-run
          const queue = [...items];

          // run CONCURRENCY workers
          const workers = Array.from({ length: CONCURRENCY }, async () => {
            while (queue.length) {
              const next = queue.shift();
              if (!next) return;


              // Yousra Integration
              try {
                const token = await AsyncStorage.getItem('userToken');
                const userDataStr = await AsyncStorage.getItem('user');
                if (!token || !userDataStr) throw new Error('Missing auth');

                const userData = JSON.parse(userDataStr);
                const suggestedDate = await getSuggestedExpirationDate(next.item_name);

                const res = await fetch(`${API_URL}/pantry/add`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                  },
                  body: JSON.stringify({
                    user_id: userData.user_id,
                    item_name: next.item_name,
                    item_id: next.item_id,
                    expiration_date: suggestedDate,
                    category: 'Other',
                  }),
                });

                const data = await res.json();

                if (data.status === 'success') {
                  added.push(next.item_name);
                  await fetch(`${API_URL}/grocery-list/${next.item_id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
                  setItems(prev => prev.filter(i => i.item_id !== next.item_id));
                } else if (data.status === 'ambiguous') {
                  failed.push({ name: next.item_name, reason: 'ambiguous', similar: data.matches });
                } else {
                  failed.push({ name: next.item_name, reason: data.detail || 'Unknown error' });
                }
              } catch (err: any) {
                failed.push({ name: next.item_name, reason: err?.message || 'Unknown error' });
              } finally {
                setBuyAllProgress(prev => ({ ...prev, done: prev.done + 1 }));
              }
            }
          });


          await Promise.all(workers);
          await loadGroceryList();

          // Yousra Integration
          setBuyingAll(false);
          // Yousra Integration -  modal summary
          setBuyAllModalData({ added, failed });
          setShowBuyAllModal(true);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft color="#111827" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Grocery List</Text>
        {items.length > 0 && (
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={buyAllItems} disabled={buyingAll /* Yousra Integration */}>
              <Text style={styles.boughtAllHeaderText}>
                {buyingAll ? `Buying... ${buyAllProgress.done}/${buyAllProgress.total}` : 'Bought All'}
                {/* Yousra Integration */}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={clearAll} disabled={buyingAll /* Yousra Integration */}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          </View>
        )}
        {items.length === 0 && <View style={{ width: 24 }} />}
      </View>

      <View style={styles.content}>
        {/* Yousra Integration */}
        {buyingAll && (
          <View style={styles.buyAllLoadingRow}>
            <ActivityIndicator />
            <Text style={styles.buyAllLoadingText}>
              Buying items... {buyAllProgress.done}/{buyAllProgress.total}
            </Text>
          </View>
        )}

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
            editable={!buyingAll /* Yousra Integration */}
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
                  disabled={buyingAll /* Yousra Integration */}
                >
                  <Text style={[styles.suggestionText, s.item_id === null && { color: '#9CA3AF' }]}>{s.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <TouchableOpacity style={styles.addButton} onPress={addItem} disabled={buyingAll /* Yousra Integration */}>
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
                <View style={styles.itemActions}>
                  <TouchableOpacity onPress={() => buyItem(item)} style={styles.boughtButton} disabled={buyingAll /* Yousra Integration */}>
                    <Check color="#10B981" size={18} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => removeItem(item.item_id)} disabled={buyingAll /* Yousra Integration */}>
                    <Trash2 color="#EF4444" size={20} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>



        {showBuyAllModal && buyAllModalData && (
          <Modal
            transparent
            animationType="slide"
            visible={showBuyAllModal}
            onRequestClose={() => setShowBuyAllModal(false)}
          >
            <View style={{
              flex: 1,
              backgroundColor: 'rgba(0,0,0,0.5)',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 20,
            }}>
              <View style={{
                backgroundColor: '#fff',
                borderRadius: 12,
                padding: 20,
                width: '100%',
                maxHeight: '80%',
              }}>
                <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 12 }}>Buy All Summary</Text>

                {buyAllModalData.added.length > 0 && (
                  <>
                    <Text style={{ fontWeight: '600' }}>Added:</Text>
                    {buyAllModalData.added.map((name, i) => (
                      <Text key={i}>• {name}</Text>
                    ))}
                  </>
                )}

                {buyAllModalData.failed.length > 0 && (
                  <>
                    <Text style={{ fontWeight: '600', marginTop: 12 }}>Failed:</Text>
                    {buyAllModalData.failed.map((f, i) => (
                      <Text key={i}>
                        • {f.name} {f.reason ? `— ${f.reason}` : ''} {f.similar ? `(Similar: ${f.similar.join(', ')})` : ''}
                      </Text>
                    ))}
                  </>
                )}

                <Button title="Close" onPress={() => setShowBuyAllModal(false)} />
              </View>
            </View>
          </Modal>
        )}
      </View>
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
  clearText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  boughtAllHeaderText: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  // Yousra Integration
  buyAllLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  // Yousra Integration
  buyAllLoadingText: {
    fontSize: 14,
    color: '#111827',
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
  boughtAllButton: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 8,
  },
  boughtAllText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  boughtButton: {
    padding: 4,
  },
});