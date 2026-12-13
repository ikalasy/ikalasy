/** Small local components for the onboarding, demo and paywall screens (Worker 3). */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { colors, OptionRow, space, Text } from '../../ui';

/** OptionRow plus a visible "Selected" tag so selection is never shown by colour alone. */
export function ChoiceRow(props: {
  label: string; description?: string; selected: boolean; onPress: () => void;
  kind?: 'radio' | 'checkbox'; testID?: string; trailing?: ReactNode;
}) {
  const { trailing, ...rest } = props;
  return (
    <OptionRow
      {...rest}
      trailing={
        <View style={{ alignItems: 'flex-end', gap: space.xs }}>
          {trailing}
          {props.selected ? <Text variant="label" color={colors.asphalt}>Selected</Text> : null}
        </View>
      }
    />
  );
}

export function StepHeading(props: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      {props.eyebrow ? <Text variant="label" color={colors.muted}>{props.eyebrow}</Text> : null}
      <Text variant="title" accessibilityRole="header">{props.title}</Text>
      {props.subtitle ? <Text color={colors.muted}>{props.subtitle}</Text> : null}
    </View>
  );
}

/** Informational note box (text, not colour, carries the meaning). */
export function Note(props: { children: ReactNode; testID?: string; alert?: boolean; tone?: 'info' | 'error' }) {
  const error = props.tone === 'error';
  return (
    <View
      testID={props.testID}
      style={{
        borderLeftWidth: 4, borderLeftColor: error ? colors.stop : colors.info,
        backgroundColor: error ? colors.stopTint : colors.infoTint,
        padding: space.md, borderRadius: 6,
      }}
    >
      <Text accessibilityRole={props.alert ? 'alert' : 'text'} color={colors.asphalt}>{props.children}</Text>
    </View>
  );
}
