import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  Pressable,
  Switch,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/authStore';
import { useProfile, useUpdateProfile, useUpdatePreferences, useUpdatePin } from '../hooks/useProfile';
import { requestHealthKitPermissions } from '../services/healthkit';

function parseDietaryRestrictions(value: any): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try { const p = JSON.parse(value); return Array.isArray(p) ? p : []; } catch { return []; }
  }
  return [];
}

export function ProfileScreen() {
  const isDark = useColorScheme() === 'dark';
  const { data: profile, isLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const updatePrefs = useUpdatePreferences();
  const updatePin = useUpdatePin();
  const clearToken = useAuthStore((s) => s.clearToken);
  const userName = useAuthStore((s) => s.userName);

  const [showPinModal, setShowPinModal] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const colors = {
    bg: isDark ? '#000' : '#F2F2F7',
    card: isDark ? '#1C1C1E' : '#FFFFFF',
    text: isDark ? '#FFF' : '#000',
    sub: isDark ? '#A1A1AA' : '#8E8E93',
    accent: '#1D9E75',
    destructive: '#FF3B30',
    separator: isDark ? '#2C2C2E' : '#E5E5EA',
  };

  const initials = (userName ?? profile?.name ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() ?? '')
    .join('');

  const handleToggle = async (field: string, value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (field === 'apple_watch_sync' && value) {
      try {
        await requestHealthKitPermissions();
      } catch {
        Alert.alert('Apple Health', 'Não foi possível obter permissões. Verifica as definições do iOS.');
        return;
      }
    }
    updatePrefs.mutate({ [field]: value });
  };

  const handleLogout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Terminar sessão', 'Tens a certeza?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => clearToken() },
    ]);
  };

  const handleChangePin = () => {
    if (newPin !== confirmPin) {
      Alert.alert('Erro', 'Os PINs novos não coincidem.');
      return;
    }
    if (newPin.length < 4) {
      Alert.alert('Erro', 'O PIN deve ter pelo menos 4 dígitos.');
      return;
    }
    updatePin.mutate(
      { current_pin: currentPin, new_pin: newPin },
      {
        onSuccess: () => {
          setShowPinModal(false);
          setCurrentPin('');
          setNewPin('');
          setConfirmPin('');
          Alert.alert('Sucesso', 'PIN alterado com sucesso.');
        },
        onError: () => Alert.alert('Erro', 'PIN atual incorreto.'),
      },
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const preferences = profile?.preferences ?? {};
  const target = profile?.current_target ?? {};

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>

        <Text style={[styles.pageTitle, { color: colors.text }]}>Perfil</Text>

        {/* Avatar */}
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <View style={styles.avatarRow}>
            <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={styles.nameCol}>
              <Text style={[styles.userName, { color: colors.text }]}>
                {profile?.name ?? userName ?? 'Utilizador'}
              </Text>
              {profile?.goal && (
                <Text style={[styles.userGoal, { color: colors.sub }]}>
                  {goalLabel(profile.goal)}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Objetivos */}
        <Text style={[styles.sectionHeader, { color: colors.sub }]}>OBJETIVOS</Text>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <RowInfo
            label="TDEE estimado"
            value={target.tdee ? `${Math.round(target.tdee)} kcal` : '—'}
            colors={colors}
          />
          <Separator colors={colors} />
          <RowInfo
            label="Meta calórica diária"
            value={target.calories_kcal ? `${Math.round(target.calories_kcal)} kcal` : '—'}
            colors={colors}
          />
          <Separator colors={colors} />
          <RowInfo
            label="Meta de proteína"
            value={target.protein_g ? `${Math.round(target.protein_g)}g` : '—'}
            colors={colors}
          />
          <Separator colors={colors} />
          <RowInfo
            label="Meta de hidratos"
            value={target.carbs_g ? `${Math.round(target.carbs_g)}g` : '—'}
            colors={colors}
          />
          <Separator colors={colors} />
          <RowInfo
            label="Meta de gordura"
            value={target.fat_g ? `${Math.round(target.fat_g)}g` : '—'}
            colors={colors}
          />
        </View>

        {/* Apple Health */}
        <Text style={[styles.sectionHeader, { color: colors.sub }]}>APPLE HEALTH</Text>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <RowToggle
            label="Sincronizar com Apple Health"
            value={preferences.apple_watch_sync ?? false}
            onChange={(v) => handleToggle('apple_watch_sync', v)}
            colors={colors}
          />
          <Separator colors={colors} />
          <RowToggle
            label="Ajustar calorias com Apple Watch"
            value={preferences.adjust_calories_with_watch ?? false}
            onChange={(v) => handleToggle('adjust_calories_with_watch', v)}
            colors={colors}
            disabled={!preferences.apple_watch_sync}
          />
          {profile?.last_healthkit_sync && (
            <>
              <Separator colors={colors} />
              <RowInfo
                label="Última sincronização"
                value={new Date(profile.last_healthkit_sync).toLocaleTimeString('pt-PT', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                colors={colors}
              />
            </>
          )}
        </View>

        {/* Preferências */}
        <Text style={[styles.sectionHeader, { color: colors.sub }]}>PREFERÊNCIAS</Text>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <RowInfo
            label="Refeições por dia"
            value={`${preferences.meals_per_day ?? 4}`}
            colors={colors}
          />
          {parseDietaryRestrictions(preferences.dietary_restrictions).length > 0 && (
            <>
              <Separator colors={colors} />
              <RowInfo
                label="Restrições alimentares"
                value={parseDietaryRestrictions(preferences.dietary_restrictions).join(', ')}
                colors={colors}
              />
            </>
          )}
        </View>

        {/* Conta */}
        <Text style={[styles.sectionHeader, { color: colors.sub }]}>CONTA</Text>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <RowAction
            label="Alterar PIN"
            icon="key-outline"
            onPress={() => setShowPinModal(true)}
            colors={colors}
          />
          <Separator colors={colors} />
          <RowAction
            label="Terminar sessão"
            icon="log-out-outline"
            onPress={handleLogout}
            colors={colors}
            destructive
          />
        </View>

        <Text style={[styles.version, { color: colors.sub }]}>FuelPT v2.0</Text>
      </ScrollView>

      {/* PIN Change Modal */}
      <Modal visible={showPinModal} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modal, { backgroundColor: colors.card }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Alterar PIN</Text>
            <Pressable onPress={() => setShowPinModal(false)}>
              <Ionicons name="close" size={24} color={colors.sub} />
            </Pressable>
          </View>

          <Text style={[styles.pinLabel, { color: colors.sub }]}>PIN atual</Text>
          <TextInput
            style={[styles.pinInput, { color: colors.text, borderColor: colors.separator }]}
            value={currentPin}
            onChangeText={setCurrentPin}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            placeholder="••••"
            placeholderTextColor={colors.sub}
          />

          <Text style={[styles.pinLabel, { color: colors.sub }]}>Novo PIN</Text>
          <TextInput
            style={[styles.pinInput, { color: colors.text, borderColor: colors.separator }]}
            value={newPin}
            onChangeText={setNewPin}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            placeholder="••••"
            placeholderTextColor={colors.sub}
          />

          <Text style={[styles.pinLabel, { color: colors.sub }]}>Confirmar novo PIN</Text>
          <TextInput
            style={[styles.pinInput, { color: colors.text, borderColor: colors.separator }]}
            value={confirmPin}
            onChangeText={setConfirmPin}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            placeholder="••••"
            placeholderTextColor={colors.sub}
          />

          <Pressable
            style={[styles.pinButton, { backgroundColor: colors.accent }]}
            onPress={handleChangePin}
          >
            {updatePin.isPending ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.pinButtonText}>Alterar PIN</Text>
            )}
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function goalLabel(goal: string): string {
  const map: Record<string, string> = {
    muscle_gain: 'Ganhar músculo',
    fat_loss: 'Perder gordura',
    maintenance: 'Manutenção',
  };
  return map[goal] ?? goal;
}

function Separator({ colors }: { colors: any }) {
  return <View style={[styles.sep, { backgroundColor: colors.separator }]} />;
}

function RowInfo({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.sub }]}>{value}</Text>
    </View>
  );
}

