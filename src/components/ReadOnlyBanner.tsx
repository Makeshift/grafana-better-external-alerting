import React from 'react';
import { Alert, TextLink } from '@grafana/ui';

import { testIds } from './testIds';

interface Props {
  name: string;
  url?: string;
}

/**
 * Tells the user the Alertmanager configuration shown is read-only and where to change it.
 * @param props Alertmanager datasource name and the link to its UI.
 * @returns The banner.
 */
export function ReadOnlyBanner({ name, url }: Props) {
  return (
    <div data-testid={testIds.banner.container}>
      <Alert severity="info" title="This configuration is read-only">
        The notification configuration shown here belongs to the external Alertmanager <strong>{name}</strong> and is
        managed outside Grafana. Changes made here are not supported.{' '}
        {url && (
          <TextLink href={url} external data-testid={testIds.banner.link}>
            Open the Alertmanager UI
          </TextLink>
        )}
      </Alert>
    </div>
  );
}
