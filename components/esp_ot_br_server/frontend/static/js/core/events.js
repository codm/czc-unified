import {
  hideFlashModal,
  onFlashComplete,
  showFlashModal,
  updateFlashProgress
} from "../ui/status.js";
import { setHeaderNetworkBadge, setOverviewNetwork } from "../modules/network.js";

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

  es.addEventListener('device_state', function(e) {
    const data = JSON.parse(e.data);
    if (data.mode === 'flashing') {
      showFlashModal(data.phase);
    } else if (document.getElementById('flash_window').dataset.failed === 'true') {
      // Keep the failure message visible; user dismisses via the close button.
      document.getElementById('flash_window_close').style.display = '';
    } else {
      hideFlashModal();
    }
  });

  es.addEventListener('flash_progress', function(e) {
    const data = JSON.parse(e.data);
    updateFlashProgress(data.target, data.phase, data.percent);
  });

  es.addEventListener('flash_complete', function(e) {
    const data = JSON.parse(e.data);
    onFlashComplete(data.target, data.success, data.error);
  });

  // network
  es.addEventListener('network_state_change', function(e) {
    const status = JSON.parse(e.data);

    setHeaderNetworkBadge(status);
    setOverviewNetwork(status);
  });
}
