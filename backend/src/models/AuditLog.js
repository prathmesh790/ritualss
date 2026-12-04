import mongoose from 'mongoose';
import { ALL_ROLES } from '../constants/index.js';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actor: { type: String, required: true },
    actorRole: { type: String, enum: [...ALL_ROLES, 'system'], required: true },
    action: { type: String, required: true },
    target: { type: String, required: true },
    beforeAfter: { type: String },
    outcome: { type: String, enum: ['success', 'failure'], default: 'success', required: true },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorRole: 1, createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
