import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as adminController from '../controllers/adminController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { uploadImage } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import {
  assignDeliverySchema,
  createAdSchema,
  createDeliveryStaffSchema,
  createRestaurantSchema,
  idParamSchema,
  updateChargeSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../validators/adminValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.ADMIN));

router.get('/overview', adminController.getOverview);

router.get('/users', adminController.listUsers);
router.patch('/users/:id/status', validate(updateUserStatusSchema), adminController.updateUserStatus);
router.patch('/users/:id/role', validate(updateUserRoleSchema), adminController.updateUserRole);

router.get('/restaurants', adminController.listRestaurants);
router.post('/restaurants', validate(createRestaurantSchema), adminController.createRestaurant);
router.patch('/restaurants/:id/status', validate(idParamSchema), adminController.toggleRestaurantStatus);

router.get('/delivery-staff', adminController.listDeliveryStaff);
router.post('/delivery-staff', validate(createDeliveryStaffSchema), adminController.createDeliveryStaff);
router.patch('/delivery-staff/:id/status', validate(idParamSchema), adminController.toggleDeliveryStaffStatus);

router.post('/orders/:id/assign', validate(assignDeliverySchema), adminController.assignDeliveryBoy);

router.get('/ads', adminController.listAds);
router.post('/ads', uploadImage.single('image'), validate(createAdSchema), adminController.createAd);
router.patch('/ads/:id/status', validate(idParamSchema), adminController.toggleAdStatus);

router.get('/charges', adminController.getCharges);
router.put('/charges', validate(updateChargeSchema), adminController.updateCharges);

router.get('/audit-logs', adminController.listAuditLogs);

export default router;
