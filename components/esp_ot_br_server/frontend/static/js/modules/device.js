import { apiGet, apiRequest } from '../core/api.js';
import { MODES, numberOfModeBoxes } from '../core/config.js';
import {
  getDeviceMode,
  setDeviceMode,
  setFlashFirstBoot,
} from '../core/state.js';
import { applySectionVisibility, buildSidebar } from '../ui/navigation.js';
import { frontend_log_show } from '../ui/notifications.js';
import { registerActions } from '../util/dom.js';
import { waitForEspRestart } from '../util/connectivity.js';
import { fetchNewestRcpRelease } from './fw-source.js';
import { startRcpFlash } from './flash.js';

/*
Alles, was mit dem Betriebsmodus des ESP32 zu tun hat.
Bisherige Funktion	Neue Datei
initFrontend()	device.js
applyDeviceMode()	device.js
setOverviewMode()	device.js
setHeaderModeBadge()	device.js
setProxyMode()	device.js
selectMode()	device.js
cancelModeSelection()	device.js
getSelectedMode()	device.js
confirmModeSelection()	device.js

Aufgabe: Betriebsmodus abrufen, anwenden, darstellen und ändern.
*/

// PUBLIC

export async function initDevice() {
  registerActions({
    selectMode: _onSelectMode,
    cancelModeSelection: _onCancelModeSelection,
    confirmModeSelection: _onConfirmModeSelection,
    esp_restart_device: _onEspRestartDevice,
    esp_erase_nvs: _onEspEraseNvs,
    rcp_restart_device: _onRcpRestartDevice,
    rcp_erase_nvram: _onRcpEraseNvram,
    esp_set_log_level: _onEspSetLogLevel,
    led_set_override: _onLedSetOverride,
    night_mode_save: _onSaveNightMode,
    night_mode_clear: _onClearNightMode,
  });

  try {
    const data = await apiGet('/device/mode');
    if (!_isValidDeviceModeResponse(data)) {
      console.warn('Invalid device mode payload from /device/mode:', data);
      setFlashFirstBoot(false);
      _applyDeviceMode(0);
      frontend_log_show('Device Status', {
        error: 1,
        content: 'Received invalid device status. Showing default mode (0).',
      });
      return;
    }
    setFlashFirstBoot(!data.device_setup);
    _applyDeviceMode(data.mode);
    _loadLedSettings();

    if (!data.device_setup)
      document.getElementById('mode-selection-modal').style.display = 'flex';
  } catch {
    setFlashFirstBoot(false);
    _applyDeviceMode(0);
    frontend_log_show('Device Status', {
      error: 1,
      content:
        'Could not load the device operating mode. Showing default mode (0).',
    });
  }
}

export function setHeaderModeBadge() {
  const mode = getDeviceMode();
  const badge = document.getElementById('hdr-mode');
  if (badge) {
    badge
      .querySelector('.badge-icon use')
      .setAttribute('href', '#' + (MODES[mode].icon || 'icon-thread'));
    badge.querySelector('.badge-label').innerText = MODES[mode].name || '—';
  }
}

// PRIVATE

function _isValidDeviceModeResponse(data) {
  return (
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Number.isInteger(data.mode) &&
    data.mode >= 0 &&
    data.mode < MODES.length &&
    typeof data.device_setup === 'boolean'
  );
}

function _applyDeviceMode(mode) {
  setDeviceMode(mode);
  const currentMode = MODES[getDeviceMode()];

  _setOverviewMode();
  setHeaderModeBadge();

  if (currentMode.isCoordinator) {
    _setProxyMode();
  }

  applySectionVisibility(currentMode);
  buildSidebar(currentMode);
}

function _setOverviewMode() {
  const mode = getDeviceMode();
  const ovMode = document.getElementById('ov-mode');
  if (ovMode) ovMode.innerText = MODES[mode].name || '—';
}

function _setProxyMode() {
  const mode = getDeviceMode();
  const usbBtn = document.getElementById('zb-btn-usb');
  const netBtn = document.getElementById('zb-btn-net');
  if (usbBtn) usbBtn.classList.toggle('active', mode === 1);
  if (netBtn) netBtn.classList.toggle('active', mode === 2);
}

function _getSelectedMode() {
  for (let iii = 0; iii < numberOfModeBoxes; iii++) {
    const card = document.getElementById('mode-card-' + iii);
    if (card) {
      if (card.classList.contains('selection-card--active')) return iii;
    }
  }
  return -1;
}

function _renderLedOverride(led, mode) {
  document.querySelectorAll('#led-' + led + ' button').forEach(function (btn) {
    btn.classList.toggle('active', parseInt(btn.dataset.value, 10) === mode);
  });
}

