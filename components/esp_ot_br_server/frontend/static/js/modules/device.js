import { apiGet, apiRequest } from "../core/api.js";
import {
  FIRMWARE_FLASH_RCP_ENDPOINT,
  MODES,
  numberOfModeBoxes
} from "../core/config.js";
import {
  getDeviceMode,
  setDeviceMode,
  setFlashFirstBoot
} from "../core/state.js";
import { applySectionVisibility, buildSidebar } from "../ui/navigation.js";
import { frontend_log_show } from "../ui/notifications.js";
import { registerActions } from "../util/dom.js";
import { fetchNewestRcpRelease } from "./firmware.js";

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

export async function initDevice() {
  registerActions({
    selectMode,
    cancelModeSelection,
    confirmModeSelection,
    esp_restart_device,
    esp_erase_nvs,
    rcp_restart_device,
    rcp_erase_nvram,
    esp_set_log_level,
    led_set_override,
    night_mode_save,
    night_mode_clear
  });

  try {
    const data = await apiGet('/device/mode');
    if (!isValidDeviceModeResponse(data)) {
      console.warn('Invalid device mode payload from /device/mode:', data);
      setFlashFirstBoot(false);
      applyDeviceMode(0);
      frontend_log_show('Device Status', {
        error: 1,
        content: 'Received invalid device status. Showing default mode (0).'
      });
      return;
    }
    setFlashFirstBoot(!data.device_setup);
    applyDeviceMode(data.mode);
    led_load_settings();

    if (!data.device_setup)
      document.getElementById('mode-selection-modal').style.display = 'flex';
  } catch {
    setFlashFirstBoot(false);
    applyDeviceMode(0);
    frontend_log_show('Device Status', {
      error: 1,
      content: 'Could not load the device operating mode. Showing default mode (0).'
    });
  }
}

function isValidDeviceModeResponse(data)
{
  return data !== null
    && typeof data === 'object'
    && !Array.isArray(data)
    && Number.isInteger(data.mode)
    && data.mode >= 0
    && data.mode < MODES.length
    && typeof data.device_setup === 'boolean';
}

function applyDeviceMode(mode)
{
  setDeviceMode(mode);
  const currentMode = MODES[getDeviceMode()];

  setOverviewMode();
  setHeaderModeBadge();

  if (currentMode.isCoordinator)
  {
    setProxyMode();
  }

  applySectionVisibility(currentMode);
  buildSidebar(currentMode);
}

function setOverviewMode()
{
  const mode = getDeviceMode();
  const ovMode = document.getElementById('ov-mode');
  if (ovMode)
    ovMode.innerText = MODES[mode].name || '—';
}

export function setHeaderModeBadge()
{
  const mode = getDeviceMode();
  const badge = document.getElementById('hdr-mode');
  if (badge)
  {
    badge.querySelector('.badge-icon use').setAttribute('href', '#' + (MODES[mode].icon || 'icon-thread'));
    badge.querySelector('.badge-label').innerText = MODES[mode].name || '—';
  }
}

function setProxyMode()
{
  const mode = getDeviceMode();
  const usbBtn = document.getElementById('zb-btn-usb');
    const netBtn = document.getElementById('zb-btn-net');
    if (usbBtn)
      usbBtn.classList.toggle('active', mode === 1);
    if (netBtn)
      netBtn.classList.toggle('active', mode === 2);
}

function selectMode(mode)
{
  for (let iii = 0; iii < numberOfModeBoxes; iii++)
  {
    const card = document.getElementById('mode-card-' + iii);
    if (card)
      card.classList.remove('selection-card--active');
  }

  document.getElementById('mode-card-' + mode).classList.add('selection-card--active');
  document.getElementById('mode-confirm-name').innerText = MODES[mode].name;
  document.getElementById('mode-confirm-bar').style.display = 'block';
}

function cancelModeSelection()
{
  for (let iii = 0; iii < numberOfModeBoxes; iii++)
  {
    const card = document.getElementById('mode-card-' + iii);
    if (card)
      card.classList.remove('selection-card--active');
  }
  document.getElementById('mode-confirm-bar').style.display = 'none';
}

