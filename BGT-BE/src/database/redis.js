import Redis from 'ioredis';
import { env } from '../config/env.config.js';
import { redisConnectionOptions, redisUrl } from '../config/redis.config.js';

export const redis = new Redis(redisUrl, redisConnectionOptions);

let connectPromise;

redis.on('error', (error) => {
  console.error('Redis connection error:', error);
});

export async function connectRedis() {
  if (!env.REDIS_ENABLED) return false;
  try {
    if (redis.status === 'wait') {
      connectPromise ??= redis.connect();
      await connectPromise;
    }
    await redis.ping();
    return true;
  } catch {
    connectPromise = undefined;
    console.warn('Redis is unavailable; report caching is disabled until it reconnects.');
    return false;
  }
}

export async function closeRedis() {
  if (redis.status !== 'end' && redis.status !== 'wait') {
    await redis.quit();
  }
}
