import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  View,
  Platform,
} from 'react-native';

interface CookRecipeButtonProps {
  recipeTitle: string;
  onConfirm: () => void; // Function to execute the API call
  isLoading?: boolean;   // Optional: to disable button while processing
}

export default function CookRecipeButton({ 
  recipeTitle, 
  onConfirm,
  isLoading = false 
}: CookRecipeButtonProps) {

  const handlePress = () => {
    Alert.alert(
      "Cook this recipe?",
      `Are you sure? This will automatically remove the ingredients used in "${recipeTitle}" from your pantry inventory.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Cook & Update Pantry",
          onPress: onConfirm,
          style: "destructive", // Visual cue on iOS (red text)
        },
      ],
      { cancelable: true }
    );
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity 
        style={[styles.button, isLoading && styles.disabledButton]} 
        onPress={handlePress}
        disabled={isLoading}
        activeOpacity={0.8}
      >
        <Text style={styles.buttonText}>
          {isLoading ? 'Updating Pantry...' : '👨‍🍳 Cook This Recipe'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    // shadow for elevation
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  button: {
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    backgroundColor: '#A5D6A7', // Lighter green
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    // Handle font padding for different OS
    ...Platform.select({
      ios: { paddingBottom: 2 },
      android: { textAlignVertical: 'center' }
    }),
  },
});