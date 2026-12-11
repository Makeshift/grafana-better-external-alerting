import { ALERTMANAGER_QUERY_KEY, GRAFANA_ALERTMANAGER_NAME, NOTIFICATION_CONFIG_PATHS } from './constants';
import type { AlertmanagerDatasource, AppSettings } from './types';

const collator = new Intl.Collator(undefined, { sensitivity: 'accent' });

/**
 * Returns the Alertmanager datasources in the order Grafana's picker lists them.
 * @param datasources Datasources as exposed by `config.datasources`.
 * @returns The `alertmanager`-type datasources, sorted by name.
 */
export function externalAlertmanagers<T extends AlertmanagerDatasource & { type: string }>(
  datasources: Record<string, T>
): T[] {
  return Object.values(datasources)
    .filter((ds) => ds.type === 'alertmanager')
    .sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * Tells whether a path is one of the Notification configuration pages or their sub-pages.
 * @param pathname Location pathname without Grafana's sub-path.
 * @returns True for the contact points, notification policies, templates and time intervals pages.
 */
export function isNotificationConfigPath(pathname: string): boolean {
  return NOTIFICATION_CONFIG_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Tells whether a path is a Notification configuration tab page, as opposed to a form under it.
 * @param pathname Location pathname without Grafana's sub-path.
 * @returns True where the read-only banner belongs.
 */
export function isBannerPath(pathname: string): boolean {
  return NOTIFICATION_CONFIG_PATHS.includes(pathname.replace(/\/+$/, ''));
}

/**
 * Picks the Alertmanager to switch to when Grafana would otherwise fall back to its built-in one.
 * @param externals Alertmanager datasources, in picker order.
 * @param fromQuery Value of the `alertmanager` query parameter, if any.
 * @param fromStorage Value of Grafana's per-org local storage key, if any.
 * @returns The datasource name to select, or undefined to leave Grafana's choice alone.
 */
export function chooseDefaultAlertmanager(
  externals: AlertmanagerDatasource[],
  fromQuery: string | null,
  fromStorage: string | null
): string | undefined {
  if (externals.length === 0) {
    return undefined;
  }
  const isKnown = (name: string | null) =>
    name === GRAFANA_ALERTMANAGER_NAME || externals.some((ds) => ds.name === name);
  if (fromQuery && isKnown(fromQuery)) {
    return undefined;
  }
  if (fromStorage && fromStorage !== GRAFANA_ALERTMANAGER_NAME && isKnown(fromStorage)) {
    return undefined;
  }
  return externals[0].name;
}

/**
 * Works out which Alertmanager the page is showing, using Grafana's own precedence.
 * @param externals Alertmanager datasources.
 * @param search Location search string.
 * @param fromStorage Value of Grafana's per-org local storage key, if any.
 * @returns The selected external Alertmanager, or undefined when the built-in one is shown.
 */
export function selectedExternalAlertmanager<T extends AlertmanagerDatasource>(
  externals: T[],
  search: string,
  fromStorage: string | null
): T | undefined {
  const name = new URLSearchParams(search).get(ALERTMANAGER_QUERY_KEY) ?? fromStorage;
  return externals.find((ds) => ds.name === name);
}

/**
 * Resolves the link to an Alertmanager's own UI.
 * @param settings App settings.
 * @param ds The Alertmanager datasource.
 * @param datasourceUrl The datasource's configured URL, when it could be read.
 * @returns The configured URL for the datasource's UID, then its name, then the datasource URL.
 */
export function alertmanagerUiUrl(
  settings: AppSettings,
  ds: AlertmanagerDatasource,
  datasourceUrl: string | undefined
): string | undefined {
  const urls = settings.alertmanagerUiUrls ?? {};
  return urls[ds.uid] || urls[ds.name] || datasourceUrl || undefined;
}
