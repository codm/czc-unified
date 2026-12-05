/*
Hier gehören gemeinsam genutzte Zustände hinein, beispielsweise:
- Aktueller ESP32-Betriebsmodus
- Aktueller Netzwerkstatus
- Verbindungsstatus
- Initialisierungsstatus
Nicht jede lokale Variable gehört hierher. Nur Zustände, die tatsächlich von mehreren Modulen benötigt werden.
*/

/**
 * Class state with all relevant global states -> single source of truth
 */
const state = {
    deviceMode: 'idle',
    networkStatus: 'disconnected',
    flash: {
        failed: false,
        firstBoot: true
    }
};

/**
 * Getter
 */
export function getDeviceMode() {
    return state.deviceMode;
}

export function getNetworkStatus() {
    return state.networkStatus;
}

export function getFlashFailed() {
    return state.flash.failed;
}

export function getFlashFirstBoot() {
    return state.flash.firstBoot;
}

/**
 * Setter
 */

export function setDeviceMode(mode) {
    state.deviceMode = mode;
}

export function setNetworkStatus(status) {
    state.networkStatus = status;
}

export function setFlashFailed(fail) {
    state.flash.failed = fail;
}

export function setFlashFirstBoot(first) {
    state.flash.firstBoot = first;
}