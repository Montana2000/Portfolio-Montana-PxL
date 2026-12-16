import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { generateContactPdfBuffer } from './server-lib/pdf.mjs';
import { sendGmailWithPdf } from './server-lib/mailer.mjs';
import { OWNER_EMAIL, buildContactEntry, buildContactEmailText } from './server-lib/contact-utils.mjs';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const SERVER_DATA_DIR = path.join(__dirname, 'server-data');
const AUTH_FILE = path.join(SERVER_DATA_DIR, 'auth.json');
const PROJECTS_JSON_FILE = path.join(SERVER_DATA_DIR, 'projects.json');
const CONFIG_JSON_FILE = path.join(SERVER_DATA_DIR, 'config.json');
const CONTACTS_JSON_FILE = path.join(SERVER_DATA_DIR, 'contacts.json');
const SMTP_JSON_FILE = path.join(SERVER_DATA_DIR, 'smtp.json');
const PDFS_DIR = path.join(SERVER_DATA_DIR, 'pdfs');
const PROJECTS_JS_FILE = path.join(__dirname, 'src', 'data', 'projects.js');
const UPLOADS_DIR = path.join(__dirname, 'src', 'assets', 'uploads');
const THUMBS_DIR = path.join(__dirname, 'src', 'assets', 'thumbs');

const SESSION_COOKIE = 'fd_admin_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);
const OPTIMIZABLE_RASTER_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm']);
const ALLOWED_UPLOAD_EXTS = new Set([...ALLOWED_IMAGE_EXTS, ...ALLOWED_VIDEO_EXTS]);

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav',
    '.pdf': 'application/pdf',
    '.ico': 'image/x-icon'
};

const DEFAULT_PROJECTS = [
    {
        id: 'proj-1',
        title: 'Projet fictif 01',
        category: 'Branding',
        subtitle: 'Identité visuelle et branding',
        year: '2026',
        gradient: 'linear-gradient(135deg,#1d2a6b,#4a1f6e 60%,#b9722c)',
        wide: true,
        badge: 'Placeholder — à remplacer',
        tagsLabel: 'Tags à renseigner',
        description: '',
        cover: '',
        coverType: '',
        gallery: [],
        hidden: false,
        href: '#contact'
    },
    {
        id: 'proj-2',
        title: 'Projet fictif 02',
        category: 'Direction artistique',
        subtitle: 'Direction artistique',
        year: '2026',
        gradient: 'linear-gradient(160deg,#12402f,#1d2a6b)',
        wide: false,
        badge: 'Placeholder — à remplacer',
        tagsLabel: 'Tags à renseigner',
        description: '',
        cover: '',
        coverType: '',
        gallery: [],
        hidden: false,
        href: '#contact'
    },
    {
        id: 'proj-3',
        title: 'Projet fictif 03',
        category: 'UI/UX',
        subtitle: 'UI/UX Design',
        year: '2025',
        gradient: 'linear-gradient(200deg,#4a1f6e,#080808 80%)',
        wide: false,
        badge: 'Placeholder — à remplacer',
        tagsLabel: 'Tags à renseigner',
        description: '',
        cover: '',
        coverType: '',
        gallery: [],
        hidden: false,
        href: '#contact'
    },
    {
        id: 'proj-4',
        title: 'Projet fictif 04',
        category: 'Communication',
        subtitle: 'Communication digitale',
        year: '2025',
        gradient: 'linear-gradient(120deg,#b9722c,#4a1f6e)',
        wide: true,
        badge: 'Placeholder — à remplacer',
        tagsLabel: 'Tags à renseigner',
        description: '',
        cover: '',
        coverType: '',
        gallery: [],
        hidden: false,
        href: '#contact'
    },
    {
        id: 'proj-5',
        title: 'Projet fictif 05',
        category: 'Motion',
        subtitle: 'Motion Design',
        year: '2025',
        gradient: 'linear-gradient(150deg,#1d2a6b,#12402f)',
        wide: false,
        badge: 'Placeholder — à remplacer',
        tagsLabel: 'Tags à renseigner',
        description: '',
        cover: '',
        coverType: '',
        gallery: [],
        hidden: false,
        href: '#contact'
    }
];

const DEFAULT_CONFIG = {
    portrait: './src/assets/images/portrait.webp',
    autoPublish: true
};

const PUBLISH_PATHS = [
    'src/data/projects.js',
    'src/assets/uploads',
    'src/assets/thumbs',
    'src/assets/images'
];

const deployState = {
    status: 'idle',
    message: 'Synchronisé · prêt pour Vercel',
    lastReason: '',
    lastUpdatedAt: null,
    lastPublishedAt: null,
    lastCommit: null,
    lastError: null
};

let deployTimer = null;
let deployInFlight = false;
let deployQueuedReason = null;

async function gitExec(args) {
    return execFileAsync('git', args, {
        cwd: __dirname,
        windowsHide: true,
        timeout: 120000
    });
}

