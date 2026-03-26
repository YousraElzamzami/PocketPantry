import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Dimensions } from 'react-native';
import { Scan, FileText, Plus, X } from 'lucide-react-native';

const { width } = Dimensions.get('window');

interface QuickActionModalProps {
  visible: boolean;
  onClose: () => void;
  onScanBarcode: () => void;
  onScanReceipt: () => void;
  onManualAdd: () => void;
}

export default function QuickActionModal({
  visible,
  onClose,
  onScanBarcode,
  onScanReceipt,
  onManualAdd,
}: QuickActionModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.overlay} 
        activeOpacity={1} 
        onPress={onClose}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Quick Actions</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <X color="#6B7280" size={24} />
              </TouchableOpacity>
            </View>

            {/* Action Buttons */}
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={onScanBarcode}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#DBEAFE' }]}>
                <Scan color="#2563EB" size={24} />
              </View>
              <View style={styles.actionTextContainer}>
                <Text style={styles.actionTitle}>Scan Barcode</Text>
                <Text style={styles.actionSubtitle}>Scan product barcode to add item</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionButton}
              onPress={onScanReceipt}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#DCFCE7' }]}>
                <FileText color="#059669" size={24} />
              </View>
              <View style={styles.actionTextContainer}>
                <Text style={styles.actionTitle}>Scan Receipt</Text>
                <Text style={styles.actionSubtitle}>Upload receipt to add multiple items</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.actionButton}
              onPress={onManualAdd}
              activeOpacity={0.7}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#FEF3C7' }]}>
                <Plus color="#D97706" size={24} />
              </View>
              <View style={styles.actionTextContainer}>
                <Text style={styles.actionTitle}>Manual Add</Text>
                <Text style={styles.actionSubtitle}>Type in item details manually</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
  },
  closeButton: {
    padding: 4,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  actionTextContainer: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  actionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 18,
  },
});
