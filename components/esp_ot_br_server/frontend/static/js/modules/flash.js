/**
 * Einzige Stelle die den Lebenszyklus und Statusübergänge verwaltet
 *
 * Aufgaben:
 * Flash-Start anfordern und auswerten
 * SSE-Updates entgegennehmen und den Status anpassen
 * Watchdog kontrollieren
 * Anzeigeaktionen an ui.js weitergeben
 */

import { createWatchdog } from '../util/watchdog.js';
import { apiRequest } from '../core/api.js';
import { FIRMWARE_FLASH_RCP_ENDPOINT, FLASH_EVENT_TIMEOUT_MS } from '../core/config.js';
import { frontend_log_show } from '../ui/notifications.js';
import { registerActions } from '../util/dom.js';

import {
  hideFlashModal,
  onFlashComplete,
  showFlashModal,
  updateFlashProgress,
  showFlashTimeout
} from "../ui/status.js";

import {
  getFlashFirstBoot,
  getFlashStatus,
  setFlashStatus,
  setFlashFirstBoot,
  FLASH_STATUS
} from "../core/state.js";



const flashWatchdog = createWatchdog(
  FLASH_EVENT_TIMEOUT_MS,
  _handleFlashTimeout
);

// PUBLIC

export function initFlash() {
  registerActions({ frontend_cancel_flash: _onDismissFlashStatus });
}

/**
 * Starts RCP-Flash. On backend-handshake
 * state is set to RUNNING and watchdog is started.
 */
export function startRcpFlash({ url, mode, firstBoot = false }) {
  if (!setFlashFirstBoot(firstBoot)) return;

  const title = "Flash RCP";
  return apiRequest({
    url: FIRMWARE_FLASH_RCP_ENDPOINT,
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url: url,
      type: mode,
    }),
    success: function (arg) {
      // Backend handshake needed -> Implement first then move watchdog timer here
      if (arg && arg.error) {
        frontend_log_show(title, {
          error: 1,
          content: arg.message || 'RCP flash failed.',
        });
        return;
      }
      

      frontend_log_show(title, {
        error: 0,
        content: (arg && arg.message) || 'RCP firmware flash started.',
      });
    },
    error: function (xhr, status, err) {
      console.warn('Failed to start RCP flash:', status || err);
      frontend_log_show(title, {
        error: 1,
        content:
          'Could not start RCP firmware flash. Check the connection and try again.',
      });
    },
  });
}

/**
 * Übergibt ein device_state-SSE-Ereignis an den Flash-Lifecycle.
 */
export function handleDeviceState(data) {
    if (data.mode === 'flashing') {
        if (!setFlashStatus(FLASH_STATUS.RUNNING)) return;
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
        if (!setFlashStatus(FLASH_STATUS.UNKNOWN)) return;
        showFlashTimeout();
      } else if (status === FLASH_STATUS.STOPPED) {
        if (!setFlashStatus(FLASH_STATUS.STOPPED)) return;
        hideFlashModal();
      }
    }
}

/**
 * Übergibt ein flash_progress-SSE-Ereignis.
 */
export function handleFlashProgress(data) {
    flashWatchdog.reset();
    updateFlashProgress(data.target, data.phase, data.percent);
}

/**
 * Übergibt ein flash_complete-SSE-Ereignis.
 */
export function handleFlashComplete(data) {
    flashWatchdog.stop();

    if (data.success && getFlashFirstBoot()) {
        if (!setFlashStatus(FLASH_STATUS.SUCCEEDED)) return;
        if (!setFlashFirstBoot(false)) return;
        onFlashComplete(data.target, data.success, data.error);
        setTimeout(function() { location.reload(); }, 1500);
        return;
    }

  if (data.success) {
    if (!setFlashStatus(FLASH_STATUS.SUCCEEDED)) return;
    onFlashComplete(data.target, data.success, data.error);
    setTimeout(hideFlashModal, 2000);
  } else {
    if (!setFlashStatus(FLASH_STATUS.FAILED)) return;
    onFlashComplete(data.target, data.success, data.error);
  }

}

// PRIVATE

function _handleFlashTimeout() {
  flashWatchdog.stop();
  if (!setFlashStatus(FLASH_STATUS.UNKNOWN)) return;
  showFlashTimeout();
}

// DOM ACTIONS

/**
 * Schließt die Flash-Anzeige, ohne einen laufenden Flash als beendet
 * zu markieren.
 */
function _onDismissFlashStatus() {
    hideFlashModal();
}

