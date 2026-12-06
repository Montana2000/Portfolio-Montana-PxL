import tls from 'node:tls';

function encodeHeaderUtf8(text) {
    return `=?UTF-8?B?${Buffer.from(String(text || ''), 'utf8').toString('base64')}?=`;
}

function wrapBase64(buf) {
    const b64 = buf.toString('base64');
    return b64.match(/.{1,76}/g)?.join('\r\n') || '';
}

function createSmtpReader(socket) {
    let buffer = '';
    const waiters = [];

    socket.on('data', chunk => {
        buffer += chunk.toString('utf8');
        while (waiters.length) {
            const lines = buffer.split('\r\n');
            // Chercher la dernière ligne complète terminant une réponse SMTP (code + espace)
            let endIdx = -1;
            for (let i = 0; i < lines.length - 1; i++) {
                if (/^\d{3} /.test(lines[i])) {
                    endIdx = i;
                    break;
                }
            }
            if (endIdx === -1) break;
            const consumed = lines.slice(0, endIdx + 1).join('\r\n');
            buffer = lines.slice(endIdx + 1).join('\r\n');
            const resolve = waiters.shift();
            resolve(consumed);
        }
    });

    const readResponse = () => new Promise((resolve, reject) => {
        const check = () => {
            const lines = buffer.split('\r\n');
            for (let i = 0; i < lines.length - 1; i++) {
                if (/^\d{3} /.test(lines[i])) {
                    const consumed = lines.slice(0, i + 1).join('\r\n');
                    buffer = lines.slice(i + 1).join('\r\n');
                    resolve(consumed);
                    return true;
                }
            }
            return false;
        };
        if (check()) return;

        const onErr = err => reject(err);
        socket.once('error', onErr);
        waiters.push(res => {
            socket.off('error', onErr);
            resolve(res);
        });
    });

    const sendCommand = async (cmd, expectedPrefix) => {
        if (cmd !== null) {
            socket.write(`${cmd}\r\n`);
        }
        const reply = await readResponse();
        if (expectedPrefix && !reply.trim().split('\r\n').pop().startsWith(expectedPrefix)) {
            throw new Error(`Erreur SMTP (${reply.trim()})`);
        }
        return reply;
    };

    return { readResponse, sendCommand };
}

export async function sendGmailWithPdf({
    gmailUser,
    appPassword,
    toEmail,
    replyTo,
    subject,
    textBody,
    pdfBuffer,
    pdfFilename
}) {
    const cleanPass = String(appPassword || '').replace(/\s+/g, '');
    if (!gmailUser || !cleanPass) {
        throw new Error('Identifiants Gmail incomplets.');
    }

    const socket = await new Promise((resolve, reject) => {
        const s = tls.connect(465, 'smtp.gmail.com', { servername: 'smtp.gmail.com' }, () => resolve(s));
        s.setTimeout(15000, () => {
            s.destroy(new Error('Délai dépassé lors de la connexion SMTP Gmail.'));
        });
        s.once('error', reject);
    });

    try {
        const { readResponse, sendCommand } = createSmtpReader(socket);
        const greeting = await readResponse();
        if (!greeting.startsWith('220')) {
            throw new Error(`Connexion SMTP refusée : ${greeting}`);
        }

        await sendCommand('EHLO portfolio.local', '250');
        await sendCommand('AUTH LOGIN', '334');
        await sendCommand(Buffer.from(gmailUser, 'utf8').toString('base64'), '334');
        await sendCommand(Buffer.from(cleanPass, 'utf8').toString('base64'), '235');

        await sendCommand(`MAIL FROM:<${gmailUser}>`, '250');
        await sendCommand(`RCPT TO:<${toEmail}>`, '250');
        await sendCommand('DATA', '354');

        const boundary = `----=_Part_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`;
        const mimeLines = [
            `From: ${encodeHeaderUtf8('Portfolio Fodé Dabo')} <${gmailUser}>`,
            `To: <${toEmail}>`,
            replyTo ? `Reply-To: <${replyTo}>` : null,
            `Subject: ${encodeHeaderUtf8(subject)}`,
            'MIME-Version: 1.0',
            `Content-Type: multipart/mixed; boundary="${boundary}"`,
            '',
            `--${boundary}`,
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            wrapBase64(Buffer.from(textBody, 'utf8')),
            '',
            `--${boundary}`,
            `Content-Type: application/pdf; name="${pdfFilename}"`,
            `Content-Disposition: attachment; filename="${pdfFilename}"`,
            'Content-Transfer-Encoding: base64',
            '',
            wrapBase64(pdfBuffer),
            '',
            `--${boundary}--`,
            '.'
        ].filter(line => line !== null);

        const payload = mimeLines.join('\r\n') + '\r\n';
        socket.write(payload);
        const dataReply = await readResponse();
        if (!dataReply.startsWith('250')) {
            throw new Error(`Envoi SMTP refusé : ${dataReply}`);
        }

        await sendCommand('QUIT', '221').catch(() => {});
    } finally {
        socket.end();
    }
}
