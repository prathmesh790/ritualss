import mongoose from 'mongoose';
import { DELIVERY_STATUS } from '../constants/index.js';

const deliveryAssignmentSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder' },
    referenceCode: { type: String, required: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    storeName: { type: String, required: true },
    meetingPoint: { type: String, required: true },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    hostName: { type: String, required: true },
    hostHandle: { type: String, required: true },
    deliveryBoyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deliveryBoyName: { type: String, required: true },
    itemsSummary: { type: [String], required: true },
    cashToCollectPaise: { type: Number, required: true, min: 0 },
    otpHash: { type: String, required: true, select: false },
    otpUsed: { type: Boolean, default: false, required: true },
    failedAttempts: { type: Number, default: 0, required: true },
    status: {
      type: String,
      enum: Object.values(DELIVERY_STATUS),
      default: DELIVERY_STATUS.ASSIGNED,
      required: true,
    },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

deliveryAssignmentSchema.index({ deliveryBoyId: 1, status: 1, createdAt: -1 });

export const DeliveryAssignment = mongoose.model('DeliveryAssignment', deliveryAssignmentSchema);
