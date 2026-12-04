/*
Hierhin kommen deine Konstanten:
- MODES
- NET_STATE
- Firmware-Repository-URLs
- Anzahl der unterstützten Betriebsmodi
*/

export const API_TIMEOUT = 10000;

export const POLLING_INTERVAL = 3000;

export const MODES = [
  { name: 'Thread OTBR',            icon: 'icon-thread', group: 'thread',  isCoordinator: false },
  { name: 'Zigbee Coordinator USB',  icon: 'icon-zigbee', group: 'zigbee',  isCoordinator: true  },
  { name: 'Zigbee Coordinator Net',  icon: 'icon-zigbee', group: 'zigbee',  isCoordinator: true  },
  { name: 'Zigbee Router',           icon: 'icon-zigbee', group: 'zigbee',  isCoordinator: false },
];

export const NET_STATE = {
  0: {label: 'Initializing', icon: 'icon-softap',   isAccessPoint: false},
  1: {label: 'Ethernet',     icon: 'icon-ethernet', isAccessPoint: false},
  2: {label: 'WiFi',         icon: 'icon-wifi',     isAccessPoint: false},
  3: {label: 'SoftAP',       icon: 'icon-softap',   isAccessPoint: true},
  4: {label: 'ETH Retry',    icon: 'icon-ethernet', isAccessPoint: false},
  5: {label: 'WiFi Retry',   icon: 'icon-wifi',     isAccessPoint: false}
};

export const numberOfModeBoxes = 4;

export const RCP_RELEASES_URL = 'https://api.github.com/repos/codm/czc-ot-rcp-fw/releases';

export const ESP_RELEASES_URL = 'https://api.github.com/repos/codm/czc-unified/releases';

export const ZB_MANIFEST_URL  = 'https://raw.githubusercontent.com/codm/CZC/refs/heads/zb_fws/ti/manifest.json';
