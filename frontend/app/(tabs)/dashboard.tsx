import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, ActivityIndicator, StyleSheet, RefreshControl,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { Colors, Spacing, Radius, Fonts, formatCurrency } from '@/src/theme';
import { GlassCard, SectionHeader, AccentLine } from '@/src/components';
import { DashboardData } from '@/src/types';

function KPICard({ icon, iconBg, label, value, valueColor, delay }: any) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()} style={s.kpiCard}>
      <View style={[s.kpiIcon, { backgroundColor: iconBg }]}>{icon}</View>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={[s.kpiValue, { color: valueColor }]}>{value}</Text>
    </Animated.View>
  );
}

export default function DashboardScreen() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => { load(); }, []));
  const load = async () => {
    try { setData(await api.getDashboard()); } catch {} finally { setLoading(false); setRefreshing(false); }
  };

  if (loading) return <SafeAreaView style={s.container}><ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} /></SafeAreaView>;
  if (!data) return (
    <SafeAreaView style={s.container}>
      <View style={s.empty}><Ionicons name="bar-chart-outline" size={52} color={Colors.textTertiary} /><Text style={s.emptyText}>Keine Daten</Text></View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.primary} />}>

        <Animated.View entering={FadeIn}>
          <Text style={s.title}>Übersicht</Text>
          <Text style={s.sub}>Tagesbericht</Text>
        </Animated.View>

        {/* KPI Grid */}
        <View style={s.kpiGrid}>
          <KPICard delay={80}
            icon={<Ionicons name="trending-up" size={20} color={Colors.success} />}
            iconBg={Colors.successDim} label="Umsatz heute"
            value={formatCurrency(data.revenue_today)} valueColor={Colors.success}
          />
          <KPICard delay={120}
            icon={<Ionicons name="receipt-outline" size={20} color={Colors.primary} />}
            iconBg={Colors.primaryDim} label="Verkäufe"
            value={data.sales_count_today.toString()} valueColor={Colors.primary}
          />
          <KPICard delay={160}
            icon={<Ionicons name="alert-circle-outline" size={20} color={Colors.error} />}
            iconBg={Colors.errorDim} label="Offene Schulden"
            value={formatCurrency(data.total_open_debt)} valueColor={Colors.error}
          />
          <KPICard delay={200}
            icon={<Ionicons name="cube-outline" size={20} color={Colors.warning} />}
            iconBg={Colors.warningDim} label="Niedriger Bestand"
            value={data.low_stock_count.toString()} valueColor={Colors.warning}
          />
        </View>

        {/* Alerts */}
        {(data.overdue_debts_count > 0 || data.due_today_count > 0) && (
          <Animated.View entering={FadeInDown.delay(250)}>
            <SectionHeader title="Erinnerungen" />
            {data.due_today_count > 0 && (
              <View style={s.alertCard}>
                <LinearGradient colors={[Colors.errorDim, 'transparent']} start={{x:0,y:0}} end={{x:1,y:0}} style={s.alertGrad} />
                <View style={[s.alertIcon, { backgroundColor: Colors.errorDim }]}>
                  <Ionicons name="time" size={18} color={Colors.error} />
                </View>
                <View style={s.alertContent}>
                  <Text style={s.alertTitle}>{data.due_today_count} heute fällig</Text>
                  {data.due_today_debts.slice(0, 3).map(d => (
                    <Text key={d.debt_id} style={s.alertItem}>{d.customer_name} — {formatCurrency(d.remaining_amount)}</Text>
                  ))}
                </View>
              </View>
            )}
            {data.overdue_debts_count > 0 && (
              <View style={s.alertCard}>
                <LinearGradient colors={[Colors.warningDim, 'transparent']} start={{x:0,y:0}} end={{x:1,y:0}} style={s.alertGrad} />
                <View style={[s.alertIcon, { backgroundColor: Colors.warningDim }]}>
                  <Ionicons name="alert" size={18} color={Colors.warning} />
                </View>
                <View style={s.alertContent}>
                  <Text style={s.alertTitle}>{data.overdue_debts_count} überfällig</Text>
                  {data.overdue_debts.slice(0, 3).map(d => (
                    <Text key={d.debt_id} style={s.alertItem}>{d.customer_name} — {formatCurrency(d.remaining_amount)}</Text>
                  ))}
                </View>
              </View>
            )}
          </Animated.View>
        )}

        {/* Low Stock */}
        {data.low_stock_products.length > 0 && (
          <Animated.View entering={FadeInDown.delay(300)}>
            <SectionHeader title="Niedriger Bestand" />
            {data.low_stock_products.map((p, i) => (
              <Animated.View key={p.product_id} entering={FadeInDown.delay(320 + i * 40)} style={s.listRow}>
                <View style={[s.listIcon, { backgroundColor: Colors.warningDim }]}>
                  <Ionicons name="cube-outline" size={16} color={Colors.warning} />
                </View>
                <Text style={s.listName}>{p.name}</Text>
                <View style={s.listRight}>
                  <Text style={s.listValue}>{p.stock}</Text>
                  <Text style={s.listSub}>/ {p.min_stock}</Text>
                </View>
              </Animated.View>
            ))}
          </Animated.View>
        )}

        {/* Best Sellers */}
        {data.best_sellers.length > 0 && (
          <Animated.View entering={FadeInDown.delay(350)}>
            <SectionHeader title="Bestseller" />
            {data.best_sellers.map((p, i) => (
              <Animated.View key={p.product_id} entering={FadeInDown.delay(370 + i * 40)} style={s.listRow}>
                <View style={[s.rankBadge, i === 0 && s.rankFirst]}>
                  <Text style={[s.rankText, i === 0 && s.rankTextFirst]}>{i + 1}</Text>
                </View>
                <Text style={s.listName}>{p.name}</Text>
                <View style={s.listRight}>
                  <Text style={s.listQty}>{p.total_qty}x</Text>
                  <Text style={s.listRevenue}>{formatCurrency(p.total_rev)}</Text>
                </View>
              </Animated.View>
            ))}
          </Animated.View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  sub: { color: Colors.textTertiary, fontSize: 13, marginBottom: Spacing.lg },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { color: Colors.textSecondary, fontSize: 17, fontWeight: '600' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: Spacing.md },
  kpiCard: { width: '47%', flexGrow: 1, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: 16 },
  kpiIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  kpiLabel: { color: Colors.textTertiary, fontSize: 12, fontWeight: '600', marginBottom: 4 },
  kpiValue: { fontSize: 22, fontWeight: '800', fontFamily: Fonts.mono },
  alertCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, padding: 16, marginBottom: 10, overflow: 'hidden' },
  alertGrad: { ...StyleSheet.absoluteFillObject },
  alertIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  alertContent: { flex: 1 },
  alertTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  alertItem: { color: Colors.textSecondary, fontSize: 13, lineHeight: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.surfaceGlass, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderLight, padding: 14, marginBottom: 6 },
  listIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  listName: { flex: 1, color: Colors.textPrimary, fontSize: 14, fontWeight: '600' },
  listRight: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  listValue: { color: Colors.warning, fontSize: 16, fontWeight: '800', fontFamily: Fonts.mono },
  listSub: { color: Colors.textTertiary, fontSize: 12, fontFamily: Fonts.mono },
  rankBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.white05, alignItems: 'center', justifyContent: 'center' },
  rankFirst: { backgroundColor: Colors.primaryDim },
  rankText: { color: Colors.textTertiary, fontSize: 14, fontWeight: '800' },
  rankTextFirst: { color: Colors.primary },
  listQty: { color: Colors.textSecondary, fontSize: 13, fontFamily: Fonts.mono },
  listRevenue: { color: Colors.primary, fontSize: 14, fontWeight: '700', fontFamily: Fonts.mono },
});
