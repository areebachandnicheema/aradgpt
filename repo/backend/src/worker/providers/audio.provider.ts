import { env } from '../../config/env';
import { GenerationJob, GenerationProvider, NonRetryableProviderError, ProviderResult } from './types';

/**
 * Targets any endpoint implementing the OpenAI Audio API shape
 * (`/audio/speech`) — OpenAI itself, or a compatible gateway. The prompt is
 * treated as the text to speak; voice cloning from a reference sample is a
 * separate, explicitly-authorized flow and out of scope for this MVP
 * provider (swap this file for a voice-cloning vendor to add it).
 */
export const audioProvider: GenerationProvider = {
  async generate(job: GenerationJob): Promise<ProviderResult> {
    if (!env.AUDIO_GEN_API_KEY) {
      throw new NonRetryableProviderError('AUDIO_GEN_API_KEY is not configured.');
    }

    const response = await fetch(`${env.AUDIO_GEN_BASE_URL}/audio/speech`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.AUDIO_GEN_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.AUDIO_GEN_MODEL,
        voice: env.AUDIO_GEN_VOICE,
        input: job.prompt,
        response_format: 'mp3',
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      if (response.status === 400 || response.status === 422) {
        throw new NonRetryableProviderError(`Audio provider rejected the request (${response.status}): ${body.slice(0, 500)}`);
      }
      throw new Error(`Audio provider error ${response.status}: ${body.slice(0, 500)}`);
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    return { bytes, contentType: 'audio/mpeg', filename: `${job.id}.mp3` };
  },
};
