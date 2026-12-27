import { defineConfig, devices } from '@playwright/test';

// Never reuse another project's Vite preview on the common default port.
const port = Number(process.env.LIKELIHOODMD_TEST_PORT ?? 45173);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error('LIKELIHOODMD_TEST_PORT muss ein Port von 1024 bis 65535 sein.');
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'desktop-1440',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } }
    },
    {
      name: 'tablet-768',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } }
    },
    {
      name: 'mobile-390',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true
      }
    },
    ...[390,768,1440].map(width=>({name:'webkit-'+width,use:{...devices['Desktop Safari'],viewport:{width,height:1000}}})),
    {name:'lecture-1920',use:{...devices['Desktop Chrome'],viewport:{width:1920,height:1080}}}
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000
  }
});
