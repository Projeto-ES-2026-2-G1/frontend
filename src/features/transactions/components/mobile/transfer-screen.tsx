import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton, TextField } from '@shared/components';
import { formatCurrency } from '@shared/utils/formatters';
import { useContas } from '@features/contas/hooks/use-contas';
import { transferirEntreContas, toTransferAccount } from '@features/contas/service/contas.service';
import { getTransferErrorMessage } from '../../service/transfer.service';
import type { TransferFormValues } from '../../types';
import {
  formatDateInputMask, getTransactionContextLabel, getTransferDirectionLabel,
  getTransferKindLabel, hasTransferFormErrors, resolveTransferDirection,
  toTransferFormValues, validateTransferForm,
} from '../../validation';
import { Chip, s } from './history-controls';

type Account = ReturnType<typeof toTransferAccount>;

function TransferForm({ accounts }: { accounts: Account[] }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => toTransferFormValues(accounts));
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState('');
  const [receipt, setReceipt] = useState('');
  const recorded = useRef(false);
  const source = accounts.find(account => account.id === values.sourceAccountId);
  const destinations = accounts.filter(account => source && account.context !== source.context);
  const destination = destinations.find(account => account.id === values.destinationAccountId);
  const direction = resolveTransferDirection(source?.context, destination?.context);
  const errors = validateTransferForm(values, accounts);

  function edit(patch: Partial<TransferFormValues>) {
    setFailure('');
    setValues(previous => ({ ...previous, ...patch }));
  }

  function selectSource(account: Account) {
    const compatible = accounts.filter(item => item.context !== account.context);
    const next = compatible.find(item => item.id === values.destinationAccountId) ?? compatible[0];
    edit({ sourceAccountId: account.id, destinationAccountId: next?.id ?? '' });
  }

  function submit() {
    setSubmitted(true);
    if (recorded.current || hasTransferFormErrors(errors)) return;
    try {
      const transfer = transferirEntreContas(values);
      recorded.current = true;
      setReceipt(`${formatCurrency(transfer.amount)} de ${source?.name} para ${destination?.name}.`);
      void queryClient.invalidateQueries({ queryKey: ['contas'] });
    } catch (error) {
      setFailure(getTransferErrorMessage(error));
    }
  }

  if (receipt) return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.name}>Transferência registrada nesta sessão</Text>
      <Text style={s.muted}>{receipt}</Text>
      <PrimaryButton title="Concluir" onPress={() => router.dismissTo('/dashboard')} />
    </View>
  );

  return <>
    <Text style={s.label}>Conta de origem</Text>
    <View style={s.choices}>
      {accounts.map(account => <Chip key={account.id}
        label={`${account.name} · ${getTransactionContextLabel(account.context)}`}
        active={account.id === source?.id} onPress={() => selectSource(account)} />)}
    </View>
    {submitted && errors.sourceAccountId && <Text style={s.error}>{errors.sourceAccountId}</Text>}
    <Text style={s.label}>Conta de destino</Text>
    <View style={s.choices}>
      {destinations.map(account => <Chip key={account.id} label={account.name}
        active={account.id === destination?.id} onPress={() => edit({ destinationAccountId: account.id })} />)}
    </View>
    {submitted && errors.destinationAccountId && <Text style={s.error}>{errors.destinationAccountId}</Text>}
    {direction && <View style={s.summary}>
      <Text style={[s.name, s.onPrimary]}>{getTransferKindLabel(direction)}</Text>
      <Text style={s.onPrimary}>{getTransferDirectionLabel(direction)}</Text>
    </View>}
    <View style={s.card}>
      <TextField label="Valor (R$)" placeholder="0,00" keyboardType="decimal-pad"
        value={values.amount} onChangeText={amount => edit({ amount })} error={submitted ? errors.amount : undefined} />
      <TextField label="Data" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={values.date}
        onChangeText={date => edit({ date: formatDateInputMask(date) })} error={submitted ? errors.date : undefined} />
      <TextField label="Descrição (opcional)" value={values.description}
        onChangeText={description => edit({ description })} error={submitted ? errors.description : undefined} />
      <Text style={s.muted}>O registro e os saldos destas contas ficam disponíveis somente nesta sessão.</Text>
      {!!failure && <Text accessibilityRole="alert" style={s.error}>{failure}</Text>}
      <PrimaryButton title="Registrar transferência" onPress={submit} />
    </View>
  </>;
}

export function TransferScreen() {
  const query = useContas();
  const accounts = (query.data ?? []).map(toTransferAccount);
  const hasPair = accounts.some(a => a.context === 'COMPANY') && accounts.some(a => a.context === 'PERSONAL');
  return <SafeAreaView style={s.safe}>
    <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <View style={s.row}>
          <Chip label="Voltar" active={false} onPress={() => router.dismissTo('/dashboard')} />
        </View>
        <Text accessibilityRole="header" style={s.title}>Transferir entre contas</Text>
        {query.isPending ? <ActivityIndicator accessibilityLabel="Carregando contas" /> :
          query.isError ? <View style={s.card}>
            <Text style={s.error}>Não foi possível carregar suas contas.</Text>
            <PrimaryButton title="Tentar novamente" onPress={() => void query.refetch()} />
          </View> : hasPair ? <TransferForm accounts={accounts} /> : <View style={s.card}>
            <Text style={s.muted}>Para transferir, cadastre uma conta pessoal e uma empresarial.</Text>
            <PrimaryButton title="Adicionar conta" onPress={() => router.push('/adicionar-conta')} />
          </View>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
