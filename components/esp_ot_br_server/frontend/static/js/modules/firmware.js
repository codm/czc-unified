import { apiGet, apiRequest } from "../core/api.js";
import {
  ESP_RELEASES_URL,
  FIRMWARE_API_ALLOWED_HOSTS,
  FIRMWARE_API_ALLOWED_PATH_PREFIXES,
  FIRMWARE_DOWNLOAD_ALLOWED_HOSTS,
  FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES,
  FIRMWARE_FLASH_ESP_ENDPOINT,
  FIRMWARE_FLASH_RCP_ENDPOINT,
  FIRMWARE_INFO_ALLOWED_HOSTS,
  FIRMWARE_INFO_ALLOWED_PATH_PREFIXES,
  RCP_RELEASES_URL,
  ZB_MANIFEST_URL
} from "../core/config.js";
import { frontend_log_show } from "../ui/notifications.js";
import { hideFlashModal } from "../ui/status.js";
import { registerActions } from "../util/dom.js";
import { parseTrustedHttpsUrl } from "../util/validation.js";

/*
Das ist ein besonders wichtiger Bereich, weil du hier mehrere unterschiedliche Update-Prozesse hast.

Ich würde folgende Funktionen zusammenfassen:
Bisherige Funktion	Neue Datei
fetchNewestRcpRelease()	firmware.js
newest_github_bin_url()	firmware.js
newest_manifest_url()	firmware.js
fetch_github_firmwares()	firmware.js
fetch_manifest_firmwares()	firmware.js
manifest_extract_url()	firmware.js
render_firmware_list()	firmware.js
frontend_flash_esp_button()	firmware.js
frontend_flash_rcp_button()	firmware.js
buildThreadFirmwareList()	firmware.js
buildCoordinatorFirmwareList()	firmware.js
buildRouterFirmwareList()	firmware.js
do_esp_flash_with_url()	firmware.js
do_rcp_flash_with_url()	firmware.js
pollUntilOnline()	firmware.js

Ich würde innerhalb der Datei logisch zwischen Firmware-Datenbeschaffung, Flash-Ansteuerung und Firmware-Listen unterscheiden. Bei weiterem Wachstum könnte man diese Bereiche später in eigene Unterdateien aufteilen.
*/

export function initFirmware() {
  registerActions({
    frontend_flash_esp_button,
    frontend_flash_rcp_button,
    buildThreadFirmwareList,
    buildCoordinatorFirmwareList,
    buildRouterFirmwareList,
    frontend_cancel_flash
  });
}

function getTrustedFirmwareMetadata(url, label) {
  const trustedUrl = parseTrustedHttpsUrl(url, FIRMWARE_API_ALLOWED_HOSTS, {
    label,
    allowedPathPrefixes: FIRMWARE_API_ALLOWED_PATH_PREFIXES
  });

  if (!trustedUrl)
    return $.Deferred().reject(new Error(`${label} URL is not allowed`)).promise();

  return apiGet(trustedUrl, { logFailure: false });
}

function getTrustedFirmwareUrl(url, type, label) {
  const isDownload = type === "download";
  return parseTrustedHttpsUrl(
    url,
    isDownload ? FIRMWARE_DOWNLOAD_ALLOWED_HOSTS : FIRMWARE_INFO_ALLOWED_HOSTS,
    {
      label,
      allowedPathPrefixes: isDownload
        ? FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES
        : FIRMWARE_INFO_ALLOWED_PATH_PREFIXES
    }
  );
}

export function fetchNewestRcpRelease(mode) {
  switch (mode) {
    case 0: // Thread — GitHub RCP releases, newest first
      return getTrustedFirmwareMetadata(RCP_RELEASES_URL, "RCP releases").then(function(releases) {
        const url = newest_github_bin_url(releases);
        if (!url)
          throw new Error("No trusted RCP firmware download URL found");
        return url;
      });

    case 1: // Coordinator USB
    case 2: // Coordinator Network
      return getTrustedFirmwareMetadata(ZB_MANIFEST_URL, "Zigbee manifest").then(function(data) {
        const url = newest_manifest_url(data.coordinator);
        if (!url)
          throw new Error("No trusted coordinator firmware download URL found");
        return url;
      });

    case 3: // Router
      return getTrustedFirmwareMetadata(ZB_MANIFEST_URL, "Zigbee manifest").then(function(data) {
        const url = newest_manifest_url(data.router);
        if (!url)
          throw new Error("No trusted router firmware download URL found");
        return url;
      });

    default:
      return Promise.reject(new Error('Invalid mode'));
  }
}

