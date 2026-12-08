import { createBrowserTestConfig } from '@davidvornholt/browser-testing/playwright-config';
import { browserPort } from './browser/family';

export default createBrowserTestConfig({
  baseUrl: `http://127.0.0.1:${browserPort}`,
  webServerCommand: 'bun --env-file=.env.local browser/serve.ts',
});
