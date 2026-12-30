 // JustSongs – Suche, Favoriten- und Playlist-Übersicht
let allSongs = [];
let songLoadPromise = null;

function songLink(identifier) {
    const slug = String(identifier || '').trim().replace(/\.cho$/i, '');

    const params = new URLSearchParams({
        lied: slug
    });

    return `/song.html?${params}`;
}

function playlistSongLink(playlistName, identifier) {
    const slug = String(identifier || '').trim().replace(/\.cho$/i, '');
    const params = new URLSearchParams({
        lied: slug,
        playlist: playlistName
    });

    return `/song.html?${params}`;
}

function makeSongItem(identifier, title) {
    const li = document.createElement('li');
    li.className = 'song-li';

    const a = document.createElement('a');
    a.className = 'song-tag';
    a.href = songLink(identifier);
    a.textContent = title || identifier;

    li.appendChild(a);

    return li;
}

function makePlaylistSongItem(playlistName, song, index, songCount) {
    const item = makeSongItem(song.identifier, song.title);
    item.classList.add('playlist-song-item');

    const actions = document.createElement('span');
    actions.className = 'playlist-song-actions';

    [
        { direction: -1, label: '↑', description: 'nach oben', disabled: index === 0 },
        { direction: 1, label: '↓', description: 'nach unten', disabled: index === songCount - 1 }
    ].forEach(({ direction, label, description, disabled }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.title = `„${song.title}“ ${description} verschieben`;
        button.setAttribute('aria-label', button.title);
        button.disabled = disabled;
        button.addEventListener('click', () => {
            if (movePlaylistSong(playlistName, song.identifier, direction)) {
                list_playlist();
            }
        });
        actions.appendChild(button);
    });

    item.appendChild(actions);
    return item;
}

function readArray(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(value) ? value : [];
    } catch (error) {
        console.warn(`Ungültige Daten in localStorage (${key}):`, error);
        return [];
    }
}


// ================= SONG-SUCHE =================

function newsearch() {
    const input = document.querySelector('input[type="search"]');
    displaySongs(input?.value || '');
}

