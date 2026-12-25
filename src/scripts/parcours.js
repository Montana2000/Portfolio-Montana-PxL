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
    // Médiathèque en éventail (GSAP) & visionneuse plein écran (photos + vidéos)
    // ------------------------------------------------------------------------
    const fanEl = document.getElementById('fan-carousel');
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

    function initFanCarousel() {
        if (!fanEl || !Array.isArray(PARCOURS_MEDIA) || PARCOURS_MEDIA.length === 0) return;

        const STEP_DEG = 14;
        const VISIBLE_LIMIT = 70;
        const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Tri par nom de fichier et détection du type par extension
        const sorted = [...PARCOURS_MEDIA]
            .map((m, origIdx) => {
                const fileName = String(m.src || '').split('/').pop().toLowerCase();
                const isVid = /\.(mp4|webm|mov)$/i.test(fileName);
                return { ...m, origIdx, fileName, type: isVid ? 'video' : 'image' };
            })
            .sort((a, b) => a.fileName.localeCompare(b.fileName, 'fr', { numeric: true }));

        // Répéter la liste si moins de 12 éléments
        const items = [];
        while (items.length < 12) {
            for (let i = 0; i < sorted.length; i++) {
                items.push(sorted[i]);
            }
        }

        const totalSpan = items.length * STEP_DEG;
        const stage = document.createElement('div');
        stage.className = 'fan-stage';
        fanEl.innerHTML = '';
        fanEl.appendChild(stage);

        const state = { rotation: 0, blur: 0 };
        const mounted = new Map(); // slotIndex -> { el, video }
        let isHovered = false;
        let isDragging = false;
        let dragStartX = 0;
        let dragStartRot = 0;
        let dragMoved = false;
        let autoTl = null;

        function wrapAngle(deg) {
            let a = ((deg % totalSpan) + totalSpan) % totalSpan;
            if (a > totalSpan / 2) a -= totalSpan;
            return a;
        }

        function createCardElement(item) {
            const card = document.createElement('div');
            card.className = 'fan-card';
            const inner = document.createElement('div');
            inner.className = 'fan-card-inner';
            inner.setAttribute('role', 'button');
            inner.setAttribute('tabindex', '0');
            inner.setAttribute('aria-label', item.caption || 'Voir le média');

            let videoEl = null;
            if (item.type === 'video') {
                videoEl = document.createElement('video');
                videoEl.src = item.src;
                videoEl.muted = true;
                videoEl.loop = true;
                videoEl.playsInline = true;
                videoEl.preload = 'metadata';
                if (!prefersReduced) videoEl.autoplay = true;
                inner.appendChild(videoEl);
            } else {
                const img = document.createElement('img');
                img.src = item.src;
                img.alt = item.caption || '';
                img.loading = 'eager';
                img.decoding = 'async';
                inner.appendChild(img);
            }

            inner.addEventListener('click', () => {
                if (dragMoved) return;
                openLightbox(item.origIdx);
            });
            inner.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openLightbox(item.origIdx);
                }
            });

            card.appendChild(inner);
            return { el: card, video: videoEl };
        }

        function renderFrame() {
            const activeSlots = new Set();

            for (let i = 0; i < items.length; i++) {
                const angle = wrapAngle(i * STEP_DEG + state.rotation);
                if (angle >= -VISIBLE_LIMIT && angle <= VISIBLE_LIMIT) {
                    activeSlots.add(i);
                    let entry = mounted.get(i);
                    if (!entry) {
                        entry = createCardElement(items[i]);
                        mounted.set(i, entry);
                        stage.appendChild(entry.el);
                    }
                    entry.el.style.transform = `rotate(${angle.toFixed(3)}deg)`;
                    entry.el.style.zIndex = String(100 - Math.round(Math.abs(angle)));
                    entry.el.style.filter = state.blur > 0.05 ? `blur(${state.blur.toFixed(2)}px)` : 'none';
                    if (entry.video && !prefersReduced && entry.video.paused) {
                        entry.video.play().catch(() => {});
                    }
                }
            }

            for (const [slotIdx, entry] of mounted.entries()) {
                if (!activeSlots.has(slotIdx)) {
                    if (entry.video && !entry.video.paused) entry.video.pause();
                    entry.el.remove();
                    mounted.delete(slotIdx);
                }
            }
        }

        function startAutoLoop() {
            if (prefersReduced || typeof window.gsap === 'undefined') return;
            if (autoTl) autoTl.kill();
            autoTl = window.gsap.timeline({
                repeat: -1,
                repeatDelay: 2,
                paused: isHovered || isDragging
            });
            autoTl
                .to(state, {
                    rotation: `+=${STEP_DEG}`,
                    duration: 0.7,
                    ease: 'power3.inOut',
                    onUpdate: renderFrame
                }, 0)
                .to(state, {
                    blur: 2,
                    duration: 0.35,
                    ease: 'power2.out'
                }, 0)
                .to(state, {
                    blur: 0,
                    duration: 0.35,
                    ease: 'power2.in'
                }, 0.35);
        }

        fanEl.addEventListener('mouseenter', () => {
            isHovered = true;
            if (autoTl) autoTl.pause();
        });

        fanEl.addEventListener('mouseleave', () => {
            isHovered = false;
            if (autoTl && !isDragging && !prefersReduced) autoTl.resume();
        });

        function onPointerDown(clientX) {
            isDragging = true;
            dragMoved = false;
            dragStartX = clientX;
            dragStartRot = state.rotation;
            fanEl.classList.add('is-dragging');
            if (autoTl) autoTl.pause();
            if (window.gsap) window.gsap.killTweensOf(state);
        }

        function onPointerMove(clientX) {
            if (!isDragging) return;
            const dx = clientX - dragStartX;
            if (Math.abs(dx) > 5) dragMoved = true;
            state.rotation = dragStartRot + dx * 0.18;
            renderFrame();
        }

        function onPointerUp() {
            if (!isDragging) return;
            isDragging = false;
            fanEl.classList.remove('is-dragging');
            const snapped = Math.round(state.rotation / STEP_DEG) * STEP_DEG;
            if (window.gsap) {
                window.gsap.to(state, {
                    rotation: snapped,
                    blur: 0,
                    duration: 0.45,
                    ease: 'power3.out',
                    onUpdate: renderFrame,
                    onComplete: () => {
                        if (!isHovered && !prefersReduced) startAutoLoop();
                    }
                });
            } else {
                state.rotation = snapped;
                renderFrame();
            }
            setTimeout(() => { dragMoved = false; }, 50);
        }

        fanEl.addEventListener('mousedown', (e) => onPointerDown(e.clientX));
        window.addEventListener('mousemove', (e) => onPointerMove(e.clientX));
        window.addEventListener('mouseup', onPointerUp);

        fanEl.addEventListener('touchstart', (e) => {
            if (e.touches[0]) onPointerDown(e.touches[0].clientX);
        }, { passive: true });
        window.addEventListener('touchmove', (e) => {
            if (e.touches[0]) onPointerMove(e.touches[0].clientX);
        }, { passive: true });
        window.addEventListener('touchend', onPointerUp);

        renderFrame();
        startAutoLoop();
    }

    initFanCarousel();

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
