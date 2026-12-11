import {
  hideFlashModal,
  onFlashComplete,
  showFlashModal,
  updateFlashProgress,
  showFlashTimeout
} from "../ui/status.js";
import { getFlashStatus, FLASH_STATUS } from "./state.js";
import { updateNetworkStatus } from "../modules/network.js";
import { createWatchdog } from "../util/watchdog.js";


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

  const flashWatchdog = createWatchdog(60000, () => { // Use SSE Heartbeats instead !!
    flashWatchdog.stop();
    console.error("Flash timeout!");
    showFlashTimeout();
  });

  es.addEventListener('device_state', function(e) {
    const data = JSON.parse(e.data);
    if (data.mode === 'flashing') {
      showFlashModal(data.phase);
      flashWatchdog.start();
    } else if (getFlashStatus() === FLASH_STATUS.FAILED) {
      // Keep the failure message visible; user dismisses via the close button.
      document.getElementById('flash_window_close').style.display = '';
    } else {
      const status = getFlashStatus();
      if (status === FLASH_STATUS.RUNNING || status === FLASH_STATUS.UNKNOWN) {
        flashWatchdog.stop();
        console.error("Flash timeout!");
        showFlashTimeout();
      } else if (status === FLASH_STATUS.STOPPED) {
        hideFlashModal();
      }
    }
  });  

  es.addEventListener('flash_progress', function(e) {
    const data = JSON.parse(e.data);
    flashWatchdog.reset();
    updateFlashProgress(data.target, data.phase, data.percent);
  });

  es.addEventListener('flash_complete', function(e) {
    const data = JSON.parse(e.data);
    flashWatchdog.stop();
    onFlashComplete(data.target, data.success, data.error);
  });

  // network
  es.addEventListener('network_state_change', function(e) {
    const status = JSON.parse(e.data);
    updateNetworkStatus(status);
  });
}
