import {
  alertmanagerUiUrl,
  chooseDefaultAlertmanager,
  externalAlertmanagers,
  isBannerPath,
  isNotificationConfigPath,
  selectedExternalAlertmanager,
} from './alertmanagers';

const prod = { uid: 'am-prod', name: 'Prod AM', type: 'alertmanager' };
const dev = { uid: 'am-dev', name: 'dev AM', type: 'alertmanager' };

describe('externalAlertmanagers', () => {
  it('keeps only alertmanager datasources, sorted by name', () => {
    const result = externalAlertmanagers({
      'Prod AM': prod,
      Prometheus: { uid: 'p', name: 'Prometheus', type: 'prometheus' },
      'dev AM': dev,
    });
    expect(result.map((ds) => ds.uid)).toEqual(['am-dev', 'am-prod']);
  });
});

describe('paths', () => {
  it.each([
    ['/alerting/notifications', true, true],
    ['/alerting/notifications/', true, true],
    ['/alerting/notifications/templates', true, false],
    ['/alerting/routes', true, true],
    ['/alerting/routes/mute-timing', true, false],
    ['/alerting/notificationsx', false, false],
    ['/alerting/list', false, false],
    ['/d/abc', false, false],
  ])('%s', (path, config, banner) => {
    expect(isNotificationConfigPath(path)).toBe(config);
    expect(isBannerPath(path)).toBe(banner);
  });
});

describe('chooseDefaultAlertmanager', () => {
  const externals = [dev, prod];

  it('changes nothing without external Alertmanagers', () => {
    expect(chooseDefaultAlertmanager([], null, null)).toBeUndefined();
  });

  it('picks the first external Alertmanager when nothing is selected', () => {
    expect(chooseDefaultAlertmanager(externals, null, null)).toBe('dev AM');
  });

  it('replaces a stored built-in or unknown selection', () => {
    expect(chooseDefaultAlertmanager(externals, null, 'grafana')).toBe('dev AM');
    expect(chooseDefaultAlertmanager(externals, null, 'gone')).toBe('dev AM');
  });

  it('keeps a stored external selection', () => {
    expect(chooseDefaultAlertmanager(externals, null, 'Prod AM')).toBeUndefined();
  });

  it('respects an explicit query parameter, including the built-in one', () => {
    expect(chooseDefaultAlertmanager(externals, 'Prod AM', null)).toBeUndefined();
    expect(chooseDefaultAlertmanager(externals, 'grafana', null)).toBeUndefined();
  });

  it('replaces an unknown query parameter', () => {
    expect(chooseDefaultAlertmanager(externals, 'gone', null)).toBe('dev AM');
  });
});

describe('selectedExternalAlertmanager', () => {
  it('prefers the query parameter over storage', () => {
    expect(selectedExternalAlertmanager([dev, prod], '?alertmanager=Prod+AM', 'dev AM')).toBe(prod);
  });

  it('falls back to storage', () => {
    expect(selectedExternalAlertmanager([dev, prod], '', 'dev AM')).toBe(dev);
  });

  it('returns nothing for the built-in Alertmanager', () => {
    expect(selectedExternalAlertmanager([dev, prod], '?alertmanager=grafana', null)).toBeUndefined();
  });
});

describe('alertmanagerUiUrl', () => {
  it('prefers UID, then name, then the datasource URL', () => {
    const byBoth = { alertmanagerUiUrls: { 'am-prod': 'https://uid', 'Prod AM': 'https://name' } };
    expect(alertmanagerUiUrl(byBoth, prod, 'http://ds')).toBe('https://uid');
    expect(alertmanagerUiUrl({ alertmanagerUiUrls: { 'Prod AM': 'https://name' } }, prod, 'http://ds')).toBe(
      'https://name'
    );
    expect(alertmanagerUiUrl({}, prod, 'http://ds')).toBe('http://ds');
    expect(alertmanagerUiUrl({}, prod, undefined)).toBeUndefined();
  });
});
