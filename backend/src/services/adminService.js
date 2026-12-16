import bcrypt from 'bcryptjs';
import { ACCOUNT_STATUS, ORDER_STATUS, ROLES } from '../constants/index.js';
import { removeUploadedFile } from '../middlewares/upload.js';
import * as adRepo from '../repositories/adRepository.js';
import * as chargeRepo from '../repositories/chargeRepository.js';
import * as groupRepo from '../repositories/groupOrderRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import * as restaurantRepo from '../repositories/restaurantRepository.js';
import * as userRepo from '../repositories/userRepository.js';
import * as auditService from './auditService.js';
import { serializeAd, serializeRestaurant } from './catalogueService.js';
import { assignDeliveryToOrderInternal, serializeAssignment } from './deliveryService.js';
import { badRequest, conflict, notFound, unprocessable } from '../utils/AppError.js';
import { inrToPaise, paiseToInr } from '../utils/money.js';
import { computeInitials, normalizeHandle } from '../utils/sanitize.js';

function isAccountActive(user) {
  return user.status === ACCOUNT_STATUS.ACTIVE || user.status === ACCOUNT_STATUS.VERIFIED;
}

export async function getOverview() {
  const [allRestaurants, openGroupCount, deliveryStaff, activeCharge, readyOrders] = await Promise.all([
    restaurantRepo.findRestaurants({ includeInactive: true }),
    groupRepo.countOpenGroups(),
    userRepo.searchUsers({ role: ROLES.DELIVERY }),
    chargeRepo.getActivePlatformCharge(),
    orderRepo.findReadyOrders(),
  ]);

  return {
    activeRestaurantsCount: allRestaurants.filter((r) => r.active).length,
    totalRestaurantsCount: allRestaurants.length,
    openGroupOrdersCount: openGroupCount,
    activeDeliveryStaffCount: deliveryStaff.filter(isAccountActive).length,
    platformFeeInr: paiseToInr(activeCharge.active ? activeCharge.amountPaise : 0),
    platformFeePaise: activeCharge.active ? activeCharge.amountPaise : 0,
    readyOrders: readyOrders.map((o) => ({
      id: String(o._id),
      code: o.code,
      label: o.label,
      store: o.storeName,
      meetingPoint: o.meetingPoint,
      assignedDeliveryBoyId: o.assignedDeliveryBoyId ? String(o.assignedDeliveryBoyId) : null,
    })),
  };
}

export async function listUsers({ search }) {
  const users = await userRepo.searchUsers({ search });
  return users.map((u) => u.toSafeSession());
}

export async function updateUserStatus(adminUser, userId, nextStatus) {
  if (String(userId) === String(adminUser.id) && nextStatus === ACCOUNT_STATUS.SUSPENDED) {
    throw badRequest('You cannot suspend your own admin account.', [], 'SELF_SUSPEND');
  }
  const user = await userRepo.findById(userId);
  if (!user) throw notFound('User not found.');

  const prevStatus = user.status;
  user.status = nextStatus;
  await user.save();

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `${nextStatus === ACCOUNT_STATUS.SUSPENDED ? 'suspended' : 'reactivated'} ${user.name} (${user.handle})`,
    target: `User:${user.handle}`,
    beforeAfter: `${prevStatus} → ${nextStatus}`,
  });

  return user.toSafeSession();
}

export async function updateUserRole(adminUser, userId, nextRole) {
  if (String(userId) === String(adminUser.id) && nextRole !== ROLES.ADMIN) {
    throw badRequest('You cannot change your own admin role.', [], 'SELF_ROLE_CHANGE');
  }
  const user = await userRepo.findById(userId);
  if (!user) throw notFound('User not found.');

  const prevRole = user.role;
  if (prevRole === nextRole) return user.toSafeSession();

  user.role = nextRole;
  if (user.status !== ACCOUNT_STATUS.SUSPENDED && user.status !== ACCOUNT_STATUS.PENDING) {
    user.status = nextRole === ROLES.CUSTOMER ? ACCOUNT_STATUS.VERIFIED : ACCOUNT_STATUS.ACTIVE;
  }
  await user.save();

  if (nextRole === ROLES.RESTAURANT) {
    const rest = await restaurantRepo.findByManagerEmail(user.email);
    if (rest && !rest.managerId) {
      rest.managerId = user._id;
      await rest.save();
    }
  }

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `changed role for ${user.name}`,
    target: `User:${user.handle}`,
    beforeAfter: `${prevRole} → ${nextRole}`,
  });

  return user.toSafeSession();
}

