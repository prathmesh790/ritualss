import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as deliveryController from '../controllers/deliveryController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { otpVerifyLimiter } from '../middlewares/rateLimiter.js';
import { validate } from '../middlewares/validate.js';
import { updateDeliveryStatusSchema, verifyDeliveryOtpSchema } from '../validators/deliveryValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.DELIVERY));

router.get('/assignments', deliveryController.listAssignments);
router.patch('/assignments/:id/status', validate(updateDeliveryStatusSchema), deliveryController.updateStatus);
router.post(
  '/assignments/:id/verify-otp',
  otpVerifyLimiter,
  validate(verifyDeliveryOtpSchema),
  deliveryController.verifyOtp
);

export default router;
