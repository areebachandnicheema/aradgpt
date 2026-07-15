import { getAccessToken } from './supabase';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function authedFetch(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.code ?? 'unknown_error', body.message ?? `Request to ${path} failed`);
  }
  return res;
}

export type Workspace = { id: string; name: string; credits_balance: number };
export type Me = { id: string; email: string; display_name: string | null; avatar_url: string | null; is_admin: boolean };

export async function bootstrapAccount(): Promise<{ workspace: Workspace; created: boolean }> {
  return (await authedFetch('/api/me/bootstrap', { method: 'POST' })).json();
}

export async function getMe(): Promise<{ user: Me }> {
  return (await authedFetch('/api/me')).json();
}

export async function listWorkspaces(): Promise<{ workspaces: Workspace[] }> {
  return (await authedFetch('/api/workspaces')).json();
}

export type ChatSummary = { id: string; title: string; updated_at: string };
export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; created_at: string };

export async function listChats(workspaceId: string): Promise<{ chats: ChatSummary[] }> {
  return (await authedFetch(`/api/chat/${workspaceId}/chats`)).json();
}

export async function getChatMessages(chatId: string): Promise<{ messages: ChatMessage[] }> {
  return (await authedFetch(`/api/chat/chats/${chatId}/messages`)).json();
}

/**
 * Streams a chat reply token-by-token over SSE. Calls onToken as each token
 * arrives, onChatId once the thread id is known (first message), and
 * onDone when the stream closes.
 */
export async function streamChat(params: {
  workspaceId: string;
  chatId?: string;
  message: string;
  onToken: (token: string) => void;
  onChatId: (chatId: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}) {
  const token = await getAccessToken();
  const res = await fetch(`${API_URL}/api/chat/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ workspaceId: params.workspaceId, chatId: params.chatId, message: params.message }),
  });

  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    params.onError(body.message ?? 'The chat request failed.');
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const raw of events) {
      const lines = raw.split('\n');
      const eventLine = lines.find((l) => l.startsWith('event: '));
      const dataLine = lines.find((l) => l.startsWith('data: '));
      if (!eventLine || !dataLine) continue;
      const eventName = eventLine.replace('event: ', '');
      const data = dataLine.replace('data: ', '');

      if (eventName === 'chat_id') params.onChatId(data);
      else if (eventName === 'token') params.onToken(JSON.parse(data));
      else if (eventName === 'error') params.onError(JSON.parse(data));
      else if (eventName === 'done') params.onDone();
    }
  }
}

export type GenerationKind = 'image' | 'video' | 'audio';
export type Generation = {
  id: string;
  kind: GenerationKind;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  prompt?: string;
  result_file_id?: string | null;
  error_message?: string | null;
  created_at: string;
};

export async function createGenerationJob(params: {
  workspaceId: string;
  kind: GenerationKind;
  prompt: string;
}): Promise<{ generation: Generation }> {
  return (await authedFetch('/api/generations', { method: 'POST', body: JSON.stringify(params) })).json();
}

export async function getGenerationJob(jobId: string): Promise<{ generation: Generation }> {
  return (await authedFetch(`/api/generations/${jobId}`)).json();
}

export async function listGenerationJobs(workspaceId: string): Promise<{ generations: Generation[] }> {
  return (await authedFetch(`/api/generations/workspace/${workspaceId}`)).json();
}

/** Polls a generation job until it leaves the queued/processing state. */
export async function pollGenerationJob(jobId: string, onUpdate: (g: Generation) => void, intervalMs = 2500) {
  const poll = async () => {
    const { generation } = await getGenerationJob(jobId);
    onUpdate(generation);
    if (generation.status === 'queued' || generation.status === 'processing') {
      setTimeout(poll, intervalMs);
    }
  };
  poll();
}

export async function grantPremium(params: { email: string; plan: 'studio' | 'enterprise'; note?: string }) {
  return (await authedFetch('/api/admin/grant-premium', { method: 'POST', body: JSON.stringify(params) })).json();
}

export async function revokePremium(email: string) {
  return (await authedFetch('/api/admin/revoke-premium', { method: 'POST', body: JSON.stringify({ email }) })).json();
}

export async function listGrants() {
  return (await authedFetch('/api/admin/grants')).json();
}

export async function createCheckoutSession(workspaceId: string, plan: string): Promise<{ checkoutUrl: string }> {
  return (await authedFetch('/api/billing/checkout', { method: 'POST', body: JSON.stringify({ workspaceId, plan }) })).json();
}
