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
import { useOnboardingStore, BiologicalSex } from '../../store/onboardingStore';
import { OnboardingStackParamList } from './index';

const schema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato: AAAA-MM-DD').refine((v) => {
    const d = new Date(v);
    const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
    return age >= 10 && age <= 100;
  }, 'Data inválida'),
  pin: z.string().regex(/^\d{4,6}$/, 'PIN deve ter 4 a 6 dígitos'),
});

type FormData = z.infer<typeof schema>;
type Nav = NativeStackNavigationProp<OnboardingStackParamList, 'PersonalData'>;

const SEX_OPTIONS: { id: BiologicalSex; label: string }[] = [
  { id: 'male', label: 'Masculino' },
  { id: 'female', label: 'Feminino' },
  { id: 'prefer_not_to_say', label: 'Prefiro não dizer' },
];

export function PersonalDataScreen() {
  const navigation = useNavigation<Nav>();
  const isDark = useColorScheme() === 'dark';
  const { updateField, birthDate, biologicalSex, name, pin } = useOnboardingStore();

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    inputBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
    selected: '#1D9E75',
    selectedBg: isDark ? 'rgba(29,158,117,0.2)' : '#E8F8F3',
    error: '#FF3B30',
  };

  const { control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: name || '',
      birthDate: birthDate || '',
      pin: pin || '',
    },
  });

  const onSubmit = (data: FormData) => {
    updateField('name', data.name);
    updateField('birthDate', data.birthDate);
    updateField('pin', data.pin);
    navigation.navigate('BodyMetrics');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: colors.bg }]}
    >
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Sobre ti</Text>

        {/* Name */}
        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.text }]}>Como te chamas?</Text>
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                placeholder="O teu nome"
                placeholderTextColor={colors.secondary}
                autoCapitalize="words"
              />
            )}
          />
          {errors.name && <Text style={[styles.error, { color: colors.error }]}>{errors.name.message}</Text>}
        </View>

        {/* Birth Date */}
        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.text }]}>Data de nascimento</Text>
          <Controller
            control={control}
            name="birthDate"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                placeholder="1998-05-14"
                placeholderTextColor={colors.secondary}
                keyboardType="numbers-and-punctuation"
              />
            )}
          />
          {errors.birthDate && <Text style={[styles.error, { color: colors.error }]}>{errors.birthDate.message}</Text>}
        </View>

        {/* Biological Sex */}
        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.text }]}>Sexo biológico</Text>
          <Text style={[styles.hint, { color: colors.secondary }]}>
            Usado para cálculo preciso de calorias (Mifflin-St Jeor)
          </Text>
          <View style={styles.sexRow}>
            {SEX_OPTIONS.map((opt) => {
              const sel = biologicalSex === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  style={[
                    styles.sexBtn,
                    { backgroundColor: sel ? colors.selectedBg : colors.inputBg },
                    sel && { borderColor: colors.selected, borderWidth: 2 },
                  ]}
                  onPress={() => updateField('biologicalSex', opt.id)}
                >
                  <Text style={[styles.sexBtnText, { color: sel ? colors.selected : colors.text }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* PIN */}
        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.text }]}>Cria o teu PIN</Text>
          <Text style={[styles.hint, { color: colors.secondary }]}>4 a 6 dígitos — para entrar na app</Text>
          <Controller
            control={control}
            name="pin"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBg, color: colors.text }]}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                placeholder="••••"
                placeholderTextColor={colors.secondary}
                keyboardType="numeric"
                secureTextEntry
                maxLength={6}
              />
            )}
          />
          {errors.pin && <Text style={[styles.error, { color: colors.error }]}>{errors.pin.message}</Text>}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <Pressable
        style={[styles.button, !biologicalSex && styles.buttonDisabled]}
        onPress={handleSubmit(onSubmit)}
        disabled={!biologicalSex}
      >
        <Text style={styles.buttonText}>Continuar</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1, padding: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 32, marginTop: 20 },
  group: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: '600', marginBottom: 6 },
  hint: { fontSize: 13, marginBottom: 10 },
  input: { padding: 16, borderRadius: 12, fontSize: 16 },
  error: { marginTop: 6, fontSize: 14 },
  sexRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  sexBtn: {
    flex: 1,
    minWidth: 100,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sexBtnText: { fontSize: 14, fontWeight: '500' },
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
