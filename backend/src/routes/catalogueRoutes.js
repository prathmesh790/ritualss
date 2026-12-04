import { Router } from 'express';
import * as catalogueController from '../controllers/catalogueController.js';

const router = Router();

router.get('/restaurants', catalogueController.getRestaurants);
router.get('/products', catalogueController.getProducts);
router.get('/products/:id', catalogueController.getProductById);
router.get('/ads/active', catalogueController.getActiveAds);
router.get('/charges/active', catalogueController.getActiveCharges);

export default router;
