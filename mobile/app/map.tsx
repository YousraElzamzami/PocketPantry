import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity, Platform, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Callout, PROVIDER_GOOGLE } from 'react-native-maps'; 
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { ArrowLeft, Navigation } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';

import { API_URL } from '../src/services/api'; 

interface FoodBank {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
  rating?: number;
  is_open?: boolean;
}

export default function MapScreen() {
  const router = useRouter();
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [foodBanks, setFoodBanks] = useState<FoodBank[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert("Permission Denied", "We need location access to find food banks.");
        setLoading(false);
        return;
      }

      let userLocation = await Location.getCurrentPositionAsync({});
      setLocation(userLocation);
      fetchFoodBanks(userLocation.coords.latitude, userLocation.coords.longitude);
    })();
  }, []);

  const fetchFoodBanks = async (lat: number, lng: number) => {
    try {
      const response = await fetch(`${API_URL}/foodbanks/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          radius: 10000
        })
      });

      const data = await response.json();
      if (response.ok) {
        setFoodBanks(data.results);
        if (data.results.length === 0) Alert.alert("No Results", "No food banks found nearby.");
      } else {
        Alert.alert("Error", "Could not fetch data.");
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Network Error", "Is backend running?");
    } finally {
      setLoading(false);
    }
  };

    const openInMaps = (bank: FoodBank) => {
    const scheme = Platform.select({
      ios: 'maps:0,0?q=',
      android: 'geo:0,0?q='
    });
    const latLng = `${bank.latitude},${bank.longitude}`;
    const label = encodeURIComponent(bank.name);
    const url = Platform.select({
      ios: `${scheme}${label}@${latLng}`,
      android: `${scheme}${latLng}(${label})`
    });
 
    Linking.openURL(url!).catch(() => {
      Alert.alert("Error", "Unable to open Maps app");
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft color="#1F2937" size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nearby Food Banks</Text>
      </View>

      {loading || !location ? (
        <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={{marginTop: 10}}>Locating you...</Text>
        </View>
      ) : (
        <MapView
          style={styles.map}
          provider={PROVIDER_GOOGLE} // Forces Google Maps styling
          initialRegion={{
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            latitudeDelta: 0.0922,
            longitudeDelta: 0.0421,
          }}
          showsUserLocation={true}
        >
            {foodBanks.map((bank) => (
                <Marker
                    key={bank.id}
                    coordinate={{
                        latitude: bank.latitude,
                        longitude: bank.longitude
                    }}
                    title={bank.name}
                    pinColor="red"
                >
                    <Callout onPress={() => openInMaps(bank)}>
                        <View style={styles.callout}>
                            <Text style={styles.calloutTitle}>{bank.name}</Text>
                            
                            <View style={{flexDirection: 'row', alignItems: 'center', marginTop: 2}}>
                                <Text style={styles.calloutAddress}>{bank.address}</Text>
                            </View>
                            
                            {/* Visual Hint to Tap */}
                            <Text style={{fontSize: 10, color: '#059669', marginTop: 4, fontStyle: 'italic'}}>
                                (Tap to Open in Maps)
                            </Text>

                            {bank.rating && <Text style={{marginTop:2}}>⭐ {bank.rating} / 5</Text>}
                            
                            {bank.is_open !== undefined && (
                                <Text style={{
                                    color: bank.is_open ? 'green' : 'red', 
                                    fontWeight: 'bold',
                                    marginTop: 4
                                }}>
                                    {bank.is_open ? "Open Now" : "Closed"}
                                </Text>
                            )}
                        </View>
                    </Callout>
                </Marker>
            ))}
        </MapView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    position: 'absolute', top: 60, left: 20, right: 20, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    padding: 12, borderRadius: 12, elevation: 5,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4
  },
  backButton: { marginRight: 12 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#1F2937' },
  map: { width: '100%', height: '100%' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  callout: { width: 220, padding: 5 },
  calloutTitle: { fontWeight: 'bold', marginBottom: 5 },
  calloutAddress: { fontSize: 12, color: '#666' }
});