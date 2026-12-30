async function exportSongCollectionPdf(songElements, filename, includeChords = null) {
    if (!Array.isArray(songElements) || songElements.length === 0) {
        throw new Error("Es wurden keine Lieder für den PDF-Export übergeben.");
    }

    if (!window.html2canvas || !window.jspdf) {
        throw new Error("Die PDF-Bibliotheken wurden nicht geladen.");
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true
    });

    const margin = 15;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const contentWidth = pageWidth - 2 * margin;
    const contentTop = 27;
    const contentBottom = pageHeight - 26;
    const contentHeight = contentBottom - contentTop;
    let pageNumber = 0;

    for (const songElement of songElements) {
        pageNumber = await appendSongToPdf(
            pdf,
            songElement,
            includeChords,
            pageNumber,
            {
                margin,
                pageWidth,
                pageHeight,
                contentWidth,
                contentTop,
                contentHeight
            }
        );
    }

    pdf.save(filename);
}

async function appendSongToPdf(
    pdf,
    songElement,
    includeChords,
    pageNumber,
    layout
) {
    let wrapper = null;

    try {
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

        const clone = songElement.cloneNode(true);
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

        if (includeChords === false) {
            clone.querySelectorAll("tr").forEach(row => {
                if (row.querySelector(".chord")) row.remove();
            });
        }

        wrapper.appendChild(clone);
        document.body.appendChild(wrapper);
        await document.fonts.ready;

        const cloneRect = clone.getBoundingClientRect();
        const canvas = await window.html2canvas(clone, {
            scale: 2,
            backgroundColor: "#ffffff",
            useCORS: true,
            logging: false
        });
        const pixelsPerMM = canvas.width / layout.contentWidth;
        const pageHeightPx = Math.floor(layout.contentHeight * pixelsPerMM);
        const canvasScale = canvas.width / cloneRect.width;

        function getY(element, bottom = false) {
            const rect = element.getBoundingClientRect();
            return Math.max(0, Math.min(
                canvas.height,
                Math.round(
                    ((bottom ? rect.bottom : rect.top) - cloneRect.top) *
                    canvasScale
                )
            ));
        }

        const paragraphs = [...clone.querySelectorAll(".paragraph")]
            .filter(element => !element.querySelector(".paragraph"));

        if (!paragraphs.length) {
            throw new Error("Keine ChordPro-Abschnitte für den PDF-Export gefunden.");
        }

        const headingRows = [...clone.querySelectorAll("tr")]
            .filter(row => row.querySelector("td.comment"));

        function getBlockStart(paragraph) {
            const paragraphTop = getY(paragraph);
            const previousHeadings = headingRows
                .filter(row => getY(row, true) <= paragraphTop + 2)
                .sort((a, b) => getY(a) - getY(b));

            if (!previousHeadings.length) return paragraphTop;

            const heading = previousHeadings.at(-1);
            const headingBottom = getY(heading, true);
            const paragraphBetween = paragraphs.some(other =>
                other !== paragraph &&
                getY(other) >= headingBottom &&
                getY(other) < paragraphTop
            );

            return paragraphBetween ? paragraphTop : getY(heading);
        }

        const sectionStarts = paragraphs
            .map(getBlockStart)
            .sort((a, b) => a - b);
        const primaryBreaks = [
            0,
            ...sectionStarts.filter(y => y > 0),
            canvas.height
        ].filter((value, index, values) =>
            index === 0 || value !== values[index - 1]
        );
        const rows = [...clone.querySelectorAll("tr")]
            .filter(row => !row.querySelector("tr"));
        const rowBreaks = rows
            .map(row => getY(row))
            .filter(y => y > 0 && y < canvas.height);
        const forbiddenBreaks = [];

        for (let index = 0; index < rows.length - 1; index++) {
            const current = rows[index];
            const next = rows[index + 1];
            const hasChords = !!current.querySelector(".chord");
            const hasLyrics = !!current.querySelector(".lyrics");
            const nextHasLyrics = !!next.querySelector(".lyrics");
            const isHeading = !!current.querySelector("td.comment");

            if (isHeading || (hasChords && !hasLyrics && nextHasLyrics)) {
                forbiddenBreaks.push(getY(next));
            }
        }

        const allowedBreaks = [...new Set([
            ...primaryBreaks,
            ...rowBreaks
        ])].sort((a, b) => a - b).filter(y =>
            y === 0 ||
            y === canvas.height ||
            !forbiddenBreaks.includes(y)
        );

        function findPageBreak(start, maximumEnd) {
            if (maximumEnd >= canvas.height) return canvas.height;

            const preferred = primaryBreaks
                .filter(y =>
                    y > start &&
                    y <= maximumEnd &&
                    !forbiddenBreaks.includes(y)
                )
                .at(-1);
            if (preferred !== undefined) return preferred;

            const fallback = allowedBreaks
                .filter(y => y > start && y <= maximumEnd)
                .at(-1);
            if (fallback !== undefined) return fallback;

            throw new Error(
                "Eine einzelne Akkord-/Textzeile ist zu gross für die PDF-Seite."
            );
        }

        function addHeaderFooter(number) {
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(10);
            pdf.setTextColor(45, 55, 72);
            pdf.text(
                "JustSongs - songbuch.justsomeone.ch",
                layout.margin,
                15
            );
            pdf.setDrawColor(210, 215, 220);
            pdf.setLineWidth(0.3);
            pdf.line(
                layout.margin, 19,
                layout.pageWidth - layout.margin, 19
            );
            pdf.line(
                layout.margin, layout.pageHeight - 20,
                layout.pageWidth - layout.margin, layout.pageHeight - 20
            );
            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(9);
            pdf.setTextColor(105, 115, 125);
            pdf.text(
                "Ein Liederbuch von Elija Käser",
                layout.margin,
                layout.pageHeight - 13
            );
            pdf.text(
                String(number),
                layout.pageWidth - layout.margin,
                layout.pageHeight - 13,
                { align: "right" }
            );
        }

        let startY = 0;
        while (startY < canvas.height) {
            const maximumEnd = Math.min(startY + pageHeightPx, canvas.height);
            const endY = findPageBreak(startY, maximumEnd);
            if (endY <= startY) throw new Error("Ungültiger Seitenumbruch.");

            const sliceHeight = endY - startY;
            const pageCanvas = document.createElement("canvas");
            pageCanvas.width = canvas.width;
            pageCanvas.height = sliceHeight;

            const context = pageCanvas.getContext("2d");
            if (!context) throw new Error("Canvas konnte nicht erstellt werden.");

            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, sliceHeight);
            context.drawImage(
                canvas,
                0, startY,
                canvas.width, sliceHeight,
                0, 0,
                canvas.width, sliceHeight
            );

            if (pageNumber > 0) pdf.addPage();
            pageNumber++;
            addHeaderFooter(pageNumber);
            pdf.addImage(
                pageCanvas.toDataURL("image/png"),
                "PNG",
                layout.margin,
                layout.contentTop,
                layout.contentWidth,
                sliceHeight / pixelsPerMM
            );
            startY = endY;
        }

        return pageNumber;
    } finally {
        wrapper?.remove();
    }
}
