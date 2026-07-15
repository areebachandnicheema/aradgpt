import Link from 'next/link';
import { Orb } from '@/components/Orb';

const QUICK_ACTIONS = [
  { href: '/chat', title: 'Start a chat', desc: 'Ask anything — writing, code, research, strategy.' },
  { href: '/studio/image', title: 'Generate an image', desc: 'Text-to-image with character consistency.' },
  { href: '/studio/video', title: 'Generate a video', desc: 'Turn a prompt or image into motion.' },
  { href: '/studio/audio', title: 'Generate audio', desc: 'Voiceover, music, and speech tools.' },
];

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4">
      <section className="glass aurora-bg rounded-panel p-8">
        <div className="flex items-center gap-4">
          <Orb size={52} />
          <div>
            <h1 className="font-display text-2xl font-bold">Welcome back</h1>
            <p className="text-sm text-highlight/60">One Intelligence. Infinite Possibilities.</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_ACTIONS.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="glass rounded-panel p-5 transition hover:border-cyan/40 hover:bg-white/[0.08]"
          >
            <h3 className="font-display font-semibold">{a.title}</h3>
            <p className="mt-1 text-sm text-highlight/60">{a.desc}</p>
          </Link>
        ))}
      </section>

      <section className="glass rounded-panel p-6">
        <h2 className="font-display text-lg font-semibold">Coming to ARAD GPT</h2>
        <p className="mt-1 text-sm text-highlight/60">
          Document AI, Study Hub, Business Hub, Developer Studio, and the Automation builder are on the roadmap,
          built on the same workspace and credit system as the tools above.
        </p>
      </section>
    </div>
  );
}
