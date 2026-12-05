import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { BrandColors, FontFamily } from '@shared';
import { isMockApiMode } from '@shared/api';
import { AccountSelector } from '@features/accounts/components/web/account-selector';
import { useAccounts } from '@features/accounts/context';
import type { BankAccount } from '@features/accounts/types';
import { CloseIcon } from '@features/categories/components/web/icons';
import { useTransactions } from '../../context';
import {
  getTransferErrorMessage,
  isLocalOnlyTransferMode,
} from '../../service';
import type {
  TransferDirection,
  TransferFormErrors,
  TransferFormValues,
  TransferPayload,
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

export interface TransferFormModalProps {
  visible: boolean;
  defaultDirection?: TransferDirection;
  accounts?: BankAccount[];
  onClose: () => void;
  onSubmit?: (payload: TransferPayload) => Promise<void>;
}

interface TransferFormContentProps {
  defaultDirection: TransferDirection;
  accountsProp?: BankAccount[];
  onClose: () => void;
  onSubmit?: (payload: TransferPayload) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
}

function TransferFormContent({
  defaultDirection,
  accountsProp,
  onClose,
  onSubmit,
  onBusyChange,
}: TransferFormContentProps) {
  const { accounts: contextAccounts } = useAccounts();
  const { createTransfer } = useTransactions();
  const effectiveAccounts = accountsProp ?? contextAccounts;

  const [values, setValues] = useState<TransferFormValues>(() =>
    toTransferFormValues(effectiveAccounts, defaultDirection)
  );
  const [errors, setErrors] = useState<TransferFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<
    keyof TransferFormValues | null
  >(null);

  useEffect(() => {
    onBusyChange(isSubmitting);
    return () => onBusyChange(false);
  }, [isSubmitting, onBusyChange]);

  const companyAccounts = useMemo(
    () => effectiveAccounts.filter((acc) => acc.context === 'COMPANY'),
    [effectiveAccounts]
  );
  const personalAccounts = useMemo(
    () => effectiveAccounts.filter((acc) => acc.context === 'PERSONAL'),
    [effectiveAccounts]
  );

  const hasBothContexts =
    companyAccounts.length > 0 && personalAccounts.length > 0;

  const defaultsFallback = useMemo(
    () => toTransferFormValues(effectiveAccounts, defaultDirection),
    [defaultDirection, effectiveAccounts]
  );

  const effectiveSourceAccountId =
    values.sourceAccountId || defaultsFallback.sourceAccountId;
  const effectiveDestinationAccountId =
    values.destinationAccountId || defaultsFallback.destinationAccountId;

  const sourceAccount = useMemo(
    () =>
      effectiveAccounts.find((acc) => acc.id === effectiveSourceAccountId) ??
      null,
    [effectiveAccounts, effectiveSourceAccountId]
  );

  const destinationAccount = useMemo(
    () =>
      effectiveAccounts.find(
        (acc) => acc.id === effectiveDestinationAccountId
      ) ?? null,
    [effectiveAccounts, effectiveDestinationAccountId]
  );

  const direction = resolveTransferDirection(
    sourceAccount?.context,
    destinationAccount?.context
  );

  function handleChange<K extends keyof TransferFormValues>(
    field: K,
    value: TransferFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined, direction: undefined }));
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleSelectSource(nextSourceId: string) {
    const nextSource =
      effectiveAccounts.find((acc) => acc.id === nextSourceId) ?? null;

    setValues((prev) => {
      let nextDestId =
        prev.destinationAccountId || defaultsFallback.destinationAccountId;

      if (nextSource) {
        const currentDest = effectiveAccounts.find(
          (acc) => acc.id === nextDestId
        );
        if (!currentDest || currentDest.context === nextSource.context) {
          const oppositePool =
            nextSource.context === 'COMPANY'
              ? personalAccounts
              : companyAccounts;
          nextDestId = oppositePool[0]?.id ?? '';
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
    if (submitError) {
      setSubmitError(null);
    }
  }

  function handleSwapAccounts() {
    setValues((prev) => ({
      ...prev,
      sourceAccountId: effectiveDestinationAccountId,
      destinationAccountId: effectiveSourceAccountId,
    }));
    setErrors((prev) => ({
      ...prev,
      sourceAccountId: undefined,
      destinationAccountId: undefined,
      direction: undefined,
    }));
  }

  async function handleSave() {
    const normalizedValues: TransferFormValues = {
      ...values,
      sourceAccountId: effectiveSourceAccountId,
      destinationAccountId: effectiveDestinationAccountId,
    };

    const nextErrors = validateTransferForm(normalizedValues, effectiveAccounts);
    setErrors(nextErrors);

    if (hasTransferFormErrors(nextErrors)) {
      return;
    }

    const payload = toTransferPayload(normalizedValues, effectiveAccounts);
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        await createTransfer(payload);
      }
      onClose();
    } catch (error) {
      setSubmitError(getTransferErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  const localOnlyWithRealApi = !isMockApiMode() && isLocalOnlyTransferMode();

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Fechar modal de transferência"
        onPress={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <View style={styles.modalCard} accessibilityViewIsModal>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Registrar retirada ou transferência</Text>
            <Text style={styles.subtitle}>
              Movimente valores entre contas Empresariais e Pessoais mantendo os
              dois contextos separados.
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            disabled={isSubmitting}
            onPress={onClose}
          >
            <CloseIcon size={18} color={BrandColors.textSoft} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.formScroll}
          contentContainerStyle={styles.formContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
        >
          {submitError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorBannerText}>{submitError}</Text>
            </View>
          )}

          {!hasBothContexts && (
            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>
                Necessário ter contas nos dois contextos
              </Text>
              <Text style={styles.warningText}>
                Para registrar uma retirada ou aporte, você precisa de pelo menos
                uma conta Empresarial e uma conta Pessoal.
              </Text>
              <Pressable
                style={styles.manageAccountsLink}
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  router.push('/contas');
                }}
              >
                <Text style={styles.manageAccountsLinkText}>
                  Gerenciar contas
                </Text>
              </Pressable>
            </View>
          )}

          {localOnlyWithRealApi && (
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>
                Enquanto o endpoint `/transfers` não estiver disponível no back-end,
                esta transferência fica salva localmente apenas neste dispositivo.
              </Text>
            </View>
          )}

          {/* Conta de origem */}
          <AccountSelector
            value={effectiveSourceAccountId || null}
            onChange={handleSelectSource}
            accounts={effectiveAccounts}
            label="Conta de origem"
            placeholder="Selecione a conta de origem"
            error={errors.sourceAccountId}
            required
            disabled={isSubmitting}
          />

          {/* Indicador visual do sentido + botão inverter */}
          <View style={styles.directionBanner}>
            <View style={styles.directionTextBlock}>
              <Text style={styles.directionCaption}>Sentido da movimentação</Text>
              <Text style={styles.directionValue}>
                {direction
                  ? `${getTransferDirectionLabel(direction)} · ${getTransferKindLabel(direction)}`
                  : 'Selecione uma conta Empresa e uma conta Pessoal'}
              </Text>
              {errors.direction && (
                <Text style={styles.fieldError}>{errors.direction}</Text>
              )}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.swapButton,
                pressed && !isSubmitting && styles.swapButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Inverter origem e destino"
              disabled={isSubmitting || !hasBothContexts}
              onPress={handleSwapAccounts}
            >
              <Text style={styles.swapButtonText}>Inverter</Text>
            </Pressable>
          </View>

          {/* Conta de destino (filtrada pelo contexto oposto quando origem está definida) */}
          <AccountSelector
            value={effectiveDestinationAccountId || null}
            onChange={(accountId) =>
              handleChange('destinationAccountId', accountId)
            }
            accounts={effectiveAccounts}
            context={
              sourceAccount
                ? sourceAccount.context === 'COMPANY'
                  ? 'PERSONAL'
                  : 'COMPANY'
                : 'todos'
            }
            label="Conta de destino"
            placeholder="Selecione a conta de destino"
            error={errors.destinationAccountId}
            required
            disabled={isSubmitting}
          />

          {/* Valor e Data */}
          <View style={styles.twoColumnsRow}>
            <View style={[styles.fieldGroup, styles.columnItem]}>
              <Text style={styles.label}>
                Valor (R$) <Text style={styles.requiredMark}>*</Text>
              </Text>
              <View
                style={[
                  styles.amountInputWrapper,
                  focusedField === 'amount' && styles.inputFocused,
                  Boolean(errors.amount) && styles.inputError,
                ]}
              >
                <Text style={styles.currencyPrefix}>R$</Text>
                <TextInput
                  style={styles.amountInput}
                  placeholder="0,00"
                  placeholderTextColor="rgba(91, 102, 96, 0.72)"
                  keyboardType="decimal-pad"
                  value={values.amount}
                  onChangeText={(text) =>
                    handleChange('amount', sanitizePositiveAmountInput(text))
                  }
                  onFocus={() => setFocusedField('amount')}
                  onBlur={() => setFocusedField(null)}
                  editable={!isSubmitting}
                  accessibilityLabel="Valor da transferência"
                />
              </View>
              {errors.amount && (
                <Text style={styles.fieldError}>{errors.amount}</Text>
              )}
            </View>

            <View style={[styles.fieldGroup, styles.columnItem]}>
              <View style={styles.labelWithShortcut}>
                <Text style={styles.label}>
                  Data <Text style={styles.requiredMark}>*</Text>
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.inlineChip,
                    pressed && styles.inlineChipPressed,
                  ]}
                  accessibilityRole="button"
                  disabled={isSubmitting}
                  onPress={() =>
                    handleChange('date', formatDatePtBr(getTodayIsoDate()))
                  }
                >
                  <Text style={styles.inlineChipText}>Hoje</Text>
                </Pressable>
              </View>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'date' && styles.inputFocused,
                  Boolean(errors.date) && styles.inputError,
                ]}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="rgba(91, 102, 96, 0.72)"
                keyboardType="numeric"
                maxLength={10}
                value={values.date}
                onChangeText={(text) =>
                  handleChange('date', formatDateInputMask(text))
                }
                onFocus={() => setFocusedField('date')}
                onBlur={() => setFocusedField(null)}
                editable={!isSubmitting}
                accessibilityLabel="Data da transferência"
              />
              {errors.date && (
                <Text style={styles.fieldError}>{errors.date}</Text>
              )}
            </View>
          </View>

          {/* Descrição opcional */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelWithShortcut}>
              <Text style={styles.label}>Descrição (opcional)</Text>
              <Text style={styles.counterText}>
                {values.description.trim().length}/{TRANSACTION_DESCRIPTION_MAX_LENGTH}
              </Text>
            </View>
            <TextInput
              style={[
                styles.input,
                focusedField === 'description' && styles.inputFocused,
                Boolean(errors.description) && styles.inputError,
              ]}
              placeholder="Ex.: Retirada pró-labore de dezembro"
              placeholderTextColor="rgba(91, 102, 96, 0.72)"
              maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH}
              value={values.description}
              onChangeText={(text) => handleChange('description', text)}
              onFocus={() => setFocusedField('description')}
              onBlur={() => setFocusedField(null)}
              editable={!isSubmitting}
              accessibilityLabel="Descrição da transferência"
            />
            {errors.description && (
              <Text style={styles.fieldError}>{errors.description}</Text>
            )}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.secondaryButtonPressed,
            ]}
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={onClose}
          >
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && !isSubmitting && styles.primaryButtonPressed,
              (isSubmitting || !hasBothContexts) && styles.primaryButtonDisabled,
            ]}
            accessibilityRole="button"
            disabled={isSubmitting || !hasBothContexts}
            onPress={handleSave}
          >
            {isSubmitting && (
              <ActivityIndicator size="small" color={BrandColors.white} />
            )}
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? 'Registrando...' : 'Confirmar transferência'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Modal Web de registro de retiradas (PJ -> PF) e aportes/transferências (PF -> PJ) (`F5.3` / `#54`).
 */
