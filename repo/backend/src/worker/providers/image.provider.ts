import { env } from '../../config/env';
import { GenerationJob, GenerationProvider, NonRetryableProviderError, ProviderResult } from './types';

/**
 * Targets any endpoint that implements the OpenAI Images API shape
 * (`/images/generations`, `/images/edits`) — OpenAI itself, or a
 * compatible gateway. Swap IMAGE_GEN_BASE_URL / IMAGE_GEN_MODEL in .env to
 * point at a different vendor without touching this file.
 *
 * Character Consistency Engine hook: when the job carries reference files
 * (from an identity_lock's reference_file_ids, or ad-hoc references), we
 * route through the image-edit endpoint using the first reference as the
 * base image so the provider conditions on it, and fold the lock's intent
 * into the prompt text as a fallback for providers that ignore edit
 * context. Providers with a real "reference image" / IP-adapter concept
 * can be swapped in here without changing the worker or the DB schema.
 */
export const imageProvider: GenerationProvider = {
  async generate(job: GenerationJob): Promise<ProviderResult> {
    if (!env.IMAGE_GEN_API_KEY) {
      throw new NonRetryableProviderError('IMAGE_GEN_API_KEY is not configured.');
    }

    const hasReference = job.referenceFiles.length > 0;
    const url = `${env.IMAGE_GEN_BASE_URL}/images/${hasReference ? 'edits' : 'generations'}`;

    let response: Response;
    if (hasReference) {
      const form = new FormData();
      form.set('model', env.IMAGE_GEN_MODEL);
      form.set('prompt', job.prompt);
      form.set('size', '1024x1024');
      const base = job.referenceFiles[0];
      form.set('image', new Blob([base.bytes], { type: base.contentType }), base.filename);
      response = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.IMAGE_GEN_API_KEY}` },
        body: form,
      });
    } else {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.IMAGE_GEN_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.IMAGE_GEN_MODEL,
          prompt: job.prompt,
          size: '1024x1024',
          n: 1,
        }),
      });
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      if (response.status === 400 || response.status === 422) {
        throw new NonRetryableProviderError(`Image provider rejected the request (${response.status}): ${body.slice(0, 500)}`);
      }
      throw new Error(`Image provider error ${response.status}: ${body.slice(0, 500)}`);
    }

    const json = (await response.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
    const first = json.data?.[0];
    if (!first) throw new Error('Image provider returned no image data.');

    let bytes: Buffer;
    if (first.b64_json) {
      bytes = Buffer.from(first.b64_json, 'base64');
    } else if (first.url) {
      const imgRes = await fetch(first.url);
      if (!imgRes.ok) throw new Error(`Failed to download generated image: ${imgRes.status}`);
      bytes = Buffer.from(await imgRes.arrayBuffer());
    } else {
      throw new Error('Image provider response had neither b64_json nor url.');
    }

    return { bytes, contentType: 'image/png', filename: `${job.id}.png` };
  },
};
