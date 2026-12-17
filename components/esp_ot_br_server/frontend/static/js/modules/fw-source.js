import { apiGet } from '../core/api.js';
import { parseTrustedHttpsUrl } from '../util/validation.js';
import {
  FIRMWARE_API_ALLOWED_HOSTS,
  FIRMWARE_API_ALLOWED_PATH_PREFIXES,
  FIRMWARE_DOWNLOAD_ALLOWED_HOSTS,
  FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES,
  FIRMWARE_INFO_ALLOWED_HOSTS,
  FIRMWARE_INFO_ALLOWED_PATH_PREFIXES,
  RCP_RELEASES_URL,
  ZB_MANIFEST_URL,
} from '../core/config.js';

// PUBLIC

export function fetchNewestRcpRelease(mode) {
  switch (mode) {
    case 0: // Thread — GitHub RCP releases, newest first
      return _getTrustedFirmwareMetadata(RCP_RELEASES_URL, 'RCP releases').then(
        function (releases) {
          const url = _newestGithubBinUrl(releases);
          if (!url)
            throw new Error('No trusted RCP firmware download URL found');
          return url;
        }
      );

    case 1: // Coordinator USB
    case 2: // Coordinator Network
      return _getTrustedFirmwareMetadata(
        ZB_MANIFEST_URL,
        'Zigbee manifest'
      ).then(function (data) {
        const url = _newestManifestUrl(data.coordinator);
        if (!url)
          throw new Error('No trusted coordinator firmware download URL found');
        return url;
      });

    case 3: // Router
      return _getTrustedFirmwareMetadata(
        ZB_MANIFEST_URL,
        'Zigbee manifest'
      ).then(function (data) {
        const url = _newestManifestUrl(data.router);
        if (!url)
          throw new Error('No trusted router firmware download URL found');
        return url;
      });

    default:
      return Promise.reject(new Error('Invalid mode'));
  }
}

export function getTrustedFirmwareUrl(url, type, label) {
  const isDownload = type === 'download';
  return parseTrustedHttpsUrl(
    url,
    isDownload ? FIRMWARE_DOWNLOAD_ALLOWED_HOSTS : FIRMWARE_INFO_ALLOWED_HOSTS,
    {
      label,
      allowedPathPrefixes: isDownload
        ? FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES
        : FIRMWARE_INFO_ALLOWED_PATH_PREFIXES,
    }
  );
}

export function fetchGithubFirmwares(url) {
  return _getTrustedFirmwareMetadata(url, 'Firmware releases').then(
    function (releases) {
      if (!Array.isArray(releases))
        throw new Error('Firmware releases response is not a list');

      const result = [];
      releases.forEach(function (release) {
        if (!release || typeof release !== 'object' || release.draft) return;
        const assets = Array.isArray(release.assets) ? release.assets : [];
        assets.forEach(function (asset) {
          if (!asset || typeof asset !== 'object') return;
          if (typeof asset.name !== 'string' || !asset.name.endsWith('.bin'))
            return;
          if (asset.name.endsWith('.full.bin')) return;
          const downloadUrl = getTrustedFirmwareUrl(
            asset.browser_download_url,
            'download',
            'Firmware download'
          );
          const infoUrl = getTrustedFirmwareUrl(
            release.html_url,
            'info',
            'Firmware information'
          );
          result.push({
            version: release.tag_name,
            link: downloadUrl,
            linkRejected: Boolean(asset.browser_download_url) && !downloadUrl,
            notes_link: infoUrl,
            notesLinkRejected: Boolean(release.html_url) && !infoUrl,
          });
        });
      });
      return result;
    }
  );
}

export function fetchManifestFirmwares(url, mode) {
  return _getTrustedFirmwareMetadata(url, 'Zigbee manifest').then(
    function (data) {
      if (!data || typeof data !== 'object' || Array.isArray(data))
        throw new Error('Zigbee manifest response is not an object');

      const category = data[mode] || {};
      if (typeof category !== 'object' || Array.isArray(category))
        throw new Error(`Zigbee manifest category "${mode}" is not an object`);

      const result = [];
      Object.keys(category).forEach(function (device) {
        const entries = category[device];
        if (!entries || typeof entries !== 'object' || Array.isArray(entries))
          return;

        Object.keys(entries).forEach(function (filename) {
          const entry = entries[filename];
          if (!entry || typeof entry !== 'object') return;

          const downloadUrl = getTrustedFirmwareUrl(
            entry.link,
            'download',
            'Zigbee firmware download'
          );
          const notesCandidate = _extractManifestUrl(entry.notes || '');
          const infoUrl = notesCandidate
            ? getTrustedFirmwareUrl(
                notesCandidate,
                'info',
                'Zigbee firmware information'
              )
            : null;

          result.push({
            version: entry.ver || '—',
            link: downloadUrl,
            linkRejected: Boolean(entry.link) && !downloadUrl,
            notes_link: infoUrl,
            notesLinkRejected: Boolean(notesCandidate) && !infoUrl,
          });
        });
      });
      return result;
    }
  );
}

// PRIVATE

function _newestGithubBinUrl(releases) {
  if (!Array.isArray(releases)) return null;

  for (let i = 0; i < releases.length; i++) {
    if (!releases[i] || typeof releases[i] !== 'object') continue;
    if (releases[i].draft) continue;
    const assets = Array.isArray(releases[i].assets) ? releases[i].assets : [];
    for (let j = 0; j < assets.length; j++) {
      const asset = assets[j];
      if (!asset || typeof asset.name !== 'string') continue;
      if (asset.name.endsWith('.bin')) {
        const url = getTrustedFirmwareUrl(
          asset.browser_download_url,
          'download',
          'RCP firmware download'
        );
        if (url) return url;
      }
    }
  }
  return null;
}

function _newestManifestUrl(category) {
  let bestUrl = null;
  let bestVer = null;
  Object.keys(category || {}).forEach(function (device) {
    const entries = category[device];
    if (!entries || typeof entries !== 'object' || Array.isArray(entries))
      return;

    Object.keys(entries).forEach(function (filename) {
      const entry = entries[filename];
      if (!entry || typeof entry !== 'object') return;

      const ver = typeof entry.ver === 'string' ? entry.ver : '';
      const u = ver.indexOf('_');
      const comparableVer = u > 0 && u <= 3 ? ver.slice(u + 1) : ver;
      const url = getTrustedFirmwareUrl(
        entry.link,
        'download',
        'Zigbee firmware download'
      );
      if (!url) return;

      if (!bestVer || comparableVer > bestVer) {
        bestVer = comparableVer;
        bestUrl = url;
      }
    });
  });
  return bestUrl;
}

function _getTrustedFirmwareMetadata(url, label) {
  const trustedUrl = parseTrustedHttpsUrl(url, FIRMWARE_API_ALLOWED_HOSTS, {
    label,
    allowedPathPrefixes: FIRMWARE_API_ALLOWED_PATH_PREFIXES,
  });

  if (!trustedUrl)
    return $.Deferred()
      .reject(new Error(`${label} URL is not allowed`))
      .promise();

  return apiGet(trustedUrl, { logFailure: false });
}

function _extractManifestUrl(str) {
  if (typeof str !== 'string') return '';

  const match = str.match(/\]\(([^)]+)\)/);
  return match ? match[1].trim() : str.trim();
}
