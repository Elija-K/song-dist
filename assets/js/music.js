
"use strict";

// ==========================================
// YOUTUBE PLAYER
// ==========================================

let player = null;
let youtubeVideoId = null;
let youtubeApiReady = false;
let playerReady = false;
let loadedVideoId = null;
let playWhenReady = false;
let playerFailed = false;

// YouTube API laden
window.onYouTubeIframeAPIReady = function () {
    youtubeApiReady = true;
    initYouTubePlayer();
};

function loadYouTubeAPI() {
    if (window.YT?.Player) {
        youtubeApiReady = true;
        initYouTubePlayer();
        return;
    }

    if (!document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
    )) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.onerror = () => {
            console.error("YouTube-Player konnte nicht geladen werden.");
            usePlayerFallback();
        };
        document.head.appendChild(script);
    }
}

// YouTube-Video aus den Metadaten übernehmen.
// Gleiche Prüfung wie beim YouTube-Knopf: beide sind immer zusammen an oder aus.
function loadYouTubeSong() {
    youtubeVideoId = getYouTubeVideoId(songMetadata.youtube);
    playWhenReady = false;
    updateSongButton(!!youtubeVideoId);
    if (playerFailed) usePlayerFallback();

    if (!youtubeVideoId) {
        if (playerReady) player.stopVideo();
        return;
    }

    initYouTubePlayer();
}

// Player erstellen oder Video wechseln
function initYouTubePlayer() {
    if (!youtubeApiReady || !youtubeVideoId) return;

    if (player) {
        if (playerReady && loadedVideoId !== youtubeVideoId) {
            player.cueVideoById(youtubeVideoId);
            loadedVideoId = youtubeVideoId;
        }
        return;
    }

    const container = document.getElementById("player");

    if (!container) {
        console.warn("YouTube Player: #player fehlt im HTML.");
        return;
    }

    player = new YT.Player("player", {
        width: 320,
        height: 180,
        videoId: youtubeVideoId,
        playerVars: {
            autoplay: 0,
            controls: 1,
            rel: 0,
            playsinline: 1
        },
        events: {
            onReady: onPlayerReady,
            onStateChange: onPlayerStateChange,
            onError: onPlayerError
        }
    });
}

// Player bereit
function onPlayerReady(event) {
    playerReady = true;

    console.log("YouTube Player bereit");

    if (youtubeVideoId) {
        event.target.cueVideoById(youtubeVideoId);
        loadedVideoId = youtubeVideoId;

        if (playWhenReady) {
            playWhenReady = false;
            event.target.playVideo();
        }
    }
}

// Song abspielen / pausieren
function PlaySong() {
    if (!youtubeVideoId) return;

    // Kein eingebetteter Player möglich: direkt auf YouTube öffnen
    if (playerFailed) {
        window.open(
            `https://www.youtube.com/watch?v=${youtubeVideoId}`,
            "_blank",
            "noopener,noreferrer"
        );
        return;
    }

    // Player lädt noch: Klick merken und danach abspielen
    if (!player || !playerReady) {
        playWhenReady = true;
        return;
    }

    const state = player.getPlayerState();

    if (state === YT.PlayerState.PLAYING) {
        player.pauseVideo();
    } else {
        player.playVideo();
    }
}

// Button aktualisieren
function updateSongButton(enabled) {
    const button = document.getElementById("play-song");
    if (!button) return;

    button.disabled = !enabled;
    button.classList.toggle("disabled", !enabled);

    if (!enabled) button.innerText = "Lied abspielen";
}

// Player Status
function onPlayerStateChange(event) {
    const button = document.getElementById("play-song");
    if (!button) return;

    button.innerText =
        event.data === YT.PlayerState.PLAYING
            ? "Lied pausieren"
            : "Lied abspielen";
}

// Fehlerbehandlung
function onPlayerError(event) {
    console.error("YouTube Player Fehler:", event.data);
    usePlayerFallback();
}

// Player gesperrt oder Einbetten nicht erlaubt: Knopf öffnet YouTube
function usePlayerFallback() {
    playerFailed = true;
    playWhenReady = false;

    const button = document.getElementById("play-song");
    if (button && youtubeVideoId) button.innerText = "Lied auf YouTube abspielen";
}


// ==========================================
// METRONOM
// ==========================================

let audioContext = null;
let metronomeTimer = null;
let metronomeRunning = false;

// Nur mit gültigem Tempo UND Takt aus der ChordPro-Datei verfügbar
let metronomeAvailable = false;
let metronomeBpm = 0;
let beatsPerBar = 0;
let beatUnit = 0;

