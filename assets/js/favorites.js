function getFavorites() {
    if (localStorage.getItem("fav") === null) {
        localStorage.setItem("fav", JSON.stringify([]));
    }
    const fav = localStorage.getItem("fav");
    return fav;
}

function addFavorites() {
    const params = new URLSearchParams(window.location.search);
    const url = (params.get("lied") || params.get("song") || "")
        .replace(/\.cho$/i, "");

    if (!url) return;

    const titelElement = document.getElementsByClassName("title")[0];
    const titel = titelElement?.innerText || url;

    let fav = [];
    try {
        const parsed = JSON.parse(localStorage.getItem("fav") || "[]");
        fav = Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.warn("Ungültige Favoriten-Daten:", error);
    }

    if (fav.some(s =>
        String(s?.url ?? "").replace(/\.cho$/i, "") === url
    )) {
        console.log("Song bereits in den Favoriten");
        window.alert("Das Lied ist bereits in deinen Favoriten.");
        return;
    }
    const nextId = Math.max(0, ...fav.map(s => s.id)) + 1;

    fav.push({
        id: nextId,
        url: url,
        titel: titel,
        artist: "Not Implemented"
    });

    localStorage.setItem("fav", JSON.stringify(fav));
    alert("Favorit hinzugefügt.")
}

function removeFavorites() {
    const params = new URLSearchParams(window.location.search);
    const url = params.get("lied") || params.get("song");

    if (!url) return;

    let favorites = [];
    try {
        const parsed = JSON.parse(localStorage.getItem("fav") || "[]");
        favorites = Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.warn("Ungültige Favoriten-Daten:", error);
    }

    favorites = favorites.filter(s =>
        String(s?.url ?? "").replace(/\.cho$/i, "") !==
        url.replace(/\.cho$/i, "")
    );

    localStorage.setItem("fav", JSON.stringify(favorites));
    alert("Favorit entfernt.")
}

function clearFavorites() {

}