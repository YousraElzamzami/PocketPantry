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
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { X } from 'lucide-react-native';
import { calculateDaysLeft, formatDate } from '../utils/dateUtils';
import { API_URL } from "../services/api";

interface AddItemModalProps {
  visible: boolean;
  onClose: () => void;
  onAddItem: (item: any) => void;
  initialValues?: { name: string; category: string } | null;

  aiEnabled: boolean;
  token: string | null;
}

type ExpirationResp = {
  suggested_date?: string; // "YYYY-MM-DD"
};

export default function AddItemModal({
  visible,
  onClose,
  onAddItem,
  initialValues,
  aiEnabled,
  token,
}: AddItemModalProps) {
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [expirationDate, setExpirationDate] = useState(new Date());
  const [recommendedExpirationDate, setRecommendedExpirationDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  //Categories changed - AI GENERATED ! 
  const categories = ['Dairy', 'Produce', 'Meat', 'Seafood', 'Grains', 'Pantry Staples', 'Snacks', 'Beverages', 'Frozen', 'Other'];

  // autofill
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const autofillTimeoutRef = useRef<any>(null);

  // expiration recommendation
  const [isRecommendingExpiration, setIsRecommendingExpiration] = useState(false);
  const recommendTimeoutRef = useRef<any>(null);
  const userTouchedExpirationRef = useRef(false);
  const lastRecommendKeyRef = useRef<string>('');
  const recommendRequestIdRef = useRef(0);

  const resetForm = () => {
    if (autofillTimeoutRef.current) clearTimeout(autofillTimeoutRef.current);
    if (recommendTimeoutRef.current) clearTimeout(recommendTimeoutRef.current);

    setItemName('');
    setItemCategory('');
    setExpirationDate(new Date());
    setRecommendedExpirationDate(null);
    setShowDatePicker(false);

    userTouchedExpirationRef.current = false;
    lastRecommendKeyRef.current = '';
    recommendRequestIdRef.current = 0;
    setIsRecommendingExpiration(false);

    setSuggestions([]);
    setShowSuggestions(false);
    setHasUnsavedChanges(false);
  };

  const closeAndReset = () => {
    onClose();
    setTimeout(() => resetForm(), 0);
  };

  /*useEffect(() => {
    console.log("[AddItemModal] aiEnabled prop =", aiEnabled);
  }, [aiEnabled]);

  useEffect(() => {
    console.log("[AddItemModal] visible =", visible);
  }, [visible]);*/

  const handleClose = () => {
    if (!hasUnsavedChanges) {
      closeAndReset();
      return;
    }

    Alert.alert(
      "Discard changes?",
      "You have unsaved changes. If you close, they won’t be saved.",
      [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: closeAndReset },
      ]
    );
  };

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

  const fetchExpirationRecommendation = async (name?: string, category?: string) => {
    if (!aiEnabled) return;
    if (!token) return;

    const safeName = (name ?? "").trim();
    const safeCategory = (category ?? "");

    if (safeName.length < 2) return;

    console.log("[expiration] calling with", { name: safeName, category: safeCategory });

    if (userTouchedExpirationRef.current) return;

    // cache key should be name-only so category changes don't trigger extra calls
    const key = safeName.toLowerCase();
    if (key === lastRecommendKeyRef.current) return;

    const requestId = ++recommendRequestIdRef.current;

    setIsRecommendingExpiration(true);

    try {
      const res = await fetch(`${API_URL}/pantry/expiration/recommend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: safeName, category: safeCategory || null }),
      });

      if (!res.ok) {
        return;
      }

      const data: ExpirationResp & { source?: string } = await res.json();
      if (data.source === "disabled") return;

      if (requestId !== recommendRequestIdRef.current) return;

      if (!data?.suggested_date) return;

      const [yyyy, mm, dd] = data.suggested_date.split("-").map(Number);
      if (!yyyy || !mm || !dd) return;

      const suggested = new Date(yyyy, mm - 1, dd);
      if (userTouchedExpirationRef.current) return;

      setExpirationDate(suggested);
      setRecommendedExpirationDate(suggested);
      lastRecommendKeyRef.current = key;
    } catch (e) {
      console.log("Expiration recommend failed:", e);
    } finally {
      if (requestId === recommendRequestIdRef.current) {
        setIsRecommendingExpiration(false);
      }
    }
  };

  const handleNameChange = (text: string) => {
    setItemName(text);
    setHasUnsavedChanges(true);

    if (autofillTimeoutRef.current) clearTimeout(autofillTimeoutRef.current);
    autofillTimeoutRef.current = setTimeout(() => runAutofill(text), 300);

    // debounce expiration recommendation too
    if (recommendTimeoutRef.current) clearTimeout(recommendTimeoutRef.current);
  };

  useEffect(() => {
    if (initialValues && initialValues.name) {
      setItemName(initialValues.name);

      const incCategory = (initialValues.category || "Other").toLowerCase();
      const match = categories.find(c => c.toLowerCase() === incCategory);
      const finalCategory = match || "Other";
      setItemCategory(finalCategory);

      setTimeout(() => {
        fetchExpirationRecommendation(initialValues.name, finalCategory);
      }, 200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues]);

  // If aiEnabled changes, re-run recommendation (if possible)
  useEffect(() => {
    if (!aiEnabled) {
      setIsRecommendingExpiration(false);
      return;
    }

    userTouchedExpirationRef.current = false;
    lastRecommendKeyRef.current = "";

    if (
      itemName.trim().length >= 2 &&
      itemCategory
    ) {
      if (recommendTimeoutRef.current) clearTimeout(recommendTimeoutRef.current);
      recommendTimeoutRef.current = setTimeout(() => {
        fetchExpirationRecommendation(itemName, itemCategory);
      }, 200);
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiEnabled, token]);

  const handleAddItem = () => {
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
      recommendedExpirationDate: recommendedExpirationDate ? recommendedExpirationDate.toISOString() : null,
    };

    onAddItem(newItem);
    closeAndReset();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Item</Text>
            <TouchableOpacity onPress={handleClose}>
              <X color="#6B7280" size={24} />
            </TouchableOpacity>
          </View>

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
                {suggestions.map((s: any, i: number) => (
                  <TouchableOpacity
                    key={i}
                    disabled={!!s.disabled}
                    onPress={() => {
                      setItemName(s.name);
                      setHasUnsavedChanges(true);
                      setShowSuggestions(false);

                      // trigger recommendation immediately when user picks a suggestion
                      if (recommendTimeoutRef.current) clearTimeout(recommendTimeoutRef.current);
                      recommendTimeoutRef.current = setTimeout(() => {
                        fetchExpirationRecommendation(s.name, itemCategory || "Other");
                      }, 200);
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
                  onPress={() => {
                    setItemCategory(cat);
                    setHasUnsavedChanges(true);
                  }}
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

          {/* Label + spinner + info icon */}
          <View style={styles.expirationLabelRow}>
            <Text style={styles.inputLabel}>Expiration Date *</Text>

            {isRecommendingExpiration && (
              <ActivityIndicator
                size="small"
                color="#9CA3AF"
                style={{ marginTop: 1 }}
              />
            )}

            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  "Expiration date recommendation",
                  "This expiration date may be AI-generated and could be incorrect. Always check the package label and use your best judgment."
                )
              }
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Expiration date info"
            >
              <Text style={styles.infoIcon}>ⓘ</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.dateButton}
            onPress={() => {
              userTouchedExpirationRef.current = true; // user is in control now
              setShowDatePicker(!showDatePicker);
            }}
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
                    userTouchedExpirationRef.current = true; // user is in control now
                    setExpirationDate(selectedDate);
                    setHasUnsavedChanges(true);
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

          <TouchableOpacity style={styles.cancelButton} onPress={handleClose}>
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
  expirationLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start', // keeps icon next to label
    gap: 6,
    marginTop: 16,
    marginBottom: 8,
  },
  infoIcon: {
    fontSize: 15,
    fontWeight: '700',
    color: '#9CA3AF',
    marginTop: 1,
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