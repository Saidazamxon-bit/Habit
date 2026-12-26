import { Bell, Clock, CloudOff, Download, Info, KeyRound, LogOut, MoonStar, RefreshCw, RotateCcw, Smartphone, Upload, UserRound } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';
import { BrandMark } from '../components/Brand';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { PasswordSheet, ProfileSheet, TimezoneSheet } from '../components/ProfileSheets';
import { Sheet } from '../components/Sheet';
import { Group, PageHeader, Row, Segmented, Switch } from '../components/ui';
import { navigate } from '../hooks/useRoute';
import { setTheme, useTheme, type Theme } from '../hooks/useTheme';
import { useToday } from '../hooks/useToday';
import { BACKEND } from '../services/config';
import { buildBackup, importBackup, logout, resetData, savePrayers } from '../services/actions';
import { isStandalone, subscriptionEndpoint, usePushStatus } from '../services/push';
import { useOfflineReady } from '../services/pwa';
import { synchronize, useData, useStore } from '../services/store';
import { toast } from '../services/toast';
import { timezoneName } from '../utils/timezones';
import { version } from '../../package.json';
import { Lazily } from './TodayPage';

const NotificationSheet = lazy(() => import('../components/NotificationSheet'));
const InstallGuide = lazy(() => import('../components/InstallGuide'));

type Open = 'profile' | 'password' | 'timezone' | 'install' | 'import' | 'reset' | 'logout' | 'about' | null;

