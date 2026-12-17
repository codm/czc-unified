import { apiRequest } from '../core/api.js';
import { NET_STATE } from '../core/config.js';
import { getNetworkStatus, setNetworkStatus } from '../core/state.js';
import { frontend_log_show } from '../ui/notifications.js';
import { registerActions } from '../util/dom.js';

/*
Alles rund um Ethernet, WLAN und mDNS.
Bisherige Funktion	Neue Datei
networkSetupCheck()	network.js
setOverviewNetwork()	network.js
setHeaderNetworkBadge()	network.js
buildNetworkStatusString()	network.js
loadNetworkConfig()	network.js
scanWifiNetworks()	network.js
renderWifiScanResults()	network.js
toggleStaticIpFields()	network.js
saveNetworkConfig()	network.js
startWifiConnectionPoll()	network.js
pollWifiConnection()	network.js
saveMdnsHostname()	network.js
*/

// PUBLIC

export function initNetwork() {
  registerActions({
    saveNetworkConfig: _onSaveNetworkConfig,
    saveMdnsHostname: _onSaveMdnsHostname,
    scanWifiNetworks: _onScanWifiNetworks,
    toggleStaticIpFields: _onToggleStaticIpFields,
  });

  _checkNetworkSetup();

  const networkSection = document.getElementById('Network');
  if (!networkSection) return;

  let loaded = false;
  const observer = new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting && !loaded) {
      loaded = true;
      _loadNetworkConfig('ethernet');
      _loadNetworkConfig('wifi');
    }
  });
  observer.observe(networkSection);
}

export function updateNetworkStatus(status) {
  if (!setNetworkStatus(status)) return;
  _setHeaderNetworkBadge();
  _setOverviewNetwork();
}

// PRIVATE

function _checkNetworkSetup() {
  apiRequest({
    url: '/network/status',
    type: 'GET',
    dataType: 'json',
    logFailure: false,
    success: function (status) {
      updateNetworkStatus(status);
    },
    error: function () {
      console.warn('Could not load network status');
    },
  });
}

function _buildNetworkStatusString(network_status) {
  let overViewText = 'Unknown';
  if (network_status.ip && !NET_STATE[network_status.mode].isAccessPoint) {
    const networkState = NET_STATE[network_status.mode];
    overViewText = networkState.label + ' · ' + network_status.ip;
  }
  return overViewText;
}

function _setOverviewNetwork() {
  const network_status = getNetworkStatus();
  if (!network_status || typeof network_status !== 'object') return;

  const ovNet = document.getElementById('ov-net');
  if (ovNet) ovNet.innerText = _buildNetworkStatusString(network_status);
}

function _setHeaderNetworkBadge() {
  const network_status = getNetworkStatus();
  if (!network_status || typeof network_status !== 'object') return;

  const badge = document.getElementById('hdr-net');
  if (badge) {
    badge
      .querySelector('.badge-icon use')
      .setAttribute('href', '#' + NET_STATE[network_status.mode].icon);
    badge.querySelector('.badge-label').innerText =
      _buildNetworkStatusString(network_status);
  }
}

function _loadNetworkConfig(type) {
  const url = type === 'wifi' ? '/network/wifi' : '/network/ethernet';
  const prefix = type === 'wifi' ? 'wifi' : 'eth';
  apiRequest({
    url: url,
    type: 'GET',
    dataType: 'json',
    logFailure: false,
    success: function (cfg) {
      const form = document.getElementById(prefix + '-config-form');
      if (type === 'wifi') {
        form.querySelector('[name=ssid]').value = cfg.ssid || '';
        form.querySelector('[name=password]').value = '';
      }
      form.querySelector('[name=static_ip]').value = cfg.static_ip || '';
      form.querySelector('[name=gateway]').value = cfg.gateway || '';
      form.querySelector('[name=dns_primary]').value = cfg.dns_primary || '';
      form.querySelector('[name=dns_secondary]').value =
        cfg.dns_secondary || '';
      document.getElementById(prefix + '-dhcp').checked = cfg.dhcp !== false;
      _onToggleStaticIpFields(prefix);
    },
    error: function () {
      console.log('Failed to load ' + type + ' config');
    },
  });
}

function _renderWifiScanResults(networks) {
  const container = document.getElementById('wifi-scan-results');
  container.innerHTML = '';

  if (!networks.length) {
    document.getElementById('wifi-scan-status').innerText =
      'No networks found.';
    return;
  }

  networks
    .slice()
    .sort(function (a, b) {
      return (b.rssi || -100) - (a.rssi || -100);
    })
    .forEach(function (net) {
      const row = document.createElement('div');
      row.className = 'scan-results-row';

      const ssid = document.createElement('span');
      ssid.className = 'scan-ssid';
      ssid.textContent = net.ssid || '(hidden network)';

      const meta = document.createElement('span');
      meta.className = 'scan-meta';
      meta.textContent =
        (net.authmode ? 'Secured · ' : 'Open · ') + (net.rssi || '—') + ' dBm';

      row.appendChild(ssid);
      row.appendChild(meta);
      row.addEventListener('click', function () {
        document.querySelector('#wifi-config-form [name=ssid]').value =
          net.ssid || '';
        document.querySelector('#wifi-config-form [name=password]').focus();
        container.style.display = 'none';
      });
      container.appendChild(row);
    });

  container.style.display = 'block';
}

