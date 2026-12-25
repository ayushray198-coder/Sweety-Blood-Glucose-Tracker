import { env } from './env.config.js';

export const redisConnectionOptions = Object.freeze({
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
});

export const redisUrl = env.REDIS_URL;
