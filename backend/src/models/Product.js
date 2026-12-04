import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    storeName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    pricePaise: { type: Number, required: true, min: 100 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    available: { type: Boolean, default: true, required: true },
    imageUrl: { type: String, trim: true },
    imageAlt: { type: String, trim: true },
    visualTone: { type: String, enum: ['citrus', 'berry', 'tropical', 'mart'] },
  },
  { timestamps: true }
);

productSchema.index({ restaurantId: 1, available: 1 });
productSchema.index({ storeName: 1 });

export const Product = mongoose.model('Product', productSchema);
