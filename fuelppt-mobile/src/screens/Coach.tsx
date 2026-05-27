import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable,
  KeyboardAvoidingView, Platform, FlatList, useColorScheme,
  ActivityIndicator,
} from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useNutritionStore } from '../store/nutritionStore';

interface Message {
  id: string;
  role: 'user' | 'coach';
  content: string;
  created_at: string;
}

async function fetchMessages(): Promise<Message[]> {
  const { data } = await api.get('/api/v1/coach/messages', { params: { limit: 50 } });
  return [...data].reverse();
}

async function sendMessage(content: string): Promise<string> {
  const { data } = await api.post('/api/v1/coach/messages', { message: content });
  return data.reply;
}

export function CoachScreen() {
  const isDark = useColorScheme() === 'dark';
  const [inputText, setInputText] = useState('');
  const [isPanelExpanded, setIsPanelExpanded] = useState(false);
  const listRef = useRef<FlatList>(null);
  const queryClient = useQueryClient();
  const summary = useNutritionStore((s) => s.summary);

  const bg = isDark ? '#000' : '#F2F2F7';
  const cardBg = isDark ? '#1C1C1E' : '#fff';
  const textColor = isDark ? '#fff' : '#000';
  const subTextColor = isDark ? '#A1A1AA' : '#6B7280';
  const bubbleUser = '#1D9E75';
  const bubbleCoach = isDark ? '#2C2C2E' : '#E5E5EA';

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['coach', 'messages'],
    queryFn: fetchMessages,
    staleTime: 30_000,
  });

  const mutation = useMutation({
    mutationFn: sendMessage,
    onMutate: async (content) => {
      const optimistic: Message = {
        id: `tmp-${Date.now()}`,
        role: 'user',
        content,
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<Message[]>(['coach', 'messages'], (old = []) => [
        ...old,
        optimistic,
      ]);
      return { optimistic };
    },
    onSuccess: (reply, _content, context) => {
      const coachMsg: Message = {
        id: `tmp-coach-${Date.now()}`,
        role: 'coach',
        content: reply,
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<Message[]>(['coach', 'messages'], (old = []) => [
        ...old,
        coachMsg,
      ]);
    },
    onError: (_err, _content, context) => {
      queryClient.setQueryData<Message[]>(['coach', 'messages'], (old = []) =>
        old.filter((m) => m.id !== (context as any)?.optimistic?.id),
      );
    },
  });

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text || mutation.isPending) return;
    setInputText('');
    mutation.mutate(text);
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.messageRow, isUser ? styles.messageRowUser : styles.messageRowCoach]}>
        <View
          style={[
            styles.bubble,
            isUser
              ? { backgroundColor: bubbleUser, borderBottomRightRadius: 4 }
              : { backgroundColor: bubbleCoach, borderBottomLeftRadius: 4 },
          ]}
        >
          <Text style={[styles.messageText, { color: isUser ? '#fff' : textColor }]}>
            {item.content}
          </Text>
        </View>
      </View>
    );
  };

  const proteinPct = summary
    ? Math.min((summary.macros.protein.consumed / (summary.macros.protein.goal || 1)) * 100, 100)
    : 0;
  const carbsPct = summary
    ? Math.min((summary.macros.carbs.consumed / (summary.macros.carbs.goal || 1)) * 100, 100)
    : 0;
  const fatPct = summary
    ? Math.min((summary.macros.fats.consumed / (summary.macros.fats.goal || 1)) * 100, 100)
    : 0;

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: cardBg }]}>
        <View style={styles.headerProfile}>
          <View style={[styles.avatar, { backgroundColor: 'rgba(29,158,117,0.15)' }]}>
            <FontAwesome5 name="brain" size={22} color="#1D9E75" />
          </View>
          <View>
            <Text style={[styles.headerTitle, { color: textColor }]}>Coach FuelPT</Text>
            <Text style={[styles.headerSubtitle, { color: subTextColor }]}>Análise em tempo real</Text>
          </View>
        </View>
      </View>

      {/* Nutritional Summary Panel */}
      {summary && (
        <Pressable
          style={[styles.panel, { backgroundColor: cardBg }]}
          onPress={() => setIsPanelExpanded(!isPanelExpanded)}
        >
          <View style={styles.panelHeader}>
            <Text style={[styles.panelTitle, { color: textColor }]}>Hoje</Text>
            <View style={styles.panelRight}>
              <Text style={[styles.panelCalories, { color: '#1D9E75' }]}>
                {summary.calories.consumed} / {summary.calories.goal} kcal
              </Text>
              <Ionicons
                name={isPanelExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={subTextColor}
              />
            </View>
          </View>

          <ProgressBar
            label={`Proteína: ${summary.macros.protein.consumed}/${summary.macros.protein.goal}g`}
            percent={proteinPct}
            color="#EF4444"
            bg={isDark ? '#333' : '#E5E5EA'}
            textColor={subTextColor}
          />

          {isPanelExpanded && (
            <>
              <ProgressBar
                label={`Hidratos: ${summary.macros.carbs.consumed}/${summary.macros.carbs.goal}g`}
                percent={carbsPct}
                color="#F59E0B"
                bg={isDark ? '#333' : '#E5E5EA'}
                textColor={subTextColor}
              />
              <ProgressBar
                label={`Gordura: ${summary.macros.fats.consumed}/${summary.macros.fats.goal}g`}
                percent={fatPct}
                color="#3B82F6"
                bg={isDark ? '#333' : '#E5E5EA'}
                textColor={subTextColor}
              />
            </>
          )}
        </Pressable>
      )}

      {/* Chat */}
      {isLoading ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator color="#1D9E75" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.chatContainer}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <FontAwesome5 name="brain" size={40} color={subTextColor} />
              <Text style={[styles.emptyChatText, { color: textColor }]}>
                Olá! Como posso ajudar hoje?
              </Text>
              <Text style={[styles.emptyChatSub, { color: subTextColor }]}>
                Pergunta sobre nutrição, progresso ou o teu plano.
              </Text>
            </View>
          }
        />
      )}

      {/* Typing indicator */}
      {mutation.isPending && (
        <View style={[styles.typingRow, { backgroundColor: bg }]}>
          <Text style={[styles.typingText, { color: subTextColor }]}>Coach a responder…</Text>
          <ActivityIndicator size="small" color="#1D9E75" style={{ marginLeft: 6 }} />
        </View>
      )}

      {/* Input */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={[styles.inputContainer, { backgroundColor: cardBg }]}>
          <TextInput
            style={[styles.textInput, { color: textColor, backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7' }]}
            placeholder="Mensagem…"
            placeholderTextColor={subTextColor}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
            onSubmitEditing={handleSend}
          />
          <Pressable
            style={[
              styles.sendButton,
              { backgroundColor: inputText.trim() && !mutation.isPending ? '#1D9E75' : (isDark ? '#333' : '#E5E5EA') },
            ]}
            onPress={handleSend}
            disabled={!inputText.trim() || mutation.isPending}
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ProgressBar({
  label, percent, color, bg, textColor,
}: {
  label: string; percent: number; color: string; bg: string; textColor: string;
}) {
  return (
    <View style={styles.progressContainer}>
      <Text style={[styles.progressLabel, { color: textColor }]}>{label}</Text>
      <View style={[styles.progressBg, { backgroundColor: bg }]}>
        <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingTop: 50,
    paddingBottom: 14,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  headerProfile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerSubtitle: { fontSize: 13, marginTop: 1 },
  panel: {
    margin: 12,
    padding: 14,
    borderRadius: 14,
  },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  panelTitle: { fontSize: 14, fontWeight: '600' },
  panelRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  panelCalories: { fontSize: 13, fontWeight: '600' },
  progressContainer: { marginTop: 8 },
  progressLabel: { fontSize: 12, marginBottom: 4 },
  progressBg: { height: 5, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  loadingCenter: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  chatContainer: { padding: 14, paddingBottom: 8 },
  emptyChat: { alignItems: 'center', marginTop: 60, gap: 10, paddingHorizontal: 40 },
  emptyChatText: { fontSize: 18, fontWeight: '600', textAlign: 'center' },
  emptyChatSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  messageRow: { flexDirection: 'row', marginBottom: 10 },
  messageRowUser: { justifyContent: 'flex-end' },
  messageRowCoach: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  messageText: { fontSize: 15, lineHeight: 21 },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  typingText: { fontSize: 13 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.1)',
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    gap: 8,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
});
