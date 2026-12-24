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

    const grid = document.getElementById('testi-grid');
    const dotsEl = document.getElementById('testi-dots');
    if (!grid) return;

    const renderCardHtml = (item, idx, isClone = false) => {
        const roleLine = [item.role, item.organization].filter(Boolean).map(esc).join(' · ');
        const avatarHtml = item.photo
            ? `<img src="${esc(item.photo)}" alt="${isClone ? '' : esc(item.name)}" style="object-position:${esc(item.photoPos || '50% 16%')}" loading="lazy" decoding="async">`
            : `<div class="testi-fallback" aria-hidden="true">${esc(initialsOf(item.name))}</div>`;

        return `
            <article class="testi-card is-in" data-testi-idx="${idx}"${isClone ? ' aria-hidden="true"' : ''}>
                <span class="testi-card-sheen" aria-hidden="true"></span>
                <div class="testi-left">
                    <span class="testi-qmark" aria-hidden="true">“</span>
                    <blockquote class="testi-msg">« ${esc(item.message)} »</blockquote>
                    <div class="testi-identity">
                        <h3>${esc(item.name)}</h3>
                        ${roleLine ? `<p class="testi-role">${roleLine}</p>` : ''}
                    </div>
                </div>
                <div class="testi-photo">${avatarHtml}</div>
            </article>
        `;
    };

    // Duplication des cartes pour un défilement continu sans coupure
    const renderItems = items.length > 1
        ? [
            ...items.map((item, idx) => renderCardHtml(item, idx, false)),
            ...items.map((item, idx) => renderCardHtml(item, idx, true))
        ]
        : items.map((item, idx) => renderCardHtml(item, idx, false));

    grid.innerHTML = renderItems.join('');

    const cards = [...grid.querySelectorAll('.testi-card')];
    let hoverCard = null;
    let touchPauseTimer = 0;
    let rafId = 0;
    let lastTs = 0;
    let scrollAcc = 0;
    const SPEED_PX_PER_SEC = 42;

    const syncDots = activeIdx => {
        if (!dotsEl) return;
        dotsEl.querySelectorAll('.testi-dot').forEach((d, idx) => {
            d.classList.toggle('on', idx === activeIdx);
        });
    };

    const getLoopWidth = () => {
        if (items.length <= 1) return 0;
        const firstClone = cards[items.length];
        if (!firstClone) return grid.scrollWidth / 2;
        return firstClone.offsetLeft - cards[0].offsetLeft;
    };

    const updateActiveDotFromScroll = () => {
        if (!dotsEl || items.length <= 1) return;
        const gridRect = grid.getBoundingClientRect();
        const center = gridRect.left + gridRect.width / 2;
        let closest = 0;
        let minDist = Infinity;
        cards.forEach((c, idx) => {
            const r = c.getBoundingClientRect();
            const cardCenter = r.left + r.width / 2;
            const dist = Math.abs(cardCenter - center);
            if (dist < minDist) {
                minDist = dist;
                closest = idx % items.length;
            }
        });
        syncDots(closest);
    };

    const tick = ts => {
        if (!lastTs) lastTs = ts;
        const dt = Math.min(64, ts - lastTs);
        lastTs = ts;

        if (items.length > 1 && !hoverCard && touchPauseTimer === 0) {
            scrollAcc += (SPEED_PX_PER_SEC * dt) / 1000;
            if (scrollAcc >= 1) {
                const step = Math.floor(scrollAcc);
                scrollAcc -= step;
                const loopW = getLoopWidth();
                let nextLeft = grid.scrollLeft + step;
                if (loopW > 0 && nextLeft >= loopW) {
                    nextLeft -= loopW;
                }
                grid.scrollLeft = nextLeft;
            }
        }
        rafId = requestAnimationFrame(tick);
    };

    // Pause immédiate dès que le curseur s'arrête sur une carte pour lire tranquillement
    cards.forEach(card => {
        card.addEventListener('pointerenter', e => {
            if (e.pointerType && e.pointerType !== 'mouse') return;
            hoverCard = card;
            card.classList.add('is-active');
        });

        card.addEventListener('pointermove', e => {
            if (e.pointerType && e.pointerType !== 'mouse') return;
            const rect = card.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
            const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
            card.style.setProperty('--mx', `${x.toFixed(1)}%`);
            card.style.setProperty('--my', `${y.toFixed(1)}%`);
        });

        card.addEventListener('pointerleave', e => {
            if (e.pointerType && e.pointerType !== 'mouse') return;
            card.classList.remove('is-active');
            card.style.removeProperty('--mx');
            card.style.removeProperty('--my');
            if (hoverCard === card) {
                hoverCard = null;
                lastTs = 0;
            }
        });
    });

    // Sur mobile/tactile : pause de 10s quand le visiteur touche ou balaye pour lire
    const holdTouchReading = () => {
        if (touchPauseTimer) clearTimeout(touchPauseTimer);
        touchPauseTimer = setTimeout(() => {
            touchPauseTimer = 0;
            lastTs = 0;
        }, 10000);
    };

    grid.addEventListener('touchstart', holdTouchReading, { passive: true });
    grid.addEventListener('scroll', updateActiveDotFromScroll, { passive: true });

    if (dotsEl && items.length > 1) {
        dotsEl.hidden = false;
        dotsEl.innerHTML = items.map((_, idx) => `
            <button type="button" class="testi-dot${idx === 0 ? ' on' : ''}" aria-label="Voir le témoignage ${idx + 1}" data-dot-idx="${idx}"></button>
        `).join('');

        dotsEl.querySelectorAll('.testi-dot').forEach(dot => {
            dot.addEventListener('click', () => {
                const idx = Number(dot.dataset.dotIdx);
                const card = cards[idx];
                if (card) {
                    const targetLeft = Math.max(0, card.offsetLeft - cards[0].offsetLeft);
                    grid.scrollTo({ left: targetLeft, behavior: 'smooth' });
                    syncDots(idx);
                    holdTouchReading();
                }
            });
        });
    }

    if (items.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        grid.scrollLeft = 0;
        syncDots(0);

        if ('IntersectionObserver' in window) {
            const startObserver = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting && !rafId) {
                        lastTs = 0;
                        rafId = requestAnimationFrame(tick);
                        startObserver.disconnect();
                    }
                });
            }, { threshold: 0.18 });
            startObserver.observe(sec);
        } else {
            rafId = requestAnimationFrame(tick);
        }
    }

    if (window.ScrollReveal && typeof window.ScrollReveal.refresh === 'function') {
        window.ScrollReveal.refresh(sec);
    }
})();
