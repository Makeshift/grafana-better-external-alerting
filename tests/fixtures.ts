import { type AppConfigPage, test as base } from '@grafana/plugin-e2e';
import type { Page } from '@playwright/test';
import pluginJson from '../src/plugin.json';

/** Matches the link provisioned for the datasource in `provisioning/plugins/apps.yaml`. */
export const EXTERNAL_AM_UI_URL = 'http://localhost:39093';

type AppTestFixture = {
  appConfigPage: AppConfigPage;
  /** The Alertmanager datasource from `provisioning/datasources/alertmanager.yaml`. */
  externalAm: { uid: string; name: string };
  /** Sends the org's alerts to external Alertmanagers only, as the plugin's target deployments do. */
  useExternalAlertmanagersOnly: void;
};

export const test = base.extend<AppTestFixture>({
  appConfigPage: async ({ gotoAppConfigPage }, use) => {
    const configPage = await gotoAppConfigPage({
      pluginId: pluginJson.id,
    });
    await use(configPage);
  },
  externalAm: async ({ readProvisionedDataSource }, use) => {
    const { uid, name } = await readProvisionedDataSource({ fileName: 'alertmanager.yaml' });
    await use({ uid, name });
  },
  useExternalAlertmanagersOnly: [
    async ({ page }, use) => {
      const response = await page.request.post('/api/v1/ngalert/admin_config', {
        data: { alertmanagersChoice: 'external' },
      });
      if (!response.ok()) {
        throw new Error(`admin_config: ${response.status()} ${await response.text()}`);
      }
      await use();
    },
    { auto: true },
  ],
});

/**
 * Stops Grafana from loading the plugin's frontend in this page, to show the page as Grafana renders it.
 * @param page The Playwright page.
 */
export async function blockPlugin(page: Page) {
  await page.route(`**/public/plugins/${pluginJson.id}/**`, (route) => route.abort());
}

/**
 * Forgets the Alertmanager picked on an earlier visit, so Grafana falls back to its default.
 * @param page The Playwright page.
 */
export async function clearAlertmanagerChoice(page: Page) {
  await page.goto('/');
  await page.evaluate(() => {
    Object.keys(localStorage)
      .filter((key) => key.startsWith('alerting-alertmanager'))
      .forEach((key) => localStorage.removeItem(key));
  });
}

export { expect } from '@grafana/plugin-e2e';
