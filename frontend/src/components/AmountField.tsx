import { formatInput, parseAmount } from '../utils/finance';
import { TextField } from './ui';

export function AmountField({ label, name, value, error, onChange }: { label: string; name: string; value: number; error?: string; onChange: (v: number) => void }) {
  return (
    <TextField
      label={`${label}, so‘m`}
      name={name}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      enterKeyHint="done"
      value={formatInput(value)}
      error={error}
      onChange={(e) => onChange(parseAmount(e.target.value))}
    />
  );
}
