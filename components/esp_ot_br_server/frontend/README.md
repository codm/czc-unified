# Frontend

Single-page web application served from the SPIFFS partition of the ESP32. All assets are gzip-compressed at build time and served with `Content-Encoding: gzip`. JavaScript modules under `static/js/` are served with the `application/javascript` MIME type. After changing frontend assets, rebuild and flash the SPIFFS image as well as the application; an application-only OTA does not update the web assets. With `CONFIG_SPIFFS_OBJ_NAME_LEN=32`, keep SPIFFS-relative paths (for example, `/static/js/modules/thread.js`) within 31 characters; the setting includes the null terminator.

---

## Technology Stack

| Tool | Purpose |
|---|---|
| Vanilla JavaScript | All logic — no framework, no build step |
| jQuery 3.x | AJAX helpers and DOM queries |
| Bootstrap 3.3.7 | Responsive grid and basic components |
| Mermaid | Diagrams (not used at runtime, only in docs) |

---

## File Structure

```
frontend/
├── index.html              Main SPA
├── wifi_config.html        SoftAP captive-portal page
└── static/
    ├── js/                 Modular frontend logic
    │   ├── main.js
    │   ├── core/
    │   ├── modules/
    │   ├── ui/
    │   └── util/
    └── style.css
```

---

## App State and Device Modes

Shared frontend state lives in `static/js/core/state.js`. Device operating modes
are described by `MODES` in `static/js/core/config.js` and are loaded from
`GET /device/mode` by `initDevice()` in `static/js/modules/device.js`.

Device mode and network mode are separate state values. Device mode controls
which sections and navigation entries are visible; network mode describes the
network connection and is displayed in the network badge.

| Index | Mode |
|---|---|
| 0 | Thread OTBR |
| 1 | Zigbee Coordinator USB |
| 2 | Zigbee Coordinator Network/TCP |
| 3 | Zigbee Router |

`_applyDeviceMode()` in `modules/device.js` updates the overview and mode badge,
then asks `ui/navigation.js` to update section visibility and the sidebar.

### Mode behavior to preserve during the refactor

These are functional mode distinctions, independent of how the current or future
code implements them:

| Index | Display name | Group | Coordinator | Icon |
|---|---|---|---|---|
| 0 | Thread OTBR | `thread` | No | `icon-thread` |
| 1 | Zigbee Coordinator USB | `zigbee` | Yes | `icon-zigbee` |
| 2 | Zigbee Coordinator Network/TCP | `zigbee` | Yes | `icon-zigbee` |
| 3 | Zigbee Router | `zigbee` | No | `icon-zigbee` |

Thread-only sections, Zigbee sections, and coordinator-only sections must remain
visible in the corresponding modes. The current implementation expresses this
with `data-modes` attributes and `applySectionVisibility()` in
`static/js/ui/navigation.js`. Earlier README text described equivalent
visibility using `mode-thread`, `mode-zigbee`, and `mode-coordinator` classes on
`<body>`:

| Earlier body class | Modes |
|---|---|
| `mode-thread` | 0 |
| `mode-zigbee` | 1, 2, 3 |
| `mode-coordinator` | 1, 2 |

Those classes are not currently used; preserve the mode-to-section behavior,
not necessarily that older CSS mechanism.

---

## First Boot — Mode Selection Dialog

`initDevice()` requests `GET /device/mode`. When the response has
`device_setup: false`, it opens `#mode-selection-modal`. There is no separate
network-waiting overlay or connectivity poll in the current frontend flow.

### First-boot behavior requirement from the previous README

The previous README specified additional setup behavior that should not be lost
during the refactor:

1. If `device_setup` is false, show `#internet-waiting-overlay` instead of
   immediately asking the user to choose a mode.
2. Poll `GET /network/status` every 2 seconds until the network is connected.
3. Hide the waiting overlay and show `#mode-selection-modal`.
4. The mode dialog presents four cards. Selecting a card highlights it and
   reveals the confirmation action.

**Parity gap:** the current modular `initDevice()` shows
`#mode-selection-modal` immediately when `device_setup` is false; it does not
perform the network-waiting flow above. Keep this requirement visible when
planning or implementing the refactor rather than treating the current behavior
as the intended feature.

