import React, { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, FontFamily, radius } from '@shared/constants';

export type DrawerItem = {
  key: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
};

export type DrawerSection = {
  title?: string;
  items: DrawerItem[];
};

export type SideDrawerProps = {
  visible: boolean;
  onClose: () => void;
  sections?: DrawerSection[];
  activeKey?: string;
  onSelectItem?: (key: string) => void;
  header?: ReactNode;
  footer?: ReactNode;
};

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function SideDrawer({ visible, ...panelProps }: SideDrawerProps) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={panelProps.onClose}
    >
      {/* O Modal só monta o painel quando está aberto, então a animação
          de entrada começa do zero a cada abertura. */}
      <DrawerPanel {...panelProps} />
    </Modal>
  );
}

function DrawerPanel({
  onClose,
  sections = [],
  activeKey,
  onSelectItem,
  header,
  footer,
}: Omit<SideDrawerProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const panelWidth = Math.min(300, Math.max(240, windowWidth * 0.8));
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 220,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [progress]);

  const closeWith = useCallback(
    (after: () => void) => {
      Animated.timing(progress, {
        toValue: 0,
        duration: 180,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(({ finished }) => {
        if (finished) after();
      });
    },
    [progress]
  );

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-panelWidth, 0],
  });

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => closeWith(onClose)}
          accessibilityLabel="Fechar menu"
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: panelWidth,
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 16,
            transform: [{ translateX }],
          },
        ]}
      >
        {header ? <View style={styles.header}>{header}</View> : null}

        <ScrollView style={styles.flex} showsVerticalScrollIndicator={false}>
          {sections.map((section, index) => (
            <View
              key={section.title ?? `section-${index}`}
              style={[styles.section, index > 0 && styles.sectionDivider]}
            >
              {section.title ? (
                <Text style={styles.sectionTitle}>
                  {section.title.toUpperCase()}
                </Text>
              ) : null}

              {section.items.map((item) => {
                const active = item.key === activeKey;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.item, active && styles.itemActive]}
                    onPress={() =>
                      closeWith(() => {
                        onClose();
                        onSelectItem?.(item.key);
                      })
                    }
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Feather
                      name={item.icon}
                      size={18}
                      color={active ? colors.primary : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.itemLabel,
                        active && styles.itemLabelActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1 },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 42, 31, 0.45)',
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderTopRightRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 16,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  section: { marginBottom: 8 },
  sectionDivider: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: colors.textMuted,
    marginBottom: 6,
    paddingHorizontal: 12,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  itemActive: { backgroundColor: colors.primaryTint },
  itemLabel: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 15,
    color: colors.text,
  },
  itemLabelActive: {
    fontFamily: FontFamily.bodyBold,
    color: colors.primary,
  },
  footer: {
    paddingTop: 14,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