async function getExistingPublishPaths() {
    const existing = [];
    for (const rel of PUBLISH_PATHS) {
        try {
            await fs.access(path.join(__dirname, rel));
            existing.push(rel);
        } catch {
            // Chemin absent sur le disque, ignoré pour git
        }
    }
    return existing;
}

function getDeploySnapshot(config) {
    return {
        ...deployState,
        autoPublish: config?.autoPublish !== false
    };
}

async function runGitSync(reason = 'Mise à jour depuis le dashboard Admin') {
    if (deployTimer) {
        clearTimeout(deployTimer);
        deployTimer = null;
    }

    if (deployInFlight) {
        deployQueuedReason = reason;
        return deployState;
    }

    deployInFlight = true;
    deployState.status = 'running';
    deployState.message = 'Publication automatique vers Vercel en cours…';
    deployState.lastReason = reason;
    deployState.lastUpdatedAt = new Date().toISOString();
    deployState.lastError = null;

    try {
        const targets = await getExistingPublishPaths();
        if (!targets.length) {
            deployState.status = 'success';
            deployState.message = 'Aucune source à synchroniser.';
            deployState.lastUpdatedAt = new Date().toISOString();
            return deployState;
        }

        await gitExec(['add', '-A', '--', ...targets]);
        const { stdout: statusOut } = await gitExec(['status', '--porcelain', '--', ...targets]);

        if (!statusOut.trim()) {
            const { stdout: aheadOut } = await gitExec(['rev-list', '--count', '@{u}..HEAD']).catch(() => ({ stdout: '0' }));
            if (Number(aheadOut.trim()) > 0) {
                await gitExec(['push']);
                const { stdout: headHash } = await gitExec(['rev-parse', '--short', 'HEAD']);
                deployState.lastCommit = headHash.trim();
                deployState.lastPublishedAt = new Date().toISOString();
                deployState.status = 'success';
                deployState.message = 'Poussé sur GitHub — Vercel déploie automatiquement.';
            } else {
                deployState.status = 'success';
                deployState.message = 'Déjà à jour sur GitHub & Vercel.';
            }
            deployState.lastUpdatedAt = new Date().toISOString();
            return deployState;
        }

        const safeReason = String(reason || 'Mise à jour dashboard').replace(/["\r\n]+/g, ' ').trim().slice(0, 72);
        await gitExec(['commit', '-m', `admin: ${safeReason}`, '--', ...targets]);

        try {
            await gitExec(['push']);
        } catch (pushErr) {
            const errText = String(pushErr?.stderr || pushErr?.message || '');
            if (/non-fast-forward|fetch first|rejected/i.test(errText)) {
                await gitExec(['pull', '--rebase', '--autostash', 'origin', 'main']);
                await gitExec(['push']);
            } else {
                throw pushErr;
            }
        }

        const { stdout: headHash } = await gitExec(['rev-parse', '--short', 'HEAD']);
        const now = new Date().toISOString();
        deployState.status = 'success';
        deployState.message = 'Mis en ligne sur GitHub — Vercel déploie automatiquement.';
        deployState.lastCommit = headHash.trim();
        deployState.lastPublishedAt = now;
        deployState.lastUpdatedAt = now;
        deployState.lastError = null;
    } catch (err) {
        deployState.status = 'error';
        deployState.message = 'Erreur de synchronisation GitHub / Vercel';
        deployState.lastUpdatedAt = new Date().toISOString();
        deployState.lastError = String(err?.stderr || err?.message || err || 'Erreur inconnue').trim();
    } finally {
        deployInFlight = false;
        if (deployQueuedReason) {
            const nextReason = deployQueuedReason;
            deployQueuedReason = null;
            runGitSync(nextReason).catch(() => {});
        }
    }

    return deployState;
}

function scheduleAutoPublish(config, reason) {
    if (config?.autoPublish === false) {
        return getDeploySnapshot(config);
    }
    if (deployTimer) {
        clearTimeout(deployTimer);
    }
    if (!deployInFlight) {
        deployState.status = 'pending';
        deployState.message = 'Synchronisation Vercel planifiée…';
    }
    deployState.lastReason = reason;
    deployState.lastUpdatedAt = new Date().toISOString();
    deployState.lastError = null;
    deployTimer = setTimeout(() => {
        deployTimer = null;
        runGitSync(reason).catch(() => {});
    }, 1200);
    return getDeploySnapshot(config);
}

async function ensureStorage() {
    await fs.mkdir(SERVER_DATA_DIR, { recursive: true });
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    await fs.mkdir(THUMBS_DIR, { recursive: true });
    await fs.mkdir(PDFS_DIR, { recursive: true });

    try {
        await fs.access(CONFIG_JSON_FILE);
    } catch {
        await fs.writeFile(CONFIG_JSON_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
    }

    try {
        await fs.access(CONTACTS_JSON_FILE);
    } catch {
        await fs.writeFile(CONTACTS_JSON_FILE, '[]', 'utf8');
    }

    try {
        await fs.access(SMTP_JSON_FILE);
    } catch {
        await fs.writeFile(SMTP_JSON_FILE, JSON.stringify({ email: OWNER_EMAIL, appPassword: '' }, null, 2), 'utf8');
    }

    try {
        await fs.access(PROJECTS_JSON_FILE);
    } catch {
        await fs.writeFile(PROJECTS_JSON_FILE, JSON.stringify(DEFAULT_PROJECTS, null, 2), 'utf8');
        await syncProjectsJs(DEFAULT_PROJECTS, DEFAULT_CONFIG);
    }
}

async function readJsonSafe(filePath, fallback) {
    try {
        const raw = await fs.readFile(filePath, 'utf8');
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

async function syncProjectsJs(projects, config) {
    const content = [
        '/**',
        ' * Données du portfolio générées automatiquement par l\'espace Admin.',
        ' * Modifiable aussi manuellement si besoin.',
        ' */',
        `window.PORTFOLIO_CONFIG = ${JSON.stringify(config, null, 4)};`,
        `window.PORTFOLIO_PROJECTS = ${JSON.stringify(projects, null, 4)};`,
        ''
    ].join('\n');
    await fs.writeFile(PROJECTS_JS_FILE, content, 'utf8');
}

function sendJson(res, status, data, headers = {}) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...headers
    });
    res.end(JSON.stringify(data));
}

function parseCookies(req) {
    const header = req.headers.cookie || '';
    const cookies = {};
    for (const part of header.split(';')) {
        const eqIdx = part.indexOf('=');
        if (eqIdx === -1) continue;
        const key = part.slice(0, eqIdx).trim();
        const val = part.slice(eqIdx + 1).trim();
        if (key) cookies[key] = decodeURIComponent(val);
    }
    return cookies;
}

function hashPassword(password, salt) {
    return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, auth) {
    const expected = Buffer.from(auth.hash, 'hex');
    const actual = crypto.scryptSync(password, auth.salt, 64);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function signSession(secret) {
    const payload = Buffer.from(JSON.stringify({
        iat: Date.now(),
        exp: Date.now() + SESSION_TTL_MS
    })).toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    return `${payload}.${sig}`;
}

function verifySession(token, secret) {
    if (!token || !secret) return false;
    const dotIdx = token.indexOf('.');
    if (dotIdx === -1) return false;
    const payload = token.slice(0, dotIdx);
    const sig = token.slice(dotIdx + 1);
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return false;
    }
    try {
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        return typeof data.exp === 'number' && data.exp > Date.now();
    } catch {
        return false;
    }
}

function buildSessionCookie(token, maxAgeSeconds = null) {
    const base = `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/`;
    return typeof maxAgeSeconds === 'number' ? `${base}; Max-Age=${maxAgeSeconds}` : base;
}

async function readBodyBuffer(req, maxBytes) {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
        total += chunk.length;
        if (total > maxBytes) {
            throw Object.assign(new Error('Payload too large'), { statusCode: 413 });
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

async function readJsonBody(req) {
    const buf = await readBodyBuffer(req, MAX_JSON_BYTES);
    if (!buf.length) return {};
    return JSON.parse(buf.toString('utf8'));
}

function sanitizeUploadFilename(originalName) {
    const decoded = path.basename(originalName || 'fichier');
    const ext = path.extname(decoded).toLowerCase();
    const base = path.basename(decoded, ext)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'media';
    const stamp = `${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    return { filename: `${base}-${stamp}${ext}`, ext };
}

async function maybeOptimizeRasterUpload(buf, filename, ext, maxDim = 1600, quality = 82, maxHeight = maxDim) {
    if (!OPTIMIZABLE_RASTER_EXTS.has(ext)) {
        return { buffer: buf, filename, ext };
    }
    try {
        const outBuf = await sharp(buf, { failOn: 'none' })
            .rotate()
            .resize(maxDim, maxHeight, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality, effort: 5 })
            .toBuffer();
        if (outBuf.length && (ext !== '.webp' || outBuf.length < buf.length)) {
            const webpName = `${path.basename(filename, ext)}.webp`;
            return { buffer: outBuf, filename: webpName, ext: '.webp' };
        }
    } catch {
        // Repli sur le fichier d'origine en cas d'erreur de décodage
    }
    return { buffer: buf, filename, ext };
}

const ALLOWED_ASPECTS = new Set(['auto', '4/3', '16/9', '21/9', '1/1', '4/5']);
const ALLOWED_GALLERY_LAYOUTS = new Set(['auto', 'full', 'half']);

function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

function sanitizeProject(raw, idx) {
    const cover = typeof raw.cover === 'string' ? raw.cover.trim() : '';
    const coverExt = path.extname(cover).toLowerCase();
    const inferredCoverType = ALLOWED_VIDEO_EXTS.has(coverExt) ? 'video' : (cover ? 'image' : '');

    const gallery = Array.isArray(raw.gallery)
        ? raw.gallery
            .filter(item => item && typeof item.url === 'string' && item.url.trim())
            .map(item => {
                const url = item.url.trim();
                const ext = path.extname(url).toLowerCase();
                const layout = ALLOWED_GALLERY_LAYOUTS.has(item.layout) ? item.layout : 'auto';
                return {
                    url,
                    type: ALLOWED_VIDEO_EXTS.has(ext) ? 'video' : 'image',
                    name: typeof item.name === 'string' ? item.name.trim().slice(0, 120) : '',
                    caption: typeof item.caption === 'string' ? item.caption.trim().slice(0, 200) : '',
                    layout
                };
            })
        : [];

    return {
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `proj-${Date.now()}-${idx}`,
        title: String(raw.title || 'Sans titre').trim().slice(0, 140),
        category: String(raw.category || 'Branding').trim().slice(0, 60),
        subtitle: String(raw.subtitle || '').trim().slice(0, 160),
        year: String(raw.year || new Date().getFullYear()).trim().slice(0, 20),
        gradient: String(raw.gradient || 'linear-gradient(135deg,#1d2a6b,#4a1f6e 60%,#b9722c)').trim().slice(0, 240),
        wide: Boolean(raw.wide),
        badge: String(raw.badge ?? '').trim().slice(0, 60),
        tagsLabel: String(raw.tagsLabel || '').trim().slice(0, 120),
        description: String(raw.description || '').trim().slice(0, 4000),
        cover,
        coverType: raw.coverType === 'video' || raw.coverType === 'image' ? raw.coverType : inferredCoverType,
        coverAspect: ALLOWED_ASPECTS.has(raw.coverAspect) ? raw.coverAspect : 'auto',
        coverFit: raw.coverFit === 'contain' ? 'contain' : 'cover',
        coverZoom: clampNum(raw.coverZoom, 1, 2.5, 1),
        coverPosX: clampNum(raw.coverPosX, 0, 100, 50),
        coverPosY: clampNum(raw.coverPosY, 0, 100, 50),
        gallery,
        showOnHome: raw.showOnHome !== false,
        hidden: Boolean(raw.hidden),
        href: String(raw.href || '#contact').trim().slice(0, 500) || '#contact'
    };
}

async function isAuthenticated(req) {
    const auth = await readJsonSafe(AUTH_FILE, null);
    if (!auth) return { configured: false, authenticated: false, auth: null };
    const cookies = parseCookies(req);
    const valid = verifySession(cookies[SESSION_COOKIE], auth.sessionSecret);
    return { configured: true, authenticated: valid, auth };
}

function isProtectedStaticPath(relativePath) {
    const normalized = relativePath.replace(/\\/g, '/').toLowerCase();
    const parts = normalized.split('/');
    if (parts.some(p => p.startsWith('.'))) return true;
    if (normalized === 'local-server.mjs' || normalized === 'package.json' || normalized === 'package-lock.json' || normalized === 'vercel.json') {
        return true;
    }
    if (parts[0] === 'server-data' || parts[0] === 'server-lib' || parts[0] === 'api') return true;
    return false;
}

async function handleApi(req, res, urlPath) {
    const method = req.method || 'GET';

    if (urlPath === '/api/contact' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = buildContactEntry(body);
        if (result.error) {
            return sendJson(res, 400, { error: result.error });
        }

        const { entry } = result;
        const { email, projectType, name, pdfFilename } = entry;

        const pdfBuffer = generateContactPdfBuffer(entry);
        await fs.writeFile(path.join(PDFS_DIR, pdfFilename), pdfBuffer);

        const smtp = await readJsonSafe(SMTP_JSON_FILE, { email: OWNER_EMAIL, appPassword: '' });
        if (smtp?.appPassword) {
            try {
                await sendGmailWithPdf({
                    gmailUser: smtp.email || OWNER_EMAIL,
                    appPassword: smtp.appPassword,
                    toEmail: OWNER_EMAIL,
                    replyTo: email,
                    subject: `Nouveau brief : ${projectType} — ${name}`,
                    textBody: buildContactEmailText(entry),
                    pdfBuffer,
                    pdfFilename
                });
                entry.emailSent = true;
            } catch (err) {
                entry.emailError = err.message || 'Échec envoi Gmail';
            }
        }

        const contacts = await readJsonSafe(CONTACTS_JSON_FILE, []);
        const nextContacts = [entry, ...(Array.isArray(contacts) ? contacts : [])];
        await fs.writeFile(CONTACTS_JSON_FILE, JSON.stringify(nextContacts, null, 2), 'utf8');

        return sendJson(res, 200, {
            ok: true,
            id: entry.id,
            emailSent: entry.emailSent,
            targetEmail: OWNER_EMAIL
        });
    }

    if (urlPath === '/api/admin/status' && method === 'GET') {
        const state = await isAuthenticated(req);
        return sendJson(res, 200, {
            configured: state.configured,
            authenticated: state.authenticated
        });
    }

    if (urlPath === '/api/admin/auth/setup' && method === 'POST') {
        const existing = await readJsonSafe(AUTH_FILE, null);
        if (existing) {
            return sendJson(res, 409, { error: 'Un mot de passe admin est déjà configuré.' });
        }
        const body = await readJsonBody(req);
        const password = String(body.password || '');
        if (password.length < 4) {
            return sendJson(res, 400, { error: 'Le mot de passe doit contenir au moins 4 caractères.' });
        }
        const salt = crypto.randomBytes(16).toString('hex');
        const sessionSecret = crypto.randomBytes(32).toString('hex');
        const auth = {
            salt,
            hash: hashPassword(password, salt),
            sessionSecret,
            updatedAt: new Date().toISOString()
        };
        await fs.writeFile(AUTH_FILE, JSON.stringify(auth, null, 2), 'utf8');
        const token = signSession(sessionSecret);
        return sendJson(
            res,
            200,
            { ok: true },
            { 'Set-Cookie': buildSessionCookie(token) }
        );
    }

    if (urlPath === '/api/admin/auth/login' && method === 'POST') {
        const auth = await readJsonSafe(AUTH_FILE, null);
        if (!auth) {
            return sendJson(res, 400, { error: 'Aucun mot de passe configuré.' });
        }
        const body = await readJsonBody(req);
        const password = String(body.password || '');
        if (!verifyPassword(password, auth)) {
            return sendJson(res, 401, { error: 'Mot de passe incorrect.' });
        }
        const token = signSession(auth.sessionSecret);
        const maxAge = body.remember ? Math.floor(SESSION_TTL_MS / 1000) : null;
        return sendJson(
            res,
            200,
            { ok: true },
            { 'Set-Cookie': buildSessionCookie(token, maxAge) }
        );
    }

    if (urlPath === '/api/admin/auth/logout' && method === 'POST') {
        return sendJson(
            res,
            200,
            { ok: true },
            { 'Set-Cookie': buildSessionCookie('', 0) }
        );
    }

    // All routes below require an authenticated admin session
    const state = await isAuthenticated(req);
    if (!state.authenticated) {
        return sendJson(res, 401, { error: 'Accès non autorisé. Veuillez vous connecter.' });
    }

    if (urlPath === '/api/admin/auth/password' && method === 'POST') {
        const body = await readJsonBody(req);
        const currentPassword = String(body.currentPassword || '');
        const newPassword = String(body.newPassword || '');
        if (!verifyPassword(currentPassword, state.auth)) {
            return sendJson(res, 401, { error: 'Mot de passe actuel incorrect.' });
        }
        if (newPassword.length < 4) {
            return sendJson(res, 400, { error: 'Le nouveau mot de passe doit contenir au moins 4 caractères.' });
        }
        const salt = crypto.randomBytes(16).toString('hex');
        const sessionSecret = crypto.randomBytes(32).toString('hex');
        const updatedAuth = {
            salt,
            hash: hashPassword(newPassword, salt),
            sessionSecret,
            updatedAt: new Date().toISOString()
        };
        await fs.writeFile(AUTH_FILE, JSON.stringify(updatedAuth, null, 2), 'utf8');
        const token = signSession(sessionSecret);
        return sendJson(
            res,
            200,
            { ok: true },
            { 'Set-Cookie': buildSessionCookie(token) }
        );
    }

    if (urlPath === '/api/admin/projects' && method === 'GET') {
        const projects = await readJsonSafe(PROJECTS_JSON_FILE, DEFAULT_PROJECTS);
        const config = await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG);
        return sendJson(res, 200, { projects, config });
    }

    if (urlPath === '/api/admin/projects' && method === 'PUT') {
        const body = await readJsonBody(req);
        if (!Array.isArray(body.projects)) {
            return sendJson(res, 400, { error: 'Format de projets invalide.' });
        }
        const cleaned = body.projects.map(sanitizeProject);
        const config = { ...DEFAULT_CONFIG, ...(await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG)) };
        await fs.writeFile(PROJECTS_JSON_FILE, JSON.stringify(cleaned, null, 2), 'utf8');
        await syncProjectsJs(cleaned, config);
        const deploy = scheduleAutoPublish(config, 'Mise à jour des projets');
        return sendJson(res, 200, { ok: true, projects: cleaned, deploy });
    }

    if (urlPath === '/api/admin/upload' && method === 'POST') {
        const rawName = decodeURIComponent(String(req.headers['x-filename'] || 'media.png'));
        const { filename, ext } = sanitizeUploadFilename(rawName);
        if (!ALLOWED_UPLOAD_EXTS.has(ext)) {
            return sendJson(res, 400, {
                error: 'Format non supporté. Formats acceptés : JPG, PNG, WebP, GIF, SVG, MP4, WebM.'
            });
        }
        const rawBuf = await readBodyBuffer(req, MAX_UPLOAD_BYTES);
        if (!rawBuf.length) {
            return sendJson(res, 400, { error: 'Fichier vide.' });
        }
        const optimized = await maybeOptimizeRasterUpload(rawBuf, filename, ext, 1600, 82);
        const destPath = path.join(UPLOADS_DIR, optimized.filename);
        await fs.writeFile(destPath, optimized.buffer);
        if (optimized.ext === '.webp') {
            const thumb = await maybeOptimizeRasterUpload(optimized.buffer, optimized.filename, '.webp', 900, 82, 1400);
            await fs.writeFile(path.join(THUMBS_DIR, optimized.filename), thumb.buffer).catch(() => {});
        }
        return sendJson(res, 200, {
            ok: true,
            url: `./src/assets/uploads/${optimized.filename}`,
            filename: optimized.filename,
            size: optimized.buffer.length,
            type: ALLOWED_VIDEO_EXTS.has(optimized.ext) ? 'video' : 'image'
        });
    }

    if (urlPath === '/api/admin/portrait' && method === 'POST') {
        const rawName = decodeURIComponent(String(req.headers['x-filename'] || 'portrait.jpg'));
        const { filename, ext } = sanitizeUploadFilename(rawName);
        if (!ALLOWED_IMAGE_EXTS.has(ext)) {
            return sendJson(res, 400, {
                error: 'Format image requis pour le portrait (JPG, PNG, WebP, GIF, SVG).'
            });
        }
        const rawBuf = await readBodyBuffer(req, MAX_UPLOAD_BYTES);
        if (!rawBuf.length) {
            return sendJson(res, 400, { error: 'Fichier vide.' });
        }
        const optimized = await maybeOptimizeRasterUpload(rawBuf, filename, ext, 1200, 86);
        const destPath = path.join(UPLOADS_DIR, optimized.filename);
        await fs.writeFile(destPath, optimized.buffer);
        const prevConfig = await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG);
        const config = { ...DEFAULT_CONFIG, ...prevConfig, portrait: `./src/assets/uploads/${optimized.filename}` };
        const projects = await readJsonSafe(PROJECTS_JSON_FILE, DEFAULT_PROJECTS);
        await fs.writeFile(CONFIG_JSON_FILE, JSON.stringify(config, null, 2), 'utf8');
        await syncProjectsJs(projects, config);
        const deploy = scheduleAutoPublish(config, 'Mise à jour de la photo de portrait');
        return sendJson(res, 200, { ok: true, config, deploy });
    }

    if (urlPath === '/api/admin/uploads' && method === 'GET') {
        const entries = await fs.readdir(UPLOADS_DIR, { withFileTypes: true });
        const files = [];
        for (const entry of entries) {
            if (!entry.isFile()) continue;
            const ext = path.extname(entry.name).toLowerCase();
            if (!ALLOWED_UPLOAD_EXTS.has(ext)) continue;
            const fullPath = path.join(UPLOADS_DIR, entry.name);
            const stat = await fs.stat(fullPath);
            files.push({
                filename: entry.name,
                url: `./src/assets/uploads/${entry.name}`,
                size: stat.size,
                mtimeMs: stat.mtimeMs,
                type: ALLOWED_VIDEO_EXTS.has(ext) ? 'video' : 'image'
            });
        }
        files.sort((a, b) => b.mtimeMs - a.mtimeMs);
        return sendJson(res, 200, { files });
    }

    if (urlPath === '/api/admin/uploads' && method === 'DELETE') {
        const body = await readJsonBody(req);
        const filename = path.basename(String(body.filename || ''));
        if (!filename) {
            return sendJson(res, 400, { error: 'Nom de fichier manquant.' });
        }
        const target = path.resolve(UPLOADS_DIR, filename);
        if (!target.startsWith(UPLOADS_DIR + path.sep)) {
            return sendJson(res, 403, { error: 'Chemin invalide.' });
        }
        await fs.unlink(target);
        const thumbTarget = path.resolve(THUMBS_DIR, filename);
        if (thumbTarget.startsWith(THUMBS_DIR + path.sep)) {
            await fs.unlink(thumbTarget).catch(() => {});
        }
        const config = { ...DEFAULT_CONFIG, ...(await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG)) };
        const deploy = scheduleAutoPublish(config, `Suppression média (${filename})`);
        return sendJson(res, 200, { ok: true, deploy });
    }

    if (urlPath === '/api/admin/contacts' && method === 'GET') {
        const contacts = await readJsonSafe(CONTACTS_JSON_FILE, []);
        const smtp = await readJsonSafe(SMTP_JSON_FILE, { email: OWNER_EMAIL, appPassword: '' });
        return sendJson(res, 200, {
            contacts: Array.isArray(contacts) ? contacts : [],
            smtp: {
                email: smtp?.email || OWNER_EMAIL,
                configured: Boolean(smtp?.appPassword)
            }
        });
    }

    if (urlPath === '/api/admin/contacts' && method === 'PATCH') {
        const body = await readJsonBody(req);
        const id = String(body.id || '').trim();
        const status = ['Nouveau', 'Lu', 'Archivé'].includes(body.status) ? body.status : null;
        if (!id || !status) {
            return sendJson(res, 400, { error: 'Paramètres invalides.' });
        }
        const contacts = await readJsonSafe(CONTACTS_JSON_FILE, []);
        const next = (Array.isArray(contacts) ? contacts : []).map(c => (c.id === id ? { ...c, status } : c));
        await fs.writeFile(CONTACTS_JSON_FILE, JSON.stringify(next, null, 2), 'utf8');
        return sendJson(res, 200, { ok: true, contacts: next });
    }

    if (urlPath === '/api/admin/contacts' && method === 'DELETE') {
        const body = await readJsonBody(req);
        const id = String(body.id || '').trim();
        const contacts = await readJsonSafe(CONTACTS_JSON_FILE, []);
        const target = (Array.isArray(contacts) ? contacts : []).find(c => c.id === id);
        if (!target) {
            return sendJson(res, 404, { error: 'Demande introuvable.' });
        }
        if (target.pdfFilename) {
            const pdfPath = path.resolve(PDFS_DIR, path.basename(target.pdfFilename));
            if (pdfPath.startsWith(PDFS_DIR + path.sep)) {
                await fs.unlink(pdfPath).catch(() => {});
            }
        }
        const next = contacts.filter(c => c.id !== id);
        await fs.writeFile(CONTACTS_JSON_FILE, JSON.stringify(next, null, 2), 'utf8');
        return sendJson(res, 200, { ok: true, contacts: next });
    }

    if (urlPath === '/api/admin/contacts/pdf' && method === 'GET') {
        const reqUrl = new URL(req.url, 'http://localhost');
        const id = reqUrl.searchParams.get('id') || '';
        const contacts = await readJsonSafe(CONTACTS_JSON_FILE, []);
        const entry = (Array.isArray(contacts) ? contacts : []).find(c => c.id === id);
        if (!entry) {
            return sendJson(res, 404, { error: 'Demande introuvable.' });
        }
        const filename = path.basename(entry.pdfFilename || `brief-${entry.id}.pdf`);
        const pdfPath = path.resolve(PDFS_DIR, filename);
        let pdfBuffer;
        try {
            pdfBuffer = await fs.readFile(pdfPath);
        } catch {
            pdfBuffer = generateContactPdfBuffer(entry);
            await fs.writeFile(pdfPath, pdfBuffer);
        }
        res.writeHead(200, {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${filename}"`,
            'Cache-Control': 'no-store'
        });
        res.end(pdfBuffer);
        return;
    }

    if (urlPath === '/api/admin/smtp' && method === 'POST') {
        const body = await readJsonBody(req);
        const email = String(body.email || OWNER_EMAIL).trim() || OWNER_EMAIL;
        if (body.clear) {
            await fs.writeFile(SMTP_JSON_FILE, JSON.stringify({ email, appPassword: '' }, null, 2), 'utf8');
            return sendJson(res, 200, { ok: true, smtp: { email, configured: false } });
        }
        const appPassword = String(body.appPassword || '').replace(/\s+/g, '');
        if (!appPassword) {
            return sendJson(res, 400, { error: 'Veuillez coller votre mot de passe d\'application Gmail.' });
        }
        await fs.writeFile(SMTP_JSON_FILE, JSON.stringify({ email, appPassword }, null, 2), 'utf8');
        return sendJson(res, 200, { ok: true, smtp: { email, configured: true } });
    }

    if (urlPath === '/api/admin/smtp/test' && method === 'POST') {
        const smtp = await readJsonSafe(SMTP_JSON_FILE, { email: OWNER_EMAIL, appPassword: '' });
        if (!smtp?.appPassword) {
            return sendJson(res, 400, { error: 'Configurez d\'abord le mot de passe d\'application Gmail.' });
        }
        const sample = {
            id: 'TEST-PDF',
            createdAt: new Date().toISOString(),
            name: 'Test Portfolio',
            email: OWNER_EMAIL,
            organization: 'Vérification automatique',
            phone: '+221 77 000 00 00',
            projectType: 'Direction artistique',
            budget: 'À définir',
            timeline: '2 semaines',
            message: 'Ceci est un test de réception des briefs clients en PDF depuis votre portfolio.'
        };
        const pdfBuffer = generateContactPdfBuffer(sample);
        await sendGmailWithPdf({
            gmailUser: smtp.email || OWNER_EMAIL,
            appPassword: smtp.appPassword,
            toEmail: OWNER_EMAIL,
            replyTo: OWNER_EMAIL,
            subject: 'Test Portfolio — Réception PDF activée',
            textBody: buildContactEmailText(sample),
            pdfBuffer,
            pdfFilename: 'test-brief-portfolio.pdf'
        });
        return sendJson(res, 200, { ok: true });
    }

    if (urlPath === '/api/admin/deploy-status' && method === 'GET') {
        const config = { ...DEFAULT_CONFIG, ...(await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG)) };
        return sendJson(res, 200, getDeploySnapshot(config));
    }

    if (urlPath === '/api/admin/deploy-settings' && method === 'POST') {
        const body = await readJsonBody(req);
        const prevConfig = await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG);
        const config = {
            ...DEFAULT_CONFIG,
            ...prevConfig,
            autoPublish: Boolean(body?.autoPublish)
        };
        await fs.writeFile(CONFIG_JSON_FILE, JSON.stringify(config, null, 2), 'utf8');
        return sendJson(res, 200, { ok: true, deploy: getDeploySnapshot(config) });
    }

    if (urlPath === '/api/admin/publish' && method === 'POST') {
        const body = await readJsonBody(req).catch(() => ({}));
        const config = { ...DEFAULT_CONFIG, ...(await readJsonSafe(CONFIG_JSON_FILE, DEFAULT_CONFIG)) };
        const reason = String(body?.reason || 'Publication manuelle depuis le dashboard Admin');
        await runGitSync(reason);
        return sendJson(res, deployState.status === 'error' ? 500 : 200, {
            ok: deployState.status !== 'error',
            error: deployState.lastError || undefined,
            deploy: getDeploySnapshot(config)
        });
    }

    return sendJson(res, 404, { error: 'Route API introuvable.' });
}

