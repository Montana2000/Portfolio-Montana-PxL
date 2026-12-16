(() => {
    const AUDIO_SRC = './src/assets/audio/ambient-theme.mp3';
    const AUTO_START_DELAY_MS = 5000;
    const TARGET_VOLUME = 0.7;
    const STATE_KEY = 'fd_ambient_audio_state'; // 'playing' | 'stopped'
    const TIME_KEY = 'fd_ambient_audio_time';
    const INTERNAL_NAV_KEY = 'fd_ambient_internal_nav';

    if (document.getElementById('amb-audio-btn')) return;

    const audio = new Audio();
    audio.src = AUDIO_SRC;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = TARGET_VOLUME;

    let isPlaying = false;
    let isStarting = false;
    let isUnlocking = false;
    let fadeRaf = 0;
    let startTimer = 0;
    let pausedByVideo = false;
    let audioUnlocked = false;
    let delayElapsed = false;
    let waitingGestureAfterDelay = false;

    const readPref = () => {
        try {
            return sessionStorage.getItem(STATE_KEY);
        } catch (e) {
            return null;
        }
    };

    const writePref = state => {
        try {
            sessionStorage.setItem(STATE_KEY, state);
        } catch (e) {}
    };

    const consumeInternalNav = () => {
        try {
            const flag = sessionStorage.getItem(INTERNAL_NAV_KEY);
            sessionStorage.removeItem(INTERNAL_NAV_KEY);
            return flag === '1';
        } catch (e) {
            return false;
        }
    };

    const readSavedTime = () => {
        try {
            const val = parseFloat(sessionStorage.getItem(TIME_KEY) || '0');
            return Number.isFinite(val) && val > 0 ? val : 0;
        } catch (e) {
            return 0;
        }
    };

    const saveCurrentTime = () => {
        try {
            if (audio.currentTime > 0) {
                sessionStorage.setItem(TIME_KEY, audio.currentTime.toFixed(2));
            }
        } catch (e) {}
    };

    // Contrôle flottant minimaliste adapté au DA du site (Mute / Écouter)
    const btn = document.createElement('button');
    btn.id = 'amb-audio-btn';
    btn.type = 'button';
    btn.className = 'amb-audio';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Écouter la musique d’ambiance');
    btn.title = 'Son d’ambiance · Mute / Écouter';
    btn.innerHTML = `
        <span class="amb-ico" aria-hidden="true">
            <svg class="amb-ico-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
            </svg>
            <svg class="amb-ico-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                <line x1="22" y1="9" x2="16" y2="15"/>
                <line x1="16" y1="9" x2="22" y2="15"/>
            </svg>
        </span>
        <span class="amb-bars" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="amb-txt">Écouter</span>
    `;
    document.body.appendChild(btn);

    requestAnimationFrame(() => {
        setTimeout(() => btn.classList.add('is-ready'), 350);
    });

    const syncUi = playing => {
        isPlaying = playing;
        btn.classList.toggle('is-playing', playing);
        btn.setAttribute('aria-pressed', String(playing));
        btn.setAttribute(
            'aria-label',
            playing ? 'Mettre la musique en mute' : 'Écouter la musique d’ambiance'
        );
        const label = btn.querySelector('.amb-txt');
        if (label) label.textContent = playing ? 'Mute' : 'Écouter';
    };

    audio.addEventListener('play', () => {
        if (!isUnlocking && !audio.muted) syncUi(true);
    });
    audio.addEventListener('pause', () => {
        if (!isUnlocking) syncUi(false);
    });

    const fadeVolume = (from, to, durationMs, onDone) => {
        if (fadeRaf) cancelAnimationFrame(fadeRaf);
        if (durationMs <= 0) {
            audio.volume = Math.max(0, Math.min(1, to));
            if (onDone) onDone();
            return;
        }
        const start = performance.now();
        const step = now => {
            const t = Math.min(1, (now - start) / durationMs);
            const eased = 1 - Math.pow(1 - t, 3);
            audio.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
            if (t < 1) {
                fadeRaf = requestAnimationFrame(step);
            } else {
                fadeRaf = 0;
                if (onDone) onDone();
            }
        };
        fadeRaf = requestAnimationFrame(step);
    };

    const seekAndRevealVolume = (saved, fadeMs) => {
        const reveal = () => fadeVolume(0, TARGET_VOLUME, fadeMs);
        const applySeek = () => {
            try {
                const target = audio.duration ? (saved % audio.duration) : saved;
                if (Math.abs(audio.currentTime - target) > 0.25) {
                    audio.addEventListener('seeked', reveal, { once: true });
                    audio.currentTime = target;
                    // Filet de sécurité si l'événement seeked ne tire pas immédiatement
                    setTimeout(() => {
                        if (isPlaying && audio.volume === 0 && !fadeRaf) reveal();
                    }, 350);
                } else {
                    reveal();
                }
            } catch (e) {
                reveal();
            }
        };

        if (audio.readyState >= 1) {
            applySeek();
        } else {
            audio.addEventListener('loadedmetadata', applySeek, { once: true });
        }
    };

    const startPlayback = ({ fadeMs = 450, resumeTime = false, persist = true } = {}) => {
        if (isStarting || (isPlaying && !audio.paused)) return Promise.resolve(true);
        isStarting = true;
        isUnlocking = false;

        const saved = resumeTime ? readSavedTime() : 0;
        const needsDelayedReveal = saved > 0;

        audio.muted = false;
        audio.volume = needsDelayedReveal ? 0 : (fadeMs > 0 ? 0.05 : TARGET_VOLUME);

        const playPromise = audio.play();
        if (!playPromise || typeof playPromise.then !== 'function') {
            isStarting = false;
            waitingGestureAfterDelay = false;
            syncUi(!audio.paused);
            if (!audio.paused) {
                if (persist) writePref('playing');
                if (needsDelayedReveal) seekAndRevealVolume(saved, fadeMs);
                else fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            }
            return Promise.resolve(!audio.paused);
        }

        return playPromise.then(() => {
            isStarting = false;
            if (audio.paused) {
                syncUi(false);
                return false;
            }
            waitingGestureAfterDelay = false;
            syncUi(true);
            if (persist) writePref('playing');
            if (needsDelayedReveal) {
                seekAndRevealVolume(saved, fadeMs);
            } else {
                fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            }
            return true;
        }).catch(() => {
            isStarting = false;
            audio.volume = TARGET_VOLUME;
            syncUi(false);
            return false;
        });
    };

    const stopPlayback = ({ persist = true, resetTime = false } = {}) => {
        if (startTimer) {
            clearTimeout(startTimer);
            startTimer = 0;
        }
        waitingGestureAfterDelay = false;
        isStarting = false;
        isUnlocking = false;
        if (persist) writePref('stopped');
        syncUi(false);

        if (audio.paused) {
            if (resetTime) {
                try { audio.currentTime = 0; } catch (e) {}
            }
            return;
        }

        const currentVol = audio.volume;
        fadeVolume(currentVol, 0, 200, () => {
            audio.pause();
            audio.volume = TARGET_VOLUME;
            if (resetTime) {
                try { audio.currentTime = 0; } catch (e) {}
            }
        });
    };

    // Débloque l'audio au premier geste validé (click / touchend / keydown) sans chevauchement
    const onUserActivation = () => {
        if (readPref() === 'stopped' || isPlaying || isStarting || isUnlocking) return;

        if (delayElapsed || waitingGestureAfterDelay) {
            startPlayback({ fadeMs: 450, persist: true }).then(ok => {
                if (!ok) waitingGestureAfterDelay = true;
            });
            return;
        }

        if (!audioUnlocked) {
            audioUnlocked = true;
            isUnlocking = true;
            audio.muted = true;
            audio.volume = 0;
            const p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(() => {
                    if (!delayElapsed && readPref() !== 'stopped' && !isPlaying) {
                        audio.pause();
                        try { audio.currentTime = 0; } catch (e) {}
                    }
                    audio.muted = false;
                    audio.volume = TARGET_VOLUME;
                    isUnlocking = false;
                }).catch(() => {
                    isUnlocking = false;
                    audioUnlocked = false;
                    audio.muted = false;
                    audio.volume = TARGET_VOLUME;
                });
            } else {
                isUnlocking = false;
            }
        }
    };

    ['click', 'touchend', 'keydown'].forEach(evt => {
        window.addEventListener(evt, e => {
            if (e.target === btn || btn.contains(e.target)) return;
            onUserActivation();
        }, { passive: true, capture: true });
    });

    btn.addEventListener('click', () => {
        btn.blur();
        if (startTimer) {
            clearTimeout(startTimer);
            startTimer = 0;
        }
        delayElapsed = true;
        pausedByVideo = false;
        if (isPlaying) {
            stopPlayback({ persist: true, resetTime: false });
        } else {
            startPlayback({ fadeMs: 400, persist: true });
        }
    });

    // Gestion des vidéos sonores du site (ne jamais superposer deux sons)
    document.addEventListener('play', e => {
        const media = e.target;
        if (!(media instanceof HTMLVideoElement)) return;
        if (media.muted) return;
        if (isPlaying) {
            pausedByVideo = true;
            stopPlayback({ persist: false });
        }
    }, true);

    const resumeAfterVideo = e => {
        const media = e.target;
        if (!(media instanceof HTMLVideoElement)) return;
        if (pausedByVideo && readPref() !== 'stopped') {
            pausedByVideo = false;
            startPlayback({ fadeMs: 550, persist: true });
        }
    };
    document.addEventListener('pause', resumeAfterVideo, true);
    document.addEventListener('ended', resumeAfterVideo, true);

    // Conserve la lecture sans coupure brute lors des liens de navigation interne
    document.addEventListener('click', e => {
        const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
        if (!link) return;
        const href = link.getAttribute('href') || '';
        if (!href || href.startsWith('#') || link.target === '_blank' || href.startsWith('mailto:') || href.startsWith('http')) {
            return;
        }
        try {
            sessionStorage.setItem(INTERNAL_NAV_KEY, '1');
            saveCurrentTime();
        } catch (err) {}
    }, true);

    window.addEventListener('pagehide', saveCurrentTime);
    window.addEventListener('beforeunload', saveCurrentTime);

    const isInternalNav = consumeInternalNav();
    const initialPref = readPref();

    if (isInternalNav && initialPref === 'playing') {
        delayElapsed = true;
        startPlayback({ fadeMs: 450, resumeTime: true, persist: true }).then(ok => {
            if (!ok) waitingGestureAfterDelay = true;
        });
    } else if (isInternalNav && initialPref === 'stopped') {
        syncUi(false);
    } else {
        try { sessionStorage.removeItem(STATE_KEY); } catch (e) {}
        startTimer = setTimeout(async () => {
            startTimer = 0;
            delayElapsed = true;
            if (readPref() === 'stopped' || isPlaying) return;
            const started = await startPlayback({ fadeMs: 500, persist: true });
            if (!started) {
                waitingGestureAfterDelay = true;
            }
        }, AUTO_START_DELAY_MS);
    }

    window.addEventListener('unload', () => {
        if (startTimer) clearTimeout(startTimer);
    });
})();