function _loadLedSettings() {
  apiRequest({
    url: '/device/led',
    type: 'GET',
    dataType: 'json',
    success: function (data) {
      ['pwr', 'mode', 'rcp'].forEach(function (led) {
        if (data && typeof data[led] === 'number')
          _renderLedOverride(led, data[led]);
      });
    },
  });

  apiRequest({
    url: '/device/nightmode',
    type: 'GET',
    dataType: 'json',
    success: function (data) {
      if (!data) return;
      if (data.start)
        document.getElementById('night-mode-start').value = data.start;
      if (data.end) document.getElementById('night-mode-end').value = data.end;
    },
  });
}

// DOM ACTIONS

function _onSelectMode(mode) {
  for (let iii = 0; iii < numberOfModeBoxes; iii++) {
    const card = document.getElementById('mode-card-' + iii);
    if (card) card.classList.remove('selection-card--active');
  }

  document
    .getElementById('mode-card-' + mode)
    .classList.add('selection-card--active');
  document.getElementById('mode-confirm-name').innerText = MODES[mode].name;
  document.getElementById('mode-confirm-bar').style.display = 'flex';
}

function _onCancelModeSelection() {
  for (let iii = 0; iii < numberOfModeBoxes; iii++) {
    const card = document.getElementById('mode-card-' + iii);
    if (card) card.classList.remove('selection-card--active');
  }
  document.getElementById('mode-confirm-bar').style.display = 'none';
}

function _onConfirmModeSelection() {
  const selectedMode = _getSelectedMode();
  if (selectedMode < 0) return;

  const btn = document.getElementById('mode-confirm-btn');
  btn.disabled = true;
  btn.innerText = 'Flashing RCP...';

  fetchNewestRcpRelease(selectedMode)
    .then(function (rcpUrl) {
      const modal = document.getElementById('mode-selection-modal');
      modal.style.display = 'none';

      startRcpFlash({
        url: rcpUrl,
        mode: selectedMode,
        firstBoot: true,
      }).fail(function () {
        modal.style.display = 'flex';
        btn.disabled = false;
        btn.innerText = 'Confirm & Flash RCP';
      });
    })
    .catch(function (error) {
      btn.disabled = false;
      btn.innerText = 'Confirm & Flash RCP';
      console.error('Could not load a trusted RCP firmware URL:', error);
      frontend_log_show('Firmware unavailable', {
        error: 1,
        content:
          'Could not load a trusted firmware download. Check the connection and firmware URL configuration.',
      });
    });
}

function _onEspRestartDevice() {
  waitForEspRestart().then(function () {
    location.reload();
  });

  apiRequest({
    url: '/device/esp/reboot',
    type: 'POST',
    global: false,
    logFailure: false,
  });
}

function _onEspEraseNvs() {
  apiRequest({
    url: '/device/esp/erasenvs',
    type: 'POST',
    dataType: 'json',
    global: false,
    logFailure: false,
    success: function (data) {
      if (!data || data.error !== 0 || data.result !== 'successful') {
        frontend_log_show('Factory reset', {
          error: 1,
          content: data?.message || 'Could not erase the ESP NVS.',
        });
        return;
      }

      frontend_log_show('Factory reset', {
        error: 0,
        content:
          'NVS erased successfully. The ESP is restarting; this page will reload when it is back online.',
      });

      waitForEspRestart().then(function () {
        location.reload();
      });
      apiRequest({
        url: '/device/esp/reboot',
        type: 'POST',
        global: false,
        logFailure: false,
      });
    },
    error: function () {
      frontend_log_show('Factory reset', {
        error: 1,
        content: 'Could not reach the ESP to erase its NVS.',
      });
    },
  });
}

function _onRcpRestartDevice() {
  apiRequest({
    url: '/device/rcp/reboot',
    type: 'POST',
  });
}

function _onRcpEraseNvram() {
  apiRequest({
    url: '/device/rcp/erasenvram',
    type: 'POST',
  });
}

function _onEspSetLogLevel(mode) {
  apiRequest({
    url: '/device/loglevel',
    type: 'POST',
    contentType: 'application/json',
    data: JSON.stringify({ mode: parseInt(mode, 10) }),
  });
}

function _onLedSetOverride(led, mode) {
  apiRequest({
    url: '/device/led',
    type: 'POST',
    contentType: 'application/json',
    dataType: 'json',
    data: JSON.stringify({ led: led, mode: mode }),
    success: function (data) {
      if (data && data.error === 0) _renderLedOverride(led, mode);
    },
  });
}

function _onSaveNightMode() {
  const start = document.getElementById('night-mode-start').value;
  const end = document.getElementById('night-mode-end').value;

  if (!start || !end) {
    frontend_log_show('Night Mode', {
      error: 1,
      content: 'Please set both times.',
    });
    return;
  }

  apiRequest({
    url: '/device/nightmode',
    type: 'POST',
    contentType: 'application/json',
    data: JSON.stringify({ start: start, end: end }),
  });
}

function _onClearNightMode() {
  apiRequest({
    url: '/device/nightmode/clear',
    type: 'POST',
  });
}
