import * as adRepo from '../repositories/adRepository.js';
import * as chargeRepo from '../repositories/chargeRepository.js';
import * as productRepo from '../repositories/productRepository.js';
import * as restaurantRepo from '../repositories/restaurantRepository.js';
import { notFound } from '../utils/AppError.js';
import { paiseToInr } from '../utils/money.js';

export function serializeRestaurant(r) {
  return {
    id: String(r._id),
    name: r.name,
    meetingContext: r.meetingContext,
    deliveryFee: paiseToInr(r.deliveryFeePaise),
    deliveryFeePaise: r.deliveryFeePaise,
    managerEmail: r.managerEmail,
    active: r.active,
  };
}

export function serializeProduct(p) {
  return {
    id: String(p._id),
    restaurantId: String(p.restaurantId),
    store: p.storeName,
    name: p.name,
    price: paiseToInr(p.pricePaise),
    pricePaise: p.pricePaise,
    description: p.description || '',
    available: p.available,
    imageUrl: p.imageUrl,
    imageAlt: p.imageAlt,
    visualTone: p.visualTone,
  };
}

export function serializeAd(a) {
  return {
    id: String(a._id),
    title: a.title,
    subtitle: a.subtitle,
    placement: a.placement,
    activeWindow: a.activeWindow,
    imageUrl: a.imageUrl,
    active: a.active,
  };
}

export async function listActiveRestaurants() {
  const rows = await restaurantRepo.findRestaurants({ includeInactive: false });
  return rows.map(serializeRestaurant);
}

export async function listCatalogueProducts({ store, search, includeUnavailable = false } = {}) {
  const activeRestaurants = await restaurantRepo.findRestaurants({ includeInactive: false });
  const activeIds = activeRestaurants.map((r) => r._id);

  let restaurantId;
  if (store && store.trim()) {
    const matched = activeRestaurants.find((r) => r.name.toLowerCase() === store.trim().toLowerCase());
    if (!matched) return [];
    restaurantId = matched._id;
  }

  const products = await productRepo.findProducts({
    restaurantId,
    restaurantIds: restaurantId ? undefined : activeIds,
    search,
    activeOnly: !includeUnavailable,
  });

  return products.map(serializeProduct);
}

export async function getProductDetail(productId) {
  const product = await productRepo.findById(productId);
  if (!product) {
    throw notFound('Product not found.');
  }
  const restaurant = await restaurantRepo.findById(product.restaurantId);
  if (!restaurant || !restaurant.active) {
    throw notFound('Product store is currently unavailable.');
  }
  return serializeProduct(product);
}

export async function listActiveAds() {
  const ads = await adRepo.findAds({ activeOnly: true });
  return ads.map(serializeAd);
}

export async function getActiveAdditionalCharge() {
  const charge = await chargeRepo.getActivePlatformCharge();
  const effectivePaise = charge.active ? charge.amountPaise : 0;
  return {
    id: String(charge._id),
    label: charge.label,
    active: charge.active,
    amountPaise: effectivePaise,
    amountInr: paiseToInr(effectivePaise),
  };
}
