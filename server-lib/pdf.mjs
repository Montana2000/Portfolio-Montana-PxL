/**
 * Générateur de PDF structuré 1.4 sans dépendances externes.
 * Encode les caractères français en WinAnsiEncoding (octal) pour un rendu propre.
 */

const WINANSI_MAP = new Map([
    [0x20AC, 0x80], // €
    [0x201A, 0x82], // ‚
    [0x0192, 0x83], // ƒ
    [0x201E, 0x84], // „
    [0x2026, 0x85], // …
    [0x2020, 0x86], // †
    [0x2021, 0x87], // ‡
    [0x02C6, 0x88], // ˆ
    [0x2030, 0x89], // ‰
    [0x0160, 0x8A], // Š
    [0x2039, 0x8B], // ‹
    [0x0152, 0x8C], // Œ
    [0x017D, 0x8E], // Ž
    [0x2018, 0x91], // ‘
    [0x2019, 0x92], // ’
    [0x201C, 0x93], // “
    [0x201D, 0x94], // ”
    [0x2022, 0x95], // •
    [0x2013, 0x96], // –
    [0x2014, 0x97], // —
    [0x02DC, 0x98], // ˜
    [0x2122, 0x99], // ™
    [0x0161, 0x9A], // š
    [0x203A, 0x9B], // ›
    [0x0153, 0x9C], // œ
    [0x017E, 0x9E], // ž
    [0x0178, 0x9F]  // Ÿ
]);

function encodePdfText(str) {
    let out = '';
    for (const ch of String(str ?? '')) {
        const code = ch.codePointAt(0);
        let byte = null;
        if (code >= 0x20 && code <= 0x7E) {
            if (ch === '\\' || ch === '(' || ch === ')') {
                out += '\\' + ch;
            } else {
                out += ch;
            }
            continue;
        }
        if (code >= 0xA0 && code <= 0xFF) {
            byte = code;
        } else if (WINANSI_MAP.has(code)) {
            byte = WINANSI_MAP.get(code);
        } else if (ch === '\t') {
            out += '    ';
            continue;
        } else {
            byte = 0x3F; // '?'
        }
        out += '\\' + byte.toString(8).padStart(3, '0');
    }
    return `(${out})`;
}

function wrapText(text, maxChars) {
    const paragraphs = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
    const lines = [];
    for (const para of paragraphs) {
        const trimmed = para.trim();
        if (!trimmed) {
            lines.push('');
            continue;
        }
        const words = trimmed.split(/\s+/);
        let current = '';
        for (const word of words) {
            if (!current) {
                current = word;
            } else if (current.length + 1 + word.length <= maxChars) {
                current += ' ' + word;
            } else {
                lines.push(current);
                current = word;
            }
            while (current.length > maxChars) {
                lines.push(current.slice(0, maxChars));
                current = current.slice(maxChars);
            }
        }
        if (current) lines.push(current);
    }
    return lines;
}

function rgbFill(r, g, b) {
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`;
}

function rgbStroke(r, g, b) {
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`;
}

function drawText(ops, fontKey, size, x, y, text, color = [20, 20, 20]) {
    ops.push('BT');
    ops.push(`/${fontKey} ${size} Tf`);
    ops.push(rgbFill(color[0], color[1], color[2]));
    ops.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
    ops.push(`${encodePdfText(text)} Tj`);
    ops.push('ET');
}

function drawRect(ops, x, y, w, h, fillColor, strokeColor = null, lineWidth = 1) {
    if (fillColor) ops.push(rgbFill(fillColor[0], fillColor[1], fillColor[2]));
    if (strokeColor) {
        ops.push(rgbStroke(strokeColor[0], strokeColor[1], strokeColor[2]));
        ops.push(`${lineWidth} w`);
    }
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (fillColor && strokeColor) ops.push('B');
    else if (fillColor) ops.push('f');
    else if (strokeColor) ops.push('S');
}

function drawLine(ops, x1, y1, x2, y2, color, width = 1) {
    ops.push(rgbStroke(color[0], color[1], color[2]));
    ops.push(`${width} w`);
    ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
}

