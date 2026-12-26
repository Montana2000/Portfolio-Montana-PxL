(() => {
    const stage = document.getElementById('slit-stage');
    const container = document.getElementById('slit-slices');
    if (!stage || !container) return;

    const COUNT = 26;
    const slices = [];
    for (let i = 0; i < COUNT; i++) {
        const div = document.createElement('div');
        div.className = 'slit-slice';
        div.style.backgroundSize = `${COUNT * 100}% auto`;
        div.style.backgroundPositionX = `${(i / (COUNT - 1)) * 100}%`;
        container.appendChild(div);
        slices.push(div);
    }

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let pointerX = -1;
    let targetX = -1;
    let active = false;

    const setPointer = (clientX) => {
        const rect = stage.getBoundingClientRect();
        targetX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        active = true;
    };

    stage.addEventListener('mousemove', (e) => setPointer(e.clientX));
    stage.addEventListener('mouseleave', () => { active = false; });
    stage.addEventListener('touchstart', (e) => {
        if (e.touches[0]) setPointer(e.touches[0].clientX);
    }, { passive: true });
    stage.addEventListener('touchmove', (e) => {
        if (e.touches[0]) setPointer(e.touches[0].clientX);
    }, { passive: true });
    stage.addEventListener('touchend', () => { active = false; });

    function tick(now) {
        const t = now * 0.0022;
        if (active) {
            pointerX += (targetX - pointerX) * 0.16;
        } else {
            pointerX += (-1 - pointerX) * 0.08;
        }

        for (let i = 0; i < COUNT; i++) {
            const norm = i / (COUNT - 1);
            const idleWave = Math.sin(t + i * 0.45) * 3.5;

            let sweepWave = 0;
            let scaleY = 1;
            let bright = 1;

            if (pointerX >= 0) {
                const dist = Math.abs(norm - pointerX);
                const influence = Math.max(0, 1 - dist / 0.30);
                const smooth = influence * influence * (3 - 2 * influence);
                sweepWave = Math.sin((norm - pointerX) * 20 - t * 2.5) * 22 * smooth;
                scaleY = 1 + smooth * 0.09;
                bright = 1 + smooth * 0.28;
            }

            const ty = idleWave + sweepWave;
            slices[i].style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) scaleY(${scaleY.toFixed(3)})`;
            slices[i].style.filter = bright > 1.01 ? `brightness(${bright.toFixed(2)})` : 'none';
        }

        requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
})();
