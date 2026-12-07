import { isAxiosError } from 'axios';
import { isMockApiMode } from '@shared/api';
import { applyLocalAccountBalanceDelta } from '@features/accounts/service';
import type { BankAccount } from '@features/accounts/types';
import { roundCurrency } from '@features/accounts/validation';
import type {
  AccountTransfer,
  TransferPayload,
  TransferServiceAdapter,
} from '../types';
import {
  resolveTransferDirection,
  sortTransfersRecentFirst,
} from '../validation';
import {
  readLocalTransfers,
  writeLocalTransfers,
} from './transfer-storage';

let customTransferAdapter: TransferServiceAdapter | null = null;

/**
 * Registra um adaptador remoto quando o back-end expuser `/api/users/{userId}/transfers`.
 */
export function setTransferServiceAdapter(
  adapter: TransferServiceAdapter | null
): void {
  customTransferAdapter = adapter;
}

/**
 * Retorna o adaptador de transferências ativo, quando registrado.
 */
export function getTransferServiceAdapter(): TransferServiceAdapter | null {
  return customTransferAdapter;
}

/**
 * Indica se retiradas e transferências operam apenas em storage local (sem endpoint `/transfers`).
 */
export function isLocalOnlyTransferMode(): boolean {
  return customTransferAdapter === null;
}

function generateLocalTransferId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `transfer-${globalThis.crypto.randomUUID()}`;
  }
  return `transfer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Converte erros relacionados a transferências em mensagens claras em português.
 */
export function getTransferErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined;
    const message = data?.message ?? data?.error ?? data?.detail;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message.trim();
    }
    if (!error.response) {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
    }
    return 'Não foi possível concluir a transferência. Tente novamente.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Ocorreu um erro inesperado ao registrar a transferência.';
}

/**
 * Lista retiradas e transferências ordenadas da mais recente para a mais antiga.
 */
export async function listTransfers(
  userId?: string
): Promise<AccountTransfer[]> {
  if (customTransferAdapter) {
    const items = await customTransferAdapter.listTransfers(userId);
    return sortTransfersRecentFirst(items);
  }

  return sortTransfersRecentFirst(readLocalTransfers());
}

/**
 * Registra uma retirada (PJ -> PF) ou aporte/transferência (PF -> PJ) entre contas distintas
 * de contextos opostos. Em modo mock, atualiza os saldos de origem e destino localmente.
 */
export async function createTransfer(
  payload: TransferPayload,
  accounts: BankAccount[],
  userId?: string
): Promise<AccountTransfer> {
  if (customTransferAdapter) {
    return customTransferAdapter.createTransfer(payload, accounts, userId);
  }

  const created = recordLocalTransfer(payload, accounts);
  if (isMockApiMode()) {
    applyLocalAccountBalanceDelta(created.sourceAccountId, -created.amount, 1);
    applyLocalAccountBalanceDelta(created.destinationAccountId, created.amount, 1);
  }
  return created;
}

/** Registra a operação local usando as contas do catálogo da plataforma. */
export function recordLocalTransfer(
  payload: TransferPayload,
  accounts: Pick<BankAccount, 'id' | 'context'>[],
): AccountTransfer {
  const source = accounts.find((acc) => acc.id === payload.sourceAccountId);
  const destination = accounts.find(
    (acc) => acc.id === payload.destinationAccountId
  );

  if (!source || !destination) {
    throw new Error('Selecione contas válidas de origem e destino.');
  }

  if (source.id === destination.id) {
    throw new Error('Origem e destino devem ser contas distintas.');
  }

  const direction = resolveTransferDirection(source.context, destination.context);
  if (!direction) {
    throw new Error(
      'Origem e destino devem pertencer a contextos opostos (Empresa ↔ Pessoal).'
    );
  }

  const amount = roundCurrency(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('O valor da transferência deve ser maior que zero.');
  }

  const now = new Date().toISOString();
  const created: AccountTransfer = {
    id: generateLocalTransferId(),
    sourceAccountId: source.id,
    destinationAccountId: destination.id,
    sourceContext: source.context,
    destinationContext: destination.context,
    direction,
    amount,
    date: payload.date,
    description: payload.description?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };

  const current = readLocalTransfers();
  writeLocalTransfers([created, ...current]);

  return created;
}

/**
 * Exclui uma transferência registrada e reverte os saldos locais no modo mock.
 */
export async function deleteTransfer(
  transfer: AccountTransfer,
  userId?: string
): Promise<void> {
  if (customTransferAdapter) {
    await customTransferAdapter.deleteTransfer(transfer, userId);
    return;
  }

  const current = readLocalTransfers();
  const existing = current.find((item) => item.id === transfer.id);
  if (!existing) {
    throw new Error('Transferência não encontrada.');
  }

  writeLocalTransfers(current.filter((item) => item.id !== transfer.id));

  if (isMockApiMode()) {
    applyLocalAccountBalanceDelta(
      existing.sourceAccountId,
      existing.amount,
      -1
    );
    applyLocalAccountBalanceDelta(
      existing.destinationAccountId,
      -existing.amount,
      -1
    );
  }
}
