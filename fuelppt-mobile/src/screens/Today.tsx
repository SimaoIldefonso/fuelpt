import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  Pressable,
  LayoutAnimation,
  UIManager,
  Platform,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTodayDashboard, MealData, MealItem } from '../hooks/useDashboard';
import { useMealItems } from '../hooks/useMealItems';
import { useLatestSleep } from '../hooks/useSleep';
import { useHealthKitSync } from '../hooks/useHealthKit';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { Swipeable } from 'react-native-gesture-handler';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

export function TodayScreen() {
  const isDark = useColorScheme() === 'dark';
  const navigation = useNavigation<any>();
  const { data, isLoading } = useTodayDashboard();
  const { data: latestSleep } = useLatestSleep();
  useHealthKitSync();

  const [expandedMeal, setExpandedMeal] = useState<string | null>(null);
  const [editModal, setEditModal] = useState<{
    mealId: string;
    item: MealItem;
  } | null>(null);
  const [editQty, setEditQty] = useState('');

  const colors = {
    bg: isDark ? '#000' : '#F2F2F7',
    card: isDark ? '#1C1C1E' : '#FFFFFF',
    text: isDark ? '#FFF' : '#000',
    sub: isDark ? '#A1A1AA' : '#8E8E93',
    accent: '#1D9E75',
    separator: isDark ? '#2C2C2E' : '#F2F2F7',
  };

  const todayStr = new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const toggleMeal = (mealType: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedMeal((prev) => (prev === mealType ? null : mealType));
  };

  const openEditModal = (mealId: string, item: MealItem) => {
    setEditModal({ mealId, item });
    setEditQty(String(item.quantity_grams));
  };

  const closeEditModal = () => {
    setEditModal(null);
    setEditQty('');
  };

  if (isLoading || !data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const { calories, macros, meals, streakDays, activity } = data;
  const displayGoal = calories.adjustedGoal ?? calories.goal;
  const remaining = Math.round(displayGoal - calories.consumed);
  const progressPerc = Math.min((calories.consumed / displayGoal) * 100, 100);
  const circumference = 2 * Math.PI * 48;
  const strokeOffset = circumference - (circumference * progressPerc) / 100;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        <View style={styles.header}>
          <Text style={[styles.dateText, { color: colors.sub }]}>{todayStr}</Text>
          <Text style={[styles.title, { color: colors.text }]}>Resumo de Hoje</Text>
          {streakDays > 0 && (
            <View style={[styles.streakBadge, { backgroundColor: colors.accent + '20' }]}>
              <Text style={[styles.streakText, { color: colors.accent }]}>
                🔥 {streakDays} dia{streakDays !== 1 ? 's' : ''} consecutivo{streakDays !== 1 ? 's' : ''}
              </Text>
            </View>
          )}
        </View>

        {/* Calorie Ring Card */}
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <View style={styles.caloriesRingRow}>
            <View style={styles.ringContainer}>
              <Svg width="120" height="120" viewBox="0 0 120 120">
                <Circle
                  cx="60" cy="60" r="48"
                  stroke={isDark ? '#2C2C2E' : '#E5E5EA'}
                  strokeWidth="10"
                  fill="none"
                />
                <Circle
                  cx="60" cy="60" r="48"
                  stroke={progressPerc >= 100 ? '#FF3B30' : colors.accent}
                  strokeWidth="10"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 60 60)"
                />
              </Svg>
              <View style={styles.ringCenter}>
                <Text style={[styles.ringValue, { color: colors.text }]}>{Math.abs(remaining)}</Text>
                <Text style={[styles.ringSub, { color: colors.sub }]}>
                  {remaining >= 0 ? 'restam' : 'excesso'}
                </Text>
              </View>
            </View>

            <View style={styles.statsCol}>
              <StatItem label="Consumidas" value={`${Math.round(calories.consumed)} kcal`} colors={colors} />
              <StatItem label="Objetivo" value={`${Math.round(displayGoal)} kcal`} colors={colors} />
              {calories.burned > 0 && (
                <StatItem label="Queimadas" value={`${Math.round(calories.burned)} kcal`} colors={colors} accent />
              )}
            </View>
          </View>

          {/* Macro Bars */}
          <View style={styles.macrosRow}>
            <MacroBar name="Proteína" consumed={macros.protein.consumed} goal={macros.protein.goal} color="#FF3B30" colors={colors} />
            <MacroBar name="Hidratos" consumed={macros.carbs.consumed} goal={macros.carbs.goal} color="#FF9500" colors={colors} />
            <MacroBar name="Gordura" consumed={macros.fats.consumed} goal={macros.fats.goal} color="#34C759" colors={colors} />
          </View>
        </View>

        {/* Sleep Card */}
        {latestSleep ? (
          <SleepCard sleep={latestSleep} colors={colors} />
        ) : null}

        {/* Activity Card */}
        {activity && (activity.activeCalories > 0 || activity.steps > 0) && (
          <View style={[styles.activityCard, { backgroundColor: colors.card }]}>
            {activity.steps > 0 && (
              <View style={styles.activityItem}>
                <Ionicons name="walk-outline" size={18} color={colors.accent} />
                <Text style={[styles.activityValue, { color: colors.text }]}>
                  {activity.steps.toLocaleString('pt-PT')}
                </Text>
                <Text style={[styles.activityLabel, { color: colors.sub }]}>passos</Text>
              </View>
            )}
            {activity.activeCalories > 0 && (
              <View style={styles.activityItem}>
                <Ionicons name="flame-outline" size={18} color="#FF9500" />
                <Text style={[styles.activityValue, { color: colors.text }]}>
                  {Math.round(activity.activeCalories)}
                </Text>
                <Text style={[styles.activityLabel, { color: colors.sub }]}>kcal ativas</Text>
              </View>
            )}
            {activity.hrv != null && (
              <View style={styles.activityItem}>
                <Ionicons name="heart-outline" size={18} color="#FF3B30" />
                <Text style={[styles.activityValue, { color: colors.text }]}>
                  {Math.round(activity.hrv)}
                </Text>
                <Text style={[styles.activityLabel, { color: colors.sub }]}>HRV ms</Text>
              </View>
            )}
          </View>
        )}

        {/* Meals */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Refeições</Text>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          {meals.map((meal, index) => (
            <MealSlot
              key={meal.meal_type}
              meal={meal}
              isExpanded={expandedMeal === meal.meal_type}
              isLast={index === meals.length - 1}
              isDark={isDark}
              colors={colors}
              onToggle={() => toggleMeal(meal.meal_type)}
              onAdd={() =>
                navigation.navigate('Log', {
                  mealId: meal.id,
                  mealType: meal.meal_type,
                  mealName: meal.name,
                })
              }
              onEditItem={openEditModal}
            />
          ))}
        </View>

      </ScrollView>

      {/* Edit Quantity Modal */}
      <Modal visible={!!editModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={closeEditModal}>
          <Pressable style={[styles.editModal, { backgroundColor: colors.card }]}>
            <Text style={[styles.editModalTitle, { color: colors.text }]}>Editar quantidade</Text>
            <Text style={[styles.editModalFood, { color: colors.sub }]}>
              {editModal?.item.food_name}
            </Text>
            <View style={styles.editInputRow}>
              <TextInput
                style={[styles.editInput, { color: colors.text, borderColor: isDark ? '#3C3C3E' : '#E5E5EA' }]}
                value={editQty}
                onChangeText={setEditQty}
                keyboardType="decimal-pad"
                autoFocus
                selectTextOnFocus
              />
              <Text style={[styles.editUnit, { color: colors.sub }]}>g</Text>
            </View>
            <View style={styles.editActions}>
              <Pressable style={[styles.editBtn, styles.editBtnCancel, { borderColor: isDark ? '#3C3C3E' : '#E5E5EA' }]} onPress={closeEditModal}>
                <Text style={[styles.editBtnText, { color: colors.sub }]}>Cancelar</Text>
              </Pressable>
              <EditConfirmButton
                mealId={editModal?.mealId ?? ''}
                itemId={editModal?.item.id ?? ''}
                qty={parseFloat(editQty) || 0}
                colors={colors}
                onDone={closeEditModal}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function EditConfirmButton({
  mealId,
  itemId,
  qty,
  colors,
  onDone,
}: {
  mealId: string;
  itemId: string;
  qty: number;
  colors: any;
  onDone: () => void;
}) {
  const { editItem } = useMealItems(mealId);

  const handleConfirm = () => {
    if (qty <= 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    editItem.mutate({ itemId, qty }, { onSuccess: onDone });
  };

  return (
    <Pressable
      style={[styles.editBtn, styles.editBtnConfirm, { backgroundColor: colors.accent }]}
      onPress={handleConfirm}
      disabled={editItem.isPending || qty <= 0}
    >
      {editItem.isPending ? (
        <ActivityIndicator color="#FFF" size="small" />
      ) : (
        <Text style={styles.editBtnConfirmText}>Guardar</Text>
      )}
    </Pressable>
  );
}

function MealSlot({
  meal,
  isExpanded,
  isLast,
  isDark,
  colors,
  onToggle,
  onAdd,
  onEditItem,
}: {
  meal: MealData;
  isExpanded: boolean;
  isLast: boolean;
  isDark: boolean;
  colors: any;
  onToggle: () => void;
  onAdd: () => void;
  onEditItem: (mealId: string, item: MealItem) => void;
}) {
  return (
    <View style={[!isLast && styles.mealBorder, { borderBottomColor: colors.separator }]}>
      {/* Header row */}
      <Pressable style={styles.mealHeader} onPress={onToggle}>
        <View style={styles.mealHeaderLeft}>
          <Ionicons
            name={isExpanded ? 'chevron-down' : 'chevron-forward'}
            size={14}
            color={colors.sub}
            style={styles.chevron}
          />
          <View>
            <Text style={[styles.mealName, { color: colors.text }]}>{meal.name}</Text>
            {meal.calories > 0 && (
              <Text style={[styles.mealCal, { color: colors.sub }]}>
                {Math.round(meal.calories)} kcal
                {meal.items.length > 0 && ` · ${meal.items.length} item${meal.items.length !== 1 ? 's' : ''}`}
              </Text>
            )}
          </View>
        </View>
        <Pressable
          style={[styles.addMealBtn, { backgroundColor: colors.accent + '18' }]}
          onPress={(e) => { e.stopPropagation(); onAdd(); }}
          hitSlop={8}
        >
          <Ionicons name="add" size={18} color={colors.accent} />
        </Pressable>
      </Pressable>

      {/* Expanded items */}
      {isExpanded && meal.id && (
        <ExpandedItems
          meal={meal}
          colors={colors}
          isDark={isDark}
          onEditItem={onEditItem}
        />
      )}
      {isExpanded && !meal.id && (
        <View style={styles.emptyItems}>
          <Text style={[styles.emptyItemsText, { color: colors.sub }]}>
            Nenhum alimento registado. Toca em + para adicionar.
          </Text>
        </View>
      )}
    </View>
  );
}

function ExpandedItems({
  meal,
  colors,
  isDark,
  onEditItem,
}: {
  meal: MealData;
  colors: any;
  isDark: boolean;
  onEditItem: (mealId: string, item: MealItem) => void;
}) {
  const { deleteItem } = useMealItems(meal.id ?? undefined);

  if (meal.items.length === 0) {
    return (
      <View style={styles.emptyItems}>
        <Text style={[styles.emptyItemsText, { color: colors.sub }]}>
          Nenhum alimento registado.
        </Text>
      </View>
    );
  }

  const handleDelete = (item: MealItem) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Remover alimento',
      `Remover "${item.food_name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            deleteItem.mutate(item.id);
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.itemsContainer, { borderTopColor: colors.separator, borderTopWidth: 1 }]}>
      {meal.items.map((item) => (
        <MealItemRow
          key={item.id}
          item={item}
          colors={colors}
          isDark={isDark}
          onEdit={() => onEditItem(meal.id!, item)}
          onDelete={() => handleDelete(item)}
        />
      ))}
    </View>
  );
}

function MealItemRow({
  item,
  colors,
  isDark,
  onEdit,
  onDelete,
}: {
  item: MealItem;
  colors: any;
  isDark: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const renderRightActions = () => (
    <Pressable style={styles.deleteAction} onPress={onDelete}>
      <Ionicons name="trash-outline" size={20} color="#FFF" />
      <Text style={styles.deleteActionText}>Remover</Text>
    </Pressable>
  );

  return (
    <Swipeable renderRightActions={renderRightActions} overshootRight={false}>
      <Pressable
        style={[styles.itemRow, { backgroundColor: colors.card }]}
        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onEdit(); }}
      >
        <View style={styles.itemLeft}>
          <Text style={[styles.itemName, { color: colors.text }]}>{item.food_name}</Text>
          <Text style={[styles.itemQty, { color: colors.sub }]}>{item.quantity_grams}g</Text>
        </View>
        <View style={styles.itemRight}>
          <Text style={[styles.itemCal, { color: colors.text }]}>{Math.round(item.calories)} kcal</Text>
          <Text style={[styles.itemMacros, { color: colors.sub }]}>
            P{Math.round(item.protein_g)}g · C{Math.round(item.carbs_g)}g · G{Math.round(item.fat_g)}g
          </Text>
        </View>
        <Ionicons name="create-outline" size={16} color={colors.sub} style={{ marginLeft: 8 }} />
      </Pressable>
    </Swipeable>
  );
}

function SleepCard({ sleep, colors }: { sleep: any; colors: any }) {
  const scoreColor =
    sleep.score >= 75 ? '#1D9E75' :
    sleep.score >= 50 ? '#FF9500' :
    '#FF3B30';

  const hours = Math.floor(sleep.hours);
  const minutes = Math.round((sleep.hours - hours) * 60);
  const durationStr = `${hours}h${minutes > 0 ? `${String(minutes).padStart(2, '0')}` : ''}`;

  return (
    <View style={[styles.sleepCard, { backgroundColor: colors.card }]}>
      <View style={styles.sleepLeft}>
        <Ionicons name="moon-outline" size={18} color={scoreColor} />
        <View style={styles.sleepTextCol}>
          <Text style={[styles.sleepDuration, { color: colors.text }]}>{durationStr}</Text>
          <Text style={[styles.sleepLabel, { color: colors.sub }]}>{sleep.label}</Text>
        </View>
      </View>
      <View style={[styles.sleepScore, { borderColor: scoreColor }]}>
        <Text style={[styles.sleepScoreNum, { color: scoreColor }]}>{sleep.score}</Text>
        <Text style={[styles.sleepScoreLabel, { color: colors.sub }]}>score</Text>
      </View>
    </View>
  );
}

function StatItem({ label, value, colors, accent }: { label: string; value: string; colors: any; accent?: boolean }) {
  return (
    <View style={styles.statGroup}>
      <Text style={[styles.statLabel, { color: colors.sub }]}>{label}</Text>
      <Text style={[styles.statValue, { color: accent ? '#FF9500' : colors.text }]}>{value}</Text>
    </View>
  );
}

function MacroBar({ name, consumed, goal, color, colors }: any) {
  const percent = goal > 0 ? Math.min((consumed / goal) * 100, 100) : 0;
  return (
    <View style={styles.macroCol}>
      <Text style={[styles.macroName, { color: colors.text }]}>{name}</Text>
      <View style={[styles.barBg, { backgroundColor: colors.bg }]}>
        <View style={[styles.barFill, { width: `${percent}%`, backgroundColor: color }]} />
      </View>
      <Text style={[styles.macroDesc, { color: colors.sub }]}>
        {Math.round(consumed)}/{Math.round(goal)}g
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 100 },
  header: { marginBottom: 20, marginTop: 10 },
  dateText: { fontSize: 13, textTransform: 'capitalize', marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  streakBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  streakText: { fontSize: 13, fontWeight: '600' },
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  caloriesRingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  ringContainer: { position: 'relative', width: 120, height: 120, alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringValue: { fontSize: 22, fontWeight: '700' },
  ringSub: { fontSize: 11 },
  statsCol: { flex: 1, paddingLeft: 20, gap: 12 },
  statGroup: {},
  statLabel: { fontSize: 12, marginBottom: 2 },
  statValue: { fontSize: 17, fontWeight: '600' },
  macrosRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  macroCol: { flex: 1 },
  macroName: { fontSize: 12, fontWeight: '500', marginBottom: 6 },
  barBg: { height: 5, borderRadius: 3, overflow: 'hidden', marginBottom: 4 },
  barFill: { height: '100%', borderRadius: 3 },
  macroDesc: { fontSize: 11 },
  sleepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sleepLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sleepTextCol: {},
  sleepDuration: { fontSize: 20, fontWeight: '700' },
  sleepLabel: { fontSize: 13, marginTop: 2 },
  sleepScore: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  sleepScoreNum: { fontSize: 18, fontWeight: '800' },
  sleepScoreLabel: { fontSize: 9, marginTop: -2 },
  activityCard: {
    flexDirection: 'row',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    marginBottom: 16,
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  activityItem: { alignItems: 'center', gap: 4 },
  activityValue: { fontSize: 16, fontWeight: '700' },
  activityLabel: { fontSize: 11 },
  sectionTitle: { fontSize: 20, fontWeight: '600', marginBottom: 12 },
  mealBorder: { borderBottomWidth: 1 },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 4,
  },
  mealHeaderLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  chevron: { marginRight: 4, width: 14 },
  mealName: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  mealCal: { fontSize: 13 },
  addMealBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  itemsContainer: { paddingBottom: 8 },
  emptyItems: { paddingHorizontal: 4, paddingBottom: 14 },
  emptyItemsText: { fontSize: 14 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  itemLeft: { flex: 1 },
  itemName: { fontSize: 14, fontWeight: '500', marginBottom: 2 },
  itemQty: { fontSize: 12 },
  itemRight: { alignItems: 'flex-end', marginRight: 4 },
  itemCal: { fontSize: 14, fontWeight: '600' },
  itemMacros: { fontSize: 11, marginTop: 2 },
  deleteAction: {
    backgroundColor: '#FF3B30',
    alignItems: 'center',
    justifyContent: 'center',
    width: 80,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 4,
    marginVertical: 4,
    marginRight: 4,
  },
  deleteActionText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  editModal: {
    width: '100%',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 20,
  },
  editModalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  editModalFood: { fontSize: 14, marginBottom: 20 },
  editInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24 },
  editInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  editUnit: { fontSize: 20, fontWeight: '600' },
  editActions: { flexDirection: 'row', gap: 12 },
  editBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  editBtnCancel: { borderWidth: 1 },
  editBtnConfirm: {},
  editBtnText: { fontSize: 16, fontWeight: '600' },
  editBtnConfirmText: { fontSize: 16, fontWeight: '600', color: '#FFF' },
});
