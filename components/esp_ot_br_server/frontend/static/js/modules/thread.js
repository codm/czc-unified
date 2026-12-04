import { apiRequest } from "../core/api.js";
import { frontend_log_show } from "../ui/notifications.js";
import { registerActions, serializeFormToJson } from "../util/dom.js";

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

export function initOpenThread() {
  registerActions({
    frontend_click_for_more_form_param,
    frontend_click_copy_network_info_to_form,
    http_server_scan_thread_network,
    frontend_show_join_network_window,
    frontend_submit_join_network,
    frontend_cancel_join_network,
    frontend_join_type_select,
    http_server_upload_form_network_table,
    http_server_add_prefix_to_thread_network,
    http_server_delete_prefix_from_thread_network,
    http_server_get_thread_network_properties,
    http_server_thread_network_commissioner
  });

  document.getElementById('join_network_table')
    ?.addEventListener('submit', function(event) {
      event.preventDefault();
    });
}

function frontend_click_for_more_form_param() {
  const elem = document.getElementById("form-more-param");
  if (elem.style.display == 'block') {
    elem.style.display = 'none';
    document.getElementById('form-more-tip').innerHTML = "for more &#x21B5;";
  } else {
    elem.style.display = 'block';
    document.getElementById('form-more-tip').innerHTML = "for less &#x21B5;";
  }
}

function frontend_click_copy_network_info_to_form(arg) {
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

  const item = document.getElementById("form_tip");
  item.style.color = "blue";
  item.style.display = "block";
  item.innerHTML = "Form update."
}

function fill_thread_available_network_table(data) {
  const body = document.getElementById("available_networks_body");
  body.innerHTML =
      "<tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>"; // clear table
  if (data.error)
    return;

  body.replaceChildren();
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

  document.getElementById("available_networks_table").caption.innerText =
      "Available Thread Networks: Scan Completed"
}

function http_server_scan_thread_network() {
  document.getElementById("available_networks_table").caption.innerText =
      "Available Thread Networks: Waiting ..."
  frontend_log_show("Available Network", {error: 0, content: "Waiting..."});

  apiRequest({
    url : '/available_network',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'GET',
    dataType : "json",
    data : "",
    success : function(arg) {
      fill_thread_available_network_table(arg);
    }
  })
}

let selectedNetworkRow = null;

function http_server_join_thread_network(root) {
  apiRequest({
    url : '/join_network',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'POST',
    dataType : "json",
    data : JSON.stringify(root)
  })
}

function frontend_show_join_network_window(arg) {
  selectedNetworkRow = arg.closest('tr');
  document.getElementById('join_window').style.display = 'block';
}

function frontend_submit_join_network() {
  if (!selectedNetworkRow?.cells.length) {
    console.log("Invalid Network!");
    return;
  }
  const root = serializeFormToJson(document.getElementById("join_network_table"));
  root.index = parseInt(selectedNetworkRow.cells[0].textContent, 10);
  if (root.hasOwnProperty("defaultRoute") && root.defaultRoute == "on")
    root.defaultRoute = 1;
  else
    root.defaultRoute = 0;

  http_server_join_thread_network(root);
  document.getElementById('join_window').style.display = "none"
}

function frontend_cancel_join_network() {
  const item = document.getElementById('join_window');
  item.style.display = "none"
  return false;
}

function frontend_join_type_select(data) {
  if (data.options[data.selectedIndex].value == "network_key_type") {
    document.getElementById('join_network_key').style.display = 'block'
    document.getElementById('join_thread_pskd').style.display = 'none'
  } else if (data.options[data.selectedIndex].value == "thread_pskd_type") {
    document.getElementById('join_network_key').style.display = 'none'
    document.getElementById('join_thread_pskd').style.display = 'block'
  }
}

function handle_form_response_message(arg, form_id) {
  const item = document.getElementById(form_id);
  if (arg.hasOwnProperty("error") && !arg.error) {
    if (arg.result == "successful") {
      item.style.color = "green";
      item.innerHTML = arg.message;
    } else {
      item.style.color = "red";
      item.innerHTML = arg.message;
    }
  } else {
    item.style.color = "red";
    item.innerHTML = "Try against.";
  }
}

function http_server_upload_form_network_table() {
  const item = document.getElementById("form_tip");
  item.style.color = "green";
  item.style.display = 'block';

  const root = serializeFormToJson(document.getElementById("network_form"));
  if (root.hasOwnProperty("defaultRoute") && root.defaultRoute == "on")
    root.defaultRoute = 1;
  else
    root.defaultRoute = 0;
  if (root.hasOwnProperty("defaultRoute") && root.defaultRoute != "")
    root.channel = parseInt(root.channel);

  apiRequest({
    url : '/form_network',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'POST',
    dataType : "json",
    data : JSON.stringify(root),
    success : function(arg) {
      if (arg != {})
        handle_form_response_message(arg, "form_tip");
    }
  })
}

