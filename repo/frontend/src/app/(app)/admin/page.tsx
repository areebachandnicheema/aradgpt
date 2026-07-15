'use client';

import { useEffect, useState } from 'react';
import { getMe, grantPremium, revokePremium, listGrants } from '@/lib/api';

type Grant = { id: string; recipient_email: string; plan: string; credits_granted: number; note: string | null; created_at: string };

export default function AdminPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState<'studio' | 'enterprise'>('studio');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [grants, setGrants] = useState<Grant[]>([]);

  useEffect(() => {
    getMe().then(({ user }) => setIsAdmin(user.is_admin)).catch(() => setIsAdmin(false));
    listGrants().then(({ grants }) => setGrants(grants)).catch(() => {});
  }, []);

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    try {
      const res = await grantPremium({ email, plan, note: note || undefined });
      setStatus(res.message ?? `Granted ${plan} to ${email}.`);
      setEmail('');
      setNote('');
      listGrants().then(({ grants }) => setGrants(grants)).catch(() => {});
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not grant premium.');
    }
  }

  async function handleRevoke(targetEmail: string) {
    setStatus(null);
    try {
      const res = await revokePremium(targetEmail);
      setStatus(res.message ?? `Revoked premium for ${targetEmail}.`);
      listGrants().then(({ grants }) => setGrants(grants)).catch(() => {});
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not revoke premium.');
    }
  }

  if (isAdmin === false) {
    return (
      <div className="glass rounded-panel p-8 text-center">
        <p className="text-sm text-highlight/60">This page is for admin accounts only.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="glass rounded-panel p-6">
        <h1 className="font-display text-xl font-bold">Gift premium</h1>
        <p className="mt-1 text-sm text-highlight/60">
          Grants a plan and credit bonus to any existing ARAD GPT account by email. They must have signed up first.
        </p>
        <form onSubmit={handleGrant} className="mt-4 flex flex-wrap items-center gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="friend@example.com"
            className="flex-1 min-w-[220px] rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
          />
          <select
            value={plan}
            onChange={(e) => setPlan(e.target.value as 'studio' | 'enterprise')}
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none"
          >
            <option value="studio">Studio</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            className="min-w-[160px] flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
          />
          <button type="submit" className="rounded-xl bg-aurora px-5 py-2.5 text-sm font-semibold text-white">
            Gift premium
          </button>
        </form>
        {status && <p className="mt-3 text-sm text-cyan">{status}</p>}
      </section>

      <section className="glass rounded-panel p-6">
        <h2 className="font-display text-lg font-semibold">Gift history</h2>
        <div className="mt-3 flex flex-col divide-y divide-white/5">
          {grants.length === 0 && <p className="py-3 text-sm text-highlight/40">No gifts yet.</p>}
          {grants.map((g) => (
            <div key={g.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <p className="text-highlight">{g.recipient_email}</p>
                <p className="text-xs text-highlight/40">
                  {g.plan} · {g.credits_granted} credits{g.note ? ` · ${g.note}` : ''}
                </p>
              </div>
              <button onClick={() => handleRevoke(g.recipient_email)} className="text-xs text-red-400 hover:underline">
                Revoke
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
