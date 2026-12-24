import { useState } from 'react';
import { ApiError } from '../services/api';
import { Button } from './ui';
import { Sheet } from './Sheet';

interface Props {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export function ConfirmSheet({ open, title, text, confirmLabel, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => {
    if (busy) return;
    setError('');
    onClose();
  };
  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={close} title={title}>
      <p className="text-[15px] leading-relaxed text-sub">{text}</p>
      {error && <p role="alert" className="mt-3 text-[14px] text-danger">{error}</p>}
      <div className="mt-6 flex gap-3">
        <Button variant="secondary" onClick={close} disabled={busy}>
          Bekor qilish
        </Button>
        <Button variant="danger" onClick={confirm} busy={busy}>
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  );
}
