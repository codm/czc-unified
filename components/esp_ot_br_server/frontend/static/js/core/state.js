/*
Hier gehören gemeinsam genutzte Zustände hinein, beispielsweise:
- Aktueller ESP32-Betriebsmodus
- Aktueller Netzwerkstatus
- Verbindungsstatus
- Initialisierungsstatus
Nicht jede lokale Variable gehört hierher. Nur Zustände, die tatsächlich von mehreren Modulen benötigt werden.
*/

export const FLASH_STATUS = Object.freeze({
    STOPPED: "stopped",
    RUNNING: "running",
    FAILED: "failed",
    UNKNOWN: "unknown",
    SUCCEEDED: "succeeded"
});

const ALLOWED_FLASH_STATUSES = new Set(Object.values(FLASH_STATUS));

/**
 * Class state with all relevant global states -> single source of truth
 */
const state = {
    deviceMode: 0, // 0-3
    networkStatus: { mode: 0, ip: "" }, // mode: 0-5
    flash: {
        status: FLASH_STATUS.STOPPED,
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

export function getFlashStatus() {
    return state.flash.status;
}

export function getFlashFirstBoot() {
    return state.flash.firstBoot;
}

/**
 * Setter
 */

export function setDeviceMode(mode) {
    if (!Number.isInteger(mode) || mode < 0 || mode > 3) {
        console.warn("Invalid deviceMode:", mode);
        return false;
    }
    state.deviceMode = mode;
    return true;
}

export function setNetworkStatus(status) {
    if (!(typeof status === "object"
        && status !== null
        && !Array.isArray(status))) {
        console.warn("Invalid networkStatus (expected object):", status);
        return false;
    }

    const nextMode = status.mode;
    if (!Number.isInteger(nextMode) || nextMode < 0 || nextMode > 5) {
        console.warn("Invalid networkStatus.mode:", nextMode);
        return false;
    }

    if (typeof status.ip !== "string") {
        console.warn("Invalid networkStatus.ip (expected string):", status.ip);
        return false;
    }

    const nextIp = status.ip.trim();

    state.networkStatus = {
        ...status,
        mode: nextMode,
        ip: nextIp
    };
    return true;
}

export function setFlashStatus(value) {
    if (typeof value !== "string") {
        console.warn("Invalid flash.status (expected string):", value);
        return false;
    }
    if (!ALLOWED_FLASH_STATUSES.has(value)) {
        console.warn("Invalid flash.status (expected one of the following { STOPPED, RUNNING, FAILED, UNKNOWN, SUCCEEDED }:", value);
        return false;
    }
    state.flash.status = value;
    return true;
}

export function setFlashFirstBoot(first) {
    if (typeof first !== "boolean") {
        console.warn("Invalid flash.firstBoot (expected boolean):", first);
        return false;
    }
    state.flash.firstBoot = first;
    return true;
}