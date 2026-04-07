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
    <View
      style={[
        styles.bottomNav,
        {
          paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 12) : 25, 
        },
      ]}
    >
      <View style={styles.navRow}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/home')}>
          <Home color={isActive('/home') ? '#059669' : '#9CA3AF'} size={24} />
          <Text style={[styles.navText, isActive('/home') && styles.activeText]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/pantry')}>
          <Package color={isActive('/pantry') ? '#059669' : '#9CA3AF'} size={24} />
          <Text style={[styles.navText, isActive('/pantry') && styles.activeText]}>Pantry</Text>
        </TouchableOpacity>

        <View style={styles.centerSlot} />

        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/recipes')}>
          <ChefHat color={isActive('/recipes') ? '#059669' : '#9CA3AF'} size={24} />
          <Text style={[styles.navText, isActive('/recipes') && styles.activeText]}>Recipes</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/profile')}>
          <User color={isActive('/profile') ? '#059669' : '#9CA3AF'} size={24} />
          <Text style={[styles.navText, isActive('/profile') && styles.activeText]}>Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Centered Plus Button */}
      <TouchableOpacity 
        style={styles.plusButtonShell}
        onPress={() => setShowQuickActions(true)}
        activeOpacity={0.9}
      >
        <View style={styles.plusButton}>
          <Plus color="#FFFFFF" size={34} strokeWidth={2.35} />
        </View>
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

const BUTTON_SIZE = 64;
const SHELL_SIZE = 72;

const styles = StyleSheet.create({
  bottomNav: {
    position: 'relative',
    overflow: 'visible',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 12,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 6,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 4,
    minHeight: 54,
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
  centerSlot: {
    flex: 1,
  },
  plusButtonShell: {
    position: 'absolute',
    top: -18,
    left: '50%',
    width: SHELL_SIZE,
    height: SHELL_SIZE,
    marginLeft: -(SHELL_SIZE / 2) + 6,
    borderRadius: SHELL_SIZE / 2,
    backgroundColor: '#F4FBF8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 12,
    zIndex: 30,
  },
  plusButton: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#D1FAE5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 10,
  },
});