export default function SettingsPage({ query }: { query: string }) {
  const user = useData((d) => d.user);
  const enabled = useData((d) => d.notifications.enabled);
  const prayers = useData((d) => d.prayers);
  const push = usePushStatus();
  const offlineReady = useOfflineReady();
  const theme = useTheme();
  const today = useToday();
  const sync = useStore((s) => s.sync);
  const pending = useStore((s) => s.pending);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<unknown>(null);
  const notifications = query.includes('ochish=bildirishnomalar');

  const readFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.app !== 'HABIT') throw new Error();
      setBackup(data);
      setOpen('import');
    } catch {
      toast('Bu HABIT zaxira fayli emas.', 'error');
    }
  };

  const syncText = sync === 'syncing' ? 'Yangilanmoqda…' : sync === 'offline' || pending > 0 ? `Oflayn${pending ? ` · ${pending} ta kutilmoqda` : ''}` : 'Yangilangan';

  return (
    <>
      <PageHeader title="Sozlamalar" />

      <Group title="Profil">
        <button type="button" onClick={() => setOpen('profile')} className="flex w-full items-center gap-3.5 p-4 text-left active:bg-elevated">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent/15 text-[19px] font-semibold text-accent-soft">{user.name.charAt(0).toUpperCase() || <UserRound className="size-6" aria-hidden />}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-semibold">{user.name || 'Ismingizni kiriting'}</span>
            <span className="block truncate text-[14px] text-sub">{BACKEND ? user.email : 'Faqat shu qurilmada saqlanadi'}</span>
          </span>
        </button>
        {BACKEND && <Row icon={KeyRound} label="Parolni o‘zgartirish" onClick={() => setOpen('password')} />}
      </Group>

      <Group title="Bildirishnomalar">
        <Row icon={Bell} label="Eslatmalar" value={enabled && push === 'on' ? 'Yoqilgan' : 'O‘chirilgan'} onClick={() => navigate('/sozlamalar?ochish=bildirishnomalar')} />
        <Row icon={Clock} label="Vaqt mintaqasi" value={timezoneName(user.timezone)} onClick={() => setOpen('timezone')} />
      </Group>

      {!BACKEND && (
        <Group title="Bo‘limlar">
          <div className="flex min-h-14 items-center gap-3 px-4">
            <MoonStar className="size-5 shrink-0 text-accent-soft" aria-hidden />
            <span className="flex-1 text-[15px]">Bosh sahifada namoz</span>
            <Switch label="Bosh sahifada namoz" checked={prayers.show} onChange={(show) => savePrayers(show ? { show } : { show, notify: false })} />
          </div>
        </Group>
      )}

      <Group title="Tashqi ko‘rinish">
        <div className="p-3">
          <Segmented<Theme>
            label="Mavzu"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'dark', label: 'Tungi' },
              { value: 'light', label: 'Kunduzgi' },
              { value: 'system', label: 'Tizim' },
            ]}
          />
        </div>
      </Group>

      <Group title="Ma’lumotlar" note={BACKEND ? undefined : 'Ma’lumotlar faqat shu qurilmada turadi. Ilova o‘chirilsa yoki telefon almashsa, yo‘qoladi — vaqti-vaqti bilan zaxira nusxa saqlang.'}>
        {BACKEND && <Row icon={RefreshCw} label="Sinxronlash" value={syncText} onClick={() => void synchronize(true)} />}
        <Row icon={Download} label="Zaxira nusxani saqlash" onClick={() => void exportFile(today)} />
        <Row icon={Upload} label="Zaxiradan tiklash" onClick={() => file.current?.click()} />
        <Row icon={RotateCcw} label="Ma’lumotlarni tozalash" danger onClick={() => setOpen('reset')} />
      </Group>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          void readFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <Group title="Ilova haqida">
        <Row icon={CloudOff} label="Internetsiz ishlash" value={offlineReady ? 'Tayyor' : 'Tayyorlanmoqda…'} />
        {!isStandalone() && <Row icon={Smartphone} label="Bosh ekranga o‘rnatish" onClick={() => setOpen('install')} />}
        <Row icon={Info} label="HABIT haqida" value={`Versiya ${version}`} onClick={() => setOpen('about')} />
      </Group>

      {BACKEND && (
        <Group>
          <Row icon={LogOut} label="Hisobdan chiqish" danger onClick={() => setOpen('logout')} />
        </Group>
      )}

      <ProfileSheet open={open === 'profile'} onClose={close} />
      <PasswordSheet open={open === 'password'} onClose={close} />
      <TimezoneSheet open={open === 'timezone'} onClose={close} />
      <Sheet open={open === 'about'} onClose={close} title="Ilova haqida">
        <div className="flex flex-col items-center py-4 text-center">
          <span className="card grid size-20 place-items-center">
            <BrandMark size={44} />
          </span>
          <p className="mt-4 text-[20px] font-bold tracking-[0.16em]">HABIT</p>
          <p className="mt-1 text-[15px] text-sub">Har kuni yaxshiroq.</p>
          <p className="mt-5 text-[15px] leading-relaxed text-sub">
            {BACKEND ? 'Odatlar, maqsadlar' : 'Odatlar, maqsadlar, moliya'} va shaxsiy intizom uchun sodda ilova. {BACKEND ? 'Ma’lumotlaringiz faqat sizning hisobingizda saqlanadi.' : 'Internetsiz ishlaydi, ma’lumotlaringiz qurilmangizda turadi. Bildirishnoma yoqilsa, faqat eslatmalar nomi va vaqti serverga yuboriladi.'}
          </p>
          <p className="mt-5 text-[13px] text-sub">Versiya {version}</p>
        </div>
      </Sheet>
      <Suspense>
        <Lazily when={notifications}>
          <NotificationSheet
            open={notifications}
            onClose={() => navigate('/sozlamalar')}
            onInstall={() => {
              navigate('/sozlamalar');
              setOpen('install');
            }}
          />
        </Lazily>
        <Lazily when={open === 'install'}>
          <InstallGuide open={open === 'install'} onClose={close} />
        </Lazily>
      </Suspense>
      <ConfirmSheet
        open={open === 'import'}
        onClose={close}
        title="Zaxiradan tiklansinmi?"
        text="Hozirgi barcha ma’lumotlar zaxira nusxadagilari bilan almashtiriladi."
        confirmLabel="Tiklash"
        onConfirm={async () => {
          await importBackup(backup);
          toast('Ma’lumotlar tiklandi');
        }}
      />
      <ConfirmSheet
        open={open === 'reset'}
        onClose={close}
        title="Ma’lumotlar tozalansinmi?"
        text="Barcha odatlar, tarix, maqsadlar va moliya yozuvlari butunlay o‘chiriladi. Buni ortga qaytarib bo‘lmaydi — avval zaxira nusxa saqlab oling."
        confirmLabel="Tozalash"
        onConfirm={async () => {
          await resetData();
          toast('Ma’lumotlar tozalandi');
        }}
      />
      <ConfirmSheet
        open={open === 'logout'}
        onClose={close}
        title="Hisobdan chiqasizmi?"
        text={pending > 0 ? `${pending} ta o‘zgarish hali serverga yuborilmagan. Hozir chiqsangiz, ular yo‘qoladi.` : 'Ma’lumotlaringiz serverda saqlanadi. Bu qurilmada eslatmalar to‘xtaydi.'}
        confirmLabel="Chiqish"
        onConfirm={async () => {
          await logout(await subscriptionEndpoint());
          navigate('/');
        }}
      />
    </>
  );
}

async function exportFile(today: string) {
  const file = new File([JSON.stringify(buildBackup())], `habit-zaxira-${today}.json`, { type: 'application/json' });
  // An installed iPhone app has no downloads bar; the share sheet offers "Save to Files".
  if (isStandalone() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  toast('Zaxira nusxa saqlandi');
}
