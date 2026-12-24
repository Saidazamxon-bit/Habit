import { useState } from 'react';
import { BrandMark } from '../components/Brand';
import { FormError, useSubmit } from '../components/ProfileSheets';
import { Button, Segmented, TextField } from '../components/ui';
import { api } from '../services/api';
import { signedIn } from '../services/store';
import type { User } from '../types';

type Mode = 'login' | 'register';

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, errors, submit } = useSubmit(async () => {
    const { user } = await api<{ user: User }>('POST', `/auth/${mode}`, mode === 'login' ? { email, password } : { name, email, password });
    void signedIn(user);
  });

  return (
    <main
      className="column flex min-h-dvh flex-col justify-center px-6"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 24px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
    >
      <div className="mb-10 text-center">
        <span className="card mx-auto grid size-20 place-items-center">
          <BrandMark size={44} />
        </span>
        <h1 className="mt-5 text-[26px] font-bold tracking-[0.2em] [text-indent:0.2em]">HABIT</h1>
        <p className="mt-1 text-[16px] text-sub">Har kuni yaxshiroq.</p>
      </div>
      <Segmented<Mode>
        label="Hisob"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'login', label: 'Kirish' },
          { value: 'register', label: 'Ro‘yxatdan o‘tish' },
        ]}
      />
      <form noValidate onSubmit={submit} className="mt-6 space-y-5">
        {mode === 'register' && <TextField label="Ism" name="name" autoComplete="name" value={name} maxLength={80} error={errors.name} onChange={(e) => setName(e.target.value)} />}
        <TextField label="Elektron pochta" name="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />
        <TextField
          label="Parol"
          name="password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          placeholder={mode === 'register' ? 'Kamida 8 ta belgi' : undefined}
          value={password}
          error={errors.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <FormError text={errors.form} />
        <Button type="submit" busy={busy}>
          {mode === 'login' ? 'Kirish' : 'Hisob yaratish'}
        </Button>
      </form>
    </main>
  );
}
