import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Camera, Image as ImageIcon, Check, X, ArrowLeft, Trash2 } from 'lucide-react-native';
import { API_URL } from '../src/services/api'; // Make sure this path matches your project
import { useAuth } from '../src/contexts/AuthContext'; // Make sure this path matches

interface ReceiptItem {
  original_name: string;
  suggested_name: string;
  status: 'exact' | 'match' | 'new';
}

export default function ReceiptScreen() {
  const router = useRouter();
  const { user, token } = useAuth() as any; 
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const handleRemoveItem = (indexToRemove: number) => {
    setItems(prevItems => prevItems.filter((_, index) => index !== indexToRemove));
  };

  // 1. Pick Image (Gallery/Screenshot)
  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], // Use array syntax for newer versions
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      processImage(result.assets[0].uri);
    }
  };

  // 2. Take Photo (Camera)
  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Camera access is required to take photos of receipts.");
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      processImage(result.assets[0].uri);
    }
  };

  // 3. Send to Backend
  const processImage = async (uri: string) => {
    setSelectedImage(uri);
    setLoading(true);
    setItems([]); // Clear previous results

    const formData = new FormData();
    // @ts-ignore - React Native FormData expects this specific object structure
    formData.append('file', {
      uri: uri,
      name: 'receipt.jpg',
      type: 'image/jpeg',
    });

    try {
      console.log("📤 Sending image to Gemini...");
      const response = await fetch(`${API_URL}/receipts/parse`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data = await response.json();
      console.log("📥 Gemini response:", data);
      
      setItems(data);
      if (data.length === 0) {
        Alert.alert("No Items", "Gemini couldn't find any food items in this image.");
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to analyze receipt. Check backend logs.");
    } finally {
      setLoading(false);
    }
  };

  // 4. Add Items to Pantry
  const handleAddAll = async () => {
    if (!user) return;
    
    if (loading) return;
    // Safely get the auth token
    const authToken = token || user?.token || "";
    
    setLoadingText("Preparing to save items...");
    setLoading(true);

    try {
      let successCount = 0;
      let count = 1;

      // Use a sequential loop instead of Promise.all to avoid overloading Gemini API
      for (const item of items) {
        const itemName = item.suggested_name || item.original_name;
        let aiGuessedDate = null;

        // Update UI so the user knows what's happening
        setLoadingText(`Adding ${count} of ${items.length}:\nCalculating expiration for ${itemName}...`);

        // STEP A: Ask AI Expiration Guesser
        if (authToken) {
            try {
                const expRes = await fetch(`${API_URL}/pantry/expiration/recommend`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${authToken}`
                    },
                    body: JSON.stringify({ name: itemName, category: "Other" })
                });

                if (expRes.ok) {
                    const expData = await expRes.json();
                    if (expData.suggested_date) {
                        aiGuessedDate = expData.suggested_date; 
                        console.log(`✨ AI guessed ${aiGuessedDate} for ${itemName}`);
                    }
                }
            } catch (aiError) {
                console.log(`⚠️ AI Expiration failed for ${itemName}, using default.`);
            }
        }

        // STEP B: Save to Database 
        try {
            const response = await fetch(`${API_URL}/pantry/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user.user_id,
                    item_name: itemName,
                    category: "Other", 
                    expiration_date: aiGuessedDate, // Passes the AI's date!
                    force_create: true // Skips the ambiguous modal
                })
            });

            const data = await response.json();
            if (response.ok && data.status === "success") {
                successCount++;
            }
        } catch (dbError) {
            console.error(`Database save failed for ${itemName}:`, dbError);
        }
        
        count++;
      } // End of loop
      
      Alert.alert("Success", `Added ${successCount} items to your pantry!`);
      router.back(); 

    } catch (error) {
      console.error("Bulk add fatal error:", error);
      Alert.alert("Error", "Network connection failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><ArrowLeft color="#000" /></TouchableOpacity>
        <Text style={styles.title}>Scan Receipt</Text>
        <View style={{width: 24}} /> 
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Buttons */}
        <View style={styles.buttonRow}>
            {/* Upload Button (For Screenshots/Online Receipts) */}
            <TouchableOpacity style={styles.actionBtn} onPress={pickImage}>
                <ImageIcon color="#fff" size={24} />
                <Text style={styles.btnText}>Upload File</Text>
            </TouchableOpacity>
            
            {/* Camera Button (For Physical Receipts) */}
            <TouchableOpacity style={[styles.actionBtn, {backgroundColor: '#059669'}]} onPress={takePhoto}>
                <Camera color="#fff" size={24} />
                <Text style={styles.btnText}>Take Photo</Text>
            </TouchableOpacity>
        </View>

        {/* Image Preview */}
        {selectedImage && (
            <Image source={{ uri: selectedImage }} style={styles.previewImage} />
        )}

        {/* Loading State */}
        {loading && (
            <View style={{marginTop: 20}}>
                <ActivityIndicator size="large" color="#059669" />
                <Text style={{textAlign: 'center', marginTop: 10, color: '#666', fontWeight: '500'}}>
                    {loadingText}
                </Text>
            </View>
        )}

        {/* Results List */}
        {items.length > 0 && (
            <View style={styles.resultsContainer}>
                <Text style={styles.sectionTitle}>Found {items.length} Items:</Text>
                {items.map((item, index) => (
                    <View key={index} style={styles.itemRow}>
                        <View style={{flex: 1}}>
                            <Text style={styles.itemName}>{item.suggested_name || item.original_name}</Text>
                            {/* If Gemini matched it to DB, show "Exact Match" or similar */}
                            <Text style={[styles.matchText, {color: item.status === 'new' ? '#6B7280' : '#059669'}]}>
                                {item.status === 'exact' ? 'Exact Match' : 
                                 item.status === 'match' ? ` Matched: ${item.original_name}` : 
                                 '🆕 New Item'}
                            </Text>
                        </View>
                        <TouchableOpacity 
                            onPress={() => handleRemoveItem(index)}
                            style={{ padding: 8, backgroundColor: '#FEE2E2', borderRadius: 8 }}
                        >
                            <Trash2 color="#EF4444" size={20} />
                        </TouchableOpacity>
                    </View>

                ))}

                <TouchableOpacity style={styles.addAllBtn} onPress={handleAddAll}>
                    <Text style={styles.addAllText}>Add All to Pantry</Text>
                </TouchableOpacity>
            </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, paddingTop: 60, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: 'bold', color: '#1F2937' },
  scroll: { padding: 20 },
  buttonRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 20 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#4B5563', padding: 15, borderRadius: 12, gap: 8 },
  btnText: { color: 'white', fontWeight: 'bold' },
  previewImage: { width: '100%', height: 300, borderRadius: 12, resizeMode: 'contain', marginBottom: 20, backgroundColor: '#e5e7eb' },
  resultsContainer: { backgroundColor: 'white', borderRadius: 12, padding: 15, marginBottom: 40 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, color: '#1F2937' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  itemName: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  matchText: { fontSize: 12, marginTop: 2, fontStyle: 'italic' },
  addAllBtn: { backgroundColor: '#059669', padding: 15, borderRadius: 10, marginTop: 20, alignItems: 'center' },
  addAllText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
});