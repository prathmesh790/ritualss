import mongoose from 'mongoose';

const participantItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    pricePaise: { type: Number, required: true, min: 100 },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const groupParticipantSchema = new mongoose.Schema(
  {
    groupOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupOrder', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    handle: { type: String, required: true },
    initials: { type: String, required: true },
    isHost: { type: Boolean, default: false, required: true },
    joinedAt: { type: Date, default: Date.now, required: true },
    items: { type: [participantItemSchema], required: true },
    itemsSubtotalPaise: { type: Number, required: true, min: 0 },
    deliverySharePaise: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

groupParticipantSchema.index({ groupOrderId: 1, userId: 1 }, { unique: true });
groupParticipantSchema.index({ groupOrderId: 1, joinedAt: 1, userId: 1 });
groupParticipantSchema.index({ userId: 1, createdAt: -1 });

export const GroupParticipant = mongoose.model('GroupParticipant', groupParticipantSchema);
