import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface StatsCardProps {
  itemCount: number;
  expiringCount: number;
}

export default function StatsCard({ itemCount, expiringCount }: StatsCardProps) {
  return (
    <View style={styles.statsCard}>
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{itemCount}</Text>
          <Text style={styles.statLabel}>Items Stored</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statNumber, styles.statOrange]}>{expiringCount}</Text>
          <Text style={styles.statLabel}>Expiring Soon</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#059669',
  },
  statOrange: {
    color: '#F97316',
  },
  statLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
});