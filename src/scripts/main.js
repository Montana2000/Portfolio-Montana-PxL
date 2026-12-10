(() => {
    const esc = str => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    // ------------------------------------------------------------------------
    // Photo de profil dynamique (si modifiée depuis l'Admin)
    // ------------------------------------------------------------------------
    const config = window.PORTFOLIO_CONFIG || {};
    const portraitImg = document.querySelector('#apropos .portrait img');
    if (portraitImg && config.portrait) {
        portraitImg.src = config.portrait;
    }
    if (config.portrait) {
        document.querySelectorAll('.mono-av img').forEach(img => {
            img.src = config.portrait;
        });
    }

    // ------------------------------------------------------------------------
    // Portfolio : rendu des cartes sur l'accueil et filtrage par catégorie
    // ------------------------------------------------------------------------
    const allVisibleProjects = (window.PORTFOLIO_PROJECTS || []).filter(p => !p.hidden);
    const projects = allVisibleProjects.filter(p => p.showOnHome !== false);
    const grid = document.getElementById('pg');
    const allBtn = document.getElementById('all-projects-btn');

    if (allBtn && allVisibleProjects.length) {
        allBtn.textContent = `Voir tous mes projets (${allVisibleProjects.length})`;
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

    if (grid) {
        grid.innerHTML = projects.map((p, idx) => {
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

            const thumbSrc = toThumbUrl(p.cover);
            const fbAttr = thumbSrc !== p.cover ? ` data-fb="${esc(p.cover)}"` : '';
            const eagerAttr = idx < 4 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
            const thumbMedia = p.cover
                ? (hasVideoCover
                    ? `<video src="${esc(p.cover)}" muted loop autoplay playsinline style="${mediaStyle}"></video>`
                    : `<img class="fade-img" src="${esc(thumbSrc)}"${fbAttr} alt="${esc(p.title)}" ${eagerAttr} decoding="async" style="${mediaStyle}">`)
                : `<div style="background:${esc(p.gradient || 'linear-gradient(135deg,#1d2a6b,#4a1f6e)')}"></div>`;

            const badgeHtml = p.badge ? `<span>${esc(p.badge)}</span>` : '';
            const metaLine = [p.subtitle, p.year, p.tagsLabel].filter(Boolean).map(esc).join(' · ');
            const hasDetails = Boolean(
                p.cover
                || p.description
                || (Array.isArray(p.gallery) && p.gallery.length)
            );
            const targetHref = hasDetails && p.id
                ? `./projet.html?id=${encodeURIComponent(p.id)}`
                : (p.href || '#contact');

            return `
                <a class="card rv${p.wide ? ' wide' : ''}" href="${esc(targetHref)}" data-c="${esc(p.category)}">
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
        }).join('');

        hydrateCardImages(grid);

        let activeHomeFilter = 'all';

        const applyHomeFilter = filterVal => {
            activeHomeFilter = filterVal || 'all';
            document.querySelectorAll('.pillrow button').forEach(x => {
                x.classList.toggle('on', x.dataset.f === activeHomeFilter);
            });
            let visibleCount = 0;
            grid.querySelectorAll('.card').forEach(card => {
                const hide = activeHomeFilter !== 'all' && card.dataset.c !== activeHomeFilter;
                card.classList.toggle('hide', hide);
                if (!hide) visibleCount++;
            });
            let emptyHint = document.getElementById('pg-empty-hint');
            if (!visibleCount && activeHomeFilter !== 'all') {
                if (!emptyHint) {
                    emptyHint = document.createElement('p');
                    emptyHint.id = 'pg-empty-hint';
                    emptyHint.style.gridColumn = '1 / -1';
                    grid.appendChild(emptyHint);
                }
                emptyHint.innerHTML = `Aucun projet de cette catégorie n'est épinglé sur l'accueil. <a href="./projets.html?cat=${encodeURIComponent(activeHomeFilter)}" style="color:var(--ac);text-decoration:underline">Voir dans tous les projets →</a>`;
            } else if (emptyHint) {
                emptyHint.remove();
            }
        };

        document.querySelectorAll('.pillrow button').forEach(btn => {
            btn.onclick = () => applyHomeFilter(btn.dataset.f);
        });

        grid.addEventListener('click', e => {
            const card = e.target.closest('a.card[href*="projet.html"]');
            if (!card) return;
            try {
                sessionStorage.setItem('portfolio_return_context', JSON.stringify({
                    page: 'home',
                    href: window.location.pathname + window.location.search,
                    scrollY: Math.round(window.scrollY),
                    filter: activeHomeFilter
                }));
            } catch {}
        });

        try {
            if (sessionStorage.getItem('portfolio_restore_return') === '1') {
                const rawCtx = sessionStorage.getItem('portfolio_return_context');
                const ctx = rawCtx ? JSON.parse(rawCtx) : null;
                if (ctx && ctx.page === 'home') {
                    sessionStorage.removeItem('portfolio_restore_return');
                    if (ctx.filter && ctx.filter !== 'all') {
                        applyHomeFilter(ctx.filter);
                    }
                    const targetY = Math.max(0, Number(ctx.scrollY) || 0);
                    const restoreScroll = () => window.scrollTo({ top: targetY, behavior: 'instant' });
                    requestAnimationFrame(() => {
                        restoreScroll();
                        requestAnimationFrame(restoreScroll);
                    });
                    window.addEventListener('load', restoreScroll, { once: true });
                }
            }
        } catch {}
    }

    // ------------------------------------------------------------------------
    // Header & Menu mobile
    // ------------------------------------------------------------------------
    const hd = document.getElementById('hd');
    const nav = document.getElementById('nav');
    const bg = document.getElementById('bg');

    window.addEventListener('scroll', () => {
        if (hd) hd.classList.toggle('s', window.scrollY > 40);
    }, { passive: true });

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

    // ------------------------------------------------------------------------
    // Thème sombre par défaut / passage en mode clair au choix du visiteur
    // ------------------------------------------------------------------------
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
            try {
                sessionStorage.setItem('theme', next);
            } catch (e) {}
            paintTheme();
        };
    }

    // ------------------------------------------------------------------------
    // Observateurs : lien actif au scroll & animations d'apparition (.rv)
    // ------------------------------------------------------------------------
    const sections = ['accueil', 'apropos', 'expertises', 'projets', 'contact']
        .map(id => document.getElementById(id))
        .filter(Boolean);

    if (nav && sections.length) {
        const navObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    nav.querySelectorAll(':scope > a').forEach(a => {
                        a.classList.toggle('on', a.getAttribute('href') === '#' + entry.target.id);
                    });
                }
            });
        }, { rootMargin: '-45% 0px -50% 0px' });

        sections.forEach(sec => navObserver.observe(sec));
    }

    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.rv').forEach(el => revealObserver.observe(el));

    // ------------------------------------------------------------------------
    // FAQ Accordéon
    // ------------------------------------------------------------------------
    document.querySelectorAll('.faq button').forEach(btn => {
        btn.onclick = () => {
            const answer = btn.nextElementSibling;
            const open = answer.classList.toggle('o');
            btn.setAttribute('aria-expanded', open);
        };
    });

    // ------------------------------------------------------------------------
    // Formulaire de contact -> base locale + PDF + envoi Gmail (si activé)
    // ------------------------------------------------------------------------
    const form = document.getElementById('f');
    if (form) {
        form.onsubmit = async e => {
            e.preventDefault();
            let invalidCount = 0;

            [
                ['n', 'Indiquez votre nom.'],
                ['e', 'Indiquez une adresse email valide.'],
                ['p', 'Choisissez un type de projet.'],
                ['m', 'Décrivez votre besoin.']
            ].forEach(([key, msg]) => {
                const input = form.elements[key];
                const val = input.value.trim();
                const isBad = !val || (key === 'e' && !/^\S+@\S+\.\S+$/.test(val));
                input.setAttribute('aria-invalid', isBad);
                input.parentElement.querySelector('.err').textContent = isBad ? msg : '';
                if (isBad) invalidCount++;
            });

            if (invalidCount) return;

            const payload = {
                name: form.elements.n.value.trim(),
                email: form.elements.e.value.trim(),
                organization: form.elements.o.value.trim(),
                phone: form.elements.t.value.trim(),
                projectType: form.elements.p.value.trim(),
                budget: form.elements.b.value.trim(),
                timeline: form.elements.d.value.trim(),
                message: form.elements.m.value.trim()
            };

            const buildMailto = () => {
                const subject = encodeURIComponent(`Nouveau projet : ${payload.projectType} — ${payload.name}`);
                const body = encodeURIComponent([
                    `Nom : ${payload.name}`,
                    `Email : ${payload.email}`,
                    `Entreprise : ${payload.organization || 'Non précisé'}`,
                    `Téléphone : ${payload.phone || 'Non renseigné'}`,
                    `Type de projet : ${payload.projectType}`,
                    `Budget : ${payload.budget || 'Non précisé'}`,
                    `Délai : ${payload.timeline || 'Non précisé'}`,
                    '',
                    'Description :',
                    payload.message
                ].join('\n'));
                return `mailto:fodemamasadadabo@gmail.com?subject=${subject}&body=${body}`;
            };

            const submitBtn = document.getElementById('sb');
            const okBox = document.getElementById('ok');
            const okTitle = document.getElementById('ok-title');
            const okMsg = document.getElementById('ok-msg');
            const okExtra = document.getElementById('ok-extra');
            const okPopup = document.getElementById('ok-popup');
            const okPopupTitle = document.getElementById('ok-popup-title');
            const okPopupMsg = document.getElementById('ok-popup-msg');
            const okPopupClose = document.getElementById('ok-popup-close');

            const hidePopup = () => {
                if (!okPopup || okPopup.hidden) return;
                clearTimeout(window.__okPopupTimer);
                clearTimeout(window.__okPopupCleanup);
                okPopup.classList.remove('is-open');
                okPopup.classList.add('is-leaving');
                window.__okPopupCleanup = setTimeout(() => {
                    okPopup.hidden = true;
                    okPopup.classList.remove('is-leaving');
                }, 360);
            };

            const showPopup = (title, msg) => {
                if (!okPopup) return;
                clearTimeout(window.__okPopupTimer);
                clearTimeout(window.__okPopupCleanup);
                okPopupTitle.textContent = title;
                okPopupMsg.textContent = msg;
                okPopup.classList.remove('is-open', 'is-leaving');
                okPopup.hidden = false;
                void okPopup.offsetWidth;
                okPopup.classList.add('is-open');
                if (okPopupClose) okPopupClose.onclick = hidePopup;
                window.__okPopupTimer = setTimeout(hidePopup, 4000);
            };

            submitBtn.textContent = 'Envoi en cours…';
            submitBtn.disabled = true;
            if (okBox) okBox.hidden = true;

            try {
                const res = await fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.error || 'Erreur lors de l\'envoi.');

                form.reset();
                showPopup(
                    data.emailSent ? 'Message envoyé !' : 'Demande bien enregistrée !',
                    data.emailSent
                        ? 'Votre message a bien été transmis. Merci !'
                        : 'Votre demande a bien été enregistrée. Merci !'
                );
            } catch (err) {
                if (okBox) {
                    okTitle.textContent = 'Envoi direct par messagerie';
                    okMsg.textContent = 'Utilisez votre messagerie pour envoyer directement votre demande :';
                    okExtra.innerHTML = `<a class="btn w" href="${buildMailto()}">Envoyer par email ↗</a>`;
                    okBox.hidden = false;
                }
                showPopup(
                    'Prêt pour l\'envoi',
                    'Utilisez le bouton ci-dessous pour envoyer par email.'
                );
            } finally {
                submitBtn.textContent = 'Envoyer mon message';
                submitBtn.disabled = false;
            }
        };
    }

    // ------------------------------------------------------------------------
    // Badge suspendu (#apropos) : flottement doux + effet vent selon le curseur
    // ------------------------------------------------------------------------
    const aboutSec = document.getElementById('apropos');
    const stage = document.getElementById('badge-stage');
    const pendulum = document.getElementById('badge-pendulum');
    const clasp = document.getElementById('badge-clasp');
    const idCard = document.getElementById('id-card');

    if (aboutSec && stage && pendulum && idCard && !window.matchMedia('(prefers-reduced-motion:reduce)').matches) {
        let angZ = 0, velZ = 0;
        let rotX = 0, velRx = 0;
        let rotY = 0, velRy = 0;
        let posX = 0, velTx = 0;

        let targetZ = 0;
        let targetRx = 0;
        let targetRy = 0;
        let targetTx = 0;
        let glossX = 50;
        let glossY = 25;

        let lastPtrX = null;
        let lastPtrY = null;
        let pointerActive = false;
        let visible = true;
        let lastTime = performance.now();

        const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

        aboutSec.addEventListener('pointermove', e => {
            const rect = stage.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const nx = clamp((e.clientX - cx) / (rect.width * 0.6), -1.4, 1.4);
            const ny = clamp((e.clientY - cy) / (rect.height * 0.6), -1.4, 1.4);

            const overCard = e.clientX >= rect.left - 40
                && e.clientX <= rect.right + 40
                && e.clientY >= rect.top - 40
                && e.clientY <= rect.bottom + 40;
            const gain = overCard ? 1 : 0.45;

            if (lastPtrX !== null) {
                const dx = clamp(e.clientX - lastPtrX, -60, 60);
                const dy = clamp(e.clientY - lastPtrY, -60, 60);
                // Coup de vent proportionnel à la vitesse du curseur
                velZ += (-dx * 0.65) * gain;
                velRy += (dx * 0.75) * gain;
                velRx += (-dy * 0.55) * gain;
                velTx += (dx * 0.45) * gain;
            }

            lastPtrX = e.clientX;
            lastPtrY = e.clientY;
            pointerActive = true;

            targetZ = clamp(-nx * 5.5 * gain, -10, 10);
            targetRy = clamp(nx * 14 * gain, -18, 18);
            targetRx = clamp(-ny * 9 * gain, -12, 12);
            targetTx = clamp(nx * 10 * gain, -14, 14);
            glossX = clamp(50 + nx * 35, 10, 90);
            glossY = clamp(28 + ny * 30, 10, 85);
        }, { passive: true });

        aboutSec.addEventListener('pointerleave', () => {
            pointerActive = false;
            lastPtrX = null;
            lastPtrY = null;
            targetZ = 0;
            targetRx = 0;
            targetRy = 0;
            targetTx = 0;
            glossX = 50;
            glossY = 25;
        });

        idCard.addEventListener('click', () => {
            velZ += (Math.random() > 0.5 ? 1 : -1) * 45;
            velRy += (Math.random() > 0.5 ? 1 : -1) * 55;
        });

        new IntersectionObserver(entries => {
            visible = entries[0].isIntersecting;
        }).observe(aboutSec);

        const tickBadge = now => {
            const dt = Math.min((now - lastTime) / 1000, 0.032);
            lastTime = now;

            if (visible && !document.hidden) {
                const t = now * 0.001;
                // Flottement doux naturel (comme suspendu dans l'air)
                const idleZ = Math.sin(t * 1.15) * 1.6 + Math.sin(t * 0.55) * 0.6;
                const idleY = Math.cos(t * 0.95) * 4.5;
                const idleRy = Math.sin(t * 0.8) * 2.4;
                const idleRx = Math.cos(t * 0.7) * 1.2;

                const k = pointerActive ? 28 : 20;
                const damp = pointerActive ? 5.2 : 4.2;

                const goalZ = targetZ + idleZ;
                const goalRx = targetRx + idleRx;
                const goalRy = targetRy + idleRy;

                velZ += ((goalZ - angZ) * k - velZ * damp) * dt;
                velRx += ((goalRx - rotX) * k - velRx * damp) * dt;
                velRy += ((goalRy - rotY) * k - velRy * damp) * dt;
                velTx += ((targetTx - posX) * k - velTx * damp) * dt;

                angZ = clamp(angZ + velZ * dt, -18, 18);
                rotX = clamp(rotX + velRx * dt, -15, 15);
                rotY = clamp(rotY + velRy * dt, -22, 22);
                posX = clamp(posX + velTx * dt, -20, 20);

                pendulum.style.transform =
                    `translate3d(${posX.toFixed(2)}px, ${idleY.toFixed(2)}px, 0) ` +
                    `rotateZ(${angZ.toFixed(2)}deg) ` +
                    `rotateY(${rotY.toFixed(2)}deg) ` +
                    `rotateX(${rotX.toFixed(2)}deg)`;

                if (clasp) {
                    clasp.style.transform = `rotateZ(${(-angZ * 0.38).toFixed(2)}deg)`;
                }

                idCard.style.setProperty('--gx', `${glossX.toFixed(1)}%`);
                idCard.style.setProperty('--gy', `${glossY.toFixed(1)}%`);
            }

            requestAnimationFrame(tickBadge);
        };

        requestAnimationFrame(tickBadge);
    }

    // ------------------------------------------------------------------------
    // Galerie photo À propos (modale + plein écran)
    // ------------------------------------------------------------------------
    const galBtn = document.getElementById('open-about-gallery');
    const galModal = document.getElementById('about-gal');
    const galClose = document.getElementById('about-gal-close');
    const galItems = Array.from(document.querySelectorAll('#about-gal-grid .agal-item'));
    const galLb = document.getElementById('about-gal-lb');
    const galLbImg = document.getElementById('about-gal-lb-img');
    const galLbCap = document.getElementById('about-gal-lb-cap');
    const galLbCnt = document.getElementById('about-gal-lb-cnt');
    const galLbClose = document.getElementById('about-gal-lb-close');
    const galPrev = document.getElementById('about-gal-prev');
    const galNext = document.getElementById('about-gal-next');

    if (galBtn && galModal) {
        let currentIdx = 0;

        const openGalModal = () => {
            galModal.hidden = false;
            document.body.style.overflow = 'hidden';
        };

        const closeGalModal = () => {
            galModal.hidden = true;
            if (!galLb || galLb.hidden) {
                document.body.style.overflow = '';
            }
        };

        const showPhotoAt = idx => {
            if (!galItems.length || !galLb || !galLbImg) return;
            currentIdx = (idx + galItems.length) % galItems.length;
            const item = galItems[currentIdx];
            galLbImg.src = item.dataset.src || '';
            galLbImg.alt = item.dataset.caption || '';
            if (galLbCap) galLbCap.textContent = item.dataset.caption || '';
            if (galLbCnt) galLbCnt.textContent = `${currentIdx + 1} / ${galItems.length}`;
            galLb.hidden = false;
            document.body.style.overflow = 'hidden';
        };

        const closeLb = () => {
            if (!galLb) return;
            galLb.hidden = true;
            if (galModal.hidden) {
                document.body.style.overflow = '';
            }
        };

        galBtn.addEventListener('click', openGalModal);
        if (galClose) galClose.addEventListener('click', closeGalModal);
        galModal.addEventListener('click', e => {
            if (e.target === galModal) closeGalModal();
        });

        galItems.forEach((item, i) => {
            item.addEventListener('click', () => showPhotoAt(i));
        });

        if (galLbClose) galLbClose.addEventListener('click', closeLb);
        if (galPrev) galPrev.addEventListener('click', () => showPhotoAt(currentIdx - 1));
        if (galNext) galNext.addEventListener('click', () => showPhotoAt(currentIdx + 1));
        if (galLb) {
            galLb.addEventListener('click', e => {
                if (e.target === galLb) closeLb();
            });
        }

        document.addEventListener('keydown', e => {
            if (galLb && !galLb.hidden) {
                if (e.key === 'Escape') closeLb();
                else if (e.key === 'ArrowLeft') showPhotoAt(currentIdx - 1);
                else if (e.key === 'ArrowRight') showPhotoAt(currentIdx + 1);
            } else if (!galModal.hidden && e.key === 'Escape') {
                closeGalModal();
            }
        });
    }
})();
