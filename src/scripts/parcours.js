(() => {
    // ------------------------------------------------------------------------
    // Menu mobile & Thème sombre par défaut / clair au choix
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

        nav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));

        document.addEventListener('click', e => {
            if (nav.classList.contains('open') && !nav.contains(e.target) && !bg.contains(e.target)) {
                closeMenu();
            }
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && nav.classList.contains('open')) closeMenu();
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
    // Données médias du parcours (photos + vidéos)
    // ------------------------------------------------------------------------
    const PARCOURS_MEDIA = [
        {
            type: 'image',
            src: './src/assets/parcours/ucao-soutenance.webp',
            caption: 'UCAO / IMES — Soutenance & remise d\'attestation'
        },
        {
            type: 'image',
            src: './src/assets/parcours/ucao-diplome.webp',
            caption: 'UCAO / IMES — Licence en Gestion des organisations'
        },
        {
            type: 'image',
            src: './src/assets/parcours/studio-beatmaking.webp',
            caption: 'En studio — Artiste compositeur & beatmaker'
        },
        {
            type: 'video',
            src: './src/assets/parcours/video-parcours-3.mp4',
            caption: 'En studio — Making beat'
        },
        {
            type: 'image',
            src: './src/assets/images/gallery/galerie-02-odc-polo.webp',
            caption: 'Sonatel Academy — Formation à Orange Digital Center'
        },
        {
            type: 'image',
            src: './src/assets/images/gallery/galerie-04-sonatel-diplome.webp',
            caption: 'Sonatel Academy P7 — Référent digital certifié'
        },
        {
            type: 'image',
            src: './src/assets/images/gallery/galerie-05-graduation.webp',
            caption: 'Cérémonie de graduation — Sonatel Academy'
        },
        {
            type: 'image',
            src: './src/assets/images/gallery/galerie-06-img5995.webp',
            caption: 'Atelier créatif — Démonstration sur grand écran'
        },
        {
            type: 'image',
            src: './src/assets/images/gallery/galerie-03-presentation.webp',
            caption: 'Présentation — Supports de communication'
        },
        {
            type: 'image',
            src: './src/assets/parcours/masterclass-odc.webp',
            caption: 'Coach formateur — Masterclass à Orange Digital Center'
        },
        {
            type: 'image',
            src: './src/assets/images/gallery/galerie-07-img6006.webp',
            caption: 'Transmission — Session devant la cohorte'
        },
        {
            type: 'video',
            src: './src/assets/parcours/video-parcours-1.mp4',
            caption: 'Session de coaching en salle — Orange Digital Center'
        }
    ];

    // ------------------------------------------------------------------------
    // Progression de la timeline & lecture douce des aperçus vidéo
    // ------------------------------------------------------------------------
    const timeline = document.getElementById('timeline');
    const railFill = document.getElementById('timeline-rail-fill');
    const chapters = Array.from(document.querySelectorAll('.chapter'));

    const updateTimeline = () => {
        if (!timeline || !railFill) return;
        const rect = timeline.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const progress = Math.min(1, Math.max(0, (vh * 0.55 - rect.top) / Math.max(rect.height, 1)));
        railFill.style.transform = `scaleY(${progress.toFixed(4)})`;

        chapters.forEach(ch => {
            const cRect = ch.getBoundingClientRect();
            ch.classList.toggle('is-active', cRect.top <= vh * 0.62);
        });
    };

    window.addEventListener('scroll', updateTimeline, { passive: true });
    window.addEventListener('resize', updateTimeline, { passive: true });
    updateTimeline();

    // Lancer / mettre en pause automatiquement les miniatures vidéo visibles (muettes)
    const bindAutoPlayVideos = container => {
        const videos = container.querySelectorAll('video');
        if (!('IntersectionObserver' in window)) return;
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                const v = entry.target;
                if (entry.isIntersecting) {
                    v.play().catch(() => {});
                } else {
                    v.pause();
                }
            });
        }, { threshold: 0.25 });
        videos.forEach(v => io.observe(v));
    };

    bindAutoPlayVideos(document);

    // ------------------------------------------------------------------------
    // Médiathèque filtrable & visionneuse plein écran (photos + vidéos)
    // ------------------------------------------------------------------------
    const mosaicEl = document.getElementById('media-mosaic');
    const filterBtns = Array.from(document.querySelectorAll('.media-filters button'));
    const lb = document.getElementById('parcours-lb');
    const lbStage = document.getElementById('p-lb-stage');
    const lbClose = document.getElementById('p-lb-close');
    const lbPrev = document.getElementById('p-lb-prev');
    const lbNext = document.getElementById('p-lb-next');

    let currentIdx = 0;

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    let curvedRaf = null;

    function renderMosaic(filter = 'all') {
        if (!mosaicEl) return;
        if (curvedRaf) {
            cancelAnimationFrame(curvedRaf);
            curvedRaf = null;
        }

        const rawItems = PARCOURS_MEDIA
            .map((m, idx) => ({ ...m, idx }))
            .filter(m => filter === 'all' || m.type === filter);

        if (!rawItems.length) {
            mosaicEl.innerHTML = '';
            return;
        }

        // Répéter la liste si moins de 10 éléments pour remplir l'arc 3D
        const items = [];
        while (items.length < 10) {
            for (let i = 0; i < rawItems.length; i++) {
                items.push(rawItems[i]);
            }
        }

        const stage = document.createElement('div');
        stage.className = 'curved-stage';
        mosaicEl.innerHTML = '';
        mosaicEl.appendChild(stage);

        const cards = items.map((item) => {
            const card = document.createElement('div');
            card.className = 'curved-card';
            card.dataset.lbIdx = String(item.idx);
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('aria-label', item.caption || 'Voir le média');
            card.innerHTML = item.type === 'video'
                ? `<video src="${esc(item.src)}" muted loop autoplay playsinline preload="metadata"></video>`
                : `<img src="${esc(item.src)}" alt="${esc(item.caption)}" loading="eager" decoding="async">`;
            stage.appendChild(card);
            return card;
        });

        bindAutoPlayVideos(mosaicEl);
        bindLightboxTriggers(mosaicEl);

        const total = cards.length;
        const stepDeg = 360 / total;
        let angleOffset = 0;
        let lastTime = performance.now();
        const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function updatePositions(now) {
            const dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;
            if (!prefersReduced) {
                angleOffset = (angleOffset + dt * 14) % 360;
            }

            const isMobile = window.innerWidth <= 768;
            const radius = isMobile ? 340 : 560;

            for (let i = 0; i < total; i++) {
                let a = ((i * stepDeg + angleOffset) % 360 + 360) % 360;
                if (a > 180) a -= 360;

                const absA = Math.abs(a);
                if (absA > 84) {
                    cards[i].style.opacity = '0';
                    cards[i].style.pointerEvents = 'none';
                    continue;
                }

                const rad = (a * Math.PI) / 180;
                const cos = Math.cos(rad);
                const x = Math.sin(rad) * radius;
                const z = (cos - 1) * (radius * 0.72);
                const rotY = a * 0.72;
                const scale = 0.84 + cos * 0.20;
                const opacity = Math.max(0.25, Math.min(1, cos * 1.15));

                cards[i].style.opacity = opacity.toFixed(3);
                cards[i].style.pointerEvents = 'auto';
                cards[i].style.zIndex = String(Math.round(cos * 1000));
                cards[i].style.transform = `translate3d(${x.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
            }

            curvedRaf = requestAnimationFrame(updatePositions);
        }

        curvedRaf = requestAnimationFrame(updatePositions);
    }

    function openLightbox(idx) {
        if (!lb || !lbStage) return;
        currentIdx = (idx + PARCOURS_MEDIA.length) % PARCOURS_MEDIA.length;
        const item = PARCOURS_MEDIA[currentIdx];

        if (item.type === 'video') {
            lbStage.innerHTML = `
                <video src="${esc(item.src)}" controls autoplay playsinline></video>
                <figcaption class="agal-lb-bar">
                    <span>${esc(item.caption)}</span>
                    <span>${currentIdx + 1} / ${PARCOURS_MEDIA.length}</span>
                </figcaption>
            `;
            const v = lbStage.querySelector('video');
            if (v) {
                v.addEventListener('error', () => {
                    lbStage.innerHTML = `
                        <div class="lb-fallback">
                            <p style="margin:0 0 14px;color:#fff">Ce navigateur ne décode pas ce format vidéo directement.</p>
                            <a class="btn w" href="${esc(item.src)}" download>Télécharger la vidéo ↓</a>
                        </div>
                        <figcaption class="agal-lb-bar">
                            <span>${esc(item.caption)}</span>
                            <span>${currentIdx + 1} / ${PARCOURS_MEDIA.length}</span>
                        </figcaption>
                    `;
                }, { once: true });
            }
        } else {
            lbStage.innerHTML = `
                <img src="${esc(item.src)}" alt="${esc(item.caption)}">
                <figcaption class="agal-lb-bar">
                    <span>${esc(item.caption)}</span>
                    <span>${currentIdx + 1} / ${PARCOURS_MEDIA.length}</span>
                </figcaption>
            `;
        }

        lb.hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
        if (!lb || !lbStage) return;
        const vid = lbStage.querySelector('video');
        if (vid) vid.pause();
        lbStage.innerHTML = '';
        lb.hidden = true;
        document.body.style.overflow = '';
    }

    function bindLightboxTriggers(scope) {
        scope.querySelectorAll('[data-lb-idx]').forEach(el => {
            el.addEventListener('click', () => {
                openLightbox(Number(el.dataset.lbIdx) || 0);
            });
        });
    }

    bindLightboxTriggers(document);
    renderMosaic('all');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('on'));
            btn.classList.add('on');
            renderMosaic(btn.dataset.mf || 'all');
        });
    });

    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lbPrev) lbPrev.addEventListener('click', () => openLightbox(currentIdx - 1));
    if (lbNext) lbNext.addEventListener('click', () => openLightbox(currentIdx + 1));
    if (lb) {
        lb.addEventListener('click', e => {
            if (e.target === lb) closeLightbox();
        });
    }

    document.addEventListener('keydown', e => {
        if (!lb || lb.hidden) return;
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowLeft') openLightbox(currentIdx - 1);
        else if (e.key === 'ArrowRight') openLightbox(currentIdx + 1);
    });

    const cvModal = document.getElementById('cv-modal');
    const cvIframe = document.getElementById('cv-modal-iframe');
    const cvCloseBtn = document.getElementById('cv-modal-close');
    const cvOpenBtns = [
        document.getElementById('open-cv-modal'),
        document.getElementById('open-cv-hero')
    ].filter(Boolean);
    const CV_PDF_URL = './src/assets/docs/CV-Fode-Mama-Sada-Dabo.pdf?v=3#view=FitH';

    const openCvModal = () => {
        if (!cvModal) return;
        if (cvIframe && !cvIframe.getAttribute('src')) {
            cvIframe.setAttribute('src', CV_PDF_URL);
        }
        cvModal.hidden = false;
        document.body.style.overflow = 'hidden';
    };

    const closeCvModal = () => {
        if (!cvModal || cvModal.hidden) return;
        cvModal.hidden = true;
        document.body.style.overflow = '';
    };

    cvOpenBtns.forEach(btn => btn.addEventListener('click', openCvModal));
    if (cvCloseBtn) cvCloseBtn.addEventListener('click', closeCvModal);
    if (cvModal) {
        cvModal.addEventListener('click', e => {
            if (e.target === cvModal) closeCvModal();
        });
    }

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && cvModal && !cvModal.hidden) {
            closeCvModal();
        }
    });

    // Intégration avec ScrollReveal pour les chapitres et cartes CV de la page
    if (window.ScrollReveal) {
        window.ScrollReveal.FadeUp(document.querySelectorAll('.chapter'), {
            className: 'sr-fade-up',
            individual: true
        });
        document.querySelectorAll('.cv-list').forEach(list => {
            window.ScrollReveal.FadeUp(list.querySelectorAll('.cv-card'), {
                className: 'sr-fade-up',
                stagger: 90,
                trigger: list
            });
        });
        const extrasEl = document.getElementById('cv-extras');
        if (extrasEl) {
            window.ScrollReveal.FadeUp(extrasEl.querySelectorAll('.cv-extra-card'), {
                className: 'sr-fade-up',
                stagger: 90,
                trigger: extrasEl
            });
        }
    }

    const cvExtrasEl = document.getElementById('cv-extras');
    if (cvExtrasEl && 'IntersectionObserver' in window) {
        const langIo = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                cvExtrasEl.classList.add('is-visible');
                langIo.disconnect();
            });
        }, { threshold: 0.2 });
        langIo.observe(cvExtrasEl);
    } else if (cvExtrasEl) {
        cvExtrasEl.classList.add('is-visible');
    }
})();
