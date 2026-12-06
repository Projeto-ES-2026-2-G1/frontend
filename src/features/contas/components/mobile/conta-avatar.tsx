import React from 'react';
import { Image, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '@shared/constants';

type ContaAvatarProps = {
  uri?: string | null;
  size?: number;
};

export function ContaAvatar({ uri, size = 32 }: ContaAvatarProps) {
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={circle} />;
  }

  return (
    <View
      style={[
        circle,
        {
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      <Feather name="dollar-sign" size={Math.round(size * 0.5)} color={colors.surface} />
    </View>
  );
}