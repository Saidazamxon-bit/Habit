import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';
import { reorderHabits } from '../services/actions';
import { useData } from '../services/store';
import type { Habit } from '../types';
import { HabitBadge } from './HabitCard';

export default function ReorderList() {
  const habits = useData((d) => d.habits);
  const active = habits.filter((h) => h.is_active);
  const [ids, setIds] = useState(() => active.map((h) => h.id));
  const save = (next: string[]) => reorderHabits([...next, ...habits.filter((h) => !next.includes(h.id)).map((h) => h.id)]);
  const move = (id: string, by: number) => {
    const from = ids.indexOf(id);
    const to = from + by;
    if (to < 0 || to >= ids.length) return;
    const next = ids.toSpliced(from, 1).toSpliced(to, 0, id);
    setIds(next);
    save(next);
  };
  return (
    <Reorder.Group axis="y" values={ids} onReorder={setIds} className="space-y-2.5">
      {ids.map((id) => {
        const habit = active.find((h) => h.id === id);
        return habit && <Item key={id} habit={habit} onDrop={() => save(ids)} onMove={(by) => move(id, by)} />;
      })}
    </Reorder.Group>
  );
}

function Item({ habit, onDrop, onMove }: { habit: Habit; onDrop: () => void; onMove: (by: number) => void }) {
  const drag = useDragControls();
  return (
    <Reorder.Item value={habit.id} dragListener={false} dragControls={drag} onDragEnd={onDrop} className="card relative flex items-center gap-3.5 pl-3.5">
      <HabitBadge habit={habit} />
      <span className="min-w-0 flex-1 truncate py-5.5 text-[16px] font-medium">{habit.title}</span>
      <button
        type="button"
        aria-label={`${habit.title}: joyini o‘zgartirish`}
        onPointerDown={(e) => drag.start(e)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') onMove(-1);
          if (e.key === 'ArrowDown') onMove(1);
        }}
        className="grid size-16 cursor-grab touch-none place-items-center text-muted"
      >
        <GripVertical className="size-5" />
      </button>
    </Reorder.Item>
  );
}
