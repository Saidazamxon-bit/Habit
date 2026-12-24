import { RotateCcw } from 'lucide-react';
import { Component, type ReactNode } from 'react';
import { Button, EmptyState } from './ui';

/** Last resort: a readable screen instead of a blank one. Data is safe, it lives in IndexedDB and on the server. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="column grid min-h-dvh place-items-center px-4">
        <EmptyState icon={RotateCcw} title="Kutilmagan xatolik" text="Ma’lumotlaringiz saqlangan. Ilovani qayta oching.">
          <Button onClick={() => location.assign('/')}>Qayta ochish</Button>
        </EmptyState>
      </div>
    );
  }
}
