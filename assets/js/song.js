"use strict";

// Global variables
let originalSong = null;
let originalChordPro = null;
let transposeSteps = 0;
let chordsHidden = false;
let autoScrollAnimationFrame = null;
let autoScrollLastFrameTime = null;
let autoScrollPixelsPerSecond = 0;
let autoScrollRunning = false;
let currentPresentationSlide = 0;
let activePlaylistName = null;
let playlistSongIdentifiers = [];
let currentPlaylistSongIndex = -1;
let playlistNavigationLoading = false;
const MIN_TRANSPOSE_STEPS = -11;
const MAX_TRANSPOSE_STEPS = 11;
// ChordPro does not specify bars per lyric line; two bars is a closer estimate.
const MEASURES_PER_SONG_LINE = 2;

// Metadaten direkt aus dem ChordPro-Text, unabhängig vom Parser.
// Versteht {tempo: 80}, {meta: youtube https://...} und {youtube: https://...}
let songMetadata = {};

function readSongMetadata(chordPro) {
    const metadata = {};
    const directive = /^[ \t]*\{[ \t]*(?:meta[ \t]*:[ \t]*)?([a-z_]+)[ \t]*[: \t][ \t]*([^}\r\n]*)\}/gim;

    for (const [, name, rawValue] of String(chordPro || "").matchAll(directive)) {
        const key = name.toLowerCase();
        const value = rawValue.trim().replace(/^["']|["']$/g, "").trim();

        // Bei doppelten Angaben zählt die erste
        if (value && !(key in metadata)) metadata[key] = value;
    }

    return metadata;
}

// Einen einzelnen Knopf sperren oder freigeben
function setButtonEnabled(id, enabled) {
    const button = document.getElementById(id);
    if (!button) return;

    button.disabled = !enabled;
    button.classList.toggle("disabled", !enabled);
}

// Ein Fehler in einer Funktion darf die anderen nicht mitreissen
function runSeparately(name, action) {
    try {
        action();
    } catch (error) {
        console.error(`${name} ist fehlgeschlagen:`, error);
    }
}

function setSongControlsEnabled(enabled) {
    [
        "switch-chords",
        "pdf-export",
        "lower",
        "higher",
        "reset",
        "add-favorite",
        "remove-favorite",
        "presentation-toggle"
    ].forEach(id => setButtonEnabled(id, enabled));

    setButtonEnabled(
        "play-autoscroll",
        enabled &&
            typeof metronomeAvailable !== "undefined" &&
            metronomeAvailable
    );

    updatePlaylistControls();
    updatePlaylistSongControls(enabled);
}

// Load the ChordPro Asset
function loadChordPro() {
    if (window.ChordSheetJS) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = new URL("assets/js/chordpro.bundle.js", document.baseURI).href;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// Load the Playlist Asset
function loadPlaylistAsset() {
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = new URL("assets/js/playlist.js", document.baseURI).href;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// Load the Song in the HTML
async function loadSong(songIdentifier = null, presentationSlide = null) {
    const songElement = document.getElementById("song");
    setSongControlsEnabled(false);
    setButtonEnabled("chordpro-export", false);

    try {
        if (window.location.protocol === "file:") {
            throw new Error(
                "song.html muss über einen Webserver geöffnet werden, nicht über file://."
            );
        }

        const params = new URLSearchParams(window.location.search);
        // Support both parameter names used by the song links.
        const lied = songIdentifier || params.get("lied") || params.get("song");
        configurePlaylistNavigation(params.get("playlist"), lied);

        const presentationRequested = params.get("presentation") === "1";
        if (presentationRequested) {
            document.body.classList.add("presentation-mode");
        } else if (document.body.classList.contains("presentation-mode")) {
            setPresentationMode(false);
        }

        if (!lied) {
            songElement.innerText = "Kein Lied angegeben.";
            return false;
        }

        const response = await fetch(
            new URL(`songs/${encodeURIComponent(lied)}.cho`, document.baseURI)
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        // Ab hier ist die Datei da: Speichern, Links, Wiedergabe und Metronom
        // funktionieren auch dann, wenn das Lied nicht dargestellt werden kann.
        originalChordPro = await response.text();
        songMetadata = readSongMetadata(originalChordPro);

        setButtonEnabled("chordpro-export", true);
        runSeparately("YouTube/Spotify-Links", setShortlinks);

        // Music playback is optional and may not be present on every page.
        if (typeof loadMusic === "function") {
            runSeparately("Musik", loadMusic);
        }

        await loadChordPro();

        const parser = new ChordSheetJS.ChordProParser();
        originalSong = parser.parse(originalChordPro);
        transposeSteps = 0;

        renderSong();
        setSongControlsEnabled(true);

        if (presentationRequested) {
            const slides = getPresentationSlides();
            const requestedSlide = presentationSlide ?? params.get("slide");
            currentPresentationSlide = requestedSlide === "last"
                ? slides.length - 1
                : Number(requestedSlide) || 0;
            setPresentationMode(true);
            updatePresentationSlide();
        }

        const title = songElement.querySelector(".title");
        if (title) {
            document.title = title.innerText;
        }

        return true;
    } catch (error) {
        console.error(error);
        songElement.innerText = "Lied konnte nicht geladen werden.";
        setSongControlsEnabled(false);
        return false;
    }
}

function normalizePlaylistSongIdentifier(identifier) {
    return String(identifier || "").trim().replace(/\.cho$/i, "");
}

function configurePlaylistNavigation(playlistName, currentSong) {
    activePlaylistName = playlistName || null;
    playlistSongIdentifiers = [];
    currentPlaylistSongIndex = -1;

    if (activePlaylistName) {
        try {
            const stored = localStorage.getItem(`jspl_${activePlaylistName}`);
            if (stored !== null) {
                const entries = getPlaylistSongEntries(JSON.parse(stored));
                const seen = new Set();
                playlistSongIdentifiers = entries
                    .map(entry => normalizePlaylistSongIdentifier(
                        typeof entry.song === "string" ? entry.song : entry.song?.url
                    ))
                    .filter(identifier => {
                        if (!identifier || seen.has(identifier)) return false;
                        seen.add(identifier);
                        return true;
                    });
                currentPlaylistSongIndex = playlistSongIdentifiers.indexOf(
                    normalizePlaylistSongIdentifier(currentSong)
                );
            }
        } catch (error) {
            console.error(
                `Wiedergabeliste "${activePlaylistName}" konnte nicht geladen werden:`,
                error
            );
            activePlaylistName = null;
            playlistSongIdentifiers = [];
        }
    }

    updatePlaylistSongControls(true);
}

function canNavigatePlaylist(offset) {
    const nextIndex = currentPlaylistSongIndex + offset;
    return (
        currentPlaylistSongIndex >= 0 &&
        nextIndex >= 0 &&
        nextIndex < playlistSongIdentifiers.length
    );
}

function updatePlaylistSongControls(enabled) {
    const navigation = document.getElementById("playlist-song-navigation");
    const previousButton = document.getElementById("previous-song");
    const nextButton = document.getElementById("next-song");
    const position = document.getElementById("playlist-song-position");
    const visible = Boolean(
        activePlaylistName &&
        currentPlaylistSongIndex >= 0 &&
        playlistSongIdentifiers.length
    );

    navigation?.classList.toggle("playlist-navigation-active", visible);
    if (position) {
        position.textContent = visible
            ? `${currentPlaylistSongIndex + 1} / ${playlistSongIdentifiers.length}`
            : "";
    }
    if (previousButton) {
        previousButton.disabled =
            !enabled || playlistNavigationLoading || !canNavigatePlaylist(-1);
    }
    if (nextButton) {
        nextButton.disabled =
            !enabled || playlistNavigationLoading || !canNavigatePlaylist(1);
    }
}

async function navigatePlaylistSong(offset, slide = 0) {
    if (playlistNavigationLoading || !canNavigatePlaylist(offset)) return;

    const nextSongIndex = currentPlaylistSongIndex + offset;
    const nextSong = playlistSongIdentifiers[nextSongIndex];
    const params = new URLSearchParams(window.location.search);
    params.set("lied", nextSong);
    params.set("playlist", activePlaylistName);

    if (document.body.classList.contains("presentation-mode")) {
        params.set("presentation", "1");
        params.set("slide", String(slide));
    } else {
        params.delete("presentation");
        params.delete("slide");
    }

    window.history.pushState(
        window.history.state,
        "",
        `${window.location.pathname}?${params}${window.location.hash}`
    );

    playlistNavigationLoading = true;
    updatePlaylistSongControls(false);
    let songLoaded = false;
    try {
        songLoaded = await loadSong(nextSong, slide);
    } finally {
        playlistNavigationLoading = false;
        updatePlaylistSongControls(songLoaded);
        if (songLoaded && document.body.classList.contains("presentation-mode")) {
            updatePresentationSlide();
        }
    }
}

// Render the Song
function renderSong() {
    if (!originalSong) return;

    const formatter = new ChordSheetJS.HtmlTableFormatter();

    // Always transpose from the original song
    const song = originalSong.transpose(transposeSteps);

    document.getElementById("song").innerHTML =
        formatter.format(song);

    // Restore chord visibility
    if (chordsHidden) {
        const chords = document.getElementsByClassName("chord");

        for (const chord of chords) {
            chord.style.display = "none";
        }
    }

    // Update transpose counter (optional)
    const counter = document.getElementById("transpose-steps");

    if (counter) {
        counter.innerText =
            transposeSteps > 0
                ? `+${transposeSteps}`
                : transposeSteps;
    }
}

// Transpose the Song
function transpose(type) {
    if (!originalSong) return;

    if (type === "l") {
        // Lower by one semitone
        transposeSteps = Math.max(MIN_TRANSPOSE_STEPS, transposeSteps - 1);
    } else if (type === "h") {
        // Higher by one semitone
        transposeSteps = Math.min(MAX_TRANSPOSE_STEPS, transposeSteps + 1);
    } else if (type === "r") {
        transposeSteps = 0;
    } else {
        return;
    }
    const transposeNum = document.getElementById("transpose-num");

    if (transposeNum) {
        transposeNum.innerText = transposeSteps;
    }
    renderSong();
}

// Reset Transposition
function resetTranspose() {
    if (!originalSong) return;

    transposeSteps = 0;

    const transposeNum = document.getElementById("transpose-num");

    if (transposeNum) {
        transposeNum.innerText = transposeSteps;
    }

    renderSong();
}

// Hide and Show Chords
function switchChords() {
    chordsHidden = !chordsHidden;
    const button = document.getElementById("switch-chords");
    if (button) {
        button.innerText = chordsHidden ? "Akkorde einblenden" : "Akkorde ausblenden";
    }
    renderSong();
}

// Set Links for YT/Spotify

// Gibt den Link nur zurück, wenn er wirklich zu einer der Domains gehört
function getValidLink(link, allowedHosts) {
    try {
        const url = new URL(link);
        return url.protocol === "https:" && allowedHosts.includes(url.hostname)
            ? url
            : null;
    } catch {
        return null;
    }
}

// Video-ID aus einem YouTube-Link, sonst null
function getYouTubeVideoId(link) {
    const url = getValidLink(link, [
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "music.youtube.com",
        "youtu.be"
    ]);
    if (!url) return null;

    const id = url.hostname === "youtu.be"
        ? url.pathname.split("/")[1]
        : url.searchParams.get("v");

    return /^[\w-]{11}$/.test(id || "") ? id : null;
}

function setShortlinks() {
    const { youtube, spotify } = songMetadata;

    setShortlink("youtube", getYouTubeVideoId(youtube) ? youtube : null);
    setShortlink(
        "spotify",
        getValidLink(spotify, ["open.spotify.com", "spotify.link"]) ? spotify : null
    );
}

// Jeder Knopf für sich: ohne gültigen Link gesperrt
function setShortlink(id, link) {
    const button = document.getElementById(id);
    if (!button) return;

    button.onclick = link
        ? () => window.open(link, "_blank", "noopener,noreferrer")
        : null;
    setButtonEnabled(id, !!link);
}

// Download the original ChordPro source
function downloadChordPro() {
    if (!originalChordPro) {
        alert("Die ChordPro-Datei wurde nicht gefunden.");
        return;
    }

    const blob = new Blob([originalChordPro], {
        type: "text/plain;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const filename = (document.title || "Lied")
        .replace(/[\\/:*?"<>|]/g, "_") + ".cho";

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Erst später freigeben, sonst brechen manche Browser den Download ab
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// PDF Export
async function PDFexport() {
    const song = document.getElementById("song");

    if (!song) {
        alert("Das Lied wurde nicht gefunden.");
        return;
    }

    try {
        const filename = (document.title || "Lied")
            .replace(/[\\/:*?"<>|]/g, "_") + ".pdf";
        await exportSongCollectionPdf([song], filename);
    } catch (error) {
        console.error("PDF-Export fehlgeschlagen:", error);
        alert(
            "Das PDF konnte nicht erstellt werden: " +
            (error instanceof Error ? error.message : String(error))
        );
    }
}

// Get all Playlist in the select Tag
function putinPlaylist() {
    const playlistData = listPlaylist();
    const playlists = Array.isArray(playlistData)
        ? playlistData
        : playlistData && typeof playlistData === "object"
            ? Object.values(playlistData)
            : [];

    const select_playlist = document.getElementById("select-playlist");

    if (!select_playlist) return;

    select_playlist.innerHTML = "";

    if (playlists.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Keine Wiedergabelisten vorhanden";
        select_playlist.appendChild(option);
        select_playlist.disabled = true;
    } else {
        select_playlist.disabled = false;
    }

    playlists.forEach(playlist => {
        const option = document.createElement("option");
        option.value = playlist;
        option.textContent = playlist;
        select_playlist.appendChild(option);
    });

    if (!select_playlist.dataset.playlistChangeInitialized) {
        select_playlist.addEventListener("change", updatePlaylistControls);
        select_playlist.dataset.playlistChangeInitialized = "true";
    }
    updatePlaylistControls();
}

function updatePlaylistControls() {
    const select = document.getElementById("select-playlist");
    const hasPlaylist = !!select?.value && !select.disabled;
    ["add-playlist", "remove-playlist"].forEach(id => {
        const button = document.getElementById(id);
        if (button) button.disabled = !hasPlaylist;
    });
}

// Add to Playlist
function addPlaylist() {
    const select = document.getElementById("select-playlist");
    const playlist_name = select?.value;
    if (!playlist_name) return;

    const params = new URLSearchParams(window.location.search);
    const song_url = params.get("lied") || params.get("song");
    if (!song_url) return;

    const titleElement = document.getElementsByClassName("title")[0];
    const song_titel = titleElement?.innerText || song_url;
    const song_artist = "Not Implemented"
    addtoPlaylist(song_url, song_titel, song_artist, playlist_name)
}

// Remove from Playlist
function removePlaylist() {
    const select = document.getElementById("select-playlist");
    const playlist_name = select?.value;
    if (!playlist_name) return;

    const params = new URLSearchParams(window.location.search);
    const song_url = params.get("lied") || params.get("song");
    if (!song_url) return;

    removefromPlaylist(song_url, playlist_name);
}

function autoScroll() {
    if (autoScrollRunning) {
        stopAutoScroll();
        return;
    }

    if (
        typeof metronomeAvailable === "undefined" ||
        !metronomeAvailable ||
        !metronomeBpm ||
        !beatsPerBar ||
        !beatUnit
    ) {
        console.error("Auto-Scrollen benötigt gültiges Tempo und Taktmaß.");
        return;
    }

    const songLines = Array.from(
        document.querySelectorAll("#song .row")
    );
    const lineHeights = songLines
        .map(line => line.getBoundingClientRect().height)
        .filter(height => height > 0);

    if (!lineHeights.length) {
        console.error("Auto-Scrollen: keine Songzeilen gefunden.");
        return;
    }

    const heightSongLinePx =
        lineHeights.reduce((total, height) => total + height, 0) /
        lineHeights.length;
    const beatsPerSecond = (metronomeBpm * 4) / (60 * beatUnit);
    const secondsPerSongLine =
        (beatsPerBar * MEASURES_PER_SONG_LINE) / beatsPerSecond;

    autoScrollPixelsPerSecond = heightSongLinePx / secondsPerSongLine;
    autoScrollRunning = true;
    autoScrollLastFrameTime = null;

    const button = document.getElementById("play-autoscroll");
    if (button) button.innerText = "Auto-Scrollen stoppen";

    autoScrollAnimationFrame = requestAnimationFrame(autoScrollFrame);
}

function autoScrollFrame(timestamp) {
    if (!autoScrollRunning) return;

    if (autoScrollLastFrameTime === null) {
        autoScrollLastFrameTime = timestamp;
    }

    const elapsedSeconds = Math.min(
        (timestamp - autoScrollLastFrameTime) / 1000,
        0.1
    );
    autoScrollLastFrameTime = timestamp;
    window.scrollBy(0, autoScrollPixelsPerSecond * elapsedSeconds);

    const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;

    if (window.scrollY >= maxScroll) {
        stopAutoScroll();
        return;
    }

    autoScrollAnimationFrame = requestAnimationFrame(autoScrollFrame);
}

function stopAutoScroll() {
    autoScrollRunning = false;
    autoScrollLastFrameTime = null;

    if (autoScrollAnimationFrame !== null) {
        cancelAnimationFrame(autoScrollAnimationFrame);
        autoScrollAnimationFrame = null;
    }

    const button = document.getElementById("play-autoscroll");
    if (button) button.innerText = "Auto-Scrollen starten";
}

function setPresentationMode(enabled) {
    document.body.classList.toggle("presentation-mode", enabled);

    const button = document.getElementById("presentation-toggle");
    if (button) {
        button.textContent = enabled
            ? "Präsentation beenden"
            : "Präsentationsmodus";
        button.setAttribute("aria-pressed", String(enabled));
    }

    const params = new URLSearchParams(window.location.search);
    if (enabled) {
        params.set("presentation", "1");
        params.set("slide", String(currentPresentationSlide));
    } else {
        params.delete("presentation");
        params.delete("slide");
    }
    window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}?${params}${window.location.hash}`
    );
}

async function togglePresentationMode() {
    const entering = !document.body.classList.contains("presentation-mode");

    if (entering) {
        if (!getPresentationSlides().length) {
            console.error("Präsentationsmodus: keine Songabschnitte gefunden.");
            return;
        }

        if (autoScrollRunning) stopAutoScroll();
        currentPresentationSlide = 0;
        updatePresentationSlide();
    }

    setPresentationMode(entering);

    if (entering && typeof document.documentElement.requestFullscreen === "function") {
        try {
            await document.documentElement.requestFullscreen();
        } catch (error) {
            console.warn("Vollbildmodus nicht verfügbar:", error);
        }
    } else if (!entering && document.fullscreenElement) {
        try {
            await document.exitFullscreen();
        } catch (error) {
            console.error("Vollbildmodus konnte nicht beendet werden:", error);
        }
    }
}

function getPresentationSlides() {
    return Array.from(document.querySelectorAll("#song .paragraph"))
        .filter(slide => slide.textContent.trim());
}

function updatePresentationSlide() {
    const slides = getPresentationSlides();
    if (!slides.length) return;

    currentPresentationSlide = Math.max(
        0,
        Math.min(currentPresentationSlide, slides.length - 1)
    );

    slides.forEach((slide, index) => {
        slide.classList.toggle(
            "presentation-slide-active",
            index === currentPresentationSlide
        );
    });

    const title =
        slides[currentPresentationSlide]
            .querySelector(".comment")
            ?.textContent?.trim() ||
        `Abschnitt ${currentPresentationSlide + 1}`;
    const counter = document.getElementById("presentation-slide-counter");
    if (counter) {
        counter.textContent =
            `${title} — ${currentPresentationSlide + 1} / ${slides.length}`;
    }

    const previousButton = document.getElementById("previous-slide");
    const nextButton = document.getElementById("next-slide");
    if (previousButton) {
        previousButton.disabled =
            playlistNavigationLoading ||
            (currentPresentationSlide === 0 && !canNavigatePlaylist(-1));
    }
    if (nextButton) {
        nextButton.disabled =
            playlistNavigationLoading ||
            (currentPresentationSlide === slides.length - 1 &&
                !canNavigatePlaylist(1));
    }
    updatePlaylistSongControls(!playlistNavigationLoading);

    if (document.body.classList.contains("presentation-mode")) {
        const params = new URLSearchParams(window.location.search);
        params.set("presentation", "1");
        params.set("slide", String(currentPresentationSlide));
        window.history.replaceState(
            window.history.state,
            "",
            `${window.location.pathname}?${params}${window.location.hash}`
        );
    }
}

function changePresentationSlide(offset) {
    const slides = getPresentationSlides();
    const nextSlide = currentPresentationSlide + offset;

    if (nextSlide < 0) {
        if (offset < 0) void navigatePlaylistSong(-1, "last");
        return;
    }
    if (nextSlide >= slides.length) {
        if (offset > 0) void navigatePlaylistSong(1, 0);
        return;
    }

    currentPresentationSlide = nextSlide;
    updatePresentationSlide();
    document.getElementById("center-song")?.scrollTo(0, 0);
}

function syncPresentationMode() {
    if (
        !document.fullscreenElement &&
        document.body.classList.contains("presentation-mode")
    ) {
        setPresentationMode(false);
    }
}

function exitPresentationOnEscape(event) {
    if (!document.body.classList.contains("presentation-mode")) return;

    if (event.key === "Escape" && !document.fullscreenElement) {
        setPresentationMode(false);
    } else if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        changePresentationSlide(1);
    } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        changePresentationSlide(-1);
    } else if (event.key === "Home") {
        event.preventDefault();
        currentPresentationSlide = 0;
        updatePresentationSlide();
    } else if (event.key === "End") {
        event.preventDefault();
        currentPresentationSlide = getPresentationSlides().length - 1;
        updatePresentationSlide();
    }
}

async function shareSong() {
    const songTitle =
        document.querySelector("#song .title")?.textContent?.trim() ||
        document.title;
    const shareData = {
        title: songTitle,
        text: `JustSongs: ${songTitle}`,
        url: window.location.href
    };

    try {
        if (typeof navigator.share === "function") {
            await navigator.share(shareData);
            return;
        }

        if (typeof navigator.clipboard?.writeText !== "function") {
            throw new Error("Teilen und Kopieren werden nicht unterstützt.");
        }

        await navigator.clipboard.writeText(shareData.url);
        alert("Link zum Lied wurde kopiert.");
    } catch (error) {
        if (error?.name === "AbortError") return;

        console.error("Lied konnte nicht geteilt werden:", error);
        alert(
            `Lied konnte nicht geteilt werden: ${
                error instanceof Error ? error.message : String(error)
            }`
        );
    }
}

// Initialize
function init() {
    setSongControlsEnabled(false);
    document.getElementById("play-autoscroll")
        ?.addEventListener("click", autoScroll);
    document.getElementById("presentation-toggle")
        ?.addEventListener("click", togglePresentationMode);
    document.getElementById("previous-slide")
        ?.addEventListener("click", () => changePresentationSlide(-1));
    document.getElementById("next-slide")
        ?.addEventListener("click", () => changePresentationSlide(1));
    document.getElementById("previous-song")
        ?.addEventListener("click", () => void navigatePlaylistSong(-1));
    document.getElementById("next-song")
        ?.addEventListener("click", () => void navigatePlaylistSong(1));
    window.addEventListener("popstate", () => void loadSong());
    document.addEventListener("fullscreenchange", syncPresentationMode);
    document.addEventListener("keydown", exitPresentationOnEscape);
    setShortlinks();
    runSeparately("Wiedergabelisten", putinPlaylist);
    loadSong();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}