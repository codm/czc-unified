import { apiRequest } from '../core/api.js';
import { frontend_log_show } from '../ui/notifications.js';
import { registerActions, serializeFormToJson, setText } from '../util/dom.js';
import { openModal, closeModal } from '../ui/modal.js';

/*
Deine bisherigen Thread-Funktionen würde ich hier sammeln:
- Thread-Netzwerkstatus abrufen
- Thread-Eigenschaften dekodieren
- Netzwerkpräfixe hinzufügen und löschen
- Commissioner starten
- Thread-Netzwerk scannen
- Netzwerkbeitritt und Diagnosefunktionen
- Thread-Netzwerkinformationen anzeigen
Damit bleibt OpenThread vollständig von Zigbee und der allgemeinen Geräteverwaltung getrennt.
*/

// PUBLIC

export function initOpenThread() {
  registerActions({
    frontend_click_for_more_form_param: _onRevealThreadFormOptions,
    // frontend_click_copy_network_info_to_form: _onCopyNetworkInfoToForm,
    http_server_scan_thread_network: _onScanThreadNetworks,
    frontend_show_join_network_window: _onShowThreadJoinDialog,
    frontend_submit_join_network: _onSubmitThreadJoin,
    frontend_cancel_join_network: _onCancelThreadJoin,
    frontend_join_type_select: _onThreadCredentialTypeChange,
    http_server_add_prefix_to_thread_network: _onAddThreadPrefix,
    http_server_delete_prefix_from_thread_network: _onDeleteThreadPrefix,
    http_server_get_thread_network_properties: _onRefreshThreadProperties,
    // http_server_thread_network_commissioner: _onStartThreadCommissioner
  });

  document
    .getElementById('join_network_table')
    ?.addEventListener('submit', function (event) {
      event.preventDefault();
    });

  const networkForm = document.getElementById('network_form');
  networkForm?.addEventListener('submit', _onSubmitNetworkForm);
  networkForm?.addEventListener('input', function () {
    const status = document.getElementById('form_tip');
    if (!status.classList.contains('form-status--pending'))
      _setFormStatus('', 'info');
  });
}

// PRIVATE

function _renderAvailableThreadNetworks(data) {
  const body = document.getElementById('available_networks_body');
  body.replaceChildren();
  if (data.error) return;

  for (const keys of data.result) {
    const row = document.createElement('tr');
    for (const value of Object.values(keys)) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.appendChild(cell);
    }

    const actionCell = document.createElement('td');
    const joinButton = document.createElement('button');
    joinButton.className = 'btn-sm';
    joinButton.dataset.action = 'frontend_show_join_network_window';
    joinButton.dataset.actionArgs = '["$element"]';
    joinButton.textContent = 'Join';
    actionCell.appendChild(joinButton);
    row.appendChild(actionCell);
    body.appendChild(row);
  }

  document.getElementById('available_networks_table').caption.innerText =
    'Available Thread Networks: Scan Completed';
}

let selectedNetworkRow = null;

function _requestThreadNetworkJoin(root) {
  apiRequest({
    url: '/join_network',
    async: true,
    contentType: 'application/json;charset=utf-8',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify(root),
  });
}
function _setFormStatus(message, type) {
  const status = document.getElementById('form_tip');
  status.textContent = message;
  status.className = 'form-status form-status--' + type;
  status.hidden = !message;
}

function _handleNetworkFormResponse(arg) {
  const succeeded =
    Object.prototype.hasOwnProperty.call(arg, 'error') &&
    !arg.error &&
    arg.result === 'successful';
  const message =
    typeof arg.message === 'string' && arg.message.trim()
      ? arg.message.trim()
      : succeeded
        ? 'Thread network formed successfully.'
        : 'Could not form the Thread network. Check the settings and try again.';

  _setFormStatus(message, succeeded ? 'success' : 'error');
}

const THREAD_STATUS_FIELDS = [
  ['IPv6:LinkLocalAddress', 'ipv6-link_local_address'],
  ['IPv6:RoutingLocalAddress', 'ipv6-routing_local_address'],
  ['IPv6:MeshLocalAddress', 'ipv6-mesh_local_address'],
  ['IPv6:MeshLocalPrefix', 'ipv6-mesh_local_prefix'],
  ['Network:Name', 'network-name'],
  ['Network:PANID', 'network-panid'],
  ['Network:PartitionID', 'network-partition_id'],
  ['Network:XPANID', 'network-xpanid'],
  ['Network:BorderAgentID', 'network-baid'],
  ['OpenThread:Version', 'openthread-version'],
  ['OpenThread:Version API', 'openthread-version_api'],
  ['RCP:State', 'openthread-role'],
  ['OpenThread:PSKc', 'openthread-PSKc'],
  ['RCP:Channel', 'rcp-channel'],
  ['RCP:EUI64', 'rcp-EUI64'],
  ['RCP:TxPower', 'rcp-txpower'],
  ['RCP:Version', 'rcp-version'],
  ['WPAN service', 'WPAN-service'],
];

function _decodeThreadStatusPackage(statusPackage) {
  if (statusPackage?.error) return;

  const result = statusPackage?.result;
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    console.warn('Received an invalid Thread status response');
    return;
  }

  for (const [field, id] of THREAD_STATUS_FIELDS) {
    const value = result[field];
    if (!setText(document.getElementById(id), value))
      console.warn(`Thread status element not found: #${id}`);

    if (!setText(document.getElementById(`t-${id}`), value))
      console.warn(`Thread status element not found: #t-${id}`);
  }
}

// DOM ACTIONS

