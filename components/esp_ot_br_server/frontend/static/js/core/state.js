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
    deviceMode: 0,
    networkStatus: { mode: 0, ip: "" },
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

export function setFlashFailed(fail) {
    if (typeof fail !== "boolean") {
        console.warn("Invalid flash.failed (expected boolean):", fail);
        return false;
    }
    state.flash.failed = fail;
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