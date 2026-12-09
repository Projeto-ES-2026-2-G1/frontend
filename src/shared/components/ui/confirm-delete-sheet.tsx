import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, FontFamily, radius } from '../../constants/theme';
import { BottomSheetModal } from './bottom-sheet-modal';
import { FeedbackBanner } from './feedback-banner';
import { PrimaryButton } from './primary-button';

export type ConfirmDeleteSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  blockedTitle?: string;
  message: string;
  blockedMessage?: string;
  blocked?: boolean;
  summary?: ReactNode;
  error?: string | null;
  isDeleting?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
};

export function ConfirmDeleteSheet({
  visible,
  onClose,
  title,
  blockedTitle = 'Exclusão não permitida',
  message,
  blockedMessage,
  blocked = false,
  summary,
  error,
  isDeleting = false,
  confirmLabel = 'Excluir',
  cancelLabel = 'Cancelar',
  onConfirm,
}: ConfirmDeleteSheetProps) {
  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={blocked ? blockedTitle : title}
      locked={isDeleting}
      maxHeightRatio={0.75}
      footer={
        blocked ? (
          <PrimaryButton title="Entendi" onPress={onClose} />
        ) : (
          <View style={styles.actions}>
            <PrimaryButton
              title={cancelLabel}
              variant="outline"
              onPress={onClose}
              disabled={isDeleting}
              style={styles.actionFlex}
            />
            <PrimaryButton
              title={confirmLabel}
              variant="danger"
              onPress={onConfirm}
              loading={isDeleting}
              style={styles.actionFlex}
            />
          </View>
        )
      }
    >
      <View style={styles.content}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: blocked ? '#FEF3C7' : colors.dangerTint },
          ]}
        >
          <Feather
            name={blocked ? 'shield-off' : 'trash-2'}
            size={24}
            color={blocked ? '#92400E' : colors.danger}
          />
        </View>

        {summary ? <View style={styles.summaryBox}>{summary}</View> : null}

        <Text style={styles.message}>
          {blocked && blockedMessage ? blockedMessage : message}
        </Text>

        {error && !blocked ? (
          <FeedbackBanner variant="error" message={error} />
        ) : null}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  summaryBox: {
    backgroundColor: colors.track,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
  },
  message: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionFlex: {
    flex: 1,
  },
});