function getSelectedMode()
{
  for (let iii = 0; iii < numberOfModeBoxes; iii++)
  {
    const card = document.getElementById('mode-card-' + iii);
    if (card)
    {
      if (card.classList.contains('selection-card--active'))
        return iii;
    }
  }
  return -1;
}

function confirmModeSelection() {
  const selectedMode = getSelectedMode();
  if (selectedMode < 0)
    return;

  const btn = document.getElementById('mode-confirm-btn');
  btn.disabled = true;
  btn.innerText = 'Flashing RCP...';

  fetchNewestRcpRelease(selectedMode).then(function(rcpUrl)
  {
    const modal = document.getElementById('mode-selection-modal');
    setFlashFirstBoot(true);
    modal.style.display = 'none';

    apiRequest({
      url: FIRMWARE_FLASH_RCP_ENDPOINT,
      async: true,
      type: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify({
        url: rcpUrl,
        type: selectedMode
      })
    });
  }).catch(function(error) {
    btn.disabled = false;
    btn.innerText = 'Confirm & Flash RCP';
    console.error("Could not load a trusted RCP firmware URL:", error);
    frontend_log_show("Firmware unavailable", {
      error: 1,
      content: "Could not load a trusted firmware download. Check the connection and firmware URL configuration."
    });
  });
}

function esp_restart_device()
{
  apiRequest({
    url: '/device/esp/reboot',
    type: 'POST',
    complete: function() {
      setTimeout(function() { location.reload(); }, 20000);
    }
  });
}

function esp_erase_nvs()
{
  apiRequest({
    url: '/device/esp/erasenvs',
    type: 'POST',
  });
}

function rcp_restart_device()
{
  apiRequest({
    url: '/device/rcp/reboot',
    type: 'POST',
  });
}

function rcp_erase_nvram()
{
  apiRequest({
    url: '/device/rcp/erasenvram',
    type: 'POST',
  });
}

function esp_set_log_level(mode)
{
  apiRequest({
    url: '/device/loglevel',
    type: 'POST',
    contentType: 'application/json',
    data: JSON.stringify({mode: parseInt(mode, 10)}),
  });
}

function led_render_override(led, mode)
{
  document.querySelectorAll('#led-' + led + ' button').forEach(function(btn) {
    btn.classList.toggle('active', parseInt(btn.dataset.value, 10) === mode);
  });
}

function led_set_override(led, mode)
{
  apiRequest({
    url: '/device/led',
    type: 'POST',
    contentType: 'application/json',
    dataType: 'json',
    data: JSON.stringify({led: led, mode: mode}),
    success: function(data)
    {
      if (data && data.error === 0)
        led_render_override(led, mode);
    }
  });
}

function led_load_settings()
{
  apiRequest({
    url: '/device/led',
    type: 'GET',
    dataType: 'json',
    success: function(data)
    {
      ['pwr', 'mode', 'rcp'].forEach(function(led) {
        if (data && typeof data[led] === 'number')
          led_render_override(led, data[led]);
      });
    }
  });

  apiRequest({
    url: '/device/nightmode',
    type: 'GET',
    dataType: 'json',
    success: function(data)
    {
      if (!data) return;
      if (data.start) document.getElementById('night-mode-start').value = data.start;
      if (data.end)   document.getElementById('night-mode-end').value   = data.end;
    }
  });
}

function night_mode_save()
{
  const start = document.getElementById('night-mode-start').value;
  const end   = document.getElementById('night-mode-end').value;

  if (!start || !end)
  {
    frontend_log_show('Night Mode', {error: 1, content: 'Please set both times.'});
    return;
  }

  apiRequest({
    url: '/device/nightmode',
    type: 'POST',
    contentType: 'application/json',
    data: JSON.stringify({start: start, end: end}),
  });
}

function night_mode_clear()
{
  apiRequest({
    url: '/device/nightmode/clear',
    type: 'POST',
  });
}
