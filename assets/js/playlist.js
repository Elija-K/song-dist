function createPlaylist(name) {
    const trimmedName = String(name ?? "").trim();
    if (!trimmedName) return false;

    const key = "jspl_" + trimmedName;
    if (localStorage.getItem(key) !== null) return false;

    localStorage.setItem(key, JSON.stringify([]));
    return true;
}

function renamePlaylist(oldName, newName) {
    const previousName = String(oldName ?? "").trim();
    const nextName = String(newName ?? "").trim();
    if (!previousName || !nextName) return false;
    if (previousName === nextName) return true;

    const previousKey = `jspl_${previousName}`;
    const nextKey = `jspl_${nextName}`;
    const playlist = localStorage.getItem(previousKey);

    if (playlist === null || localStorage.getItem(nextKey) !== null) {
        return false;
    }

    localStorage.setItem(nextKey, playlist);
    localStorage.removeItem(previousKey);
    return true;
}

function addtoPlaylist(url, titel, artist, name) {
    const key = "jspl_" + name;
    let playlist;
    try {
        const data = JSON.parse(localStorage.getItem(key) || "[]");
        playlist = Array.isArray(data) ? data :
            (Array.isArray(data?.songs) ? data.songs : []);
    } catch (error) {
        console.error("Playlist konnte nicht gelesen werden:", error);
        return;
    }

    const normalizedUrl = String(url).replace(/\.cho$/i, "");

    if (playlist.some(s =>
        String(s?.url ?? "").replace(/\.cho$/i, "") === normalizedUrl
    )) {
        console.log("Song bereits vorhanden");
        window.alert("Dieses Lied ist bereits in der Wiedergabeliste.");
        return;
    }

    const nextId = Math.max(0, ...playlist.map(s => s.id)) + 1;

    playlist.push({
        id: nextId,
        url: url,
        titel: titel,
        artist: artist
    });

    localStorage.setItem(key, JSON.stringify(playlist));
}

function removefromPlaylist(song, name) {
    const key = "jspl_" + name;

    let data;
    try {
        data = JSON.parse(localStorage.getItem(key) || "[]");
    } catch (error) {
        console.error("Playlist konnte nicht gelesen werden:", error);
        return;
    }

    const normalizedSong = String(song).replace(/\.cho$/i, "");
    const isWrapper = data && !Array.isArray(data) && Array.isArray(data.songs);
    const playlist = isWrapper ? data.songs : data;

    if (!Array.isArray(playlist)) return;

    const updated = playlist.filter(s =>
        String(s?.url ?? "").replace(/\.cho$/i, "") !== normalizedSong
    );

    localStorage.setItem(
        key,
        JSON.stringify(isWrapper ? { ...data, songs: updated } : updated)
    );
}

function getPlaylistSongEntries(data) {
    const entries = [];
    const addSongs = songs => {
        songs.forEach((song, index) => {
            entries.push({ song, songs, index });
        });
    };

    if (Array.isArray(data)) {
        data.forEach((entry, index) => {
            if (Array.isArray(entry?.songs)) {
                addSongs(entry.songs);
            } else {
                entries.push({ song: entry, songs: data, index });
            }
        });
    } else if (Array.isArray(data?.songs)) {
        addSongs(data.songs);
    }

    return entries;
}

function movePlaylistSong(name, songUrl, direction) {
    if (direction !== -1 && direction !== 1) return false;

    const key = `jspl_${name}`;
    const storedPlaylist = localStorage.getItem(key);
    if (storedPlaylist === null) return false;

    let data;
    try {
        data = JSON.parse(storedPlaylist);
    } catch (error) {
        console.error(`Playlist ${name} konnte nicht gelesen werden:`, error);
        return false;
    }

    const uniqueSongs = [];
    const seen = new Set();
    for (const entry of getPlaylistSongEntries(data)) {
        const url = typeof entry.song === "string"
            ? entry.song
            : entry.song?.url;
        const normalizedUrl = String(url ?? "")
            .trim()
            .replace(/\.cho$/i, "");

        if (!normalizedUrl || seen.has(normalizedUrl)) continue;
        seen.add(normalizedUrl);
        uniqueSongs.push({ ...entry, url: normalizedUrl });
    }

    const currentIndex = uniqueSongs.findIndex(
        entry => entry.url === String(songUrl).replace(/\.cho$/i, "")
    );
    const nextIndex = currentIndex + direction;

    if (
        currentIndex === -1 ||
        nextIndex < 0 ||
        nextIndex >= uniqueSongs.length
    ) {
        return false;
    }

    const current = uniqueSongs[currentIndex];
    const next = uniqueSongs[nextIndex];
    const currentSong = current.songs[current.index];
    current.songs[current.index] = next.songs[next.index];
    next.songs[next.index] = currentSong;

    localStorage.setItem(key, JSON.stringify(data));
    return true;
}

function deletePlaylist(name) {
    // Delete a Playlist
    const playlist_name = "jspl_" + name
}

function sharePlaylist(name) {
    // Shares a Playlist with a File
    const playlist_name = "jspl_" + name
}

function importPlaylist(name, value) {
    // Import a Playlist with a File
    const playlist_name = "jspl_" + name
}

function listPlaylist() {
    // List all Playlists

    const playlists = Object.keys(localStorage)
        .filter(key => key.startsWith("jspl_"))
        .map(key => key.slice(5));

    return(playlists)
    }

function createPlaylistWithName() {
    const name = prompt("Wie soll die Wiedergabeliste heissen?");
    const trimmedName = String(name ?? "").trim();
    if (!trimmedName) {
        alert("Bitte gib einen Namen für die Wiedergabeliste ein.");
        return;
    }

    if (!createPlaylist(trimmedName)) {
        alert("Eine Wiedergabeliste mit diesem Namen existiert bereits.");
        return;
    }
    location.reload();
    
}

window.addEventListener("storage", event => {
    if (
        (event.key === null || event.key?.startsWith("jspl_")) &&
        typeof putinPlaylist === "function" &&
        document.getElementById("select-playlist")
    ) {
        putinPlaylist();
    }
});