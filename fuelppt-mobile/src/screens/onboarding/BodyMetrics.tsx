import React from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable,
  useColorScheme, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useOnboardingStore } from '../../store/onboardingStore';
import { OnboardingStackParamList } from './index';

const schema = z.object({
  weight: z.string()
    .regex(/^\d+([.,]\d{1,2})?$/, 'Ex: 75 ou 75.5')
    .refine((v) => { const n = parseFloat(v.replace(',', '.')); return n >= 30 && n <= 300; }, 'Entre 30 e 300 kg'),
  height: z.string()
    .regex(/^\d+$/, 'Apenas números')
    .refine((v) => { const n = parseInt(v); return n >= 100 && n <= 250; }, 'Entre 100 e 250 cm'),
  bodyFatPct: z.string()
    .regex(/^\d+([.,]\d)?$/, 'Ex: 15 ou 15.5')
    .refine((v) => { const n = parseFloat(v.replace(',', '.')); return n >= 3 && n <= 60; }, 'Entre 3% e 60%')
    .optional()
    .or(z.literal('')),
});

type FormData = z.infer<typeof schema>;
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'BodyMetrics'>;

export function BodyMetricsScreen() {
  const navigation = useNavigation<Nav>();
  const isDark = useColorScheme() === 'dark';
  const { updateField, weight, height, bodyFatPct } = useOnboardingStore();

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    inputBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    selected: '#1D9E75',
    error: '#FF3B30',
  };

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      weight: weight ? String(weight) : '',
      height: height ? String(height) : '',
      bodyFatPct: bodyFatPct ? String(bodyFatPct) : '',
    },
  });

  const onSubmit = (data: FormData) => {
    updateField('weight', parseFloat(data.weight.replace(',', '.')));
    updateField('height', parseInt(data.height));
    if (data.bodyFatPct && data.bodyFatPct !== '') {
      updateField('bodyFatPct', parseFloat(data.bodyFatPct.replace(',', '.')));
    }
    navigation.navigate('Somatotype');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: colors.bg }]}
    >
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Medidas Corporais</Text>

        <View style={styles.row}>
          <View style={[styles.group, { flex: 1 }]}>
            <Text style={[styles.label, { color: colors.text }]}>Peso (kg)</Text>
            <Controller
              control={control}
              name="weight"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  placeholder="75"
                  placeholderTextColor={colors.secondary}
                  keyboardType="decimal-pad"
                />
              )}
            />
            {errors.weight && <Text style={[styles.error, { color: colors.error }]}>{errors.weight.message}</Text>}
          </View>

          <View style={{ width: 12 }} />

          <View style={[styles.group, { flex: 1 }]}>
            <Text style={[styles.label, { color: colors.text }]}>Altura (cm)</Text>
            <Controller
              control={control}
              name="height"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  placeholder="175"
                  placeholderTextColor={colors.secondary}
                  keyboardType="number-pad"
                />
              )}
            />
            {errors.height && <Text style={[styles.error, { color: colors.error }]}>{errors.height.message}</Text>}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.text }]}>% Gordura Corporal</Text>
          <Text style={[styles.hint, { color: colors.secondary }]}>Opcional — melhora a precisão dos cálculos</Text>
          <Controller
            control={control}
            name="bodyFatPct"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                placeholder="Ex: 18"
                placeholderTextColor={colors.secondary}
                keyboardType="decimal-pad"
              />
            )}
          />
          {errors.bodyFatPct && (
            <Text style={[styles.error, { color: colors.error }]}>{errors.bodyFatPct.message}</Text>
          )}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <Pressable style={styles.button} onPress={handleSubmit(onSubmit)}>
        <Text style={styles.buttonText}>Continuar</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1, padding: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 32, marginTop: 20 },
  row: { flexDirection: 'row' },
  group: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: '600', marginBottom: 6 },
  hint: { fontSize: 13, marginBottom: 10 },
  input: { padding: 16, borderRadius: 12, fontSize: 16 },
  error: { marginTop: 6, fontSize: 14 },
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
