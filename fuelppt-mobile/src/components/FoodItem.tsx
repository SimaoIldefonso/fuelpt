import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { Food } from '../hooks/useFoods';

interface FoodItemProps {
  food: Food;
  onDelete?: (id: string) => void;
  onQuickAdd?: (food: Food) => void;
}

export const FoodItem: React.FC<FoodItemProps> = ({ food, onDelete, onQuickAdd }) => {
  const swipeableRef = useRef<Swipeable>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const renderRightActions = () => (
    <TouchableOpacity
      style={[styles.actionButton, styles.deleteButton]}
      onPress={() => {
        swipeableRef.current?.close();
        if (onDelete) onDelete(food.id);
      }}
    >
      <Ionicons name="trash-outline" size={24} color="#FFF" />
      <Text style={styles.actionText}>Apagar</Text>
    </TouchableOpacity>
  );

  const renderLeftActions = () => (
    <TouchableOpacity
      style={[styles.actionButton, styles.addButton]}
      onPress={() => {
        swipeableRef.current?.close();
        setModalVisible(true);
      }}
    >
      <Ionicons name="add-circle-outline" size={24} color="#FFF" />
      <Text style={styles.actionText}>Add</Text>
    </TouchableOpacity>
  );

  const handleQuickAdd = () => {
    setModalVisible(false);
    if (onQuickAdd) onQuickAdd(food);
  };

  return (
    <>
      <Swipeable
        ref={swipeableRef}
        renderRightActions={renderRightActions}
        renderLeftActions={renderLeftActions}
      >
        <View style={styles.container}>
          <View style={styles.details}>
            <Text style={styles.name}>{food.name}</Text>
            <Text style={styles.macros}>
              {food.calories} kcal / 100g • P: {food.protein}g • C: {food.carbs}g • G: {food.fat}g
            </Text>
          </View>
        </View>
      </Swipeable>

      <Modal transparent visible={modalVisible} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Adicionar {food.name}?</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalButton}>
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleQuickAdd} style={[styles.modalButton, styles.confirmButton]}>
                <Text style={[styles.modalButtonText, styles.confirmButtonText]}>Adicionar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E', // Dark mode token
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
  },
  details: {
    flexDirection: 'column',
  },
  name: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  macros: {
    color: '#8E8E93',
    fontSize: 13,
  },
  actionButton: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    height: '100%',
  },
  deleteButton: {
    backgroundColor: '#FF3B30',
  },
  addButton: {
    backgroundColor: '#34C759',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: '#1C1C1E',
    borderRadius: 14,
    padding: 20,
    width: '80%',
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
  },
  confirmButton: {
    backgroundColor: '#0A84FF',
    borderRadius: 8,
  },
  modalButtonText: {
    color: '#0A84FF',
    fontSize: 16,
  },
  confirmButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
});
