import * as cartRepo from '../repositories/cartRepository.js';
import * as chargeRepo from '../repositories/chargeRepository.js';
import * as productRepo from '../repositories/productRepository.js';
import * as restaurantRepo from '../repositories/restaurantRepository.js';
import { conflict, notFound, unprocessable } from '../utils/AppError.js';
import { paiseToInr } from '../utils/money.js';

async function serializeCart(cartDoc) {
  const charge = await chargeRepo.getActivePlatformCharge();
  const platformFeePaise = charge.active ? charge.amountPaise : 0;

  if (!cartDoc || !cartDoc.items.length) {
    return {
      store: '',
      items: [],
      subtotalPaise: 0,
      subtotal: 0,
      platformFeePaise,
      platformFee: paiseToInr(platformFeePaise),
      deliveryFeePaise: 0,
      deliveryFee: 0,
      individualTotalPaise: 0,
      individualTotal: 0,
    };
  }

  const restaurant = cartDoc.restaurantId ? await restaurantRepo.findById(cartDoc.restaurantId) : null;
  const deliveryFeePaise = restaurant ? restaurant.deliveryFeePaise : 0;
  const subtotalPaise = cartDoc.items.reduce((sum, item) => sum + item.pricePaise * item.qty, 0);
  const totalPaise = subtotalPaise + platformFeePaise + deliveryFeePaise;

  return {
    store: cartDoc.storeName,
    restaurantId: cartDoc.restaurantId ? String(cartDoc.restaurantId) : null,
    items: cartDoc.items.map((i) => ({
      productId: String(i.productId),
      name: i.name,
      price: paiseToInr(i.pricePaise),
      pricePaise: i.pricePaise,
      qty: i.qty,
      store: i.storeName,
    })),
    subtotalPaise,
    subtotal: paiseToInr(subtotalPaise),
    platformFeePaise,
    platformFee: paiseToInr(platformFeePaise),
    deliveryFeePaise,
    deliveryFee: paiseToInr(deliveryFeePaise),
    individualTotalPaise: totalPaise,
    individualTotal: paiseToInr(totalPaise),
  };
}

export async function getCart(userId) {
  const cart = await cartRepo.findByUserId(userId);
  return serializeCart(cart);
}

export async function addCartItem(userId, { productId, qty }) {
  const product = await productRepo.findById(productId);
  if (!product) throw notFound('Product not found.');
  if (!product.available) {
    throw unprocessable('Unavailable products cannot be added to cart.', 'PRODUCT_UNAVAILABLE');
  }

  const restaurant = await restaurantRepo.findById(product.restaurantId);
  if (!restaurant || !restaurant.active) {
    throw unprocessable('Store is currently inactive.', 'STORE_INACTIVE');
  }

  const existingCart = await cartRepo.findByUserId(userId);
  const currentItems = existingCart?.items ? [...existingCart.items] : [];

  if (
    currentItems.length > 0 &&
    existingCart.restaurantId &&
    String(existingCart.restaurantId) !== String(restaurant._id)
  ) {
    throw conflict(
      `Your cart currently holds items from ${existingCart.storeName}. Clear your cart before adding items from ${restaurant.name}.`,
      'CART_STORE_MISMATCH'
    );
  }

  const idx = currentItems.findIndex((i) => String(i.productId) === String(product._id));
  if (idx >= 0) {
    currentItems[idx].qty += qty;
    currentItems[idx].pricePaise = product.pricePaise;
    currentItems[idx].name = product.name;
  } else {
    currentItems.push({
      productId: product._id,
      name: product.name,
      pricePaise: product.pricePaise,
      qty,
      storeName: restaurant.name,
    });
  }

  const saved = await cartRepo.upsertCart(userId, {
    userId,
    restaurantId: restaurant._id,
    storeName: restaurant.name,
    items: currentItems,
  });

  return serializeCart(saved);
}

export async function updateCartItemQty(userId, productId, qty) {
  const existingCart = await cartRepo.findByUserId(userId);
  if (!existingCart) throw notFound('Cart is empty.');

  const idx = existingCart.items.findIndex((i) => String(i.productId) === String(productId));
  if (idx < 0) throw notFound('Item not found in cart.');

  if (qty === 0) {
    existingCart.items.splice(idx, 1);
  } else {
    const product = await productRepo.findById(productId);
    if (!product || !product.available) {
      throw unprocessable('Unavailable products cannot remain in checkout.', 'PRODUCT_UNAVAILABLE');
    }
    const restaurant = await restaurantRepo.findById(product.restaurantId);
    if (!restaurant || !restaurant.active) {
      throw unprocessable('Store is currently inactive.', 'STORE_INACTIVE');
    }
    existingCart.items[idx].qty = qty;
    existingCart.items[idx].pricePaise = product.pricePaise;
    existingCart.items[idx].name = product.name;
  }

  if (existingCart.items.length === 0) {
    existingCart.restaurantId = undefined;
    existingCart.storeName = '';
  }

  await existingCart.save();
  return serializeCart(existingCart);
}

export async function replaceCart(userId, items) {
  const productIds = items.map((i) => i.productId);
  const products = await productRepo.findProductsByIds(productIds);
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let targetRestaurant = null;
  const mergedMap = new Map();

  for (const entry of items) {
    const product = productMap.get(String(entry.productId));
    if (!product) throw notFound(`Product ${entry.productId} not found.`);
    if (!product.available) {
      throw unprocessable(`Product "${product.name}" is currently unavailable.`, 'PRODUCT_UNAVAILABLE');
    }
    if (!targetRestaurant) {
      targetRestaurant = await restaurantRepo.findById(product.restaurantId);
      if (!targetRestaurant || !targetRestaurant.active) {
        throw unprocessable('Store is currently inactive.', 'STORE_INACTIVE');
      }
    } else if (String(product.restaurantId) !== String(targetRestaurant._id)) {
      throw conflict('All cart items must belong to the same store.', 'CART_STORE_MISMATCH');
    }

    const key = String(product._id);
    const prev = mergedMap.get(key);
    mergedMap.set(key, {
      productId: product._id,
      name: product.name,
      pricePaise: product.pricePaise,
      qty: Math.min(50, (prev ? prev.qty : 0) + entry.qty),
      storeName: targetRestaurant.name,
    });
  }

  const saved = await cartRepo.upsertCart(userId, {
    userId,
    restaurantId: targetRestaurant._id,
    storeName: targetRestaurant.name,
    items: Array.from(mergedMap.values()),
  });

  return serializeCart(saved);
}

export async function clearUserCart(userId) {
  await cartRepo.clearCart(userId);
  return serializeCart(null);
}
