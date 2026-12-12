import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { colors, fonts, Icon, type IconName } from '../../ui';

function TabIcon(props: { name: IconName; focused: boolean }) {
  return (
    <View style={{ alignItems: 'center', gap: 3 }}>
      {/* active tab: a lane-yellow bar above the icon plus a heavier stroke, not colour alone */}
      <View style={{ width: 22, height: 3, backgroundColor: props.focused ? colors.lane : 'transparent' }} />
      <Icon name={props.name} size={22} color={props.focused ? colors.asphalt : colors.muted} strokeWidth={props.focused ? 2.5 : 1.8} />
    </View>
  );
}

const TABS: { name: string; title: string; icon: IconName; testID: string }[] = [
  { name: 'index', title: 'Today', icon: 'road', testID: 'tab-today' },
  { name: 'practice', title: 'Practice', icon: 'test', testID: 'tab-practice' },
  { name: 'progress', title: 'Progress', icon: 'chart', testID: 'tab-progress' },
  { name: 'settings', title: 'Settings', icon: 'gear', testID: 'tab-settings' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.asphalt,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, borderTopWidth: 1, minHeight: 64 },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 12 },
        tabBarItemStyle: { minHeight: 56, paddingTop: 2 },
        sceneStyle: { backgroundColor: colors.paper },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarLabel: t.title,
            tabBarAccessibilityLabel: t.title,
            tabBarButtonTestID: t.testID,
            tabBarIcon: ({ focused }) => <TabIcon name={t.icon} focused={focused} />,
          }}
        />
      ))}
    </Tabs>
  );
}
