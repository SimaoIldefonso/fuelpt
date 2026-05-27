import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, FlatList, TouchableOpacity, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFoodSearch } from '../../hooks/useFoods';
import { FoodItem } from '../../components/FoodItem';

export const FoodSearchScreen = ({ navigation }: any) => {
  const [searchText, setSearchText] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'Meus' | 'Recentes' | 'Frequentes'>('Meus');

  // Debounce logic
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchText);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchText]);

  const { data: foods, isLoading } = useFoodSearch(debouncedQuery);

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Header */}
      <View style={styles.header}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#8E8E93" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Pesquisar alimento..."
            placeholderTextColor="#8E8E93"
            value={searchText}
            onChangeText={setSearchText}
          />
          <TouchableOpacity onPress={() => console.log('Scan Barcode')}>
            <Ionicons name="barcode-outline" size={24} color="#0A84FF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* iOS Style Tabs */}
      <View style={styles.tabsContainer}>
        {['Meus', 'Recentes', 'Frequentes'].map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
            onPress={() => setActiveTab(tab as any)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* List */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <Text style={styles.loadingText}>A carregar...</Text>
        ) : (
          <FlatList
            data={foods}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <FoodItem 
                food={item} 
                onDelete={(id) => console.log('Apagar', id)}
                onQuickAdd={(f) => console.log('Adicionado', f)}
              />
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>Sem resultados para mostrar.</Text>
            }
          />
        )}
      </View>

      {/* FAB to create food */}
      <TouchableOpacity 
        style={styles.fab}
        onPress={() => navigation.navigate('FoodCreate')}
      >
        <Ionicons name="add" size={30} color="#FFF" />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    padding: 16,
    backgroundColor: '#1E1E1E',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 16,
    height: '100%',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#1E1E1E',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  tab: {
    marginRight: 20,
    paddingVertical: 6,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#0A84FF',
  },
  tabText: {
    color: '#8E8E93',
    fontSize: 15,
    fontWeight: '500',
  },
  activeTabText: {
    color: '#0A84FF',
    fontWeight: '600',
  },
  listContainer: {
    flex: 1,
  },
  loadingText: {
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 20,
  },
  emptyText: {
    color: '#8E8E93',
    textAlign: 'center',
    marginTop: 40,
  },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0A84FF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
});
