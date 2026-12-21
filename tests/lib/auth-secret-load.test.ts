/**
 * `next build` imports API route modules to collect page data. Auth config
 * must not throw at import time when NEXTAUTH_SECRET is absent — that used
 * to fail the production build on /api/articles/[id]. Request-time handling
 * must still reject a missing or weak secret.
 */
jest.mock('@/lib/db/prisma', () => ({
  __esModule: true,
  default: { user: { findUnique: jest.fn() } },
}));

jest.mock('next-auth/next', () => ({
  getServerSession: jest.fn(),
}));

const ORIGINAL_ENV = { ...process.env };

describe('auth secret enforcement timing', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.resetModules();
  });

  it('imports auth options without throwing when NEXTAUTH_SECRET is missing', async () => {
    delete process.env.NEXTAUTH_SECRET;
    jest.resetModules();

    await expect(import('@/lib/auth/options')).resolves.toEqual(
      expect.objectContaining({ authOptions: expect.any(Object) })
    );
  });

  it('imports the articles [id] route without throwing when NEXTAUTH_SECRET is missing', async () => {
    delete process.env.NEXTAUTH_SECRET;
    jest.resetModules();

    await expect(import('@/app/api/articles/[id]/route')).resolves.toEqual(
      expect.objectContaining({
        GET: expect.any(Function),
        DELETE: expect.any(Function),
      })
    );
  });

  it('still throws from getSessionUser when NEXTAUTH_SECRET is missing', async () => {
    delete process.env.NEXTAUTH_SECRET;
    jest.resetModules();

    const { getSessionUser } = await import('@/lib/auth/session');
    await expect(getSessionUser()).rejects.toThrow(/NEXTAUTH_SECRET/);
  });

  it('still throws from getSessionUser when the secret is the .env.example placeholder', async () => {
    process.env.NEXTAUTH_SECRET = 'your-nextauth-secret-key-min-32-chars';
    jest.resetModules();

    const { getSessionUser } = await import('@/lib/auth/session');
    await expect(getSessionUser()).rejects.toThrow(/NEXTAUTH_SECRET/);
  });
});
