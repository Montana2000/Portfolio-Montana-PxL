import { generateContactPdfBuffer } from '../server-lib/pdf.mjs';
import { sendGmailWithPdf } from '../server-lib/mailer.mjs';
import { OWNER_EMAIL, buildContactEntry, buildContactEmailText } from '../server-lib/contact-utils.mjs';

async function parseJsonBody(req) {
    if (req.body && typeof req.body === 'object') {
        return req.body;
    }
    if (typeof req.body === 'string') {
        try {
            return JSON.parse(req.body);
        } catch {
            return {};
        }
    }
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
        total += chunk.length;
        if (total > 2 * 1024 * 1024) {
            throw new Error('Payload trop volumineux.');
        }
        chunks.push(chunk);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    } catch {
        return {};
    }
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Méthode non autorisée.' }));
        return;
    }

    try {
        const body = await parseJsonBody(req);
        const result = buildContactEntry(body);
        if (result.error) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: result.error }));
            return;
        }

        const { entry } = result;
        const pdfBuffer = generateContactPdfBuffer(entry);

        const gmailUser = process.env.SMTP_EMAIL || OWNER_EMAIL;
        const appPassword = String(process.env.SMTP_APP_PASSWORD || '').trim();

        if (appPassword) {
            try {
                await sendGmailWithPdf({
                    gmailUser,
                    appPassword,
                    toEmail: OWNER_EMAIL,
                    replyTo: entry.email,
                    subject: `Nouveau brief : ${entry.projectType} — ${entry.name}`,
                    textBody: buildContactEmailText(entry),
                    pdfBuffer,
                    pdfFilename: entry.pdfFilename
                });
                entry.emailSent = true;
            } catch (err) {
                entry.emailError = err.message || 'Échec envoi Gmail';
            }
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({
            ok: true,
            id: entry.id,
            emailSent: entry.emailSent,
            targetEmail: OWNER_EMAIL
        }));
    } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: err.message || 'Erreur serveur.' }));
    }
}
