import mongoose from 'mongoose';
import { OFFLINE_PAYMENT_MODES, ORDER_STATUS } from '../constants/index.js';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    pricePaise: { type: Number, required: true, min: 100 },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    isGroup: { type: Boolean, default: false, required: true },
    groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder', unique: true, sparse: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: { type: String, required: true },
    customerHandle: { type: String, required: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    storeName: { type: String, required: true },
    meetingPoint: { type: String, required: true },
    offlinePaymentMode: {
      type: String,
      enum: OFFLINE_PAYMENT_MODES,
      default: 'Cash at meeting point',
      required: true,
    },
    items: { type: [orderItemSchema], required: true },
    subtotalPaise: { type: Number, required: true, min: 0 },
    platformFeeSnapshotPaise: { type: Number, required: true, min: 0 },
    deliveryFeePaise: { type: Number, required: true, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING_ACCEPT,
      required: true,
    },
    assignedDeliveryBoyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    idempotencyKey: { type: String },
    deliveryOtpEncrypted: { type: String, required: true, select: false },
    deliveryOtpHash: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ restaurantId: 1, status: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

export const Order = mongoose.model('Order', orderSchema);
