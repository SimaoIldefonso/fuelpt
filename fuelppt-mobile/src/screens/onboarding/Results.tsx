import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, useColorScheme,
  ActivityIndicator, ScrollView,
} from 'react-native';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../services/api';

interface NutritionTarget {
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

type Phase = 'loading' | 'success' | 'error';

export function ResultsScreen() {
  const isDark = useColorScheme() === 'dark';
  const store = useOnboardingStore();
  const { setToken, token } = useAuthStore();
  const [phase, setPhase] = useState<Phase>('loading');
  const [target, setTarget] = useState<NutritionTarget | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    cardBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    green: '#1D9E75',
    error: '#FF3B30',
  };

  useEffect(() => {
    run();
  }, []);

  const run = async () => {
    setPhase('loading');
    try {
      let authToken = token;

      if (!authToken) {
        const setupRes = await api.post('/api/v1/auth/setup', {
          name: store.name,
          pin: store.pin,
        });
        const { access_token, user_id, name } = setupRes.data;
        setToken(access_token, user_id, name);
        authToken = access_token;
      }

      const restrictions = JSON.stringify(store.dietaryRestrictions ?? []);

      const onboardingRes = await api.post(
        '/api/v1/user/onboarding',
        {
          name: store.name,
          birth_date: store.birthDate,
          biological_sex: store.biologicalSex,
          weight_kg: store.weight,
          height_cm: store.height,
          body_fat_pct: store.bodyFatPct ?? undefined,
          somatotype: store.somatotype,
          metabolism_speed: store.metabolismSpeed,
          activity_level: store.activityLevel,
          goal: store.goal,
          surplus_strategy: store.surplusStrategy,
          dietary_restrictions: restrictions,
          meals_per_day: store.mealsPerDay,
        },
        { headers: { Authorization: `Bearer ${authToken}` } },
      );

      setTarget(onboardingRes.data.current_target);
      setPhase('success');
    } catch (err: any) {
      const detail = err?.response?.data?.detail ?? err?.message ?? 'Erro desconhecido';
      setErrorMsg(detail);
      setPhase('error');
    }
  };

  const handleStart = () => {
    store.completeOnboarding();
  };

  if (phase === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.green} />
        <Text style={[styles.loadingText, { color: colors.secondary }]}>
          A calcular o teu perfil…
        </Text>
      </View>
    );
  }

  if (phase === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={styles.errorEmoji}>⚠️</Text>
        <Text style={[styles.errorTitle, { color: colors.text }]}>Algo correu mal</Text>
        <Text style={[styles.errorMsg, { color: colors.secondary }]}>{errorMsg}</Text>
        <Pressable style={styles.retryBtn} onPress={run}>
          <Text style={styles.retryBtnText}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  const goalLabels: Record<string, string> = {
    muscle_gain: 'Ganhar Músculo',
    fat_loss: 'Perder Gordura',
    recomposition: 'Recomposição',
    maintain: 'Manutenção',
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.check}>✅</Text>
        <Text style={[styles.title, { color: colors.text }]}>O teu plano está pronto</Text>
        <Text style={[styles.subtitle, { color: colors.secondary }]}>
          Objetivo: {goalLabels[store.goal ?? ''] ?? store.goal}
        </Text>

        {target && (
          <>
            <View style={[styles.calorieCard, { backgroundColor: colors.cardBg }]}>
              <Text style={[styles.calorieNum, { color: colors.green }]}>
                {Math.round(target.calories_kcal)}
              </Text>
              <Text style={[styles.calorieLabel, { color: colors.secondary }]}>kcal / dia</Text>
            </View>

            <View style={styles.macroRow}>
              <MacroBox
                label="Proteína"
                value={Math.round(target.protein_g)}
                unit="g"
                color="#EF4444"
                bg={colors.cardBg}
                text={colors.text}
                secondary={colors.secondary}
              />
              <MacroBox
                label="Hidratos"
                value={Math.round(target.carbs_g)}
                unit="g"
                color="#F59E0B"
                bg={colors.cardBg}
                text={colors.text}
                secondary={colors.secondary}
              />
              <MacroBox
                label="Gordura"
                value={Math.round(target.fat_g)}
                unit="g"
                color="#3B82F6"
                bg={colors.cardBg}
                text={colors.text}
                secondary={colors.secondary}
              />
            </View>

            <View style={[styles.fiberRow, { backgroundColor: colors.cardBg }]}>
              <Text style={[styles.fiberLabel, { color: colors.secondary }]}>Fibra recomendada</Text>
              <Text style={[styles.fiberValue, { color: colors.text }]}>
                {Math.round(target.fiber_g)} g/dia
              </Text>
            </View>
          </>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      <Pressable style={styles.button} onPress={handleStart}>
        <Text style={styles.buttonText}>Começar</Text>
      </Pressable>
    </View>
  );
}

function MacroBox({
  label, value, unit, color, bg, text, secondary,
}: {
  label: string; value: number; unit: string;
  color: string; bg: string; text: string; secondary: string;
}) {
  return (
    <View style={[styles.macroBox, { backgroundColor: bg }]}>
      <Text style={[styles.macroValue, { color }]}>{value}</Text>
      <Text style={[styles.macroUnit, { color: secondary }]}>{unit}</Text>
      <Text style={[styles.macroLabel, { color: secondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1, padding: 24 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 16, fontSize: 16 },
  errorEmoji: { fontSize: 48, marginBottom: 16 },
  errorTitle: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  errorMsg: { fontSize: 14, textAlign: 'center', marginBottom: 24 },
  retryBtn: {
    backgroundColor: '#1D9E75',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  retryBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  check: { fontSize: 52, marginTop: 20, marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  subtitle: { fontSize: 16, marginBottom: 32 },
  calorieCard: {
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    marginBottom: 16,
  },
  calorieNum: { fontSize: 56, fontWeight: '800' },
  calorieLabel: { fontSize: 16, marginTop: 4 },
  macroRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  macroBox: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  macroValue: { fontSize: 28, fontWeight: '700' },
  macroUnit: { fontSize: 13, marginTop: 2 },
  macroLabel: { fontSize: 12, marginTop: 4 },
  fiberRow: {
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fiberLabel: { fontSize: 14 },
  fiberValue: { fontSize: 15, fontWeight: '600' },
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
