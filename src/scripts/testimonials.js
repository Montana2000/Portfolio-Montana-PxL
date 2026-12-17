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

    grid.innerHTML = items.map((item, idx) => {
        const roleLine = [item.role, item.organization].filter(Boolean).map(esc).join(' · ');
        const avatarHtml = item.photo
            ? `<img src="${esc(item.photo)}" alt="${esc(item.name)}" style="object-position:${esc(item.photoPos || '50% 16%')}" loading="lazy" decoding="async">`
            : `<div class="testi-fallback" aria-hidden="true">${esc(initialsOf(item.name))}</div>`;

        return `
            <article class="testi-card" data-testi-idx="${idx}" style="--ti:${idx}">
                <span class="testi-card-sheen" aria-hidden="true"></span>
                <div class="testi-avatar">${avatarHtml}</div>
                <div class="testi-identity">
                    <h3>${esc(item.name)}</h3>
                    ${roleLine ? `<p class="testi-role">${roleLine}</p>` : ''}
                </div>
                <blockquote class="testi-msg">${esc(item.message)}</blockquote>
            </article>
        `;
    }).join('');

    const cards = [...grid.querySelectorAll('.testi-card')];
    let activeIdx = Math.min(1, cards.length - 1);
    let hoverIdx = -1;
    let cycleTimer = 0;
    const CYCLE_MS = 5000;

    const syncHighlight = () => {
        const targetIdx = hoverIdx >= 0 ? hoverIdx : activeIdx;
        cards.forEach((card, idx) => {
            const on = idx === targetIdx;
            card.classList.toggle('is-active', on);
            if (!on && hoverIdx < 0) {
                card.style.removeProperty('--mx');
                card.style.removeProperty('--my');
            }
        });
    };

    const startCycle = () => {
        if (cycleTimer) {
            clearInterval(cycleTimer);
            cycleTimer = 0;
        }
        if (cards.length <= 1 || hoverIdx >= 0) return;
        cycleTimer = setInterval(() => {
            activeIdx = (activeIdx + 1) % cards.length;
            syncHighlight();
        }, CYCLE_MS);
    };

    // Suivi fluide du curseur + pause de lecture quand la souris reste sur une carte
    cards.forEach((card, idx) => {
        card.addEventListener('pointerenter', e => {
            if (e.pointerType && e.pointerType !== 'mouse') return;
            hoverIdx = idx;
            activeIdx = idx;
            if (cycleTimer) {
                clearInterval(cycleTimer);
                cycleTimer = 0;
            }
            syncHighlight();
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
            if (hoverIdx === idx) {
                hoverIdx = -1;
                syncHighlight();
                startCycle();
            }
        });
    });

    // Points indicateurs synchronisés au scroll horizontal sur mobile
    if (dotsEl && cards.length > 1) {
        dotsEl.hidden = false;
        dotsEl.innerHTML = cards.map((_, idx) => `
            <button type="button" class="testi-dot${idx === 0 ? ' on' : ''}" aria-label="Voir le témoignage ${idx + 1}" data-dot-idx="${idx}"></button>
        `).join('');

        const dots = [...dotsEl.querySelectorAll('.testi-dot')];
        dots.forEach(dot => {
            dot.addEventListener('click', () => {
                const idx = Number(dot.dataset.dotIdx);
                const card = cards[idx];
                if (card) {
                    grid.scrollTo({
                        left: card.offsetLeft - grid.offsetLeft,
                        behavior: 'smooth'
                    });
                }
            });
        });

        let scrollRaf = 0;
        grid.addEventListener('scroll', () => {
            if (scrollRaf) cancelAnimationFrame(scrollRaf);
            scrollRaf = requestAnimationFrame(() => {
                const center = grid.scrollLeft + grid.clientWidth / 2;
                let closest = 0;
                let minDist = Infinity;
                cards.forEach((c, idx) => {
                    const cardCenter = (c.offsetLeft - grid.offsetLeft) + c.offsetWidth / 2;
                    const dist = Math.abs(cardCenter - center);
                    if (dist < minDist) {
                        minDist = dist;
                        closest = idx;
                    }
                });
                dots.forEach((d, idx) => d.classList.toggle('on', idx === closest));
            });
        }, { passive: true });
    }

    syncHighlight();
    startCycle();

    if ('IntersectionObserver' in window) {
        const cardObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-in');
                    cardObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.14 });
        cards.forEach(c => cardObserver.observe(c));
    } else {
        cards.forEach(c => c.classList.add('is-in'));
    }

    if (window.ScrollReveal && typeof window.ScrollReveal.refresh === 'function') {
        window.ScrollReveal.refresh(sec);
    }
})();
