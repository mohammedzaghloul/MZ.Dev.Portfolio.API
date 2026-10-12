import { request } from '@playwright/test';

export const E2E_FRONTEND = 'http://localhost:4301';
export const E2E_API = 'http://localhost:5290/api';

/** Proves the test browser talks to the API instance bound to the isolated DB. */
export async function assertIsolatedE2EEnvironment(): Promise<void> {
  const database = process.env['E2E_DB_NAME'] ?? '';
  const frontend = process.env['E2E_BASE_URL'] ?? '';
  const api = process.env['E2E_API_URL'] ?? '';
  const email = process.env['E2E_EMAIL'] ?? '';
  const password = process.env['E2E_PASSWORD'] ?? '';

  if (!/^[A-Za-z0-9_]+_cvtest$/i.test(database)) {
    throw new Error('E2E_DB_NAME must identify a database ending in _cvtest.');
  }
  if (frontend !== E2E_FRONTEND || api !== E2E_API) {
    throw new Error('E2E browser and API URLs must be the dedicated localhost test instances.');
  }
  if (!/^e2e\+[A-Za-z0-9-]+@example\.test$/i.test(email) || password.length < 12) {
    throw new Error('E2E_EMAIL must be uniquely marked and E2E_PASSWORD must be present in process memory.');
  }

  const client = await request.newContext({ timeout: 5_000 });
  try {
    const response = await client.get(`${api}/e2e/safety`);
    if (!response.ok()) throw new Error(`E2E safety endpoint returned HTTP ${response.status()}.`);

    const identity = await response.json() as {
      testMode?: boolean;
      database?: string;
      apiPort?: number;
      demoDataEnabled?: boolean;
    };
    if (identity.testMode !== true || identity.database !== database ||
        identity.apiPort !== 5290 || identity.demoDataEnabled !== false) {
      throw new Error('The API did not prove the expected *_cvtest database, test port, and disabled demo seeding.');
    }
  } finally {
    await client.dispose();
  }
}