function newest_github_bin_url(releases) {
  if (!Array.isArray(releases))
    return null;

  for (let i = 0; i < releases.length; i++) {
    if (!releases[i] || typeof releases[i] !== "object")
      continue;
    if (releases[i].draft) continue;
    const assets = Array.isArray(releases[i].assets) ? releases[i].assets : [];
    for (let j = 0; j < assets.length; j++) {
      const asset = assets[j];
      if (!asset || typeof asset.name !== "string")
        continue;
      if (asset.name.endsWith('.bin')) {
        const url = getTrustedFirmwareUrl(
          asset.browser_download_url,
          "download",
          "RCP firmware download"
        );
        if (url)
          return url;
      }
    }
  }
  return null;
}

function newest_manifest_url(category) {
  let bestUrl = null;
  let bestVer = null;
  Object.keys(category || {}).forEach(function(device) {
    const entries = category[device];
    if (!entries || typeof entries !== "object" || Array.isArray(entries))
      return;

    Object.keys(entries).forEach(function(filename) {
      const entry = entries[filename];
      if (!entry || typeof entry !== "object")
        return;

      const ver = typeof entry.ver === "string" ? entry.ver : '';
      const u = ver.indexOf('_');
      const comparableVer = (u > 0 && u <= 3) ? ver.slice(u + 1) : ver;
      const url = getTrustedFirmwareUrl(entry.link, "download", "Zigbee firmware download");
      if (!url)
        return;

      if (!bestVer || comparableVer > bestVer) {
        bestVer = comparableVer;
        bestUrl = url;
      }
    });
  });
  return bestUrl;
}

function frontend_flash_esp_button() {
  // build dialog window
  document.getElementById('flash_window_title').innerText = 'Select ESP Firmware';
  document.getElementById('flash_firmware_list').innerHTML = '<p>Loading...</p>';
  document.getElementById('flash_status').innerText = '';
  document.getElementById('flash_rcp_tabs').style.display = 'none';
  document.getElementById('flash_window').style.display = 'flex';

  fetch_github_firmwares(ESP_RELEASES_URL)
    .done(function(list) { render_firmware_list(list, "esp"); })
    .fail(flash_list_error);
}

function frontend_flash_rcp_button() {
  document.getElementById('flash_window_title').innerText = 'Select RCP Firmware';
  document.getElementById('flash_firmware_list').innerHTML = '<p>Loading...</p>';
  document.getElementById('flash_status').innerText = '';
  document.getElementById('flash_rcp_tabs').style.display = 'block';
  document.getElementById('flash_window').style.display = 'flex';

  buildThreadFirmwareList();
}

function setRcpTabActive(btn) {
  document.querySelectorAll('#flash_rcp_tabs .tab-btn').forEach(function(b) {
    b.classList.remove('active');
  });
  btn.classList.add('active');
}

function buildThreadFirmwareList(btn)
{
  if (btn) setRcpTabActive(btn);
  document.getElementById('flash_firmware_list').innerHTML = '<p>Loading...</p>';
  fetch_github_firmwares(RCP_RELEASES_URL)
    .done(function(list) { render_firmware_list(list, "rcp", 0); })
    .fail(flash_list_error);
}

function buildCoordinatorFirmwareList(btn)
{
  if (btn) setRcpTabActive(btn);
  document.getElementById('flash_firmware_list').innerHTML = '<p>Loading...</p>';
  fetch_manifest_firmwares(ZB_MANIFEST_URL, "coordinator")
    .done(function(list) { render_firmware_list(list, "rcp", 1); })
    .fail(flash_list_error);
}

function buildRouterFirmwareList(btn)
{
  if (btn) setRcpTabActive(btn);
  document.getElementById('flash_firmware_list').innerHTML = '<p>Loading...</p>';
  fetch_manifest_firmwares(ZB_MANIFEST_URL, "router")
    .done(function(list) { render_firmware_list(list, "rcp", 3); })
    .fail(flash_list_error);
}