function decode_thread_status_package(statusPackage) {
  if (statusPackage.error)
    return;

  document.getElementById("ipv6-link_local_address").innerHTML =
      statusPackage.result["IPv6:LinkLocalAddress"];
  document.getElementById("ipv6-routing_local_address").innerHTML =
      statusPackage.result["IPv6:RoutingLocalAddress"];
  document.getElementById("ipv6-mesh_local_address").innerHTML =
      statusPackage.result["IPv6:MeshLocalAddress"];
  document.getElementById("ipv6-mesh_local_prefix").innerHTML =
      statusPackage.result["IPv6:MeshLocalPrefix"];

  document.getElementById("network-name").innerHTML =
      statusPackage.result["Network:Name"];
  document.getElementById("network-panid").innerHTML =
      statusPackage.result["Network:PANID"];
  document.getElementById("network-partition_id").innerHTML =
      statusPackage.result["Network:PartitionID"];
  document.getElementById("network-xpanid").innerHTML =
      statusPackage.result["Network:XPANID"];
  document.getElementById("network-baid").innerHTML =
      statusPackage.result["Network:BorderAgentID"];

  document.getElementById("openthread-version").innerHTML =
      statusPackage.result["OpenThread:Version"];
  document.getElementById("openthread-version_api").innerHTML =
      statusPackage.result["OpenThread:Version API"];
  document.getElementById("openthread-role").innerHTML =
      statusPackage.result["RCP:State"];
  document.getElementById("openthread-PSKc").innerHTML =
      statusPackage.result["OpenThread:PSKc"];

  document.getElementById("rcp-channel").innerHTML =
      statusPackage.result["RCP:Channel"];
  document.getElementById("rcp-EUI64").innerHTML = statusPackage.result["RCP:EUI64"];
  document.getElementById("rcp-txpower").innerHTML =
      statusPackage.result["RCP:TxPower"];
  document.getElementById("rcp-version").innerHTML =
      statusPackage.result["RCP:Version"];

  document.getElementById("WPAN-service").innerHTML =
      statusPackage.result["WPAN service"];

  document.getElementById("t-ipv6-link_local_address").innerHTML =
      statusPackage.result["IPv6:LinkLocalAddress"];
  document.getElementById("t-ipv6-routing_local_address").innerHTML =
      statusPackage.result["IPv6:RoutingLocalAddress"];
  document.getElementById("t-ipv6-mesh_local_address").innerHTML =
      statusPackage.result["IPv6:MeshLocalAddress"];
  document.getElementById("t-ipv6-mesh_local_prefix").innerHTML =
      statusPackage.result["IPv6:MeshLocalPrefix"];

  document.getElementById("t-network-name").innerHTML =
      statusPackage.result["Network:Name"];
  document.getElementById("t-network-panid").innerHTML =
      statusPackage.result["Network:PANID"];
  document.getElementById("t-network-partition_id").innerHTML =
      statusPackage.result["Network:PartitionID"];
  document.getElementById("t-network-xpanid").innerHTML =
      statusPackage.result["Network:XPANID"];
  document.getElementById("t-network-baid").innerHTML =
      statusPackage.result["Network:BorderAgentID"];

  document.getElementById("t-openthread-version").innerHTML =
      statusPackage.result["OpenThread:Version"];
  document.getElementById("t-openthread-version_api").innerHTML =
      statusPackage.result["OpenThread:Version API"];
  document.getElementById("t-openthread-role").innerHTML =
      statusPackage.result["RCP:State"];
  document.getElementById("t-openthread-PSKc").innerHTML =
      statusPackage.result["OpenThread:PSKc"];

  document.getElementById("t-rcp-channel").innerHTML =
      statusPackage.result["RCP:Channel"];
  document.getElementById("t-rcp-EUI64").innerHTML = statusPackage.result["RCP:EUI64"]
  document.getElementById("t-rcp-txpower").innerHTML =
      statusPackage.result["RCP:TxPower"];
  document.getElementById("t-rcp-version").innerHTML =
      statusPackage.result["RCP:Version"];

  document.getElementById("t-WPAN-service").innerHTML =
      statusPackage.result["WPAN service"];
}

function http_server_get_thread_network_properties() {
  apiRequest({
    url : '/get_properties',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'GET',
    dataType : "json",
    data : "",
    success : function(arg) {
      decode_thread_status_package(arg);
    }
  })
}

function http_server_add_prefix_to_thread_network() {
  const root = serializeFormToJson(document.getElementById("network_setting"));
  if (root.hasOwnProperty("defaultRoute") && root.defaultRoute == "on")
    root.defaultRoute = 1;
  else
    root.defaultRoute = 0;

  apiRequest({
    url : '/add_prefix',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'POST',
    dataType : "json",
    data : JSON.stringify(root)
  })
}

function http_server_delete_prefix_from_thread_network() {
  const root = serializeFormToJson(document.getElementById("network_setting"));
  apiRequest({
    url : '/delete_prefix',
    async : true,
    contentType : 'application/json;charset=utf-8',
    type : 'POST',
    dataType : "json",
    data : JSON.stringify(root)
  })
}

function http_server_thread_network_commissioner() {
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
}
