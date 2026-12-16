import { Cart } from '../models/Cart.js';

export async function findByUserId(userId) {
  return Cart.findOne({ userId });
}

export async function upsertCart(userId, update) {
  return Cart.findOneAndUpdate({ userId }, update, { upsert: true, new: true });
}

export async function clearCart(userId) {
  return Cart.findOneAndUpdate(
    { userId },
    { $set: { items: [], restaurantId: null, storeName: '' } },
    { new: true }
  );
}
