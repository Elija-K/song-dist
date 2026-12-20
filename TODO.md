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

### P1 – Hohe Priorität: UX, Responsiveness & Stabilität
- [ ] Ganze Webseite für Handys und Tablets optimieren.
- [ ] Navbar und Footer für kleine Bildschirme anpassen.
- [ ] Einheitliche Sprache auf der ganzen Webseite.
- [ ] Alerts und Prompts durch eigene Dialogfenster ersetzen.
- [ ] Startseite mit direkter Suchmöglichkeit ergänzen.
- [ ] Design der Suchseite überarbeiten.
- [ ] Song-Einstellungen übersichtlicher gestalten.
- [ ] Favoriten und Playlists ein- und ausklappbar machen.
- [ ] Dark Mode automatisch anhand der Systemeinstellungen auswählen.
- [ ] Keine falschen Standard-BPM verwenden, wenn beim Song keine BPM hinterlegt sind.
- [ ] Fehlerseiten für nicht vorhandene Songs erstellen.
- [ ] Favicon für JustSongs erstellen.

### P2 – Mittlere Priorität: Kern-Features & Songdaten

#### Song-Funktionen
- [ ] Originaltonart und aktuelle Tonart anzeigen.
- [ ] Transposition mit einem Klick zurücksetzen können.
- [ ] Transposition pro Song speichern.
- [ ] Schriftgrösse eines Songs ändern können.
- [ ] BPM und Taktart beim Metronom anzeigen.
- [ ] BPM manuell ändern können.
- [ ] Automatisches Scrollen hinzufügen.
- [ ] Präsentationsmodus hinzufügen.
- [ ] Song-Link direkt teilen können.
- [ ] PDF-Export mit und ohne Akkorde testen.

#### Playlist & Favorites
- [ ] Anzeigen, ob ein Song bereits in den Favoriten oder in einer Playlist ist.
- [ ] Innerhalb einer Playlist zum nächsten oder vorherigen Song wechseln können.
- [ ] Playlists umbenennen können.
- [ ] Reihenfolge der Songs in einer Playlist ändern können.
- [ ] Ganze Playlists als PDF exportieren können.
- [ ] Favoriten und Playlists als Backup exportieren und wieder importieren können.

#### Chordpros & Suche
- [ ] Alle Songtexte und Akkorde kontrollieren.
- [ ] Interpreten bei allen Songs ergänzen.
- [ ] Fehlende BPM ergänzen.
- [ ] Fehlende Taktarten ergänzen.
- [ ] YouTube- und Spotify-Links ergänzen.
- [ ] Suche nach Interpret und Songtext ermöglichen.
- [ ] Songs nach Sprache und Kategorie gruppieren.

### P3 – Technische Verbesserungen & Architektur
- [ ] LocalStorage-Verwaltung vereinheitlichen.
- [ ] Doppelte und unbenutzte JavaScript-Funktionen entfernen.
- [ ] Songtitel und Metadaten direkt im Manifest speichern, damit die Suche nicht jedes Mal alle 60 Songdateien herunterladen muss.
- [ ] manifest.json automatisch generieren.
- [ ] Automatische Tests für ChordPro-Dateien einrichten.
- [ ] Offline-Modus mit Service Worker hinzufügen.
- [ ] JustSongs als installierbare PWA anbieten.

### P4 – Release-Vorbereitung & Feinschliff (v1.0.0)
- [ ] Rechtschreibung auf der Startseite korrigieren.
- [ ] Nutzungsrechte für Songtexte, Akkorde und PDF-Exporte klären.
- [ ] Datenschutz und Einbindung des YouTube-Players überprüfen.
- [ ] Lizenzen der verwendeten Bibliotheken dokumentieren.
- [ ] Webseite auf Safari, Chrome, Firefox und Edge testen.
- [ ] Einige Testpersonen das Songbuch ausprobieren lassen.
- [ ] README.md erstellen.
- [ ] CHANGELOG.md erstellen.
- [ ] Erste öffentliche Version v1.0.0 veröffentlichen.