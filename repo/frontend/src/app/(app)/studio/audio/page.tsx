'use client';

import { useEffect, useState } from 'react';
import { createGenerationJob, listWorkspaces, pollGenerationJob, type Generation } from '@/lib/api';
import { Orb } from '@/components/Orb';

export default function AudioStudioPage() {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [jobs, setJobs] = useState<Generation[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listWorkspaces().then(({ workspaces }) => setWorkspaceId(workspaces[0]?.id ?? null)).catch(() => {});
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || !workspaceId) return;
    setSubmitting(true);
    const { generation } = await createGenerationJob({ workspaceId, kind: 'audio', prompt });
    setJobs((prev) => [generation, ...prev]);
    pollGenerationJob(generation.id, (updated) => setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j))));
    setPrompt('');
    setSubmitting(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="glass rounded-panel p-6">
        <h1 className="font-display text-xl font-bold">Audio Studio</h1>
        <p className="mt-1 text-sm text-highlight/60">Voice, music & speech, 10 credits per generation. Admins generate free.</p>
        <form onSubmit={handleGenerate} className="mt-4 flex gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the audio you want…"
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
          />
          <button type="submit" disabled={submitting || !prompt.trim()} className="rounded-xl bg-aurora px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            Generate
          </button>
        </form>
      </section>
      <section className="flex flex-col gap-2">
        {jobs.map((job) => (
          <div key={job.id} className="glass flex items-center gap-3 rounded-panel p-4">
            {(job.status === 'queued' || job.status === 'processing') && <Orb size={24} spinning />}
            <span className="text-sm text-highlight/70">
              {job.status === 'completed' ? `Ready — file ${job.result_file_id}` : job.status === 'failed' ? job.error_message : 'Generating…'}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
