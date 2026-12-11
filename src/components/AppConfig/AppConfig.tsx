import React, { type SyntheticEvent, useMemo, useState } from 'react';
import { lastValueFrom } from 'rxjs';
import type { AppPluginMeta, PluginConfigPageProps, PluginMeta } from '@grafana/data';
import { config, getBackendSrv } from '@grafana/runtime';
import { Alert, Button, Field, FieldSet, Input, Stack, Text } from '@grafana/ui';

import { externalAlertmanagers } from '../../alertmanagers';
import type { AppSettings } from '../../types';
import { testIds } from '../testIds';

export interface AppConfigProps extends PluginConfigPageProps<AppPluginMeta<AppSettings>> {}

/**
 * Edits the Alertmanager UI link for each Alertmanager datasource.
 * @param props Plugin config page props.
 * @returns The config page.
 */
const AppConfig = ({ plugin }: AppConfigProps) => {
  const { enabled, pinned, jsonData } = plugin.meta;
  const alertmanagers = useMemo(() => externalAlertmanagers(config.datasources), []);
  const [urls, setUrls] = useState<Record<string, string>>(() => {
    const saved = jsonData?.alertmanagerUiUrls ?? {};
    return Object.fromEntries(alertmanagers.map((ds) => [ds.uid, saved[ds.uid] ?? saved[ds.name] ?? '']));
  });
  const [error, setError] = useState<string>();

  const onSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    // Keep entries for datasources this org can't see, or keyed by name, unless the same datasource was edited here.
    const kept = { ...(jsonData?.alertmanagerUiUrls ?? {}) };
    for (const ds of alertmanagers) {
      delete kept[ds.uid];
      delete kept[ds.name];
    }
    const edited = Object.fromEntries(
      Object.entries(urls)
        .map(([uid, url]) => [uid, url.trim()])
        .filter(([, url]) => url !== '')
    );
    try {
      await updatePlugin(plugin.meta.id, {
        enabled,
        pinned,
        jsonData: { ...jsonData, alertmanagerUiUrls: { ...kept, ...edited } },
      });
      // Preloaded plugin code only sees new settings after a reload.
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <FieldSet label="Alertmanager UI links">
        <Stack direction="column" gap={2}>
          <Text color="secondary">
            The read-only banner on Alerting → Notification configuration links to the Alertmanager&apos;s own UI. Leave
            a field empty to link to the datasource&apos;s URL instead. Settings can also be provisioned; see the plugin
            README.
          </Text>
          {alertmanagers.length === 0 && (
            <Alert severity="info" title="No Alertmanager datasources">
              Add an Alertmanager datasource for the plugin to have any effect.
            </Alert>
          )}
          {alertmanagers.map((ds) => (
            <Field key={ds.uid} label={ds.name} description={`Datasource UID ${ds.uid}`}>
              <Input
                width={60}
                id={`am-url-${ds.uid}`}
                data-testid={testIds.appConfig.urlInput(ds.uid)}
                value={urls[ds.uid] ?? ''}
                placeholder="https://alertmanager.example.com"
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setUrls((prev) => ({ ...prev, [ds.uid]: value }));
                }}
              />
            </Field>
          ))}
          {error && (
            <Alert severity="error" title="Saving failed">
              {error}
            </Alert>
          )}
          <div>
            <Button type="submit" data-testid={testIds.appConfig.submit}>
              Save
            </Button>
          </div>
        </Stack>
      </FieldSet>
    </form>
  );
};

export default AppConfig;

const updatePlugin = async (pluginId: string, data: Partial<PluginMeta<AppSettings>>) =>
  lastValueFrom(getBackendSrv().fetch({ url: `/api/plugins/${pluginId}/settings`, method: 'POST', data }));
