import { AuditLog } from '../models/AuditLog.js';
import { escapeRegex } from '../utils/sanitize.js';

export async function createAuditLog(entry) {
  return AuditLog.create(entry);
}

export async function findAuditLogs({ search, limit = 100 } = {}) {
  const query = {};
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ actor: rx }, { action: rx }, { target: rx }];
  }
  return AuditLog.find(query).sort({ createdAt: -1 }).limit(limit).lean();
}
