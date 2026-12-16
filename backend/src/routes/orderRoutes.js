import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as orderController from '../controllers/orderController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { createIndividualOrderSchema, orderIdParamSchema } from '../validators/orderValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.CUSTOMER));

router.post('/', validate(createIndividualOrderSchema), orderController.createOrder);
router.get('/history', orderController.getOrderHistory);
router.get('/:id/otp', validate(orderIdParamSchema), orderController.getOrderOtp);

export default router;
