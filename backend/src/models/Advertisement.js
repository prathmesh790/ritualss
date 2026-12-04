import mongoose from 'mongoose';

const advertisementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subtitle: { type: String, required: true, trim: true, maxlength: 240 },
    placement: { type: String, default: 'Customer Home', trim: true },
    activeWindow: { type: String, default: 'All day', trim: true },
    imageUrl: { type: String, trim: true },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true }
);

advertisementSchema.index({ active: 1, createdAt: -1 });

export const Advertisement = mongoose.model('Advertisement', advertisementSchema);
