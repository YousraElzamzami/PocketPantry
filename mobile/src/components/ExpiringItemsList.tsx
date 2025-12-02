import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Clock } from 'lucide-react-native';
import { useRouter } from 'expo-router';

interface Item {
  id: number;
  name: string;
  category: string;
  daysLeft: number;
}

interface ExpiringItemsListProps {
  items: Item[];
  onDeleteItem: (id: number) => void;
}

export default function ExpiringItemsList({ items, onDeleteItem }: ExpiringItemsListProps) {
  const router = useRouter();

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleContainer}>
          <Clock color="#F97316" size={20} />
          <Text style={styles.sectionTitle}>Expiring Soon</Text>
        </View>

        <TouchableOpacity onPress={() => router.push("/pantry")}>
          <Text style={styles.viewAllButton}>View All</Text>
        </TouchableOpacity>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No items yet. Add some to get started!</Text>
        </View>
      ) : (
        items
          .sort((a, b) => a.daysLeft - b.daysLeft)
          .map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.expiringItem}
              onLongPress={() => onDeleteItem(item.id)}
            >
              <View style={styles.expiringItemLeft}>
                <View
                  style={[
                    styles.expiringDot,
                    item.daysLeft <= 2 ? styles.dotRed : styles.dotOrange,
                  ]}
                />
                <View>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemCategory}>{item.category}</Text>
                </View>
              </View>

              <Text
                style={[
                  styles.daysLeft,
                  item.daysLeft <= 2 ? styles.daysLeftRed : styles.daysLeftOrange,
                ]}
              >
                {item.daysLeft} days
              </Text>
            </TouchableOpacity>
          ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  viewAllButton: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
  },
  emptyStateText: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  expiringItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  expiringItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  expiringDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotRed: {
    backgroundColor: '#EF4444',
  },
  dotOrange: {
    backgroundColor: '#F97316',
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  itemCategory: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  daysLeft: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  daysLeftRed: {
    color: '#DC2626',
  },
  daysLeftOrange: {
    color: '#EA580C',
  },
});
