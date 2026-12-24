import { CircleCheck, Plus, Target } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Button, EmptyState, IconButton, PageHeader, ProgressBar, Segmented } from '../components/ui';
import { useToday } from '../hooks/useToday';
import { useData } from '../services/store';
import type { DateKey, Goal } from '../types';
import { CATEGORIES, deadlineLabel } from '../utils/goals';
import { Lazily } from './TodayPage';

const GoalForm = lazy(() => import('../components/GoalForm'));
const GoalDetail = lazy(() => import('../components/GoalDetail'));

type Filter = 'open' | 'completed';

export default function GoalsPage() {
  const today = useToday();
  const goals = useData((d) => d.goals);
  const [filter, setFilter] = useState<Filter>('open');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = goals.find((g) => g.id === openId) ?? null;

  const completed = goals.filter((g) => g.status === 'completed');
  const open = goals
    .filter((g) => g.status !== 'completed')
    // running before paused, then the nearest deadline first
    .sort((a, b) => a.status.localeCompare(b.status) || (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'));
  const list = filter === 'open' ? open : completed;

  return (
    <>
      <PageHeader
        title="Maqsadlar"
        subtitle={goals.length ? `${open.length} ta faol, ${completed.length} ta bajarilgan` : undefined}
        action={<IconButton icon={Plus} label="Maqsad qo‘shish" className="bg-accent text-white" onClick={() => setAdding(true)} />}
      />
      {goals.length === 0 ? (
        <EmptyState icon={Target} title="Hali maqsad yo‘q" text="Katta maqsadni yozing va uni kichik vazifalarga bo‘ling.">
          <Button onClick={() => setAdding(true)}>Maqsad qo‘shish</Button>
        </EmptyState>
      ) : (
        <>
          <Segmented<Filter>
            label="Maqsadlar holati"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'open', label: 'Jarayonda' },
              { value: 'completed', label: 'Bajarilgan' },
            ]}
          />
          <div className="mt-4 space-y-2.5">
            {list.map((g) => (
              <GoalCard key={g.id} goal={g} today={today} onOpen={() => setOpenId(g.id)} />
            ))}
            {list.length === 0 &&
              (filter === 'open' ? (
                <EmptyState icon={Target} title="Faol maqsad yo‘q" text="Barcha maqsadlaringiz bajarilgan. Yangisini qo‘shing." />
              ) : (
                <EmptyState icon={CircleCheck} title="Hali bajarilgani yo‘q" text="Bajarilgan maqsadlar shu yerda saqlanadi." />
              ))}
          </div>
        </>
      )}
      <Suspense>
        <Lazily when={adding}>
          <GoalForm open={adding} onClose={() => setAdding(false)} goal={null} today={today} />
        </Lazily>
        <Lazily when={!!opened}>
          <GoalDetail goal={opened} today={today} open={!!opened} onClose={() => setOpenId(null)} />
        </Lazily>
      </Suspense>
    </>
  );
}

function GoalCard({ goal, today, onOpen }: { goal: Goal; today: DateKey; onOpen: () => void }) {
  const deadline = deadlineLabel(goal, today);
  const done = goal.status === 'completed';
  return (
    <button type="button" onClick={onOpen} className={`card press block w-full p-5 text-left ${goal.status === 'paused' ? 'opacity-60' : ''}`}>
      <span className="flex justify-between gap-3 text-[13px] text-sub">
        <span>{CATEGORIES[goal.category]}</span>
        {goal.status === 'paused' ? <span>To‘xtatilgan</span> : done ? <span className="text-success">Bajarildi</span> : deadline && <span className={deadline.late ? 'text-danger' : ''}>{deadline.text}</span>}
      </span>
      <span className="mt-1.5 line-clamp-2 text-[17px] leading-snug font-semibold break-words">{goal.title}</span>
      <span className="mt-4 mb-2 flex justify-between text-[13px] text-sub tabular-nums">
        <span>{goal.tasks.length > 0 ? `${goal.tasks.filter((t) => t.is_completed).length} / ${goal.tasks.length} vazifa` : 'Natija'}</span>
        <span className="font-semibold text-fg">{goal.progress}%</span>
      </span>
      <ProgressBar value={goal.progress} color={done ? 'var(--success)' : undefined} />
    </button>
  );
}
