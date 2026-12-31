import { defineConfig, devices } from '@playwright/test'

const url = process.env.INKCRANK_URL ?? 'http://127.0.0.1:4182/'
export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: url,
    locale: 'en-US',
    contextOptions: { reducedMotion: 'reduce' },
    screenshot: 'only-on-failure',
  },
  timeout: 45000,
  workers: 2,
  reporter: 'list',
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: [
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
            '--enable-webgl',
            ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
          ],
        },
      },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], launchOptions: { executablePath: process.env.INKCRANK_WEBKIT } },
    },
  ],
  webServer: process.env.INKCRANK_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 4182 --strictPort',
        url,
        reuseExistingServer: false,
      },
})