function formatDateFr(iso) {
    try {
        return new Date(iso).toLocaleString('fr-FR', {
            dateStyle: 'long',
            timeStyle: 'short'
        });
    } catch {
        return String(iso || '');
    }
}

export function generateContactPdfBuffer(entry) {
    const PAGE_W = 595.28;
    const PAGE_H = 841.89;
    const M = 44;
    const CONTENT_W = PAGE_W - M * 2;

    const pagesOps = [];
    const ops = [];

    // Fond crème clair de la page
    drawRect(ops, 0, 0, PAGE_W, PAGE_H, [250, 249, 246]);

    // En-tête sombre éditorial
    drawRect(ops, 0, PAGE_H - 116, PAGE_W, 116, [18, 18, 20]);
    drawRect(ops, 0, PAGE_H - 120, PAGE_W, 4, [255, 173, 102]);

    // Pastille FD
    drawRect(ops, M, PAGE_H - 76, 34, 34, [28, 29, 32], [255, 173, 102], 1.2);
    drawText(ops, 'F2', 12, M + 8.5, PAGE_H - 63, 'FD', [255, 173, 102]);

    drawText(ops, 'F2', 18, M + 48, PAGE_H - 54, 'FODE DABO — BRIEF PROJET CLIENT', [250, 250, 250]);
    drawText(ops, 'F1', 10, M + 48, PAGE_H - 72, `Référence : ${entry.id}  |  Reçu le ${formatDateFr(entry.createdAt)}`, [180, 180, 185]);
    drawText(ops, 'F1', 9.5, M, PAGE_H - 98, 'Document structuré généré automatiquement depuis le formulaire de contact du portfolio', [163, 163, 163]);

    let y = PAGE_H - 152;

    // Section 01 : Coordonnées du client
    drawText(ops, 'F2', 10, M, y, '01 / COORDONNEES DU CLIENT', [179, 90, 0]);
    y -= 10;
    drawLine(ops, M, y, PAGE_W - M, y, [214, 210, 202], 0.8);
    y -= 16;

    const colW = (CONTENT_W - 14) / 2;
    const drawFieldBox = (x, topY, w, h, label, value) => {
        drawRect(ops, x, topY - h, w, h, [255, 255, 255], [220, 216, 208], 0.8);
        drawText(ops, 'F1', 8.5, x + 12, topY - 16, label, [110, 110, 110]);
        const valLines = wrapText(value || 'Non renseigné', 36).slice(0, 2);
        valLines.forEach((line, idx) => {
            drawText(ops, 'F2', 10.5, x + 12, topY - 32 - idx * 13, line, [20, 20, 20]);
        });
    };

    const boxH = 50;
    drawFieldBox(M, y, colW, boxH, 'NOM COMPLET', entry.name);
    drawFieldBox(M + colW + 14, y, colW, boxH, 'ADRESSE EMAIL', entry.email);
    y -= boxH + 12;

    drawFieldBox(M, y, colW, boxH, 'ENTREPRISE / ORGANISATION', entry.organization || 'Particulier / Non précisé');
    drawFieldBox(M + colW + 14, y, colW, boxH, 'TELEPHONE', entry.phone || 'Non renseigné');
    y -= boxH + 28;

    // Section 02 : Cadre du projet
    drawText(ops, 'F2', 10, M, y, '02 / CADRE DU PROJET', [179, 90, 0]);
    y -= 10;
    drawLine(ops, M, y, PAGE_W - M, y, [214, 210, 202], 0.8);
    y -= 16;

    drawFieldBox(M, y, colW, boxH, 'TYPE DE PROJET', entry.projectType);
    drawFieldBox(M + colW + 14, y, colW, boxH, 'BUDGET INDICATIF', entry.budget || 'Non précisé');
    y -= boxH + 12;

    drawFieldBox(M, y, colW, boxH, 'DELAI SOUHAITE', entry.timeline || 'Flexible / Non précisé');
    drawFieldBox(M + colW + 14, y, colW, boxH, 'DESTINATAIRE PORTFOLIO', 'fodemamasadadabo@gmail.com');
    y -= boxH + 28;

    // Section 03 : Description détaillée du besoin
    drawText(ops, 'F2', 10, M, y, '03 / DESCRIPTION DU BESOIN', [179, 90, 0]);
    y -= 10;
    drawLine(ops, M, y, PAGE_W - M, y, [214, 210, 202], 0.8);
    y -= 14;

    const descLines = wrapText(entry.message || '', 84);
    const lineHeight = 14.5;
    const footerReserve = 66;
    const availFirstPage = y - footerReserve - 24;
    const maxFirstLines = Math.max(4, Math.floor(availFirstPage / lineHeight));

    const firstBatch = descLines.slice(0, maxFirstLines);
    const restBatch = descLines.slice(maxFirstLines);

    const firstBoxH = Math.max(96, firstBatch.length * lineHeight + 28);
    drawRect(ops, M, y - firstBoxH, CONTENT_W, firstBoxH, [255, 255, 255], [220, 216, 208], 0.8);
    firstBatch.forEach((line, idx) => {
        if (line) {
            drawText(ops, 'F1', 10.5, M + 14, y - 22 - idx * lineHeight, line, [24, 24, 24]);
        }
    });

    // Pied de page 1
    drawLine(ops, M, 44, PAGE_W - M, 44, [214, 210, 202], 0.6);
    drawText(ops, 'F1', 8.5, M, 28, 'Fodé Dabo — Référent Digital & Direction Artistique  |  fodemamasadadabo@gmail.com', [120, 120, 120]);
    drawText(ops, 'F1', 8.5, PAGE_W - M - 40, 28, restBatch.length ? 'Page 1/2' : 'Page 1/1', [120, 120, 120]);
    pagesOps.push(ops);

    // Page 2 si description très longue
    if (restBatch.length) {
        const ops2 = [];
        drawRect(ops2, 0, 0, PAGE_W, PAGE_H, [250, 249, 246]);
        drawText(ops2, 'F2', 10, M, PAGE_H - 54, `03 / DESCRIPTION DU BESOIN (SUITE) — ${entry.name}`, [179, 90, 0]);
        drawLine(ops2, M, PAGE_H - 64, PAGE_W - M, PAGE_H - 64, [214, 210, 202], 0.8);

        const maxSecondLines = Math.floor((PAGE_H - 140) / lineHeight);
        const secondBatch = restBatch.slice(0, maxSecondLines);
        const box2H = secondBatch.length * lineHeight + 28;
        const y2 = PAGE_H - 80;

        drawRect(ops2, M, y2 - box2H, CONTENT_W, box2H, [255, 255, 255], [220, 216, 208], 0.8);
        secondBatch.forEach((line, idx) => {
            if (line) {
                drawText(ops2, 'F1', 10.5, M + 14, y2 - 22 - idx * lineHeight, line, [24, 24, 24]);
            }
        });

        drawLine(ops2, M, 44, PAGE_W - M, 44, [214, 210, 202], 0.6);
        drawText(ops2, 'F1', 8.5, M, 28, 'Fodé Dabo — Référent Digital & Direction Artistique  |  fodemamasadadabo@gmail.com', [120, 120, 120]);
        drawText(ops2, 'F1', 8.5, PAGE_W - M - 40, 28, 'Page 2/2', [120, 120, 120]);
        pagesOps.push(ops2);
    }

    // Assemblage PDF 1.4
    const objects = [];
    const addObj = body => {
        objects.push(body);
        return objects.length;
    };

    const catalogId = addObj(''); // 1
    const pagesId = addObj('');   // 2
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = [];
    for (const pageOpList of pagesOps) {
        const stream = pageOpList.join('\n');
        const streamLen = Buffer.byteLength(stream, 'latin1');
        const contentId = addObj(`<< /Length ${streamLen} >>\nstream\n${stream}\nendstream`);
        const pageId = addObj(
            `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
            `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> ` +
            `/Contents ${contentId} 0 R >>`
        );
        pageIds.push(pageId);
    }

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
        offsets.push(Buffer.byteLength(pdf, 'latin1'));
        pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }

    const xrefOffset = Buffer.byteLength(pdf, 'latin1');
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i < offsets.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    return Buffer.from(pdf, 'latin1');
}
