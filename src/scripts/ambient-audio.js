(() => {
    const AUDIO_SRC = './src/assets/audio/ambient-theme.mp3';
    const AUTO_START_DELAY_MS = 5000;
    const TARGET_VOLUME = 1;
    const STATE_KEY = 'fd_ambient_audio_state'; // 'playing' | 'stopped'
    const TIME_KEY = 'fd_ambient_audio_time';

    if (document.getElementById('amb-audio-btn')) return;

    const audio = new Audio();
    audio.src = AUDIO_SRC;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0;

    let isPlaying = false;
    let fadeRaf = 0;
    let startTimer = 0;
    let preloadTimer = 0;
    let pausedByVideo = false;
    let audioUnlocked = false;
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

    // Création du contrôle flottant discret adapté au DA du site
    const btn = document.createElement('button');
    btn.id = 'amb-audio-btn';
    btn.type = 'button';
    btn.className = 'amb-audio';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Lancer la musique d’ambiance');
    btn.title = 'Musique d’ambiance · Play / Stop';
    btn.innerHTML = `
        <span class="amb-ico" aria-hidden="true">
            <svg class="amb-ico-play" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.5v13l10.5-6.5L8 5.5Z"/>
            </svg>
            <svg class="amb-ico-stop" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6.5" y="6.5" width="11" height="11" rx="2"/>
            </svg>
        </span>
        <span class="amb-bars" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="amb-txt">Play</span>
    `;
    document.body.appendChild(btn);

    // Apparition douce après le rendu initial
    requestAnimationFrame(() => {
        setTimeout(() => btn.classList.add('is-ready'), 350);
    });

    const syncUi = playing => {
        isPlaying = playing;
        btn.classList.toggle('is-playing', playing);
        btn.setAttribute('aria-pressed', String(playing));
        btn.setAttribute(
            'aria-label',
            playing ? 'Couper la musique d’ambiance' : 'Lancer la musique d’ambiance'
        );
        const label = btn.querySelector('.amb-txt');
        if (label) label.textContent = playing ? 'Stop' : 'Play';
    };

    const fadeVolume = (from, to, durationMs, onDone) => {
        if (fadeRaf) cancelAnimationFrame(fadeRaf);
        const start = performance.now();
        const step = now => {
            const t = Math.min(1, (now - start) / Math.max(1, durationMs));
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

    const startPlayback = async ({ fadeMs = 1800, resumeTime = false, persist = true } = {}) => {
        if (audio.preload === 'none') audio.preload = 'auto';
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

        try {
            audio.muted = false;
            audio.volume = 0;
            await audio.play();
            waitingGestureAfterDelay = false;
            syncUi(true);
            if (persist) writePref('playing');
            fadeVolume(0, TARGET_VOLUME, fadeMs);
            return true;
        } catch (err) {
            syncUi(false);
            return false;
        }
    };

    const stopPlayback = ({ persist = true, resetTime = false } = {}) => {
        if (startTimer) {
            clearTimeout(startTimer);
            startTimer = 0;
        }
        waitingGestureAfterDelay = false;
        if (persist) writePref('stopped');
        syncUi(false);

        if (audio.paused) {
            if (resetTime) {
                try { audio.currentTime = 0; } catch (e) {}
            }
            return;
        }

        const currentVol = audio.volume;
        fadeVolume(currentVol, 0, 260, () => {
            audio.pause();
            if (resetTime) {
                try { audio.currentTime = 0; } catch (e) {}
            }
        });
    };

    // Déverrouillage silencieux sur le premier geste avant les 8s pour contourner la politique autoplay
    const onFirstGesture = () => {
        if (!audioUnlocked && !isPlaying && readPref() !== 'stopped') {
            audioUnlocked = true;
            if (waitingGestureAfterDelay) {
                waitingGestureAfterDelay = false;
                startPlayback({ fadeMs: 1400, persist: true });
                return;
            }
            // Réchauffe discrètement l'élément audio sans produire de son avant 8s
            if (audio.preload === 'none') audio.preload = 'auto';
            const prevMuted = audio.muted;
            audio.muted = true;
            audio.volume = 0;
            const p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(() => {
                    audio.pause();
                    try { audio.currentTime = 0; } catch (e) {}
                    audio.muted = prevMuted;
                }).catch(() => {
                    audio.muted = prevMuted;
                });
            }
        } else if (waitingGestureAfterDelay && readPref() !== 'stopped') {
            waitingGestureAfterDelay = false;
            startPlayback({ fadeMs: 1400, persist: true });
        }
    };

    ['pointerdown', 'keydown', 'touchstart'].forEach(evt => {
        document.addEventListener(evt, e => {
            if (e.target === btn || btn.contains(e.target)) return;
            onFirstGesture();
        }, { passive: true, capture: true });
    });

    btn.addEventListener('click', () => {
        btn.blur();
        if (startTimer) {
            clearTimeout(startTimer);
            startTimer = 0;
        }
        pausedByVideo = false;
        if (isPlaying) {
            stopPlayback({ persist: true, resetTime: false });
        } else {
            startPlayback({ fadeMs: 450, persist: true });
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
            startPlayback({ fadeMs: 900, persist: true });
        }
    };
    document.addEventListener('pause', resumeAfterVideo, true);
    document.addEventListener('ended', resumeAfterVideo, true);

    window.addEventListener('pagehide', saveCurrentTime);
    window.addEventListener('beforeunload', saveCurrentTime);

    // Initialisation selon la préférence de session
    const initialPref = readPref();
    if (initialPref === 'playing') {
        startPlayback({ fadeMs: 650, resumeTime: true, persist: true }).then(ok => {
            if (!ok) waitingGestureAfterDelay = true;
        });
    } else if (initialPref !== 'stopped') {
        // Préchargement léger à 0.8s, puis démarrage à 5 secondes au volume initial
        preloadTimer = setTimeout(() => {
            if (readPref() !== 'stopped' && audio.preload === 'none') {
                audio.preload = 'auto';
            }
        }, 800);

        startTimer = setTimeout(async () => {
            startTimer = 0;
            if (readPref() === 'stopped' || isPlaying) return;
            const started = await startPlayback({ fadeMs: 600, persist: true });
            if (!started) {
                waitingGestureAfterDelay = true;
            }
        }, AUTO_START_DELAY_MS);
    }

    // Nettoyage léger si besoin
    window.addEventListener('unload', () => {
        if (preloadTimer) clearTimeout(preloadTimer);
        if (startTimer) clearTimeout(startTimer);
    });
})();
