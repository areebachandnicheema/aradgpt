'use client';

import { useEffect, useState } from 'react';
import { createCheckoutSession, listWorkspaces } from '@/lib/api';

const PLANS = [
  { id: 'studio', name: 'Studio', price: '$29/mo', blurb: '5,000 credits · Image + video studio · priority chat' },
  { id: 'enterprise', name: 'Enterprise', price: '$199/mo', blurb: '50,000 credits · team workspaces · SSO' },
];

export default function BillingPage() {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listWorkspaces().then(({ workspaces }) => setWorkspaceId(workspaces[0]?.id ?? null)).catch(() => {});
  }, []);

  async function handleCheckout(planId: string) {
    if (!workspaceId) return;
    setLoadingPlan(planId);
    setError(null);
    try {
      const res = await createCheckoutSession(workspaceId, planId);
      if (res.checkoutUrl) window.location.href = res.checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start checkout.');
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="glass rounded-panel p-6">
        <h1 className="font-display text-xl font-bold">Billing</h1>
        <p className="mt-1 text-sm text-highlight/60">Admin accounts use every feature free — this is for everyone else.</p>
      </section>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PLANS.map((p) => (
          <div key={p.id} className="glass flex flex-col gap-3 rounded-panel p-6">
            <div>
              <h3 className="font-display text-lg font-semibold">{p.name}</h3>
              <p className="mt-1 font-display text-2xl font-bold text-cyan">{p.price}</p>
            </div>
            <p className="text-sm text-highlight/60">{p.blurb}</p>
            <button
              onClick={() => handleCheckout(p.id)}
              disabled={loadingPlan === p.id || !workspaceId}
              className="mt-2 rounded-xl bg-aurora px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {loadingPlan === p.id ? 'Redirecting…' : `Upgrade to ${p.name}`}
            </button>
          </div>
        ))}
      </section>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
