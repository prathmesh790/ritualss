import mongoose from 'mongoose';
import { GROUP_ORDER_STATUS, OFFLINE_PAYMENT_MODES } from '../constants/index.js';

const groupOrderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    hostName: { type: String, required: true },
    hostHandle: { type: String, required: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    storeName: { type: String, required: true },
    meetingPoint: { type: String, required: true, trim: true, maxlength: 120 },
    deliveryFeePaise: { type: Number, required: true, min: 0 },
    platformFeeSnapshotPaise: { type: Number, required: true, min: 0 },
    offlinePaymentMode: {
      type: String,
      enum: OFFLINE_PAYMENT_MODES,
      default: 'Cash at meeting point',
      required: true,
    },
    deadlineAt: { type: Date, required: true },
    closedAt: { type: Date },
    status: {
      type: String,
      enum: Object.values(GROUP_ORDER_STATUS),
      default: GROUP_ORDER_STATUS.OPEN,
      required: true,
    },
    deliveryOtpEncrypted: { type: String, required: true, select: false },
    deliveryOtpHash: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

groupOrderSchema.index({ status: 1, deadlineAt: 1 });
groupOrderSchema.index({ hostId: 1, createdAt: -1 });

export const GroupOrder = mongoose.model('GroupOrder', groupOrderSchema);
