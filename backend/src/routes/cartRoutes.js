import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as cartController from '../controllers/cartController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { addCartItemSchema, replaceCartSchema, updateCartItemSchema } from '../validators/cartValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.CUSTOMER));

router.get('/', cartController.getCart);
router.post('/items', validate(addCartItemSchema), cartController.addItem);
router.patch('/items/:productId', validate(updateCartItemSchema), cartController.updateItemQty);
router.put('/', validate(replaceCartSchema), cartController.replaceCart);
router.delete('/', cartController.clearCart);

export default router;
