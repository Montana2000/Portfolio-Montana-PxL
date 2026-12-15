(() => {
    const esc = str => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formatAccentHeading = text => {
        const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
        if (words.length <= 1) return esc(text);
        const take = words.length >= 3 ? 2 : 1;
        const head = words.slice(0, words.length - take).map(esc).join(' ');
        const tail = words.slice(words.length - take).map(esc).join(' ');
        return `${head} <span class="accent">${tail}</span>`;
    };

    // ------------------------------------------------------------------------
    // Thème clair / sombre (synchronisé avec la page d'accueil)
    // ------------------------------------------------------------------------
    const nav = document.getElementById('nav');
    const bg = document.getElementById('bg');
    if (bg && nav) {
        const closeMenu = () => {
            nav.classList.remove('open');
            bg.setAttribute('aria-expanded', 'false');
            bg.setAttribute('aria-label', 'Ouvrir le menu');
        };

        bg.onclick = e => {
            e.stopPropagation();
            const open = nav.classList.toggle('open');
            bg.setAttribute('aria-expanded', String(open));
            bg.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
        };

        nav.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', closeMenu);
        });

        document.addEventListener('click', e => {
            if (nav.classList.contains('open') && !nav.contains(e.target) && !bg.contains(e.target)) {
                closeMenu();
            }
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && nav.classList.contains('open')) {
                closeMenu();
            }
        });
    }

    const root = document.documentElement;
    const themeBtn = document.getElementById('th');
    const themeIcon = document.getElementById('ti');

    const isDark = () => root.dataset.theme !== 'light';

    const SUN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
    const MOON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>';

    function paintTheme() {
        const dark = isDark();
        if (themeIcon) themeIcon.innerHTML = dark ? SUN_SVG : MOON_SVG;
        if (themeBtn) {
            const label = dark ? 'Passer en mode clair' : 'Passer en mode sombre';
            themeBtn.setAttribute('aria-label', label);
            themeBtn.title = label;
        }
    }

    try {
        localStorage.removeItem('theme');
        const sessionTheme = sessionStorage.getItem('theme');
        root.dataset.theme = sessionTheme === 'light' ? 'light' : 'dark';
    } catch (e) {
        root.dataset.theme = 'dark';
    }
    paintTheme();

    if (themeBtn) {
        themeBtn.onclick = () => {
            const next = isDark() ? 'light' : 'dark';
            root.dataset.theme = next;
            try { sessionStorage.setItem('theme', next); } catch (e) {}
            paintTheme();
        };
    }

    // ------------------------------------------------------------------------
    // Chargement du projet & construction des cartes
    // ------------------------------------------------------------------------
    const config = window.PORTFOLIO_CONFIG || {};
    const projects = (window.PORTFOLIO_PROJECTS || []).filter(p => !p.hidden);
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get('id');
    const idx = projects.findIndex(p => p.id === projectId);
    const project = idx >= 0 ? projects[idx] : null;
    const container = document.getElementById('proj-root');

    const resolveReturnTarget = () => {
        try {
            const raw = sessionStorage.getItem('portfolio_return_context');
            const ctx = raw ? JSON.parse(raw) : null;
            if (ctx && ctx.href) {
                return { href: ctx.href, label: '← Retour', isSavedOrigin: true };
            }
        } catch {}
        try {
            if (document.referrer) {
                const ref = new URL(document.referrer);
                if (ref.origin === window.location.origin && !/\/projet(?:\.html)?$/i.test(ref.pathname)) {
                    return { href: ref.href, label: '← Retour', useHistoryBack: true };
                }
            }
        } catch {}
        return { href: './#projets', label: '← Retour' };
    };

    const returnTarget = resolveReturnTarget();

    const bindBackTrigger = el => {
        if (!el) return;
        el.href = returnTarget.href;
        el.textContent = returnTarget.label;
        el.addEventListener('click', e => {
            if (returnTarget.isSavedOrigin) {
                e.preventDefault();
                try { sessionStorage.setItem('portfolio_restore_return', '1'); } catch {}
                window.location.href = returnTarget.href;
            } else if (returnTarget.useHistoryBack && window.history.length > 1) {
                e.preventDefault();
                window.history.back();
            }
        });
    };

    bindBackTrigger(document.getElementById('nav-back-link'));

    if (!project) {
        container.innerHTML = `
            <div class="proj-empty">
                <h1>Projet <span class="accent">introuvable.</span></h1>
                <p>Ce projet n'existe plus ou a été masqué.</p>
                <a class="btn w" id="btn-back-empty" href="${esc(returnTarget.href)}">${esc(returnTarget.label)}</a>
            </div>
        `;
        bindBackTrigger(document.getElementById('btn-back-empty'));
        return;
    }

    document.title = `${project.title} — Fodé Dabo`;

    // Rassembler toutes les cartes du dossier (couverture + galerie dans l'ordre défini)
    const cards = [];
    const seenUrls = new Set();

    if (project.cover) {
        seenUrls.add(project.cover);
        cards.push({
            url: project.cover,
            type: project.coverType || (/\.(mp4|webm)$/i.test(project.cover) ? 'video' : 'image'),
            caption: project.subtitle || project.title,
            isCover: true
        });
    }

    if (Array.isArray(project.gallery)) {
        project.gallery.forEach(item => {
            if (!item || !item.url || seenUrls.has(item.url)) return;
            seenUrls.add(item.url);
            cards.push({
                url: item.url,
                type: item.type || (/\.(mp4|webm)$/i.test(item.url) ? 'video' : 'image'),
                caption: item.caption || ''
            });
        });
    }

    if (!cards.length) {
        cards.push({
            url: '',
            type: 'gradient',
            gradient: project.gradient || 'linear-gradient(135deg,#1d2a6b,#4a1f6e 60%,#b9722c)',
            caption: project.title
        });
    }

    const toThumbUrl = url => {
        if (!url || !url.startsWith('./src/assets/uploads/') || !/\.webp$/i.test(url)) return url;
        return `./src/assets/thumbs/${url.slice('./src/assets/uploads/'.length)}`;
    };

    const hydrateDeckImages = scope => {
        if (!scope) return;
        scope.querySelectorAll('img.fade-img').forEach(img => {
            const box = img.closest('.deal-frame, .fan-card');
            const markLoaded = () => {
                img.classList.add('is-loaded');
                if (box) box.classList.remove('img-shimmer');
            };
            if (img.complete && img.naturalWidth > 0) {
                markLoaded();
                return;
            }
            if (box) box.classList.add('img-shimmer');
            img.addEventListener('load', markLoaded, { once: true });
            img.addEventListener('error', () => {
                if (img.dataset.fb) {
                    const fb = img.dataset.fb;
                    delete img.dataset.fb;
                    img.src = fb;
                } else {
                    markLoaded();
                }
            });
        });
    };

    // Cartes affichées en éventail dans le dossier (jusqu'à 3)
    const fanCards = cards.slice(0, 3);
    const renderCardMedia = (card, useCoverCrop = false) => {
        if (card.type === 'gradient') {
            return `<div class="deal-grad" style="background:${esc(card.gradient)}"></div>`;
        }
        const styleAttr = useCoverCrop
            ? ` style="object-fit:${project.coverFit === 'contain' ? 'contain' : 'cover'};object-position:${project.coverPosX ?? 50}% ${project.coverPosY ?? 50}%"`
            : '';
        if (card.type === 'video') {
            return `<video src="${esc(card.url)}" muted loop autoplay playsinline${styleAttr}></video>`;
        }
        const thumbSrc = toThumbUrl(card.url);
        const fbAttr = thumbSrc !== card.url ? ` data-fb="${esc(card.url)}"` : '';
        return `<img class="fade-img" src="${esc(thumbSrc)}"${fbAttr} alt="${esc(card.caption || project.title)}" loading="eager" decoding="sync"${styleAttr}>`;
    };

    const tags = (project.tagsLabel || '')
        .split(/[·,]/)
        .map(s => s.trim())
        .filter(Boolean);
    const hasExternalLink = project.href && project.href !== '#contact';
    const portraitUrl = config.portrait || './src/assets/images/portrait.webp';
    const mediaLabel = `${cards.length} photo${cards.length > 1 ? 's' : ''}`;

    const prevProject = projects.length > 1 ? projects[(idx - 1 + projects.length) % projects.length] : null;
    const nextProject = projects.length > 1 ? projects[(idx + 1) % projects.length] : null;

    container.innerHTML = `
        <div class="proj-back-bar">
            <a href="${esc(returnTarget.href)}" class="proj-back-btn" id="btn-back-exact">${esc(returnTarget.label)}</a>
        </div>

        <div class="proj-top-pills">
            <a href="./#apropos" class="top-pill">
                <img src="${esc(portraitUrl)}" alt="Fodé Dabo">
                <span>Fodé Dabo · Référent Digital</span>
            </a>
            <div class="top-pill top-pill-right">
                <span class="top-pill-dot" aria-hidden="true"></span>
                <span>${esc([project.category, project.year].filter(Boolean).join(' · '))}</span>
            </div>
        </div>

        <section class="folder-stage" aria-label="Dossier interactif du projet">
            <div class="folder-hint" id="folder-hint">
                <i aria-hidden="true"></i>
                <span>Cliquez sur le dossier pour sortir les photos</span>
            </div>

            <button type="button" class="folder-btn" id="folder-btn" aria-expanded="false" aria-label="Ouvrir le dossier ${esc(project.title)}">
                <div class="folder-back"></div>
                <div class="folder-fan">
                    ${fanCards.map((c, i) => `
                        <div class="fan-card pos-${i}">
                            ${renderCardMedia(c, Boolean(c.isCover))}
                        </div>
                    `).join('')}
                </div>
                <div class="folder-front">
                    <svg class="folder-flap-svg" viewBox="0 0 430 186" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M0,26 C0,11.6 11.6,0 26,0 L132,0 C145,0 155,7 164,17 L172,26 C177,31 184,34 192,34 L404,34 C418.4,34 430,45.6 430,60 L430,160 C430,174.4 418.4,186 404,186 L26,186 C11.6,186 0,174.4 0,160 Z" fill="#1D1E22" stroke="rgba(255,255,255,0.10)" stroke-width="1.5" />
                    </svg>
                    <div class="folder-flap-content">
                        <div>
                            <h2 class="folder-title">${esc(project.title)}</h2>
                            <div class="folder-sub">${esc(project.subtitle || project.category)}</div>
                        </div>
                        <div class="folder-foot">
                            <div class="folder-year-wrap">
                                <strong>${esc(project.year || '2026')}</strong>
                                <span>${esc(project.category)}</span>
                            </div>
                            <span class="folder-count" id="folder-status">${esc(mediaLabel)} · Ouvrir ↗</span>
                        </div>
                    </div>
                </div>
            </button>

            <div class="folder-controls">
                <button type="button" class="btn w" id="btn-toggle-folder">Ouvrir le dossier</button>
                <a class="btn" id="btn-back-folder" href="${esc(returnTarget.href)}">${esc(returnTarget.label)}</a>
            </div>
        </section>

        <section class="deck-section" id="deck-section" hidden>
            <div class="deck-head">
                <h2>Cartes du projet <span class="accent">${esc(project.title)}.</span></h2>
                <span>Touchez une carte pour voir la photo en entier</span>
            </div>
            <div class="cards-stage" id="cards-stage">
                ${cards.map((c, i) => `
                    <article class="deal-card" style="--i:${i}">
                        <button type="button" class="deal-frame" data-open-lb="${i}" aria-label="Voir la photo ${i + 1} en entier">
                            ${renderCardMedia(c, Boolean(c.isCover))}
                            <span class="deal-badge">${String(i + 1).padStart(2, '0')}</span>
                            <span class="deal-zoom-pill">Voir en entier ↗</span>
                        </button>
                        ${c.caption ? `<p class="deal-caption">${esc(c.caption)}</p>` : ''}
                    </article>
                `).join('')}
            </div>
        </section>

        <section class="proj-details">
            <div>
                <span class="lbl">${esc([project.category, project.year].filter(Boolean).join(' · '))}</span>
                <h1>${formatAccentHeading(project.title)}</h1>
                ${project.subtitle ? `<p class="proj-details-sub">${esc(project.subtitle)}</p>` : ''}
                ${project.description ? `<p class="proj-desc">${esc(project.description)}</p>` : ''}
            </div>
            <div>
                ${tags.length ? `<div class="proj-tags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
                <div class="proj-cta">
                    ${hasExternalLink
                        ? `<a class="btn proj-ext-btn" href="${esc(project.href)}" target="_blank" rel="noopener noreferrer">
                            <span>Voir le projet en ligne</span>
                            <svg class="proj-ext-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                                <path d="M15 3h6v6"/>
                                <path d="M10 14 21 3"/>
                            </svg>
                        </a>`
                        : ''}
                    <a class="btn w" href="./#contact">Discuter d'un projet similaire</a>
                </div>
            </div>
        </section>

        ${(prevProject || nextProject) ? `
            <nav class="proj-pager" aria-label="Autres projets">
                ${prevProject
                    ? `<a class="pager-card" href="./projet.html?id=${encodeURIComponent(prevProject.id)}">
                        <span>← PROJET PRÉCÉDENT</span>
                        <strong>${esc(prevProject.title)}</strong>
                    </a>`
                    : '<div></div>'}
                ${nextProject
                    ? `<a class="pager-card next" href="./projet.html?id=${encodeURIComponent(nextProject.id)}">
                        <span>PROJET SUIVANT →</span>
                        <strong>${esc(nextProject.title)}</strong>
                    </a>`
                    : '<div></div>'}
            </nav>
        ` : ''}
    `;

    // ------------------------------------------------------------------------
    // Boutons retour vers la page exacte d'origine
    // ------------------------------------------------------------------------
    bindBackTrigger(document.getElementById('btn-back-exact'));
    bindBackTrigger(document.getElementById('btn-back-folder'));
    hydrateDeckImages(container);

    // Précharger immédiatement toutes les vignettes du projet avant même le clic sur le dossier
    cards.forEach(c => {
        if (c.type === 'image' && c.url) {
            const pre = new Image();
            pre.src = toThumbUrl(c.url);
        }
    });

    // ------------------------------------------------------------------------
    // Animation d'ouverture du dossier & placement successif des cartes
    // ------------------------------------------------------------------------
    const folderBtn = document.getElementById('folder-btn');
    const toggleBtn = document.getElementById('btn-toggle-folder');
    const deckSection = document.getElementById('deck-section');
    const folderStatus = document.getElementById('folder-status');
    const folderHint = document.getElementById('folder-hint');
    const dealCards = [...document.querySelectorAll('.deal-card')];
    let isOpen = false;

    function computeOriginOffsets() {
        const fRect = folderBtn.getBoundingClientRect();
        const originX = fRect.left + fRect.width / 2;
        const originY = fRect.top + fRect.height * 0.42;

        dealCards.forEach((card, i) => {
            const cRect = card.getBoundingClientRect();
            const cardX = cRect.left + cRect.width / 2;
            const cardY = cRect.top + cRect.height / 2;
            const dx = Math.round(originX - cardX);
            const dy = Math.round(originY - cardY);
            const rot = (i % 2 === 0 ? -1 : 1) * (6 + (i % 3) * 3);

            card.style.setProperty('--start-x', `${dx}px`);
            card.style.setProperty('--start-y', `${dy}px`);
            card.style.setProperty('--start-rot', `${rot}deg`);
        });
    }

    function openFolder() {
        if (isOpen) return;
        isOpen = true;
        folderBtn.classList.add('is-open');
        folderBtn.setAttribute('aria-expanded', 'true');
        toggleBtn.textContent = 'Refermer le dossier';
        folderStatus.textContent = `${mediaLabel} · Ouvert`;
        folderHint.querySelector('span').textContent = 'Touchez une carte ci-dessous pour voir la photo en entier';

        deckSection.hidden = false;
        hydrateDeckImages(deckSection);
        dealCards.forEach(c => c.classList.remove('dealt'));

        if (window.ScrollReveal) {
            window.ScrollReveal.refresh(deckSection);
        }

        requestAnimationFrame(() => {
            computeOriginOffsets();
            requestAnimationFrame(() => {
                dealCards.forEach(c => c.classList.add('dealt'));
            });
        });

        setTimeout(() => {
            deckSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 180);
    }

    function closeFolder() {
        if (!isOpen) return;
        isOpen = false;
        folderBtn.classList.remove('is-open');
        folderBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.textContent = 'Ouvrir le dossier';
        folderStatus.textContent = `${mediaLabel} · Ouvrir ↗`;
        folderHint.querySelector('span').textContent = 'Cliquez sur le dossier pour sortir les photos';
        dealCards.forEach(c => c.classList.remove('dealt'));
        deckSection.hidden = true;
    }

    function toggleFolder() {
        if (isOpen) {
            closeFolder();
        } else {
            openFolder();
        }
    }

    folderBtn.onclick = toggleFolder;
    toggleBtn.onclick = toggleFolder;

    // ------------------------------------------------------------------------
    // Visionneuse plein écran (photo entière sans cadre)
    // ------------------------------------------------------------------------
    const lb = document.getElementById('lightbox');
    const lbStage = document.getElementById('lb-stage');
    const lbCaption = document.getElementById('lb-caption');
    const lbCount = document.getElementById('lb-count');
    const lbPrev = document.getElementById('lb-prev');
    const lbNext = document.getElementById('lb-next');
    const lbClose = document.getElementById('lb-close');
    let currentLb = 0;

    function renderLightbox() {
        const item = cards[currentLb];
        if (!item) return;

        if (item.type === 'gradient') {
            lbStage.innerHTML = `<div style="width:min(82vw,540px);aspect-ratio:4/5;background:${esc(item.gradient)}"></div>`;
        } else if (item.type === 'video') {
            lbStage.innerHTML = `<video src="${esc(item.url)}" controls autoplay playsinline></video>`;
        } else {
            lbStage.innerHTML = `<img src="${esc(item.url)}" alt="${esc(item.caption || project.title)}">`;
        }

        lbCaption.textContent = item.caption || project.title;
        lbCount.textContent = `${String(currentLb + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;

        const multi = cards.length > 1;
        lbPrev.hidden = !multi;
        lbNext.hidden = !multi;
    }

    function openLightbox(index) {
        currentLb = (index + cards.length) % cards.length;
        renderLightbox();
        lb.hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
        lb.hidden = true;
        lbStage.innerHTML = '';
        document.body.style.overflow = '';
    }

    document.querySelectorAll('[data-open-lb]').forEach(btn => {
        btn.onclick = () => openLightbox(Number(btn.dataset.openLb));
    });

    lbClose.onclick = closeLightbox;
    lbPrev.onclick = () => openLightbox(currentLb - 1);
    lbNext.onclick = () => openLightbox(currentLb + 1);
    lb.onclick = e => {
        if (e.target === lb) closeLightbox();
    };

    window.addEventListener('keydown', e => {
        if (lb.hidden) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') openLightbox(currentLb - 1);
        if (e.key === 'ArrowRight') openLightbox(currentLb + 1);
    });
})();
