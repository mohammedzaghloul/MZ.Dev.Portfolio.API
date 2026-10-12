import { assertIsolatedE2EEnvironment } from './safety';

export default async function globalSetup(): Promise<void> {
  await assertIsolatedE2EEnvironment();
}
