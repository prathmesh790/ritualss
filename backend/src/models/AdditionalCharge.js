import mongoose from 'mongoose';

const additionalChargeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'platform_fee' },
    label: { type: String, required: true, default: 'Platform Fee' },
    amountPaise: { type: Number, required: true, min: 0, default: 500 },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

export const AdditionalCharge = mongoose.model('AdditionalCharge', additionalChargeSchema);
