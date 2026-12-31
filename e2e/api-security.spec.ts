import { expect, test } from '@playwright/test';
import { env } from 'node:process';

const apiBaseUrl = env.PLAYWRIGHT_API_BASE_URL ?? 'http://localhost:8081';
const frontendOrigin = new URL(env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173').origin;

test('health remains available while unauthenticated auth and sales requests are rejected', async ({ request }) => {
  const health = await request.get(`${apiBaseUrl}/api/v1/health`);
  expect(health.status()).toBe(200);
  await expect(health.json()).resolves.toMatchObject({ status: 'UP' });

  const authMe = await request.get(`${apiBaseUrl}/api/v1/auth/me`);
  expect([401, 403]).toContain(authMe.status());

  const sales = await request.get(`${apiBaseUrl}/api/v1/sales`);
  expect(sales.status()).toBe(403);

  const suppliers = await request.get(`${apiBaseUrl}/api/v1/suppliers`);
  expect(suppliers.status()).toBe(403);
});

test('API CORS permits the authenticated activity header used by browser requests', async ({ request }) => {
  const preflight = await request.fetch(`${apiBaseUrl}/api/v1/products?page=0&size=50`, {
    method: 'OPTIONS',
    headers: {
      Origin: frontendOrigin,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization,accept,x-marketflow-user-activity',
    },
  });

  expect(preflight.status()).toBe(200);
  expect(preflight.headers()['access-control-allow-origin']).toBe(frontendOrigin);
  expect(
    preflight.headers()['access-control-allow-headers']
      ?.toLowerCase()
      .split(',')
      .map((header) => header.trim()),
  ).toContain('x-marketflow-user-activity');
});
