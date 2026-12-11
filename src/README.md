# Better External Alerting

For orgs that send every alert to an external Alertmanager, this plugin tidies **Alerting → Notification
configuration**: it hides the built-in Grafana Alertmanager from the picker and selects the first external one, shows
a banner saying the configuration is read-only and managed outside Grafana with a link to the Alertmanager's UI, and
hides the Templates and Time intervals tabs.

Set the banner links on the **Configuration** tab, keyed by Alertmanager datasource, or provision them. See the
[README](https://github.com/Makeshift/grafana-better-external-alerting#readme) for the settings and provisioning YAML.
