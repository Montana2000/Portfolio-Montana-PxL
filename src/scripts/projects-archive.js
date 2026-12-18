(() => {
    const CATEGORY_ORDER = [
        'Branding',
        'Direction artistique',
        'UI/UX',
        'Site Web',
        'Communication',
        'Motion'
    ];

    const esc = str => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formatAccentHeading = text => {
        const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
        if (words.length <= 1) return esc(text);
        const take = words.length >= 4 ? 2 : 1;
        const head = words.slice(0, words.length - take).map(esc).join(' ');
        const tail = words.slice(words.length - take).map(esc).join(' ');
        return `${head} <span class="accent">${tail}</span>`;
    };

    // ------------------------------------------------------------------------
    // Menu mobile & Thème clair / sombre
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
    // Données, filtres et classement des projets
    // ------------------------------------------------------------------------
    const allProjects = (window.PORTFOLIO_PROJECTS || [])
        .map((p, idx) => ({ ...p, _order: idx }))
        .filter(p => !p.hidden);

    const params = new URLSearchParams(window.location.search);
    let activeCategory = params.get('cat') || 'all';
    let activeView = 'grouped';
    let activeSort = 'order';
    let searchQuery = '';

    const pillsEl = document.getElementById('arch-pills');
    const summaryEl = document.getElementById('arch-summary');
    const contentEl = document.getElementById('arch-content');
    const sortEl = document.getElementById('arch-sort');
    const searchEl = document.getElementById('arch-search');

    // Construire la liste ordonnée des catégories existantes
    const categoriesSet = new Set(CATEGORY_ORDER);
    allProjects.forEach(p => {
        if (p.category) categoriesSet.add(p.category);
    });
    const categories = [...categoriesSet].filter(cat =>
        allProjects.some(p => p.category === cat)
    );

    if (activeCategory !== 'all' && !categories.includes(activeCategory)) {
        activeCategory = 'all';
    }

    summaryEl.textContent = `${allProjects.length} réalisation${allProjects.length > 1 ? 's' : ''} · ${categories.length} catégorie${categories.length > 1 ? 's' : ''}`;

    function renderPills() {
        const counts = new Map();
        categories.forEach(cat => counts.set(cat, 0));
        allProjects.forEach(p => {
            counts.set(p.category, (counts.get(p.category) || 0) + 1);
        });

        pillsEl.innerHTML = [
            `<button type="button" class="${activeCategory === 'all' ? 'on' : ''}" data-cat="all">Tous (${allProjects.length})</button>`,
            ...categories.map(cat => `
                <button type="button" class="${activeCategory === cat ? 'on' : ''}" data-cat="${esc(cat)}">${esc(cat)} (${counts.get(cat) || 0})</button>
            `)
        ].join('');

        pillsEl.querySelectorAll('button').forEach(btn => {
            btn.onclick = () => {
                activeCategory = btn.dataset.cat;
                renderPills();
                renderContent();
            };
        });

        if (window.ScrollReveal) {
            window.ScrollReveal.refresh(pillsEl);
        }
    }

    const toThumbUrl = url => {
        if (!url || !url.startsWith('./src/assets/uploads/') || !/\.webp$/i.test(url)) return url;
        return `./src/assets/thumbs/${url.slice('./src/assets/uploads/'.length)}`;
    };

    const hydrateCardImages = scope => {
        if (!scope) return;
        scope.querySelectorAll('img.fade-img').forEach(img => {
            const box = img.closest('.th');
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

    function renderCardHtml(p, idx = 99) {
        const hasVideoCover = p.cover && (p.coverType === 'video' || /\.(mp4|webm)$/i.test(p.cover));
        const mediaStyle = [
            `object-fit:${p.coverFit === 'contain' ? 'contain' : 'cover'}`,
            `object-position:${p.coverPosX ?? 50}% ${p.coverPosY ?? 50}%`,
            `transform-origin:${p.coverPosX ?? 50}% ${p.coverPosY ?? 50}%`,
            `--cz:${Number(p.coverZoom) || 1}`
        ].join(';');

        const thStyle = p.coverAspect && p.coverAspect !== 'auto'
            ? ` style="aspect-ratio:${esc(p.coverAspect)}"`
            : '';

        const useHdCover = Boolean(p.wide || Number(p.coverZoom) > 1.05);
        const thumbSrc = useHdCover ? p.cover : toThumbUrl(p.cover);
        const fbAttr = thumbSrc !== p.cover ? ` data-fb="${esc(p.cover)}"` : '';
        const eagerAttr = idx < 4 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
        const thumbMedia = p.cover
            ? (hasVideoCover
                ? `<video src="${esc(p.cover)}" muted loop autoplay playsinline style="${mediaStyle}"></video>`
                : `<img class="fade-img" src="${esc(thumbSrc)}"${fbAttr} alt="${esc(p.title)}" ${eagerAttr} decoding="async" style="${mediaStyle}">`)
            : `<div style="background:${esc(p.gradient || 'linear-gradient(135deg,#1d2a6b,#4a1f6e)')}"></div>`;

        const photoCount = (p.cover ? 1 : 0) + (Array.isArray(p.gallery) ? p.gallery.filter(g => g?.url && g.url !== p.cover).length : 0);
        const badgeText = p.badge || (photoCount > 1 ? `${photoCount} visuels` : '');
        const badgeHtml = badgeText ? `<span>${esc(badgeText)}</span>` : '';
        const metaLine = [p.subtitle, p.year, p.tagsLabel].filter(Boolean).map(esc).join(' · ');
        const hasDetails = Boolean(
            p.cover
            || p.description
            || (Array.isArray(p.gallery) && p.gallery.length)
        );
        const targetHref = hasDetails && p.id
            ? `./projet.html?id=${encodeURIComponent(p.id)}`
            : (p.href || './#contact');

        return `
            <a class="card${p.wide ? ' wide' : ''}" href="${esc(targetHref)}">
                <div class="th"${thStyle}>
                    ${thumbMedia}
                    ${badgeHtml}
                </div>
                <div class="meta">
                    <div>
                        <h3>${esc(p.title)}</h3>
                        <small>${metaLine}</small>
                    </div>
                    <div class="arr">→</div>
                </div>
            </a>
        `;
    }

    function getFilteredAndSorted() {
        const q = searchQuery.trim().toLowerCase();
        const filtered = allProjects.filter(p => {
            if (activeCategory !== 'all' && p.category !== activeCategory) return false;
            if (!q) return true;
            const haystack = [p.title, p.subtitle, p.category, p.tagsLabel, p.year]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(q);
        });

        const sorted = [...filtered];
        if (activeSort === 'recent') {
            sorted.sort((a, b) => Number(b.year || 0) - Number(a.year || 0) || a._order - b._order);
        } else if (activeSort === 'oldest') {
            sorted.sort((a, b) => Number(a.year || 0) - Number(b.year || 0) || a._order - b._order);
        } else if (activeSort === 'alpha') {
            sorted.sort((a, b) => String(a.title).localeCompare(String(b.title), 'fr'));
        } else {
            sorted.sort((a, b) => a._order - b._order);
        }
        return sorted;
    }

    function renderContent() {
        const list = getFilteredAndSorted();

        if (!list.length) {
            contentEl.innerHTML = '<div class="arch-empty">Aucun projet ne correspond à votre recherche.</div>';
            return;
        }

        let globalCardIdx = 0;
        if (activeView === 'grouped' && activeCategory === 'all') {
            const groupsHtml = categories
                .map((cat, idx) => {
                    const items = list.filter(p => p.category === cat);
                    if (!items.length) return '';
                    return `
                        <section class="cat-group" style="padding:0">
                            <div class="cat-group-head">
                                <div class="cat-group-title">
                                    <span class="cat-num">${String(idx + 1).padStart(2, '0')}</span>
                                    <h2>${formatAccentHeading(cat)}</h2>
                                </div>
                                <span class="cat-count">${items.length} projet${items.length > 1 ? 's' : ''}</span>
                            </div>
                            <div class="arch-grid">
                                ${items.map(p => renderCardHtml(p, globalCardIdx++)).join('')}
                            </div>
                        </section>
                    `;
                })
                .filter(Boolean)
                .join('');

            contentEl.innerHTML = `<div class="arch-groups">${groupsHtml}</div>`;
        } else {
            contentEl.innerHTML = `<div class="arch-grid">${list.map(p => renderCardHtml(p, globalCardIdx++)).join('')}</div>`;
        }

        hydrateCardImages(contentEl);

        if (window.ScrollReveal) {
            window.ScrollReveal.refresh(contentEl);
        }
    }

    document.querySelectorAll('.view-switch button').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.view-switch button').forEach(b => b.classList.remove('on'));
            btn.classList.add('on');
            activeView = btn.dataset.view;
            renderContent();
        };
    });

    sortEl.onchange = () => {
        activeSort = sortEl.value;
        renderContent();
    };

    searchEl.oninput = () => {
        searchQuery = searchEl.value;
        renderContent();
    };

    renderPills();

    let restoreArchiveY = null;
    try {
        if (sessionStorage.getItem('portfolio_restore_return') === '1') {
            const rawCtx = sessionStorage.getItem('portfolio_return_context');
            const ctx = rawCtx ? JSON.parse(rawCtx) : null;
            if (ctx && ctx.page === 'archive') {
                sessionStorage.removeItem('portfolio_restore_return');
                if (ctx.cat && (ctx.cat === 'all' || categories.includes(ctx.cat))) {
                    activeCategory = ctx.cat;
                }
                if (ctx.view === 'grouped' || ctx.view === 'grid') {
                    activeView = ctx.view;
                    document.querySelectorAll('.view-switch button').forEach(b => {
                        b.classList.toggle('on', b.dataset.view === activeView);
                    });
                }
                if (ctx.sort) {
                    activeSort = ctx.sort;
                    sortEl.value = activeSort;
                }
                if (typeof ctx.search === 'string') {
                    searchQuery = ctx.search;
                    searchEl.value = searchQuery;
                }
                renderPills();
                restoreArchiveY = Math.max(0, Number(ctx.scrollY) || 0);
            }
        }
    } catch {}

    renderContent();

    if (restoreArchiveY !== null) {
        const restoreScroll = () => window.scrollTo({ top: restoreArchiveY, behavior: 'instant' });
        requestAnimationFrame(() => {
            restoreScroll();
            requestAnimationFrame(restoreScroll);
        });
        window.addEventListener('load', restoreScroll, { once: true });
    }

    contentEl.addEventListener('click', e => {
        const card = e.target.closest('a.card[href*="projet.html"]');
        if (!card) return;
        try {
            sessionStorage.setItem('portfolio_return_context', JSON.stringify({
                page: 'archive',
                href: window.location.pathname + window.location.search,
                scrollY: Math.round(window.scrollY),
                cat: activeCategory,
                view: activeView,
                sort: activeSort,
                search: searchQuery
            }));
        } catch {}
    });
})();
