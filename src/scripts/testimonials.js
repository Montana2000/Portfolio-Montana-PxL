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

    const coverflow = document.getElementById('testi-coverflow');
    const deck = document.getElementById('testi-deck');
    const copyEl = document.getElementById('testi-copy');
    const dotsEl = document.getElementById('testi-dots');
    const prevBtn = document.getElementById('testi-prev');
    const nextBtn = document.getElementById('testi-next');

    if (!deck || !copyEl) return;

    let current = 0;
    let autoplayTimer = 0;
    let isPaused = false;
    const AUTOPLAY_MS = 6500;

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
        slides.forEach(slide => {
            slide.addEventListener('click', () => {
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

        if (prevBtn) {
            prevBtn.hidden = false;
            prevBtn.addEventListener('click', () => {
                goTo(current - 1);
                resetAutoplay();
            });
        }

        if (nextBtn) {
            nextBtn.hidden = false;
            nextBtn.addEventListener('click', () => {
                goTo(current + 1);
                resetAutoplay();
            });
        }

        sec.addEventListener('mouseenter', () => {
            isPaused = true;
            if (autoplayTimer) {
                clearInterval(autoplayTimer);
                autoplayTimer = 0;
            }
        });

        sec.addEventListener('mouseleave', () => {
            isPaused = false;
            resetAutoplay();
        });

        // Navigation clavier & swipe tactile fluide
        let touchStartX = 0;
        if (coverflow) {
            coverflow.addEventListener('touchstart', e => {
                touchStartX = e.changedTouches?.[0]?.clientX || 0;
            }, { passive: true });
            coverflow.addEventListener('touchend', e => {
                const dx = (e.changedTouches?.[0]?.clientX || 0) - touchStartX;
                if (Math.abs(dx) > 42) {
                    goTo(dx < 0 ? current + 1 : current - 1);
                    resetAutoplay();
                }
            }, { passive: true });
        }
    } else {
        if (prevBtn) prevBtn.hidden = true;
        if (nextBtn) nextBtn.hidden = true;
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
