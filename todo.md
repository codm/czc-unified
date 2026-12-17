Module nach Verantwortlichkeit schneiden

thread.js schrittweise entflechten: Formular, Netzwerksuche/-beitritt, Eigenschaften und Präfixverwaltung sind zwar alle Thread-Funktionen, aber unterschiedliche Abläufe. Nach Use-Case trennen, nicht bloß nach Funktionszahl.

Topologie in Datenaufbereitung und Darstellung teilen: topology.js ruft Daten ab, wandelt sie um und rendert D3. Eine getrennte, möglichst reine Datenaufbereitung wäre einfacher zu testen.

Bei Wachstum device.js und network.js enger schneiden: Gerätemodus und Geräte-/LED-Einstellungen beziehungsweise Netzwerkstatus und Netzwerkkonfiguration sind derzeit jeweils zusammengefasst. Das ist weniger dringend als Flash und Firmware.


Informationsmanagement und Lebenszyklus

Fehleranzeige vereinheitlichen. notifications.js lauscht global auf jQuery-AJAX-Erfolge und -Fehler, während Module zusätzlich eigene Meldungen anzeigen. Festlegen, wer pro Request die Nutzermeldung verantwortet, damit Fehler nicht doppelt oder generisch erscheinen.

Event-Payloads validieren und zuordnen. In events.js werden SSE-Daten direkt geparst. target wird beim Fortschritt zwar weitergegeben, aber in der Anzeige nicht ausgewertet. Payload-Validierung und Zuordnung zum aktiven Flash gehören in den Flash-Controller.

Initialisierung und Aufräumen definieren. main.js startet Module, aber initEventSource() liefert keine Möglichkeit zum Schließen der Verbindung; Polling und Observer haben ebenfalls keinen gemeinsamen Cleanup-Lifecycle. Außerdem sollte klar sein, welche Module auf den geladenen Gerätemodus warten müssen.

Gezielte Tests für Zustandsübergänge ergänzen. Insbesondere: RUNNING → UNKNOWN → RUNNING, verspätetes Ergebnis nach Modal-Schließen und genau eine sichtbare Fehlermeldung pro fehlgeschlagenem Request.


Dokumentation

README an den modularen Stand angleichen. README.md enthält weiter Anweisungen, neue Logik in restful.js zu schreiben. Die Feature-Paritätsvorgaben sollten bleiben, aber diese veralteten Implementierungshinweise müssen auf die aktuellen Module zeigen.