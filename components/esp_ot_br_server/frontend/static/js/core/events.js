import { updateNetworkStatus } from '../modules/network.js';
import {
  handleDeviceState,
  handleFlashComplete,
  handleFlashProgress,
} from '../modules/flash.js';

/*
Hierhin gehört deine komplette EventSource-Logik:
- initEventSource()
- device_state
- flash_progress
- flash_complete
- network_state_change
Die Events sollen anschließend die zuständigen Module informieren, anstatt selbst überall UI-Elemente zu verändern.
*/

export function initEventSource() {
  const es = new EventSource('/events');

  es.addEventListener('device_state', (event) => {
    const data = JSON.parse(event.data);
    handleDeviceState(data);
  });

  es.addEventListener('flash_progress', (event) => {
    const data = JSON.parse(event.data);
    handleFlashProgress(data);
  });

  es.addEventListener('flash_complete', (event) => {
    const data = JSON.parse(event.data);
    handleFlashComplete(data);
  });

  // network
  es.addEventListener('network_state_change', function (e) {
    const status = JSON.parse(e.data);
    updateNetworkStatus(status);
  });
}
