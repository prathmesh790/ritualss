import mongoose from 'mongoose';

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    meetingContext: { type: String, required: true, trim: true, maxlength: 140 },
    deliveryFeePaise: { type: Number, required: true, min: 0 },
    managerEmail: { type: String, required: true, lowercase: true, trim: true },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

restaurantSchema.index({ active: 1 });
restaurantSchema.index({ managerEmail: 1 });

export const Restaurant = mongoose.model('Restaurant', restaurantSchema);
