import type { Locator, Page } from '@playwright/test';

import { BANNER_ID, STYLE_ID } from '../src/constants';
import pluginJson from '../src/plugin.json';
import { testIds } from '../src/components/testIds';
import { blockPlugin, clearAlertmanagerChoice, expect, EXTERNAL_AM_UI_URL, test } from './fixtures';

const SHOTS = 'test-results/screenshots';

/**
 * Opens the Alertmanager picker's menu and waits for an option to show.
 * @param page The Playwright page.
 * @param visibleOption An option expected in the open menu.
 */
async function openPicker(page: Page, visibleOption: Locator) {
  await page.getByTestId('alertmanager-picker').locator('input').click();
  await expect(visibleOption).toBeVisible();
}

test.describe('with the plugin', () => {
  test.beforeEach(async ({ page }) => {
    await clearAlertmanagerChoice(page);
    await page.goto('/alerting/notifications');
  });

  test('defaults to the first external Alertmanager', async ({ page, externalAm }) => {
    await expect.poll(() => new URL(page.url()).searchParams.get('alertmanager')).toBe(externalAm.name);
    await expect(page.getByTestId('alertmanager-picker')).toContainText(externalAm.name);
    expect(await page.evaluate(() => localStorage.getItem('alerting-alertmanager-org-1'))).toBe(externalAm.name);
  });

  test('hides the built-in Grafana Alertmanager from the picker', async ({ page, selectors, externalAm }) => {
    const options = page.getByTestId(selectors.components.Select.option);
    await openPicker(page, options.filter({ hasText: externalAm.name }));
    await expect(options.filter({ hasText: /^Grafana$/ })).toBeHidden();
    await page.screenshot({ path: `${SHOTS}/with-plugin-picker-open.png` });
  });

  test('shows a read-only banner linking to the Alertmanager UI', async ({ page }) => {
    const banner = page.getByTestId(testIds.banner.container);
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('read-only');
    await expect(page.getByTestId(testIds.banner.link)).toHaveAttribute('href', EXTERNAL_AM_UI_URL);

    // The banner lives outside React's tree, so check it stays put rather than being re-inserted in a loop.
    const insertions = await page.evaluate(
      (bannerId) =>
        new Promise<number>((resolve) => {
          let count = 0;
          const observer = new MutationObserver((records) => {
            count += records.filter((r) => Array.from(r.addedNodes).some((n) => (n as Element).id === bannerId)).length;
          });
          observer.observe(document.body, { childList: true, subtree: true });
          setTimeout(() => {
            observer.disconnect();
            resolve(count);
          }, 1000);
        }),
      BANNER_ID
    );
    expect(insertions).toBe(0);
    await expect(banner).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/with-plugin-contact-points.png`, fullPage: true });

    await page.getByRole('tab', { name: 'Notification policies' }).click();
    await expect(page).toHaveURL(/\/alerting\/routes/);
    await expect(banner).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/with-plugin-notification-policies.png`, fullPage: true });
  });

  test('hides the Templates and Time intervals tabs', async ({ page }) => {
    await expect(page.getByRole('tab', { name: 'Contact points' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Notification policies' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Templates' })).toBeHidden();
    await expect(page.getByRole('tab', { name: 'Time intervals' })).toBeHidden();
  });

  test('leaves other pages alone', async ({ page }) => {
    await page.goto('/alerting/list');
    await expect(page.locator(`#${STYLE_ID}`)).toHaveCount(0);
    await expect(page.getByTestId(testIds.banner.container)).toHaveCount(0);
  });
});

test('banner falls back to the datasource URL when no link is configured', async ({
  page,
  readProvisionedDataSource,
}) => {
  const ds = await readProvisionedDataSource({ fileName: 'alertmanager.yaml' });
  // Serve the app's settings without links, leaving the server's saved settings untouched.
  await page.route(`**/api/plugins/${pluginJson.id}/settings`, async (route) => {
    const response = await route.fetch();
    const settings = await response.json();
    await route.fulfill({ response, json: { ...settings, jsonData: {} } });
  });
  await clearAlertmanagerChoice(page);
  await page.goto('/alerting/notifications');

  await expect(page.getByTestId(testIds.banner.link)).toHaveAttribute('href', ds.url);
});

test('without the plugin, Grafana shows its own Alertmanager and every tab', async ({ page, selectors }) => {
  await blockPlugin(page);
  await clearAlertmanagerChoice(page);
  await page.goto('/alerting/notifications');

  await expect(page.getByRole('tab', { name: 'Templates' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Time intervals' })).toBeVisible();
  await expect(page).not.toHaveURL(/alertmanager=/);
  await expect(page.getByTestId(testIds.banner.container)).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/without-plugin-contact-points.png`, fullPage: true });

  const options = page.getByTestId(selectors.components.Select.option);
  await openPicker(page, options.filter({ hasText: /^Grafana$/ }));
  await page.screenshot({ path: `${SHOTS}/without-plugin-picker-open.png` });
});
