import React from 'react';
import { render, screen } from '@testing-library/react';
import { PluginType } from '@grafana/data';

import AppConfig, { type AppConfigProps } from './AppConfig';
import { testIds } from 'components/testIds';

jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  config: {
    datasources: {
      'Prod AM': { uid: 'am-prod', name: 'Prod AM', type: 'alertmanager' },
      Prometheus: { uid: 'prom', name: 'Prometheus', type: 'prometheus' },
    },
  },
}));

describe('Components/AppConfig', () => {
  it('shows one URL field per Alertmanager datasource, filled from jsonData by name or UID', () => {
    const props = {
      plugin: {
        meta: {
          id: 'makeshift-betterexternalalerting-app',
          name: 'Better External Alerting',
          type: PluginType.app,
          enabled: true,
          jsonData: { alertmanagerUiUrls: { 'Prod AM': 'https://am.example.com' } },
        },
      },
      query: {},
    } as unknown as AppConfigProps;

    render(<AppConfig {...props} />);

    expect(screen.getByTestId(testIds.appConfig.urlInput('am-prod'))).toHaveValue('https://am.example.com');
    expect(screen.queryByTestId(testIds.appConfig.urlInput('prom'))).not.toBeInTheDocument();
    expect(screen.getByTestId(testIds.appConfig.submit)).toBeInTheDocument();
  });
});
