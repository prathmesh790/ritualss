import { Router } from 'express';
import * as catalogueController from '../controllers/catalogueController.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/adminValidators.js';

const router = Router();

router.get('/restaurants', catalogueController.getRestaurants);
router.get('/products', catalogueController.getProducts);
router.get('/products/:id', validate(idParamSchema), catalogueController.getProductById);
router.get('/ads/active', catalogueController.getActiveAds);
router.get('/charges/active', catalogueController.getActiveCharges);

export default router;
