import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getExpensesByCategory, Expense } from '../src/api/api';
import { useSettingsStore } from '../src/stores/settingsStore';

export default function CategoryDetailsScreen() {
  const { categoryId, categoryName, budget, totalSpent } = useLocalSearchParams<{
    categoryId: string;
    categoryName: string;
    budget: string;
    totalSpent: string;
  }>();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { currency, formatAmount } = useSettingsStore();

  const fetchExpenses = async () => {
    if (!categoryId) return;
    try {
      const response = await getExpensesByCategory(categoryId);
      setExpenses(response.data);
    } catch (error) {
      console.error('Error fetching expenses:', error);
    }
  };

  useEffect(() => {
    fetchExpenses().finally(() => setLoading(false));
  }, [categoryId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchExpenses();
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const budgetNum = parseFloat(budget || '0');
  const spentNum = parseFloat(totalSpent || '0');
  const remaining = budgetNum - spentNum;
  const isOverBudget = spentNum > budgetNum;

  const renderExpense = ({ item }: { item: Expense }) => (
    <View style={styles.expenseCard}>
      <View style={styles.expenseHeader}>
        <View style={styles.expenseAmount}>
          <Text style={styles.currencySymbol}>{currency.symbol}</Text>
          <Text style={styles.amountText}>
            {item.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </Text>
        </View>
        <View style={styles.userBadge}>
          <Ionicons name="person-outline" size={12} color="#94A3B8" />
          <Text style={styles.userName}>{item.user_name}</Text>
        </View>
      </View>
      <View style={styles.expenseFooter}>
        <View style={styles.dateTimeRow}>
          <Ionicons name="calendar-outline" size={14} color="#64748B" />
          <Text style={styles.dateText}>{formatDate(item.date)}</Text>
        </View>
        <View style={styles.dateTimeRow}>
          <Ionicons name="time-outline" size={14} color="#64748B" />
          <Text style={styles.timeText}>{formatTime(item.date)}</Text>
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Summary Header */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <Ionicons
            name="folder"
            size={24}
            color={isOverBudget ? '#EF4444' : '#4F46E5'}
          />
          <Text style={styles.categoryTitle}>{categoryName}</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Budget</Text>
            <Text style={styles.statValue}>
              ${budgetNum.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Spent</Text>
            <Text style={[styles.statValue, isOverBudget && styles.overBudgetText]}>
              ${spentNum.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Remaining</Text>
            <Text
              style={[
                styles.statValue,
                remaining >= 0 ? styles.positiveText : styles.overBudgetText,
              ]}
            >
              ${Math.abs(remaining).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              {remaining < 0 && ' over'}
            </Text>
          </View>
        </View>
      </View>

      {/* Expenses List */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Expense History</Text>
        <Text style={styles.listCount}>{expenses.length} entries</Text>
      </View>

      <FlatList
        data={expenses}
        renderItem={renderExpense}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4F46E5"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="receipt-outline" size={48} color="#64748B" />
            <Text style={styles.emptyText}>No expenses yet</Text>
            <Text style={styles.emptySubtext}>
              Expenses added to this category will appear here
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  summaryCard: {
    backgroundColor: '#1E293B',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  categoryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: '#334155',
  },
  statLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  overBudgetText: {
    color: '#EF4444',
  },
  positiveText: {
    color: '#10B981',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  listTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  listCount: {
    fontSize: 14,
    color: '#64748B',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  expenseCard: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  expenseAmount: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4F46E5',
    marginRight: 2,
  },
  amountText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F172A',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  userName: {
    fontSize: 12,
    color: '#94A3B8',
  },
  expenseFooter: {
    flexDirection: 'row',
    gap: 16,
  },
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    color: '#64748B',
  },
  timeText: {
    fontSize: 13,
    color: '#64748B',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#475569',
    marginTop: 4,
    textAlign: 'center',
  },
});
