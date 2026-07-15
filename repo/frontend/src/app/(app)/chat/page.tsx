'use client';

import { useEffect, useRef, useState } from 'react';
import { listWorkspaces, streamChat, type ChatMessage } from '@/lib/api';
import { Orb } from '@/components/Orb';

export default function ChatPage() {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listWorkspaces()
      .then(({ workspaces }) => setWorkspaceId(workspaces[0]?.id ?? null))
      .catch(() => setError('Could not reach the ARAD GPT API. Is the backend deployed and NEXT_PUBLIC_API_URL set?'));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !workspaceId || streaming) return;
    setError(null);

    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: input, created_at: new Date().toISOString() };
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, userMessage, { id: assistantId, role: 'assistant', content: '', created_at: new Date().toISOString() }]);
    setInput('');
    setStreaming(true);

    await streamChat({
      workspaceId,
      chatId,
      message: userMessage.content,
      onChatId: (id) => setChatId(id),
      onToken: (token) => {
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + token } : m)));
      },
      onDone: () => setStreaming(false),
      onError: (msg) => {
        setError(msg);
        setStreaming(false);
      },
    });
  }

  return (
    <div className="glass flex h-[calc(100vh-6.5rem)] flex-col rounded-panel">
      <div className="flex-1 overflow-y-auto p-6">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <Orb size={48} />
            <p className="text-sm text-highlight/50">Ask ARAD anything. Your conversation starts here.</p>
          </div>
        )}
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user' ? 'bg-aurora text-white' : 'bg-white/5 text-highlight'
                }`}
              >
                {m.content || (streaming && m.role === 'assistant' ? '…' : '')}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      {error && <p className="px-6 pb-2 text-sm text-red-400">{error}</p>}

      <form onSubmit={handleSend} className="flex gap-2 border-t border-white/10 p-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message ARAD…"
          className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-cyan/60"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="rounded-xl bg-aurora px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
