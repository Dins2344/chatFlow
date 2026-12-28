import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { api } from './helpers.js';

const built = fs.existsSync(
  path.resolve(__dirname, '../../apps/dashboard/dist/index.html')
);

// Needs `pnpm --filter @chatflow/dashboard build` to have run.
describe.skipIf(!built)('dashboard served by the API', () => {
  it('serves the app for client-side routes', async () => {
    const res = await api().get('/reset-password?token=abc');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<div id="root">');
  });

  it.each(['/api/nope', '/widget/nope.js', '/assets/nope.js'])(
    'keeps %s a 404 instead of returning the app',
    async (url) => {
      expect((await api().get(url)).status).toBe(404);
    }
  );
});
