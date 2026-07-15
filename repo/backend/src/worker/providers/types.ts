/**
 * A generation job pulled off the `generations` table, with reference file
 * bytes already resolved (the worker fetches them once via a presigned
 * download URL and hands the buffers to whichever provider needs them —
 * providers themselves never talk to storage.service directly).
 */
export interface GenerationJob {
  id: string;
  workspaceId: string;
  kind: 'image' | 'video' | 'audio';
  prompt: string;
  identityLockId: string | null;
  referenceFiles: ReferenceFile[];
}

export interface ReferenceFile {
  fileId: string;
  filename: string;
  contentType: string;
  bytes: Buffer;
}

export interface ProviderResult {
  bytes: Buffer;
  contentType: string;
  filename: string;
}

export interface GenerationProvider {
  generate(job: GenerationJob): Promise<ProviderResult>;
}

/** Thrown by a provider to signal "don't retry this" (bad prompt, content policy, etc). */
export class NonRetryableProviderError extends Error {}
