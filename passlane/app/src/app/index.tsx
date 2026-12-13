import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useApp } from '../state/AppStore';
import { colors } from '../ui';

/** Entry: wait for persisted state, then onboarding (first run) or the tabs. */
export default function Index() {
  const { ready, progress } = useApp();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.asphalt} accessibilityLabel="Loading" />
      </View>
    );
  }
  return <Redirect href={progress.onboarded ? '/(tabs)' : '/onboarding'} />;
}