function flash_list_error() {
  document.getElementById('flash_firmware_list').innerHTML =
      '<p style="color:red">Could not load trusted firmware entries. Check the connection and URL configuration.</p>';
}

function fetch_github_firmwares(url) {
  return getTrustedFirmwareMetadata(url, "Firmware releases").then(function(releases) {
    if (!Array.isArray(releases))
      throw new Error("Firmware releases response is not a list");

    const result = [];
    releases.forEach(function(release) {
      if (!release || typeof release !== "object" || release.draft) return;
      const assets = Array.isArray(release.assets) ? release.assets : [];
      assets.forEach(function(asset) {
        if (!asset || typeof asset !== "object") return;
        if (typeof asset.name !== "string" || !asset.name.endsWith('.bin')) return;
        if (asset.name.endsWith('.full.bin')) return;
        const downloadUrl = getTrustedFirmwareUrl(
          asset.browser_download_url,
          "download",
          "Firmware download"
        );
        const infoUrl = getTrustedFirmwareUrl(
          release.html_url,
          "info",
          "Firmware information"
        );
        result.push({
          version:    release.tag_name,
          link:       downloadUrl,
          linkRejected: Boolean(asset.browser_download_url) && !downloadUrl,
          notes_link: infoUrl,
          notesLinkRejected: Boolean(release.html_url) && !infoUrl
        });
      });
    });
    return result;
  });
}

function fetch_manifest_firmwares(url, mode) {
  return getTrustedFirmwareMetadata(url, "Zigbee manifest").then(function(data) {
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Error("Zigbee manifest response is not an object");

    const category = data[mode] || {};
    if (typeof category !== "object" || Array.isArray(category))
      throw new Error(`Zigbee manifest category "${mode}" is not an object`);

    const result = [];
    Object.keys(category).forEach(function(device) {
      const entries = category[device];
      if (!entries || typeof entries !== "object" || Array.isArray(entries))
        return;

      Object.keys(entries).forEach(function(filename) {
        const entry = entries[filename];
        if (!entry || typeof entry !== "object")
          return;

        const downloadUrl = getTrustedFirmwareUrl(
          entry.link,
          "download",
          "Zigbee firmware download"
        );
        const notesCandidate = manifest_extract_url(entry.notes || "");
        const infoUrl = notesCandidate
          ? getTrustedFirmwareUrl(notesCandidate, "info", "Zigbee firmware information")
          : null;

        result.push({
          version:    entry.ver  || '—',
          link:       downloadUrl,
          linkRejected: Boolean(entry.link) && !downloadUrl,
          notes_link: infoUrl,
          notesLinkRejected: Boolean(notesCandidate) && !infoUrl
        });
      });
    });
    return result;
  });
}

function manifest_extract_url(str) {
  if (typeof str !== "string")
    return "";

  const match = str.match(/\]\(([^)]+)\)/);
  return match ? match[1].trim() : str.trim();
}

