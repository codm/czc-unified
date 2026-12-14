import { setText } from './util/dom.js';

function toggleStaticIpFields() {
  const dhcp = document.getElementById('wifi-dhcp').checked;
  document
    .querySelectorAll('#wifi-static-fields input')
    .forEach(function (input) {
      input.disabled = dhcp;
    });
}

async function loadWifiConfig() {
  try {
    const response = await fetch('/network/wifi');
    if (!response.ok)
      throw new Error(`WiFi config request failed: ${response.status}`);
    const config = await response.json();
    const form = document.getElementById('wifi-form');

    form.querySelector('[name=ssid]').value = config.ssid || '';
    form.querySelector('[name=static_ip]').value = config.static_ip || '';
    form.querySelector('[name=gateway]').value = config.gateway || '';
    form.querySelector('[name=dns_primary]').value = config.dns_primary || '';
    form.querySelector('[name=dns_secondary]').value =
      config.dns_secondary || '';
    document.getElementById('wifi-dhcp').checked = config.dhcp !== false;
    toggleStaticIpFields();
  } catch {
    // No saved WiFi configuration is expected on first setup.
  }
}

function renderScanResults(networks) {
  const container = document.getElementById('scan-results');
  container.replaceChildren();

  if (!networks.length) {
    setText(document.getElementById('scan-status'), 'No networks found.');
    return;
  }

  networks
    .slice()
    .sort(function (a, b) {
      return (b.rssi || -100) - (a.rssi || -100);
    })
    .forEach(function (network) {
      const row = document.createElement('div');
      row.className = 'scan-results-row';

      const ssid = document.createElement('span');
      ssid.className = 'scan-ssid';
      ssid.textContent = network.ssid || '(hidden network)';

      const meta = document.createElement('span');
      meta.className = 'scan-meta';
      meta.textContent =
        (network.authmode ? 'Secured · ' : 'Open · ') +
        (network.rssi || '—') +
        ' dBm';

      row.appendChild(ssid);
      row.appendChild(meta);
      row.addEventListener('click', function () {
        document.querySelector('#wifi-form [name=ssid]').value =
          network.ssid || '';
        document.querySelector('#wifi-form [name=password]').focus();
        container.style.display = 'none';
      });
      container.appendChild(row);
    });

  container.style.display = 'block';
}

async function scanWifiNetworks() {
  const button = document.getElementById('scan-btn');
  const status = document.getElementById('scan-status');
  const results = document.getElementById('scan-results');

  button.disabled = true;
  results.style.display = 'none';
  setText(status, 'Scanning…');

  try {
    const response = await fetch('/network/wifi/scan');
    if (!response.ok) throw new Error(`WiFi scan failed: ${response.status}`);
    const networks = await response.json();
    setText(status, '');
    renderScanResults(Array.isArray(networks) ? networks : []);
  } catch {
    setText(
      status,
      'Scan unavailable — enter the network name manually below.'
    );
  } finally {
    button.disabled = false;
  }
}

async function saveWifiConfig() {
  const form = document.getElementById('wifi-form');
  const status = document.getElementById('wifi-save-status');
  const ssid = form.querySelector('[name=ssid]').value;

  if (!ssid) {
    status.style.display = 'inline';
    status.style.color = 'red';
    setText(status, 'Please enter or select a network name.');
    return;
  }

  const payload = {
    ssid,
    password: form.querySelector('[name=password]').value,
    dhcp: document.getElementById('wifi-dhcp').checked,
    static_ip: form.querySelector('[name=static_ip]').value,
    gateway: form.querySelector('[name=gateway]').value,
    dns_primary: form.querySelector('[name=dns_primary]').value,
    dns_secondary: form.querySelector('[name=dns_secondary]').value,
  };

  status.style.display = 'inline';
  status.style.color = 'gray';
  setText(status, 'Saving…');

  let response;
  try {
    response = await fetch('/network/wifi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // The device may close its setup access point immediately after saving.
    showWifiSaved(status, ssid);
    return;
  }

  if (!response.ok) {
    status.style.color = 'red';
    setText(
      status,
      `Could not save WiFi configuration (HTTP ${response.status}).`
    );
    return;
  }

  showWifiSaved(status, ssid);
}

function showWifiSaved(status, ssid) {
  status.style.color = 'green';
  setText(
    status,
    `Saved. The device is attempting to connect to "${ssid}". ` +
      'If this access point disappears, reconnect your device to your normal WiFi ' +
      'network and look for the CZC there.'
  );
}

const form = document.getElementById('wifi-form');
form.addEventListener('submit', function (event) {
  event.preventDefault();
});
document.getElementById('scan-btn').addEventListener('click', scanWifiNetworks);
document
  .getElementById('wifi-dhcp')
  .addEventListener('change', toggleStaticIpFields);
document
  .getElementById('wifi-connect')
  .addEventListener('click', saveWifiConfig);

loadWifiConfig();
