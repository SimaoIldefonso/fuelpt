import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable,
  useColorScheme, Alert, ActivityIndicator,
  KeyboardAvoidingView, TouchableWithoutFeedback, Keyboard, Platform,
} from 'react-native';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';

export function LoginScreen() {
  const isDark = useColorScheme() === 'dark';
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const setToken = useAuthStore((s) => s.setToken);

  const colors = {
    bg: isDark ? '#000' : '#fff',
    text: isDark ? '#fff' : '#000',
    inputBg: isDark ? '#1C1C1E' : '#F2F2F7',
    secondary: isDark ? '#A1A1AA' : '#6B7280',
  };

  const handleLogin = async () => {
    if (pin.length < 4) {
      Alert.alert('PIN inválido', 'O PIN deve ter pelo menos 4 dígitos.');
      return;
    }
    Keyboard.dismiss();
    setLoading(true);
    try {
      const res = await api.post('/api/v1/auth/login', { pin });
      setToken(res.data.access_token, res.data.user_id, res.data.name);
    } catch {
      Alert.alert('Erro', 'PIN incorreto. Tenta novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={styles.inner}>
          <View style={styles.content}>
            <Text style={[styles.title, { color: colors.text }]}>Bem-vindo de volta</Text>
            <Text style={[styles.subtitle, { color: colors.secondary }]}>
              Insere o teu PIN para continuar
            </Text>

            <TextInput
              style={[styles.pinInput, { backgroundColor: colors.inputBg, color: colors.text }]}
              value={pin}
              onChangeText={setPin}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              placeholder="••••"
              placeholderTextColor={colors.secondary}
              textAlign="center"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              autoFocus
            />

            <Pressable
              style={[styles.button, (loading || pin.length < 4) && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading || pin.length < 4}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Entrar</Text>
              )}
            </Pressable>
          </View>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 16, marginBottom: 40, textAlign: 'center' },
  pinInput: {
    fontSize: 32,
    padding: 20,
    borderRadius: 16,
    width: 200,
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: 32,
  },
  button: {
    backgroundColor: '#1D9E75',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: 200,
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
});
