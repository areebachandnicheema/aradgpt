'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase';
import { bootstrapAccount, getMe, type Me, type Workspace } from '@/lib/api';
import { Sidebar } from '@/components/Sidebar';
import { TopBar } from '@/components/TopBar';
import { Orb } from '@/components/Orb';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();

    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.replace('/login');
        return;
      }
      try {
        const [{ workspace: ws }, { user }] = await Promise.all([bootstrapAccount(), getMe()]);
        setWorkspace(ws);
        setMe(user);
      } catch {
        // backend unreachable / not deployed yet — still let the shell render
      } finally {
        setReady(true);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace('/login');
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-void">
        <Orb size={48} spinning />
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-void">
      <Sidebar />
      <div className="flex flex-1 flex-col">
        <TopBar workspaceName={workspace?.name} credits={workspace?.credits_balance} isAdmin={me?.is_admin} />
        <div className="flex-1 p-3">{children}</div>
      </div>
    </div>
  );
}
