(() => {
    const items = Array.isArray(window.PORTFOLIO_TESTIMONIALS)
        ? window.PORTFOLIO_TESTIMONIALS.filter(t => t && t.message && t.name)
        : [];

    const sec = document.getElementById('temoignages');
    if (!sec) return;

    const contactLbl = document.querySelector('#contact .lbl');

    if (!items.length) {
        sec.hidden = true;
        if (contactLbl) contactLbl.textContent = '06 / CONTACT';
        return;
    }

    sec.hidden = false;
    if (contactLbl) contactLbl.textContent = '07 / CONTACT';

    const esc = str => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const initialsOf = name => String(name || '?')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(w => w[0]?.toUpperCase() || '')
        .join('');

    const deck = document.getElementById('testi-deck');
    const copyEl = document.getElementById('testi-copy');
    const dotsEl = document.getElementById('testi-dots');

    if (!deck || !copyEl) return;

    let current = 0;
    let autoplayTimer = 0;
    let isPaused = false;
    let suppressNextClick = false;
    const AUTOPLAY_MS = 5000;

    // Création des cartes portraits pures (aucun texte ni badge sur la photo)
    deck.innerHTML = items.map((item, idx) => {
        const media = item.photo
            ? `<img src="${esc(item.photo)}" alt="${esc(item.name)}" style="object-position:${esc(item.photoPos || '50% 18%')}" loading="eager" decoding="async" draggable="false">`
            : `<div class="testi-fallback" aria-hidden="true">${esc(initialsOf(item.name))}</div>`;

        return `
            <button type="button" class="testi-slide" data-slide-idx="${idx}" aria-label="Afficher le témoignage de ${esc(item.name)}">
                ${media}
            </button>
        `;
    }).join('');

    const slides = [...deck.querySelectorAll('.testi-slide')];

    // Calcule la distance circulaire relative (-2, -1, 0, +1, +2)
    const getOffset = (idx, activeIdx, total) => {
        let diff = idx - activeIdx;
        const half = Math.floor(total / 2);
        if (diff > half) diff -= total;
        if (diff < -half) diff += total;
        return diff;
    };

    const syncSlides = () => {
        const total = items.length;
        slides.forEach((slide, idx) => {
            const offset = getOffset(idx, current, total);
            const abs = Math.abs(offset);
            const isActive = offset === 0;
            const visible = abs <= 2;

            slide.dataset.offset = String(offset);
            slide.classList.toggle('is-active', isActive);
            slide.classList.toggle('is-hidden', !visible);
            slide.setAttribute('aria-pressed', String(isActive));
            slide.tabIndex = visible ? 0 : -1;
        });
    };

    const renderCopy = () => {
        const item = items[current];
        const roleLine = [item.role, item.organization].filter(Boolean).map(esc).join(' · ');

        copyEl.innerHTML = `
            <div class="testi-copy-inner">
                <blockquote class="testi-quote">« ${esc(item.message)} »</blockquote>
                <div class="testi-author">
                    <strong>${esc(item.name)}</strong>
                    ${roleLine ? `<span>${roleLine}</span>` : ''}
                </div>
            </div>
        `;
    };

    const syncDots = () => {
        if (!dotsEl) return;
        dotsEl.querySelectorAll('.testi-dot').forEach((dot, idx) => {
            const active = idx === current;
            dot.classList.toggle('on', active);
            dot.setAttribute('aria-selected', String(active));
        });
    };

    const goTo = nextIdx => {
        const total = items.length;
        const normalized = ((nextIdx % total) + total) % total;
        if (normalized === current && copyEl.children.length) return;
        current = normalized;
        syncSlides();
        renderCopy();
        syncDots();
    };

    const resetAutoplay = () => {
        if (autoplayTimer) {
            clearInterval(autoplayTimer);
            autoplayTimer = 0;
        }
        if (items.length <= 1 || isPaused) return;
        autoplayTimer = setInterval(() => {
            goTo(current + 1);
        }, AUTOPLAY_MS);
    };

    if (items.length > 1) {
        deck.classList.add('is-interactive');

        slides.forEach(slide => {
            slide.addEventListener('click', e => {
                if (suppressNextClick) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                const idx = Number(slide.dataset.slideIdx);
                if (idx !== current) {
                    goTo(idx);
                    resetAutoplay();
                }
            });
        });

        if (dotsEl) {
            dotsEl.hidden = false;
            dotsEl.innerHTML = items.map((item, idx) => `
                <button type="button" class="testi-dot${idx === 0 ? ' on' : ''}" role="tab" aria-selected="${idx === 0}" aria-label="Témoignage de ${esc(item.name)}" data-dot-idx="${idx}"></button>
            `).join('');

            dotsEl.querySelectorAll('[data-dot-idx]').forEach(dot => {
                dot.addEventListener('click', () => {
                    goTo(Number(dot.dataset.dotIdx));
                    resetAutoplay();
                });
            });
        }

        // Balayage fluide au curseur (glisser-déposer souris + tactile)
        let pointerActive = false;
        let pointerId = null;
        let startX = 0;
        let startY = 0;
        let lastX = 0;
        let dragStarted = false;

        const finishDrag = dx => {
            deck.classList.remove('is-dragging');
            deck.style.setProperty('--drag-x', '0px');
            if (dragStarted && Math.abs(dx) >= 36) {
                goTo(dx < 0 ? current + 1 : current - 1);
                resetAutoplay();
            }
            if (dragStarted) {
                suppressNextClick = true;
                setTimeout(() => {
                    suppressNextClick = false;
                }, 60);
            }
            pointerActive = false;
            pointerId = null;
            dragStarted = false;
        };

        deck.addEventListener('pointerdown', e => {
            if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
            pointerActive = true;
            pointerId = e.pointerId;
            startX = e.clientX;
            startY = e.clientY;
            lastX = e.clientX;
            dragStarted = false;
        });

        deck.addEventListener('pointermove', e => {
            if (!pointerActive || e.pointerId !== pointerId) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            lastX = e.clientX;

            if (!dragStarted) {
                if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10 && e.pointerType !== 'mouse') {
                    pointerActive = false;
                    return;
                }
                if (Math.abs(dx) > 6) {
                    dragStarted = true;
                    deck.classList.add('is-dragging');
                    try { deck.setPointerCapture(pointerId); } catch {}
                } else {
                    return;
                }
            }

            // Résistance douce pour un ressenti fluide
            const clamped = Math.max(-165, Math.min(165, dx * 0.78));
            deck.style.setProperty('--drag-x', `${clamped.toFixed(1)}px`);
        });

        const onPointerEnd = e => {
            if (!pointerActive || e.pointerId !== pointerId) return;
            const dx = (Number.isFinite(e.clientX) ? e.clientX : lastX) - startX;
            if (dragStarted) {
                try { deck.releasePointerCapture(pointerId); } catch {}
            }
            finishDrag(dx);
        };

        deck.addEventListener('pointerup', onPointerEnd);
        deck.addEventListener('pointercancel', () => finishDrag(0));

        // Balayage horizontal au trackpad / molette horizontale
        let wheelCooldown = 0;
        deck.addEventListener('wheel', e => {
            if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 24) return;
            e.preventDefault();
            const now = Date.now();
            if (now - wheelCooldown < 480) return;
            wheelCooldown = now;
            goTo(e.deltaX > 0 ? current + 1 : current - 1);
            resetAutoplay();
        }, { passive: false });

        // Navigation clavier gauche / droite dans la section
        sec.addEventListener('keydown', e => {
            if (e.key === 'ArrowLeft') {
                goTo(current - 1);
                resetAutoplay();
            } else if (e.key === 'ArrowRight') {
                goTo(current + 1);
                resetAutoplay();
            }
        });

        // Pause longue pour lire tant que le curseur souris reste sur une carte ou sur le message
        const hoveredTargets = new Set();
        let touchPauseTimer = 0;

        const updatePauseState = () => {
            isPaused = hoveredTargets.size > 0 || touchPauseTimer !== 0;
            if (isPaused) {
                if (autoplayTimer) {
                    clearInterval(autoplayTimer);
                    autoplayTimer = 0;
                }
            } else {
                resetAutoplay();
            }
        };

        const bindHoverTarget = el => {
            el.addEventListener('pointerenter', e => {
                if (e.pointerType && e.pointerType !== 'mouse') return;
                hoveredTargets.add(el);
                updatePauseState();
            });
            el.addEventListener('pointerleave', e => {
                if (e.pointerType && e.pointerType !== 'mouse') return;
                hoveredTargets.delete(el);
                updatePauseState();
            });
        };

        slides.forEach(bindHoverTarget);
        bindHoverTarget(copyEl);

        // Sur mobile/tactile : met en pause 12s le temps de la lecture si le visiteur touche la carte ou le texte
        const holdForTouchRead = () => {
            if (touchPauseTimer) clearTimeout(touchPauseTimer);
            touchPauseTimer = setTimeout(() => {
                touchPauseTimer = 0;
                updatePauseState();
            }, 12000);
            updatePauseState();
        };
        copyEl.addEventListener('touchstart', holdForTouchRead, { passive: true });
        deck.addEventListener('touchstart', holdForTouchRead, { passive: true });
    } else {
        if (dotsEl) dotsEl.hidden = true;
    }

    syncSlides();
    renderCopy();
    syncDots();
    resetAutoplay();

    if (window.ScrollReveal && typeof window.ScrollReveal.refresh === 'function') {
        window.ScrollReveal.refresh(sec);
    }
})();
