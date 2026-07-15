'use client';

import { signOut } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

export function TopBar({ workspaceName, credits, isAdmin }: { workspaceName?: string; credits?: number; isAdmin?: boolean }) {
  const router = useRouter();

  return (
    <header className="glass mx-3 mt-3 flex items-center justify-between rounded-panel px-5 py-3">
      <div className="text-sm text-highlight/70">
        {workspaceName ?? 'Loading workspace…'}
        {isAdmin && (
          <span className="ml-2 rounded-full bg-purple/20 px-2 py-0.5 text-xs font-medium text-cyan">Admin — unlimited</span>
        )}
      </div>
      <div className="flex items-center gap-4">
        {!isAdmin && (
          <span className="text-sm text-highlight/70">
            <span className="font-display font-bold text-cyan">{credits ?? '—'}</span> credits
          </span>
        )}
        <button
          onClick={async () => {
            await signOut();
            router.push('/login');
          }}
          className="rounded-xl px-3 py-1.5 text-sm text-highlight/60 hover:bg-white/5 hover:text-highlight"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
