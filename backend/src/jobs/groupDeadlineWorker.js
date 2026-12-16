import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { closeExpiredGroups } from '../services/groupOrderService.js';

let timer = null;

/**
 * Periodically closes expired OPEN group orders using authoritative server time.
 */
export function startGroupDeadlineWorker(intervalMs = env.groupClosureIntervalMs) {
  if (timer) return;
  timer = setInterval(async () => {
    try {
      await closeExpiredGroups();
    } catch (err) {
      logger.error('Group deadline worker cycle failed', { err });
    }
  }, intervalMs);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}

export function stopGroupDeadlineWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
