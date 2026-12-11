## Wichtigste offene Punkte

1. **Topologie kann fremde SVG-Inhalte entfernen.**  
   `topology.js:223` löscht mit `d3.selectAll("svg > *").remove()` Kinder *aller* SVGs. Das trifft auch das Icon-Sprite in `index.html:17`. Der Selektor muss auf das Topologie-SVG begrenzt werden. Beim erneuten Zeichnen wird außerdem jedes Mal ein neuer Tooltip angelegt.

2. **Fehlerhafte Antwortprüfung im Thread-Formular.**  
   `thread.js:212` vergleicht `arg != {}`. Objektvergleiche prüfen hier die Referenz, nicht ob das Objekt leer ist; die Prüfung erfüllt ihren Zweck also nicht.

3. **API-Daten werden als HTML eingesetzt.**  
   In `thread.js:180` und `topology.js:157` landen Werte aus Antworten in `innerHTML`. Für reine Textwerte sollte `textContent` verwendet werden; Firmware-URLs aus externen Metadaten sollten außerdem validiert werden.

4. **Netzwerkstatus wird nicht an jeder Stelle im Store aktualisiert.**  
   `network.js:290` fragt beim WLAN-Polling ebenfalls den Netzwerkstatus ab, aktualisiert dabei aber nicht `state.js`. Damit kann der Store hinterherhinken.

5. **Fehler können unbemerkt bleiben oder den Ablauf blockieren.**  
   `device.js` fängt den Initialisierungsfehler ohne Meldung ab und setzt einen Fallback-Modus. In `firmware.js` fehlt nach der Firmware-Auswahl ein `.catch()`; bei fehlender URL oder Request-Fehler kann der Ablauf ohne verständliche Rückmeldung enden. Auch einige Thread- und Flash-Requests haben keine lokale Fehlerbehandlung.

6. **Zustände und Module sind noch nicht durchgehend konsistent.**  
   Die Startwerte in `state.js` verwenden für Modus und Netzwerkstatus andere Formen als die später gespeicherten Werte. Die Setter validieren diese Werte nicht. `selectedMode` wird außerdem weiterhin aus einer CSS-Klasse abgeleitet. Die großen Module `thread.js`, `topology.js` und `firmware.js` sollten erst nach Tests aufgeteilt werden. `modal.js`, `formatting.js` und `validation.js` sind derzeit nur Platzhalter.

## Todo und empfohlene Reihenfolge

- [ ] **Dynamische Ausgabe absichern:** API- und Manifestwerte als Text darstellen; externe Firmware- und Info-URLs prüfen.
Was du für „Dynamische Ausgabe absichern“ tun kannst
1. API-Werte als Text einsetzen. In thread.js werden arg.message und zahlreiche Werte aus statusPackage.result noch mit innerHTML eingefügt. Verwende dafür textContent — gegebenenfalls über eine kleine Hilfsfunktion, die fehlende Werte als leeren Text behandelt. Dasselbe gilt für den dynamischen Netzwerknamen in topology.js. innerHTML sollte nur für fest definierte Markup-Vorlagen bleiben, nicht für API-Antworten.

2. Manifest- und API-URLs vor Verwendung prüfen. In firmware.js stammen link und notes aus dem Manifest. notes_link landet direkt in a.href; link wird an die Flash-Funktion weitergegeben. manifest_extract_url akzeptiert zudem HTTP-Links. Prüfe jede URL mit dem URL-Parser: nur https:, keine Zugangsdaten in der URL und passende exakte Hostnamen. Für Firmware-Downloads sollte die erlaubte Host-/Pfadliste enger sein als für Info-Links. Ungültige URLs sichtbar ablehnen statt sie zu verwenden.

3. Auch die Flash-API absichern. Die sichtbaren Handler in esp_br_web.c prüfen die URL zunächst nur darauf, ob sie ein String ist, und reichen sie an den Firmware-Callback weiter. Prüfe, ob dieser Callback URL und erlaubte Quelle validiert; falls nicht, gehört die Prüfung auch dorthin. Eine reine Frontend-Prüfung lässt sich umgehen, indem man die Flash-API direkt aufruft. (TODO für Ole und das Backend!!!)

4. Dynamisches Navigations-Markup vermeiden. navigation.js baut die Sidebar mit innerHTML aus data-*-Attributen. Diese Werte kommen derzeit aus statischem HTML, aber robuster ist es, Elemente mit createElement, textContent und geprüften href-Werten aufzubauen.


- [ ] **Zustand und Fehlerpfade festlegen:** gültige Initialwerte und erlaubte Formen für `state.js` definieren; bei API-, Firmware- und Flash-Fehlern eine sichtbare und konsistente Meldung sicherstellen.


Firmware- und Flashfehler durchgängig abdecken. Ungültige Firmware-URLs und fehlgeschlagene Firmwarelisten werden bereits sichtbar behandelt. Prüfe noch die Fehler beim Starten eines RCP-Flashs und den Fall, dass Flash-Statusereignisse ausbleiben. Die Flash-Ergebnisanzeige in status.js sollte Erfolg und Fehlschlag auch dann sichtbar anzeigen, wenn das Statusfenster noch nicht aktiv ist. (Backend aufgabe für Ole, der RCP Callback sendet status:flashing bevor der flash beginnt oder sicher ist. scheitert der Flash wird es nicht sichtbar im frontend)

Handshake mit dem backend beim RCP Callback machen -> dann Umbau der Watchdog struktur

Fehlerfälle gezielt testen. Mindestens: ungültiger Modus/Netzwerkstatus, Geräte-API nicht erreichbar, HTTP-Fehler, Firmwareliste nicht ladbar, abgelehnte Download-URL, Flash-Request fehlgeschlagen und Flash-Fehlerereignis. Dabei auf eine verständliche Meldung und einen weiterhin konsistenten Zustand achten.

- [ ] **Gezielte Regressionstests ergänzen:** insbesondere Topologie inklusive Icon-Sprite, Formularantworten, Geräte-/Netzwerkzustand und Flash-Erfolg/-Fehler testen.
- [ ] **Große Module schrittweise aufteilen:** erst nach den Tests und mit unverändertem Verhalten; nach jedem Schnitt Tests und Lint ausführen.
- [ ] **ESP32-Endprüfung:** Frontend komprimieren, SPIFFS-Image und Firmware bauen, beides flashen und Thread-, Zigbee-, SoftAP-, Netzwerk- und Flash-Abläufe auf dem Gerät prüfen.

Für jede Änderung: **kleiner Schritt → gezielter Test → Lint/Syntaxprüfung → ESP-IDF-/SPIFFS-Build**. So lassen sich Fehler wie der globale SVG-Selektor früh erkennen, ohne einen großen Umbau auf einmal debuggen zu müssen.