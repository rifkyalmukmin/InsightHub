import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache/redis';

// Without REDIS_URL set, all cache operations should gracefully no-op
describe('cache/redis (no Redis configured)', () => {
  beforeAll(() => {
    delete process.env.REDIS_URL;
  });

  it('cacheGet returns null when Redis is unavailable', async () => {
    const result = await cacheGet('test-key');
    expect(result).toBeNull();
  });

  it('cacheSet does not throw when Redis is unavailable', async () => {
    await expect(cacheSet('test-key', { foo: 'bar' }, 60)).resolves.toBeUndefined();
  });

  it('cacheInvalidate does not throw when Redis is unavailable', async () => {
    await expect(cacheInvalidate('test-key')).resolves.toBeUndefined();
  });
});
