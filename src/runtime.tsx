import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { config, getBackendSrv, locationService } from '@grafana/runtime';

import {
  alertmanagerUiUrl,
  chooseDefaultAlertmanager,
  externalAlertmanagers,
  isBannerPath,
  isNotificationConfigPath,
  selectedExternalAlertmanager,
} from './alertmanagers';
import { ReadOnlyBanner } from './components/ReadOnlyBanner';
import { ALERTMANAGER_QUERY_KEY, alertmanagerStorageKey, BANNER_ID, STYLE_ID } from './constants';
import type { AppSettings } from './types';

/*
 * Selectors below depend on Grafana's markup; the README lists them for re-checking on upgrade.
 * - Picker: AlertManagerPicker's `data-testid="alertmanager-picker"`; options carry
 *   `data-testid="data-testid Select option"` and an `<img alt>` equal to the label, "Grafana" for the built-in one.
 * - Tabs: PageTabs renders each nav child as `<div><a role="tab" href="…">`.
 */
const HIDDEN_CSS = `
body:has([data-testid="alertmanager-picker"]) [data-testid="data-testid Select option"]:has(img[alt="Grafana"]) {
  display: none !important;
}
div:has(> a[role="tab"][href*="/alerting/notifications/templates"]),
div:has(> a[role="tab"][href*="/alerting/routes/mute-timing"]) {
  display: none !important;
}
`;
const TAB_SELECTOR = 'a[role="tab"][href*="/alerting/notifications"], a[role="tab"][href*="/alerting/routes"]';

type DatasourceRecord = (typeof config.datasources)[string];

let settings: AppSettings = {};
let started = false;
let scheduled = false;
let observer: MutationObserver | undefined;
let banner: { root: Root; host: HTMLElement; key: string } | undefined;
const datasourceUrls = new Map<string, Promise<string | undefined>>();
const resolvedUrls = new Map<string, string | undefined>();

/**
 * Starts watching navigation, or refreshes the settings if already started.
 * @param next App jsonData.
 */
export function startTweaks(next: AppSettings | undefined): void {
  settings = next ?? {};
  if (!started) {
    started = true;
    locationService.getHistory().listen(schedule);
  }
  schedule();
}

function schedule(): void {
  if (scheduled) {
    return;
  }
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    refresh();
  });
}

function refresh(): void {
  const externals = externalAlertmanagers<DatasourceRecord>(config.datasources);
  const { pathname, search } = locationService.getLocation();
  const active = externals.length > 0 && isNotificationConfigPath(pathname);

  toggleStyle(active);
  toggleObserver(active);
  if (!active) {
    removeBanner();
    return;
  }

  const storageKey = alertmanagerStorageKey(config.bootData.user.orgId);
  const fromQuery = new URLSearchParams(search).get(ALERTMANAGER_QUERY_KEY);
  const choice = chooseDefaultAlertmanager(externals, fromQuery, localStorage.getItem(storageKey));
  if (choice) {
    localStorage.setItem(storageKey, choice);
    locationService.partial({ [ALERTMANAGER_QUERY_KEY]: choice }, true);
    return;
  }

  const selected = selectedExternalAlertmanager(externals, search, localStorage.getItem(storageKey));
  if (!selected || !isBannerPath(pathname)) {
    removeBanner();
    return;
  }
  renderBanner(selected);
}

function toggleStyle(active: boolean): void {
  const existing = document.getElementById(STYLE_ID);
  if (active && !existing) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = HIDDEN_CSS;
    document.head.appendChild(style);
  } else if (!active && existing) {
    existing.remove();
  }
}

function toggleObserver(active: boolean): void {
  if (active && !observer) {
    observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
  } else if (!active && observer) {
    observer.disconnect();
    observer = undefined;
  }
}

/**
 * Finds the element the banner goes after: the wrapper around the Notification configuration tabs.
 * @returns The anchor element, or undefined while the page is still rendering.
 */
function findAnchor(): Element | undefined {
  return document.querySelector(TAB_SELECTOR)?.closest('[role="tablist"]')?.parentElement?.parentElement ?? undefined;
}

function renderBanner(ds: DatasourceRecord): void {
  const anchor = findAnchor();
  if (!anchor) {
    return;
  }
  const url = alertmanagerUiUrl(settings, ds, datasourceUrl(ds.uid));
  const key = `${ds.uid}|${url ?? ''}`;

  if (banner && (!banner.host.isConnected || banner.host.previousElementSibling !== anchor)) {
    removeBanner();
  }
  if (!banner) {
    const host = document.createElement('div');
    host.id = BANNER_ID;
    anchor.after(host);
    banner = { root: createRoot(host), host, key: '' };
  }
  if (banner.key !== key) {
    banner.key = key;
    banner.root.render(<ReadOnlyBanner name={ds.name} url={url} />);
  }
}

function removeBanner(): void {
  if (banner) {
    const { root, host } = banner;
    banner = undefined;
    // Unmounting synchronously while React is rendering logs a warning, so defer it.
    queueMicrotask(() => root.unmount());
    host.remove();
  }
}

/**
 * Reads a datasource's configured URL once, refreshing the page tweaks when it arrives.
 * @param uid Datasource UID.
 * @returns The URL if already fetched; undefined while pending or when the user may not read datasources.
 */
function datasourceUrl(uid: string): string | undefined {
  if (!datasourceUrls.has(uid)) {
    const request = getBackendSrv()
      .get<{ url?: string }>(`/api/datasources/uid/${encodeURIComponent(uid)}`, undefined, undefined, {
        showErrorAlert: false,
        showSuccessAlert: false,
      })
      .then((ds) => ds.url || undefined)
      .catch(() => undefined)
      .then((url) => {
        resolvedUrls.set(uid, url);
        schedule();
        return url;
      });
    datasourceUrls.set(uid, request);
  }
  return resolvedUrls.get(uid);
}
