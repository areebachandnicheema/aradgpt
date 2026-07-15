import { env } from '../config/env';
import { pool } from '../config/db';
import { claimNextJob } from './claim';
import { processJob } from './process';

let shuttingDown = false;
let inFlight = 0;

async function runOne(): Promise<void> {
  const row = await claimNextJob();
  if (!row) return;
  inFlight += 1;
  try {
    // eslint-disable-next-line no-console
    console.log(`[worker] claimed job ${row.id} (${row.kind}), attempt ${row.attempts}`);
    await processJob(row);
  } finally {
    inFlight -= 1;
  }
}

async function loop(): Promise<void> {
  // eslint-disable-next-line no-console
  console.log(
    `[worker] ARAD GPT generation worker started — polling every ${env.WORKER_POLL_INTERVAL_MS}ms, concurrency ${env.WORKER_CONCURRENCY}`,
  );
  while (!shuttingDown) {
    try {
      if (inFlight < env.WORKER_CONCURRENCY) {
        // Fire-and-forget so up to WORKER_CONCURRENCY jobs run in parallel;
        // each call claims at most one row.
        void runOne().catch((err) => {
          // eslint-disable-next-line no-console
          console.error('[worker] unexpected error processing a job:', err);
        });
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[worker] error in poll loop:', err);
    }
    await new Promise((r) => setTimeout(r, env.WORKER_POLL_INTERVAL_MS));
  }
}

async function shutdown(signal: string) {
  // eslint-disable-next-line no-console
  console.log(`[worker] received ${signal}, finishing in-flight jobs before exit...`);
  shuttingDown = true;
  const deadline = Date.now() + 30_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 500));
  }
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

loop();
