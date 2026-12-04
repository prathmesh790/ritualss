import { AdditionalCharge } from '../models/AdditionalCharge.js';

export async function getActivePlatformCharge() {
  let doc = await AdditionalCharge.findOne({ key: 'platform_fee' });
  if (!doc) {
    doc = await AdditionalCharge.create({
      key: 'platform_fee',
      label: 'Platform Fee',
      amountPaise: 500,
      active: true,
    });
  }
  return doc;
}
