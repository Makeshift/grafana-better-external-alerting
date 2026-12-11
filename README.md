# Better External Alerting

> [!WARNING]
> This project is entirely vibe coded: an AI agent wrote all of it, and no human has reviewed the code line by line.
> Read it before you trust it with your Grafana.

A Grafana app plugin for orgs that send every alert to an external (Prometheus) Alertmanager. It tidies
**Alerting → Notification configuration** (`/alerting/notifications` and `/alerting/routes`) so users stop editing
Grafana's built-in Alertmanager by mistake:

1. Hides the built-in **Grafana** Alertmanager from the page's Alertmanager picker, and selects the first Alertmanager
   datasource (by name, as Grafana sorts them) when nothing else is chosen.
2. Shows a banner saying the configuration is read-only and managed outside Grafana, linking to the Alertmanager's UI.
3. Hides the **Templates** tab.
4. Hides the **Time intervals** tab.

With no Alertmanager datasource the plugin changes nothing. It is a prototype to reduce confusion, not access control:
hidden pages and the built-in Alertmanager stay reachable by URL (for example `?alertmanager=grafana`).

Built from [`@grafana/create-plugin`](https://grafana.com/developers/plugin-tools/)'s app template; targets Grafana
13.2.1. The plugin is unsigned.

## How it works

`plugin.json` sets `"preload": true`, so Grafana imports the plugin on every page load and calls the app's `init` with
its settings. The plugin then listens to `locationService` history and, on the Notification configuration pages only:

- reads Alertmanager datasources from `config.datasources` (the same list Grafana's picker uses, visible to every
  role, unlike `/api/datasources`);
- when there is no `alertmanager` query parameter naming a known Alertmanager and Grafana's per-org local storage key
  (`alerting-alertmanager-org-<orgId>`) is empty, `grafana` or stale, writes the first Alertmanager's name to that key
  and to the `alertmanager` query parameter, Grafana's own selection inputs;
- injects a small stylesheet that hides the Grafana picker option and the two tabs, removed again on other pages;
- renders the banner with `@grafana/ui`'s `Alert` in a React root placed after the page's tab bar.

## Configuration

App `jsonData` schema:

```jsonc
{
  // Link for the banner, per Alertmanager datasource. Key by datasource UID or name; UID wins if both match.
  // Without an entry the banner links to the datasource's own URL, read from /api/datasources/uid/<uid>
  // (only users allowed to read datasources get that fallback; others see the banner without a link).
  "alertmanagerUiUrls": {
    "<datasource uid or name>": "https://alertmanager.example.com",
  },
}
```

Set it on the plugin's config page (**Administration → Plugins and data → Plugins → Better External Alerting →
Configuration**), which lists every Alertmanager datasource, or provision it:

```yaml
# /etc/grafana/provisioning/plugins/better-external-alerting.yaml
apiVersion: 1

apps:
  - type: makeshift-betterexternalalerting-app
    org_id: 1
    disabled: false
    jsonData:
      alertmanagerUiUrls:
        external-am: https://alertmanager.example.com # by datasource UID
        Other Alertmanager: https://other-am.example.com # or by datasource name
```

The app must be enabled (provisioning with `disabled: false` does this) for the preload to run. Provisioning rewrites
the settings on every Grafana start, so edits made on the config page last only until the next restart.

The org should also send alerts to external Alertmanagers only (**Alerting → Settings**, or
`POST /api/v1/ngalert/admin_config {"alertmanagersChoice":"external"}`), and the Alertmanager datasource should set
`jsonData.handleGrafanaManagedAlerts: true`. The plugin doesn't check either.

## Installing

Releases attach `makeshift-betterexternalalerting-app-<version>.zip`, holding a top-level
`makeshift-betterexternalalerting-app/` directory. Unzip it into Grafana's plugins directory and allow the unsigned
plugin:

```ini
[plugins]
allow_loading_unsigned_plugins = makeshift-betterexternalalerting-app
```

or `GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS=makeshift-betterexternalalerting-app`.

Grafana can also download it at start-up with `[plugins] preinstall_sync` (or `preinstall` for a background install),
whose entries are `<plugin id>@<version>@<url>`:

```ini
[plugins]
preinstall_sync = makeshift-betterexternalalerting-app@0.1.0@https://github.com/Makeshift/grafana-better-external-alerting/releases/download/0.1.0/makeshift-betterexternalalerting-app-0.1.0.zip
allow_loading_unsigned_plugins = makeshift-betterexternalalerting-app
```

