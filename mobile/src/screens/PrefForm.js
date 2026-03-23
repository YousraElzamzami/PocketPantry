import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChevronLeft } from 'lucide-react-native';
import { API_URL } from '../services/api';

export default function PrefForm() {
  // Get userId from route params
  const { userId } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  // Use user ID from auth context if not provided in params
  const actualUserId = userId || user?.user_id;

  // Dietary restrictions options
  const dietOptions = [
    'Gluten Free',
    'Ketogenic',
    'Vegetarian',
    'Lacto-Vegetarian',
    'Ovo-Vegetarian',
    'Vegan',
    'Pescetarian',
    'Paleo',
    'Primal',
    'Low FODMAP',
    'Whole30',
    'None',
  ];

  // Allergy options
  const allergyOptions = [
    'Dairy',
    'Egg',
    'Gluten',
    'Grain',
    'Peanut',
    'Seafood',
    'Sesame',
    'Shellfish',
    'Soy',
    'Sulfite',
    'Tree Nut',
    'Wheat',
    'None',
  ];

  //Cuisine options
  const cuisineOptions = [
    'African',
    'Asian',
    'American',
    'British',
    'Cajun',
    'Caribbean',
    'Chinese',
    'Eastern European',
    'European',
    'French',
    'German',
    'Greek',
    'Indian',
    'Irish',
    'Italian',
    'Japanese',
    'Jewish',
    'Korean',
    'Latin American',
    'Mediterranean',
    'Mexican',
    'Middle Eastern',
    'Nordic',
    'Southern',
    'Spanish',
    'Thai',
    'Vietnamese',
    'None',
  ];

  // Form state
  const [selectedDiets, setSelectedDiets] = useState([]);
  const [selectedAllergies, setSelectedAllergies] = useState([]);
  const [selectedCuisines, setSelectedCuisines] = useState([]);
  const [favoriteIngredients, setFavoriteIngredients] = useState([]);
  const [dislikedIngredients, setDislikedIngredients] = useState([]);
  const [currentFavorite, setCurrentFavorite] = useState('');
  const [currentDisliked, setCurrentDisliked] = useState('');
  const [currentCuisine, setCurrentCuisine] = useState('');
  const [showCuisineDropdown, setShowCuisineDropdown] = useState(false);
  const [nutritionalLimits, setNutritionalLimits] = useState({
    maxCalories: '',
    minFat: '',
    minCarbs: '',
    minProtein: '',
  });

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [cuisineModalVisible, setCuisineModalVisible] = useState(false);

  // Fetch existing preferences
  React.useEffect(() => {
    const loadPreferences = async () => {
      if (!actualUserId) return;

      try {
        const token = await AsyncStorage.getItem('userToken');
        const response = await fetch(`${API_URL}/users/preferences/${actualUserId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const prefs = await response.json();
          if (prefs) {
            setSelectedDiets(prefs.dietary_restrictions || []);
            setSelectedAllergies(prefs.allergies || []);
            setSelectedCuisines(prefs.favorite_cuisines || []);
            setFavoriteIngredients(prefs.favorite_ingredients || []);
            setDislikedIngredients(prefs.disliked_ingredients || []);
            setNutritionalLimits({
              maxCalories: prefs.max_calories?.toString() || '',
              minFat: prefs.min_fat?.toString() || '',
              minCarbs: prefs.min_carbs?.toString() || '',
              minProtein: prefs.min_protein?.toString() || '',
            });
          }
        }
      } catch (error) {
        console.log('No existing preferences found');
      } finally {
        setInitialLoading(false);
      }
    };

    loadPreferences();
  }, [actualUserId]);

  // Toggle diet selection
  const toggleDiet = (diet) => {
    if (diet === 'None') {
      // If 'None' is selected, clear all other selections
      setSelectedDiets(prev => prev.includes('None') ? [] : ['None']);
    } else {
      // If any other option is selected, remove 'None' and toggle the option
      setSelectedDiets(prev => {
        const withoutNone = prev.filter(d => d !== 'None');
        return withoutNone.includes(diet)
          ? withoutNone.filter(d => d !== diet)
          : [...withoutNone, diet];
      });
    }
  };

  // Toggle allergy selection
  const toggleAllergy = (allergy) => {
    if (allergy === 'None') {
      // If 'None' is selected, clear all other selections
      setSelectedAllergies(prev => prev.includes('None') ? [] : ['None']);
    } else {
      // If any other option is selected, remove 'None' and toggle the option
      setSelectedAllergies(prev => {
        const withoutNone = prev.filter(a => a !== 'None');
        return withoutNone.includes(allergy)
          ? withoutNone.filter(a => a !== allergy)
          : [...withoutNone, allergy];
      });
    }
  };

  //Handle cuisine input change
  const handleCuisineChange = (text) => {
    setCurrentCuisine(text);
    setShowCuisineDropdown(text.length > 0);
  };

  // Add cuisine from dropdown
  const addCuisine = (cuisine) => {
    if (!selectedCuisines.includes(cuisine)) {
      setSelectedCuisines([...selectedCuisines, cuisine]);
    }
    setCurrentCuisine('');
    setShowCuisineDropdown(false);
  };

  // Handle Enter key press for cuisine
  const handleCuisineSubmit = () => {
    // Only add if there are filtered results and the first one matches
    if (filteredCuisines.length > 0) {
      addCuisine(filteredCuisines[0]);
    } else {
      // Clear input if no valid match
      setCurrentCuisine('');
      setShowCuisineDropdown(false);
    }
  };

  // Remove cuisine
  const removeCuisine = (cuisine) => {
    setSelectedCuisines(selectedCuisines.filter(c => c !== cuisine));
  };

  // Filter cuisines based on input
  const filteredCuisines = cuisineOptions.filter(cuisine =>
    cuisine.toLowerCase().includes(currentCuisine.toLowerCase()) &&
    !selectedCuisines.includes(cuisine)
  );

  // Add favorite ingredient
  const addFavorite = () => {
    if (currentFavorite.trim() && !favoriteIngredients.includes(currentFavorite.trim())) {
      setFavoriteIngredients([...favoriteIngredients, currentFavorite.trim()]);
      setCurrentFavorite('');
    }
  };

  // Remove favorite ingredient
  const removeFavorite = (ingredient) => {
    setFavoriteIngredients(favoriteIngredients.filter(i => i !== ingredient));
  };

  // Add disliked ingredient
  const addDisliked = () => {
    if (currentDisliked.trim() && !dislikedIngredients.includes(currentDisliked.trim())) {
      setDislikedIngredients([...dislikedIngredients, currentDisliked.trim()]);
      setCurrentDisliked('');
    }
  };

  // Remove disliked ingredient
  const removeDisliked = (ingredient) => {
    setDislikedIngredients(dislikedIngredients.filter(i => i !== ingredient));
  };

  // Update nutritional limit
  const updateNutritionalLimit = (field, value) => {
    setNutritionalLimits(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  // Handle form submission
  const handleSubmit = async () => {
    if (!actualUserId) {
      Alert.alert('Error', 'User ID not found. Please try logging in again.');
      return;
    }
    setLoading(true);

    try {
      const token = await AsyncStorage.getItem('userToken');

      const response = await fetch(`${API_URL}/users/preferences`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: parseInt(actualUserId),
          dietary_restrictions: selectedDiets,
          allergies: selectedAllergies,
          favorite_cuisines: selectedCuisines,
          favorite_ingredients: favoriteIngredients,
          disliked_ingredients: dislikedIngredients,
          max_calories: nutritionalLimits.maxCalories ? parseInt(nutritionalLimits.maxCalories) : null,
          min_fat: nutritionalLimits.minFat ? parseInt(nutritionalLimits.minFat) : null,
          min_carbs: nutritionalLimits.minCarbs ? parseInt(nutritionalLimits.minCarbs) : null,
          min_protein: nutritionalLimits.minProtein ? parseInt(nutritionalLimits.minProtein) : null,
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      Alert.alert('Success', 'Preferences updated successfully!');

      // Navigate back to profile instead of home
      router.back();

      try {
        console.log('📡 Calling personalized recipes API...');
        const recipesResponse = await fetch(`${API_URL}/recipes/personalized/${actualUserId}`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
        });

        if (recipesResponse.ok) {
          const recipesData = await recipesResponse.json();
          console.log('✅ Personalized recipes generated:', recipesData);
          console.log(`📊 Generated ${recipesData.count || recipesData.length} recipes`);
        } else {
          console.error('❌ Failed to generate recipes:', await recipesResponse.text());
        }
      } catch (recipeError) {
        console.error('❌ Error generating recipes:', recipeError);
      }

      // Navigate to recipes page - user is already in auth context
      console.log('🚀 Navigating to recipes page...');
      router.push('/home');

    } catch (error) {
      console.error('Error saving preferences:', error);
      Alert.alert(
        'Error',
        'Failed to save preferences. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Validate form before submission
  const isFormValid = () => {
    // Add validation logic as needed
    return true;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ChevronLeft color="#111827" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dietary Preferences</Text>
        <View style={{ width: 24 }} />
      </View>

      {initialLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0a7ea4" />
          <Text style={styles.loadingText}>Loading preferences...</Text>
        </View>
      ) : (
        <View style={styles.formContainer}>
          <Text style={styles.subtitle}>Tell us about your dietary preferences</Text>

          {/* Dietary Restrictions */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Dietary Restrictions</Text>
            <View style={styles.checkboxContainer}>
              {dietOptions.map((diet) => (
                <TouchableOpacity
                  key={diet}
                  style={styles.checkboxItem}
                  onPress={() => toggleDiet(diet)}
                >
                  <View style={[
                    styles.checkbox,
                    selectedDiets.includes(diet) && styles.checkboxChecked
                  ]}>
                    {selectedDiets.includes(diet) && (
                      <Text style={styles.checkmark}>✓</Text>
                    )}
                  </View>
                  <Text style={styles.checkboxLabel}>{diet}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Allergies */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Allergies</Text>
            <View style={styles.checkboxContainer}>
              {allergyOptions.map((allergy) => (
                <TouchableOpacity
                  key={allergy}
                  style={styles.checkboxItem}
                  onPress={() => toggleAllergy(allergy)}
                >
                  <View style={[
                    styles.checkbox,
                    selectedAllergies.includes(allergy) && styles.checkboxChecked
                  ]}>
                    {selectedAllergies.includes(allergy) && (
                      <Text style={styles.checkmark}>✓</Text>
                    )}
                  </View>
                  <Text style={styles.checkboxLabel}>{allergy}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Favorite Cuisine - Temporarily Disabled */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Favorite Cuisine</Text>
            <View style={styles.autocompleteContainer}>
              <TextInput
                style={styles.tagInput}
                placeholder="Type to search cuisines..."
                placeholderTextColor="#999"
                value={currentCuisine}
                onChangeText={handleCuisineChange}
                onFocus={() => setShowCuisineDropdown(currentCuisine.length > 0)}
                onSubmitEditing={handleCuisineSubmit}
                returnKeyType="done"
              />
              {showCuisineDropdown && filteredCuisines.length > 0 && (
                <View style={styles.dropdown}>
                  <ScrollView style={styles.dropdownScroll} nestedScrollEnabled={true}>
                    {filteredCuisines.map((cuisine, index) => (
                      <TouchableOpacity
                        key={index}
                        style={styles.dropdownItem}
                        onPress={() => addCuisine(cuisine)}
                      >
                        <Text style={styles.dropdownItemText}>{cuisine}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
            {selectedCuisines.length > 0 && (
              <View style={styles.tagsContainer}>
                {selectedCuisines.map((cuisine, index) => (
                  <View key={index} style={styles.tag}>
                    <Text style={styles.tagText}>{cuisine}</Text>
                    <TouchableOpacity onPress={() => removeCuisine(cuisine)}>
                      <Text style={styles.tagRemove}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Favorite Ingredients */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Favorite Ingredients</Text>
            <View style={styles.tagInputContainer}>
              <TextInput
                style={styles.tagInput}
                placeholder="Type an ingredient and press Add"
                value={currentFavorite}
                onChangeText={setCurrentFavorite}
                onSubmitEditing={addFavorite}
                returnKeyType="done"
              />
              <TouchableOpacity
                style={styles.addButton}
                onPress={addFavorite}
              >
                <Text style={styles.addButtonText}>Add</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.tagsContainer}>
              {favoriteIngredients.map((ingredient, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{ingredient}</Text>
                  <TouchableOpacity onPress={() => removeFavorite(ingredient)}>
                    <Text style={styles.tagRemove}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>

          {/* Disliked Ingredients */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Disliked Ingredients</Text>
            <View style={styles.tagInputContainer}>
              <TextInput
                style={styles.tagInput}
                placeholder="Type an ingredient and press Add"
                value={currentDisliked}
                onChangeText={setCurrentDisliked}
                onSubmitEditing={addDisliked}
                returnKeyType="done"
              />
              <TouchableOpacity
                style={styles.addButton}
                onPress={addDisliked}
              >
                <Text style={styles.addButtonText}>Add</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.tagsContainer}>
              {dislikedIngredients.map((ingredient, index) => (
                <View key={index} style={styles.tag}>
                  <Text style={styles.tagText}>{ingredient}</Text>
                  <TouchableOpacity onPress={() => removeDisliked(ingredient)}>
                    <Text style={styles.tagRemove}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>

          {/* Nutritional Limits */}
          <Text style={styles.sectionTitle}>Nutritional Limits (Optional)</Text>

          <View style={styles.row}>
            <View style={styles.halfInputGroup}>
              <Text style={styles.label}>Max Calories</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 500"
                value={nutritionalLimits.maxCalories}
                onChangeText={(text) => updateNutritionalLimit('maxCalories', text)}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.halfInputGroup}>
              <Text style={styles.label}>Min Fat (g)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 25"
                value={nutritionalLimits.minFat}
                onChangeText={(text) => updateNutritionalLimit('minFat', text)}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.halfInputGroup}>
              <Text style={styles.label}>Min Carbs (g)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 50"
                value={nutritionalLimits.minCarbs}
                onChangeText={(text) => updateNutritionalLimit('minCarbs', text)}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.halfInputGroup}>
              <Text style={styles.label}>Min Protein (g)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 30"
                value={nutritionalLimits.minProtein}
                onChangeText={(text) => updateNutritionalLimit('minProtein', text)}
                keyboardType="numeric"
              />
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.button,
              (!isFormValid() || loading) && styles.buttonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!isFormValid() || loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Save Preferences</Text>
            )}
          </TouchableOpacity>

          {/* Info Text */}
          <Text style={styles.infoText}>
            Pocket Pantry
          </Text>
        </View>
      )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 16 : 12,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    marginBottom: 0,
  },
  backButton: {
    padding: 8,
    zIndex: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  formContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 12,
  },
  inputGroup: {
    marginBottom: 20,
  },
  halfInputGroup: {
    flex: 1,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  button: {
    backgroundColor: '#0a7ea4',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  infoText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    marginTop: 16,
    fontStyle: 'italic',
  },
  checkboxContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  checkboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    minWidth: '45%',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#0a7ea4',
    borderRadius: 4,
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  checkboxChecked: {
    backgroundColor: '#0a7ea4',
  },
  checkmark: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  checkboxLabel: {
    fontSize: 15,
    color: '#333',
  },
  tagInputContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tagInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  addButton: {
    backgroundColor: '#0a7ea4',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    borderRadius: 16,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 8,
    gap: 6,
  },
  tagText: {
    fontSize: 14,
    color: '#0a7ea4',
    fontWeight: '500',
  },
  tagRemove: {
    fontSize: 20,
    color: '#0a7ea4',
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
  autocompleteContainer: {
    position: 'relative',
    zIndex: 1000,
  },
  dropdown: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    maxHeight: 250,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
    zIndex: 1001,
  },
  dropdownScroll: {
    maxHeight: 250,
  },
  dropdownItem: {
    backgroundColor: '#fff',
    padding: 16,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
    marginHorizontal: 4,
  },
  dropdownItemText: {
    fontSize: 18,
    color: '#333',
    fontWeight: '500',
  },
});