function _onRevealThreadFormOptions() {
  const elem = document.getElementById('form-more-param');
  if (elem.style.display === 'block') {
    elem.style.display = 'none';
    setText(document.getElementById('form-more-tip'), 'for more &#x21B5;');
  } else {
    elem.style.display = 'block';
    setText(document.getElementById('form-more-tip'), 'for less &#x21B5;');
  }
}

/* Not used at the moment but kept as legacy code
function _onCopyNetworkInfoToForm(arg) {
  const row = arg.closest('tr')?.cells;
  if (!row?.length)
    return;
  const data = {
    id: row[0].textContent,
    network_name: row[1].textContent,
    extended_panid: row[2].textContent,
    panid: row[3].textContent,
    mac_address: row[4].textContent,
    channel: row[5].textContent,
    dBm: row[6].textContent,
    LQI: row[7].textContent,
  };

  document.getElementsByName("networkName")[0].value = data.network_name;
  document.getElementsByName("extPanId")[0].value = data.extended_panid;
  document.getElementsByName("panId")[0].value = data.panid;
  document.getElementsByName("channel")[0].value = data.channel;

  setFormStatus("Network details copied into the form.", "info");
}*/

function _onScanThreadNetworks() {
  document.getElementById('available_networks_table').caption.innerText =
    'Available Thread Networks: Waiting ...';
  frontend_log_show('Available Network', { error: 0, content: 'Waiting...' });

  apiRequest({
    url: '/available_network',
    async: true,
    contentType: 'application/json;charset=utf-8',
    type: 'GET',
    dataType: 'json',
    data: '',
    success: function (arg) {
      _renderAvailableThreadNetworks(arg);
    },
  });
}

function _onShowThreadJoinDialog(arg) {
  selectedNetworkRow = arg.closest('tr');
  openModal('join_window');
}

function _onSubmitThreadJoin() {
  if (!selectedNetworkRow?.cells.length) {
    console.log('Invalid Network!');
    return;
  }
  const root = serializeFormToJson(
    document.getElementById('join_network_table')
  );
  root.index = parseInt(selectedNetworkRow.cells[0].textContent, 10);
  if (
    Object.prototype.hasOwnProperty.call(root, 'defaultRoute') &&
    root.defaultRoute === 'on'
  )
    root.defaultRoute = 1;
  else root.defaultRoute = 0;

  _requestThreadNetworkJoin(root);
  closeModal('join_window');
}

function _onCancelThreadJoin() {
  closeModal('join_window');
  return false;
}

function _onThreadCredentialTypeChange(data) {
  if (data.value === 'networkKeyType') {
    document.getElementById('join_networkKey').style.display = 'block';
    document.getElementById('join_pskd').style.display = 'none';
  } else if (data.value === 'pskdType') {
    document.getElementById('join_networkKey').style.display = 'none';
    document.getElementById('join_pskd').style.display = 'block';
  }
}

function _onSubmitNetworkForm(event) {
  event.preventDefault();
  const form = document.getElementById('network_form');
  const channelInput = form.querySelector('[name="channel"]');

  if (!form.reportValidity()) return;

  const channel = channelInput.valueAsNumber;
  if (!Number.isInteger(channel) || channel < 11 || channel > 26) {
    _setFormStatus('Enter a whole channel number from 11 to 26.', 'error');
    channelInput.focus();
    return;
  }

  const root = serializeFormToJson(form);
  root.channel = channel;
  if (
    Object.prototype.hasOwnProperty.call(root, 'defaultRoute') &&
    root.defaultRoute === 'on'
  )
    root.defaultRoute = 1;
  else root.defaultRoute = 0;

  _setFormStatus('Sending network settings…', 'pending');

  apiRequest({
    url: '/form_network',
    async: true,
    contentType: 'application/json;charset=utf-8',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify(root),
    success: function (arg) {
      if (
        arg !== null &&
        typeof arg === 'object' &&
        !Array.isArray(arg) &&
        Object.keys(arg).length > 0
      ) {
        _handleNetworkFormResponse(arg);
      } else {
        _setFormStatus('The device returned an unexpected response.', 'error');
      }
    },
    error: function () {
      _setFormStatus(
        'Could not reach the device. Check the connection and try again.',
        'error'
      );
    },
  });
}

function _onRefreshThreadProperties() {
  apiRequest({
    url: '/get_properties',
    async: true,
    contentType: 'application/json;charset=utf-8',
    type: 'GET',
    dataType: 'json',
    data: '',
    success: function (arg) {
      _decodeThreadStatusPackage(arg);
    },
  });
}

function _onAddThreadPrefix() {
  const root = serializeFormToJson(document.getElementById('network_setting'));
  if (
    Object.prototype.hasOwnProperty.call(root, 'defaultRoute') &&
    root.defaultRoute === 'on'
  )
    root.defaultRoute = 1;
  else root.defaultRoute = 0;

  apiRequest({
    url: '/add_prefix',
    async: true,
    contentType: 'application/json;charset=utf-8',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify(root),
  });
}

function _onDeleteThreadPrefix() {
  const root = serializeFormToJson(document.getElementById('network_setting'));
  apiRequest({
    url: '/delete_prefix',
    async: true,
    contentType: 'application/json;charset=utf-8',
    type: 'POST',
    dataType: 'json',
    data: JSON.stringify(root),
  });
}

/* Not used at the moment but kept as legacy code
function _onStartThreadCommissioner() {
  const root = {
    pskd : "1234567890",
  };

  apiRequest({
    url : '/commission',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'POST',
    dataType : "json",
    data : JSON.stringify(root)
  })
} */
