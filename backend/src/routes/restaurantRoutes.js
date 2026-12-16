import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import * as restaurantController from '../controllers/restaurantController.js';
import { authenticate, authorizeRoles } from '../middlewares/auth.js';
import { uploadImage } from '../middlewares/upload.js';
import { validate } from '../middlewares/validate.js';
import {
  createProductSchema,
  updateProductSchema,
  updateRestaurantOrderStatusSchema,
} from '../validators/restaurantValidators.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.RESTAURANT));

router.get('/profile', restaurantController.getProfile);
router.get('/products', restaurantController.listProducts);
router.post('/products', uploadImage.single('image'), validate(createProductSchema), restaurantController.createProduct);
router.patch(
  '/products/:id',
  uploadImage.single('image'),
  validate(updateProductSchema),
  restaurantController.updateProduct
);
router.get('/delivery-staff', restaurantController.listDeliveryStaff);
router.get('/orders', restaurantController.listOrders);
router.patch(
  '/orders/:id/status',
  validate(updateRestaurantOrderStatusSchema),
  restaurantController.updateOrderStatus
);

export default router;
