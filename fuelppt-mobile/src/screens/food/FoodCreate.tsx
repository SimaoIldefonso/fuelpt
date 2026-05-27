import React from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateFood } from '../../hooks/useFoods';

const foodSchema = z.object({
  name: z.string().min(2, 'Nome muito curto'),
  calories: z.coerce.number().min(0),
  protein: z.coerce.number().min(0),
  carbs: z.coerce.number().min(0),
  fat: z.coerce.number().min(0),
  fiber: z.coerce.number().min(0).optional(),
}).refine(
  data => {
    // Validate roughly if Cals ~= 4*P + 4*C + 9*G
    const calculatedCals = (data.protein * 4) + (data.carbs * 4) + (data.fat * 9);
    // Allowing 15% margin of error for standard food label rounding
    return Math.abs(data.calories - calculatedCals) <= (data.calories * 0.15) + 10;
  },
  {
    message: 'Aviso: Calorias não batem certo com macros (P*4 + C*4 + G*9)',
    path: ['calories']
  }
);

type FoodFormValues = z.infer<typeof foodSchema>;

export const FoodCreateScreen = ({ navigation }: any) => {
  const { control, handleSubmit, watch, formState: { errors } } = useForm<FoodFormValues>({
    resolver: zodResolver(foodSchema),
    defaultValues: {
      name: '',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fiber: 0,
    }
  });

  const createFoodMutation = useCreateFood();

  const onSubmit = (data: FoodFormValues) => {
    createFoodMutation.mutate({
      name: data.name,
      calories_per_100g: data.calories,
      protein_per_100g: data.protein,
      carbs_per_100g: data.carbs,
      fat_per_100g: data.fat,
    }, {
      onSuccess: () => {
        navigation.goBack();
      }
    });
  };

  const values = watch();
  const calculatedRef = (values.protein * 4) + (values.carbs * 4) + (values.fat * 9);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Criar Alimento</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Nome</Text>
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput style={styles.input} onChangeText={onChange} onBlur={onBlur} value={value} placeholder="Ex: Aveia..." placeholderTextColor="#48484A" />
            )}
          />
          {errors.name && <Text style={styles.error}>{errors.name.message}</Text>}
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.label}>Calorias (kcal)</Text>
            <Controller
              control={control}
              name="calories"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput style={styles.input} keyboardType="numeric" onChangeText={onChange} onBlur={onBlur} value={value?.toString()} />
              )}
            />
          </View>

          <View style={[styles.field, { flex: 1, marginLeft: 8 }]}>
            <Text style={styles.label}>Proteína (g)</Text>
            <Controller
              control={control}
              name="protein"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput style={styles.input} keyboardType="numeric" onChangeText={onChange} onBlur={onBlur} value={value?.toString()} />
              )}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.label}>Hidratos (g)</Text>
            <Controller
              control={control}
              name="carbs"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput style={styles.input} keyboardType="numeric" onChangeText={onChange} onBlur={onBlur} value={value?.toString()} />
              )}
            />
          </View>

          <View style={[styles.field, { flex: 1, marginLeft: 8 }]}>
            <Text style={styles.label}>Gordura (g)</Text>
            <Controller
              control={control}
              name="fat"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput style={styles.input} keyboardType="numeric" onChangeText={onChange} onBlur={onBlur} value={value?.toString()} />
              )}
            />
          </View>
        </View>
        
        <View style={styles.field}>
          <Text style={styles.label}>Fibra (g) - Opcional</Text>
          <Controller
            control={control}
            name="fiber"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput style={styles.input} keyboardType="numeric" onChangeText={onChange} onBlur={onBlur} value={value?.toString()} />
            )}
          />
        </View>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>Calorias inseridas: {values.calories || 0} kcal</Text>
          <Text style={styles.infoText}>Calculado por Macros: {calculatedRef} kcal</Text>
          {errors.calories?.message && (
            <Text style={styles.errorWarn}>{errors.calories.message}</Text>
          )}
        </View>

        <TouchableOpacity 
          style={[styles.saveButton, createFoodMutation.isPending && { opacity: 0.7 }]} 
          onPress={handleSubmit(onSubmit)}
          disabled={createFoodMutation.isPending}
        >
          <Text style={styles.saveButtonText}>Gravar Alimento</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scroll: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  field: {
    marginBottom: 16,
  },
  label: {
    color: '#8E8E93',
    fontSize: 14,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1C1C1E',
    color: '#FFF',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  error: {
    color: '#FF453A',
    fontSize: 12,
    marginTop: 4,
  },
  errorWarn: {
    color: '#FF9F0A',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  infoBox: {
    backgroundColor: '#1C1C1E',
    padding: 16,
    borderRadius: 8,
    marginVertical: 16,
  },
  infoText: {
    color: '#E5E5EA',
    fontSize: 14,
    marginBottom: 4,
  },
  saveButton: {
    backgroundColor: '#34C759',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '600',
  },
});
