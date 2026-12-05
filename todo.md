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

- [ ] **Prüfgrundlage einrichten:** ESLint für Browser-ES-Module, einheitliche Formatierung und einen kleinen Test-/Smoke-Test-Einstieg. Zuerst den Ist-Stand dokumentieren.
- [ ] **Korrektheitsfehler beheben:** SVG-Auswahl begrenzen, Objekt-Leerprüfung korrigieren, `channel` anhand des richtigen Felds konvertieren und WLAN-Polling mit dem zentralen Netzwerkstatus synchronisieren.
- [ ] **Dynamische Ausgabe absichern:** API- und Manifestwerte als Text darstellen; externe Firmware- und Info-URLs prüfen.
- [ ] **Zustand und Fehlerpfade festlegen:** gültige Initialwerte und erlaubte Formen für `state.js` definieren; bei API-, Firmware- und Flash-Fehlern eine sichtbare und konsistente Meldung sicherstellen.
- [ ] **Gezielte Regressionstests ergänzen:** insbesondere Topologie inklusive Icon-Sprite, Formularantworten, Geräte-/Netzwerkzustand und Flash-Erfolg/-Fehler testen.
- [ ] **Große Module schrittweise aufteilen:** erst nach den Tests und mit unverändertem Verhalten; nach jedem Schnitt Tests und Lint ausführen.
- [ ] **ESP32-Endprüfung:** Frontend komprimieren, SPIFFS-Image und Firmware bauen, beides flashen und Thread-, Zigbee-, SoftAP-, Netzwerk- und Flash-Abläufe auf dem Gerät prüfen.

Für jede Änderung: **kleiner Schritt → gezielter Test → Lint/Syntaxprüfung → ESP-IDF-/SPIFFS-Build**. So lassen sich Fehler wie der globale SVG-Selektor früh erkennen, ohne einen großen Umbau auf einmal debuggen zu müssen.