function _startWifiConnectionPoll() {
  const statusEl = document.getElementById('wifi-save-status');
  statusEl.style.display = 'inline';
  statusEl.style.color = 'darkorange';
  statusEl.innerText = 'Connecting…';
  _pollWifiConnection(statusEl);
}

function _pollWifiConnection(statusEl, attempts = 0) {
  if (attempts >= 20) {
    statusEl.style.color = 'red';
    statusEl.innerText = 'Timeout — check WiFi credentials.';
    return;
  }

  setTimeout(function () {
    apiRequest({
      url: '/network/status',
      type: 'GET',
      dataType: 'json',
      logFailure: false,
      success: function (status) {
        updateNetworkStatus(status);

        if (!NET_STATE[status.mode].isAccessPoint && status.ip) {
          statusEl.style.color = 'green';
          statusEl.innerText = 'Connected! Redirecting to ' + status.ip + '…';
          setTimeout(function () {
            location.assign('http://' + status.ip + '/');
          }, 1500);
        } else {
          statusEl.innerText = 'Connecting… (' + (attempts + 1) + ')';
          _pollWifiConnection(statusEl, attempts + 1);
        }
      },
      error: function () {
        statusEl.innerText = 'Waiting for device… (' + (attempts + 1) + ')';
        _pollWifiConnection(statusEl, attempts + 1);
      },
    });
  }, 2000);
}

// DOM ACTIONS

function _onScanWifiNetworks() {
  const btn = document.getElementById('wifi-scan-btn');
  const status = document.getElementById('wifi-scan-status');
  const results = document.getElementById('wifi-scan-results');

  btn.disabled = true;
  results.style.display = 'none';
  status.innerText = 'Scanning…';

  apiRequest({
    url: '/network/wifi/scan',
    type: 'GET',
    dataType: 'json',
    logFailure: false,
    success: function (networks) {
      status.innerText = '';
      _renderWifiScanResults(networks || []);
    },
    error: function () {
      status.innerText =
        'Scan unavailable — enter the network name manually below.';
    },
    complete: function () {
      btn.disabled = false;
    },
  });
}

function _onToggleStaticIpFields(prefix) {
  const dhcp = document.getElementById(prefix + '-dhcp').checked;
  document
    .getElementById(prefix + '-static-fields')
    .querySelectorAll('input')
    .forEach(function (inp) {
      inp.disabled = dhcp;
    });
}

function _onSaveNetworkConfig(type) {
  const prefix = type === 'wifi' ? 'wifi' : 'eth';
  const url = type === 'wifi' ? '/network/wifi' : '/network/ethernet';
  const title = type === 'wifi' ? 'WiFi' : 'Ethernet';
  const form = document.getElementById(prefix + '-config-form');

  const payload = {
    dhcp: document.getElementById(prefix + '-dhcp').checked,
    static_ip: form.querySelector('[name=static_ip]').value,
    gateway: form.querySelector('[name=gateway]').value,
    dns_primary: form.querySelector('[name=dns_primary]').value,
    dns_secondary: form.querySelector('[name=dns_secondary]').value,
  };
  if (type === 'wifi') {
    payload.ssid = form.querySelector('[name=ssid]').value;
    payload.password = form.querySelector('[name=password]').value;
  }

  apiRequest({
    url: url,
    type: 'POST',
    contentType: 'application/json',
    dataType: 'json',
    logFailure: false,
    data: JSON.stringify(payload),
    success: function (arg) {
      if (type === 'wifi' && !arg.error) _startWifiConnectionPoll();
    },
    error: function (jqXHR) {
      /* status 0 = connection dropped (expected when the interface reconfigures
        mid-response, e.g. AP shuts down to reconnect on WiFi) */
      if (jqXHR.status === 0) {
        frontend_log_show(title, {
          error: 0,
          content: 'Config saved. Device is reconnecting…',
        });
        if (type === 'wifi') _startWifiConnectionPoll();
        return;
      }
      frontend_log_show(title, {
        error: 1,
        content: 'Error saving config (HTTP ' + jqXHR.status + ').',
      });
    },
  });
}

function _onSaveMdnsHostname() {
  const form = document.getElementById('mdns-config-form');
  const hostname = form.querySelector('[name=hostname]').value;

  apiRequest({
    url: '/network/mdns',
    type: 'POST',
    contentType: 'application/json',
    dataType: 'json',
    data: JSON.stringify({ hostname: hostname }),
    success: function (arg) {
      if (!arg.error)
        setTimeout(function () {
          location.assign('http://' + hostname + '.local/');
        }, 1500);
    },
  });
}
