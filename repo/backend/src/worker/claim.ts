import { pool } from '../config/db';
import { env } from '../config/env';

export interface ClaimedRow {
  id: string;
  workspace_id: string;
  kind: 'image' | 'video' | 'audio';
  prompt: string;
  identity_lock_id: string | null;
  reference_file_ids: string[];
  attempts: number;
}

const LEASE_STALE_MINUTES = 15; // longer than the video provider's own poll timeout

/**
 * Queue choice: Postgres row polling with `FOR UPDATE SKIP LOCKED` rather
 * than a separate Redis/SQS queue. The `generations` table already is the
 * durable source of truth (the API writes it synchronously on job
 * creation), so a second queue would just be a second place for state to
 * drift from it. SKIP LOCKED gives safe concurrent claiming across however
 * many worker replicas are running, at the cost of poll latency (bounded by
 * WORKER_POLL_INTERVAL_MS) instead of push-based delivery. If p99 latency
 * ever matters more than this simplicity, swap this file for a Redis
 * BRPOPLPUSH queue fed by the API on insert — the rest of the worker
 * (providers, upload, completion) doesn't need to change.
 *
 * `claimed_at` acts as a lease: a `processing` row is only eligible again
 * once its lease is older than LEASE_STALE_MINUTES, so a job actively being
 * worked by another replica is never double-picked — only ones whose
 * worker crashed mid-job get retried.
 */
export async function claimNextJob(): Promise<ClaimedRow | null> {
  const { rows } = await pool.query<ClaimedRow>(
    `UPDATE generations
     SET status = 'processing', attempts = attempts + 1, claimed_at = now()
     WHERE id = (
       SELECT id FROM generations
       WHERE (status = 'queued')
          OR (status = 'processing' AND attempts < $1 AND claimed_at < now() - interval '${LEASE_STALE_MINUTES} minutes')
       ORDER BY created_at ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING id, workspace_id, kind, prompt, identity_lock_id, reference_file_ids, attempts`,
    [env.WORKER_MAX_ATTEMPTS],
  );
  return rows[0] ?? null;
}

export async function markCompleted(jobId: string, resultFileId: string) {
  await pool.query(
    `UPDATE generations SET status = 'completed', result_file_id = $2, completed_at = now(), error_message = null WHERE id = $1`,
    [jobId, resultFileId],
  );
}

export async function markFailed(jobId: string, errorMessage: string) {
  await pool.query(
    `UPDATE generations SET status = 'failed', error_message = $2, completed_at = now() WHERE id = $1`,
    [jobId, errorMessage.slice(0, 2000)],
  );
}

/** Puts a job that hit a transient error back in the queue instead of failing it outright. */
export async function requeue(jobId: string) {
  await pool.query(`UPDATE generations SET status = 'queued' WHERE id = $1`, [jobId]);
}
