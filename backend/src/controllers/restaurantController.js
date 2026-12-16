import * as restaurantService from '../services/restaurantService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await restaurantService.getAssignedRestaurantProfile(req.user);
  return sendSuccess(res, profile);
});

export const listProducts = asyncHandler(async (req, res) => {
  const products = await restaurantService.listMyRestaurantProducts(req.user);
  return sendSuccess(res, products);
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await restaurantService.createProductForRestaurant(req.user, req.body, req.file);
  return sendSuccess(res, product, 201, 'Product created.');
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await restaurantService.updateProductForRestaurant(req.user, req.params.id, req.body, req.file);
  return sendSuccess(res, product, 200, 'Product updated.');
});

export const listDeliveryStaff = asyncHandler(async (_req, res) => {
  const staff = await restaurantService.listActiveDeliveryStaff();
  return sendSuccess(res, staff);
});

export const listOrders = asyncHandler(async (req, res) => {
  const orders = await restaurantService.listIncomingOrders(req.user, { status: req.query.status });
  return sendSuccess(res, orders);
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await restaurantService.updateOrderStatus(req.user, req.params.id, req.body);
  return sendSuccess(res, order, 200, 'Order status updated.');
});
