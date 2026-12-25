process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
  ?? 'postgresql://sweety:sweety_dev_password@127.0.0.1:5432/sweety_test_db';
process.env.REDIS_ENABLED = 'true';
