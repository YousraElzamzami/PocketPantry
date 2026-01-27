import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { TrendingDown } from 'lucide-react-native';
import { API_URL } from '../services/api';

type ImpactResponse = {
  items_saved: number;
};

export default function ImpactCard({ userId }: { userId: number }) {
  const [itemsSaved, setItemsSaved] = useState<number | null>(null);

  useEffect(() => {
    if (userId == null) return; // #scared 
    let cancelled = false;

    async function fetchImpact() {
      try {
        const url = `${API_URL}/pantry/impact/monthly/${userId}`;
        console.log('[ImpactCard] userId:', userId);
        console.log('[ImpactCard] fetching:', url);

        const res = await fetch(url);
        console.log('[ImpactCard] status:', res.status);

        const text = await res.text();
        console.log('[ImpactCard] raw body:', text);

        const data: ImpactResponse = JSON.parse(text);
        console.log('[ImpactCard] parsed:', data);

        if (!cancelled) setItemsSaved(data.items_saved ?? 0);
      } catch (e) {
        console.log('[ImpactCard] error:', e);
        if (!cancelled) setItemsSaved(0);
      }
    }

    fetchImpact();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <View style={styles.impactCard}>
      <View style={styles.impactHeader}>
        <TrendingDown color="#FFFFFF" size={24} />
        <Text style={styles.impactTitle}>Your Impact</Text>
      </View>

      {itemsSaved === null ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <View>
          <Text style={styles.impactText}>
            <Text style={styles.impactBold}>{itemsSaved} items</Text> saved from expiring 🔥 🌱
          </Text>
          <Text style={styles.impactSubtle}>Keep it up!</Text>
        </View>
      )}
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
    opacity: 0.9,
  },
  impactBold: {
    fontWeight: 'bold',
  },
  impactSubtle: {
    marginTop: 4,
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
  },
});
