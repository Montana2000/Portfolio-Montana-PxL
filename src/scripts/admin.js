(() => {
    const GRADIENTS = [
        'linear-gradient(135deg,#1d2a6b,#4a1f6e 60%,#b9722c)',
        'linear-gradient(160deg,#12402f,#1d2a6b)',
        'linear-gradient(200deg,#4a1f6e,#080808 80%)',
        'linear-gradient(120deg,#b9722c,#4a1f6e)',
        'linear-gradient(150deg,#1d2a6b,#12402f)',
        'linear-gradient(135deg,#2a1f1d,#b35a00 70%,#1c1d1e)'
    ];

    const state = {
        configured: false,
        projects: [],
        files: [],
        contacts: [],
        smtp: { email: 'fodemamasadadabo@gmail.com', configured: false },
        config: { portrait: './src/assets/images/portrait.webp', autoPublish: true },
        deploy: { status: 'idle', message: 'Synchronisé · prêt pour Vercel', autoPublish: true },
        cover: '',
        coverType: '',
        coverAspect: 'auto',
        coverFit: 'cover',
        coverZoom: 1,
        coverPosX: 50,
        coverPosY: 50,
        gallery: [],
        gradient: GRADIENTS[0]
    };

    const $ = id => document.getElementById(id);

    const esc = str => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formatBytes = bytes => {
        if (bytes < 1024) return `${bytes} o`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
    };

    let toastTimer = null;
    const toast = (msg, kind = 'ok') => {
        const el = $('toast');
        el.textContent = msg;
        el.className = `toast show ${kind}`;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
    };

    async function apiJson(url, options = {}) {
        const res = await fetch(url, {
            credentials: 'same-origin',
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(options.headers || {})
            }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || `Erreur HTTP ${res.status}`);
        }
        return data;
    }

    async function uploadFile(file, endpoint = '/api/admin/upload') {
        const res = await fetch(endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': file.type || 'application/octet-stream',
                'X-Filename': encodeURIComponent(file.name)
            },
            body: file
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || `Échec de l'upload (${res.status})`);
        }
        return data;
    }

    // ------------------------------------------------------------------------
    // Thème clair / sombre
    // ------------------------------------------------------------------------
    const root = document.documentElement;
    const themeBtn = $('th');
    const themeIcon = $('ti');

    const isDark = () => (
        root.dataset.theme
            ? root.dataset.theme === 'dark'
            : !window.matchMedia('(prefers-color-scheme:light)').matches
    );

    function paintTheme() {
        const dark = isDark();
        if (themeIcon) themeIcon.textContent = dark ? '☀' : '☾';
        if (themeBtn) {
            const label = dark ? 'Passer en mode clair' : 'Passer en mode sombre';
            themeBtn.setAttribute('aria-label', label);
            themeBtn.title = label;
        }
    }

    try {
        const saved = localStorage.getItem('theme');
        if (saved) root.dataset.theme = saved;
    } catch (e) {}
    paintTheme();

    if (themeBtn) {
        themeBtn.onclick = () => {
            const next = isDark() ? 'light' : 'dark';
            root.dataset.theme = next;
            try { localStorage.setItem('theme', next); } catch (e) {}
            paintTheme();
        };
    }

    // ------------------------------------------------------------------------
    // Authentification
    // ------------------------------------------------------------------------
    function showAuth(configured, clearInput = false) {
        state.configured = configured;
        $('auth-view').hidden = false;
        $('app-view').hidden = true;
        $('auth-error').textContent = '';
        if (clearInput || !configured) {
            $('auth-pwd').value = '';
        }
        $('auth-pwd-confirm').value = '';

        const rememberWrap = $('auth-remember-wrap');
        if (rememberWrap) rememberWrap.hidden = !configured;

        if (configured) {
            $('auth-title').innerHTML = 'Connexion <em>privée.</em>';
            $('auth-desc').textContent = 'Entrez votre mot de passe pour gérer vos projets et vos uploads.';
            $('auth-pwd-label').textContent = 'Mot de passe';
            $('auth-pwd').autocomplete = 'current-password';
            $('auth-confirm-wrap').hidden = true;
            $('auth-pwd-confirm').required = false;
            $('auth-submit').textContent = 'Se connecter';
        } else {
            $('auth-title').innerHTML = 'Configurer <em>votre accès.</em>';
            $('auth-desc').textContent = 'Première visite : choisissez le mot de passe qui protégera votre espace Admin.';
            $('auth-pwd-label').textContent = 'Créer un mot de passe (min. 4 caractères)';
            $('auth-pwd').autocomplete = 'new-password';
            $('auth-confirm-wrap').hidden = false;
            $('auth-pwd-confirm').required = true;
            $('auth-submit').textContent = 'Activer mon espace Admin';
        }
    }

    $('auth-form').onsubmit = async e => {
        e.preventDefault();
        const errEl = $('auth-error');
        errEl.textContent = '';

        const password = $('auth-pwd').value;
        const confirm = $('auth-pwd-confirm').value;

        if (password.length < 4) {
            errEl.textContent = 'Le mot de passe doit contenir au moins 4 caractères.';
            return;
        }
        if (!state.configured && password !== confirm) {
            errEl.textContent = 'Les deux mots de passe ne correspondent pas.';
            return;
        }

        const btn = $('auth-submit');
        btn.disabled = true;
        try {
            const endpoint = state.configured ? '/api/admin/auth/login' : '/api/admin/auth/setup';
            const remember = Boolean($('auth-remember')?.checked);
            await apiJson(endpoint, {
                method: 'POST',
                body: JSON.stringify({ password, remember })
            });
            await enterApp();
        } catch (err) {
            errEl.textContent = err.message;
        } finally {
            btn.disabled = false;
        }
    };

    $('btn-logout').onclick = async () => {
        await apiJson('/api/admin/auth/logout', { method: 'POST' });
        showAuth(true, true);
        toast('Déconnecté en toute sécurité.');
    };

    // ------------------------------------------------------------------------
    // Navigation par onglets
    // ------------------------------------------------------------------------
    document.querySelectorAll('.tab').forEach(tab => {
        tab.onclick = () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('on'));
            tab.classList.add('on');
            const target = tab.dataset.tab;
            $('tab-projects').hidden = target !== 'projects';
            $('tab-media').hidden = target !== 'media';
            $('tab-contacts').hidden = target !== 'contacts';
        };
    });

    // ------------------------------------------------------------------------
    // Éditeur de projet & Uploads
    // ------------------------------------------------------------------------
    function renderSwatches() {
        $('gradient-swatches').innerHTML = GRADIENTS.map(g => `
            <button
                type="button"
                class="swatch${state.gradient === g ? ' on' : ''}"
                style="background:${esc(g)}"
                data-g="${esc(g)}"
                aria-label="Choisir ce dégradé"
            ></button>
        `).join('');

        $('gradient-swatches').querySelectorAll('.swatch').forEach(btn => {
            btn.onclick = () => {
                state.gradient = btn.dataset.g;
                renderSwatches();
            };
        });
    }

    function getEffectiveCoverAspect() {
        if (state.coverAspect && state.coverAspect !== 'auto') return state.coverAspect;
        return $('p-wide').checked ? '21/9' : '4/3';
    }

    function applyCoverStyles() {
        const frame = $('cover-preview').querySelector('.cover-frame');
        const media = frame?.querySelector('img, video');
        if (frame) {
            frame.style.aspectRatio = getEffectiveCoverAspect();
        }
        if (media) {
            media.style.objectFit = state.coverFit;
            media.style.objectPosition = `${state.coverPosX}% ${state.coverPosY}%`;
            media.style.transformOrigin = `${state.coverPosX}% ${state.coverPosY}%`;
            media.style.transform = `scale(${state.coverZoom})`;
        }
        $('p-cover-aspect').value = state.coverAspect;
        $('p-cover-fit').value = state.coverFit;
        $('p-cover-zoom').value = String(state.coverZoom);
        $('p-cover-posx').value = String(state.coverPosX);
        $('p-cover-posy').value = String(state.coverPosY);
        $('lbl-zoom').textContent = `${Math.round(state.coverZoom * 100)}%`;
        $('lbl-posx').textContent = `${Math.round(state.coverPosX)}%`;
        $('lbl-posy').textContent = `${Math.round(state.coverPosY)}%`;
    }

    function wireCoverDrag(frame) {
        let dragging = false;
        let startX = 0;
        let startY = 0;
        let originX = 50;
        let originY = 50;

        frame.onpointerdown = e => {
            dragging = true;
            startX = e.clientX;
            startY = e.clientY;
            originX = state.coverPosX;
            originY = state.coverPosY;
            frame.setPointerCapture(e.pointerId);
        };
        frame.onpointermove = e => {
            if (!dragging) return;
            const rect = frame.getBoundingClientRect();
            const dx = ((e.clientX - startX) / Math.max(rect.width, 1)) * 100;
            const dy = ((e.clientY - startY) / Math.max(rect.height, 1)) * 100;
            state.coverPosX = Math.round(Math.min(100, Math.max(0, originX - dx)));
            state.coverPosY = Math.round(Math.min(100, Math.max(0, originY - dy)));
            applyCoverStyles();
        };
        const stop = () => { dragging = false; };
        frame.onpointerup = stop;
        frame.onpointercancel = stop;
        frame.onclick = e => e.stopPropagation();
    }

    function renderCoverPreview() {
        const emptyEl = $('cover-empty');
        const prevEl = $('cover-preview');
        const clearBtn = $('btn-clear-cover');
        const changeBtn = $('btn-change-cover');
        const controlsEl = $('cover-controls');

        if (!state.cover) {
            emptyEl.hidden = false;
            prevEl.hidden = true;
            prevEl.innerHTML = '';
            clearBtn.hidden = true;
            changeBtn.hidden = true;
            controlsEl.hidden = true;
            return;
        }

        emptyEl.hidden = true;
        prevEl.hidden = false;
        clearBtn.hidden = false;
        changeBtn.hidden = false;
        controlsEl.hidden = false;

        const isVideo = state.coverType === 'video' || /\.(mp4|webm)$/i.test(state.cover);
        const mediaTag = isVideo
            ? `<video src="${esc(state.cover)}" muted loop autoplay playsinline></video>`
            : `<img src="${esc(state.cover)}" alt="Aperçu couverture">`;

        prevEl.innerHTML = `<div class="cover-frame">${mediaTag}</div>`;
        wireCoverDrag(prevEl.querySelector('.cover-frame'));
        applyCoverStyles();
    }

    function moveGalleryItem(fromIdx, toIdx) {
        if (toIdx < 0 || toIdx >= state.gallery.length || fromIdx === toIdx) return;
        const [moved] = state.gallery.splice(fromIdx, 1);
        state.gallery.splice(toIdx, 0, moved);
        renderGallery();
    }

    function renderGallery() {
        const listEl = $('gallery-list');
        let dragSrcIdx = -1;

        listEl.innerHTML = state.gallery.map((item, idx) => {
            const isVideo = item.type === 'video' || /\.(mp4|webm)$/i.test(item.url);
            const layout = item.layout || 'auto';
            return `
                <div class="g-item" draggable="true" data-g-idx="${idx}">
                    <div class="g-media">
                        ${isVideo
                            ? `<video src="${esc(item.url)}" muted playsinline></video>`
                            : `<img src="${esc(item.url)}" alt="${esc(item.name || 'Média')}">`}
                        <span class="g-order">#${idx + 1}</span>
                        <button type="button" class="g-del" data-remove-g="${idx}" aria-label="Retirer ce média">✕</button>
                    </div>
                    <div class="g-meta">
                        <input
                            type="text"
                            class="g-caption"
                            data-caption-g="${idx}"
                            value="${esc(item.caption || '')}"
                            placeholder="Légende (facultatif)…"
                        >
                        <div class="g-bar">
                            <button type="button" data-left-g="${idx}" ${idx === 0 ? 'disabled' : ''} title="Déplacer avant">←</button>
                            <button type="button" data-right-g="${idx}" ${idx === state.gallery.length - 1 ? 'disabled' : ''} title="Déplacer après">→</button>
                            <button type="button" data-cover-g="${idx}" title="Définir comme couverture">★</button>
                            <select class="g-layout" data-layout-g="${idx}" aria-label="Taille dans la page projet">
                                <option value="auto" ${layout === 'auto' ? 'selected' : ''}>Auto</option>
                                <option value="full" ${layout === 'full' ? 'selected' : ''}>Large</option>
                                <option value="half" ${layout === 'half' ? 'selected' : ''}>Standard</option>
                            </select>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        listEl.querySelectorAll('.g-item').forEach(card => {
            const idx = Number(card.dataset.gIdx);
            card.ondragstart = e => {
                if (e.target.closest('input, select, button')) {
                    e.preventDefault();
                    return;
                }
                dragSrcIdx = idx;
                card.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            };
            card.ondragover = e => {
                e.preventDefault();
                if (dragSrcIdx !== -1 && dragSrcIdx !== idx) {
                    card.classList.add('drag-over');
                }
            };
            card.ondragleave = () => card.classList.remove('drag-over');
            card.ondrop = e => {
                e.preventDefault();
                card.classList.remove('drag-over');
                if (dragSrcIdx !== -1 && dragSrcIdx !== idx) {
                    moveGalleryItem(dragSrcIdx, idx);
                }
                dragSrcIdx = -1;
            };
            card.ondragend = () => {
                dragSrcIdx = -1;
                listEl.querySelectorAll('.g-item').forEach(el => {
                    el.classList.remove('dragging', 'drag-over');
                });
            };
        });

        listEl.querySelectorAll('[data-left-g]').forEach(btn => {
            btn.onclick = () => moveGalleryItem(Number(btn.dataset.leftG), Number(btn.dataset.leftG) - 1);
        });
        listEl.querySelectorAll('[data-right-g]').forEach(btn => {
            btn.onclick = () => moveGalleryItem(Number(btn.dataset.rightG), Number(btn.dataset.rightG) + 1);
        });
        listEl.querySelectorAll('[data-cover-g]').forEach(btn => {
            btn.onclick = () => {
                const item = state.gallery[Number(btn.dataset.coverG)];
                if (!item) return;
                state.cover = item.url;
                state.coverType = item.type;
                renderCoverPreview();
                toast('Média appliqué en couverture.');
            };
        });
        listEl.querySelectorAll('[data-remove-g]').forEach(btn => {
            btn.onclick = () => {
                state.gallery.splice(Number(btn.dataset.removeG), 1);
                renderGallery();
            };
        });
        listEl.querySelectorAll('[data-caption-g]').forEach(input => {
            input.oninput = () => {
                const item = state.gallery[Number(input.dataset.captionG)];
                if (item) item.caption = input.value;
            };
        });
        listEl.querySelectorAll('[data-layout-g]').forEach(sel => {
            sel.onchange = () => {
                const item = state.gallery[Number(sel.dataset.layoutG)];
                if (item) item.layout = sel.value;
            };
        });
    }

    function resetEditor() {
        $('p-id').value = '';
        $('p-title').value = '';
        $('p-category').value = 'Branding';
        $('p-subtitle').value = '';
        $('p-year').value = String(new Date().getFullYear());
        $('p-tags').value = '';
        $('p-badge').value = '';
        $('p-href').value = '';
        $('p-desc').value = '';
        $('p-home').checked = false;
        $('p-wide').checked = false;
        $('p-hidden').checked = false;
        $('project-error').textContent = '';

        state.cover = '';
        state.coverType = '';
        state.coverAspect = 'auto';
        state.coverFit = 'cover';
        state.coverZoom = 1;
        state.coverPosX = 50;
        state.coverPosY = 50;
        state.gallery = [];
        state.gradient = GRADIENTS[0];

        $('editor-kicker').textContent = 'NOUVEAU PROJET';
        $('editor-heading').innerHTML = 'Ajouter un <em>projet.</em>';
        $('btn-save-project').textContent = 'Enregistrer dans le portfolio';
        $('btn-cancel-edit').hidden = true;

        renderCoverPreview();
        renderGallery();
        renderSwatches();
    }

    function loadIntoEditor(project) {
        $('p-id').value = project.id || '';
        $('p-title').value = project.title || '';
        $('p-category').value = project.category || 'Branding';
        $('p-subtitle').value = project.subtitle || '';
        $('p-year').value = project.year || String(new Date().getFullYear());
        $('p-tags').value = project.tagsLabel || '';
        $('p-badge').value = project.badge || '';
        $('p-href').value = project.href && project.href !== '#contact' ? project.href : '';
        $('p-desc').value = project.description || '';
        $('p-home').checked = project.showOnHome !== false;
        $('p-wide').checked = Boolean(project.wide);
        $('p-hidden').checked = Boolean(project.hidden);
        $('project-error').textContent = '';

        state.cover = project.cover || '';
        state.coverType = project.coverType || '';
        state.coverAspect = project.coverAspect || 'auto';
        state.coverFit = project.coverFit || 'cover';
        state.coverZoom = Number(project.coverZoom) || 1;
        state.coverPosX = project.coverPosX ?? 50;
        state.coverPosY = project.coverPosY ?? 50;
        state.gallery = Array.isArray(project.gallery) ? project.gallery.map(item => ({ ...item })) : [];
        state.gradient = project.gradient || GRADIENTS[0];

        $('editor-kicker').textContent = 'MODIFICATION';
        $('editor-heading').innerHTML = `Modifier <em>${esc(project.title)}</em>`;
        $('btn-save-project').textContent = 'Mettre à jour le projet';
        $('btn-cancel-edit').hidden = false;

        renderCoverPreview();
        renderGallery();
        renderSwatches();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async function handleCoverUpload(file) {
        if (!file) return;
        try {
            toast('Upload de la couverture en cours…');
            const uploaded = await uploadFile(file);
            state.cover = uploaded.url;
            state.coverType = uploaded.type;
            renderCoverPreview();
            await refreshUploads();
            toast('Couverture uploadée sur votre ordinateur !');
        } catch (err) {
            toast(err.message, 'err');
        }
    }

    async function handleGalleryUploads(fileList) {
        const files = [...(fileList || [])];
        if (!files.length) return;
        try {
            toast(`Upload de ${files.length} fichier(s)…`);
            for (const file of files) {
                const uploaded = await uploadFile(file);
                state.gallery.push({
                    url: uploaded.url,
                    type: uploaded.type,
                    name: file.name,
                    caption: '',
                    layout: 'auto'
                });
            }
            renderGallery();
            await refreshUploads();
            toast('Fichiers ajoutés à la galerie !');
        } catch (err) {
            toast(err.message, 'err');
        }
    }

    function wireDropzone(dropEl, inputEl, onFiles) {
        dropEl.onclick = e => {
            if (e.target.closest('video')) return;
            inputEl.click();
        };
        dropEl.onkeydown = e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputEl.click();
            }
        };
        inputEl.onchange = () => {
            if (inputEl.files?.length) onFiles(inputEl.files);
            inputEl.value = '';
        };
        dropEl.ondragover = e => {
            e.preventDefault();
            dropEl.classList.add('drag');
        };
        dropEl.ondragleave = () => dropEl.classList.remove('drag');
        dropEl.ondrop = e => {
            e.preventDefault();
            dropEl.classList.remove('drag');
            if (e.dataTransfer?.files?.length) onFiles(e.dataTransfer.files);
        };
    }

    wireDropzone($('cover-drop'), $('cover-file'), files => handleCoverUpload(files[0]));
    wireDropzone($('gallery-drop'), $('gallery-files'), files => handleGalleryUploads(files));
    $('btn-add-gallery').onclick = () => $('gallery-files').click();
    $('btn-change-cover').onclick = () => $('cover-file').click();
    $('btn-clear-cover').onclick = () => {
        state.cover = '';
        state.coverType = '';
        renderCoverPreview();
    };

    $('p-cover-aspect').onchange = () => { state.coverAspect = $('p-cover-aspect').value; applyCoverStyles(); };
    $('p-cover-fit').onchange = () => { state.coverFit = $('p-cover-fit').value; applyCoverStyles(); };
    $('p-cover-zoom').oninput = () => { state.coverZoom = Number($('p-cover-zoom').value); applyCoverStyles(); };
    $('p-cover-posx').oninput = () => { state.coverPosX = Number($('p-cover-posx').value); applyCoverStyles(); };
    $('p-cover-posy').oninput = () => { state.coverPosY = Number($('p-cover-posy').value); applyCoverStyles(); };
    $('p-wide').onchange = () => applyCoverStyles();
    $('btn-reset-crop').onclick = () => {
        state.coverAspect = 'auto';
        state.coverFit = 'cover';
        state.coverZoom = 1;
        state.coverPosX = 50;
        state.coverPosY = 50;
        applyCoverStyles();
    };

    $('btn-new-project').onclick = resetEditor;
    $('btn-cancel-edit').onclick = resetEditor;

    let deployPollTimer = null;
    let lastNotifiedDeployStatus = '';

    function renderDeployStatus() {
        const pill = $('deploy-pill');
        const toggle = $('toggle-auto-publish');
        const btn = $('btn-publish-vercel');
        if (!pill || !toggle || !btn) return;

        const d = state.deploy || {};
        const status = d.status || 'idle';
        const autoOn = d.autoPublish !== false;
        toggle.checked = autoOn;

        pill.className = `deploy-pill ${status}`;
        if (status === 'pending') {
            pill.textContent = 'Envoi Vercel planifié…';
        } else if (status === 'running') {
            pill.textContent = 'Publication Vercel…';
        } else if (status === 'success') {
            pill.textContent = d.lastCommit ? `En ligne (${d.lastCommit})` : 'En ligne sur Vercel';
        } else if (status === 'error') {
            pill.textContent = 'Erreur synchro Vercel';
        } else {
            pill.textContent = autoOn ? 'Auto-Vercel actif' : 'Auto-Vercel en pause';
        }
        pill.title = d.lastError ? `${d.message}\n${d.lastError}` : (d.message || '');
        btn.disabled = status === 'running';
        btn.textContent = status === 'running' ? 'Publication…' : 'Publier sur Vercel';
    }

    function applyDeploySnapshot(deploy, notifyOnFinish = true) {
        if (!deploy) return;
        const prevStatus = state.deploy?.status;
        state.deploy = deploy;
        renderDeployStatus();

        if (deploy.status === 'pending' || deploy.status === 'running') {
            lastNotifiedDeployStatus = deploy.status;
            clearTimeout(deployPollTimer);
            deployPollTimer = setTimeout(async () => {
                try {
                    const fresh = await apiJson('/api/admin/deploy-status');
                    applyDeploySnapshot(fresh, true);
                } catch {
                    // Ignore transient poll error
                }
            }, 1500);
        } else {
            clearTimeout(deployPollTimer);
            deployPollTimer = null;
            if (notifyOnFinish && (prevStatus === 'pending' || prevStatus === 'running' || lastNotifiedDeployStatus === 'pending' || lastNotifiedDeployStatus === 'running')) {
                lastNotifiedDeployStatus = deploy.status;
                if (deploy.status === 'success') {
                    toast(deploy.message || 'Mis en ligne sur GitHub & Vercel !');
                } else if (deploy.status === 'error') {
                    toast(deploy.lastError || deploy.message || 'Erreur de publication Vercel.', 'err');
                }
            }
        }
    }

    if ($('toggle-auto-publish')) {
        $('toggle-auto-publish').onchange = async () => {
            const nextVal = $('toggle-auto-publish').checked;
            try {
                const data = await apiJson('/api/admin/deploy-settings', {
                    method: 'POST',
                    body: JSON.stringify({ autoPublish: nextVal })
                });
                applyDeploySnapshot(data.deploy, false);
                toast(nextVal ? 'Publication automatique Vercel activée.' : 'Publication automatique mise en pause.');
            } catch (err) {
                $('toggle-auto-publish').checked = !nextVal;
                toast(err.message, 'err');
            }
        };
    }

    if ($('btn-publish-vercel')) {
        $('btn-publish-vercel').onclick = async () => {
            state.deploy = { ...state.deploy, status: 'running', message: 'Publication vers Vercel en cours…' };
            renderDeployStatus();
            try {
                const data = await apiJson('/api/admin/publish', {
                    method: 'POST',
                    body: JSON.stringify({ reason: 'Publication manuelle depuis le dashboard' })
                });
                applyDeploySnapshot(data.deploy, false);
                toast(data.deploy?.message || 'Mis en ligne sur Vercel !');
            } catch (err) {
                const fresh = await apiJson('/api/admin/deploy-status').catch(() => null);
                if (fresh) applyDeploySnapshot(fresh, false);
                toast(err.message, 'err');
            }
        };
    }

    async function persistProjects(nextProjects, successMsg) {
        const data = await apiJson('/api/admin/projects', {
            method: 'PUT',
            body: JSON.stringify({ projects: nextProjects })
        });
        state.projects = data.projects;
        renderProjectsList();
        renderStats();
        if (data.deploy) applyDeploySnapshot(data.deploy);
        if (successMsg) toast(successMsg);
    }

    $('project-form').onsubmit = async e => {
        e.preventDefault();
        const errEl = $('project-error');
        errEl.textContent = '';

        const title = $('p-title').value.trim();
        if (!title) {
            errEl.textContent = 'Veuillez indiquer le titre du projet.';
            $('p-title').focus();
            return;
        }

        const existingId = $('p-id').value.trim();
        const projectObj = {
            id: existingId || `proj-${Date.now().toString(36)}`,
            title,
            category: $('p-category').value,
            subtitle: $('p-subtitle').value.trim(),
            year: $('p-year').value.trim() || String(new Date().getFullYear()),
            tagsLabel: $('p-tags').value.trim(),
            badge: $('p-badge').value.trim(),
            href: $('p-href').value.trim() || '#contact',
            description: $('p-desc').value.trim(),
            cover: state.cover,
            coverType: state.coverType,
            coverAspect: state.coverAspect,
            coverFit: state.coverFit,
            coverZoom: state.coverZoom,
            coverPosX: state.coverPosX,
            coverPosY: state.coverPosY,
            gallery: state.gallery,
            gradient: state.gradient,
            showOnHome: $('p-home').checked,
            wide: $('p-wide').checked,
            hidden: $('p-hidden').checked
        };

        const btn = $('btn-save-project');
        btn.disabled = true;
        try {
            let next;
            if (existingId) {
                next = state.projects.map(p => (p.id === existingId ? projectObj : p));
            } else {
                next = [projectObj, ...state.projects];
            }
            await persistProjects(next, existingId ? 'Projet mis à jour !' : 'Projet ajouté au portfolio !');
            resetEditor();
        } catch (err) {
            errEl.textContent = err.message;
        } finally {
            btn.disabled = false;
        }
    };

    // ------------------------------------------------------------------------
    // Liste des projets & Actions
    // ------------------------------------------------------------------------
    function renderStats() {
        const published = state.projects.filter(p => !p.hidden).length;
        const hidden = state.projects.filter(p => p.hidden).length;
        $('stat-published').textContent = String(published);
        $('stat-hidden').textContent = String(hidden);
        $('stat-files').textContent = String(state.files.length);
        $('stat-contacts').textContent = String(state.contacts.length);
        const unread = state.contacts.filter(c => c.status === 'Nouveau').length;
        const badge = $('tab-contacts-badge');
        if (badge) {
            badge.hidden = unread === 0;
            badge.textContent = String(unread);
        }
    }

    function renderProjectsList() {
        const filter = $('filter-cat').value;
        const listEl = $('projects-list');
        const filtered = state.projects
            .map((p, index) => ({ p, index }))
            .filter(({ p }) => filter === 'all' || p.category === filter);

        if (!filtered.length) {
            listEl.innerHTML = '<p class="muted">Aucun projet dans cette catégorie.</p>';
            return;
        }

        listEl.innerHTML = filtered.map(({ p, index }) => {
            const mediaStyle = [
                `object-fit:${p.coverFit === 'contain' ? 'contain' : 'cover'}`,
                `object-position:${p.coverPosX ?? 50}% ${p.coverPosY ?? 50}%`,
                `transform-origin:${p.coverPosX ?? 50}% ${p.coverPosY ?? 50}%`,
                `transform:scale(${Number(p.coverZoom) || 1})`
            ].join(';');

            const thumb = p.cover
                ? ((p.coverType === 'video' || /\.(mp4|webm)$/i.test(p.cover))
                    ? `<video src="${esc(p.cover)}" muted playsinline style="${mediaStyle}"></video>`
                    : `<img src="${esc(p.cover)}" alt="${esc(p.title)}" style="${mediaStyle}">`)
                : `<div style="background:${esc(p.gradient)}"></div>`;

            const sub = [p.subtitle, p.year, p.tagsLabel].filter(Boolean).join(' · ') || 'Aucune description courte';
            const galleryCount = Array.isArray(p.gallery) ? p.gallery.length : 0;
            const onHome = p.showOnHome !== false;

            return `
                <article class="p-card${p.hidden ? ' is-hidden' : ''}" data-idx="${index}">
                    <span class="p-grip" title="Maintenir et glisser pour réorganiser" aria-hidden="true">⋮⋮</span>
                    <div class="p-thumb">${thumb}</div>
                    <div class="p-body">
                        <div class="p-top">
                            <h3>${esc(p.title)}</h3>
                            <span class="pill ac">${esc(p.category)}</span>
                            <span class="pill">${onHome ? 'Accueil' : 'Page Projets'}</span>
                            ${p.wide ? '<span class="pill">Large</span>' : ''}
                            ${galleryCount ? `<span class="pill">${galleryCount} photo${galleryCount > 1 ? 's' : ''}</span>` : ''}
                            ${p.hidden ? '<span class="pill">Masqué</span>' : ''}
                        </div>
                        <div class="p-sub">${esc(sub)}</div>
                        <div class="p-actions">
                            <button type="button" data-edit="${index}">Modifier</button>
                            <button type="button" data-home="${index}">${onHome ? 'Retirer accueil' : 'Mettre accueil'}</button>
                            <button type="button" data-up="${index}" ${index === 0 ? 'disabled' : ''}>↑</button>
                            <button type="button" data-down="${index}" ${index === state.projects.length - 1 ? 'disabled' : ''}>↓</button>
                            <button type="button" data-toggle="${index}">${p.hidden ? 'Publier' : 'Masquer'}</button>
                            <button type="button" class="del" data-del="${index}">Supprimer</button>
                        </div>
                    </div>
                </article>
            `;
        }).join('');

        listEl.querySelectorAll('[data-edit]').forEach(btn => {
            btn.onclick = () => loadIntoEditor(state.projects[Number(btn.dataset.edit)]);
        });

        listEl.querySelectorAll('[data-home]').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.home);
                const copy = state.projects.map((p, i) => (
                    i === idx ? { ...p, showOnHome: p.showOnHome === false } : p
                ));
                await persistProjects(
                    copy,
                    copy[idx].showOnHome ? 'Projet épinglé sur l\'accueil.' : 'Projet déplacé sur la page Projets uniquement.'
                );
            };
        });

        listEl.querySelectorAll('[data-up]').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.up);
                if (idx <= 0) return;
                const copy = [...state.projects];
                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                await persistProjects(copy, 'Ordre mis à jour.');
            };
        });

        listEl.querySelectorAll('[data-down]').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.down);
                if (idx >= state.projects.length - 1) return;
                const copy = [...state.projects];
                [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                await persistProjects(copy, 'Ordre mis à jour.');
            };
        });

        listEl.querySelectorAll('[data-toggle]').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.toggle);
                const copy = state.projects.map((p, i) => (i === idx ? { ...p, hidden: !p.hidden } : p));
                await persistProjects(copy, copy[idx].hidden ? 'Projet masqué.' : 'Projet publié !');
            };
        });

        listEl.querySelectorAll('[data-del]').forEach(btn => {
            btn.onclick = async () => {
                const idx = Number(btn.dataset.del);
                const target = state.projects[idx];
                if (!window.confirm(`Supprimer le projet "${target.title}" ?`)) return;
                const copy = state.projects.filter((_, i) => i !== idx);
                if ($('p-id').value === target.id) resetEditor();
                await persistProjects(copy, 'Projet supprimé.');
            };
        });

        bindProjectDragReorder(listEl, filtered.map(f => f.index));
    }

    let dragReorderCleanup = null;

    function bindProjectDragReorder(listEl, originalIndices) {
        if (dragReorderCleanup) {
            dragReorderCleanup();
            dragReorderCleanup = null;
        }
        const cards = [...listEl.querySelectorAll('.p-card')];
        if (cards.length < 2) return;

        let holdTimer = null;
        let activeCard = null;
        let placeholder = null;
        let startX = 0;
        let startY = 0;
        let cardOffsetY = 0;
        let cardLeft = 0;
        let cardWidth = 0;
        let currentClientY = 0;
        let isDragging = false;
        let autoScrollRaf = 0;
        let activePointerId = null;

        const clearHold = () => {
            if (holdTimer) {
                clearTimeout(holdTimer);
                holdTimer = null;
            }
        };

        const stepAutoScroll = () => {
            if (!isDragging) return;
            const margin = 96;
            let dy = 0;
            if (currentClientY < margin) {
                dy = -Math.ceil(((margin - currentClientY) / margin) * 14);
            } else if (currentClientY > window.innerHeight - margin) {
                dy = Math.ceil(((currentClientY - (window.innerHeight - margin)) / margin) * 14);
            }
            if (dy !== 0) {
                window.scrollBy(0, dy);
                updateDropSlot(currentClientY);
            }
            autoScrollRaf = requestAnimationFrame(stepAutoScroll);
        };

        const updateDropSlot = clientY => {
            if (!placeholder || !activeCard) return;
            const siblings = [...listEl.querySelectorAll('.p-card')].filter(c => c !== activeCard);
            let inserted = false;
            for (const sib of siblings) {
                const rect = sib.getBoundingClientRect();
                const mid = rect.top + rect.height / 2;
                if (clientY < mid) {
                    if (placeholder.nextElementSibling !== sib) {
                        listEl.insertBefore(placeholder, sib);
                    }
                    inserted = true;
                    break;
                }
            }
            if (!inserted) {
                listEl.appendChild(placeholder);
            }
        };

        const startDrag = () => {
            if (!activeCard || isDragging) return;
            isDragging = true;
            const rect = activeCard.getBoundingClientRect();
            cardLeft = rect.left;
            cardWidth = rect.width;
            cardOffsetY = currentClientY - rect.top;

            placeholder = document.createElement('div');
            placeholder.className = 'p-drop-slot';
            placeholder.style.height = `${rect.height}px`;
            listEl.insertBefore(placeholder, activeCard);

            document.body.classList.add('is-reordering');
            activeCard.classList.add('is-dragging');
            activeCard.style.position = 'fixed';
            activeCard.style.left = `${cardLeft}px`;
            activeCard.style.top = `${rect.top}px`;
            activeCard.style.width = `${cardWidth}px`;
            activeCard.style.height = `${rect.height}px`;
            activeCard.style.zIndex = '45';
            activeCard.style.margin = '0';

            autoScrollRaf = requestAnimationFrame(stepAutoScroll);
        };

        const finishDrag = async commit => {
            clearHold();
            cancelAnimationFrame(autoScrollRaf);
            document.body.classList.remove('is-reordering');

            if (!activeCard) return;
            const card = activeCard;
            activeCard = null;

            if (!isDragging) {
                isDragging = false;
                return;
            }
            isDragging = false;

            card.classList.remove('is-dragging');
            card.style.position = '';
            card.style.left = '';
            card.style.top = '';
            card.style.width = '';
            card.style.height = '';
            card.style.zIndex = '';
            card.style.margin = '';

            if (placeholder && placeholder.parentNode === listEl) {
                listEl.insertBefore(card, placeholder);
                placeholder.remove();
            }
            placeholder = null;

            if (!commit) return;

            const newFilteredIndices = [...listEl.querySelectorAll('.p-card')].map(c => Number(c.dataset.idx));
            const changed = newFilteredIndices.some((idx, pos) => idx !== originalIndices[pos]);
            if (!changed) return;

            const nextProjects = [...state.projects];
            const reorderedItems = newFilteredIndices.map(idx => state.projects[idx]);
            originalIndices.forEach((slotIdx, pos) => {
                nextProjects[slotIdx] = reorderedItems[pos];
            });
            await persistProjects(nextProjects, 'Ordre mis à jour.');
        };

        const onPointerDown = e => {
            if (e.button !== 0) return;
            if (e.target.closest('button, a, input, select, textarea, label')) return;
            const card = e.target.closest('.p-card');
            if (!card || !listEl.contains(card)) return;

            activeCard = card;
            activePointerId = e.pointerId;
            startX = e.clientX;
            startY = e.clientY;
            currentClientY = e.clientY;

            const delay = e.target.closest('.p-grip') ? 100 : 210;
            clearHold();
            holdTimer = setTimeout(() => {
                holdTimer = null;
                startDrag();
            }, delay);
        };

        const onPointerMove = e => {
            if (!activeCard || e.pointerId !== activePointerId) return;
            currentClientY = e.clientY;
            if (!isDragging) {
                if (Math.hypot(e.clientX - startX, e.clientY - startY) > 8) {
                    clearHold();
                    activeCard = null;
                }
                return;
            }
            e.preventDefault();
            activeCard.style.top = `${e.clientY - cardOffsetY}px`;
            updateDropSlot(e.clientY);
        };

        const onPointerUp = e => {
            if (!activeCard || e.pointerId !== activePointerId) return;
            finishDrag(true);
        };

        const onPointerCancel = e => {
            if (!activeCard || e.pointerId !== activePointerId) return;
            finishDrag(false);
        };

        listEl.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove, { passive: false });
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);

        dragReorderCleanup = () => {
            clearHold();
            cancelAnimationFrame(autoScrollRaf);
            document.body.classList.remove('is-reordering');
            listEl.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerCancel);
        };
    }

    $('filter-cat').onchange = renderProjectsList;

    // ------------------------------------------------------------------------
    // Portrait & Médiathèque
    // ------------------------------------------------------------------------
    $('btn-upload-portrait').onclick = () => $('portrait-file').click();
    $('portrait-file').onchange = async () => {
        const file = $('portrait-file').files?.[0];
        $('portrait-file').value = '';
        if (!file) return;
        try {
            toast('Upload du portrait…');
            const data = await uploadFile(file, '/api/admin/portrait');
            state.config = data.config;
            $('current-portrait').src = state.config.portrait;
            await refreshUploads();
            if (data.deploy) applyDeploySnapshot(data.deploy);
            toast('Photo de portrait mise à jour !');
        } catch (err) {
            toast(err.message, 'err');
        }
    };

    async function refreshUploads() {
        const data = await apiJson('/api/admin/uploads');
        state.files = data.files || [];
        renderMediaList();
        renderStats();
    }

    function renderMediaList() {
        const listEl = $('media-list');
        if (!state.files.length) {
            listEl.innerHTML = '<p class="muted">Aucun fichier uploadé pour le moment.</p>';
            return;
        }
        listEl.innerHTML = state.files.map(f => `
            <div class="m-card">
                <div class="m-prev">
                    ${f.type === 'video'
                        ? `<video src="${esc(f.url)}" muted playsinline></video>`
                        : `<img src="${esc(f.url)}" alt="${esc(f.filename)}" loading="lazy">`}
                </div>
                <div class="m-info">
                    <div class="m-name" title="${esc(f.filename)}">${esc(f.filename)}</div>
                    <div class="m-size">${formatBytes(f.size)}</div>
                    <div class="m-btns">
                        <button type="button" data-use-cover="${esc(f.url)}" data-use-type="${esc(f.type)}">Couverture</button>
                        <button type="button" data-add-gal="${esc(f.url)}" data-add-type="${esc(f.type)}" data-add-name="${esc(f.filename)}">+ Galerie</button>
                        <button type="button" class="del" data-del-file="${esc(f.filename)}">Supprimer</button>
                    </div>
                </div>
            </div>
        `).join('');

        listEl.querySelectorAll('[data-use-cover]').forEach(btn => {
            btn.onclick = () => {
                state.cover = btn.dataset.useCover;
                state.coverType = btn.dataset.useType;
                renderCoverPreview();
                document.querySelector('.tab[data-tab="projects"]').click();
                toast('Média appliqué en couverture du projet en cours.');
            };
        });

        listEl.querySelectorAll('[data-add-gal]').forEach(btn => {
            btn.onclick = () => {
                state.gallery.push({
                    url: btn.dataset.addGal,
                    type: btn.dataset.addType,
                    name: btn.dataset.addName,
                    caption: '',
                    layout: 'auto'
                });
                renderGallery();
                document.querySelector('.tab[data-tab="projects"]').click();
                toast('Média ajouté à la galerie du projet en cours.');
            };
        });

        listEl.querySelectorAll('[data-del-file]').forEach(btn => {
            btn.onclick = async () => {
                const filename = btn.dataset.delFile;
                if (!window.confirm(`Supprimer le fichier "${filename}" de votre ordinateur ?`)) return;
                try {
                    const data = await apiJson('/api/admin/uploads', {
                        method: 'DELETE',
                        body: JSON.stringify({ filename })
                    });
                    await refreshUploads();
                    if (data.deploy) applyDeploySnapshot(data.deploy);
                    toast('Fichier supprimé.');
                } catch (err) {
                    toast(err.message, 'err');
                }
            };
        });
    }

    $('btn-refresh-media').onclick = refreshUploads;

    // ------------------------------------------------------------------------
    // Demandes clients, PDF & Gmail SMTP
    // ------------------------------------------------------------------------
    function renderSmtpStatus() {
        const statusEl = $('smtp-status');
        const clearBtn = $('btn-clear-smtp');
        $('smtp-email').value = state.smtp.email || 'fodemamasadadabo@gmail.com';
        if (state.smtp.configured) {
            statusEl.className = 'smtp-status ok';
            statusEl.textContent = `Envoi automatique activé vers ${state.smtp.email} (PDF en pièce jointe).`;
            clearBtn.hidden = false;
        } else {
            statusEl.className = 'smtp-status';
            statusEl.textContent = 'Envoi automatique non activé : les demandes sont enregistrées localement avec leur PDF ci-contre.';
            clearBtn.hidden = true;
        }
    }

    function renderContactsList() {
        const listEl = $('contacts-list');
        if (!state.contacts.length) {
            listEl.innerHTML = '<p class="muted">Aucune demande client reçue pour le moment.</p>';
            return;
        }

        listEl.innerHTML = state.contacts.map(c => {
            const dateStr = (() => {
                try {
                    return new Date(c.createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
                } catch {
                    return c.createdAt || '';
                }
            })();

            const replySubject = encodeURIComponent(`Re: ${c.projectType} — Portfolio Fodé Dabo`);
            return `
                <article class="c-card">
                    <div class="c-head">
                        <div>
                            <h3>${esc(c.name)}</h3>
                            <span class="muted" style="font-size:12px">${esc(c.id)} · ${esc(dateStr)}</span>
                        </div>
                        <div class="c-meta">
                            <span class="pill ac">${esc(c.projectType)}</span>
                            <span class="pill">${esc(c.status || 'Nouveau')}</span>
                            <span class="pill">${c.emailSent ? 'Gmail envoyé ✓' : 'PDF local'}</span>
                        </div>
                    </div>
                    <div class="c-fields">
                        <div class="c-field"><span>Email</span>${esc(c.email)}</div>
                        <div class="c-field"><span>Entreprise</span>${esc(c.organization || '—')}</div>
                        <div class="c-field"><span>Téléphone</span>${esc(c.phone || '—')}</div>
                        <div class="c-field"><span>Budget · Délai</span>${esc([c.budget || '—', c.timeline || '—'].join(' · '))}</div>
                    </div>
                    <p class="c-msg">${esc(c.message)}</p>
                    <div class="c-actions">
                        <a class="primary" href="/api/admin/contacts/pdf?id=${encodeURIComponent(c.id)}" target="_blank" rel="noopener">Ouvrir / Télécharger PDF ↗</a>
                        <a href="mailto:${esc(c.email)}?subject=${replySubject}">Répondre par email</a>
                        ${c.status !== 'Lu' ? `<button type="button" data-c-status="Lu" data-c-id="${esc(c.id)}">Marquer lu</button>` : ''}
                        ${c.status !== 'Archivé' ? `<button type="button" data-c-status="Archivé" data-c-id="${esc(c.id)}">Archiver</button>` : ''}
                        <button type="button" class="del" data-c-del="${esc(c.id)}">Supprimer</button>
                    </div>
                </article>
            `;
        }).join('');

        listEl.querySelectorAll('[data-c-status]').forEach(btn => {
            btn.onclick = async () => {
                try {
                    const data = await apiJson('/api/admin/contacts', {
                        method: 'PATCH',
                        body: JSON.stringify({ id: btn.dataset.cId, status: btn.dataset.cStatus })
                    });
                    state.contacts = data.contacts || [];
                    renderContactsList();
                    renderStats();
                } catch (err) {
                    toast(err.message, 'err');
                }
            };
        });

        listEl.querySelectorAll('[data-c-del]').forEach(btn => {
            btn.onclick = async () => {
                if (!window.confirm('Supprimer cette demande et son PDF ?')) return;
                try {
                    const data = await apiJson('/api/admin/contacts', {
                        method: 'DELETE',
                        body: JSON.stringify({ id: btn.dataset.cDel })
                    });
                    state.contacts = data.contacts || [];
                    renderContactsList();
                    renderStats();
                    toast('Demande supprimée.');
                } catch (err) {
                    toast(err.message, 'err');
                }
            };
        });
    }

    async function refreshContacts() {
        const data = await apiJson('/api/admin/contacts');
        state.contacts = data.contacts || [];
        state.smtp = data.smtp || state.smtp;
        renderSmtpStatus();
        renderContactsList();
        renderStats();
    }

    $('btn-refresh-contacts').onclick = refreshContacts;

    $('smtp-form').onsubmit = async e => {
        e.preventDefault();
        try {
            const data = await apiJson('/api/admin/smtp', {
                method: 'POST',
                body: JSON.stringify({
                    email: $('smtp-email').value.trim(),
                    appPassword: $('smtp-pass').value.trim()
                })
            });
            state.smtp = data.smtp;
            $('smtp-pass').value = '';
            renderSmtpStatus();
            toast('Envoi Gmail activé !');
        } catch (err) {
            toast(err.message, 'err');
        }
    };

    $('btn-test-smtp').onclick = async () => {
        try {
            toast('Envoi d\'un email test avec PDF…');
            await apiJson('/api/admin/smtp/test', { method: 'POST', body: '{}' });
            toast('Email test + PDF envoyé à ' + (state.smtp.email || 'fodemamasadadabo@gmail.com') + ' !');
        } catch (err) {
            toast(err.message, 'err');
        }
    };

    $('btn-clear-smtp').onclick = async () => {
        try {
            const data = await apiJson('/api/admin/smtp', {
                method: 'POST',
                body: JSON.stringify({ email: $('smtp-email').value.trim(), clear: true })
            });
            state.smtp = data.smtp;
            renderSmtpStatus();
            toast('Envoi Gmail désactivé.');
        } catch (err) {
            toast(err.message, 'err');
        }
    };

    // ------------------------------------------------------------------------
    // Changement de mot de passe
    // ------------------------------------------------------------------------
    $('btn-pwd').onclick = () => {
        $('pwd-error').textContent = '';
        $('pwd-form').reset();
        $('pwd-modal').hidden = false;
    };

    $('pwd-close').onclick = () => { $('pwd-modal').hidden = true; };
    $('pwd-modal').onclick = e => {
        if (e.target === $('pwd-modal')) $('pwd-modal').hidden = true;
    };

    $('pwd-form').onsubmit = async e => {
        e.preventDefault();
        const errEl = $('pwd-error');
        errEl.textContent = '';

        const currentPassword = $('pwd-current').value;
        const newPassword = $('pwd-new').value;
        const confirm = $('pwd-confirm').value;

        if (newPassword.length < 4) {
            errEl.textContent = 'Le nouveau mot de passe doit contenir au moins 4 caractères.';
            return;
        }
        if (newPassword !== confirm) {
            errEl.textContent = 'La confirmation ne correspond pas.';
            return;
        }

        try {
            await apiJson('/api/admin/auth/password', {
                method: 'POST',
                body: JSON.stringify({ currentPassword, newPassword })
            });
            $('pwd-modal').hidden = true;
            toast('Mot de passe mis à jour !');
        } catch (err) {
            errEl.textContent = err.message;
        }
    };

    // ------------------------------------------------------------------------
    // Initialisation
    // ------------------------------------------------------------------------
    async function enterApp() {
        const [{ projects, config }, { files }, contactsData, deployStatus] = await Promise.all([
            apiJson('/api/admin/projects'),
            apiJson('/api/admin/uploads'),
            apiJson('/api/admin/contacts'),
            apiJson('/api/admin/deploy-status').catch(() => null)
        ]);
        state.projects = projects || [];
        state.config = config || { portrait: './src/assets/images/portrait.webp', autoPublish: true };
        state.files = files || [];
        state.contacts = contactsData.contacts || [];
        state.smtp = contactsData.smtp || state.smtp;
        if (deployStatus) state.deploy = deployStatus;

        $('current-portrait').src = state.config.portrait;
        $('auth-view').hidden = true;
        $('app-view').hidden = false;

        resetEditor();
        renderProjectsList();
        renderMediaList();
        renderSmtpStatus();
        renderContactsList();
        renderStats();
        renderDeployStatus();
        if (state.deploy.status === 'pending' || state.deploy.status === 'running') {
            applyDeploySnapshot(state.deploy, true);
        }
    }

    async function init() {
        try {
            const status = await apiJson('/api/admin/status');
            if (status.authenticated) {
                await enterApp();
            } else {
                showAuth(status.configured);
            }
        } catch (err) {
            showAuth(false);
            $('auth-error').textContent = 'Serveur local requis : lancez "npm run dev" pour utiliser l\'Admin.';
        }
    }

    init();
})();
