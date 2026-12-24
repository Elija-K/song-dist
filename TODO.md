### P0 – Blocker & kritische Bugfixes (sofort vor dem Release)
- [x] Play/Pause-Funktion des YouTube-Players reparieren (doppelte Eventhandler).
- [x] Fehlenden Funktionsaufruf newsearch() in der Suche korrigieren.
- [x] Entfernen von einzelnen Favoriten reparieren.
- [x] Buttons deaktivieren, solange ein Song noch nicht geladen ist.
- [x] Playlist-Buttons deaktivieren, wenn keine Playlist vorhanden ist.
- [x] Erstellen von Playlists ohne Namen verhindern.
- [x] Verhindern, dass gleichnamige Playlists überschrieben werden.
- [x] Playlist-Import auf ungültige Dateien überprüfen.
- [x] Hide Chords Button zu Show Chords ändern, wenn die Akkorde ausgeblendet sind.
- [x] Textfarbe beim PDF-Export im Dark Mode überprüfen.
- [ ] Favicon für JustSongs erstellen.
- [ ] Alle Songtexte und Akkorde kontrollieren.

### P1 – Hohe Priorität: UX, Responsiveness & Stabilität
- [X] Ganze Webseite für Handys und Tablets optimieren.
- [X] Navbar und Footer für kleine Bildschirme anpassen.
- [X] Einheitliche Sprache auf der ganzen Webseite.
- [ ] Favoriten und Playlists ein- und ausklappbar machen.
- [ ] Fehlerseiten für nicht vorhandene Songs erstellen.

### P2 – Mittlere Priorität: Kern-Features & Songdaten
#### Song-Funktionen
- [ ] Transposition mit einem Klick zurücksetzen können.
- [ ] Transposition pro Song speichern.
- [ ] BPM und Taktart beim Metronom anzeigen.
- [ ] Automatisches Scrollen hinzufügen.
- [ ] Präsentationsmodus hinzufügen.
- [ ] Song-Link direkt teilen können.
- [ ] PDF-Export mit und ohne Akkorde testen.
#### Playlist & Favorites
- [ ] Innerhalb einer Playlist zum nächsten oder vorherigen Song wechseln können.
- [ ] Playlists umbenennen können.
- [ ] Reihenfolge der Songs in einer Playlist ändern können.
- [ ] Ganze Playlists als PDF exportieren können.

### P3 – Technische Verbesserungen & Architektur
- [ ] LocalStorage-Verwaltung vereinheitlichen.
- [ ] Doppelte und unbenutzte JavaScript-Funktionen entfernen.
- [ ] Songtitel und Metadaten direkt im Manifest speichern, damit die Suche nicht jedes Mal alle 60 Songdateien herunterladen muss.
- [ ] manifest.json automatisch generieren.
- [ ] Automatische Tests für ChordPro-Dateien einrichten.
- [ ] Offline-Modus mit Service Worker hinzufügen.
- [ ] JustSongs als installierbare PWA anbieten.
- [ ] README.md erstellen.