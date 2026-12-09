import React, { useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextInput,
} from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { isMockApiMode } from '@shared/api';
import {
  BottomSheetModal,
  FeedbackBanner,
  PrimaryButton,
  TextField,
} from '@shared/components';
import { colors, FontFamily, radius } from '@shared/constants';
import { AccountPickerMobile } from '@features/accounts/components/mobile/account-picker';
import { useAccounts } from '@features/accounts/context';
import { useTransactions } from '../../context';
import {
  getTransferErrorMessage,
  isLocalOnlyTransferMode,
} from '../../service';
import type {
  AccountTransfer,
  TransferDirection,
  TransferFormErrors,
  TransferFormValues,
} from '../../types';
import {
  formatDateInputMask,
  formatDatePtBr,
  getTodayIsoDate,
  getTransferDirectionLabel,
  getTransferKindLabel,
  hasTransferFormErrors,
  resolveTransferDirection,
  sanitizePositiveAmountInput,
  toTransferFormValues,
  toTransferPayload,
  TRANSACTION_DESCRIPTION_MAX_LENGTH,
  validateTransferForm,
} from '../../validation';

export interface TransferFormSheetMobileProps {
  visible: boolean;
  defaultDirection?: TransferDirection;
  onClose: () => void;
  onSaved?: (saved: AccountTransfer) => void;
}