async function list_song() {
    const list = document.querySelector('#search-list');
    const input = document.querySelector('input[type="search"]');

    if (!list) return;

    // Eventhandler sofort registrieren.
    if (input && !input.dataset.songSearchInitialized) {
        input.addEventListener('input', () => {
            displaySongs(input.value);
        });

        input.dataset.songSearchInitialized = 'true';
    }

    if (songLoadPromise) return songLoadPromise;

    list.textContent = 'Lieder werden geladen ...';

    songLoadPromise = (async () => {
        const response = await fetch('/songs/manifest.json');

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: manifest.json`);
        }

        const files = await response.json();

        if (!Array.isArray(files)) {
            throw new Error('Das Song-Manifest muss ein Array sein.');
        }

        // Ungültige und doppelte Dateien entfernen.
        const uniqueFiles = [...new Set(
            files
                .filter(file =>
                    typeof file === 'string' &&
                    /^[^/\\]+\.cho$/i.test(file.trim())
                )
                .map(file => file.trim())
        )];

        // ChordPro-Titel laden.
        const entries = await Promise.all(
            uniqueFiles.map(async filename => {
                let title = filename.replace(/\.cho$/i, '');

                try {
                    const result = await fetch(
                        `/songs/${encodeURIComponent(filename)}`
                    );

                    if (!result.ok) {
                        throw new Error(`HTTP ${result.status}`);
                    }

                    const content = await result.text();

                    const match = content.match(
                        /^\s*\{\s*(?:title|t)\s*:\s*([^}]+?)\s*\}\s*$/im
                    );

                    if (match) {
                        title = match[1].trim();
                    }
                } catch (error) {
                    console.warn(
                        `Titel von ${filename} nicht lesbar:`,
                        error
                    );
                }

                return { filename, title };
            })
        );

        // Alphabetisch sortieren.
        allSongs = entries.sort((a, b) =>
            a.title.localeCompare(b.title, 'de')
        );

        displaySongs(input?.value || '');
        list_favorites();
    })();

    try {
        await songLoadPromise;
    } catch (error) {
        songLoadPromise = null;

        console.error('Songs konnten nicht geladen werden:', error);
        list.textContent = 'Die Lieder konnten nicht geladen werden.';
    }
}


// ================= SONGS ANZEIGEN =================

function displaySongs(searchText = '') {
    const list = document.querySelector('#search-list');
    const counter = document.querySelector('#search-counter');

    if (!list) return;

    const query = String(searchText).trim().toLocaleLowerCase('de');

    const found = allSongs.filter(song =>
        song.title.toLocaleLowerCase('de').includes(query)
    );

    const fragment = document.createDocumentFragment();

    found.forEach(song => {
        fragment.appendChild(
            makeSongItem(song.filename, song.title)
        );
    });

    list.replaceChildren(fragment);

    if (!found.length) {
        list.textContent = 'Keine Lieder gefunden.';
    }

    if (counter) {
        counter.textContent = `Suchergebnisse - ${found.length}`;
    }
}


// ================= FAVORITEN =================

// favorites.js speichert die Favoriten unter localStorage['fav'].
// Format:
// [
//   {
//     id: 1,
//     url: 'song-slug',
//     titel: 'Songtitel',
//     artist: '...'
//   }
// ]

function list_favorites() {
    const list = document.getElementById('favoriten-list');
    const counter = document.getElementById('favorites-counter');

    if (!list) return;

    const favorites = readArray('fav');
    const fragment = document.createDocumentFragment();
    const seen = new Set();

    for (const favorite of favorites) {
        if (!favorite || typeof favorite !== 'object') {
            continue;
        }

        const identifier = String(favorite.url ?? '').trim();

        if (!identifier) continue;

        const normalized = identifier.replace(/\.cho$/i, '');

        // Keine doppelten Favoriten anzeigen.
        if (seen.has(normalized)) continue;

        seen.add(normalized);

        // Gespeicherten Titel verwenden.
        // Falls keiner vorhanden ist, aus Songdaten ermitteln.
        const title =
            typeof favorite.titel === 'string' &&
            favorite.titel.trim()
                ? favorite.titel.trim()
                : allSongs.find(song =>
                    song.filename.replace(/\.cho$/i, '') === normalized
                )?.title || normalized;

        fragment.appendChild(
            makeSongItem(normalized, title)
        );
    }

    list.replaceChildren(fragment);

    if (seen.size === 0) {
        list.textContent = 'Keine Favoriten';
    }

    if (counter) {
        counter.textContent = `Deine Favoriten - ${seen.size}`;
    }
}

function deleteAllFavorites() {
    if (!readArray('fav').length) return;

    if (!window.confirm('Möchtest du wirklich alle Favoriten löschen?')) return;

    localStorage.removeItem('fav');
    list_favorites();
}


// ================= PLAYLISTS =================

function downloadPlaylist(key, name) {
    const data = localStorage.getItem(key);
    if (data === null) return;

    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `${name || 'playlist'}.jspl`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

async function downloadPlaylistPdf(name, includeChords, button) {
    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'PDF wird erstellt ...';

    try {
        const key = `jspl_${name}`;
        const stored = localStorage.getItem(key);
        if (stored === null) {
            throw new Error('Die Wiedergabeliste wurde nicht gefunden.');
        }

        const data = JSON.parse(stored);
        const entries = getPlaylistSongEntries(data);
        const songs = [];
        const seen = new Set();

        for (const entry of entries) {
            const url = typeof entry.song === 'string'
                ? entry.song
                : entry.song?.url;
            const identifier = String(url ?? '')
                .trim()
                .replace(/\.cho$/i, '');

            if (!identifier || seen.has(identifier)) continue;
            if (/[\\/?#]/.test(identifier)) {
                throw new Error(`Ungültiger Songname in der Playlist: ${identifier}`);
            }

            seen.add(identifier);
            songs.push({
                identifier,
                title: entry.song?.titel || entry.song?.title || identifier
            });
        }

        if (!songs.length) {
            throw new Error('Die Wiedergabeliste enthält keine exportierbaren Songs.');
        }
        if (!window.ChordSheetJS) {
            throw new Error('Die ChordPro-Bibliothek wurde nicht geladen.');
        }

        const parser = new ChordSheetJS.ChordProParser();
        const formatter = new ChordSheetJS.HtmlTableFormatter();
        const songElements = [];

        for (const song of songs) {
            const response = await fetch(
                `/songs/${encodeURIComponent(`${song.identifier}.cho`)}`
            );
            if (!response.ok) {
                throw new Error(
                    `${song.identifier}: HTTP ${response.status} beim Laden.`
                );
            }

            const parsedSong = parser.parse(await response.text());
            const element = document.createElement('div');
            element.id = 'song';
            element.innerHTML = formatter.format(parsedSong);

            if (!element.querySelector('.title')) {
                const title = document.createElement('h1');
                title.className = 'title';
                title.textContent = song.title;
                element.prepend(title);
            }

            songElements.push(element);
        }

        const mode = includeChords ? 'mit' : 'ohne';
        const filename = `${name} (${mode} Akkorden).pdf`
            .replace(/[\\/:*?"<>|]/g, '_');
        await exportSongCollectionPdf(songElements, filename, includeChords);
    } catch (error) {
        console.error(`Playlist „${name}“ konnte nicht exportiert werden:`, error);
        window.alert(
            `Die Playlist konnte nicht als PDF exportiert werden: ${
                error instanceof Error ? error.message : String(error)
            }`
        );
    } finally {
        button.disabled = false;
        button.textContent = originalLabel;
    }
}

function importPlaylist(file) {
    const validExtension = /\.jspl$/i.test(file.name);
    if (!validExtension) {
        window.alert('Die Datei muss die Erweiterung .jspl haben.');
        return;
    }

    const reader = new FileReader();

    reader.addEventListener('load', () => {
        let data;

        try {
            data = JSON.parse(reader.result);
        } catch (error) {
            window.alert('Die Wiedergabelisten-Datei enthält kein gültiges JSON.');
            return;
        }

        const entries = Array.isArray(data)
            ? data
            : data && typeof data === 'object' && Array.isArray(data.songs)
                ? data.songs
                : null;

        const validPlaylist = entries !== null && entries.every(entry =>
            typeof entry === 'string' ||
            (entry && typeof entry === 'object' &&
                typeof entry.url === 'string' &&
                entry.url.trim())
        );

        if (!validPlaylist) {
            window.alert('Die Wiedergabelisten-Datei hat ein ungültiges Format.');
            return;
        }

        const filename = file.name.replace(/\.jspl$/i, '').trim();
        const name = window.prompt('Name der importierten Wiedergabeliste:', filename);

        if (!name || !name.trim()) return;

        const key = `jspl_${name.trim()}`;

        if (localStorage.getItem(key) !== null) {
            window.alert('Eine Wiedergabeliste mit diesem Namen existiert bereits.');
            return;
        }

        localStorage.setItem(key, JSON.stringify(data));
        list_playlist();
    });

    reader.addEventListener('error', () => {
        window.alert('Die Wiedergabelisten-Datei konnte nicht gelesen werden.');
    });

    reader.readAsText(file);
}

function setupManagementButtons() {
    const favoritesList = document.getElementById('favoriten-list');

    if (favoritesList && !document.querySelector('[data-delete-all-favorites]')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Favoriten löschen';
        button.className = 'playlist-action';
        button.dataset.deleteAllFavorites = 'true';
        button.addEventListener('click', deleteAllFavorites);
        favoritesList.parentElement?.insertBefore(button, favoritesList);
    }

    const createButton = [...document.querySelectorAll('button, a')]
        .find(element => element.textContent.trim() === 'Wiedergabeliste erstellen');

    if (createButton && !document.querySelector('[data-import-playlist]')) {
        const importButton = document.createElement('button');
        importButton.type = 'button';
        importButton.textContent = 'Wiedergabeliste importieren';
        importButton.className = createButton.className;
        importButton.dataset.importPlaylist = 'true';

        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.jspl,application/json';
        input.hidden = true;
        input.addEventListener('change', () => {
            if (input.files[0]) importPlaylist(input.files[0]);
            input.value = '';
        });

        importButton.addEventListener('click', () => input.click());
        createButton.parentElement?.insertBefore(importButton, createButton.nextSibling);
        createButton.parentElement?.appendChild(input);
    }
}


function list_playlist() {
    const list = document.querySelector('#playlist-list');
    const counter = document.querySelector('#playlist-counter');

    if (!list) return;

    const playlistNames = listPlaylist();

    const fragment = document.createDocumentFragment();

    playlistNames.forEach(name => {
        const key = `jspl_${name}`;
        let songs = [];

        try {
            const data = JSON.parse(localStorage.getItem(key) || '[]');

            // Unterstützt direkte und verschachtelte Songlisten
            if (Array.isArray(data)) {
                songs = data.flatMap(entry => {
                    if (Array.isArray(entry?.songs)) {
                        return entry.songs;
                    }
                    return [entry];
                });
            } else if (Array.isArray(data?.songs)) {
                songs = data.songs;
            }

        } catch (error) {
            console.error(`Playlist ${name} konnte nicht gelesen werden:`, error);
        }

        console.log(`Playlist "${name}":`, songs);

        const displaySongs = [];
        const seen = new Set();
        for (const song of songs) {
            const id = typeof song === 'string'
                ? song
                : song?.url;

            if (typeof id !== 'string' || !id.trim()) continue;

            const normalized = id.trim().replace(/\.cho$/i, '');
            if (seen.has(normalized)) continue;
            seen.add(normalized);

            const title = song?.titel || song?.title ||
                allSongs.find(s =>
                    s.filename.replace(/\.cho$/i, '') === normalized
                )?.title || normalized;

            displaySongs.push({ identifier: normalized, title });
        }

        const section = document.createElement('div');
        section.className = 'playlist-entry';

        const heading = document.createElement('h3');
        heading.textContent = `${name} (${displaySongs.length})`;

        const actions = document.createElement('div');
        actions.className = 'playlist-actions';
        actions.style.display = 'inline-flex';
        actions.style.gap = '0.75em';
        actions.style.marginLeft = '1em';
        actions.style.flexWrap = 'wrap';

        const openButton = document.createElement('button');
        openButton.type = 'button';
        openButton.textContent = 'Öffnen';
        openButton.title = 'Playlist öffnen';
        openButton.className = 'playlist-action';
        openButton.disabled = displaySongs.length === 0;
        openButton.style.background = 'none';
        openButton.style.border = 'none';
        openButton.style.cursor = openButton.disabled ? 'default' : 'pointer';
        openButton.style.padding = '0';
        openButton.addEventListener('click', () => {
            if (displaySongs[0]) {
                window.location.href = playlistSongLink(
                    name,
                    displaySongs[0].identifier
                );
            }
        });
        actions.appendChild(openButton);

        const downloadButton = document.createElement('button');
        downloadButton.type = 'button';
        downloadButton.textContent = 'Exportieren';
        downloadButton.title = 'Wiedergabeliste herunterladen';
        downloadButton.className = 'playlist-action';
        downloadButton.style.background = 'none';
        downloadButton.style.border = 'none';
        downloadButton.style.cursor = 'pointer';
        downloadButton.style.padding = '0';
        downloadButton.addEventListener('click', () => {
            downloadPlaylist(key, name);
        });
        actions.appendChild(downloadButton);

        [
            {
                includeChords: true,
                label: 'PDF mit Akkorde',
                title: 'PDF mit Akkorden herunterladen'
            },
            {
                includeChords: false,
                label: 'PDF ohne Akkorde',
                title: 'PDF ohne Akkorde herunterladen'
            }
        ].forEach(({ includeChords, label, title }) => {
            const pdfButton = document.createElement('button');
            pdfButton.type = 'button';
            pdfButton.textContent = label;
            pdfButton.title = title;
            pdfButton.className = 'playlist-action';
            pdfButton.disabled = displaySongs.length === 0;
            pdfButton.style.background = 'none';
            pdfButton.style.border = 'none';
            pdfButton.style.cursor = pdfButton.disabled ? 'default' : 'pointer';
            pdfButton.style.padding = '0';
            pdfButton.addEventListener('click', () => {
                downloadPlaylistPdf(name, includeChords, pdfButton);
            });
            actions.appendChild(pdfButton);
        });

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = 'Löschen';
        deleteButton.title = 'Wiedergabeliste löschen';
        deleteButton.className = 'playlist-action';
        deleteButton.style.background = 'none';
        deleteButton.style.border = 'none';
        deleteButton.style.cursor = 'pointer';
        deleteButton.style.padding = '0';
        deleteButton.addEventListener('click', () => {
            if (!window.confirm(`Möchtest du die Wiedergabeliste „${name}“ wirklich löschen?`)) return;

            localStorage.removeItem(key);
            list_playlist();
        });
        actions.appendChild(deleteButton);

        const renameButton = document.createElement('button');
        renameButton.type = 'button';
        renameButton.textContent = 'Umbenennen';
        renameButton.title = 'Playlist umbenennen';
        renameButton.className = 'playlist-action';
        renameButton.style.background = 'none';
        renameButton.style.border = 'none';
        renameButton.style.cursor = 'pointer';
        renameButton.style.padding = '0';
        renameButton.addEventListener('click', () => {
            const nextName = window.prompt(
                'Neuer Name der Wiedergabeliste:',
                name
            );
            if (nextName === null) return;

            const trimmedName = nextName.trim();
            if (!trimmedName) {
                window.alert('Der Name der Wiedergabeliste darf nicht leer sein.');
                return;
            }
            if (trimmedName === name) return;
            if (!renamePlaylist(name, trimmedName)) {
                window.alert(
                    'Die Wiedergabeliste konnte nicht umbenannt werden. ' +
                    'Prüfe, ob der Name bereits verwendet wird.'
                );
                return;
            }

            list_playlist();
        });
        actions.appendChild(renameButton);

        const header = document.createElement('div');
        header.className = 'playlist-header';
        header.style.display = 'flex';
        header.style.alignItems = 'baseline';
        header.append(heading, actions);
        section.appendChild(header);

        const ul = document.createElement('ul');
        displaySongs.forEach((song, index) => {
            ul.appendChild(
                makePlaylistSongItem(name, song, index, displaySongs.length)
            );
        });

        if (ul.children.length > 0) {
            section.appendChild(ul);
        } else {
            const empty = document.createElement('p');
            empty.textContent = 'Keine Lieder in dieser Wiedergabeliste.';
            section.appendChild(empty);
        }

        fragment.appendChild(section);
    });

    list.replaceChildren(fragment);

    if (counter) {
        counter.textContent = `Deine Wiedergabelisten - ${playlistNames.length}`;
    }

    if (playlistNames.length === 0) {
        list.textContent = 'Keine Wiedergabelisten gefunden.';
    }
}


// ================= INITIALISIERUNG =================

function initializeSongLists() {
    list_song();
    list_favorites();
    list_playlist();
    setupManagementButtons();
}

if (document.readyState === 'loading') {
    document.addEventListener(
        'DOMContentLoaded',
        initializeSongLists,
        { once: true }
    );
} else {
    initializeSongLists();
}

function visibilityPlaylist() {
    if (document.getElementById("visibility-playlist").innerText == "Wiedergabeliste einklappen") {
        document.getElementById("playlist-list").style.display = "none"
        document.getElementById("visibility-playlist").innerText = "Wiedergabeliste anzeigen"
    } else {
        document.getElementById("playlist-list").style.display = ""
        document.getElementById("visibility-playlist").innerHTML = "Wiedergabeliste einklappen"
    }
}

function visibilityFavorite() {
    if (document.getElementById("visibility-favorite").innerText == "Favoriten einklappen") {
        document.getElementById("favoriten-list").style.display = "none"
        document.getElementById("visibility-favorite").innerText = "Favoriten anzeigen"
    } else {
        document.getElementById("favoriten-list").style.display = ""
        document.getElementById("visibility-favorite").innerHTML = "Favoriten einklappen"
    }
}

// ================= STORAGE EVENTS =================

// Änderungen aus anderen Browser-Tabs erkennen.
window.addEventListener('storage', event => {
    if (event.key === 'fav') {
        list_favorites();
    }

    if (
        event.key === null ||
        event.key?.startsWith('jspl_')
    ) {
        list_playlist();
    }
});