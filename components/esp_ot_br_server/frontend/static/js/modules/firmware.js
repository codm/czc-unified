import { apiGet, apiRequest } from "../core/api.js";
import {
  ESP_RELEASES_URL,
  RCP_RELEASES_URL,
  ZB_MANIFEST_URL
} from "../core/config.js";
import { frontend_log_show } from "../ui/notifications.js";
import { hideFlashModal } from "../ui/status.js";
import { registerActions } from "../util/dom.js";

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

export function fetchNewestRcpRelease(mode) {
  switch (mode) {
    case 0: // Thread — GitHub RCP releases, newest first
      return apiGet(RCP_RELEASES_URL).then(newest_github_bin_url);

    case 1: // Coordinator USB
    case 2: // Coordinator Network
      return apiGet(ZB_MANIFEST_URL).then(function(data) { return newest_manifest_url(data.coordinator); });

    case 3: // Router
      return apiGet(ZB_MANIFEST_URL).then(function(data) { return newest_manifest_url(data.router); });

    default:
      return Promise.reject(new Error('Invalid mode'));
  }
}

function newest_github_bin_url(releases) {
  for (let i = 0; i < releases.length; i++) {
    if (releases[i].draft) continue;
    for (let j = 0; j < releases[i].assets.length; j++) {
      if (releases[i].assets[j].name.endsWith('.bin'))
        return releases[i].assets[j].browser_download_url;
    }
  }
  return null;
}

function newest_manifest_url(category) {
  let bestUrl = null;
  let bestVer = null;
  Object.keys(category || {}).forEach(function(device) {
    Object.keys(category[device] || {}).forEach(function(filename) {
      const entry = category[device][filename];
      const ver = entry.ver || '';
      const u = ver.indexOf('_');
      const comparableVer = (u > 0 && u <= 3) ? ver.slice(u + 1) : ver;
      if (!bestVer || comparableVer > bestVer) {
        bestVer = comparableVer;
        bestUrl = entry.link || null;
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
      '<p style="color:red">Failed to load firmware list.</p>';
}

function fetch_github_firmwares(url) {
  return apiGet(url).then(function(releases) {
    const result = [];
    releases.forEach(function(release) {
      if (release.draft) return;
      release.assets.forEach(function(asset) {
        if (!asset.name.endsWith('bin')) return;
        if (asset.name.endsWith('.full.bin')) return;
        result.push({
          version:    release.tag_name,
          link:       asset.browser_download_url,
          notes_link: release.html_url
        });
      });
    });
    return result;
  });
}

function fetch_manifest_firmwares(url, mode) {
  return apiGet(url).then(function(data) {
    const category = data[mode] || {};
    const result = [];
    Object.keys(category).forEach(function(device) {
      const entries = category[device];
      Object.keys(entries).forEach(function(filename) {
        const entry = entries[filename];
        result.push({
          version:    entry.ver  || '—',
          link:       entry.link || '',
          notes_link: manifest_extract_url(entry.notes || '')
        });
      });
    });
    return result;
  });
}

function manifest_extract_url(str) {
  const match = str.match(/\]\(([^)]+)\)/);
  if (match) return match[1];
  return /^https?:\/\//.test(str) ? str : '';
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

    if (fw.notes_link) {
      const a = document.createElement('a');
      a.href        = fw.notes_link;
      a.textContent = 'Firmware Info';
      a.target      = '_blank';
      a.rel         = 'noopener';
      row.querySelector('.fw-notes').appendChild(a);
    }

    if (device === 'esp')
    {
      row.querySelector('button').addEventListener('click', function() {
        do_esp_flash_with_url(fw.link);
      });
    }
    else
    {
      row.querySelector('button').addEventListener('click', function() {
        do_rcp_flash_with_url(fw.link, mode);
      });
    }

    tbody.appendChild(row);
  });

  container.appendChild(table);
}

function do_esp_flash_with_url(url)
{
  document.getElementById('flash_window').style.display = 'none';
  const log = {error: 0, content: ''};
  const title = "Flash ESP";

  apiRequest({
    url: '/flash/esp',
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url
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
    error: function(arg) {
      log.error = 1;
      log.content = 'Unknown error';
      console.log(arg);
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
    timeout: 2000
  })
    .done(function() {
      onReady();
    })
    .fail(function() {
      setTimeout(function() { pollUntilOnline(onReady); }, 2000);
    });
}

function do_rcp_flash_with_url(url, mode) {
  document.getElementById('flash_window').style.display = 'none';

  apiRequest({
    url: '/flash/rcp',
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url,
      type: mode
    })
  });
}

function frontend_cancel_flash() {
  document.getElementById('flash_window').dataset.failed = 'false';
  hideFlashModal();
}
