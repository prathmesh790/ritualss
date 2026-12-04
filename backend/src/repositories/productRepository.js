import { Product } from '../models/Product.js';
import { escapeRegex } from '../utils/sanitize.js';

export async function findById(id) {
  return Product.findById(id);
}

export async function findProducts({ restaurantId, restaurantIds, storeName, search, activeOnly = false } = {}) {
  const query = {};
  if (restaurantId) {
    query.restaurantId = restaurantId;
  } else if (Array.isArray(restaurantIds)) {
    query.restaurantId = { $in: restaurantIds };
  }
  if (storeName) {
    query.storeName = storeName;
  }
  if (activeOnly) {
    query.available = true;
  }
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ name: rx }, { description: rx }, { storeName: rx }];
  }
  return Product.find(query).sort({ createdAt: -1 }).lean();
}

export async function findProductsByIds(ids) {
  return Product.find({ _id: { $in: ids } });
}

export async function createProduct(data) {
  return Product.create(data);
}
