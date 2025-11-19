import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

export default function Index() {
  const router = useRouter();

  const handlePreferencesPress = () => {
    // Generate random 8-digit number (10000000 to 99999999)
    const userId = Math.floor(Math.random() * 90000000) + 10000000;
    router.push(`/preferences?userId=${userId}`);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recipe App</Text>
      
      <TouchableOpacity
        style={styles.button}
        onPress={() => router.push('/search')}
      >
        <Text>Recipe Search</Text>
      </TouchableOpacity>
      
      <TouchableOpacity
        style={styles.button}
        onPress={handlePreferencesPress}
      >
        <Text>Simulate New User</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 24,
    marginBottom: 20,
  },
  button: {
    padding: 15,
    borderWidth: 1,
    borderColor: '#000',
    marginBottom: 10,
  },
});
