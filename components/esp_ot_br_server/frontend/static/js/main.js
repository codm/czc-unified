import { initDevice } from "./modules/device.js";
import { initNetwork } from "./modules/network.js";
import { initFirmware } from "./modules/firmware.js";
import { initZigbee } from "./modules/zigbee.js";
import { initOpenThread } from "./modules/thread.js";
import { initTopology } from "./modules/topology.js";
import { initFlash } from "./modules/flash.js";

import { initEventSource } from "./core/events.js";
import { initNavigation } from "./ui/navigation.js";
import { initNotifications } from "./ui/notifications.js";

async function initializeFrontend() {
    try {
        initNavigation();
        initNotifications();
        initFirmware();
        initFlash();
        initZigbee();
        initOpenThread();
        initTopology();

        const deviceInitialization = initDevice();
        initNetwork();
        initEventSource();
        await deviceInitialization;
    } catch (error) {
        console.error("Frontend initialization failed:", error);
    }
}

document.addEventListener("DOMContentLoaded", initializeFrontend);