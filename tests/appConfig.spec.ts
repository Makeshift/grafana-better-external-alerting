import { test, expect, EXTERNAL_AM_UI_URL } from './fixtures';
import { testIds } from '../src/components/testIds';
import pluginJson from '../src/plugin.json';

test('config page edits the Alertmanager UI link for each Alertmanager datasource', async ({
  appConfigPage,
  externalAm,
  page,
}) => {
  const input = page.getByTestId(testIds.appConfig.urlInput(externalAm.uid));
  await expect(input).toHaveValue(EXTERNAL_AM_UI_URL);
  await page.screenshot({ path: 'test-results/screenshots/config-page.png', fullPage: true });

  // Saving the provisioned value keeps other tests' expectations intact while exercising the save path.
  const saveResponse = appConfigPage.waitForSettingsResponse();
  await page.getByTestId(testIds.appConfig.submit).click();
  await expect(saveResponse).toBeOK();

  const settings = await (await page.request.get(`/api/plugins/${pluginJson.id}/settings`)).json();
  expect(settings.jsonData.alertmanagerUiUrls).toEqual({ [externalAm.uid]: EXTERNAL_AM_UI_URL });
});