let currentBeat = 0;
let nextBeatTime = 0;

// Metronom-Daten aus ChordPro laden
function loadMetronome() {
    stopMetronome();

    const bpm = Number(songMetadata.tempo);
    const time = /^(\d{1,2})\s*\/\s*(1|2|4|8|16)$/.exec(songMetadata.time || "");

    metronomeAvailable = bpm > 0 && bpm <= 400 && !!time && Number(time[1]) > 0;

    if (metronomeAvailable) {
        metronomeBpm = bpm;
        beatsPerBar = Number(time[1]);
        beatUnit = Number(time[2]);
    }
    const tact = beatsPerBar + "/" + beatUnit;
    document.getElementById("bpm").innerText = bpm
    document.getElementById("tact").innerText = tact

    updateMetronomeButton();

    // Optionale Anzeige
    const info = document.getElementById("metronome-info");

    if (info) {
        info.innerText = metronomeAvailable
            ? `${metronomeBpm} BPM | ${beatsPerBar}/${beatUnit}`
            : "";
    }
}

// Metronom-Knopf nur freigeben, wenn Tempo und Takt vorhanden sind
function updateMetronomeButton() {
    setButtonEnabled("play-metronom", metronomeAvailable);

    const button = document.getElementById("play-metronom");
    if (button) {
        button.title = metronomeAvailable
            ? `${metronomeBpm} BPM, ${beatsPerBar}/${beatUnit}`
            : "Tempo oder Takt fehlt bei diesem Lied";
    }
}

// Klickton erzeugen
function playMetronomeClick(time, accented) {
    if (!audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(
        accented ? 1200 : 800,
        time
    );

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.35, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

    oscillator.start(time);
    oscillator.stop(time + 0.06);
}

// Schlag planen
function scheduleBeat() {
    const accented = currentBeat === 0;

    playMetronomeClick(nextBeatTime, accented);

    // BPM beziehen sich hier auf Viertelnoten
    const secondsPerBeat =
        (60 / metronomeBpm) * (4 / beatUnit);

    nextBeatTime += secondsPerBeat;

    currentBeat = (currentBeat + 1) % beatsPerBar;
}

// Präziser Audio-Scheduler
function metronomeScheduler() {
    if (!metronomeRunning || !audioContext) return;

    while (nextBeatTime < audioContext.currentTime + 0.1) {
        scheduleBeat();
    }
}

// Metronom starten
async function startMetronome() {
    if (metronomeRunning || !metronomeAvailable) return;

    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
        console.error("Web Audio API wird nicht unterstützt.");
        return;
    }

    const context = new AudioContextClass();
    audioContext = context;

    await context.resume();

    // Falls während resume() gestoppt wurde
    if (audioContext !== context) {
        await context.close();
        return;
    }

    metronomeRunning = true;
    currentBeat = 0;
    nextBeatTime = context.currentTime + 0.05;

    metronomeScheduler();

    metronomeTimer = setInterval(
        metronomeScheduler,
        25
    );

    const button = document.getElementById("play-metronom");

    if (button) {
        button.innerText = "Metronom stoppen";
    }
}

// Metronom stoppen
function stopMetronome() {
    metronomeRunning = false;

    if (metronomeTimer !== null) {
        clearInterval(metronomeTimer);
        metronomeTimer = null;
    }

    if (audioContext) {
        const oldContext = audioContext;
        audioContext = null;

        oldContext.close().catch(console.error);
    }

    const button = document.getElementById("play-metronom");

    if (button) {
        button.innerText = "Metronom starten";
    }
}

// Metronom starten / stoppen
function toggleMetronome() {
    if (metronomeRunning) {
        stopMetronome();
    } else {
        startMetronome().catch(error => {
            console.error("Metronom-Fehler:", error);
            stopMetronome();
        });
    }
}


// ==========================================
// MUSIC INITIALIZATION
// ==========================================

// Aufrufen, nachdem originalSong geladen wurde
function loadMusic() {
    runSeparately("Lied abspielen", loadYouTubeSong);
    runSeparately("Metronom", loadMetronome);
}

// Buttons verbinden
function initMusic() {
    document.getElementById("play-song")
        ?.addEventListener("click", PlaySong);
    document.getElementById("play-metronom")
        ?.addEventListener("click", toggleMetronome);

    updateSongButton(!!youtubeVideoId);
    updateMetronomeButton();

    loadYouTubeAPI();
}

// DOM bereit
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMusic);
} else {
    initMusic();
}
