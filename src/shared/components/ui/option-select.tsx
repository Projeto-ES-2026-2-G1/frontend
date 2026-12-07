import React, { useMemo, useState } from 'react';
import type { Feather } from '@expo/vector-icons';
import { ActionSheet, type ActionSheetOption } from './action-sheet';
import { SelectField } from './select-field';

type OptionSelectProps = {
  label: string;
  options: { key: string; label: string }[];
  icon: keyof typeof Feather.glyphMap;
  value: string | null;
  onChange: (key: string) => void;
  placeholder?: string;
  emptyText?: string;
  error?: string;
};

export function OptionSelect({
  label,
  options,
  icon,
  value,
  onChange,
  placeholder,
  emptyText,
  error,
}: OptionSelectProps) {
  const [open, setOpen] = useState(false);

  const sheetOptions = useMemo<ActionSheetOption<string>[]>(
    () => options.map((o) => ({ key: o.key, label: o.label, icon })),
    [options, icon],
  );
  const selectedLabel = options.find((o) => o.key === value)?.label;

  return (
    <>
      <SelectField
        label={label}
        value={selectedLabel}
        placeholder={placeholder}
        error={error}
        onPress={() => setOpen(true)}
      />
      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        options={sheetOptions}
        selectedKey={value ?? undefined}
        emptyText={emptyText}
        onSelect={(key) => {
          onChange(key);
          setOpen(false);
        }}
      />
    </>
  );
}