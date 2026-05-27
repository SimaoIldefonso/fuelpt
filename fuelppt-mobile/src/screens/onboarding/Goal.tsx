import React from 'react';
import {
  View, Text, StyleSheet, Pressable, useColorScheme, ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useOnboardingStore, Goal, SurplusStrategy } from '../../store/onboardingStore';
import { OnboardingStackParamList } from './index';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'Goal'>;

const GOAL_OPTIONS: { id: Goal; title: string; desc: string; emoji: string }[] = [
  { id: 'muscle_gain', title: 'Ganhar Músculo', emoji: '💪', desc: 'Aumentar massa muscular com excedente calórico.' },
  { id: 'fat_loss', title: 'Perder Gordura', emoji: '🔥', desc: 'Reduzir gordura corporal com défice calórico.' },
  { id: 'recomposition', title: 'Recomposição', emoji: '⚖️', desc: 'Perder gordura e ganhar músculo simultaneamente.' },
  { id: 'maintain', title: 'Manutenção', emoji: '🎯', desc: 'Manter o peso e composição corporal atuais.' },
];

const STRATEGY_OPTIONS: { id: SurplusStrategy; label: string; desc: string }[] = [
  { id: 'aggressive', label: 'Agressivo', desc: '±500 kcal/dia' },
  { id: 'moderate', label: 'Moderado', desc: '±300 kcal/dia' },
  { id: 'conservative', label: 'Conservador', desc: '±150 kcal/dia' },
];

function strategyIsRelevant(goal: Goal | null) {
  return goal === 'muscle_gain' || goal === 'fat_loss';
}

export function GoalScreen() {
  const navigation = useNavigation<Nav>();
  const isDark = useColorScheme() === 'dark';
  const { goal, surplusStrategy, updateField } = useOnboardingStore();

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    cardBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    selected: '#1D9E75',
    selectedBg: isDark ? 'rgba(29,158,117,0.2)' : '#E8F8F3',
  };

  const canContinue = !!goal;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Objetivo</Text>

        <View style={styles.cardList}>
          {GOAL_OPTIONS.map((opt) => {
            const sel = goal === opt.id;
            return (
              <Pressable
                key={opt.id}
                style={[
                  styles.card,
                  { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                  sel && { borderColor: colors.selected, borderWidth: 2 },
                ]}
                onPress={() => updateField('goal', opt.id)}
              >
                <Text style={styles.emoji}>{opt.emoji}</Text>
                <View style={styles.cardText}>
                  <Text style={[styles.cardTitle, { color: sel ? colors.selected : colors.text }]}>
                    {opt.title}
                  </Text>
                  <Text style={[styles.cardDesc, { color: colors.secondary }]}>{opt.desc}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {strategyIsRelevant(goal) && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 28 }]}>
              Ritmo de progressão
            </Text>
            <View style={styles.strategyList}>
              {STRATEGY_OPTIONS.map((opt) => {
                const sel = surplusStrategy === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    style={[
                      styles.strategyCard,
                      { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                      sel && { borderColor: colors.selected, borderWidth: 2 },
                    ]}
                    onPress={() => updateField('surplusStrategy', opt.id)}
                  >
                    <Text style={[styles.strategyLabel, { color: sel ? colors.selected : colors.text }]}>
                      {opt.label}
                    </Text>
                    <Text style={[styles.strategyDesc, { color: colors.secondary }]}>{opt.desc}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      <Pressable
        style={[styles.button, !canContinue && styles.buttonDisabled]}
        onPress={() => canContinue && navigation.navigate('DietaryPrefs')}
        disabled={!canContinue}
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
  sectionLabel: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  cardList: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 14,
  },
  emoji: { fontSize: 30 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
  cardDesc: { fontSize: 13, lineHeight: 18 },
  strategyList: { gap: 10 },
  strategyCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  strategyLabel: { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  strategyDesc: { fontSize: 13 },
  button: {
    backgroundColor: '#1D9E75',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    margin: 24,
    marginTop: 0,
  },
  buttonDisabled: { backgroundColor: '#A8D5C6' },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
});
