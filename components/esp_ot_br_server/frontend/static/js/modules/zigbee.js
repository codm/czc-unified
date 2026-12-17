import { apiRequest } from '../core/api.js';
import { setHeaderModeBadge } from './device.js';
import { getDeviceMode, setDeviceMode } from '../core/state.js';
import { registerActions } from '../util/dom.js';

/*
Hierhin gehört:
- setZigbeeTransport()
- Zigbee-spezifische Statusdarstellung
- Koordination der USB-/Netzwerk-Umschaltung
*/

// PUBLIC

export function initZigbee() {
  registerActions({ setZigbeeTransport: _onSetZigbeeTransport });
}

// PRIVATE

// DOM ACTIONS

function _onSetZigbeeTransport(mode) {
  document.getElementById('zb-btn-usb').classList.toggle('active', mode === 1);
  document.getElementById('zb-btn-net').classList.toggle('active', mode === 2);
  document.getElementById('zb-transport-status').innerText =
    'Switching: this may take a few seconds ...';
  apiRequest({
    url: '/device/mode',
    type: 'POST',
    contentType: 'application/json',
    dataType: 'json',
    data: JSON.stringify({ mode: mode }),
    success: function (data) {
      if (data && data.error === 0 && data.result === 'successful') {
        setDeviceMode(mode);
        setHeaderModeBadge();
        document.getElementById('zb-transport-status').innerText = '';
      } else {
        document.getElementById('zb-transport-status').innerText =
          data && data.message ? data.message : 'Failed to switch transport';
      }
    },
    error: function () {
      document.getElementById('zb-transport-status').innerText =
        'Failed to switch transport';
      const currentMode = getDeviceMode();
      document
        .getElementById('zb-btn-usb')
        .classList.toggle('active', currentMode === 1);
      document
        .getElementById('zb-btn-net')
        .classList.toggle('active', currentMode === 2);
    },
  });
}
