import React from 'react';
import { ActionSheet, type ActionSheetOption } from '@shared/components';

export type QuickAction = 'despesa' | 'receita' | 'transferencia';

const OPTIONS: ActionSheetOption<QuickAction>[] = [
  { key: 'despesa', label: 'Registrar despesa', icon: 'arrow-down-right', tone: 'danger' },
  { key: 'receita', label: 'Registrar receita', icon: 'arrow-up-right', tone: 'success' },
  { key: 'transferencia', label: 'Transferir entre contas', icon: 'repeat' },
];

type QuickActionsMenuProps = {
  visible: boolean;
  onClose: () => void;
  onSelect: (action: QuickAction) => void;
};

export function QuickActionsMenu({ visible, onClose, onSelect }: QuickActionsMenuProps) {
  return (
    <ActionSheet
      visible={visible}
      onClose={onClose}
      title="Novo lançamento"
      options={OPTIONS}
      onSelect={onSelect}
    />
  );
}