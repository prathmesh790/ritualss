import * as cartService from '../services/cartService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.id);
  return sendSuccess(res, cart);
});

export const addItem = asyncHandler(async (req, res) => {
  const cart = await cartService.addCartItem(req.user.id, req.body);
  return sendSuccess(res, cart, 200, 'Cart updated.');
});

export const updateItemQty = asyncHandler(async (req, res) => {
  const cart = await cartService.updateCartItemQty(req.user.id, req.params.productId, req.body.qty);
  return sendSuccess(res, cart, 200, 'Cart updated.');
});

export const replaceCart = asyncHandler(async (req, res) => {
  const cart = await cartService.replaceCart(req.user.id, req.body.items);
  return sendSuccess(res, cart, 200, 'Cart replaced.');
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearUserCart(req.user.id);
  return sendSuccess(res, cart, 200, 'Cart cleared.');
});
