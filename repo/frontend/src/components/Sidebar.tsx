'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Orb } from './Orb';

const NAV = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/chat', label: 'Chat' },
  { href: '/studio/image', label: 'Image Studio' },
  { href: '/studio/video', label: 'Video Studio' },
  { href: '/studio/audio', label: 'Audio Studio' },
  { href: '/settings/billing', label: 'Billing' },
  { href: '/admin', label: 'Admin' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="glass rounded-panel m-3 flex w-60 shrink-0 flex-col gap-1 p-4">
      <div className="mb-6 flex items-center gap-2 px-2">
        <Orb size={28} />
        <span className="font-display text-lg font-bold">ARAD GPT</span>
      </div>
      {NAV.map((item) => {
        const active = pathname?.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-xl px-3 py-2 text-sm transition-colors ${
              active ? 'bg-white/10 text-highlight' : 'text-highlight/60 hover:bg-white/5 hover:text-highlight'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </aside>
  );
}
