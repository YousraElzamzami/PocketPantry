import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Camera, Plus } from 'lucide-react-native';

interface ActionButtonsProps {
  onScanPress: () => void;
  onAddManuallyPress: () => void;
}

export default function ActionButtons({ onScanPress, onAddManuallyPress }: ActionButtonsProps) {
  return (
    <View style={styles.actionButtons}>
      <TouchableOpacity style={styles.primaryButton} onPress={onScanPress}>
        <Camera color="#FFFFFF" size={32} />
        <Text style={styles.primaryButtonText}>Scan Item</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.secondaryButton} onPress={onAddManuallyPress}>
        <Plus color="#059669" size={32} />
        <Text style={styles.secondaryButtonText}>Add Manually</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  actionButtons: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  secondaryButtonText: {
    color: '#059669',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
});