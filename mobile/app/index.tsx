import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

export default function Index() {
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();

  const handleSearch = () => {
    if (searchQuery.trim()) {
      router.push(`/results?query=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recipe Search</Text>
      <Text style={styles.subtitle}>Find delicious recipes</Text>
      
      <TextInput
        style={styles.input}
        placeholder="Search for a recipe (e.g., pasta, chicken, salad)"
        value={searchQuery}
        onChangeText={setSearchQuery}
        onSubmitEditing={handleSearch}
        returnKeyType="search"
      />
      
      <TouchableOpacity 
        style={styles.button}
        onPress={handleSearch}
        disabled={!searchQuery.trim()}
      >
        <Text style={styles.buttonText}>Search Recipes</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 50,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  recipeCard: {
    backgroundColor: '#f0f0f0',
    padding: 15,
    marginVertical: 8,
    borderRadius: 8,
    width: '100%',
  },
  recipeName: {
    fontSize: 18,
    fontWeight: '600',
  },
  error: {
    fontSize: 16,
    color: 'red',
  },
});
