import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    hostName: { type: String, required: true },
    hostHandle: { type: String, required: true },
    storeName: { type: String, required: true },
    meetingPoint: { type: String, required: true },
    groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder' },
    kind: { type: String, enum: ['group_open', 'order_update'], default: 'group_open', required: true },
    customMessage: { type: String },
    unread: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientId: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