function render_firmware_list(firmwares, device, mode) {
  const container = document.getElementById('flash_firmware_list');
  const template  = document.getElementById('fw-row-tpl');

  container.innerHTML = '';

  if (!firmwares.length) {
    const msg = document.createElement('p');
    msg.style.color = 'orange';
    msg.textContent = 'No firmware versions found.';
    container.appendChild(msg);
    return;
  }

  const table = document.createElement('table');
  table.className = 'pure-table pure-table-horizontal';
  table.style.width = '100%';

  const thead     = table.createTHead();
  const headerRow = thead.insertRow();
  ['Version', 'Info', ''].forEach(function(label) {
    const th = document.createElement('th');
    th.textContent = label;
    headerRow.appendChild(th);
  });

  const tbody = table.createTBody();
  firmwares.forEach(function(fw) {
    const row = template.content.cloneNode(true).querySelector('tr');

    row.querySelector('.fw-version').textContent = fw.version || '—';

    const notesCell = row.querySelector('.fw-notes');
    const notesUrl = fw.notes_link
      ? getTrustedFirmwareUrl(fw.notes_link, "info", "Firmware information")
      : null;
    if (notesUrl) {
      const a = document.createElement('a');
      a.href        = notesUrl;
      a.textContent = 'Firmware Info';
      a.target      = '_blank';
      a.rel         = 'noopener';
      notesCell.appendChild(a);
    }

    if (fw.notesLinkRejected) {
      const warning = document.createElement('span');
      warning.textContent = 'Info link blocked: untrusted URL.';
      notesCell.appendChild(warning);
    }

    const flashButton = row.querySelector('button');
    if (!fw.link) {
      flashButton.disabled = true;
      flashButton.textContent = 'Unavailable';
      flashButton.title = fw.linkRejected
        ? 'Firmware URL was rejected because its source is not trusted.'
        : 'No firmware download URL is available.';
      if (fw.linkRejected) {
        const warning = document.createElement('span');
        warning.textContent = 'Firmware download blocked: untrusted URL.';
        notesCell.appendChild(warning);
      }
    }

    if (device === 'esp')
    {
      flashButton.addEventListener('click', function() {
        do_esp_flash_with_url(fw.link);
      });
    }
    else
    {
      flashButton.addEventListener('click', function() {
        do_rcp_flash_with_url(fw.link, mode);
      });
    }

    tbody.appendChild(row);
  });

  container.appendChild(table);
}

function do_esp_flash_with_url(url)
{
  const log = {error: 0, content: ''};
  const title = "Flash ESP";
  const trustedUrl = getTrustedFirmwareUrl(url, "download", "ESP firmware download");
  if (!trustedUrl) {
    frontend_log_show(title, {
      error: 1,
      content: "Firmware download was blocked because its URL is not trusted."
    });
    return;
  }

  document.getElementById('flash_window').style.display = 'none';

  apiRequest({
    url: FIRMWARE_FLASH_ESP_ENDPOINT,
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url: trustedUrl
    }),

    success: function(arg) {
      if (arg.status === 'flashing' || arg.status === 'started') {
        // ESP OTA still reboots for real once the image is written — poll
        // until the device answers again, then reload to pick it back up.
        log.error = 0;
        log.content = (arg.message || 'Flashing firmware...') + ' Reloading once back online...';
        frontend_log_show(title, log);
        pollUntilOnline(function() { location.reload(); });
      } else {
        log.error = arg.error;
        log.content = arg.message || 'Unknown response';
        frontend_log_show(title, log);
      }
    },
    error: function() {
      log.error = 1;
      log.content = 'Unknown error';
      frontend_log_show(title, log);
    }
  });
}

function pollUntilOnline(onReady) {
  apiRequest({
    url: location.href,
    method: 'GET',
    dataType: 'html',
    cache: false,
    timeout: 2000,
    logFailure: false
  })
    .done(function() {
      onReady();
    })
    .fail(function() {
      setTimeout(function() { pollUntilOnline(onReady); }, 2000);
    });
}

function do_rcp_flash_with_url(url, mode) {
  const title = "Flash RCP";

  const trustedUrl = getTrustedFirmwareUrl(url, "download", "RCP firmware download");
  if (!trustedUrl) {
    frontend_log_show("Flash RCP", {
      error: 1,
      content: "Firmware download was blocked because its URL is not trusted."
    });
    return;
  }

  document.getElementById('flash_window').style.display = 'none';

  apiRequest({
    url: FIRMWARE_FLASH_RCP_ENDPOINT,
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url: trustedUrl,
      type: mode
    }),
    success: function(arg) { // Backend handshake needed -> Implement first then move watchdog timer here
      if (arg && arg.error) {
        frontend_log_show(title, {
          error: 1,
          content: arg.message || "RCP flash failed."
        });
        return;
      }

      frontend_log_show(title, {
        error: 0,
        content: (arg && arg.message) || "RCP firmware flash started."
      });
    },
    error: function(xhr, status, err) {
      console.warn("Failed to start RCP flash:", status || err);
      frontend_log_show(title, {
        error: 1,
        content: "Could not start RCP firmware flash. Check the connection and try again."
      });
    }
  });
}

function frontend_cancel_flash() {
  hideFlashModal();
}
