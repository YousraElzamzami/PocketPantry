import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Home, Package, ChefHat, User } from 'lucide-react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; 

export default function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const isActive = (route: string) => pathname === route;

  return (
    // So the orientation adjusts based on the device
    <View style={[
    styles.bottomNav,
    {
      paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 12) : 25, 
    },
  ]}>
      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/home')}>
        <View style={isActive('/home') ? styles.navIconActive : styles.navIconInactive}>
          <Home color={isActive('/home') ? '#059669' : '#9CA3AF'} size={20} />
        </View>
        <Text style={isActive('/home') ? styles.navTextActive : styles.navTextInactive}>Home</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem}
        onPress={() => router.replace('/pantry')} >
        <View style={isActive('/pantry') ? styles.navIconActive : styles.navIconInactive}>
          <Package color={isActive('/pantry') ? '#059669' : '#9CA3AF'} size={20} />
        </View>
        <Text style={isActive('/pantry') ? styles.navTextActive : styles.navTextInactive}>
          My Pantry
        </Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/recipes')}>
        <View style={isActive('/recipes') ? styles.navIconActive : styles.navIconInactive}>
          <ChefHat color={isActive('/recipes') ? '#059669' : '#9CA3AF'} size={20} />
        </View>
        <Text style={isActive('/recipes') ? styles.navTextActive : styles.navTextInactive}>Recipes</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/profile')}>
        <View style={isActive('/profile') ? styles.navIconActive : styles.navIconInactive}>
          <User color={isActive('/profile') ? '#059669' : '#9CA3AF'} size={20} />
        </View>
        <Text style={isActive('/profile') ? styles.navTextActive : styles.navTextInactive}>Profile</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  navIconActive: {
    width: 40,
    height: 40,
    backgroundColor: '#D1FAE5',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconInactive: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextActive: {
    fontSize: 11,
    fontWeight: '500',
    color: '#059669',
  },
  navTextInactive: {
    fontSize: 11,
    fontWeight: '500',
    color: '#9CA3AF',
  },
});