function RowToggle({
  label,
  value,
  onChange,
  colors,
  disabled = false,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  colors: any;
  disabled?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: disabled ? colors.sub : colors.text }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#767577', true: '#1D9E75' }}
        thumbColor="#FFF"
        disabled={disabled}
      />
    </View>
  );
}

function RowAction({
  label,
  icon,
  onPress,
  colors,
  destructive = false,
}: {
  label: string;
  icon: string;
  onPress: () => void;
  colors: any;
  destructive?: boolean;
}) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <Text style={[styles.rowLabel, { color: destructive ? colors.destructive : colors.text }]}>
        {label}
      </Text>
      <Ionicons name={icon as any} size={18} color={destructive ? colors.destructive : colors.sub} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, paddingBottom: 40 },
  pageTitle: { fontSize: 28, fontWeight: '700', marginBottom: 20, marginTop: 10 },
  card: {
    borderRadius: 16,
    marginBottom: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginTop: 16,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFF', fontSize: 20, fontWeight: '700' },
  nameCol: { flex: 1 },
  userName: { fontSize: 18, fontWeight: '600' },
  userGoal: { fontSize: 14, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 50,
  },
  rowLabel: { fontSize: 16, flex: 1 },
  rowValue: { fontSize: 16 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  version: { textAlign: 'center', fontSize: 13, marginTop: 24 },
  modal: { flex: 1, padding: 24 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
  },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  pinLabel: { fontSize: 13, fontWeight: '500', marginBottom: 8, letterSpacing: 0.3 },
  pinInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 18,
    letterSpacing: 4,
    marginBottom: 20,
  },
  pinButton: {
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  pinButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
