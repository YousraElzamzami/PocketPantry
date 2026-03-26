import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { X, ChefHat, Trash2, AlertTriangle } from 'lucide-react-native';

interface ExpirationAlertBannerProps {
  message: string;
  onCookRecipe: () => void;
  onCleanUp: () => void;
  onDismiss: () => void;
}

export default function ExpirationAlertBanner({
  message,
  onCookRecipe,
  onCleanUp,
  onDismiss,
}: ExpirationAlertBannerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <AlertTriangle color="#DC2626" size={20} />
          <Text style={styles.title}>Expiration Alert</Text>
        </View>
        <TouchableOpacity onPress={onDismiss} style={styles.closeButton}>
          <X color="#991B1B" size={20} />
        </TouchableOpacity>
      </View>

      <Text style={styles.message}>{message}</Text>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[styles.actionButton, styles.cookButton]}
          onPress={onCookRecipe}
          activeOpacity={0.8}
        >
          <ChefHat color="#059669" size={18} />
          <Text style={styles.cookButtonText}>Cook Something</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.cleanButton]}
          onPress={onCleanUp}
          activeOpacity={0.8}
        >
          <Trash2 color="#DC2626" size={18} />
          <Text style={styles.cleanButtonText}>Clean Up</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#991B1B',
  },
  closeButton: {
    padding: 4,
  },
  message: {
    fontSize: 14,
    color: '#7F1D1D',
    lineHeight: 20,
    marginBottom: 12,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  cookButton: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#6EE7B7',
  },
  cookButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#059669',
  },
  cleanButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  cleanButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#DC2626',
  },
});