```
GET /device/mode
    │
    ├── device_setup: true  → apply the current device mode
    │
    └── device_setup: false → [current code] show #mode-selection-modal
                             [parity behavior] wait for network, then show it
```

After a mode is selected, `confirmModeSelection()` fetches a trusted RCP firmware
URL. It sets the shared `flash.firstBoot` flag, hides the mode-selection dialog,
and sends `POST /flash/rcp` with the URL and selected mode. A successful RCP flash
causes the frontend to reload so it can initialize in the selected mode.

The previous README described marking the mode dialog with a `data-flashing`
attribute. The current code uses the shared `flash.firstBoot` state instead; the
behavior to preserve is that a successful first-boot RCP flash reloads the
frontend.

See [Flash dialog and event flow](#flash-dialog-and-event-flow) for how the
separate flash-status dialog is driven during this RCP update.

---

## Navigation and Section Visibility

The sidebar links correspond to `<section id="...">` elements. Clicking a link scrolls the page to that section.

Thread-only sections (hidden in Zigbee mode):
- Scan, Form, Settings, Status, Topology

Zigbee-only sections (hidden in Thread mode):
- MQTT, Security

Coordinator-only sections (hidden in Router and Thread mode):
- ZigbeeConnection

Always visible:
- Overview, Network, Firmware, Debug

---

## RCP Flash Dialog

Opened by `frontend_flash_rcp_button()`. The dialog contains three tabs:

| Tab | Firmware source | Mode currently configured in code |
|---|---|---|
| Thread | GitHub Releases API (`czc-ot-rcp-fw`) | 0 |
| Zigbee Coordinator | `manifest.json` → `coordinator` key | 1 (USB, currently hardcoded) |
| Zigbee Router | `manifest.json` → `router` key | 3 |

### Firmware info fetchers

Two functions fetch and parse firmware metadata into a common shape:

```js
// FirmwareEntry
{
  version:    string  // release tag or version string, e.g. "V1.0.0" / "20250403"
  link:       string  // direct .bin download URL
  notes_link: string  // URL of the release page or changelog
}
```

| Function | Source | `notes_link` |
|---|---|---|
| `fetch_github_firmwares(url)` | GitHub Releases API | `html_url` of the release |
| `fetch_manifest_firmwares(url, mode)` | Manifest JSON | first URL extracted from `notes` field |

Both return a jQuery Promise. Usage:

```js
fetch_github_firmwares(ESP_RELEASES_URL)
  .done(function(list) { /* list is FirmwareEntry[] */ })
  .fail(onError);

fetch_manifest_firmwares(ZB_MANIFEST_URL, 'coordinator')
  .done(function(list) { ... });
```

The `notes` field in the manifest can be a bare URL (`https://...`) or a Markdown link (`[text](url)`). `manifest_extract_url()` handles both cases.

Release and manifest URLs are checked against the HTTPS host and path policies in
`static/js/core/config.js` before fetching, displaying, or submitting them for flashing.
Update those policies when firmware or information sources change. This frontend
validation does not replace URL validation in the device-side flash implementation.

### Manifest format

The Zigbee manifest (`ZB_MANIFEST_URL`) has this structure:

```json
{
  "coordinator": {
    "CC2652P7": {
      "filename.bin": { "ver": "20250403", "link": "https://...", "notes": "https://...", "baud": "115200" }
    }
  },
  "router": { ... },
  "thread": {}
}
```

`parse_zb_manifest(data, type)` iterates `data[type]` → device → entries and builds a flat firmware list.

### Coordinator transport toggle

**Behavior to preserve from the previous README:** the Coordinator tab exposes
a sub-row with USB/UART and Network/TCP choices. The selected transport must be
sent with the flash request as mode `1` (USB) or `2` (Network/TCP); the Router
tab sends mode `3`.

**Parity gap:** the current `modules/firmware.js` builds Coordinator firmware
entries with mode `1` unconditionally. The transport selection is not currently
wired into that flash flow, so do not treat the USB-only behavior as the
intended feature.

### Flash dialog and event flow

The frontend has distinct modal roles:

- `#mode-selection-modal` is the first-boot device-mode chooser.
- `#flash_window` is the firmware picker and, for RCP updates, the flash-progress
  dialog. Its contents are switched from the firmware list to the progress
  template in `ui/status.js`.
- `#log_window` is the general notification dialog. The ESP OTA flow currently
  uses this for its start/result message; it is not the SSE progress dialog.

`main.js` initializes the `EventSource` through `core/events.js`. That module
parses events from `/events` and routes flash events to `ui/status.js`:

| SSE event | Payload | Frontend behavior |
|---|---|---|
| `device_state` | `{"mode":"flashing"}` (optionally with `phase`) | `mode === "flashing"` opens or refreshes the progress dialog. A later normal/setup state closes and resets it unless a flash failure is being kept visible. |
| `flash_progress` | `{"target":"rcp","phase":"downloading","percent":42.5}` | Updates the phase label and progress bar. It can also create the progress view if it is not active yet. |
| `flash_complete` | `{"target":"rcp","success":true}` or `{"target":"rcp","success":false,"error":"..."}` | Shows completion or failure. A failed flash remains visible with its close button; a successful manual flash is closed automatically. |

For an RCP flash, the flow is:

1. A firmware row validates the download URL, hides the picker, and sends
   `POST /flash/rcp` with `url` and `type`.
2. The backend responds that the flash has started, then the RCP updater emits
   `device_state` with mode `flashing`.
3. The updater emits `flash_progress` while downloading and writing, then emits
   `flash_complete` followed by a normal `device_state`.
4. `core/events.js` routes those events to `ui/status.js`. That module manages
   the progress template and the flash-failure state in `core/state.js`.

On successful completion, a first-boot flash schedules a page reload after about
1.5 seconds. A successful manual RCP flash schedules the dialog to close after
about 2 seconds; the following normal device-state event may close it sooner.
On failure, the dialog remains open until the user closes it.

The current RCP updater emits progress phases `downloading` and `writing`.
Although event payloads include `target`, the current progress UI does not use it
to distinguish targets.

**ESP OTA behaves differently:** `POST /flash/esp` starts an ESP update that
reboots the device on success. The frontend displays the HTTP start/result
message in `#log_window`, then polls the page until the device is reachable and
reloads. The current `OtaUpdater` does not emit the flash SSE events, so ESP OTA
does not show the RCP progress dialog or a live progress bar.

### Flash flow

Each firmware-list row's button calls either `do_esp_flash_with_url(url)` or
`do_rcp_flash_with_url(url, mode)`, depending on which chip the row is for.

- **RCP** — sends `POST /flash/rcp { "url": "...", "type": mode }`. Flashing is
  live (no ESP reboot); the SSE-driven `#flash_window` status view shows progress
  and the result. First-boot flashes use the same event flow.
- **ESP** — sends `POST /flash/esp { "url": "..." }`. This *does* still reboot the device
  (a real ESP-IDF OTA update). On a successful response,
  `do_esp_flash_with_url()` calls `pollUntilOnline()` to wait for the device to
  come back, then reloads the page.

---

## Adding New Sections

### 1. Add the HTML section

All sections live in `index.html` as `<section>` elements inside the main content area. The minimum structure is:

```html
<section id="MyFeature"
         class="page-section hidden"
         data-modes="thread"
         data-nav-label="My Feature"
         data-nav-icon="icon-settings">
  <div class="container">
    <div class="section-header default-margin">
      <h2>My <span class="text-primary">Feature</span></h2>
      <p>Short description shown below the heading.</p>
    </div>
    <div class="content-panel">
      <div class="form-card">
        <!-- content here -->
      </div>
    </div>
  </div>
</section>
```

- `class="page-section hidden"` — always include `hidden` for mode-specific sections; omit it for sections that are always visible.
- `data-modes` — controls when the section is shown (see table below).
- `data-nav-label` — the label that appears in the sidebar navigation link.
- `data-nav-icon` — the icon id (from the SVG sprite) for the sidebar link. Omit to show the link without an icon.

### 2. Sidebar navigation

The sidebar is built automatically from the `data-nav-label` and `data-nav-icon` attributes of all visible sections. **No manual sidebar-link markup is needed** — `buildSidebar()` in `static/js/ui/navigation.js` generates the links after the device mode is fetched.

### 3. Visibility — data-modes values

| Value | When visible |
|---|---|
| `all` | Always (Network, Firmware, Debug, Overview) |
| `thread` | Thread OTBR mode only (mode 0) |
| `zigbee` | Any Zigbee mode (modes 1, 2, 3) |
| `coordinator` | Zigbee Coordinator only (modes 1 and 2) |

Multiple values can be combined with a space: `data-modes="thread coordinator"`.

### 4. Adding a new mode

To add a mode, update `MODES` in `static/js/core/config.js` and the visibility
rules in `isSectionVisible()` in `static/js/ui/navigation.js`. Then use the
corresponding `data-modes` value on the section.

### 5. Add JavaScript logic

Put feature logic in its owning module under `static/js/modules/`. Register
handlers from that module's `init...()` function with `registerActions()` in
`static/js/util/dom.js`, then connect controls in the HTML with `data-action`.
Use `data-action-args` for JSON arguments; `$element` and `$value` resolve to
the triggering element and its current value. The shared dispatcher delegates
`click` and `change` events, including for controls added dynamically. For
on-demand data, follow the `IntersectionObserver` pattern in
`modules/network.js`:

```javascript
// modules/my-feature.js
import { registerActions } from '../util/dom.js';

// PUBLIC
export function initMyFeature() {
  registerActions({ saveMyFeature: _onSaveMyFeature });
}

// PRIVATE
// DOM ACTIONS
function _onSaveMyFeature() {
  // Handle the action.
}
```

```html
<button data-action="saveMyFeature">Save</button>
```

Mark exported module APIs with `// PUBLIC` and internal functions with
`// PRIVATE`. Action callbacks belong in a `// DOM ACTIONS` subsection under
`// PRIVATE`, after the other private helpers, and use `_on...` names; keep the
HTML action key with an explicit mapping. Other private handlers use
`_handle...` or a name describing their internal role.

`wifi_config.html` is a separate captive-portal page and loads its own
`static/js/wifi-config.js` module. It uses `fetch` because that page does not
load the jQuery transport used by the main application.

---

## Network Configuration

The Network section loads lazily on first scroll into view (IntersectionObserver). It calls `_loadNetworkConfig('wifi')` and `_loadNetworkConfig('ethernet')`, which each call the respective `GET /network/wifi` or `GET /network/ethernet` endpoint and populate the form.

The `toggleStaticIpFields` action enables or disables the static IP input fields.

Save buttons use the `saveNetworkConfig` action, which sends:
```
POST /network/wifi      { ssid, password, dhcp, ip, gateway, dns }
POST /network/ethernet  { dhcp, ip, gateway, dns }
```

---

## Zigbee Connection Section

Visible only in coordinator mode (modes 1 and 2). Shows two buttons: **USB / UART** and **Network / TCP**.

`_applyDeviceMode()` sets the active button based on the current mode. Clicking a button uses the `setZigbeeTransport` action:

1. Updates button active states
2. Shows status text "Switching — device will reboot..."
3. Sends `POST /device/mode { "mode": 1 or 2 }`
4. On response: shows "Rebooting..." and reloads after 15 seconds

---

## API Endpoints Used by the Frontend

| Method | Path | Used for |
|---|---|---|
| `GET` | `/device/mode` | First boot check, current mode display |
| `POST` | `/device/mode` | Zigbee transport switch (coordinator USB &lt;-&gt; Net) |
| `POST` | `/device/loglevel` | Debug page — set ESP32 log level (`{"mode": <int>}`, 1=Error .. 5=Verbose) |
| `GET` | `/network/status` | Polling for internet connectivity (first boot) |
| `GET` | `/network/wifi` | Load WiFi config form |
| `POST` | `/network/wifi` | Save WiFi config |
| `GET` | `/network/ethernet` | Load Ethernet config form |
| `POST` | `/network/ethernet` | Save Ethernet config |
| `POST` | `/flash/rcp` | Flash CC2652 RCP live with a specific firmware URL + mode — no reboot; used for first-boot setup and manual re-flash |
| `POST` | `/flash/esp` | OTA update of the ESP32 — reboots on success |
| `GET` | `/get_properties` | OpenThread network properties (Thread mode) |
| `GET` | `/node` | OpenThread node info |
| `GET` | `/topology` | Thread network topology graph |
