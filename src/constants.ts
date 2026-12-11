import pluginJson from './plugin.json';

export const PLUGIN_ID = pluginJson.id;

/** Grafana's name for its built-in Alertmanager, as used in the `alertmanager` query parameter. */
export const GRAFANA_ALERTMANAGER_NAME = 'grafana';

/** Mirrors `ALERTMANAGER_NAME_QUERY_KEY` in Grafana's `alerting/unified/utils/constants.ts`. */
export const ALERTMANAGER_QUERY_KEY = 'alertmanager';

/** Mirrors `getOrgAlertmanagerLocalStorageKey` in Grafana's `alerting/unified/state/AlertmanagerContext.tsx`. */
export const alertmanagerStorageKey = (orgId: number) => `alerting-alertmanager-org-${orgId}`;

/** Path prefixes of the Notification configuration tabs (contact points, policies, templates, time intervals). */
export const NOTIFICATION_CONFIG_PATHS = ['/alerting/notifications', '/alerting/routes'];

export const BANNER_ID = 'makeshift-betterexternalalerting-banner';
export const STYLE_ID = 'makeshift-betterexternalalerting-style';
