'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '@/lib/supabase';
import { Orb } from '@/components/Orb';

export default function LoginPage() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: authError } = mode === 'signin' ? await signInWithEmail(email, password) : await signUpWithEmail(email, password);
      if (authError) throw authError;
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    const redirectTo = `${window.location.origin}/callback`;
    const { error: authError } = await signInWithGoogle(redirectTo);
    if (authError) setError(authError.message);
  }

  return (
    <main className="aurora-bg flex min-h-screen items-center justify-center bg-void px-4">
      <div className="glass w-full max-w-sm rounded-panel p-8">
        <div className="mb-8 flex flex-col items-center gap-3">
          <Orb size={44} />
          <h1 className="font-display text-2xl font-bold">ARAD GPT</h1>
          <p className="text-sm text-highlight/60">One Intelligence. Infinite Possibilities.</p>
        </div>

        <button
          onClick={handleGoogle}
          className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white/95 px-4 py-2.5 text-sm font-medium text-black transition hover:bg-white"
        >
          Continue with Google
        </button>

        <div className="my-4 flex items-center gap-3 text-xs text-highlight/40">
          <div className="h-px flex-1 bg-white/10" />
          or with email
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
          />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded-xl bg-aurora px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
          >
            {loading ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <button
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          className="mt-5 w-full text-center text-xs text-highlight/50 hover:text-highlight/80"
        >
          {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </div>
    </main>
  );
}
