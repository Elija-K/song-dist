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
async function loadSong() {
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
        const lied = params.get("lied") || params.get("song");

        if (!lied) {
            songElement.innerText = "Kein Lied angegeben.";
            return;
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

        const title = songElement.querySelector(".title");
        if (title) {
            document.title = title.innerText;
        }

    } catch (error) {
        console.error(error);
        songElement.innerText = "Lied konnte nicht geladen werden.";
        setSongControlsEnabled(false);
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

    if (!window.html2canvas || !window.jspdf) {
        alert("Die PDF-Bibliotheken wurden nicht geladen.");
        return;
    }

    let wrapper = null;

    try {
        const { jsPDF } = window.jspdf;

        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4",
            compress: true
        });

        // PDF layout
        const margin = 15;
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        const contentWidth = pageWidth - 2 * margin;
        const contentTop = 27;
        const contentBottom = pageHeight - 26;
        const contentHeight = contentBottom - contentTop;

        // Create an invisible copy
        wrapper = document.createElement("div");

        wrapper.style.cssText = `
            position: fixed;
            left: -10000px;
            top: 0;
            width: 750px;
            padding: 0;
            margin: 0;
            background: white;
            color: black;
            box-sizing: border-box;
        `;

        const clone = song.cloneNode(true);

        clone.style.cssText += `
            display: block;
            width: 100%;
            max-width: none;
            margin: 0;
            padding: 0;
            text-align: left;
        `;

        clone.style.color = "#111111";
        clone.querySelectorAll("*").forEach(element => {
            element.style.color = "#111111";
        });

        wrapper.appendChild(clone);
        document.body.appendChild(wrapper);

        await document.fonts.ready;

        const cloneRect = clone.getBoundingClientRect();

        // Render current song appearance
        const canvas = await html2canvas(clone, {
            scale: 2,
            backgroundColor: "#ffffff",
            useCORS: true,
            logging: false
        });

        const pixelsPerMM = canvas.width / contentWidth;
        const pageHeightPx = Math.floor(
            contentHeight * pixelsPerMM
        );

        const canvasScale = canvas.width / cloneRect.width;

        function getY(element, bottom = false) {
            const rect = element.getBoundingClientRect();

            return Math.max(0, Math.min(
                canvas.height,
                Math.round(
                    (
                        (bottom ? rect.bottom : rect.top) -
                        cloneRect.top
                    ) * canvasScale
                )
            ));
        }

        // Find the smallest paragraph elements
        const paragraphs = [
            ...clone.querySelectorAll(".paragraph")
        ].filter(element =>
            !element.querySelector(".paragraph")
        );

        if (!paragraphs.length) {
            throw new Error(
                "Keine ChordPro-Paragraphen gefunden."
            );
        }

        // Find section heading rows
        const headingRows = [
            ...clone.querySelectorAll("tr")
        ].filter(row =>
            row.querySelector("td.comment")
        );

        // Get the visual start of a paragraph including its heading
        function getBlockStart(paragraph) {
            const paragraphTop = getY(paragraph);

            const previousHeadings = headingRows
                .filter(row =>
                    getY(row, true) <= paragraphTop + 2
                )
                .sort((a, b) => getY(a) - getY(b));

            if (!previousHeadings.length) {
                return paragraphTop;
            }

            const heading = previousHeadings.at(-1);
            const headingBottom = getY(heading, true);

            // Only attach the heading if no other paragraph
            // lies between it and this paragraph
            const paragraphBetween = paragraphs.some(p =>
                p !== paragraph &&
                getY(p) >= headingBottom &&
                getY(p) < paragraphTop
            );

            return paragraphBetween
                ? paragraphTop
                : getY(heading);
        }

        // Section starts are the preferred page breaks
        const sectionStarts = paragraphs
            .map(getBlockStart)
            .sort((a, b) => a - b);

        // Include start and end of the song
        const primaryBreaks = [
            0,
            ...sectionStarts.filter(y => y > 0),
            canvas.height
        ].filter((v, i, arr) =>
            i === 0 || v !== arr[i - 1]
        );

        // Fallback page breaks between complete rows
        // (never between chords and their lyrics)
        const rowBreaks = [];

        const rows = [
            ...clone.querySelectorAll("tr")
        ].filter(row =>
            !row.querySelector("tr")
        );

        for (const row of rows) {
            const top = getY(row);

            if (top > 0 && top < canvas.height) {
                rowBreaks.push(top);
            }
        }

        // If a row contains only chords, keep it together
        // with the next lyrics row.
        const forbiddenBreaks = [];

        for (let i = 0; i < rows.length - 1; i++) {
            const current = rows[i];
            const next = rows[i + 1];

            const hasChords = !!current.querySelector(".chord");
            const hasLyrics = !!current.querySelector(".lyrics");
            const nextHasLyrics = !!next.querySelector(".lyrics");

            const heading = !!current.querySelector("td.comment");

            if (heading || (hasChords && !hasLyrics && nextHasLyrics)) {
                forbiddenBreaks.push(getY(next));
            }
        }

        // Prefer complete paragraphs, fall back to rows
        // only for sections that cannot fit on one page.
        const allowedBreaks = [...new Set([
            ...primaryBreaks,
            ...rowBreaks
        ])].sort((a, b) => a - b)
          .filter(y =>
              y === 0 ||
              y === canvas.height ||
              !forbiddenBreaks.includes(y)
          );

        function isInsideParagraph(y) {
            return paragraphs.some(p =>
                y > getY(p) &&
                y < getY(p, true)
            );
        }

        // A page boundary is preferred when outside
        // all complete paragraphs.
        function findPageBreak(start, maximumEnd) {
            if (maximumEnd >= canvas.height) {
                return canvas.height;
            }

            // 1. Prefer a complete section boundary
            const preferred = primaryBreaks
                .filter(y =>
                    y > start &&
                    y <= maximumEnd &&
                    !forbiddenBreaks.includes(y)
                )
                .at(-1);

            if (preferred !== undefined) {
                return preferred;
            }

            // 2. Fall back to complete row boundaries
            const fallback = allowedBreaks
                .filter(y =>
                    y > start &&
                    y <= maximumEnd
                )
                .at(-1);

            if (fallback !== undefined) {
                return fallback;
            }

            throw new Error(
                "Eine einzelne Akkord-/Textzeile ist zu gross " +
                "für die PDF-Seite."
            );
        }

        // Draw header and footer
        function addHeaderFooter(pageNumber) {
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(10);
            pdf.setTextColor(45, 55, 72);

            pdf.text(
                "JustSongs - songbuch.justsomeone.ch",
                margin,
                15
            );

            pdf.setDrawColor(210, 215, 220);
            pdf.setLineWidth(0.3);

            pdf.line(
                margin, 19,
                pageWidth - margin, 19
            );

            pdf.line(
                margin, pageHeight - 20,
                pageWidth - margin, pageHeight - 20
            );

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(9);
            pdf.setTextColor(105, 115, 125);

            pdf.text(
                "Ein Liederbuch von Elija Käser",
                margin,
                pageHeight - 13
            );

            pdf.text(
                String(pageNumber),
                pageWidth - margin,
                pageHeight - 13,
                { align: "right" }
            );
        }

        // Generate PDF pages
        let startY = 0;
        let pageNumber = 0;

        while (startY < canvas.height) {
            const maximumEnd = Math.min(
                startY + pageHeightPx,
                canvas.height
            );

            const endY = findPageBreak(
                startY,
                maximumEnd
            );

            if (endY <= startY) {
                throw new Error("Ungültiger Seitenumbruch.");
            }

            const sliceHeight = endY - startY;

            const pageCanvas = document.createElement("canvas");
            pageCanvas.width = canvas.width;
            pageCanvas.height = sliceHeight;

            const context = pageCanvas.getContext("2d");

            if (!context) {
                throw new Error("Canvas konnte nicht erstellt werden.");
            }

            context.fillStyle = "#ffffff";
            context.fillRect(
                0, 0,
                canvas.width,
                sliceHeight
            );

            context.drawImage(
                canvas,
                0,
                startY,
                canvas.width,
                sliceHeight,
                0,
                0,
                canvas.width,
                sliceHeight
            );

            if (pageNumber > 0) {
                pdf.addPage();
            }

            pageNumber++;

            addHeaderFooter(pageNumber);

            pdf.addImage(
                pageCanvas.toDataURL("image/png"),
                "PNG",
                margin,
                contentTop,
                contentWidth,
                sliceHeight / pixelsPerMM
            );

            startY = endY;
        }

        // Download PDF
        const filename = (document.title || "Lied")
            .replace(/[\\/:*?"<>|]/g, "_") + ".pdf";

        pdf.save(filename);

    } catch (error) {
        console.error("PDF export failed:", error);
        alert(
            "Das PDF konnte nicht erstellt werden: " +
            error.message
        );

    } finally {
        wrapper?.remove();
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
    if (previousButton) previousButton.disabled = currentPresentationSlide === 0;
    if (nextButton) nextButton.disabled = currentPresentationSlide === slides.length - 1;
}

function changePresentationSlide(offset) {
    currentPresentationSlide += offset;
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