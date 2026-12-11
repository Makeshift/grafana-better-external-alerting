/** App `jsonData`, saved by the config page or provisioned through `apps.yaml`. */
export interface AppSettings {
  /** Alertmanager UI link for each Alertmanager datasource, keyed by datasource UID or name. */
  alertmanagerUiUrls?: Record<string, string>;
}

/** The parts of an Alertmanager datasource the plugin needs to pick a default and build a link. */
export interface AlertmanagerDatasource {
  uid: string;
  name: string;
}
