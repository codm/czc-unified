/*
Statusanzeigen, Netzwerk-Badges, Flash-Status
*/

function _isFlashStatusActive() {
  return !!document.querySelector('#flash_status .flash-status-view');
}

export function showFlashModal(phase) {
  document.getElementById('flash_window').dataset.failed = 'false';
  if (!_isFlashStatusActive()) {
    const statusEl = document.getElementById('flash_status');
    const tpl = document.getElementById('flash-status-tpl').content.cloneNode(true);
    statusEl.replaceChildren(tpl);
    document.getElementById('flash_firmware_list').style.display = 'none';
    document.getElementById('flash_rcp_tabs').style.display = 'none';
    document.getElementById('flash_window_close').style.display = 'none';
    document.getElementById('flash_window_title').innerText = 'Flashing…';
  }
  document.getElementById('flash_status').querySelector('.flash-status-phase').textContent =
    _flashPhaseLabel(phase);
  document.getElementById('flash_window').style.display = 'flex';
}

export function hideFlashModal() {
  document.getElementById('flash_window').style.display = 'none';
  document.getElementById('flash_window').dataset.failed = 'false';
  _resetFlashStatus();
}

export function updateFlashProgress(target, phase, percent) {
  if (!_isFlashStatusActive()) showFlashModal(phase);
  const statusEl = document.getElementById('flash_status');
  statusEl.querySelector('.flash-status-phase').textContent = _flashPhaseLabel(phase);
  statusEl.querySelector('.flash-progress-bar-fill').style.width = percent.toFixed(1) + '%';
  statusEl.querySelector('.flash-progress-label').textContent = percent.toFixed(1) + '%';
}

export function onFlashComplete(target, success, error) {
  if (_isFlashStatusActive()) {
    const statusEl = document.getElementById('flash_status');
    statusEl.querySelector('.flash-progress-bar-fill').style.width = '100%';
    statusEl.querySelector('.flash-progress-label').textContent = '100%';
    statusEl.querySelector('.flash-status-phase').textContent =
      success ? 'Flash complete!' : 'Flash failed: ' + (error || 'Unknown error');
  }

  const modal = document.getElementById('mode-selection-modal');
  if (success && modal.dataset.flashing === 'true') {
    delete modal.dataset.flashing;
    setTimeout(function() { location.reload(); }, 1500);
    return;
  }

  if (success) {
    setTimeout(hideFlashModal, 2000);
  } else {
    document.getElementById('flash_window').dataset.failed = 'true';
    document.getElementById('flash_window_close').style.display = '';
  }
}

function _flashPhaseLabel(phase) {
  switch (phase) {
    case 'downloading': return 'Downloading firmware…';
    case 'writing':     return 'Writing to device…';
    case 'verifying':   return 'Verifying…';
    case 'rebooting':   return 'Rebooting…';
    default:            return 'Flashing…';
  }
}

function _resetFlashStatus() {
  document.getElementById('flash_status').replaceChildren();
  document.getElementById('flash_firmware_list').style.display = '';
  document.getElementById('flash_window_close').style.display = '';
  document.getElementById('flash_window_title').innerText = 'Select Firmware';
}
