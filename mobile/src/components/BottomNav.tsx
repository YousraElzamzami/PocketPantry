import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Home, Package, ChefHat, User, Plus } from 'lucide-react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QuickActionModal from './QuickActionModal'; 

export default function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [showQuickActions, setShowQuickActions] = useState(false);

  const isActive = (route: string) => pathname === route;

  const handleScanBarcode = () => {
    setShowQuickActions(false);
    router.push('/scanner');
  };

  const handleScanReceipt = () => {
    setShowQuickActions(false);
    router.push('/receipts' as any);
  };

  const handleManualAdd = () => {
    setShowQuickActions(false);
    // Navigate to home with parameter to trigger add modal
    router.push('/home?openAddModal=true');
  };

  return (
    // So the orientation adjusts based on the device
    <View style={[
    styles.bottomNav,
    {
      paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 12) : 25, 
    },
  ]}>
      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/home')}>
        <Home color={isActive('/home') ? '#059669' : '#9CA3AF'} size={24} />
        <Text style={[styles.navText, isActive('/home') && styles.activeText]}>Home</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/pantry')}>
        <Package color={isActive('/pantry') ? '#059669' : '#9CA3AF'} size={24} />
        <Text style={[styles.navText, isActive('/pantry') && styles.activeText]}>Pantry</Text>
      </TouchableOpacity>

      {/* Centered Plus Button */}
      <TouchableOpacity 
        style={styles.plusButton} 
        onPress={() => setShowQuickActions(true)}
      >
        <Plus color="#FFFFFF" size={28} strokeWidth={2.5} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/recipes')}>
        <ChefHat color={isActive('/recipes') ? '#059669' : '#9CA3AF'} size={24} />
        <Text style={[styles.navText, isActive('/recipes') && styles.activeText]}>Recipes</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/profile')}>
        <User color={isActive('/profile') ? '#059669' : '#9CA3AF'} size={24} />
        <Text style={[styles.navText, isActive('/profile') && styles.activeText]}>Profile</Text>
      </TouchableOpacity>
      
      <QuickActionModal
        visible={showQuickActions}
        onClose={() => setShowQuickActions(false)}
        onScanBarcode={handleScanBarcode}
        onScanReceipt={handleScanReceipt}
        onManualAdd={handleManualAdd}
      />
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
  navText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  activeText: {
    color: '#059669',
    fontWeight: '600',
  },
  centerButton: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
  },
  plusButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
});