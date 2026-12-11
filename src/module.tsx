import React, { Suspense, lazy } from 'react';
import { AppPlugin, type AppPluginMeta } from '@grafana/data';
import { LoadingPlaceholder } from '@grafana/ui';

import type { AppConfigProps } from './components/AppConfig/AppConfig';
import { startTweaks } from './runtime';
import type { AppSettings } from './types';

const LazyAppConfig = lazy(() => import('./components/AppConfig/AppConfig'));

const AppConfig = (props: AppConfigProps) => (
  <Suspense fallback={<LoadingPlaceholder text="" />}>
    <LazyAppConfig {...props} />
  </Suspense>
);

/** Grafana calls `init` with the app's settings once the preloader imports the module, on every page load. */
class BetterExternalAlertingApp extends AppPlugin<AppSettings> {
  init(meta: AppPluginMeta<AppSettings>) {
    super.init(meta);
    // The config page also imports the module, so a disabled app must not start.
    if (meta.enabled) {
      startTweaks(meta.jsonData);
    }
  }
}

export const plugin = new BetterExternalAlertingApp().addConfigPage({
  title: 'Configuration',
  icon: 'cog',
  body: AppConfig,
  id: 'configuration',
});
