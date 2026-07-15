import { env } from '../../config/env';
import { GenerationJob, GenerationProvider, NonRetryableProviderError, ProviderResult } from './types';

interface ReplicatePrediction {
  id: string;
  status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  output?: string | string[];
  error?: string | null;
  urls?: { get?: string };
}

const POLL_INTERVAL_MS = 4000;
const MAX_POLL_MS = 10 * 60 * 1000; // 10 minutes — video generation is slow

/**
 * Uses Replicate's generic prediction API, which works with any model
 * published there (Kling, Luma, Stable Video Diffusion, etc.) by pointing
 * VIDEO_GEN_MODEL_VERSION at that model's version id. This keeps the worker
 * decoupled from any single vendor's bespoke SDK.
 */
export const videoProvider: GenerationProvider = {
  async generate(job: GenerationJob): Promise<ProviderResult> {
    if (!env.VIDEO_GEN_API_KEY) {
      throw new NonRetryableProviderError('VIDEO_GEN_API_KEY is not configured.');
    }
    if (!env.VIDEO_GEN_MODEL_VERSION) {
      throw new NonRetryableProviderError('VIDEO_GEN_MODEL_VERSION is not configured.');
    }

    const input: Record<string, unknown> = { prompt: job.prompt };
    // Image-to-video style models accept a starting frame; pass the first
    // reference file (e.g. an identity-locked character portrait) as that seed.
    if (job.referenceFiles.length > 0) {
      const base = job.referenceFiles[0];
      input.image = `data:${base.contentType};base64,${base.bytes.toString('base64')}`;
    }

    const createRes = await fetch(`${env.VIDEO_GEN_BASE_URL}/predictions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.VIDEO_GEN_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ version: env.VIDEO_GEN_MODEL_VERSION, input }),
    });

    if (!createRes.ok) {
      const body = await createRes.text().catch(() => '');
      if (createRes.status === 400 || createRes.status === 422) {
        throw new NonRetryableProviderError(`Video provider rejected the request (${createRes.status}): ${body.slice(0, 500)}`);
      }
      throw new Error(`Video provider error ${createRes.status}: ${body.slice(0, 500)}`);
    }

    let prediction = (await createRes.json()) as ReplicatePrediction;
    const pollUrl = prediction.urls?.get ?? `${env.VIDEO_GEN_BASE_URL}/predictions/${prediction.id}`;
    const deadline = Date.now() + MAX_POLL_MS;

    while (prediction.status === 'starting' || prediction.status === 'processing') {
      if (Date.now() > deadline) throw new Error('Video generation timed out waiting on the provider.');
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
      const pollRes = await fetch(pollUrl, { headers: { Authorization: `Bearer ${env.VIDEO_GEN_API_KEY}` } });
      if (!pollRes.ok) throw new Error(`Video provider poll error ${pollRes.status}`);
      prediction = (await pollRes.json()) as ReplicatePrediction;
    }

    if (prediction.status === 'failed' || prediction.status === 'canceled') {
      throw new NonRetryableProviderError(prediction.error ?? `Video generation ${prediction.status}.`);
    }

    const outputUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
    if (!outputUrl) throw new Error('Video provider returned no output.');

    const videoRes = await fetch(outputUrl);
    if (!videoRes.ok) throw new Error(`Failed to download generated video: ${videoRes.status}`);
    const bytes = Buffer.from(await videoRes.arrayBuffer());

    return { bytes, contentType: 'video/mp4', filename: `${job.id}.mp4` };
  },
};
