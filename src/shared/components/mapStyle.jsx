import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { MapStyles } from '../../config/mapboxConfig';

const MapStyleSelector = ({ visible, selectedStyle, onSelect, onClose }) => {
  const mapStyleOptions = [
    { label: 'Outdoors', value: MapStyles.OUTDOORS, icon: 'trail-sign-outline' },
    { label: 'Streets', value: MapStyles.STREETS, icon: 'map-outline' },
    { label: 'Satellite', value: MapStyles.SATELLITE, icon: 'globe-outline' },
    { label: 'Satellite Streets', value: MapStyles.SATELLITE_STREETS, icon: 'layers-outline' },
    { label: 'Light', value: MapStyles.LIGHT, icon: 'sunny-outline' },
    { label: 'Dark', value: MapStyles.DARK, icon: 'moon-outline' },
  ];

  const handleStyleSelect = (style) => {
    onSelect(style);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Map Style</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalCloseButton}>
              <Icon name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <View style={styles.styleGrid}>
            {mapStyleOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.styleOption,
                  selectedStyle === option.value && styles.styleOptionSelected,
                ]}
                onPress={() => handleStyleSelect(option.value)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.styleIconContainer,
                    selectedStyle === option.value && styles.styleIconContainerSelected,
                  ]}
                >
                  <Icon
                    name={option.icon}
                    size={24}
                    color={selectedStyle === option.value ? '#FFFFFF' : '#000000'}
                  />
                </View>
                <Text
                  style={[
                    styles.styleLabel,
                    selectedStyle === option.value && styles.styleLabelSelected,
                  ]}
                >
                  {option.label}
                </Text>
                {selectedStyle === option.value && (
                  <View style={styles.selectedBadge}>
                    <Icon name="checkmark-circle" size={18} color="#000000" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 24,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: -0.5,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  styleOption: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  styleOptionSelected: {
    borderColor: '#000000',
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
  },
  styleIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  styleIconContainerSelected: {
    backgroundColor: '#000000',
  },
  styleLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#6B7280',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  styleLabelSelected: {
    color: '#000000',
    fontWeight: '600',
  },
  selectedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
});

export default MapStyleSelector;
