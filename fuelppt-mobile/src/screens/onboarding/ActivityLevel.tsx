import React from 'react';
import { View, Text, StyleSheet, Pressable, useColorScheme } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useOnboardingStore, ActivityLevel } from '../../store/onboardingStore';
import { OnboardingStackParamList } from './index';

type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'ActivityLevel'>;

const levels: { id: ActivityLevel; title: string; desc: string }[] = [
  { id: 'sedentary', title: 'Sedentário', desc: 'Pouco ou nenhum exercício.' },
  { id: 'light', title: 'Levemente Ativo', desc: 'Exercício leve 1-3 dias/semana.' },
  { id: 'moderate', title: 'Moderadamente Ativo', desc: 'Exercício moderado 3-5 dias/semana.' },
  { id: 'very', title: 'Muito Ativo', desc: 'Exercício intenso 6-7 dias/semana.' },
  { id: 'extreme', title: 'Extremamente Ativo', desc: 'Treino pesado 2x/dia ou trabalho físico.' },
];

export function ActivityLevelScreen() {
  const navigation = useNavigation<Nav>();
  const isDark = useColorScheme() === 'dark';
  const { activityLevel, updateField } = useOnboardingStore();

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    cardBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    selected: '#1D9E75',
    selectedBg: isDark ? 'rgba(29,158,117,0.2)' : '#E8F8F3',
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <Text style={[styles.title, { color: colors.text }]}>Nível de Atividade</Text>

      <View style={styles.list}>
        {levels.map((level) => {
          const sel = activityLevel === level.id;
          return (
            <Pressable
              key={level.id}
              style={[
                styles.card,
                { backgroundColor: sel ? colors.selectedBg : colors.cardBg },
                sel && { borderColor: colors.selected, borderWidth: 2 },
              ]}
              onPress={() => updateField('activityLevel', level.id)}
            >
              <Text style={[styles.cardTitle, { color: sel ? colors.selected : colors.text }]}>
                {level.title}
              </Text>
              <Text style={[styles.cardDesc, { color: colors.secondary }]}>{level.desc}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        style={[styles.button, !activityLevel && styles.buttonDisabled]}
        onPress={() => activityLevel && navigation.navigate('Goal')}
        disabled={!activityLevel}
      >
        <Text style={styles.buttonText}>Continuar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 24, marginTop: 20 },
  list: { flex: 1, gap: 12 },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 4 },
  cardDesc: { fontSize: 13 },
  button: {
    backgroundColor: '#1D9E75',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 32,
  },
  buttonDisabled: { backgroundColor: '#A8D5C6' },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
});
