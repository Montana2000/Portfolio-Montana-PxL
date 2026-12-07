/**
 * Moteur d'animations Scroll Reveal réutilisable (Vanilla JS + CSS + IntersectionObserver).
 * Composants / hooks exportés via window.ScrollReveal :
 * - RevealText   : découpe les titres en mots avec blur word reveal
 * - FadeUp       : apparition progressive d'éléments ou de groupes avec stagger
 * - CountUp      : compteur numérique easeOutCubic avec tabular-nums
 * - NavPill      : indicateur actif glissant dans la barre de navigation
 * - BackToTop    : bouton de retour en haut après 400px de scroll
 */
(() => {
    const C = window.SCROLL_REVEAL_CONSTANTS;
    if (!C) return;

    const prefersReducedMotion = () =>
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /**
     * Gère will-change uniquement pendant la durée de l'animation pour préserver les perfs GPU.
     */
    const scheduleCleanup = (el, delayMs, durationMs, onDone) => {
        el.classList.add('sr-animating');
        const total = Math.max(0, (delayMs || 0) + (durationMs || 800)) + 80;
        window.setTimeout(() => {
            el.classList.remove('sr-animating');
            if (typeof onDone === 'function') onDone();
        }, total);
    };

    /**
     * Crée un IntersectionObserver à déclenchement unique (une seule fois par élément).
     */
    const observeOnce = (target, observerOpts, onEnter) => {
        if (!target) return;
        if (!('IntersectionObserver' in window)) {
            onEnter(target);
            return;
        }
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                io.unobserve(entry.target);
                io.disconnect();
                onEnter(entry.target);
            });
        }, observerOpts);
        io.observe(target);
    };

    // ------------------------------------------------------------------------
    // Composant <RevealText> : découpage en mots + blur word reveal
    // ------------------------------------------------------------------------
    function RevealText(el, opts = {}) {
        if (!el || el.dataset.srSplit === '1') return { wordCount: 0, totalMs: 0 };
        if (el.closest('[hidden]')) return { wordCount: 0, totalMs: 0 };

        const fullText = el.textContent.replace(/\s+/g, ' ').trim();
        if (!fullText) return { wordCount: 0, totalMs: 0 };

        el.dataset.srSplit = '1';
        el.setAttribute('aria-label', fullText);
        // Évite un double masquage avec l'ancienne classe .rv
        el.classList.remove('rv');
        el.classList.add('in');

        const baseDelay = Number(opts.baseDelay) || 0;
        if (baseDelay) {
            el.style.setProperty('--sr-base-delay', `${baseDelay}ms`);
        }

        let wordIndex = 0;

        // Parcourt les nœuds en préservant les balises internes (<em>, etc.) et les espaces
        const splitNode = node => {
            if (node.nodeType === Node.TEXT_NODE) {
                const parts = node.nodeValue.split(/(\s+)/);
                const frag = document.createDocumentFragment();
                parts.forEach(part => {
                    if (!part) return;
                    if (/^\s+$/.test(part)) {
                        frag.appendChild(document.createTextNode(part));
                    } else {
                        const span = document.createElement('span');
                        span.className = 'sr-word';
                        span.setAttribute('aria-hidden', 'true');
                        span.style.setProperty('--sr-i', String(wordIndex++));
                        span.textContent = part;
                        frag.appendChild(span);
                    }
                });
                return frag;
            }
            if (node.nodeType === Node.ELEMENT_NODE) {
                const clone = node.cloneNode(false);
                Array.from(node.childNodes).forEach(child => {
                    clone.appendChild(splitNode(child));
                });
                return clone;
            }
            return node.cloneNode(true);
        };

        const rebuilt = document.createDocumentFragment();
        Array.from(el.childNodes).forEach(child => {
            rebuilt.appendChild(splitNode(child));
        });
        el.textContent = '';
        el.appendChild(rebuilt);

        const totalMs =
            baseDelay +
            Math.max(0, wordIndex - 1) * C.STAGGERS.word +
            C.DURATIONS.wordReveal;

        const play = () => {
            if (el.dataset.srPlayed === '1') return;
            el.dataset.srPlayed = '1';
            el.classList.add('sr-animating');
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    el.classList.add('sr-title-in');
                });
            });
            window.setTimeout(() => {
                el.classList.remove('sr-animating');
            }, totalMs + 100);
        };

        if (opts.immediate) {
            play();
        } else {
            observeOnce(el, opts.observer || C.OBSERVERS.titles, play);
        }

        return { wordCount: wordIndex, totalMs };
    }

    // ------------------------------------------------------------------------
    // Composant <FadeUp> : bloc isolé, groupe avec stagger, pastilles, CTA, cartes
    // ------------------------------------------------------------------------
    function FadeUp(elOrList, opts = {}) {
        const items = Array.isArray(elOrList)
            ? elOrList
            : (elOrList instanceof NodeList || HTMLCollection.prototype.isPrototypeOf(elOrList)
                ? Array.from(elOrList)
                : (elOrList ? [elOrList] : []));

        const targets = items.filter(el => el && el.dataset.srFadeBound !== '1' && !el.closest('[hidden]'));
        if (!targets.length) return;

        const className = opts.className || 'sr-fade-up';
        const stagger = Number.isFinite(opts.stagger) ? opts.stagger : C.STAGGERS.group;
        const baseDelay = Number(opts.baseDelay) || 0;
        const duration = Number(opts.duration) || C.DURATIONS.groupFadeUp;
        const observerOpts = opts.observer || C.OBSERVERS.groups;

        targets.forEach((el, idx) => {
            el.dataset.srFadeBound = '1';
            el.classList.remove('rv');
            el.classList.add('in', className);
            const delay = baseDelay + idx * stagger;
            if (delay > 0) {
                el.style.setProperty('--sr-delay', `${delay}ms`);
            }
        });

        const revealItem = (el, delay) => {
            if (el.dataset.srRevealed === '1') return;
            el.dataset.srRevealed = '1';
            scheduleCleanup(el, delay, duration, opts.onComplete ? () => opts.onComplete(el) : null);
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    el.classList.add('sr-in');
                });
            });
        };

        if (opts.immediate) {
            targets.forEach((el, idx) => revealItem(el, baseDelay + idx * stagger));
            return;
        }

        if (opts.individual) {
            targets.forEach(el => {
                observeOnce(el, observerOpts, () => revealItem(el, baseDelay));
            });
        } else {
            const triggerEl = opts.trigger || targets[0].parentElement || targets[0];
            observeOnce(triggerEl, observerOpts, () => {
                targets.forEach((el, idx) => revealItem(el, baseDelay + idx * stagger));
            });
        }
    }

    // ------------------------------------------------------------------------
    // Composant <CountUp> : animation de 0 à valeur cible (easeOutCubic)
    // ------------------------------------------------------------------------
    function CountUp(el, opts = {}) {
        if (!el || el.dataset.srCountBound === '1') return;

        const rawTarget = opts.target ?? el.dataset.countTarget ?? el.textContent;
        const parsed = parseFloat(String(rawTarget).replace(/[^\d.-]/g, ''));
        if (!Number.isFinite(parsed)) return;

        el.dataset.srCountBound = '1';
        el.classList.add('sr-count');

        const prefix = opts.prefix ?? el.dataset.countPrefix ?? '';
        const suffix = opts.suffix ?? el.dataset.countSuffix ?? '';
        const pad = Number(opts.pad ?? el.dataset.countPad ?? 0) || 0;
        const decimals = Number(opts.decimals ?? 0) || 0;
        const duration = Number(opts.duration) || C.DURATIONS.countUp;

        const format = val => {
            const numStr = decimals > 0
                ? val.toFixed(decimals)
                : String(Math.round(val));
            const padded = pad > 0 ? numStr.padStart(pad, '0') : numStr;
            return `${prefix}${padded}${suffix}`;
        };

        if (prefersReducedMotion()) {
            el.textContent = format(parsed);
            return;
        }

        el.textContent = format(0);

        const startAnimation = () => {
            if (el.dataset.srCountPlayed === '1') return;
            el.dataset.srCountPlayed = '1';
            const start = performance.now();

            const tick = now => {
                const elapsed = now - start;
                const progress = Math.min(elapsed / duration, 1);
                const eased = C.EASINGS.easeOutCubic(progress);
                el.textContent = format(parsed * eased);
                if (progress < 1) {
                    requestAnimationFrame(tick);
                } else {
                    el.textContent = format(parsed);
                }
            };

            requestAnimationFrame(tick);
        };

        observeOnce(el, opts.observer || C.OBSERVERS.counters, startAnimation);
    }

    /**
     * Transforme automatiquement le premier nombre d'un élément texte en CountUp
     * tout en conservant intacts préfixes et suffixes.
     */
    function wrapFirstNumberForCountUp(el, opts = {}) {
        if (!el || el.dataset.srWrappedCount === '1') return;
        const text = el.textContent;
        const match = text.match(/^(.*?)(\d+(?:[.,]\d+)?)(.*)$/);
        if (!match) return;

        const [, before, numStr, after] = match;
        const numeric = parseFloat(numStr.replace(',', '.'));
        if (!Number.isFinite(numeric)) return;

        el.dataset.srWrappedCount = '1';
        const pad = /^0\d+$/.test(numStr) ? numStr.length : 0;

        el.textContent = '';
        if (before) el.appendChild(document.createTextNode(before));
        const span = document.createElement('span');
        span.className = 'sr-count';
        span.textContent = numStr;
        el.appendChild(span);
        if (after) el.appendChild(document.createTextNode(after));

        CountUp(span, { target: numeric, pad, ...opts });
    }

    // ------------------------------------------------------------------------
    // Navbar sticky + indicateur actif glissant (.nav-indicator)
    // ------------------------------------------------------------------------
    function NavPill(navEl) {
        if (!navEl || navEl.dataset.srNavBound === '1') return;
        navEl.dataset.srNavBound = '1';
        navEl.classList.add('has-pill');

        const indicator = document.createElement('span');
        indicator.className = 'nav-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        navEl.insertBefore(indicator, navEl.firstChild);

        const moveToActive = () => {
            if (window.innerWidth <= 900) {
                indicator.style.opacity = '0';
                return;
            }
            const active = navEl.querySelector(':scope > a.on') || navEl.querySelector(':scope > a');
            if (!active) {
                indicator.style.opacity = '0';
                return;
            }
            const x = active.offsetLeft;
            const w = active.offsetWidth;
            indicator.style.width = `${w}px`;
            indicator.style.transform = `translate3d(${x}px, 0, 0)`;
            indicator.style.opacity = '1';
        };

        // Suit les changements de classe .on posés par le scroll-spy
        const mo = new MutationObserver(() => requestAnimationFrame(moveToActive));
        mo.observe(navEl, { attributes: true, subtree: true, attributeFilter: ['class'] });

        navEl.querySelectorAll(':scope > a').forEach(link => {
            link.addEventListener('click', () => {
                navEl.querySelectorAll(':scope > a').forEach(a => a.classList.remove('on'));
                link.classList.add('on');
                requestAnimationFrame(moveToActive);
            });
        });

        window.addEventListener('resize', moveToActive, { passive: true });
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(moveToActive);
        }
        requestAnimationFrame(moveToActive);
    }

    // ------------------------------------------------------------------------
    // Bouton "Retour en haut" après 400px de scroll
    // ------------------------------------------------------------------------
    function BackToTop() {
        if (document.getElementById('sr-btt')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'sr-btt';
        btn.className = 'sr-btt';
        btn.setAttribute('aria-label', 'Retour en haut de la page');
        btn.title = 'Retour en haut';
        btn.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>' +
            '</svg>';

        document.body.appendChild(btn);

        const update = () => {
            btn.classList.toggle('visible', window.scrollY >= C.UI.backToTopOffset);
        };

        window.addEventListener('scroll', update, { passive: true });
        btn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: prefersReducedMotion() ? 'auto' : 'smooth'
            });
        });

        update();
    }

    // ------------------------------------------------------------------------
    // Application automatique sur les éléments existants de chaque page
    // ------------------------------------------------------------------------
    function bindHeroSequence() {
        const hero = document.querySelector('.hero');
        if (!hero || hero.dataset.srHeroBound === '1') return;
        hero.dataset.srHeroBound = '1';

        const heroTitle = hero.querySelector('h1');
        const { totalMs } = RevealText(heroTitle, { immediate: true });

        // Démarre 0.5s après la fin du titre, puis +0.15s entre chaque élément
        const sub = hero.querySelector('.sub, p');
        const btns = hero.querySelector('.btns');
        const socialOrLogos = hero.querySelector('.avail, .hero-logos');

        let cursorDelay = totalMs + C.STAGGERS.heroAfterTitle;

        if (sub) {
            FadeUp(sub, {
                className: 'sr-hero-seq',
                immediate: true,
                baseDelay: cursorDelay,
                duration: C.DURATIONS.heroFade
            });
            cursorDelay += C.STAGGERS.heroStep;
        }

        if (btns) {
            FadeUp(btns, {
                className: 'sr-hero-seq',
                immediate: true,
                baseDelay: cursorDelay,
                duration: C.DURATIONS.heroFade
            });
            cursorDelay += C.STAGGERS.heroStep;
        }

        if (socialOrLogos) {
            FadeUp(socialOrLogos, {
                className: 'sr-hero-seq',
                immediate: true,
                baseDelay: cursorDelay,
                duration: C.DURATIONS.heroFade
            });
        }
    }

    function bindPageElements(root = document) {
        // 1. Titres (h1, h2) et grande phrase d'accroche (.tag) hors modales cachées
        root.querySelectorAll('h1, h2, footer .tag').forEach(heading => {
            if (heading.closest('.hero') || heading.closest('[hidden]')) return;
            const isAboveFoldHead = Boolean(heading.closest('.arch-head'));
            RevealText(heading, { immediate: isAboveFoldHead });
        });

        // 2. Étiquettes de section (.lbl)
        root.querySelectorAll('.lbl').forEach(lbl => {
            if (lbl.closest('[hidden]')) return;
            FadeUp(lbl, {
                className: 'sr-fade-up',
                stagger: 0,
                observer: C.OBSERVERS.groups
            });
        });

        // 3. Pastilles / filtres / badges (scale 0.95 -> 1, stagger 0.12s)
        root.querySelectorAll('.pillrow, #arch-pills, .proj-top-pills, .proj-tags').forEach(group => {
            if (group.closest('[hidden]')) return;
            const items = Array.from(group.children);
            FadeUp(items, {
                className: 'sr-pill',
                stagger: C.STAGGERS.pill,
                duration: C.DURATIONS.pillReveal,
                observer: C.OBSERVERS.groups,
                trigger: group
            });
        });

        // 4. Cartes projets (entrée individuelle 60px + image scale 1.08 -> 1 sur 1.2s)
        const cards = Array.from(root.querySelectorAll('.card')).filter(c => !c.closest('[hidden]'));
        if (cards.length) {
            FadeUp(cards, {
                className: 'sr-card',
                individual: true,
                duration: C.DURATIONS.cardImage,
                observer: C.OBSERVERS.cards,
                onComplete: card => card.classList.add('sr-settled')
            });
        }

        // 5. Groupes d'éléments (stagger 0.1s, threshold 0.2)
        const groups = [
            '.exp > article',
            '.steps > div',
            '.stats-grid > .stat-item',
            '.faq > button',
            '#contact aside .info',
            'footer .fg > div',
            '.proj-pager > a'
        ];
        groups.forEach(selector => {
            const nodes = Array.from(root.querySelectorAll(selector)).filter(n => !n.closest('[hidden]'));
            if (!nodes.length) return;
            FadeUp(nodes, {
                className: 'sr-fade-up',
                stagger: C.STAGGERS.group,
                duration: C.DURATIONS.groupFadeUp,
                observer: C.OBSERVERS.groups,
                trigger: nodes[0].parentElement
            });
        });

        // Blocs À propos, Contact, Contrôles archive et Marquee
        const singleBlocks = [
            '#apropos .badge-stage',
            '#apropos .about > div:last-child p',
            '#apropos .about-actions',
            '#projets .btn.w',
            '.tools-sec .marquee',
            '#contact form',
            '.arch-tools',
            '.folder-stage',
            '.proj-details .proj-details-sub',
            '.proj-details .proj-desc'
        ];
        singleBlocks.forEach(selector => {
            const nodes = Array.from(root.querySelectorAll(selector)).filter(n => !n.closest('[hidden]'));
            if (!nodes.length) return;
            FadeUp(nodes, {
                className: 'sr-fade-up',
                stagger: C.STAGGERS.group,
                duration: C.DURATIONS.groupFadeUp,
                observer: C.OBSERVERS.groups
            });
        });

        // 6. Bannières d'appel à l'action (fade-up + scale 0.97 -> 1 sur 0.8s)
        root.querySelectorAll('.cta .wrap, .arch-cta, .proj-cta').forEach(cta => {
            if (cta.closest('[hidden]')) return;
            FadeUp(cta, {
                className: 'sr-cta',
                duration: C.DURATIONS.ctaReveal,
                observer: C.OBSERVERS.groups
            });
        });

        // 7. Compteurs animés (chiffres clés, stats, numéros d'étapes, totaux projets)
        root.querySelectorAll('[data-count-target]').forEach(el => CountUp(el));
        root.querySelectorAll('.exp b, .steps b, .cat-num, .cat-count, .folder-year-wrap strong').forEach(el => {
            wrapFirstNumberForCountUp(el);
        });
        const allProjectsBtn = root.querySelector('#all-projects-btn');
        if (allProjectsBtn) wrapFirstNumberForCountUp(allProjectsBtn);
        const archSummary = root.querySelector('#arch-summary');
        if (archSummary) wrapFirstNumberForCountUp(archSummary);
    }

    function bindAntiZoom() {
        const prevent = e => e.preventDefault();
        document.addEventListener('gesturestart', prevent, { passive: false });
        document.addEventListener('gesturechange', prevent, { passive: false });
        document.addEventListener('gestureend', prevent, { passive: false });
        document.addEventListener('touchmove', e => {
            if (e.touches && e.touches.length > 1) e.preventDefault();
        }, { passive: false });
    }

    function init() {
        bindAntiZoom();
        bindHeroSequence();
        bindPageElements(document);
        NavPill(document.getElementById('nav') || document.querySelector('header nav.cap'));
        BackToTop();
    }

    window.ScrollReveal = {
        RevealText,
        FadeUp,
        CountUp,
        NavPill,
        BackToTop,
        refresh: bindPageElements
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
