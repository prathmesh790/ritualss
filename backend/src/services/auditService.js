import { logger } from '../config/logger.js';
import * as auditRepo from '../repositories/auditRepository.js';

/**
 * Record an auditable security or administrative event without leaking secrets/OTPs.
 */
export async function recordAudit({ actorId, actor, actorRole, action, target, beforeAfter, outcome = 'success' }) {
  try {
    return await auditRepo.createAuditLog({
      actorId: actorId || undefined,
      actor: actor || 'system',
      actorRole: actorRole || 'system',
      action,
      target,
      beforeAfter,
      outcome,
    });
  } catch (err) {
    logger.error('Failed to persist audit log', { action, target, err });
    return null;
  }
}

export async function listAuditLogs({ search, limit } = {}) {
  const logs = await auditRepo.findAuditLogs({ search, limit });
  return logs.map((l) => ({
    id: String(l._id),
    actor: l.actor,
    actorRole: l.actorRole,
    action: l.action,
    target: l.target,
    beforeAfter: l.beforeAfter,
    outcome: l.outcome,
    timestamp: new Date(l.createdAt).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }),
    createdAt: l.createdAt,
  }));
}
