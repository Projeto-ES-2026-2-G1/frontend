import React, { useEffect, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radius } from '@shared/constants';

export type SegmentedOption<T> = { key: T; label: string };

type SegmentedControlProps<T extends string | number> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (key: T) => void;
  size?: 'sm' | 'md';
  tone?: 'page' | 'card';
};

const PADDING = 3;

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
  tone = 'page',
}: SegmentedControlProps<T>) {
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const small = size === 'sm';

  const segmentW = width > 0 ? (width - PADDING * 2) / options.length : 0;
  const index = options.findIndex((o) => o.key === value);

  useEffect(() => {
    Animated.spring(x, {
      toValue: Math.max(index, 0) * segmentW,
      useNativeDriver: true,
      bounciness: 0,
      speed: 20,
    }).start();
  }, [index, segmentW, x]);

  return (
    <View
      style={[
        styles.track,
        small && styles.trackSm,
        tone === 'card' && styles.trackCard,
      ]}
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
    backgroundColor: colors.surface,
  },
  trackSm: { borderRadius: radius.sm },
  trackCard: { backgroundColor: colors.background },
  thumb: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  thumbSm: { borderRadius: radius.sm - 2 },
  segment: {
    flex: 1,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSm: { height: 28 },
  text: { fontSize: 13, color: colors.text },
  textSm: { fontSize: 11 },
  textActive: { fontWeight: '700' },
});