(`GF_PLUGINS_PREINSTALL_SYNC` as an environment variable. The older `GF_INSTALL_PLUGINS=<url>;<plugin id>` is migrated
into `preinstall_sync`.) Grafana sends no custom headers when downloading from a URL, so the URL must be reachable
without an auth header.

## Grafana markup this depends on

Recheck these on every Grafana upgrade; everything else uses Grafana's public runtime APIs.

| What                      | Depends on                                                                                                                                                                                                                              | Source in Grafana                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Default Alertmanager      | Query key `alertmanager`, local storage key `alerting-alertmanager-org-<orgId>`, built-in name `grafana`, selection order query → storage → `grafana`                                                                                   | `public/app/features/alerting/unified/state/AlertmanagerContext.tsx`, `utils/constants.ts`                        |
| Hiding the Grafana option | Picker wrapper `data-testid="alertmanager-picker"`; menu options `data-testid="data-testid Select option"` containing `<img alt="Grafana">` (the option label). An Alertmanager datasource named exactly "Grafana" would also be hidden | `components/AlertManagerPicker.tsx`; `packages/grafana-ui/src/components/Select/SelectMenu.tsx`                   |
| Hiding the tabs           | Page tabs render as `<div><a role="tab" href="…/alerting/notifications/templates">` and `…/alerting/routes/mute-timing`; needs the `alertingNavigationV2` layout (on by default in 13.x)                                                | `navigation/useNotificationConfigNav.ts`, `utils/navigation.ts`, `public/app/core/components/Page/PageTabs.tsx`   |
| Banner placement          | The banner goes after the tab bar's wrapper: `[role="tablist"]` → parent (`TabsBar`) → parent (`PageTabs`). Grafana omits the tab bar when a user can see only one tab; the banner then doesn't show                                    | `public/app/core/components/Page/Page.tsx`, `PageTabs.tsx`, `packages/grafana-ui/src/components/Tabs/TabsBar.tsx` |

The legacy navigation (`alertingNavigationV2` off), where Templates and Time intervals are in-page tabs selected by a
`tab` query parameter, isn't handled.

## Development

The repo follows the create-plugin template: don't edit `.config/`; extend it from the root files
([docs](https://grafana.com/developers/plugin-tools/how-to-guides/extend-configurations)). `webpack.config.ts` adds
`react-dom/client` to the externals so the banner's React root uses Grafana's shared copy.

```bash
npm install
npm run dev        # build in watch mode
npm run build      # production build into dist/
npm run typecheck
npm run lint
npm run test:ci    # Jest unit tests
```

### End-to-end tests

`docker-compose.yaml` extends the template's Grafana service with an Alertmanager, a provisioned Alertmanager
datasource and the plugin's app settings (`provisioning/`), and runs Grafana in production mode so the unsigned plugin
loads only through `allow_loading_unsigned_plugins`. The Playwright tests in `tests/` (using `@grafana/plugin-e2e`)
switch the org to external Alertmanagers, check each feature with and without the plugin, and save screenshots to
`test-results/screenshots/`.

```bash
npm run build
GRAFANA_VERSION=13.2.1 GRAFANA_PORT=33000 ANONYMOUS_AUTH_ENABLED=false docker compose up -d --build

# Run Playwright from its official image rather than installing browsers locally.
# Keep the image tag in step with @playwright/test in package-lock.json.
docker run --rm --network grafana-better-external-alerting_default --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e GRAFANA_URL=http://grafana:3000 -v "$PWD:/work" -w /work --ipc=host \
  mcr.microsoft.com/playwright:v1.66.0-noble npx playwright test --reporter=list

docker compose down
```

CI (`.github/workflows/ci.yml`) runs the same tests against the Grafana versions matching `grafanaDependency`.

### Releasing

Versions are managed with [bump-my-version](https://callowayproject.github.io/bump-my-version/) (`.bumpversion.toml`):
it updates `package.json`, which the build copies into `plugin.json`, commits, and tags `<version>`.

Run the **Version Bump** workflow from `main` with the bump type. It pushes the commit and tag and then calls the
**Release** workflow, which builds, packages `makeshift-betterexternalalerting-app-<version>.zip` and publishes a GitHub
release. Pushing a `<major>.<minor>.<patch>` tag by hand also runs **Release**.
