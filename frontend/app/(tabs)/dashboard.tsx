import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  StyleSheet, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, formatCurrency } from '@/src/theme';
import { DashboardData } from '@/src/types';

export default function DashboardScreen() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  const loadDashboard = async () => {
    try {
      const d = await api.getDashboard();
      setData(d);
    } catch {
    } finally { setLoading(false); setRefreshing(false); }
  };

  if (loading) return <SafeAreaView style={styles.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;

  if (!data) return (
    <SafeAreaView style={styles.container}>
      <View style={styles.emptyState}>
        <Ionicons name="bar-chart-outline" size={48} color={Colors.textTertiary} />
        <Text style={styles.emptyText}>Keine Daten verfügbar</Text>
      </View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDashboard(); }} tintColor={Colors.primary} />}
      >
        <Text style={styles.screenTitle}>Übersicht</Text>
        <Text style={styles.subtitle}>Tagesbericht</Text>

        {/* KPI Cards */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { borderColor: Colors.success + '40' }]}>
            <View style={[styles.kpiIcon, { backgroundColor: Colors.successDim }]}>
              <Ionicons name="trending-up" size={20} color={Colors.success} />
            </View>
            <Text style={styles.kpiLabel}>Umsatz heute</Text>
            <Text style={[styles.kpiValue, { color: Colors.success }]}>{formatCurrency(data.revenue_today)}</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: Colors.primary + '40' }]}>
            <View style={[styles.kpiIcon, { backgroundColor: Colors.primaryDim }]}>
              <Ionicons name="receipt-outline" size={20} color={Colors.primary} />
            </View>
            <Text style={styles.kpiLabel}>Verkäufe</Text>
            <Text style={[styles.kpiValue, { color: Colors.primary }]}>{data.sales_count_today}</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: Colors.error + '40' }]}>
            <View style={[styles.kpiIcon, { backgroundColor: Colors.errorDim }]}>
              <Ionicons name="alert-circle-outline" size={20} color={Colors.error} />
            </View>
            <Text style={styles.kpiLabel}>Offene Schulden</Text>
            <Text style={[styles.kpiValue, { color: Colors.error }]}>{formatCurrency(data.total_open_debt)}</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: Colors.warning + '40' }]}>
            <View style={[styles.kpiIcon, { backgroundColor: Colors.warningDim }]}>
              <Ionicons name="warning-outline" size={20} color={Colors.warning} />
            </View>
            <Text style={styles.kpiLabel}>Niedriger Bestand</Text>
            <Text style={[styles.kpiValue, { color: Colors.warning }]}>{data.low_stock_count}</Text>
          </View>
        </View>

        {/* Alerts */}
        {(data.overdue_debts_count > 0 || data.due_today_count > 0) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Erinnerungen</Text>
            {data.due_today_count > 0 && (
              <View style={[styles.alertCard, { borderLeftColor: Colors.error }]}>
                <Ionicons name="time-outline" size={20} color={Colors.error} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertTitle}>{data.due_today_count} Schuld(en) heute fällig</Text>
                  {data.due_today_debts.map(d => (
                    <Text key={d.debt_id} style={styles.alertItem}>{d.customer_name}: {formatCurrency(d.remaining_amount)}</Text>
                  ))}
                </View>
              </View>
            )}
            {data.overdue_debts_count > 0 && (
              <View style={[styles.alertCard, { borderLeftColor: Colors.warning }]}>
                <Ionicons name="alert-outline" size={20} color={Colors.warning} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertTitle}>{data.overdue_debts_count} überfällige Schuld(en)</Text>
                  {data.overdue_debts.map(d => (
                    <Text key={d.debt_id} style={styles.alertItem}>{d.customer_name}: {formatCurrency(d.remaining_amount)}</Text>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {/* Low Stock */}
        {data.low_stock_products.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Niedriger Bestand</Text>
            {data.low_stock_products.map(p => (
              <View key={p.product_id} style={styles.listRow}>
                <View style={styles.listRowIcon}>
                  <Ionicons name="cube-outline" size={18} color={Colors.warning} />
                </View>
                <Text style={styles.listRowName}>{p.name}</Text>
                <Text style={styles.listRowValue}>{p.stock} / {p.min_stock}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Best Sellers */}
        {data.best_sellers.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bestseller</Text>
            {data.best_sellers.map((p, idx) => (
              <View key={p.product_id} style={styles.listRow}>
                <View style={[styles.rankBadge, idx === 0 && styles.rankFirst]}>
                  <Text style={[styles.rankText, idx === 0 && styles.rankTextFirst]}>{idx + 1}</Text>
                </View>
                <Text style={styles.listRowName}>{p.name}</Text>
                <View style={styles.bestSellerMeta}>
                  <Text style={styles.bestSellerQty}>{p.total_qty}x</Text>
                  <Text style={styles.bestSellerRev}>{formatCurrency(p.total_rev)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, paddingBottom: 100 },
  screenTitle: { fontSize: 28, fontWeight: '700', color: Colors.textPrimary },
  subtitle: { color: Colors.textSecondary, fontSize: 14, marginBottom: Spacing.lg },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyText: { color: Colors.textSecondary, fontSize: 16 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.lg },
  kpiCard: { width: '48%', flexGrow: 1, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md },
  kpiIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm },
  kpiLabel: { color: Colors.textSecondary, fontSize: 12, marginBottom: Spacing.xs },
  kpiValue: { fontSize: 22, fontWeight: '700', fontFamily: Fonts.mono },
  section: { marginBottom: Spacing.lg },
  sectionTitle: { color: Colors.textSecondary, fontSize: 14, fontWeight: '600', marginBottom: Spacing.sm, textTransform: 'uppercase', letterSpacing: 1 },
  alertCard: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm, borderLeftWidth: 3 },
  alertTitle: { color: Colors.textPrimary, fontSize: 14, fontWeight: '600' },
  alertItem: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.sm, padding: Spacing.md, marginBottom: Spacing.xs },
  listRowIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.warningDim, alignItems: 'center', justifyContent: 'center' },
  listRowName: { flex: 1, color: Colors.textPrimary, fontSize: 14 },
  listRowValue: { color: Colors.warning, fontSize: 14, fontFamily: Fonts.mono, fontWeight: '600' },
  rankBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.surfaceLight, alignItems: 'center', justifyContent: 'center' },
  rankFirst: { backgroundColor: Colors.primaryDim },
  rankText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '700' },
  rankTextFirst: { color: Colors.primary },
  bestSellerMeta: { alignItems: 'flex-end' },
  bestSellerQty: { color: Colors.textSecondary, fontSize: 13, fontFamily: Fonts.mono },
  bestSellerRev: { color: Colors.primary, fontSize: 13, fontFamily: Fonts.mono, fontWeight: '600' },
});
