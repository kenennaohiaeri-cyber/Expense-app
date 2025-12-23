import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getOverview, OverviewItem } from '../../src/api/api';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useFocusEffect, useRouter } from 'expo-router';

export default function OverviewScreen() {
  const [overview, setOverview] = useState<OverviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const { formatAmount } = useSettingsStore();

  const fetchOverview = async () => {
    try {
      const response = await getOverview();
      setOverview(response.data);
    } catch (error) {
      console.error('Error fetching overview:', error);
    }
  };

  // Polling for real-time sync
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchOverview().finally(() => setLoading(false));
      const interval = setInterval(fetchOverview, 5000);
      return () => clearInterval(interval);
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchOverview();
    setRefreshing(false);
  };

  const handleCategoryPress = (item: OverviewItem) => {
    router.push({
      pathname: '/category-details',
      params: {
        categoryId: item.category_id,
        categoryName: item.category_name,
        budget: item.budget.toString(),
        totalSpent: item.total_spent.toString(),
      },
    });
  };

  const getTotalBudget = () => overview.reduce((sum, item) => sum + item.budget, 0);
  const getTotalSpent = () => overview.reduce((sum, item) => sum + item.total_spent, 0);
  const getOverallStatus = () => {
    const budget = getTotalBudget();
    const spent = getTotalSpent();
    return spent <= budget ? 'Within Budget' : 'Over Budget';
  };

  const renderItem = ({ item }: { item: OverviewItem }) => {
    const progress = item.budget > 0 ? (item.total_spent / item.budget) * 100 : 0;
    const isOverBudget = item.total_spent > item.budget;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => handleCategoryPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={styles.categoryNameContainer}>
            <Ionicons
              name="folder"
              size={20}
              color={isOverBudget ? '#EF4444' : '#4F46E5'}
            />
            <Text style={styles.categoryName}>{item.category_name}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#64748B" />
        </View>

        <View style={styles.amountsRow}>
          <View style={styles.amountItem}>
            <Text style={styles.amountLabel}>Budget</Text>
            <Text style={styles.amountValue}>
              ${item.budget.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </Text>
          </View>
          <View style={styles.amountItem}>
            <Text style={styles.amountLabel}>Spent</Text>
            <Text style={[styles.amountValue, isOverBudget && styles.overBudgetText]}>
              ${item.total_spent.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(progress, 100)}%` },
                isOverBudget && styles.progressOverBudget,
              ]}
            />
          </View>
          <Text style={styles.progressText}>{progress.toFixed(0)}%</Text>
        </View>

        {/* Status Badge */}
        <View
          style={[
            styles.statusBadge,
            isOverBudget ? styles.statusOverBudget : styles.statusWithinBudget,
          ]}
        >
          <Ionicons
            name={isOverBudget ? 'warning' : 'checkmark-circle'}
            size={14}
            color={isOverBudget ? '#EF4444' : '#10B981'}
          />
          <Text
            style={[
              styles.statusText,
              isOverBudget ? styles.statusTextOver : styles.statusTextWithin,
            ]}
          >
            {item.status}
          </Text>
        </View>
      </TouchableOpacity>
    );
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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Overview</Text>
        <Text style={styles.subtitle}>Budget vs Spending</Text>
      </View>

      {/* Summary Card */}
      {overview.length > 0 && (
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Budget</Text>
              <Text style={styles.summaryValue}>
                ${getTotalBudget().toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Spent</Text>
              <Text
                style={[
                  styles.summaryValue,
                  getTotalSpent() > getTotalBudget() && styles.overBudgetText,
                ]}
              >
                ${getTotalSpent().toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.overallStatus,
              getTotalSpent() > getTotalBudget()
                ? styles.overallStatusOver
                : styles.overallStatusWithin,
            ]}
          >
            <Ionicons
              name={getTotalSpent() > getTotalBudget() ? 'warning' : 'checkmark-circle'}
              size={18}
              color={getTotalSpent() > getTotalBudget() ? '#EF4444' : '#10B981'}
            />
            <Text
              style={[
                styles.overallStatusText,
                getTotalSpent() > getTotalBudget()
                  ? styles.statusTextOver
                  : styles.statusTextWithin,
              ]}
            >
              {getOverallStatus()}
            </Text>
          </View>
        </View>
      )}

      {/* Category List */}
      <FlatList
        data={overview}
        renderItem={renderItem}
        keyExtractor={(item) => item.category_id}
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
            <Ionicons name="pie-chart-outline" size={48} color="#64748B" />
            <Text style={styles.emptyText}>No data yet</Text>
            <Text style={styles.emptySubtext}>
              Create categories and add expenses to see your overview
            </Text>
          </View>
        }
      />
    </SafeAreaView>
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
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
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
  summaryCard: {
    backgroundColor: '#1E293B',
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#334155',
    marginHorizontal: 16,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  overallStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  overallStatusWithin: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  overallStatusOver: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  overallStatusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  amountItem: {
    gap: 2,
  },
  amountLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  amountValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  overBudgetText: {
    color: '#EF4444',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#334155',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4F46E5',
    borderRadius: 3,
  },
  progressOverBudget: {
    backgroundColor: '#EF4444',
  },
  progressText: {
    fontSize: 12,
    color: '#94A3B8',
    width: 40,
    textAlign: 'right',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  statusWithinBudget: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  statusOverBudget: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusTextWithin: {
    color: '#10B981',
  },
  statusTextOver: {
    color: '#EF4444',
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
