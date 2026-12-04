import { Advertisement } from '../models/Advertisement.js';

export async function findAds({ activeOnly = false } = {}) {
  const query = activeOnly ? { active: true } : {};
  return Advertisement.find(query).sort({ createdAt: -1 }).lean();
}

export async function findById(id) {
  return Advertisement.findById(id);
}

export async function createAd(data) {
  return Advertisement.create(data);
}
