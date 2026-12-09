import React, { useEffect, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, FontFamily, radius } from '@shared/constants';

export type SegmentedOption<T> = { key: T; label: string };

type SegmentedControlProps<T extends string | number> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (key: T) => void;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
};

const PADDING = 4;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
  style,
}: SegmentedControlProps<T>) {
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const small = size === 'sm';

  const segmentW =
    width > 0 && options.length > 0 ? (width - PADDING * 2) / options.length : 0;
  const index = options.findIndex((o) => o.key === value);

  useEffect(() => {
    if (segmentW <= 0) return;
    Animated.spring(x, {
      toValue: Math.max(index, 0) * segmentW,
      useNativeDriver: USE_NATIVE_DRIVER,
      bounciness: 0,
      speed: 20,
    }).start();
  }, [index, segmentW, x]);

  return (
    <View
      style={[styles.track, small && styles.trackSm, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {segmentW > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            small && styles.thumbSm,
            { width: segmentW, transform: [{ translateX: x }] },
          ]}
        />
      )}
      {options.map((o) => {
        const active = o.key === value;
        return (
          <TouchableOpacity
            key={String(o.key)}
            style={[styles.segment, small && styles.segmentSm]}
            onPress={() => onChange(o.key)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.text,
                small && styles.textSm,
                active && styles.textActive,
              ]}
              numberOfLines={1}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PADDING,
    borderRadius: radius.md,
    backgroundColor: colors.border,
  },
  trackSm: { borderRadius: radius.sm },
  // Sem `elevation`: no Android ela jogaria o retângulo por cima dos textos.
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.md - 2,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  thumbSm: { borderRadius: radius.sm - 2 },
  segment: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentSm: { height: 28 },
  text: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: colors.textMuted,
  },
  textSm: { fontSize: 11 },
  textActive: {
    fontFamily: FontFamily.bodyBold,
    color: colors.primary,
  },
});
