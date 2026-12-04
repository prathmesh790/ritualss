import * as catalogueService from '../services/catalogueService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getRestaurants = asyncHandler(async (_req, res) => {
  const restaurants = await catalogueService.listActiveRestaurants();
  return sendSuccess(res, restaurants);
});

export const getProducts = asyncHandler(async (req, res) => {
  const products = await catalogueService.listCatalogueProducts({
    store: req.query.store,
    search: req.query.search,
    includeUnavailable: req.query.includeUnavailable === 'true',
  });
  return sendSuccess(res, products);
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await catalogueService.getProductDetail(req.params.id);
  return sendSuccess(res, product);
});

export const getActiveAds = asyncHandler(async (_req, res) => {
  const ads = await catalogueService.listActiveAds();
  return sendSuccess(res, ads);
});

export const getActiveCharges = asyncHandler(async (_req, res) => {
  const charge = await catalogueService.getActiveAdditionalCharge();
  return sendSuccess(res, charge);
});
