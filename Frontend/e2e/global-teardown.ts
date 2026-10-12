import { assertIsolatedE2EEnvironment } from './safety';

export default async function globalTeardown(): Promise<void> {
  // The PowerShell harness performs row cleanup only after Playwright has
  // completed. Revalidate the live target before that cleanup is permitted.
  await assertIsolatedE2EEnvironment();
}