export async function listAllRestaurants() {
  const rows = await restaurantRepo.findRestaurants({ includeInactive: true });
  return rows.map(serializeRestaurant);
}

export async function createRestaurant(adminUser, { name, meetingContext, deliveryFeeInr, managerEmail }) {
  const cleanName = name.trim();
  const existing = await restaurantRepo.findByName(cleanName);
  if (existing) throw conflict('A restaurant with this name already exists.');

  const cleanEmail = managerEmail.trim().toLowerCase();
  const manager = await userRepo.findByEmail(cleanEmail);

  const created = await restaurantRepo.createRestaurant({
    name: cleanName,
    meetingContext: meetingContext.trim(),
    deliveryFeePaise: inrToPaise(deliveryFeeInr),
    managerEmail: cleanEmail,
    managerId: manager?._id,
    active: true,
  });

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `created restaurant ${created.name}`,
    target: `Restaurant:${created.name}`,
    beforeAfter: `Delivery ₹${paiseToInr(created.deliveryFeePaise)}`,
  });

  return serializeRestaurant(created);
}

export async function toggleRestaurantStatus(adminUser, restaurantId) {
  const restaurant = await restaurantRepo.findById(restaurantId);
  if (!restaurant) throw notFound('Restaurant not found.');

  const prev = restaurant.active;
  restaurant.active = !prev;
  await restaurant.save();

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `${restaurant.active ? 'activated' : 'deactivated'} restaurant ${restaurant.name}`,
    target: `Restaurant:${restaurant.name}`,
    beforeAfter: `${prev ? 'Active' : 'Inactive'} → ${restaurant.active ? 'Active' : 'Inactive'}`,
  });

  return serializeRestaurant(restaurant);
}

export async function listDeliveryStaff() {
  const staff = await userRepo.searchUsers({ role: ROLES.DELIVERY });
  return staff.map((s) => ({
    id: String(s._id),
    name: s.name,
    email: s.email,
    handle: s.handle,
    active: isAccountActive(s),
    status: s.status,
  }));
}

export async function createDeliveryStaff(adminUser, { name, handle, email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanHandle = normalizeHandle(handle);

  const [dupEmail, dupHandle] = await Promise.all([
    userRepo.findByEmail(cleanEmail),
    userRepo.findByHandle(cleanHandle),
  ]);
  if (dupEmail) throw conflict('An account with this email already exists.');
  if (dupHandle) throw conflict('An account with this handle already exists.');

  const tempPassword = password || `Del#${Date.now().toString().slice(-6)}`;
  const passwordHash = await bcrypt.hash(tempPassword, 10);

  const created = await userRepo.createUser({
    name: name.trim(),
    handle: cleanHandle,
    email: cleanEmail,
    passwordHash,
    role: ROLES.DELIVERY,
    status: ACCOUNT_STATUS.ACTIVE,
    bio: 'Campus Handoff Fleet',
    initials: computeInitials(name),
  });

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `added delivery boy ${created.name}`,
    target: `DeliveryStaff:${created.handle}`,
    beforeAfter: 'New → Active',
  });

  return {
    id: String(created._id),
    name: created.name,
    email: created.email,
    handle: created.handle,
    active: true,
    status: created.status,
  };
}

