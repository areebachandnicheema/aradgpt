'use client';

import { useEffect, useState } from 'react';
import { createGenerationJob, listWorkspaces, pollGenerationJob, type Generation } from '@/lib/api';
import { Orb } from '@/components/Orb';

export default function VideoStudioPage() {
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
    const { generation } = await createGenerationJob({ workspaceId, kind: 'video', prompt });
    setJobs((prev) => [generation, ...prev]);
    pollGenerationJob(generation.id, (updated) => setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j))));
    setPrompt('');
    setSubmitting(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="glass rounded-panel p-6">
        <h1 className="font-display text-xl font-bold">Video Studio</h1>
        <p className="mt-1 text-sm text-highlight/60">Text-to-video, 40 credits per generation. Admins generate free.</p>
        <form onSubmit={handleGenerate} className="mt-4 flex gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the video you want…"
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
          />
          <button type="submit" disabled={submitting || !prompt.trim()} className="rounded-xl bg-aurora px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            Generate
          </button>
        </form>
      </section>
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {jobs.map((job) => (
          <div key={job.id} className="glass flex aspect-video flex-col items-center justify-center gap-2 rounded-panel p-4 text-center">
            {(job.status === 'queued' || job.status === 'processing') && <Orb size={32} spinning />}
            {job.status === 'completed' && <p className="text-xs text-highlight/70">Ready — file {job.result_file_id}</p>}
            {job.status === 'failed' && <p className="text-xs text-red-400">{job.error_message ?? 'Generation failed.'}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
