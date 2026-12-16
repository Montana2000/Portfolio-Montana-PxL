(() => {
    const AUDIO_SRC = './src/assets/audio/ambient-theme.mp3';
    const AUTO_START_DELAY_MS = 5000;
    const TARGET_VOLUME = 1;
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

    // Création du contrôle flottant discret adapté au DA du site (Mute / Écouter)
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

    const startPlayback = ({ fadeMs = 450, resumeTime = false, persist = true } = {}) => {
        if (isStarting || isPlaying) return Promise.resolve(isPlaying);
        isStarting = true;

        if (resumeTime) {
            const saved = readSavedTime();
            if (saved > 0) {
                try {
                    if (audio.readyState >= 1) {
                        audio.currentTime = saved % (audio.duration || saved + 1);
                    } else {
                        audio.addEventListener('loadedmetadata', () => {
                            try {
                                audio.currentTime = saved % (audio.duration || saved + 1);
                            } catch (e) {}
                        }, { once: true });
                    }
                } catch (e) {}
            }
        }

        // Appel synchrone à audio.play() pour préserver le jeton d'activation utilisateur
        if (!audio.paused && audio.muted) {
            try { audio.currentTime = 0; } catch (e) {}
            audio.muted = false;
            audio.volume = fadeMs > 0 ? 0.05 : TARGET_VOLUME;
            isStarting = false;
            waitingGestureAfterDelay = false;
            syncUi(true);
            if (persist) writePref('playing');
            fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            return Promise.resolve(true);
        }

        audio.muted = false;
        audio.volume = fadeMs > 0 ? 0.05 : TARGET_VOLUME;

        const playPromise = audio.play();
        if (!playPromise || typeof playPromise.then !== 'function') {
            isStarting = false;
            waitingGestureAfterDelay = false;
            syncUi(true);
            if (persist) writePref('playing');
            fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            return Promise.resolve(true);
        }

        return playPromise.then(() => {
            isStarting = false;
            waitingGestureAfterDelay = false;
            syncUi(true);
            if (persist) writePref('playing');
            fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            return true;
        }).catch(() => {
            isStarting = false;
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
        if (persist) writePref('stopped');
        syncUi(false);

        if (audio.paused) {
            if (resetTime) {
                try { audio.currentTime = 0; } catch (e) {}
            }
            return;
        }

        const currentVol = audio.volume;
        fadeVolume(currentVol, 0, 220, () => {
            audio.pause();
            audio.volume = TARGET_VOLUME;
            if (resetTime) {
                try { audio.currentTime = 0; } catch (e) {}
            }
        });
    };

    // Débloque l'élément audio au tout premier geste (sans jouer avant les 5s)
    // ou démarre immédiatement si les 5s sont déjà écoulées
    const onUserActivation = () => {
        if (readPref() === 'stopped' || isPlaying || isStarting) return;

        if (delayElapsed || waitingGestureAfterDelay) {
            startPlayback({ fadeMs: 450, persist: true });
            return;
        }

        if (!audioUnlocked) {
            audioUnlocked = true;
            audio.muted = true;
            audio.volume = 0;
            const p = audio.play();
            if (p && typeof p.then === 'function') {
                p.catch(() => {
                    audioUnlocked = false;
                    audio.muted = false;
                    audio.volume = TARGET_VOLUME;
                });
            }
        }
    };

    ['click', 'touchend', 'pointerup', 'keydown'].forEach(evt => {
        document.addEventListener(evt, e => {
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
            startPlayback({ fadeMs: 600, persist: true });
        }
    };
    document.addEventListener('pause', resumeAfterVideo, true);
    document.addEventListener('ended', resumeAfterVideo, true);

    // Mémorise uniquement les navigations internes entre pages du portfolio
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

    // Initialisation : reprise fluide entre pages internes, sinon attente de 5s à l'entrée sur le site
    const isInternalNav = consumeInternalNav();
    const initialPref = readPref();

    if (isInternalNav && initialPref === 'playing') {
        delayElapsed = true;
        startPlayback({ fadeMs: 450, resumeTime: true, persist: true }).then(ok => {
            if (!ok) waitingGestureAfterDelay = true;
        });
    } else if (!isInternalNav || initialPref !== 'stopped') {
        // À chaque entrée / rechargement sur le site, on repart proprement sur le délai de 5 secondes
        if (!isInternalNav && initialPref === 'playing') {
            try { sessionStorage.removeItem(STATE_KEY); } catch (e) {}
        }
        if (readPref() !== 'stopped') {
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
    }

    window.addEventListener('unload', () => {
        if (startTimer) clearTimeout(startTimer);
    });
})();
