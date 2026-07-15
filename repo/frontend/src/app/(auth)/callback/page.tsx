'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { bootstrapAccount } from '@/lib/api';
import { Orb } from '@/components/Orb';

export default function CallbackPage() {
  const router = useRouter();

  useEffect(() => {
    // Supabase's client picks up the session from the URL fragment automatically.
    // We just need to create the user's first workspace (idempotent), then go to the app.
    bootstrapAccount()
      .catch(() => {}) // if this fails, the dashboard will retry the bootstrap
      .finally(() => router.replace('/dashboard'));
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-void">
      <div className="flex flex-col items-center gap-4">
        <Orb size={48} spinning />
        <p className="text-sm text-highlight/60">Setting up your workspace…</p>
      </div>
    </main>
  );
}
