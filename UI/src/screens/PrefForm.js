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
} from 'react-native';

// TODO: Replace with actual API URL from your api.js service
const API_URL = "http://10.3.58.88:8000";

export default function PrefForm({ navigation, route }) {
  const { user_id } = route.params;
  // Dietary restrictions options
  const dietOptions = [
    'Vegetarian',
    'Vegan',
    'Gluten-Free',
    'Dairy-Free',
    'Keto',
    'Paleo',
    'Pescatarian',
    'Halal',
    'Kosher',
  ];

  // Allergy options
  const allergyOptions = [
    'Peanuts',
    'Tree Nuts',
    'Dairy',
    'Eggs',
    'Soy',
    'Wheat',
    'Fish',
    'Shellfish',
    'Sesame',
  ];

  // Form state
  const [selectedDiets, setSelectedDiets] = useState([]);
  const [selectedAllergies, setSelectedAllergies] = useState([]);
  const [favoriteCuisines, setFavoriteCuisines] = useState([]);
  const [dislikedIngredients, setDislikedIngredients] = useState([]);
  const [currentCuisine, setCurrentCuisine] = useState('');
  const [currentDisliked, setCurrentDisliked] = useState('');
  const [nutritionalLimits, setNutritionalLimits] = useState({
    maxCalories: '',
    maxFat: '',
    maxCarbs: '',
    maxProtein: '',
  });

  const [loading, setLoading] = useState(false);

  // Toggle diet selection
  const toggleDiet = (diet) => {
    setSelectedDiets(prev => 
      prev.includes(diet) 
        ? prev.filter(d => d !== diet)
        : [...prev, diet]
    );
  };

  // Toggle allergy selection
  const toggleAllergy = (allergy) => {
    setSelectedAllergies(prev => 
      prev.includes(allergy)
        ? prev.filter(a => a !== allergy)
        : [...prev, allergy]
    );
  };

  // Add favorite cuisine
  const addCuisine = () => {
    if (currentCuisine.trim() && !favoriteCuisines.includes(currentCuisine.trim())) {
      setFavoriteCuisines([...favoriteCuisines, currentCuisine.trim()]);
      setCurrentCuisine('');
    }
  };

  // Remove favorite cuisine
  const removeCuisine = (cuisine) => {
    setFavoriteCuisines(favoriteCuisines.filter(i => i !== cuisine));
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
    setLoading(true);

    try {
      console.log('=== SUBMITTING PREFERENCES ===');
      const preferencesData = {
        user_id,
        dietary_restrictions: selectedDiets,
        allergies: selectedAllergies,
        favorite_cuisines: favoriteCuisines,
        disliked_ingredients: dislikedIngredients,
        max_calories: nutritionalLimits.maxCalories ? parseInt(nutritionalLimits.maxCalories) : null,
        max_fat: nutritionalLimits.maxFat ? parseInt(nutritionalLimits.maxFat) : null,
        max_carbs: nutritionalLimits.maxCarbs ? parseInt(nutritionalLimits.maxCarbs) : null,
        max_protein: nutritionalLimits.maxProtein ? parseInt(nutritionalLimits.maxProtein) : null,
      };
      
      console.log('Preferences data:', JSON.stringify(preferencesData, null, 2));
      console.log('Sending to:', `${API_URL}/users/preferences`);

      const response = await fetch(`${API_URL}/users/preferences`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(preferencesData),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('Preferences saved:', data);
      
      Alert.alert('Success', 'Your preferences have been saved!');
      
      // TODO: Navigate to another screen or update app state
      //navigation.navigate("Home");
      //replace ensures they can't fill the form again (at least post onboarding)
      navigation.replace("Home");
      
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
    <ScrollView style={styles.container}>
      <View style={styles.formContainer}>
        <Text style={styles.title}>User Preferences</Text>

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

        {/* Favorite Cuisines */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Favorite Cuisines</Text>
          <View style={styles.tagInputContainer}>
            <TextInput
              style={styles.tagInput}
              placeholder="Type a cuisine and press Add"
              value={currentCuisine}
              onChangeText={setCurrentCuisine}
              onSubmitEditing={addCuisine}
              returnKeyType="done"
            />
            <TouchableOpacity 
              style={styles.addButton}
              onPress={addCuisine}
            >
              <Text style={styles.addButtonText}>Add</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.tagsContainer}>
            {favoriteCuisines.map((cuisine, index) => (
              <View key={index} style={styles.tag}>
                <Text style={styles.tagText}>{cuisine}</Text>
                <TouchableOpacity onPress={() => removeCuisine(cuisine)}>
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
            <Text style={styles.label}>Max Fat (g)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 25"
              value={nutritionalLimits.maxFat}
              onChangeText={(text) => updateNutritionalLimit('maxFat', text)}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.halfInputGroup}>
            <Text style={styles.label}>Max Carbs (g)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 50"
              value={nutritionalLimits.maxCarbs}
              onChangeText={(text) => updateNutritionalLimit('maxCarbs', text)}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.halfInputGroup}>
            <Text style={styles.label}>Max Protein (g)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 30"
              value={nutritionalLimits.maxProtein}
              onChangeText={(text) => updateNutritionalLimit('maxProtein', text)}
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
          Note: Database and authentication connections are placeholders.
          Backend endpoint needs to be implemented.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  formContainer: {
    padding: 20,
  },
  title: {
    fontSize: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    marginTop: 15,
    marginBottom: 10,
  },
  inputGroup: {
    marginBottom: 15,
  },
  halfInputGroup: {
    flex: 1,
    marginBottom: 15,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  label: {
    fontSize: 14,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 8,
  },
  button: {
    padding: 15,
    borderWidth: 1,
    borderColor: '#000',
    alignItems: 'center',
    marginTop: 20,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 16,
  },
  infoText: {
    fontSize: 10,
    marginTop: 10,
  },
  checkboxContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  checkboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
    marginRight: 10,
    minWidth: '45%',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: '#000',
    marginRight: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#000',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
  },
  checkboxLabel: {
    fontSize: 14,
  },
  tagInputContainer: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 10,
  },
  tagInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#000',
    padding: 8,
  },
  addButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#000',
    justifyContent: 'center',
  },
  addButtonText: {
    fontSize: 14,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#000',
    padding: 5,
  },
  tagText: {
    fontSize: 12,
  },
  tagRemove: {
    fontSize: 16,
    marginLeft: 5,
  },
});