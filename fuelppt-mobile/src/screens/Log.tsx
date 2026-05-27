import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, useColorScheme, TextInput,
  FlatList, ActivityIndicator, Modal, KeyboardAvoidingView, Platform,
  Alert, ScrollView, Image,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useFoodSearch, useRecentFoods, Food } from '../hooks/useFoods';
import { api } from '../services/api';

// ── Types ─────────────────────────────────────────────────────────────────────

type Tab = 'search' | 'photo' | 'voice' | 'label';

interface RecognizedFood {
  food_id: string | null;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g: number;
  confidence: number;
  source: string;
}

type RouteParams = {
  mealId: string | null;
  mealType: string;
  mealName: string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

const calcMacro = (per100g: number, grams: number) =>
  Math.round((per100g * grams) / 100);

// ── Main Component ────────────────────────────────────────────────────────────

export function LogScreen() {
  const isDark = useColorScheme() === 'dark';
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { mealName = 'Registar', mealType = 'snack1', mealId: initialMealId = null } =
    (route.params as RouteParams) || {};

  const queryClient = useQueryClient();

  // ── Shared state
  const [activeTab, setActiveTab] = useState<Tab>('search');
  const [currentMealId, setCurrentMealId] = useState<string | null>(initialMealId);

  // ── Search tab
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<Food | null>(null);
  const [quantityText, setQuantityText] = useState('100');
  const [saving, setSaving] = useState(false);

  // ── Photo tab
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [recognizing, setRecognizing] = useState(false);

  // ── Voice tab
  const [voiceText, setVoiceText] = useState('');
  const [parsing, setParsing] = useState(false);

  // ── Recognized foods (shared by photo + voice)
  const [recognized, setRecognized] = useState<RecognizedFood[]>([]);
  const [recQtys, setRecQtys] = useState<Record<number, string>>({});
  const [addingIdx, setAddingIdx] = useState<number | null>(null);

  // ── Label tab
  const [labelUri, setLabelUri] = useState<string | null>(null);
  const [labelScanning, setLabelScanning] = useState(false);
  const [labelResult, setLabelResult] = useState<Record<string, any> | null>(null);
  const [labelSaving, setLabelSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 350);
    return () => clearTimeout(t);
  }, [query]);

  const { data: searchResults, isLoading: searchLoading } = useFoodSearch(debouncedQuery);
  const { data: recentFoods } = useRecentFoods();

  const c = {
    bg: isDark ? '#000' : '#F2F2F7',
    card: isDark ? '#1C1C1E' : '#fff',
    text: isDark ? '#fff' : '#000',
    sub: isDark ? '#A1A1AA' : '#52525B',
    border: isDark ? '#333' : '#E5E5EA',
    green: '#1D9E75',
    inputBg: isDark ? '#2C2C2E' : '#F2F2F7',
    tabActive: isDark ? '#1C1C1E' : '#fff',
  };

  // ── Helpers: get or create meal ────────────────────────────────────────────

  const getOrCreateMeal = async (): Promise<string> => {
    if (currentMealId) return currentMealId;
    const res = await api.post('/api/v1/meals/', { meal_type: mealType });
    const id = res.data.id as string;
    setCurrentMealId(id);
    return id;
  };

  // ── Search tab: add food ────────────────────────────────────────────────────

  const handleSelectFood = (food: Food) => {
    setQuantityText(String(food.serving_size_g ?? 100));
    setSelectedFood(food);
  };

  const handleAddSearchFood = async () => {
    if (!selectedFood) return;
    const grams = parseFloat(quantityText.replace(',', '.'));
    if (!grams || grams <= 0 || grams > 5000) {
      Alert.alert('Quantidade inválida', 'Insere um valor entre 1 e 5000 gramas.');
      return;
    }
    setSaving(true);
    try {
      const mealId = await getOrCreateMeal();
      await api.post(`/api/v1/meals/${mealId}/items`, {
        food_id: selectedFood.id,
        quantity_grams: grams,
        input_method: 'search',
      });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
      setSelectedFood(null);
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Erro', err?.response?.data?.detail ?? 'Não foi possível adicionar o alimento.');
    } finally {
      setSaving(false);
    }
  };

  // ── Photo tab ──────────────────────────────────────────────────────────────

  const handleTakePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permissão necessária', 'Autoriza o acesso à câmara nas definições.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: false,
    });
    if (result.canceled) return;
    const uri = result.assets[0].uri;
    setPhotoUri(uri);
    setRecognized([]);
    await _recognizePhoto(uri);
  };

  const handlePickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (result.canceled) return;
    const uri = result.assets[0].uri;
    setPhotoUri(uri);
    setRecognized([]);
    await _recognizePhoto(uri);
  };

  const _recognizePhoto = async (uri: string) => {
    setRecognizing(true);
    try {
      const formData = new FormData();
      formData.append('file', { uri, type: 'image/jpeg', name: 'photo.jpg' } as any);
      const res = await api.post('/api/v1/ai/recognize-food', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 90000,
      });
      const foods: RecognizedFood[] = res.data.foods ?? [];
      if (foods.length === 0) {
        Alert.alert('Sem resultados', 'Não foi possível identificar alimentos na foto. Tenta com melhor iluminação ou ângulo.');
        return;
      }
      _setRecognizedFoods(foods);
    } catch (err: any) {
      Alert.alert(
        'Erro de reconhecimento',
        err?.response?.data?.detail ?? 'Verifica se o Ollama está a correr com o modelo llava.',
      );
    } finally {
      setRecognizing(false);
    }
  };

  // ── Voice tab ──────────────────────────────────────────────────────────────

  const handleParseVoice = async () => {
    const text = voiceText.trim();
    if (text.length < 3) {
      Alert.alert('Texto muito curto', 'Descreve o que comeste, ex: "200g de frango com 150g de arroz".');
      return;
    }
    setParsing(true);
    try {
      const res = await api.post('/api/v1/ai/parse-text', { text });
      const foods: RecognizedFood[] = res.data.foods ?? [];
      if (foods.length === 0) {
        Alert.alert('Sem resultados', 'Não foram identificados alimentos. Tenta ser mais específico.');
        return;
      }
      _setRecognizedFoods(foods);
    } catch (err: any) {
      Alert.alert('Erro', err?.response?.data?.detail ?? 'Serviço de IA indisponível.');
    } finally {
      setParsing(false);
    }
  };

  // ── Recognized foods shared logic ──────────────────────────────────────────

  const _setRecognizedFoods = (foods: RecognizedFood[]) => {
    setRecognized(foods);
    const qtys: Record<number, string> = {};
    foods.forEach((f, i) => { qtys[i] = String(Math.round(f.grams)); });
    setRecQtys(qtys);
  };

  const handleAddRecognized = async (food: RecognizedFood, idx: number) => {
    const grams = parseFloat((recQtys[idx] ?? '100').replace(',', '.'));
    if (!grams || grams <= 0) {
      Alert.alert('Quantidade inválida');
      return;
    }
    setAddingIdx(idx);
    try {
      const mealId = await getOrCreateMeal();

      // If food isn't in local DB, create it first
      let foodId = food.food_id;
      if (!foodId) {
        const fr = await api.post('/api/v1/foods/', {
          name: food.name,
          calories_per_100g: food.calories_per_100g,
          protein_per_100g: food.protein_per_100g,
          carbs_per_100g: food.carbs_per_100g,
          fat_per_100g: food.fat_per_100g,
        });
        foodId = fr.data.id;
      }

      await api.post(`/api/v1/meals/${mealId}/items`, {
        food_id: foodId,
        quantity_grams: grams,
        input_method: activeTab === 'photo' ? 'photo' : 'voice',
        ai_confidence: food.confidence,
      });

      queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
      setRecognized((prev) => prev.filter((_, i) => i !== idx));
    } catch (err: any) {
      Alert.alert('Erro', err?.response?.data?.detail ?? 'Não foi possível adicionar.');
    } finally {
      setAddingIdx(null);
    }
  };

  const handleAddAllRecognized = async () => {
    for (let i = 0; i < recognized.length; i++) {
      await handleAddRecognized(recognized[i], i);
    }
    navigation.goBack();
  };

  // ── Label tab ──────────────────────────────────────────────────────────────

  const handlePickLabel = async (fromCamera: boolean) => {
    const picker = fromCamera
      ? ImagePicker.launchCameraAsync
      : ImagePicker.launchImageLibraryAsync;

    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permissão necessária', 'Autoriza o acesso à câmara nas definições.');
        return;
      }
    }

    const result = await picker({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;

    const uri = result.assets[0].uri;
    setLabelUri(uri);
    setLabelResult(null);
    setLabelScanning(true);

    try {
      const formData = new FormData();
      formData.append('file', { uri, type: 'image/jpeg', name: 'label.jpg' } as any);
      const res = await api.post('/api/v1/ai/analyze-label', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 90000,
      });
      setLabelResult(res.data);
    } catch (err: any) {
      Alert.alert(
        'Erro ao ler rótulo',
        err?.response?.data?.detail ?? 'Verifica se o Ollama está a correr com o modelo llava.',
      );
      setLabelUri(null);
    } finally {
      setLabelScanning(false);
    }
  };

  const handleSaveLabelFood = async () => {
    if (!labelResult) return;
    setLabelSaving(true);
    try {
      const fr = await api.post('/api/v1/foods/', {
        name: labelResult.name,
        calories_per_100g: labelResult.calories_per_100g,
        protein_per_100g: labelResult.protein_per_100g,
        carbs_per_100g: labelResult.carbs_per_100g,
        fat_per_100g: labelResult.fat_per_100g,
      });
      const savedFoodId = fr.data.id;
      queryClient.invalidateQueries({ queryKey: ['foods'] });
      Alert.alert(
        'Guardado!',
        `"${labelResult.name}" foi adicionado à base de dados.`,
        [
          {
            text: 'Adicionar à refeição',
            onPress: async () => {
              const mealId = await getOrCreateMeal();
              await api.post(`/api/v1/meals/${mealId}/items`, {
                food_id: savedFoodId,
                quantity_grams: labelResult.serving_size_g ?? 100,
                input_method: 'label_scan',
              });
              queryClient.invalidateQueries({ queryKey: ['dashboard', 'today'] });
              navigation.goBack();
            },
          },
          { text: 'OK', style: 'cancel' },
        ],
      );
      setLabelUri(null);
      setLabelResult(null);
    } catch (err: any) {
      Alert.alert('Erro', err?.response?.data?.detail ?? 'Não foi possível guardar o alimento.');
    } finally {
      setLabelSaving(false);
    }
  };

  // ── Render helpers ─────────────────────────────────────────────────────────

  const renderFoodRow = ({ item }: { item: Food }) => (
    <Pressable
      style={[styles.foodRow, { backgroundColor: c.card, borderBottomColor: c.border }]}
      onPress={() => handleSelectFood(item)}
    >
      <View style={styles.foodInfo}>
        <Text style={[styles.foodName, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
        {item.brand && <Text style={[styles.foodBrand, { color: c.sub }]}>{item.brand}</Text>}
        <Text style={[styles.foodMacros, { color: c.sub }]}>
          {Math.round(item.calories)} kcal · P {Math.round(item.protein)}g · HC {Math.round(item.carbs)}g · G {Math.round(item.fat)}g
        </Text>
      </View>
      <Ionicons name="add-circle" size={28} color={c.green} />
    </Pressable>
  );

  const previewGrams = parseFloat(quantityText.replace(',', '.')) || 0;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: c.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: c.border, backgroundColor: c.card }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={8}>
          <Ionicons name="chevron-down" size={24} color={c.green} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: c.text }]}>{mealName}</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Tab bar */}
      <View style={[styles.tabBar, { backgroundColor: c.card, borderBottomColor: c.border }]}>
        {([
          { id: 'search', icon: 'search', label: 'Pesquisar' },
          { id: 'photo', icon: 'camera', label: 'Foto' },
          { id: 'voice', icon: 'mic', label: 'Voz' },
          { id: 'label', icon: 'barcode', label: 'Rótulo' },
        ] as const).map((tab) => (
          <Pressable
            key={tab.id}
            style={[styles.tab, activeTab === tab.id && { borderBottomColor: c.green, borderBottomWidth: 2 }]}
            onPress={() => { setActiveTab(tab.id); setRecognized([]); }}
          >
            <Ionicons
              name={activeTab === tab.id ? tab.icon : `${tab.icon}-outline` as any}
              size={20}
              color={activeTab === tab.id ? c.green : c.sub}
            />
            <Text style={[styles.tabLabel, { color: activeTab === tab.id ? c.green : c.sub }]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ── SEARCH TAB ── */}
      {activeTab === 'search' && (
        <>
          <View style={[styles.searchWrap, { backgroundColor: c.card, borderBottomColor: c.border }]}>
            <View style={[styles.searchRow, { backgroundColor: c.inputBg }]}>
              <Ionicons name="search" size={18} color={c.sub} />
              <TextInput
                style={[styles.searchInput, { color: c.text }]}
                placeholder="Pesquisar alimento…"
                placeholderTextColor={c.sub}
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
                autoFocus
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery('')} hitSlop={6}>
                  <Ionicons name="close-circle" size={18} color={c.sub} />
                </Pressable>
              )}
            </View>
          </View>

          {searchLoading ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={c.green} />
          ) : (
            <FlatList
              data={debouncedQuery.length >= 2 ? (searchResults ?? []) : (recentFoods ?? [])}
              keyExtractor={(item) => item.id}
              renderItem={renderFoodRow}
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                debouncedQuery.length < 2 && (recentFoods?.length ?? 0) > 0 ? (
                  <Text style={[styles.sectionHeader, { color: c.sub }]}>Recentes</Text>
                ) : null
              }
              ListEmptyComponent={
                debouncedQuery.length >= 2 ? (
                  <View style={styles.emptyState}>
                    <Ionicons name="search-outline" size={48} color={c.sub} />
                    <Text style={[styles.emptyTitle, { color: c.text }]}>Sem resultados</Text>
                    <Text style={[styles.emptySub, { color: c.sub }]}>Tenta outro nome.</Text>
                  </View>
                ) : null
              }
            />
          )}
        </>
      )}

      {/* ── PHOTO TAB ── */}
      {activeTab === 'photo' && (
        <ScrollView contentContainerStyle={styles.tabContent} keyboardShouldPersistTaps="handled">
          {!photoUri && !recognizing && recognized.length === 0 && (
            <View style={styles.photoActions}>
              <Pressable
                style={[styles.photoBtn, { backgroundColor: c.card, borderColor: c.border }]}
                onPress={handleTakePhoto}
              >
                <Ionicons name="camera" size={36} color={c.green} />
                <Text style={[styles.photoBtnTitle, { color: c.text }]}>Tirar Foto</Text>
                <Text style={[styles.photoBtnSub, { color: c.sub }]}>Usa a câmara</Text>
              </Pressable>
              <Pressable
                style={[styles.photoBtn, { backgroundColor: c.card, borderColor: c.border }]}
                onPress={handlePickFromLibrary}
              >
                <Ionicons name="images" size={36} color={c.green} />
                <Text style={[styles.photoBtnTitle, { color: c.text }]}>Galeria</Text>
                <Text style={[styles.photoBtnSub, { color: c.sub }]}>Escolher foto</Text>
              </Pressable>
            </View>
          )}

          {photoUri && (
            <View style={styles.photoPreviewWrap}>
              <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
              {!recognizing && (
                <Pressable
                  style={[styles.retakeBtn, { backgroundColor: c.card }]}
                  onPress={() => { setPhotoUri(null); setRecognized([]); }}
                >
                  <Ionicons name="camera-outline" size={16} color={c.green} />
                  <Text style={[styles.retakeBtnText, { color: c.green }]}>Nova foto</Text>
                </Pressable>
              )}
            </View>
          )}

          {recognizing && (
            <View style={styles.analyzingWrap}>
              <ActivityIndicator size="large" color={c.green} />
              <Text style={[styles.analyzingText, { color: c.sub }]}>A analisar a foto com IA…</Text>
              <Text style={[styles.analyzingHint, { color: c.sub }]}>Pode demorar 20–40 segundos</Text>
            </View>
          )}

          {recognized.length > 0 && <RecognizedList recognized={recognized} recQtys={recQtys} setRecQtys={setRecQtys} addingIdx={addingIdx} onAdd={handleAddRecognized} onAddAll={handleAddAllRecognized} c={c} />}
        </ScrollView>
      )}

      {/* ── VOICE TAB ── */}
      {activeTab === 'voice' && (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView contentContainerStyle={styles.tabContent} keyboardShouldPersistTaps="handled">
            {recognized.length === 0 && (
              <View style={[styles.voiceCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <Ionicons name="mic" size={32} color={c.green} style={{ marginBottom: 12 }} />
                <Text style={[styles.voiceTitle, { color: c.text }]}>Descreve o que comeste</Text>
                <Text style={[styles.voiceSub, { color: c.sub }]}>
                  Ex: "200g de frango grelhado com arroz e salada"
                </Text>
                <TextInput
                  style={[styles.voiceInput, { color: c.text, backgroundColor: c.inputBg, borderColor: c.border }]}
                  value={voiceText}
                  onChangeText={setVoiceText}
                  placeholder="Escreve o que comeste…"
                  placeholderTextColor={c.sub}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  returnKeyType="done"
                />
                <Pressable
                  style={[styles.analyzeBtn, { opacity: (voiceText.trim().length < 3 || parsing) ? 0.4 : 1 }]}
                  onPress={handleParseVoice}
                  disabled={voiceText.trim().length < 3 || parsing}
                >
                  {parsing ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={18} color="#fff" />
                      <Text style={styles.analyzeBtnText}>Analisar com IA</Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}

            {recognized.length > 0 && (
              <>
                <Pressable style={styles.clearBtn} onPress={() => { setRecognized([]); setVoiceText(''); }}>
                  <Ionicons name="arrow-back" size={16} color={c.green} />
                  <Text style={[styles.clearBtnText, { color: c.green }]}>Recomeçar</Text>
                </Pressable>
                <RecognizedList recognized={recognized} recQtys={recQtys} setRecQtys={setRecQtys} addingIdx={addingIdx} onAdd={handleAddRecognized} onAddAll={handleAddAllRecognized} c={c} />
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* ── LABEL TAB ── */}
      {activeTab === 'label' && (
        <ScrollView contentContainerStyle={styles.tabContent} keyboardShouldPersistTaps="handled">
          {!labelUri && !labelScanning && !labelResult && (
            <View style={[styles.voiceCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <Ionicons name="scan" size={36} color={c.green} style={{ marginBottom: 8 }} />
              <Text style={[styles.voiceTitle, { color: c.text }]}>Fotografar rótulo nutricional</Text>
              <Text style={[styles.voiceSub, { color: c.sub }]}>
                A IA lê os valores por 100g automaticamente
              </Text>
              <View style={styles.photoActions}>
                <Pressable
                  style={[styles.photoBtn, { backgroundColor: c.inputBg, borderColor: c.border }]}
                  onPress={() => handlePickLabel(true)}
                >
                  <Ionicons name="camera" size={28} color={c.green} />
                  <Text style={[styles.photoBtnTitle, { color: c.text }]}>Câmara</Text>
                </Pressable>
                <Pressable
                  style={[styles.photoBtn, { backgroundColor: c.inputBg, borderColor: c.border }]}
                  onPress={() => handlePickLabel(false)}
                >
                  <Ionicons name="images" size={28} color={c.green} />
                  <Text style={[styles.photoBtnTitle, { color: c.text }]}>Galeria</Text>
                </Pressable>
              </View>
            </View>
          )}

          {labelUri && (
            <Image source={{ uri: labelUri }} style={styles.photoPreview} resizeMode="cover" />
          )}

          {labelScanning && (
            <View style={styles.analyzingWrap}>
              <ActivityIndicator size="large" color={c.green} />
              <Text style={[styles.analyzingText, { color: c.sub }]}>A ler o rótulo…</Text>
              <Text style={[styles.analyzingHint, { color: c.sub }]}>Pode demorar 20–40 segundos</Text>
            </View>
          )}

          {labelResult && (
            <View style={[styles.recCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[styles.recFoodName, { color: c.text }]}>{labelResult.name}</Text>
              <Text style={[styles.voiceSub, { color: c.sub, textAlign: 'left' }]}>
                Valores por 100g
              </Text>
              <View style={[styles.macroRow, { backgroundColor: c.inputBg, marginBottom: 8 }]}>
                <MacroPill label="kcal" value={Math.round(labelResult.calories_per_100g)} color={c.green} />
                <MacroPill label="Prot" value={Math.round(labelResult.protein_per_100g)} color="#EF4444" />
                <MacroPill label="HC" value={Math.round(labelResult.carbs_per_100g)} color="#F59E0B" />
                <MacroPill label="Gord" value={Math.round(labelResult.fat_per_100g)} color="#3B82F6" />
              </View>
              {labelResult.serving_size_g && (
                <Text style={[styles.voiceSub, { color: c.sub, textAlign: 'left' }]}>
                  Dose sugerida: {labelResult.serving_size_g}g
                </Text>
              )}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <Pressable
                  style={[styles.recAddBtn, { flex: 0, paddingHorizontal: 16, backgroundColor: c.inputBg }]}
                  onPress={() => { setLabelUri(null); setLabelResult(null); }}
                >
                  <Text style={{ color: c.green, fontSize: 15, fontWeight: '600' }}>Nova foto</Text>
                </Pressable>
                <Pressable
                  style={[styles.recAddBtn, { flex: 1, opacity: labelSaving ? 0.6 : 1 }]}
                  onPress={handleSaveLabelFood}
                  disabled={labelSaving}
                >
                  {labelSaving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.recAddBtnText}>Guardar alimento</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* ── SEARCH: Quantity modal ── */}
      <Modal visible={!!selectedFood} transparent animationType="slide" onRequestClose={() => setSelectedFood(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setSelectedFood(null)} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalSheet}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? '#1C1C1E' : '#fff' }]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.modalFoodName, { color: c.text }]} numberOfLines={2}>{selectedFood?.name}</Text>
            {selectedFood?.brand && <Text style={[styles.modalBrand, { color: c.sub }]}>{selectedFood.brand}</Text>}
            <Text style={[styles.modalQtyLabel, { color: c.sub }]}>Quantidade (gramas)</Text>
            <TextInput
              style={[styles.modalQtyInput, { color: c.text, borderColor: c.border, backgroundColor: c.inputBg }]}
              value={quantityText}
              onChangeText={setQuantityText}
              keyboardType="decimal-pad"
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleAddSearchFood}
            />
            {selectedFood && previewGrams > 0 && (
              <View style={[styles.macroRow, { backgroundColor: c.inputBg }]}>
                <MacroPill label="kcal" value={calcMacro(selectedFood.calories, previewGrams)} color="#1D9E75" />
                <MacroPill label="Prot" value={calcMacro(selectedFood.protein, previewGrams)} color="#EF4444" />
                <MacroPill label="HC" value={calcMacro(selectedFood.carbs, previewGrams)} color="#F59E0B" />
                <MacroPill label="Gord" value={calcMacro(selectedFood.fat, previewGrams)} color="#3B82F6" />
              </View>
            )}
            <Pressable style={[styles.modalAddBtn, saving && { opacity: 0.6 }]} onPress={handleAddSearchFood} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalAddBtnText}>Adicionar à refeição</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function RecognizedList({
  recognized, recQtys, setRecQtys, addingIdx, onAdd, onAddAll, c,
}: {
  recognized: RecognizedFood[];
  recQtys: Record<number, string>;
  setRecQtys: React.Dispatch<React.SetStateAction<Record<number, string>>>;
  addingIdx: number | null;
  onAdd: (food: RecognizedFood, idx: number) => void;
  onAddAll: () => void;
  c: Record<string, string>;
}) {
  return (
    <View style={styles.recognizedWrap}>
      <View style={styles.recognizedHeader}>
        <Text style={[styles.sectionHeader, { color: c.sub, marginBottom: 0 }]}>
          {recognized.length} alimento{recognized.length !== 1 ? 's' : ''} identificado{recognized.length !== 1 ? 's' : ''}
        </Text>
        {recognized.length > 1 && (
          <Pressable style={styles.addAllBtn} onPress={onAddAll}>
            <Text style={[styles.addAllBtnText, { color: c.green }]}>Adicionar todos</Text>
          </Pressable>
        )}
      </View>

      {recognized.map((food, idx) => {
        const grams = parseFloat((recQtys[idx] ?? '100').replace(',', '.')) || 0;
        const isAdding = addingIdx === idx;
        return (
          <View key={idx} style={[styles.recCard, { backgroundColor: c.card, borderColor: c.border }]}>
            <View style={styles.recCardHeader}>
              <Text style={[styles.recFoodName, { color: c.text }]} numberOfLines={2}>{food.name}</Text>
              <View style={[styles.confidenceBadge, { backgroundColor: food.confidence >= 0.8 ? '#D1FAE5' : '#FEF3C7' }]}>
                <Text style={[styles.confidenceText, { color: food.confidence >= 0.8 ? '#065F46' : '#92400E' }]}>
                  {Math.round(food.confidence * 100)}%
                </Text>
              </View>
            </View>

            <View style={styles.recMacros}>
              <MacroPill label="kcal" value={calcMacro(food.calories_per_100g, grams)} color="#1D9E75" />
              <MacroPill label="P" value={calcMacro(food.protein_per_100g, grams)} color="#EF4444" />
              <MacroPill label="HC" value={calcMacro(food.carbs_per_100g, grams)} color="#F59E0B" />
              <MacroPill label="G" value={calcMacro(food.fat_per_100g, grams)} color="#3B82F6" />
            </View>

            <View style={styles.recCardFooter}>
              <View style={[styles.recQtyWrap, { borderColor: c.border, backgroundColor: c.inputBg }]}>
                <TextInput
                  style={[styles.recQtyInput, { color: c.text }]}
                  value={recQtys[idx] ?? '100'}
                  onChangeText={(v) => setRecQtys((prev) => ({ ...prev, [idx]: v }))}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                />
                <Text style={[styles.recQtyUnit, { color: c.sub }]}>g</Text>
              </View>
              <Pressable
                style={[styles.recAddBtn, isAdding && { opacity: 0.6 }]}
                onPress={() => onAdd(food, idx)}
                disabled={isAdding}
              >
                {isAdding ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.recAddBtnText}>Adicionar</Text>
                )}
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function MacroPill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.macroPill}>
      <Text style={[styles.macroPillValue, { color }]}>{value}</Text>
      <Text style={styles.macroPillLabel}>{label}</Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 17, fontWeight: '600' },

  // Tabs
  tabBar: {
    flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12,
  },
  tabLabel: { fontSize: 13, fontWeight: '500' },

  // Search
  searchWrap: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 40, borderRadius: 10, gap: 8 },
  searchInput: { flex: 1, fontSize: 15 },
  sectionHeader: { fontSize: 12, fontWeight: '600', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  foodRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  foodInfo: { flex: 1 },
  foodName: { fontSize: 15, fontWeight: '500', marginBottom: 2 },
  foodBrand: { fontSize: 12, marginBottom: 3 },
  foodMacros: { fontSize: 12 },
  emptyState: { marginTop: 80, alignItems: 'center', paddingHorizontal: 40, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '600', marginTop: 8 },
  emptySub: { fontSize: 14, textAlign: 'center' },

  // Tab content
  tabContent: { padding: 16, gap: 16 },

  // Photo
  photoActions: { flexDirection: 'row', gap: 12 },
  photoBtn: { flex: 1, alignItems: 'center', padding: 20, borderRadius: 16, borderWidth: 1, gap: 8 },
  photoBtnTitle: { fontSize: 15, fontWeight: '600' },
  photoBtnSub: { fontSize: 12 },
  photoPreviewWrap: { position: 'relative' },
  photoPreview: { width: '100%', height: 200, borderRadius: 12 },
  retakeBtn: { position: 'absolute', top: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, gap: 4 },
  retakeBtnText: { fontSize: 13, fontWeight: '500' },
  analyzingWrap: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  analyzingText: { fontSize: 16, fontWeight: '500' },
  analyzingHint: { fontSize: 13 },

  // Voice
  voiceCard: { padding: 20, borderRadius: 16, borderWidth: 1, alignItems: 'center', gap: 8 },
  voiceTitle: { fontSize: 17, fontWeight: '600' },
  voiceSub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  voiceInput: { width: '100%', borderRadius: 12, borderWidth: 1, padding: 12, fontSize: 15, minHeight: 80, marginTop: 8 },
  analyzeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1D9E75', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 14, marginTop: 4 },
  analyzeBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  clearBtnText: { fontSize: 14, fontWeight: '500' },

  // Recognized foods
  recognizedWrap: { gap: 12 },
  recognizedHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  addAllBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  addAllBtnText: { fontSize: 14, fontWeight: '600' },
  recCard: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 12 },
  recCardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  recFoodName: { flex: 1, fontSize: 15, fontWeight: '600' },
  confidenceBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  confidenceText: { fontSize: 12, fontWeight: '600' },
  recMacros: { flexDirection: 'row', gap: 8 },
  recCardFooter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recQtyWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  recQtyInput: { fontSize: 16, fontWeight: '600', minWidth: 48, textAlign: 'center' },
  recQtyUnit: { fontSize: 14 },
  recAddBtn: { flex: 1, backgroundColor: '#1D9E75', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  recAddBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  // Macros
  macroRow: { flexDirection: 'row', borderRadius: 12, padding: 12, marginBottom: 16, justifyContent: 'space-around' },
  macroPill: { alignItems: 'center' },
  macroPillValue: { fontSize: 17, fontWeight: '700' },
  macroPillLabel: { fontSize: 11, color: '#888', marginTop: 2 },

  // Search modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: { justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHandle: { width: 36, height: 4, backgroundColor: '#C7C7CC', borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  modalFoodName: { fontSize: 19, fontWeight: '700', marginBottom: 4 },
  modalBrand: { fontSize: 13, marginBottom: 20 },
  modalQtyLabel: { fontSize: 13, marginBottom: 8 },
  modalQtyInput: { fontSize: 22, fontWeight: '600', textAlign: 'center', borderWidth: 1, borderRadius: 12, paddingVertical: 14, marginBottom: 16 },
  modalAddBtn: { backgroundColor: '#1D9E75', padding: 16, borderRadius: 14, alignItems: 'center' },
  modalAddBtnText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
