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
import {
  FIRMWARE_FLASH_RCP_ENDPOINT,
  FLASH_EVENT_TIMEOUT_MS,
  FIRMWARE_FLASH_ESP_ENDPOINT,
  FIRMWARE_DOWNLOAD_ALLOWED_HOSTS,
  FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES,
} from '../core/config.js';
import { frontend_log_show } from '../ui/notifications.js';
import { registerActions } from '../util/dom.js';
import { parseTrustedHttpsUrl } from '../util/validation.js';

import {
  hideFlashModal,
  onFlashComplete,
  showFlashModal,
  updateFlashProgress,
  showFlashTimeout,
  resetFlashView,
} from '../ui/status.js';

import {
  getFlashFirstBoot,
  getFlashStatus,
  setFlashStatus,
  setFlashFirstBoot,
  FLASH_STATUS,
} from '../core/state.js';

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
  if (!setFlashFirstBoot(firstBoot))
    return _rejectedRequest('Invalid firstBoot state');
  const trustedUrl = parseTrustedHttpsUrl(
    url,
    FIRMWARE_DOWNLOAD_ALLOWED_HOSTS,
    {
      label: 'RCP firmware download',
      allowedPathPrefixes: FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES,
    }
  );
  if (!trustedUrl) {
    setFlashStatus(FLASH_STATUS.FAILED);
    frontend_log_show('Flash RCP', {
      error: 1,
      content: 'Firmware download was blocked because its URL is not trusted.',
    });
    return _rejectedRequest('Untrusted firmware URL');
  }

  const title = 'Flash RCP';
  const dfd = $.Deferred();
  apiRequest({
    url: FIRMWARE_FLASH_RCP_ENDPOINT,
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url: trustedUrl,
      type: mode,
    }),
    success: function (arg) {
      // Backend handshake needed -> Implement first then move watchdog timer here
      if (arg && arg.error) {
        setFlashStatus(FLASH_STATUS.FAILED);
        frontend_log_show(title, {
          error: 1,
          content: arg.message || 'RCP flash failed.',
        });
        dfd.reject(arg);
        return;
      }

      frontend_log_show(title, {
        error: 0,
        content: (arg && arg.message) || 'RCP firmware flash started.',
      });
      _hideModalUnlessFlashRunning();
      dfd.resolve(arg);
    },
    error: function (xhr, status, err) {
      console.warn('Failed to start RCP flash:', status || err);
      setFlashStatus(FLASH_STATUS.FAILED);
      frontend_log_show(title, {
        error: 1,
        content:
          'Could not start RCP firmware flash. Check the connection and try again.',
      });
      dfd.reject(xhr, status, err);
    },
  });
  return dfd.promise();
}

export function startEspFlash({ url }) {
  const trustedUrl = parseTrustedHttpsUrl(
    url,
    FIRMWARE_DOWNLOAD_ALLOWED_HOSTS,
    {
      label: 'ESP firmware download',
      allowedPathPrefixes: FIRMWARE_DOWNLOAD_ALLOWED_PATH_PREFIXES,
    }
  );
  if (!trustedUrl) {
    setFlashStatus(FLASH_STATUS.FAILED);
    frontend_log_show('Flash ESP', {
      error: 1,
      content: 'Firmware download was blocked because its URL is not trusted.',
    });
    return _rejectedRequest('Untrusted firmware URL');
  }
  const log = { error: 0, content: '' };
  const title = 'Flash ESP';
  const dfd = $.Deferred();
  apiRequest({
    url: FIRMWARE_FLASH_ESP_ENDPOINT,
    async: true,
    contentType: 'application/json',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify({
      url: trustedUrl,
    }),

    success: function (arg) {
      if (arg.status === 'flashing' || arg.status === 'started') {
        // ESP OTA still reboots for real once the image is written — poll
        // until the device answers again, then reload to pick it back up.
        log.error = 0;
        log.content =
          (arg.message || 'Flashing firmware...') +
          ' Reloading once back online...';
        frontend_log_show(title, log);
        _hideModalUnlessFlashRunning();
        dfd.resolve(arg);
        _pollUntilOnline(function () {
          location.reload();
        });
      } else {
        setFlashStatus(FLASH_STATUS.FAILED);
        log.error = arg.error;
        log.content = arg.message || 'Unknown response';
        frontend_log_show(title, log);
        dfd.reject(arg);
      }
    },
    error: function (xhr, status, err) {
      setFlashStatus(FLASH_STATUS.FAILED);
      log.error = 1;
      log.content = 'Unknown error';
      frontend_log_show(title, log);
      dfd.reject(xhr, status, err);
    },
  });
  return dfd.promise();
}

function _pollUntilOnline(onReady) {
  apiRequest({
    url: location.href,
    method: 'GET',
    dataType: 'html',
    cache: false,
    timeout: 2000,
    logFailure: false,
  })
    .done(function () {
      onReady();
    })
    .fail(function () {
      setTimeout(function () {
        _pollUntilOnline(onReady);
      }, 2000);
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
    return;
  }
  const status = getFlashStatus();
  if (status === FLASH_STATUS.FAILED) {
    // Keep the failure message visible; user dismisses via the close button.
    document.getElementById('flash_window_close').style.display = '';
  } else if (
    status === FLASH_STATUS.RUNNING ||
    status === FLASH_STATUS.UNKNOWN
  ) {
    flashWatchdog.stop();
    console.error('Flash timeout!');
    if (!setFlashStatus(FLASH_STATUS.UNKNOWN)) return;
    showFlashTimeout();
  } else if (status === FLASH_STATUS.STOPPED) {
    hideFlashModal();
    resetFlashView();
  }
}

/**
 * Übergibt ein flash_progress-SSE-Ereignis.
 */
export function handleFlashProgress(data) {
  flashWatchdog.reset();
  if (
    getFlashStatus() !== FLASH_STATUS.RUNNING &&
    !setFlashStatus(FLASH_STATUS.RUNNING)
  )
    return;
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
    setTimeout(function () {
      location.reload();
    }, 1500);
    return;
  }

  if (data.success) {
    if (!setFlashStatus(FLASH_STATUS.SUCCEEDED)) return;
    onFlashComplete(data.target, data.success, data.error);
    setTimeout(() => {
      hideFlashModal();
      resetFlashView();
      setFlashStatus(FLASH_STATUS.STOPPED);
    }, 2000);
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

function _hideModalUnlessFlashRunning() {
  if (getFlashStatus() !== FLASH_STATUS.RUNNING) hideFlashModal();
}

function _rejectedRequest(reason) {
  const dfd = $.Deferred();
  dfd.reject(null, 'error', reason);
  return dfd.promise();
}

// DOM ACTIONS

/**
 * Schließt die Flash-Anzeige, ohne einen laufenden Flash als beendet
 * zu markieren.
 */
function _onDismissFlashStatus() {
  hideFlashModal();
  if (getFlashStatus() !== FLASH_STATUS.RUNNING) resetFlashView();
}