export async function toggleDeliveryStaffStatus(adminUser, staffId) {
  const staff = await userRepo.findById(staffId);
  if (!staff || staff.role !== ROLES.DELIVERY) {
    throw notFound('Delivery staff account not found.');
  }
  const wasActive = isAccountActive(staff);
  staff.status = wasActive ? ACCOUNT_STATUS.SUSPENDED : ACCOUNT_STATUS.ACTIVE;
  await staff.save();

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `${wasActive ? 'deactivated' : 'activated'} delivery boy ${staff.name}`,
    target: `DeliveryStaff:${staff.handle}`,
    beforeAfter: `${wasActive ? 'Active' : 'Inactive'} → ${wasActive ? 'Inactive' : 'Active'}`,
  });

  return {
    id: String(staff._id),
    name: staff.name,
    email: staff.email,
    handle: staff.handle,
    active: isAccountActive(staff),
    status: staff.status,
  };
}

export async function assignDeliveryBoyToOrder(adminUser, orderId, deliveryBoyId) {
  const order = await orderRepo.findById(orderId);
  if (!order) throw notFound('Order not found.');
  if (order.status !== ORDER_STATUS.READY_FOR_PICKUP) {
    throw unprocessable('Order must be in Ready for Pickup status before delivery assignment.');
  }

  const assignment = await assignDeliveryToOrderInternal({
    order,
    deliveryBoyId,
    actor: adminUser,
  });
  return serializeAssignment(assignment);
}

export async function listAds() {
  const ads = await adRepo.findAds({ activeOnly: false });
  return ads.map(serializeAd);
}

export async function createAd(adminUser, data, file) {
  try {
    const ad = await adRepo.createAd({
      title: data.title.trim(),
      subtitle: data.subtitle.trim(),
      placement: data.placement?.trim() || 'Customer Home',
      activeWindow: data.activeWindow?.trim() || 'All day',
      imageUrl: file ? `/uploads/${file.filename}` : undefined,
      active: true,
    });

    await auditService.recordAudit({
      actorId: adminUser.id,
      actor: adminUser.email,
      actorRole: adminUser.role,
      action: `created advertisement ${ad.title}`,
      target: `Advertisement:${ad._id}`,
      beforeAfter: 'New → Active',
    });

    return serializeAd(ad);
  } catch (err) {
    removeUploadedFile(file);
    throw err;
  }
}

export async function toggleAdStatus(adminUser, adId) {
  const ad = await adRepo.findById(adId);
  if (!ad) throw notFound('Advertisement not found.');
  const prev = ad.active;
  ad.active = !prev;
  await ad.save();

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `${ad.active ? 'activated' : 'deactivated'} ad ${ad.title}`,
    target: `Advertisement:${ad._id}`,
    beforeAfter: `${prev ? 'Active' : 'Inactive'} → ${ad.active ? 'Active' : 'Inactive'}`,
  });

  return serializeAd(ad);
}

export async function getCharge() {
  const charge = await chargeRepo.getActivePlatformCharge();
  return {
    id: String(charge._id),
    label: charge.label,
    amountInr: paiseToInr(charge.amountPaise),
    amountPaise: charge.amountPaise,
    active: charge.active,
  };
}

export async function updatePlatformCharge(adminUser, { amountInr, active }) {
  const charge = await chargeRepo.getActivePlatformCharge();
  const prevInr = paiseToInr(charge.amountPaise);
  charge.amountPaise = inrToPaise(amountInr);
  charge.active = active;
  await charge.save();

  await auditService.recordAudit({
    actorId: adminUser.id,
    actor: adminUser.email,
    actorRole: adminUser.role,
    action: `updated Platform Fee to ₹${paiseToInr(charge.amountPaise)}`,
    target: 'AdditionalCharge',
    beforeAfter: `₹${prevInr} → ₹${paiseToInr(charge.amountPaise)}`,
  });

  return {
    id: String(charge._id),
    label: charge.label,
    amountInr: paiseToInr(charge.amountPaise),
    amountPaise: charge.amountPaise,
    active: charge.active,
  };
}

export async function listAuditLogs({ search }) {
  return auditService.listAuditLogs({ search });
}
