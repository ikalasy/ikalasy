import type { ReactNode } from 'react';
import { Text as RNText, type StyleProp, type TextStyle } from 'react-native';
import { colors, type, type TypeVariant } from './theme';

export function Text(props: {
  variant?: TypeVariant; color?: string; center?: boolean; style?: StyleProp<TextStyle>;
  children: ReactNode; accessibilityRole?: 'header' | 'text' | 'alert'; testID?: string; numberOfLines?: number;
  accessibilityLabel?: string; accessibilityLiveRegion?: 'none' | 'polite' | 'assertive'; accessible?: boolean; selectable?: boolean;
}) {
  const { variant = 'body', color = colors.asphalt, center, style, children, accessibilityLiveRegion, ...rest } = props;
  return (
    <RNText
      {...rest}
      accessibilityLiveRegion={accessibilityLiveRegion}
      aria-live={accessibilityLiveRegion === 'none' ? undefined : accessibilityLiveRegion}
      style={[type[variant], { color }, center && { textAlign: 'center' }, style]}
    >
      {children}
    </RNText>
  );
}

