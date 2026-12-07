import type { ApiContext, ApiTransferDirection } from '@shared/types';
import type { BankAccount } from '@features/accounts/types';

export type TransferDirection = ApiTransferDirection;

export interface AccountTransfer {
  id: string;
  sourceAccountId: string;
  destinationAccountId: string;
  sourceContext: ApiContext;
  destinationContext: ApiContext;
  direction: TransferDirection;
  amount: number;
  /** Data no formato ISO local (`AAAA-MM-DD`). */
  date: string;
  description: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TransferPayload {
  sourceAccountId: string;
  destinationAccountId: string;
  sourceContext: ApiContext;
  destinationContext: ApiContext;
  direction: TransferDirection;
  amount: number;
  date: string;
  description?: string | null;
}

export interface TransferFormValues {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  /** Data exibida em `DD/MM/AAAA` no formulário. */
  date: string;
  description: string;
}

export interface TransferFormErrors {
  sourceAccountId?: string;
  destinationAccountId?: string;
  direction?: string;
  amount?: string;
  date?: string;
  description?: string;
}

export interface TransferServiceAdapter {
  listTransfers: (userId?: string) => Promise<AccountTransfer[]>;
  createTransfer: (
    payload: TransferPayload,
    accounts: BankAccount[],
    userId?: string
  ) => Promise<AccountTransfer>;
  deleteTransfer: (transfer: AccountTransfer, userId?: string) => Promise<void>;
}
