import { Router } from 'express';
import { getDatabaseHealth } from '../config/database.js';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import cartRoutes from './cartRoutes.js';
import catalogueRoutes from './catalogueRoutes.js';
import deliveryRoutes from './deliveryRoutes.js';
import groupRoutes from './groupRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import orderRoutes from './orderRoutes.js';
import restaurantRoutes from './restaurantRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  const db = getDatabaseHealth();
  res.status(db === 'connected' ? 200 : 503).json({
    success: db === 'connected',
    data: {
      status: db === 'connected' ? 'ok' : 'degraded',
      db,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/', catalogueRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/groups', groupRoutes);
router.use('/notifications', notificationRoutes);
router.use('/restaurant', restaurantRoutes);
router.use('/delivery', deliveryRoutes);
router.use('/admin', adminRoutes);

export default router;
