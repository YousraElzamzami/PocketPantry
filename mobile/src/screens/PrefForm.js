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
import { useLocalSearchParams, useRouter } from 'expo-router';

// TODO: Replace with actual API URL from your api.js service
const API_URL = 'http://10.3.58.88:8000';

export default function PrefForm() {
  // Get userId from route params
  const { userId } = useLocalSearchParams();
  const router = useRouter();
  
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

  // Form state
  const [selectedDiets, setSelectedDiets] = useState([]);
  const [selectedAllergies, setSelectedAllergies] = useState([]);
  const [favoriteIngredients, setFavoriteIngredients] = useState([]);
  const [dislikedIngredients, setDislikedIngredients] = useState([]);
  const [currentFavorite, setCurrentFavorite] = useState('');
  const [currentDisliked, setCurrentDisliked] = useState('');
  const [nutritionalLimits, setNutritionalLimits] = useState({
    minCalories: '',
    minFat: '',
    minCarbs: '',
    minProtein: '',
  });

  const [loading, setLoading] = useState(false);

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
    setLoading(true);

    try {
      // const token = await SecureStore.getItemAsync('userToken');
      const token = 'placeholder-auth-token';

      
      const response = await fetch(`${API_URL}/users/preferences`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          // TODO: Add actual authentication header
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          user_id: parseInt(userId),
          dietary_restrictions: selectedDiets,
          allergies: selectedAllergies,
          favorite_ingredients: favoriteIngredients,
          disliked_ingredients: dislikedIngredients,
          min_calories: nutritionalLimits.minCalories ? parseInt(nutritionalLimits.minCalories) : null,
          min_fat: nutritionalLimits.minFat ? parseInt(nutritionalLimits.minFat) : null,
          min_carbs: nutritionalLimits.minCarbs ? parseInt(nutritionalLimits.minCarbs) : null,
          min_protein: nutritionalLimits.minProtein ? parseInt(nutritionalLimits.minProtein) : null,
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('\n' + '='.repeat(50));
      console.log('PREFERENCES SAVED SUCCESSFULLY');
      console.log('='.repeat(50));
      console.log('Response from backend:', JSON.stringify(data, null, 2));
      console.log('='.repeat(50) + '\n');
      
      // Navigate to home page - recipes will be loaded when user navigates there
      router.replace('/home');
      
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
        <Text style={styles.title}>User {userId}'s Preferences</Text>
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
              value={nutritionalLimits.minCalories}
              onChangeText={(text) => updateNutritionalLimit('minCalories', text)}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
});