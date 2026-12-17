import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

/**
 * Connect Mongoose to MongoDB with explicit timeouts and safe logging.
 */
export async function connectDatabase(uri = env.mongodbUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: env.isTest ? 5000 : 10000,
  });
  logger.info('MongoDB connected', { dbName: mongoose.connection.name });
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseHealth() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