await ensureStorage();

const server = http.createServer(async (req, res) => {
    try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

        if (urlPath.startsWith('/api/')) {
            return await handleApi(req, res, urlPath);
        }

        let relativePath;
        if (urlPath === '/') {
            relativePath = 'index.html';
        } else if (urlPath === '/admin' || urlPath === '/admin/') {
            relativePath = 'admin.html';
        } else if (urlPath === '/projets' || urlPath === '/projets/') {
            relativePath = 'projets.html';
        } else if (urlPath === '/projet' || urlPath === '/projet/') {
            relativePath = 'projet.html';
        } else {
            relativePath = urlPath.replace(/^\/+/, '');
        }

        if (isProtectedStaticPath(relativePath)) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Forbidden');
            return;
        }

        const resolvedPath = path.resolve(__dirname, relativePath);
        if (!resolvedPath.startsWith(__dirname + path.sep) && resolvedPath !== path.join(__dirname, 'index.html')) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Forbidden');
            return;
        }

        const stat = await fs.stat(resolvedPath);
        const filePath = stat.isDirectory() ? path.join(resolvedPath, 'index.html') : resolvedPath;
        const ext = path.extname(filePath).toLowerCase();
        const content = await fs.readFile(filePath);

        const normalizedRel = relativePath.replace(/\\/g, '/');
        const isStaticAsset = normalizedRel.startsWith('src/assets/') && !normalizedRel.startsWith('src/assets/images/portrait');
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const cacheControl = isStaticAsset ? 'public, max-age=86400' : 'no-store';
        const range = req.headers.range;

        if (range && (ext === '.mp3' || ext === '.mp4' || ext === '.webm' || ext === '.mov' || ext === '.m4a' || ext === '.ogg' || ext === '.wav')) {
            const match = /^bytes=(\d+)-(\d*)$/.exec(range);
            if (match) {
                const start = Number(match[1]);
                const end = match[2] ? Math.min(Number(match[2]), content.length - 1) : content.length - 1;
                if (start < content.length && end >= start) {
                    const chunk = content.subarray(start, end + 1);
                    res.writeHead(206, {
                        'Content-Range': `bytes ${start}-${end}/${content.length}`,
                        'Accept-Ranges': 'bytes',
                        'Content-Length': String(chunk.length),
                        'Content-Type': contentType,
                        'Cache-Control': cacheControl
                    });
                    res.end(chunk);
                    return;
                }
            }
        }

        res.writeHead(200, {
            'Content-Type': contentType,
            'Content-Length': String(content.length),
            'Accept-Ranges': 'bytes',
            'Cache-Control': cacheControl
        });
        res.end(content);
    } catch (err) {
        const code = err?.statusCode || (err?.code === 'ENOENT' ? 404 : 500);
        if (req.url?.startsWith('/api/')) {
            return sendJson(res, code, { error: err?.message || 'Erreur serveur' });
        }
        res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(code === 404 ? 'Not Found' : 'Server Error');
    }
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`Portfolio prêt sur http://localhost:${PORT}`);
    console.log(`Admin privé sur http://localhost:${PORT}/admin`);
});
