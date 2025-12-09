import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { X } from 'lucide-react-native';
import { calculateDaysLeft, formatDate } from '../utils/dateUtils';
import { API_URL } from "../services/api";   // AUTOFILL

interface AddItemModalProps {
  visible: boolean;
  onClose: () => void;
  onAddItem: (item: any) => void;
  initialValues?: { name: string; category: string } | null;
}

export default function AddItemModal({ visible, onClose, onAddItem, initialValues }: AddItemModalProps) {
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [expirationDate, setExpirationDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const categories = ['Dairy', 'Produce', 'Meat', 'Grains', 'Snacks', 'Beverages', 'Other'];

  // autofill
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const autofillTimeoutRef = useRef(null);

  const runAutofill = async (text: string) => {
    if (!text || text.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/pantry/validate/${encodeURIComponent(text)}`);

      if (!res.ok) {
        setSuggestions([{ name: "No match found", disabled: true }]);
        setShowSuggestions(true);
        return;
      }

      const data = await res.json();

      if (data.results && data.results.length > 0) {
        setSuggestions(
          data.results.map((r: any) => ({
            name: r.name,
            disabled: false,
          }))
        );
        setShowSuggestions(true);
      }
    } catch (err) {
      console.log("Autofill failed:", err);
    }
  };

  const handleNameChange = (text: string) => {
    setItemName(text);

    if (autofillTimeoutRef.current) {
      clearTimeout(autofillTimeoutRef.current);
    }

    autofillTimeoutRef.current = setTimeout(() => {
      runAutofill(text);
    }, 300);
  };
  // ----------------------------------------------------

  useEffect(() => {
    // Only run if initialValues exists AND has a name
    if (initialValues && initialValues.name) {
      console.log("📝 Modal Filling:", initialValues); // Debug Log

      setItemName(initialValues.name);

      // Category Logic
      const incCategory = (initialValues.category || "Other").toLowerCase();
      const match = categories.find(c => c.toLowerCase() === incCategory);
      setItemCategory(match || "Other");
    }
  }, [initialValues]);

  const handleAddItem = () => {
    console.log("DEBUG — itemCategory currently:", itemCategory);

    if (!itemName.trim()) {
      Alert.alert('Error', 'Please enter an item name');
      return;
    }

    if (!itemCategory) {
      Alert.alert('Error', 'Please select a category');
      return;
    }

    const daysLeft = calculateDaysLeft(expirationDate);

    const newItem = {
      id: Date.now(),
      name: itemName.trim(),
      category: itemCategory,
      daysLeft: daysLeft,
      expirationDate: expirationDate.toISOString(),
      dateAdded: new Date().toISOString(),
    };

    onAddItem(newItem);

    setItemName('');
    setItemCategory('');
    setExpirationDate(new Date());
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>

          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Item</Text>
            <TouchableOpacity onPress={onClose}>
              <X color="#6B7280" size={24} />
            </TouchableOpacity>
          </View>
          {/* item name + autofill + restructure category */} 
          <Text style={styles.inputLabel}>Item Name *</Text>

          <View style={{ position: "relative", zIndex: 5000, marginBottom: showSuggestions ? 160 : 0 }}>
            <TextInput
              style={styles.textInput}
              placeholder="e.g., Milk, Eggs, Bread"
              value={itemName}
              onChangeText={handleNameChange}
              placeholderTextColor="#9CA3AF"
            />

            {showSuggestions && suggestions.length > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: 60,
                  left: 0,
                  right: 0,
                  backgroundColor: "#fff",
                  borderWidth: 1,
                  borderColor: "#E5E7EB",
                  borderRadius: 12,
                  maxHeight: 150,
                  overflow: "hidden",
                  zIndex: 6000,
                }}
              >
                {suggestions.map((s: any, i) => (
                  <TouchableOpacity
                    key={i}
                    disabled={!!s.disabled}
                    onPress={() => {
                      setItemName(s.name);
                      setShowSuggestions(false);
                    }}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                      borderBottomWidth: 1,
                      borderBottomColor: "#F3F4F6",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 16,
                        color: s.disabled ? "#9CA3AF" : "#374151",
                      }}
                    >
                      {s.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          { }

          <Text style={styles.inputLabel}>Category *</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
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
          </ScrollView>

          <Text style={styles.inputLabel}>Expiration Date *</Text>
          <TouchableOpacity
            style={styles.dateButton}
            onPress={() => setShowDatePicker(!showDatePicker)}
          >
            <Text style={styles.dateButtonText}>📅 {formatDate(expirationDate)}</Text>
            <Text style={styles.daysLeftPreview}>
              {calculateDaysLeft(expirationDate)} days from now
            </Text>
          </TouchableOpacity>

          {showDatePicker && (
            <View style={styles.datePickerContainer}>
              <DateTimePicker
                value={expirationDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedDate) => {
                  if (Platform.OS === 'android') {
                    setShowDatePicker(false);
                  }
                  if (selectedDate) {
                    setExpirationDate(selectedDate);
                  }
                }}
                minimumDate={new Date()}
                style={styles.datePicker}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity
                  style={styles.doneButton}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={styles.doneButtonText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <TouchableOpacity style={styles.addButton} onPress={handleAddItem}>
            <Text style={styles.addButtonText}>Add to Pantry</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    height: '80%',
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
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 16,
  },
  textInput: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  categoryContainer: {
    flexDirection: 'row',
    height: 40,
    gap: 8,
  },
  categoryButton: {
    backgroundColor: '#ffff',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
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
  dateButton: {
    backgroundColor: '#ffff',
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
  datePickerContainer: {
    backgroundColor: '#059669',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  datePicker: {
    height: 200,
  },
  doneButton: {
    backgroundColor: '#ffffffff',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  doneButtonText: {
    color: '#059669',
    fontSize: 20,
    textAlign: 'center',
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
});
