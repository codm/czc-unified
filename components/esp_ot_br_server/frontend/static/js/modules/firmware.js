import {
  ESP_RELEASES_URL,
  RCP_RELEASES_URL,
  ZB_MANIFEST_URL,
} from '../core/config.js';
import { registerActions } from '../util/dom.js';
import { startRcpFlash, startEspFlash } from './flash.js';
import {
  getTrustedFirmwareUrl,
  fetchGithubFirmwares,
  fetchManifestFirmwares,
} from './fw-source.js';

// PUBLIC

export function initFirmware() {
  registerActions({
    frontend_flash_esp_button: _onOpenEspFirmwarePicker,
    frontend_flash_rcp_button: _onOpenRcpFirmwarePicker,
    buildThreadFirmwareList: _onBuildThreadFirmwareList,
    buildCoordinatorFirmwareList: _onBuildCoordinatorFirmwareList,
    buildRouterFirmwareList: _onBuildRouterFirmwareList,
  });
}

// PRIVATE

function _setRcpTabActive(btn) {
  document.querySelectorAll('#flash_rcp_tabs .tab-btn').forEach(function (b) {
    b.classList.remove('active');
  });
  btn.classList.add('active');
}

function _handleFirmwareListError() {
  document.getElementById('flash_firmware_list').innerHTML =
    '<p style="color:red">Could not load trusted firmware entries. Check the connection and URL configuration.</p>';
}

function _renderFirmwareList(firmwares, device, mode) {
  const container = document.getElementById('flash_firmware_list');
  const template = document.getElementById('fw-row-tpl');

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

  const thead = table.createTHead();
  const headerRow = thead.insertRow();
  ['Version', 'Info', ''].forEach(function (label) {
    const th = document.createElement('th');
    th.textContent = label;
    headerRow.appendChild(th);
  });

  const tbody = table.createTBody();
  firmwares.forEach(function (fw) {
    const row = template.content.cloneNode(true).querySelector('tr');

    row.querySelector('.fw-version').textContent = fw.version || '—';

    const notesCell = row.querySelector('.fw-notes');
    const notesUrl = fw.notes_link
      ? getTrustedFirmwareUrl(fw.notes_link, 'info', 'Firmware information')
      : null;
    if (notesUrl) {
      const a = document.createElement('a');
      a.href = notesUrl;
      a.textContent = 'Firmware Info';
      a.target = '_blank';
      a.rel = 'noopener';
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

    if (device === 'esp') {
      flashButton.addEventListener('click', function () {
        _onFlashEspFirmware(fw.link);
      });
    } else {
      flashButton.addEventListener('click', function () {
        _onFlashRcpFirmware(fw.link, mode);
      });
    }

    tbody.appendChild(row);
  });

  container.appendChild(table);
}

// DOM ACTIONS

function _onOpenEspFirmwarePicker() {
  // build dialog window
  document.getElementById('flash_window_title').innerText =
    'Select ESP Firmware';
  document.getElementById('flash_firmware_list').innerHTML =
    '<p>Loading...</p>';
  document.getElementById('flash_status').innerText = '';
  document.getElementById('flash_rcp_tabs').style.display = 'none';
  document.getElementById('flash_window').style.display = 'flex';

  fetchGithubFirmwares(ESP_RELEASES_URL)
    .done(function (list) {
      _renderFirmwareList(list, 'esp');
    })
    .fail(_handleFirmwareListError);
}

function _onOpenRcpFirmwarePicker() {
  document.getElementById('flash_window_title').innerText =
    'Select RCP Firmware';
  document.getElementById('flash_firmware_list').innerHTML =
    '<p>Loading...</p>';
  document.getElementById('flash_status').innerText = '';
  document.getElementById('flash_rcp_tabs').style.display = 'block';
  document.getElementById('flash_window').style.display = 'flex';

  _onBuildThreadFirmwareList();
}

function _onBuildThreadFirmwareList(btn) {
  if (btn) _setRcpTabActive(btn);
  document.getElementById('flash_firmware_list').innerHTML =
    '<p>Loading...</p>';
  fetchGithubFirmwares(RCP_RELEASES_URL)
    .done(function (list) {
      _renderFirmwareList(list, 'rcp', 0);
    })
    .fail(_handleFirmwareListError);
}

function _onBuildCoordinatorFirmwareList(btn) {
  if (btn) _setRcpTabActive(btn);
  document.getElementById('flash_firmware_list').innerHTML =
    '<p>Loading...</p>';
  fetchManifestFirmwares(ZB_MANIFEST_URL, 'coordinator')
    .done(function (list) {
      _renderFirmwareList(list, 'rcp', 1);
    })
    .fail(_handleFirmwareListError);
}

function _onBuildRouterFirmwareList(btn) {
  if (btn) _setRcpTabActive(btn);
  document.getElementById('flash_firmware_list').innerHTML =
    '<p>Loading...</p>';
  fetchManifestFirmwares(ZB_MANIFEST_URL, 'router')
    .done(function (list) {
      _renderFirmwareList(list, 'rcp', 3);
    })
    .fail(_handleFirmwareListError);
}

function _onFlashEspFirmware(url) {
  startEspFlash({ url: url });
}

function _onFlashRcpFirmware(url, mode) {
  startRcpFlash({ url: url, mode });
}
