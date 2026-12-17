(() => {
    const AUDIO_SRC = './src/assets/audio/ambient-theme.mp3';
    const AUTO_START_DELAY_MS = 5000;
    const TARGET_VOLUME = 0.7;
    const STATE_KEY = 'fd_ambient_audio_state'; // 'playing' | 'muted'
    const TIME_KEY = 'fd_ambient_audio_time';
    const INTERNAL_NAV_KEY = 'fd_ambient_internal_nav';

    if (document.getElementById('amb-audio-btn')) return;

    const audio = new Audio();
    audio.src = AUDIO_SRC;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = TARGET_VOLUME;

    let isAudible = false;
    let isStarting = false;
    let isUnlocking = false;
    let userMuted = false;
    let initialStartDone = false;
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

    const syncUi = (audible, runningMuted = false) => {
        isAudible = audible;
        btn.classList.toggle('is-playing', audible);
        btn.classList.toggle('is-muted', !audible && runningMuted);
        btn.setAttribute('aria-pressed', String(audible));
        btn.setAttribute(
            'aria-label',
            audible ? 'Mettre la musique en mute' : 'Écouter la musique d’ambiance'
        );
        const label = btn.querySelector('.amb-txt');
        if (label) label.textContent = audible ? 'Mute' : 'Écouter';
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

    const seekAndApply = (saved, onReady) => {
        const applySeek = () => {
            try {
                const target = audio.duration ? (saved % audio.duration) : saved;
                if (Math.abs(audio.currentTime - target) > 0.25) {
                    audio.addEventListener('seeked', onReady, { once: true });
                    audio.currentTime = target;
                    setTimeout(() => onReady(), 350);
                } else {
                    onReady();
                }
            } catch (e) {
                onReady();
            }
        };

        if (audio.readyState >= 1) {
            applySeek();
        } else {
            audio.addEventListener('loadedmetadata', applySeek, { once: true });
        }
    };

    // Suppression définitive des écouteurs globaux après le déclenchement initial (ou dès un Mute)
    const activationEvents = ['click', 'touchend', 'keydown'];
    const handleGlobalActivation = e => {
        if (e.target === btn || btn.contains(e.target)) return;
        onInitialUserGesture();
    };
    const removeActivationListeners = () => {
        activationEvents.forEach(evt => {
            window.removeEventListener(evt, handleGlobalActivation, true);
        });
    };

    const startPlayback = ({ fadeMs = 450, resumeTime = false, persist = true, startMuted = false } = {}) => {
        if (isStarting) return Promise.resolve(isAudible);
        if (!startMuted && userMuted) return Promise.resolve(false);

        const saved = resumeTime ? readSavedTime() : 0;

        // Si la piste tourne déjà en arrière-plan (ex: en mode Mute ou amorce silencieuse initiale),
        // on enlève juste le mute sans coupure (et on cale à 0:00 uniquement lors du tout premier démarrage auto)
        if (!audio.paused) {
            if (startMuted) {
                audio.muted = true;
                audio.volume = 0;
                syncUi(false, true);
                return Promise.resolve(true);
            }
            if (fadeRaf) cancelAnimationFrame(fadeRaf);
            if (!initialStartDone) {
                try { audio.currentTime = 0; } catch (e) {}
            }
            audio.muted = false;
            audio.volume = fadeMs > 0 ? 0.05 : TARGET_VOLUME;
            syncUi(true, false);
            initialStartDone = true;
            waitingGestureAfterDelay = false;
            removeActivationListeners();
            if (persist) writePref('playing');
            fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            return Promise.resolve(true);
        }

        isStarting = true;
        isUnlocking = false;

        audio.muted = startMuted;
        audio.volume = (startMuted || saved > 0) ? 0 : (fadeMs > 0 ? 0.05 : TARGET_VOLUME);

        const onPlaySuccess = () => {
            isStarting = false;
            if (audio.paused) {
                syncUi(false, false);
                return false;
            }
            if (startMuted || userMuted) {
                audio.muted = true;
                audio.volume = 0;
                if (saved > 0) seekAndApply(saved, () => {});
                syncUi(false, true);
                return true;
            }
            initialStartDone = true;
            waitingGestureAfterDelay = false;
            removeActivationListeners();
            syncUi(true, false);
            if (persist) writePref('playing');
            if (saved > 0) {
                let done = false;
                seekAndApply(saved, () => {
                    if (done || userMuted) return;
                    done = true;
                    fadeVolume(0, TARGET_VOLUME, fadeMs);
                });
            } else {
                fadeVolume(audio.volume, TARGET_VOLUME, fadeMs);
            }
            return true;
        };

        const playPromise = audio.play();
        if (!playPromise || typeof playPromise.then !== 'function') {
            return Promise.resolve(onPlaySuccess());
        }

        return playPromise.then(onPlaySuccess).catch(() => {
            isStarting = false;
            if (!startMuted) audio.volume = TARGET_VOLUME;
            syncUi(false, false);
            return false;
        });
    };

    // Coupe le son en laissant la musique continuer silencieusement en arrière-plan
    const mutePlayback = ({ persist = true } = {}) => {
        if (startTimer) {
            clearTimeout(startTimer);
            startTimer = 0;
        }
        waitingGestureAfterDelay = false;
        isStarting = false;
        isUnlocking = false;
        if (persist) {
            userMuted = true;
            initialStartDone = true;
            removeActivationListeners();
            writePref('muted');
        }
        syncUi(false, true);

        if (audio.paused) {
            // Si on mute avant même que la piste ait commencé, on la lance en sourdine si autorisé
            startPlayback({ fadeMs: 0, persist: false, startMuted: true });
            return;
        }

        const currentVol = audio.volume;
        fadeVolume(currentVol, 0, 180, () => {
            audio.muted = true;
        });
    };

    // Déclenchement initial uniquement au tout début avant que l'utilisateur n'ait muté ou déjà lancé le son
    function onInitialUserGesture() {
        if (userMuted || initialStartDone || isAudible || isStarting || isUnlocking) {
            if (userMuted || initialStartDone) removeActivationListeners();
            return;
        }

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
                    isUnlocking = false;
                    // La piste tourne silencieusement jusqu'à la fin des 5 secondes sans aucune coupure
                    if (delayElapsed && !userMuted) {
                        startPlayback({ fadeMs: 450, persist: true });
                    }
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
    }

    activationEvents.forEach(evt => {
        window.addEventListener(evt, handleGlobalActivation, { passive: true, capture: true });
    });

    // Seul ce bouton permet de muter ou d'écouter tout au long du parcours
    btn.addEventListener('click', () => {
        btn.blur();
        if (startTimer) {
            clearTimeout(startTimer);
            startTimer = 0;
        }
        delayElapsed = true;
        initialStartDone = true;
        waitingGestureAfterDelay = false;
        removeActivationListeners();
        pausedByVideo = false;

        if (isAudible) {
            mutePlayback({ persist: true });
        } else {
            userMuted = false;
            startPlayback({ fadeMs: 350, persist: true, startMuted: false });
        }
    });

    // Si une vidéo avec son est lancée alors que l'ambiance est audible (non mutée par l'utilisateur),
    // on la met en sourdine temporaire sans jamais annuler un choix Mute explicite de l'utilisateur
    document.addEventListener('play', e => {
        const media = e.target;
        if (!(media instanceof HTMLVideoElement) || media.muted) return;
        if (isAudible && !userMuted) {
            pausedByVideo = true;
            mutePlayback({ persist: false });
        }
    }, true);

    const resumeAfterVideo = e => {
        const media = e.target;
        if (!(media instanceof HTMLVideoElement)) return;
        if (pausedByVideo && !userMuted) {
            pausedByVideo = false;
            startPlayback({ fadeMs: 500, persist: true, startMuted: false });
        }
    };
    document.addEventListener('pause', resumeAfterVideo, true);
    document.addEventListener('ended', resumeAfterVideo, true);

    // Conserve l'état Mute / Écouter lors des navigations entre pages internes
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

    if (isInternalNav && initialPref === 'muted') {
        // L'utilisateur a choisi Mute : jamais de démarrage au clic ailleurs, mais la piste continue silencieusement
        userMuted = true;
        delayElapsed = true;
        initialStartDone = true;
        removeActivationListeners();
        syncUi(false, true);
        startPlayback({ fadeMs: 0, resumeTime: true, persist: false, startMuted: true });
    } else if (isInternalNav && initialPref === 'playing') {
        delayElapsed = true;
        startPlayback({ fadeMs: 450, resumeTime: true, persist: true }).then(ok => {
            if (!ok) waitingGestureAfterDelay = true;
        });
    } else {
        try { sessionStorage.removeItem(STATE_KEY); } catch (e) {}
        startTimer = setTimeout(async () => {
            startTimer = 0;
            delayElapsed = true;
            if (userMuted || isAudible) return;
            const started = await startPlayback({ fadeMs: 500, persist: true });
            if (!started && !userMuted) {
                waitingGestureAfterDelay = true;
            }
        }, AUTO_START_DELAY_MS);
    }

    window.addEventListener('unload', () => {
        if (startTimer) clearTimeout(startTimer);
    });
})();
