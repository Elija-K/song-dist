function createPlaylist(name) {
    const trimmedName = String(name ?? "").trim();
    if (!trimmedName) return false;

    const key = "jspl_" + trimmedName;
    if (localStorage.getItem(key) !== null) return false;

    localStorage.setItem(key, JSON.stringify([]));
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