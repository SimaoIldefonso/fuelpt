import React from 'react';
import {
  View, Text, StyleSheet, Pressable, useColorScheme, ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useOnboardingStore } from '../../store/onboardingStore';
import { OnboardingStackParamList } from './index';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'DietaryPrefs'>;

const RESTRICTIONS = [
  { id: 'vegetarian', label: 'Vegetariano' },
  { id: 'vegan', label: 'Vegano' },
  { id: 'gluten_free', label: 'Sem Glúten' },
  { id: 'lactose_free', label: 'Sem Lactose' },
  { id: 'halal', label: 'Halal' },
  { id: 'kosher', label: 'Kosher' },
];

const MEALS_OPTIONS = [3, 4, 5, 6];

export function DietaryPrefsScreen() {
  const navigation = useNavigation<Nav>();
  const isDark = useColorScheme() === 'dark';
  const { dietaryRestrictions, mealsPerDay, updateField } = useOnboardingStore();

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    cardBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    selected: '#1D9E75',
    selectedBg: isDark ? 'rgba(29,158,117,0.2)' : '#E8F8F3',
  };

  const toggleRestriction = (id: string) => {
    const current = dietaryRestrictions ?? [];
    const updated = current.includes(id)
      ? current.filter((r) => r !== id)
      : [...current, id];
    updateField('dietaryRestrictions', updated);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Preferências Alimentares</Text>

        <Text style={[styles.sectionLabel, { color: colors.text }]}>Restrições alimentares</Text>
        <Text style={[styles.hint, { color: colors.secondary }]}>Seleciona todas as que se aplicam (opcional)</Text>
        <View style={styles.grid}>
          {RESTRICTIONS.map((r) => {
            const sel = (dietaryRestrictions ?? []).includes(r.id);
            return (
              <Pressable
                key={r.id}
                style={[
                  styles.chip,
                  { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                  sel && { borderColor: colors.selected, borderWidth: 2 },
                ]}
                onPress={() => toggleRestriction(r.id)}
              >
                <Text style={[styles.chipText, { color: sel ? colors.selected : colors.text }]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 28 }]}>
          Refeições por dia
        </Text>
        <View style={styles.mealsRow}>
          {MEALS_OPTIONS.map((n) => {
            const sel = mealsPerDay === n;
            return (
              <Pressable
                key={n}
                style={[
                  styles.mealBtn,
                  { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                  sel && { borderColor: colors.selected, borderWidth: 2 },
                ]}
                onPress={() => updateField('mealsPerDay', n)}
              >
                <Text style={[styles.mealBtnNum, { color: sel ? colors.selected : colors.text }]}>{n}</Text>
                <Text style={[styles.mealBtnLabel, { color: colors.secondary }]}>refeições</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <Pressable
        style={styles.button}
        onPress={() => navigation.navigate('Results')}
      >
        <Text style={styles.buttonText}>Continuar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1, padding: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 24, marginTop: 20 },
  sectionLabel: { fontSize: 16, fontWeight: '600', marginBottom: 6 },
  hint: { fontSize: 13, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chipText: { fontSize: 14, fontWeight: '500' },
  mealsRow: { flexDirection: 'row', gap: 10 },
  mealBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  mealBtnNum: { fontSize: 22, fontWeight: '700' },
  mealBtnLabel: { fontSize: 11, marginTop: 2 },
  button: {
    backgroundColor: '#1D9E75',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    margin: 24,
    marginTop: 0,
  },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
});
