import React, { type ReactNode } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Logo } from './logo';
import { LogoText } from './logo-text';

type AppHeaderProps = {
  onLogoPress?: () => void;
  right?: ReactNode;
};

export function AppHeader({ onLogoPress, right }: AppHeaderProps) {
  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={onLogoPress}
        disabled={!onLogoPress}
        accessibilityLabel="Abrir menu"
      >
        <Logo size={44} />
      </TouchableOpacity>

      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <LogoText size={26} />
      </View>

      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
});