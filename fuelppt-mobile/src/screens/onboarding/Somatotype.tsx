import React from 'react';
import {
  View, Text, StyleSheet, Pressable, useColorScheme, ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useOnboardingStore, Somatotype, MetabolismSpeed } from '../../store/onboardingStore';
import { OnboardingStackParamList } from './index';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'Somatotype'>;

const SOMATOTYPE_OPTIONS: { id: Somatotype; title: string; desc: string; emoji: string }[] = [
  {
    id: 'ectomorph',
    title: 'Ectomorfo',
    emoji: '🏃',
    desc: 'Naturalmente magro, dificuldade em ganhar massa. Metabolismo acelerado.',
  },
  {
    id: 'mesomorph',
    title: 'Mesomorfo',
    emoji: '💪',
    desc: 'Musculatura fácil, boa resposta ao treino. Constituição atlética.',
  },
  {
    id: 'endomorph',
    title: 'Endomorfo',
    emoji: '🏋️',
    desc: 'Tendência a acumular gordura, ganho de massa mais fácil.',
  },
];

const METABOLISM_OPTIONS: { id: MetabolismSpeed; label: string }[] = [
  { id: 'fast', label: 'Rápido' },
  { id: 'normal', label: 'Normal' },
  { id: 'slow', label: 'Lento' },
];

export function SomatotypeScreen() {
  const navigation = useNavigation<Nav>();
  const isDark = useColorScheme() === 'dark';
  const { somatotype, metabolismSpeed, updateField } = useOnboardingStore();

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    cardBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    selected: '#1D9E75',
    selectedBg: isDark ? 'rgba(29,158,117,0.2)' : '#E8F8F3',
  };

  const canContinue = !!somatotype && !!metabolismSpeed;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Biotipo & Metabolismo</Text>

        <Text style={[styles.sectionLabel, { color: colors.text }]}>Qual é o teu biotipo?</Text>
        <View style={styles.cardList}>
          {SOMATOTYPE_OPTIONS.map((opt) => {
            const sel = somatotype === opt.id;
            return (
              <Pressable
                key={opt.id}
                style={[
                  styles.card,
                  { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                  sel && { borderColor: colors.selected, borderWidth: 2 },
                ]}
                onPress={() => updateField('somatotype', opt.id)}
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

        <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 28 }]}>
          Como descreves o teu metabolismo?
        </Text>
        <View style={styles.metaRow}>
          {METABOLISM_OPTIONS.map((opt) => {
            const sel = metabolismSpeed === opt.id;
            return (
              <Pressable
                key={opt.id}
                style={[
                  styles.metaBtn,
                  { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                  sel && { borderColor: colors.selected, borderWidth: 2 },
                ]}
                onPress={() => updateField('metabolismSpeed', opt.id)}
              >
                <Text style={[styles.metaBtnText, { color: sel ? colors.selected : colors.text }]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <Pressable
        style={[styles.button, !canContinue && styles.buttonDisabled]}
        onPress={() => canContinue && navigation.navigate('ActivityLevel')}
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
  emoji: { fontSize: 32 },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
  cardDesc: { fontSize: 13, lineHeight: 18 },
  metaRow: { flexDirection: 'row', gap: 10 },
  metaBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  metaBtnText: { fontSize: 15, fontWeight: '500' },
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
