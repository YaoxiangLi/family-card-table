import {defineConfig,devices} from '@playwright/test'
export default defineConfig({
 testDir:'tests/e2e',timeout:240000,fullyParallel:true,
 use:{baseURL:'http://127.0.0.1:5173/family-card-table/',trace:'retain-on-failure'},
 projects:[{name:'android',use:{...devices['Pixel 7']}},{name:'iphone',use:{...devices['iPhone 13']}},{name:'desktop',use:{...devices['Desktop Chrome']}}],
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',url:'http://127.0.0.1:5173/family-card-table/',reuseExistingServer:!process.env.CI}
})