export function TransferFormModal({
  visible,
  defaultDirection = 'COMPANY_TO_PERSONAL',
  accounts,
  onClose,
  onSubmit,
}: TransferFormModalProps) {
  const busyRef = useRef(false);

  const handleBusyChange = useCallback((busy: boolean) => {
    busyRef.current = busy;
  }, []);

  const handleRequestClose = useCallback(() => {
    if (!busyRef.current) {
      onClose();
    }
  }, [onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleRequestClose}
    >
      {visible && (
        <TransferFormContent
          key={`transfer-${defaultDirection}`}
          defaultDirection={defaultDirection}
          accountsProp={accounts}
          onClose={onClose}
          onSubmit={onSubmit}
          onBusyChange={handleBusyChange}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 42, 32, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 580,
    maxHeight: '92%',
    borderRadius: 22,
    backgroundColor: BrandColors.white,
    padding: 24,
    gap: 18,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: FontFamily.title,
    fontSize: 22,
    color: BrandColors.darkGreen,
  },
  subtitle: {
    fontFamily: FontFamily.body,
    fontSize: 14,
    lineHeight: 20,
    color: BrandColors.textSoft,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },

  formScroll: {
    flexShrink: 1,
  },
  formContent: {
    gap: 16,
    paddingBottom: 6,
  },
  errorBanner: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: BrandColors.toPayBg,
  },
  errorBannerText: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: BrandColors.toPayText,
  },
  warningBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#FDF4F3',
    borderWidth: 1,
    borderColor: '#E8C5C2',
    gap: 6,
  },
  warningTitle: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.toPayText,
  },
  warningText: {
    fontFamily: FontFamily.body,
    fontSize: 13,
    lineHeight: 18,
    color: BrandColors.text,
  },
  manageAccountsLink: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: BrandColors.white,
    borderWidth: 1,
    borderColor: BrandColors.border,
  },
  manageAccountsLinkText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },
  infoBanner: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#F3FAF1',
    borderWidth: 1,
    borderColor: '#C5DEC0',
  },
  infoBannerText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    lineHeight: 17,
    color: BrandColors.darkGreen,
  },

  directionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#F2F7F0',
    borderWidth: 1,
    borderColor: '#CFE2CA',
  },
  directionTextBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  directionCaption: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  directionValue: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.darkGreen,
  },
  swapButton: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: BrandColors.darkGreen,
    backgroundColor: BrandColors.white,
  },
  swapButtonPressed: {
    backgroundColor: '#E6F1E3',
  },
  swapButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 13,
    color: BrandColors.darkGreen,
  },

  twoColumnsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  columnItem: {
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
  },
  fieldGroup: {
    gap: 7,
  },
  labelWithShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  requiredMark: {
    color: BrandColors.toPayText,
  },
  counterText: {
    fontFamily: FontFamily.body,
    fontSize: 12,
    color: BrandColors.textSoft,
  },
  inlineChip: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#EEF6EB',
  },
  inlineChipPressed: {
    backgroundColor: BrandColors.toReceiveBg,
  },
  inlineChipText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 12,
    color: BrandColors.darkGreen,
  },

  input: {
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    fontFamily: FontFamily.body,
    fontSize: 15,
    color: BrandColors.text,
  },
  amountInputWrapper: {
    height: 46,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currencyPrefix: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 15,
    color: BrandColors.textSoft,
  },
  amountInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: FontFamily.bodyBold,
    fontSize: 16,
    color: BrandColors.text,
  },
  inputFocused: {
    borderColor: BrandColors.darkGreen,
    boxShadow: '0 0 0 3px rgba(151, 191, 138, 0.4)',
  },
  inputError: {
    borderColor: BrandColors.toPayText,
  },
  fieldError: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 12,
    color: BrandColors.toPayText,
  },

  footer: {
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: BrandColors.lightGray,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
  },
  secondaryButton: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BrandColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  secondaryButtonPressed: {
    backgroundColor: BrandColors.lightGray,
  },
  secondaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.text,
  },
  primaryButton: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.darkGreen,
  },
  primaryButtonPressed: {
    backgroundColor: BrandColors.greenHover,
  },
  primaryButtonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    fontFamily: FontFamily.bodyBold,
    fontSize: 14,
    color: BrandColors.white,
  },
});
