import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TrendingDown } from 'lucide-react-native';

export default function ImpactCard() {
  return (
    <View style={styles.impactCard}>
      <View style={styles.impactHeader}>
        <TrendingDown color="#FFFFFF" size={24} />
        <Text style={styles.impactTitle}>Your Impact</Text>
      </View>
      <Text style={styles.impactText}>
        You've prevented <Text style={styles.impactBold}>12 items</Text> from going to waste this month!
      </Text>
      <View style={styles.impactStats}>
        <Text style={styles.impactStatsText}>
          That's <Text style={styles.impactBold}>8.5 lbs</Text> of food saved 🌱
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  impactCard: {
    backgroundColor: '#2563EB',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  impactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  impactTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  impactText: {
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 12,
    opacity: 0.9,
  },
  impactBold: {
    fontWeight: 'bold',
  },
  impactStats: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
  },
  impactStatsText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
});