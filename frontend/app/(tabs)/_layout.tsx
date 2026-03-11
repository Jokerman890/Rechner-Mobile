import { Tabs } from 'expo-router';
import { View, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Radius } from '@/src/theme';

function TabBarBg() {
  return (
    <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill}>
      <View style={bg.overlay} />
      <View style={bg.topBorder} />
    </BlurView>
  );
}

const bg = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(4, 6, 15, 0.75)' },
  topBorder: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: Colors.border },
});

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarBackground: () => <TabBarBg />,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          height: Platform.OS === 'ios' ? 88 : 68,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.3,
        },
        tabBarIconStyle: {
          marginBottom: -2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Verkauf',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? iconStyles.active : undefined}>
              <Ionicons name={focused ? 'cart' : 'cart-outline'} size={22} color={color} />
            </View>
          ),
          tabBarTestID: 'tab-verkauf',
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: 'Produkte',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? iconStyles.active : undefined}>
              <Ionicons name={focused ? 'cube' : 'cube-outline'} size={22} color={color} />
            </View>
          ),
          tabBarTestID: 'tab-produkte',
        }}
      />
      <Tabs.Screen
        name="debts"
        options={{
          title: 'Schulden',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? iconStyles.active : undefined}>
              <Ionicons name={focused ? 'document-text' : 'document-text-outline'} size={22} color={color} />
            </View>
          ),
          tabBarTestID: 'tab-schulden',
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Übersicht',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? iconStyles.active : undefined}>
              <Ionicons name={focused ? 'bar-chart' : 'bar-chart-outline'} size={22} color={color} />
            </View>
          ),
          tabBarTestID: 'tab-uebersicht',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Einst.',
          tabBarIcon: ({ color, focused }) => (
            <View style={focused ? iconStyles.active : undefined}>
              <Ionicons name={focused ? 'settings' : 'settings-outline'} size={22} color={color} />
            </View>
          ),
          tabBarTestID: 'tab-einstellungen',
        }}
      />
    </Tabs>
  );
}

const iconStyles = StyleSheet.create({
  active: {
    backgroundColor: Colors.primaryDim,
    borderRadius: Radius.sm,
    padding: 6,
    marginBottom: -6,
  },
});
