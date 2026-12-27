(() => {
    const card = document.getElementById('cosmos-card');
    const canvas = document.getElementById('cosmos-wave-canvas');
    if (!card || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let hoverBoost = 0;
    let targetBoost = 0;
    let pointerX = 0.25;
    let pointerY = 0.55;

    function resize() {
        const rect = card.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = rect.width;
        height = rect.height;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    card.addEventListener('mouseenter', () => { targetBoost = 1; });
    card.addEventListener('mouseleave', () => { targetBoost = 0; });
    card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        pointerX = (e.clientX - rect.left) / Math.max(1, rect.width);
        pointerY = (e.clientY - rect.top) / Math.max(1, rect.height);
        targetBoost = 1;
    });
    card.addEventListener('touchstart', () => { targetBoost = 1; }, { passive: true });
    card.addEventListener('touchend', () => { targetBoost = 0; }, { passive: true });

    const LINES = 14;
    const POINTS = 72;

    function draw(now) {
        const t = now * 0.0018;
        hoverBoost += (targetBoost - hoverBoost) * 0.08;

        ctx.clearRect(0, 0, width, height);

        const baseAmp = 12 + hoverBoost * 18;
        const originX = width * (0.22 + (pointerX - 0.22) * hoverBoost * 0.35);
        const originY = height * (0.58 + (pointerY - 0.58) * hoverBoost * 0.25);

        for (let l = 0; l < LINES; l++) {
            const depth = l / (LINES - 1); // 0 = fond, 1 = premier plan
            const yBase = height * (0.34 + depth * 0.58);
            const alpha = 0.08 + depth * 0.24 + hoverBoost * 0.12;

            ctx.beginPath();
            for (let p = 0; p <= POINTS; p++) {
                const u = p / POINTS;
                const x = u * width;

                const dist = Math.hypot((x - originX) / Math.max(1, width), (yBase - originY) / Math.max(1, height));
                const ripple = Math.sin(dist * 18 - t * 3.2) * Math.exp(-dist * 2.2) * (10 + hoverBoost * 20);
                const wave3d =
                    Math.sin(u * 7 + t + depth * 2.4) * (baseAmp * (0.45 + depth * 0.7)) +
                    Math.cos(u * 13 - t * 1.4 + depth * 3.1) * (baseAmp * 0.28);

                const y = yBase + wave3d + ripple;
                if (p === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }

            ctx.strokeStyle = `rgba(255, ${Math.round(80 + depth * 75)}, ${Math.round(95 + depth * 75)}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.9 + depth * 1.3;
            ctx.stroke();
        }

        if (!prefersReduced) {
            requestAnimationFrame(draw);
        }
    }

    requestAnimationFrame(draw);
})();
