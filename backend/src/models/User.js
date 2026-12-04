import mongoose from 'mongoose';
import { ACCOUNT_STATUS, ALL_ROLES, ROLES } from '../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    handle: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ALL_ROLES, default: ROLES.CUSTOMER, required: true },
    status: {
      type: String,
      enum: Object.values(ACCOUNT_STATUS),
      default: ACCOUNT_STATUS.PENDING,
      required: true,
    },
    bio: { type: String, default: '', trim: true, maxlength: 200 },
    initials: { type: String, required: true, maxlength: 4 },
    emailOtpHash: { type: String, select: false },
    emailOtpExpiresAt: { type: Date, select: false },
    emailOtpAttempts: { type: Number, default: 0, select: false },
    emailOtpResendCount: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });

userSchema.methods.toSafeSession = function toSafeSession() {
  return {
    id: String(this._id),
    role: this.role,
    name: this.name,
    handle: this.handle,
    email: this.email,
    bio: this.bio || '',
    initials: this.initials,
    status: this.status,
  };
};

userSchema.methods.toPublicProfile = function toPublicProfile() {
  return {
    id: String(this._id),
    name: this.name,
    handle: this.handle,
    initials: this.initials,
    bio: this.bio || '',
  };
};

export const User = mongoose.model('User', userSchema);
