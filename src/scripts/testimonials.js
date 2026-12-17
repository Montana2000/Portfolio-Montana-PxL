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

    const stage = document.getElementById('testi-stage');
    const navWrap = document.getElementById('testi-nav');
    const dock = document.getElementById('testi-dock');
    const countEl = document.getElementById('testi-count');
    const prevBtn = document.getElementById('testi-prev');
    const nextBtn = document.getElementById('testi-next');

    if (!stage) return;

    let current = 0;
    let autoplayTimer = 0;
    let isPaused = false;
    const AUTOPLAY_MS = 7000;

    const pad2 = n => String(n).padStart(2, '0');

    const renderMedia = (item, cls = '') => {
        if (item.photo) {
            const pos = item.photoPos || '50% 20%';
            return `<img class="${cls}" src="${esc(item.photo)}" alt="${esc(item.name)}" style="object-position:${esc(pos)}" loading="lazy" decoding="async">`;
        }
        return `<div class="testi-fallback ${cls}" aria-hidden="true">${esc(initialsOf(item.name))}</div>`;
    };

    const renderCard = (item, dir = 'next') => {
        const metaParts = [item.role, item.organization].filter(Boolean).map(esc).join(' · ');
        const contextBadge = item.context
            ? `<span class="testi-ctx">${esc(item.context)}</span>`
            : '';

        stage.innerHTML = `
            <article class="testi-card testi-enter-${dir}" aria-live="polite">
                <div class="testi-portrait">
                    ${renderMedia(item)}
                    ${contextBadge}
                </div>
                <div class="testi-body">
                    <span class="testi-quote-mark" aria-hidden="true">“</span>
                    <blockquote class="testi-quote">${esc(item.message)}</blockquote>
                    <div class="testi-foot">
                        <div class="testi-author">
                            <strong>${esc(item.name)}</strong>
                            ${metaParts ? `<span>${metaParts}</span>` : ''}
                        </div>
                        ${item.rating ? `<div class="testi-stars" aria-label="${esc(String(item.rating))} sur 5">${'★'.repeat(Math.min(5, Math.max(1, Number(item.rating) || 5)))}</div>` : ''}
                    </div>
                </div>
            </article>
        `;
    };

    const syncDock = () => {
        if (countEl) {
            countEl.textContent = `${pad2(current + 1)} / ${pad2(items.length)}`;
        }
        if (!dock) return;
        dock.querySelectorAll('.testi-chip').forEach((chip, idx) => {
            const active = idx === current;
            chip.classList.toggle('on', active);
            chip.setAttribute('aria-selected', String(active));
            const bar = chip.querySelector('.testi-chip-bar');
            if (bar) {
                bar.style.animation = 'none';
                void bar.offsetWidth;
                if (active && items.length > 1 && !isPaused) {
                    bar.style.animation = `testiProgress ${AUTOPLAY_MS}ms linear forwards`;
                }
            }
        });
    };

    const goTo = (nextIdx, dir) => {
        const normalized = ((nextIdx % items.length) + items.length) % items.length;
        if (normalized === current && stage.children.length) return;
        const direction = dir || (normalized > current ? 'next' : 'prev');
        current = normalized;
        renderCard(items[current], direction);
        syncDock();
    };

    const resetAutoplay = () => {
        if (autoplayTimer) {
            clearInterval(autoplayTimer);
            autoplayTimer = 0;
        }
        if (items.length <= 1 || isPaused) return;
        autoplayTimer = setInterval(() => {
            goTo(current + 1, 'next');
        }, AUTOPLAY_MS);
    };

    if (items.length > 1) {
        if (navWrap) navWrap.hidden = false;
        if (dock) {
            dock.hidden = false;
            dock.innerHTML = items.map((item, idx) => `
                <button type="button" class="testi-chip${idx === 0 ? ' on' : ''}" role="tab" aria-selected="${idx === 0}" data-testi-idx="${idx}">
                    <span class="testi-chip-av">
                        ${renderMedia(item)}
                    </span>
                    <span class="testi-chip-meta">
                        <strong>${esc(item.name)}</strong>
                        ${(item.chipSub || item.organization || item.role) ? `<small>${esc(item.chipSub || item.organization || item.role)}</small>` : ''}
                    </span>
                    <span class="testi-chip-bar" aria-hidden="true"></span>
                </button>
            `).join('');

            dock.querySelectorAll('[data-testi-idx]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const idx = Number(btn.dataset.testiIdx);
                    goTo(idx);
                    resetAutoplay();
                });
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                goTo(current - 1, 'prev');
                resetAutoplay();
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                goTo(current + 1, 'next');
                resetAutoplay();
            });
        }

        sec.addEventListener('mouseenter', () => {
            isPaused = true;
            if (autoplayTimer) {
                clearInterval(autoplayTimer);
                autoplayTimer = 0;
            }
            syncDock();
        });

        sec.addEventListener('mouseleave', () => {
            isPaused = false;
            syncDock();
            resetAutoplay();
        });

        // Swipe tactile mobile sur la carte
        let touchStartX = 0;
        stage.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches?.[0]?.clientX || 0;
        }, { passive: true });
        stage.addEventListener('touchend', e => {
            const dx = (e.changedTouches?.[0]?.clientX || 0) - touchStartX;
            if (Math.abs(dx) > 48) {
                goTo(dx < 0 ? current + 1 : current - 1, dx < 0 ? 'next' : 'prev');
                resetAutoplay();
            }
        }, { passive: true });
    } else {
        if (navWrap) navWrap.hidden = true;
        if (dock) dock.hidden = true;
    }

    renderCard(items[0], 'next');
    syncDock();
    resetAutoplay();

    if (window.ScrollReveal && typeof window.ScrollReveal.refresh === 'function') {
        window.ScrollReveal.refresh(sec);
    }
})();