export function TransferFormSheetMobile({
  visible,
  defaultDirection = 'COMPANY_TO_PERSONAL',
  onClose,
  onSaved,
}: TransferFormSheetMobileProps) {
  if (!visible) return null;

  return (
    <TransferFormSheetContent
      key={defaultDirection}
      defaultDirection={defaultDirection}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

type TransferFormSheetContentProps = Omit<TransferFormSheetMobileProps, 'visible'>;

function TransferFormSheetContent({
  defaultDirection = 'COMPANY_TO_PERSONAL',
  onClose,
  onSaved,
}: TransferFormSheetContentProps) {
  const { createTransfer } = useTransactions();
  const { accounts, companyAccounts, personalAccounts } = useAccounts();

  const amountRef = useRef<TextInput>(null);
  const dateRef = useRef<TextInput>(null);
  const descriptionRef = useRef<TextInput>(null);

  const [values, setValues] = useState<TransferFormValues>(() =>
    toTransferFormValues(accounts, defaultDirection)
  );
  const [errors, setErrors] = useState<TransferFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasBothContexts =
    companyAccounts.length > 0 && personalAccounts.length > 0;
  const showLocalOnlyBanner = !isMockApiMode() && isLocalOnlyTransferMode();

  const sourceAccount = useMemo(
    () => accounts.find((acc) => acc.id === values.sourceAccountId) ?? null,
    [accounts, values.sourceAccountId]
  );

  const destinationAccount = useMemo(
    () =>
      accounts.find((acc) => acc.id === values.destinationAccountId) ?? null,
    [accounts, values.destinationAccountId]
  );

  const destinationContext = sourceAccount
    ? sourceAccount.context === 'COMPANY'
      ? 'PERSONAL'
      : 'COMPANY'
    : 'ALL';

  const activeDirection = resolveTransferDirection(
    sourceAccount?.context,
    destinationAccount?.context
  );

  function updateField<K extends keyof TransferFormValues>(
    field: K,
    value: TransferFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (field in errors) {
      setErrors((prev) => ({
        ...prev,
        [field as keyof TransferFormErrors]: undefined,
      }));
    }
    if (submitError) setSubmitError(null);
  }

  function handleSelectSource(accountId: string | null) {
    const nextSourceId = accountId ?? '';
    const nextSource = accounts.find((acc) => acc.id === nextSourceId) ?? null;

    setValues((prev) => {
      let nextDestId = prev.destinationAccountId;
      if (nextSource) {
        const currentDest = accounts.find((acc) => acc.id === nextDestId);
        if (!currentDest || currentDest.context === nextSource.context) {
          const oppositeAccounts =
            nextSource.context === 'COMPANY'
              ? personalAccounts
              : companyAccounts;
          nextDestId = oppositeAccounts[0]?.id ?? '';
        }
      }
      return {
        ...prev,
        sourceAccountId: nextSourceId,
        destinationAccountId: nextDestId,
      };
    });

    setErrors((prev) => ({
      ...prev,
      sourceAccountId: undefined,
      destinationAccountId: undefined,
      direction: undefined,
    }));
    if (submitError) setSubmitError(null);
  }

  function handleSwapAccounts() {
    if (!hasBothContexts || isSubmitting) return;
    setValues((prev) => ({
      ...prev,
      sourceAccountId: prev.destinationAccountId,
      destinationAccountId: prev.sourceAccountId,
    }));
    setErrors((prev) => ({
      ...prev,
      sourceAccountId: undefined,
      destinationAccountId: undefined,
      direction: undefined,
    }));
  }

  async function handleSubmit() {
    if (isSubmitting || !hasBothContexts) return;

    const validationErrors = validateTransferForm(values, accounts);
    setErrors(validationErrors);
    setSubmitError(null);

    if (hasTransferFormErrors(validationErrors)) {
      if (validationErrors.amount) {
        amountRef.current?.focus();
      } else if (validationErrors.date) {
        dateRef.current?.focus();
      } else if (validationErrors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = toTransferPayload(values, accounts);
      const saved = await createTransfer(payload);
      onSaved?.(saved);
      onClose();
    } catch (error) {
      setSubmitError(getTransferErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <BottomSheetModal
      visible
      onClose={onClose}
      title="Transferência entre contas"
      subtitle="Registre retiradas (PJ → PF) ou aportes (PF → PJ) mantendo seus saldos separados."
      locked={isSubmitting}
      footer={
        <View style={styles.footerRow}>
          <PrimaryButton
            title="Cancelar"
            variant="outline"
            onPress={onClose}
            disabled={isSubmitting}
            style={styles.footerButton}
          />
          <PrimaryButton
            title="Registrar transferência"
            onPress={() => {
              void handleSubmit();
            }}
            loading={isSubmitting}
            disabled={!hasBothContexts}
            style={styles.footerButtonPrimary}
          />
        </View>
      }
    >
      {!hasBothContexts ? (
        <FeedbackBanner
          variant="warning"
          title="Contas necessárias"
          message="Para transferir entre contextos, cadastre pelo menos uma conta empresarial e uma conta pessoal."
          actionLabel="Gerenciar contas"
          onAction={() => {
            onClose();
            router.push('/contas');
          }}
          style={styles.banner}
        />
      ) : null}

      {showLocalOnlyBanner ? (
        <FeedbackBanner
          variant="info"
          message="Transferências estão salvas localmente neste dispositivo enquanto o endpoint /transfers do servidor não está disponível."
          style={styles.banner}
        />
      ) : null}

      {submitError ? (
        <FeedbackBanner
          variant="error"
          message={submitError}
          onDismiss={() => setSubmitError(null)}
          style={styles.banner}
        />
      ) : null}

      <AccountPickerMobile
        label="Conta de origem *"
        value={values.sourceAccountId || null}
        onChange={handleSelectSource}
        accounts={accounts}
        disabled={isSubmitting || !hasBothContexts}
        error={errors.sourceAccountId}
        onBeforeNavigate={onClose}
      />

      {/* Indicador de direção + inverter */}
      <View style={styles.directionBanner}>
        <View style={styles.directionInfo}>
          <View style={styles.directionIcon}>
            <Feather name="repeat" size={16} color={colors.primary} />
          </View>
          <View style={styles.directionText}>
            <Text style={styles.directionKind}>
              {activeDirection
                ? getTransferKindLabel(activeDirection)
                : 'Selecione origem e destino'}
            </Text>
            <Text style={styles.directionLabel}>
              {activeDirection
                ? getTransferDirectionLabel(activeDirection)
                : 'Contextos opostos (Empresa ↔ Pessoal)'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.swapButton,
            (!hasBothContexts || isSubmitting) && styles.swapDisabled,
          ]}
          disabled={!hasBothContexts || isSubmitting}
          onPress={handleSwapAccounts}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Inverter origem e destino"
        >
          <Feather name="refresh-cw" size={14} color={colors.primary} />
          <Text style={styles.swapText}>Inverter</Text>
        </TouchableOpacity>
      </View>

      {errors.direction ? (
        <Text style={styles.directionError}>{errors.direction}</Text>
      ) : null}

      <AccountPickerMobile
        label="Conta de destino *"
        value={values.destinationAccountId || null}
        onChange={(accountId) =>
          updateField('destinationAccountId', accountId ?? '')
        }
        context={destinationContext}
        disabled={isSubmitting || !hasBothContexts}
        error={errors.destinationAccountId}
        onBeforeNavigate={onClose}
      />

      <TextField
        ref={amountRef}
        label="Valor *"
        prefix="R$"
        placeholder="0,00"
        value={values.amount}
        onChangeText={(text) =>
          updateField('amount', sanitizePositiveAmountInput(text))
        }
        keyboardType="decimal-pad"
        returnKeyType="next"
        editable={!isSubmitting && hasBothContexts}
        error={errors.amount}
        onSubmitEditing={() => dateRef.current?.focus()}
      />

      <TextField
        ref={dateRef}
        label="Data *"
        placeholder="DD/MM/AAAA"
        value={values.date}
        onChangeText={(text) =>
          updateField('date', formatDateInputMask(text))
        }
        keyboardType="number-pad"
        maxLength={10}
        returnKeyType="next"
        editable={!isSubmitting && hasBothContexts}
        error={errors.date}
        onSubmitEditing={() => descriptionRef.current?.focus()}
        rightAccessory={
          <TouchableOpacity
            style={styles.todayChip}
            disabled={isSubmitting || !hasBothContexts}
            onPress={() =>
              updateField('date', formatDatePtBr(getTodayIsoDate()))
            }
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Text style={styles.todayChipText}>Hoje</Text>
          </TouchableOpacity>
        }
      />

      <TextField
        ref={descriptionRef}
        label="Descrição (opcional)"
        placeholder="Ex.: Pró-labore do mês, Aporte inicial"
        value={values.description}
        onChangeText={(text) => updateField('description', text)}
        maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH}
        showCharCount
        returnKeyType="done"
        editable={!isSubmitting && hasBothContexts}
        error={errors.description}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginBottom: 16,
  },
  directionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primaryTint,
    marginBottom: 16,
  },
  directionInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  directionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directionText: {
    flex: 1,
    gap: 1,
  },
  directionKind: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: colors.primary,
  },
  directionLabel: {
    fontFamily: FontFamily.body,
    fontSize: 11,
    color: colors.text,
  },
  swapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  swapDisabled: {
    opacity: 0.5,
  },
  swapText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
  },
  directionError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: colors.danger,
    marginTop: -10,
    marginBottom: 14,
  },
  todayChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryTint,
  },
  todayChipText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 11,
    color: colors.primary,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  footerButton: {
    flex: 1,
  },
  footerButtonPrimary: {
    flex: 1.5,
  },
});
