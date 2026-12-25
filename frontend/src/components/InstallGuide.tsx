import { Share, SquarePlus } from 'lucide-react';
import { BACKEND } from '../services/config';
import { isIOS } from '../services/push';
import { useInstallPrompt } from '../services/pwa';
import { useData } from '../services/store';
import { Sheet } from './Sheet';
import { Button } from './ui';

const IPHONE = [
  <>Safari orqali HABIT saytini oching.</>,
  <>
    <b className="font-semibold text-fg">Ulashish</b> <Share className="inline size-4 -translate-y-0.5 text-accent-soft" aria-hidden /> (Share) tugmasini bosing.
  </>,
  <>
    <b className="font-semibold text-fg">“Bosh ekranga qo‘shish”</b> <SquarePlus className="inline size-4 -translate-y-0.5 text-accent-soft" aria-hidden /> ni tanlang.
  </>,
  <>
    <b className="font-semibold text-fg">“Qo‘shish”</b> tugmasini bosing.
  </>,
  <>HABIT’ni Bosh ekrandan internet bilan bir marta oching. Keyin internet kerak emas.</>,
];
const OTHER = [
  <>HABIT saytini Chrome brauzerida oching.</>,
  <>Brauzer menyusini oching.</>,
  <>Ilovani o‘rnatish bandini tanlang va tasdiqlang.</>,
  <>HABIT’ni Bosh ekrandan internet bilan bir marta oching. Keyin internet kerak emas.</>,
];

export default function InstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const prompt = useInstallPrompt();
  const hasData = useData((d) => d.habits.length + d.goals.length + d.finance.transactions.length + d.finance.savings.length > 0);
  return (
    <Sheet open={open} onClose={onClose} title="Ilovani o‘rnatish">
      <p className="text-[15px] leading-relaxed text-sub">
        HABIT Bosh ekranga qo‘shilgach, oddiy ilova kabi ochiladi va oflayn ham ishlaydi.
        {isIOS && (BACKEND ? ' iPhone’da bildirishnomalar faqat Bosh ekranga qo‘shilgan ilovada ishlaydi (iOS 16.4 va undan yangi).' : ' Safari va Bosh ekrandagi ilova ma’lumotni alohida saqlaydi: odatlarni o‘rnatilgan ilovada kiriting.')}
      </p>
      {isIOS && !BACKEND && hasData && (
        <p className="mt-3 text-[15px] leading-relaxed text-fg">
          Bu yerda yozuvlaringiz bor. Avval Sozlamalar → “Zaxira nusxani saqlash” ni bosing, keyin o‘rnatilgan ilovada “Zaxiradan tiklash” ni tanlang.
        </p>
      )}
      <ol className="mt-5 space-y-2.5">
        {(isIOS || !prompt ? (isIOS ? IPHONE : OTHER) : []).map((step, i) => (
          <li key={i} className="card flex items-center gap-3.5 px-4 py-3.5 text-[15px] text-sub">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent/15 text-[13px] font-semibold text-accent-soft">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      {prompt ? (
        <Button onClick={() => prompt.prompt().then(onClose)}>O‘rnatish</Button>
      ) : (
        <Button variant="secondary" className="mt-5" onClick={onClose}>
          Tushunarli
        </Button>
      )}
    </Sheet>
  );
}
