import * as adminService from '../services/adminService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getOverview = asyncHandler(async (_req, res) => {
  const overview = await adminService.getOverview();
  return sendSuccess(res, overview);
});

export const listUsers = asyncHandler(async (req, res) => {
  const users = await adminService.listUsers({ search: req.query.search });
  return sendSuccess(res, users);
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserStatus(req.user, req.params.id, req.body.status);
  return sendSuccess(res, user, 200, 'User status updated.');
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserRole(req.user, req.params.id, req.body.role);
  return sendSuccess(res, user, 200, 'User role updated.');
});

export const listRestaurants = asyncHandler(async (_req, res) => {
  const restaurants = await adminService.listAllRestaurants();
  return sendSuccess(res, restaurants);
});

export const createRestaurant = asyncHandler(async (req, res) => {
  const restaurant = await adminService.createRestaurant(req.user, req.body);
  return sendSuccess(res, restaurant, 201, 'Restaurant created.');
});

export const toggleRestaurantStatus = asyncHandler(async (req, res) => {
  const restaurant = await adminService.toggleRestaurantStatus(req.user, req.params.id);
  return sendSuccess(res, restaurant, 200, 'Restaurant status updated.');
});

export const listDeliveryStaff = asyncHandler(async (_req, res) => {
  const staff = await adminService.listDeliveryStaff();
  return sendSuccess(res, staff);
});

export const createDeliveryStaff = asyncHandler(async (req, res) => {
  const staff = await adminService.createDeliveryStaff(req.user, req.body);
  return sendSuccess(res, staff, 201, 'Delivery staff created.');
});

export const toggleDeliveryStaffStatus = asyncHandler(async (req, res) => {
  const staff = await adminService.toggleDeliveryStaffStatus(req.user, req.params.id);
  return sendSuccess(res, staff, 200, 'Delivery staff status updated.');
});

export const assignDeliveryBoy = asyncHandler(async (req, res) => {
  const assignment = await adminService.assignDeliveryBoyToOrder(
    req.user,
    req.params.id,
    req.body.deliveryBoyId
  );
  return sendSuccess(res, assignment, 200, 'Delivery boy assigned.');
});

export const listAds = asyncHandler(async (_req, res) => {
  const ads = await adminService.listAds();
  return sendSuccess(res, ads);
});

export const createAd = asyncHandler(async (req, res) => {
  const ad = await adminService.createAd(req.user, req.body, req.file);
  return sendSuccess(res, ad, 201, 'Advertisement published.');
});

export const toggleAdStatus = asyncHandler(async (req, res) => {
  const ad = await adminService.toggleAdStatus(req.user, req.params.id);
  return sendSuccess(res, ad, 200, 'Advertisement status updated.');
});

export const getCharges = asyncHandler(async (_req, res) => {
  const charge = await adminService.getCharge();
  return sendSuccess(res, charge);
});

export const updateCharges = asyncHandler(async (req, res) => {
  const charge = await adminService.updatePlatformCharge(req.user, req.body);
  return sendSuccess(res, charge, 200, 'Additional charge updated.');
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const logs = await adminService.listAuditLogs({ search: req.query.search });
  return sendSuccess(res, logs);
});
