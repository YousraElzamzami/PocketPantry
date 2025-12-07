import React, { useState } from 'react';
import { useRef } from 'react';
import { View, Text, StyleSheet, Button, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera'; 
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { API_URL } from '../src/services/api';



export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  // 🔒 THE INSTANT LOCK
  const isProcessing = useRef(false);

  if (!permission) return <View />;

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={{ textAlign: 'center', marginBottom: 20, color: 'white' }}>
            We need camera access to scan barcodes
        </Text>
        <Button onPress={requestPermission} title="Grant Permission" />
      </View>
    );
  }

  const handleBarCodeScanned = async ({ type, data }: { type: string; data: string }) => {
    // 🛑 STOP IMMEDIATELY if we are already doing something
    if (isProcessing.current) return;
    
    isProcessing.current = true; // Lock it instantly
    setLoading(true);

    console.log("📸 Scanned:", data); // Debug log

    try {
      const response = await fetch(`${API_URL}/scanner/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upc: data })
      });

      const product = await response.json();
      console.log("✅ Product found:", product);

      if (response.ok) {
        // Success!
        if (router.canGoBack()) router.dismiss();
        
        router.replace({
            pathname: "/home", 
            params: { 
                scannedName: product.name,
                scannedCategory: product.category 
            }
        });
      } else {
        // Not Found
        Alert.alert(
            "Item Not Found", 
            "We couldn't find this barcode. Try adding it manually.", 
            [
                { 
                    text: "Add Manually", 
                    onPress: () => {
                        if (router.canGoBack()) router.back();
                        else router.replace('/home');
                    } 
                },
                { 
                    text: "Scan Again", 
                    onPress: () => {
                        // Wait 1 second, then unlock
                        setTimeout(() => {
                            isProcessing.current = false;
                            setLoading(false);
                        }, 1000);
                    } 
                }
            ]
        );
      }
    } catch (error) {
      console.error("Scanner Error:", error);
      Alert.alert("Connection Error", "Could not connect to server.", [
          { 
            text: "OK", 
            onPress: () => {
               // Unlock so they can try again or leave
               isProcessing.current = false; 
               setLoading(false); 
            }
          }
      ]);
    } 
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        onBarcodeScanned={handleBarCodeScanned} // Pass the function directly
        barcodeScannerSettings={{
          barcodeTypes: ["ean13", "upc_e", "upc_a"],
        }}
      />
      
      <View style={styles.overlay}>
        <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
                <X color="white" size={24} />
            </TouchableOpacity>
        </View>
        
        <View style={styles.scanBox}>
            {/* Visual Corners (Optional - keeping your style) */}
            <View style={{...styles.corner, top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4}} />
            <View style={{...styles.corner, top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4}} />
            <View style={{...styles.corner, bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4}} />
            <View style={{...styles.corner, bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4}} />
        </View>
        <Text style={styles.text}>Align barcode within frame</Text>

        {loading && (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#059669" />
                <Text style={styles.loadingText}>Searching Database...</Text>
            </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'black' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { position: 'absolute', top: 60, left: 20, zIndex: 10 },
  closeButton: { padding: 8, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20 },
  scanBox: { width: 280, height: 280, position: 'relative', marginBottom: 20 },
  text: { color: 'white', fontSize: 16, opacity: 0.8, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.5)', padding: 8, borderRadius: 8 },
  loadingContainer: { marginTop: 20, alignItems: 'center' },
  loadingText: { color: 'white', marginTop: 10 },
  corner: { position: 'absolute', width: 40, height: 40, borderColor: '#059669' },
});