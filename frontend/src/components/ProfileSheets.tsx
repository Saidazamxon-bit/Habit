import { Check } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BACKEND } from '../services/config';
import { saveProfile } from '../services/actions';
import { api, ApiError } from '../services/api';
import { useData } from '../services/store';
import { toast } from '../services/toast';
import { TIMEZONES, timezoneOffset } from '../utils/timezones';
import { Sheet } from './Sheet';
import { Button, TextField } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
}

/** Runs a form request and sorts the server's answer into field errors and a general one. */
export function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else setErrors({ form: err instanceof Error ? err.message : 'Xatolik yuz berdi.' });
    } finally {
      setBusy(false);
    }
  };
  return { busy, errors, submit };
}

export const FormError = ({ text }: { text?: string }) =>
  text ? (
    <p role="alert" className="rounded-2xl bg-danger/12 px-4 py-3 text-[14px] text-danger">
      {text}
    </p>
  ) : null;

export function ProfileSheet({ open, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Profil">
      <ProfileBody onClose={onClose} />
    </Sheet>
  );
}
function ProfileBody({ onClose }: { onClose: () => void }) {
  const user = useData((d) => d.user);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState('');
  const emailChanged = email.trim().toLowerCase() !== user.email;
  const { busy, errors, submit } = useSubmit(async () => {
    if (!BACKEND) await saveProfile({ name: name.trim() });
    else await saveProfile({ name, email, ...(emailChanged && { password }) });
    toast('Profil saqlandi');
    onClose();
  });
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <TextField label="Ism" value={name} maxLength={80} autoComplete="name" error={errors.name} onChange={(e) => setName(e.target.value)} />
      {BACKEND && <TextField label="Elektron pochta" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />}
      {emailChanged && (
        <TextField label="Joriy parol" type="password" autoComplete="current-password" value={password} error={errors.password} onChange={(e) => setPassword(e.target.value)} />
      )}
      <FormError text={errors.form} />
      <Button type="submit" busy={busy}>
        Saqlash
      </Button>
    </form>
  );
}

export function PasswordSheet({ open, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} title="Parolni o‘zgartirish">
      <PasswordBody onClose={onClose} />
    </Sheet>
  );
}
function PasswordBody({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const { busy, errors, submit } = useSubmit(async () => {
    await api('PUT', '/profile/password', { current_password: current, password: next });
    toast('Parol o‘zgartirildi');
    onClose();
  });
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <TextField label="Joriy parol" type="password" autoComplete="current-password" value={current} error={errors.current_password} onChange={(e) => setCurrent(e.target.value)} />
      <TextField label="Yangi parol" type="password" autoComplete="new-password" placeholder="Kamida 8 ta belgi" value={next} error={errors.password} onChange={(e) => setNext(e.target.value)} />
      <FormError text={errors.form} />
      <p className="text-[13px] text-sub">Boshqa qurilmalarda hisobingizga qayta kirish kerak bo‘ladi.</p>
      <Button type="submit" busy={busy}>
        Saqlash
      </Button>
    </form>
  );
}

export function TimezoneSheet({ open, onClose }: Props) {
  const current = useData((d) => d.user.timezone);
  const [busy, setBusy] = useState(false);
  const pick = async (timezone: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await saveProfile({ timezone });
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Saqlab bo‘lmadi.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Vaqt mintaqasi">
      <p className="mb-4 text-[14px] text-sub">{BACKEND ? 'Kunlar va eslatmalar' : 'Kunlar'} shu shahar vaqti bo‘yicha hisoblanadi.</p>
      <ul className="card divide-y divide-line overflow-hidden" role="radiogroup" aria-label="Vaqt mintaqasi">
        {Object.entries(TIMEZONES).map(([tz, name]) => (
          <li key={tz}>
            <button type="button" role="radio" aria-checked={tz === current} disabled={busy} onClick={() => pick(tz)} className="flex min-h-13 w-full items-center gap-3 px-4 active:bg-elevated">
              <span className="flex-1 text-left text-[15px]">{name}</span>
              <span className="text-[13px] text-sub tabular-nums">{timezoneOffset(tz)}</span>
              <Check className={`size-4.5 text-accent-soft ${tz === current ? '' : 'invisible'}`} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
