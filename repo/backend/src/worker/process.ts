import { pool } from '../config/db';
import { env } from '../config/env';
import { createDownloadUrl, uploadBuffer } from '../services/storage.service';
import { providers, NonRetryableProviderError, GenerationJob, ReferenceFile } from './providers';
import { ClaimedRow, markCompleted, markFailed, requeue } from './claim';

async function resolveReferenceFiles(fileIds: string[]): Promise<ReferenceFile[]> {
  if (fileIds.length === 0) return [];
  const { rows } = await pool.query<{ id: string; storage_key: string; filename: string; content_type: string }>(
    `SELECT id, storage_key, filename, content_type FROM files WHERE id = ANY($1::uuid[])`,
    [fileIds],
  );
  // Preserve the caller's ordering (e.g. the identity lock's primary reference first).
  const byId = new Map(rows.map((r) => [r.id, r]));
  const resolved: ReferenceFile[] = [];
  for (const id of fileIds) {
    const row = byId.get(id);
    if (!row) continue; // a deleted/missing file shouldn't sink the whole job
    const downloadUrl = await createDownloadUrl(row.storage_key);
    const res = await fetch(downloadUrl);
    if (!res.ok) continue;
    resolved.push({
      fileId: row.id,
      filename: row.filename,
      contentType: row.content_type,
      bytes: Buffer.from(await res.arrayBuffer()),
    });
  }
  return resolved;
}

/**
 * If the job carries an identity_lock_id but no explicit reference files,
 * pull the lock's own reference_file_ids — this is the Character
 * Consistency Engine wiring: a locked character's reference images ride
 * along automatically on every generation that uses that lock.
 */
async function resolveEffectiveReferenceIds(row: ClaimedRow): Promise<string[]> {
  if (row.reference_file_ids.length > 0) return row.reference_file_ids;
  if (!row.identity_lock_id) return [];
  const { rows } = await pool.query<{ reference_file_ids: string[] }>(
    `SELECT reference_file_ids FROM identity_locks WHERE id = $1`,
    [row.identity_lock_id],
  );
  return rows[0]?.reference_file_ids ?? [];
}

export async function processJob(row: ClaimedRow): Promise<void> {
  const provider = providers[row.kind];
  try {
    const referenceIds = await resolveEffectiveReferenceIds(row);
    const referenceFiles = await resolveReferenceFiles(referenceIds);

    const job: GenerationJob = {
      id: row.id,
      workspaceId: row.workspace_id,
      kind: row.kind,
      prompt: row.prompt,
      identityLockId: row.identity_lock_id,
      referenceFiles,
    };

    const result = await provider.generate(job);

    const uploaded = await uploadBuffer({
      workspaceId: row.workspace_id,
      filename: result.filename,
      contentType: result.contentType,
      body: result.bytes,
    });

    const { rows: fileRows } = await pool.query<{ id: string }>(
      `INSERT INTO files (workspace_id, storage_key, filename, content_type, size_bytes, uploaded_by)
       SELECT $1, $2, $3, $4, $5, created_by FROM generations WHERE id = $6
       RETURNING id`,
      [row.workspace_id, uploaded.key, result.filename, result.contentType, uploaded.sizeBytes, row.id],
    );

    await markCompleted(row.id, fileRows[0].id);
    // eslint-disable-next-line no-console
    console.log(`[worker] job ${row.id} (${row.kind}) completed -> file ${fileRows[0].id}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (err instanceof NonRetryableProviderError) {
      await markFailed(row.id, message);
      // eslint-disable-next-line no-console
      console.warn(`[worker] job ${row.id} (${row.kind}) failed permanently: ${message}`);
      return;
    }
    if (row.attempts < env.WORKER_MAX_ATTEMPTS) {
      await requeue(row.id);
      // eslint-disable-next-line no-console
      console.warn(`[worker] job ${row.id} (${row.kind}) attempt ${row.attempts} failed, requeued: ${message}`);
    } else {
      await markFailed(row.id, message);
      // eslint-disable-next-line no-console
      console.warn(`[worker] job ${row.id} (${row.kind}) exhausted retries: ${message}`);
    }
  }
}
