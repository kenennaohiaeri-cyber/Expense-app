import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { getCategories, createExpense, Category } from '../../src/api/api';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useFocusEffect, useRouter } from 'expo-router';

export default function AddExpenseScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [amount, setAmount] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const { currency, formatAmount } = useSettingsStore();

  const fetchCategories = async () => {
    try {
      const response = await getCategories();
      setCategories(response.data);
      if (response.data.length > 0 && !selectedCategory) {
        setSelectedCategory(response.data[0].id);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchCategories().finally(() => setLoading(false));
  }, []);

  // Polling for real-time sync
  useFocusEffect(
    useCallback(() => {
      fetchCategories();
      const interval = setInterval(fetchCategories, 5000);
      return () => clearInterval(interval);
    }, [])
  );

  const handleSave = async () => {
    if (!amount.trim() || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      Alert.alert('Error', 'Please enter a valid expense amount');
      return;
    }
    if (!selectedCategory) {
      Alert.alert('Error', 'Please select a category');
      return;
    }

    setSaving(true);
    try {
      await createExpense(parseFloat(amount), selectedCategory);
      setAmount('');
      Alert.alert('Success', 'Expense added successfully', [
        { text: 'OK' },
        { text: 'View Overview', onPress: () => router.push('/(tabs)/overview') },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to add expense');
    } finally {
      setSaving(false);
    }
  };

  const goToBudgetSetup = () => {
    router.push('/(tabs)/budget');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Add Expense</Text>
            <Text style={styles.subtitle}>Log a new expense</Text>
          </View>

          {categories.length === 0 ? (
            // No categories message
            <View style={styles.noCategoriesCard}>
              <Ionicons name="alert-circle-outline" size={48} color="#F59E0B" />
              <Text style={styles.noCategoriesTitle}>No Categories Yet</Text>
              <Text style={styles.noCategoriesText}>
                Please create a category first before adding expenses
              </Text>
              <TouchableOpacity style={styles.goToBudgetButton} onPress={goToBudgetSetup}>
                <Ionicons name="arrow-forward" size={20} color="#fff" />
                <Text style={styles.goToBudgetText}>Go to Budget Setup</Text>
              </TouchableOpacity>
            </View>
          ) : (
            // Add Expense Form
            <View style={styles.formCard}>
              {/* Amount Input */}
              <View style={styles.amountSection}>
                <Text style={styles.amountLabel}>Amount</Text>
                <View style={styles.amountInputContainer}>
                  <Text style={styles.currencySymbol}>{currency.symbol}</Text>
                  <TextInput
                    style={styles.amountInput}
                    placeholder="0.00"
                    placeholderTextColor="#64748B"
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              {/* Category Picker */}
              <View style={styles.categorySection}>
                <Text style={styles.categoryLabel}>Category</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={selectedCategory}
                    onValueChange={(value) => setSelectedCategory(value)}
                    style={styles.picker}
                    dropdownIconColor="#94A3B8"
                  >
                    {categories.map((cat) => (
                      <Picker.Item
                        key={cat.id}
                        label={`${cat.name} (Budget: $${cat.budget.toLocaleString()})`}
                        value={cat.id}
                        color={Platform.OS === 'ios' ? '#F8FAFC' : '#000'}
                      />
                    ))}
                  </Picker>
                </View>
                <Text style={styles.categoryHint}>
                  Select the category for this expense
                </Text>
              </View>

              {/* Date/Time Info */}
              <View style={styles.dateInfo}>
                <Ionicons name="time-outline" size={16} color="#64748B" />
                <Text style={styles.dateText}>
                  Date & time will be recorded automatically
                </Text>
              </View>

              {/* Save Button */}
              <TouchableOpacity
                style={[styles.saveButton, saving && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="add-circle" size={20} color="#fff" />
                    <Text style={styles.saveButtonText}>Save Expense</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 4,
  },
  formCard: {
    backgroundColor: '#1E293B',
    marginHorizontal: 20,
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  amountSection: {
    marginBottom: 24,
  },
  amountLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 8,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '600',
    color: '#4F46E5',
    paddingLeft: 16,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: 'bold',
    color: '#F8FAFC',
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  categorySection: {
    marginBottom: 20,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 8,
  },
  pickerContainer: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  picker: {
    color: '#F8FAFC',
    height: Platform.OS === 'ios' ? 150 : 50,
  },
  categoryHint: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
  dateInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
  },
  dateText: {
    fontSize: 13,
    color: '#64748B',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F46E5',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  noCategoriesCard: {
    backgroundColor: '#1E293B',
    marginHorizontal: 20,
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  noCategoriesTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F8FAFC',
    marginTop: 16,
  },
  noCategoriesText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  goToBudgetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4F46E5',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    gap: 8,
    marginTop: 20,
  },
  goToBudgetText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
