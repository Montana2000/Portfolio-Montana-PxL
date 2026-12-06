/* Encre fluide interactive (WebGL2) : repli automatique sur les lueurs CSS si indisponible */
(() => {
    try {
        const cv = document.getElementById('ink');
        const hero = document.getElementById('accueil');
        if (!cv || !hero) return;
        if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;

        const gl = cv.getContext('webgl2', {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false
        });
        if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;

        const V = '#version 300 es\nout vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0,1);}';
        const H = '#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 vUv;out vec4 o;uniform vec2 t;';

        const compileProgram = frag => {
            const p = gl.createProgram();
            [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, H + frag]].forEach(([type, src]) => {
                const sh = gl.createShader(type);
                gl.shaderSource(sh, src);
                gl.compileShader(sh);
                gl.attachShader(p, sh);
            });
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('WebGL program link failed');
            const uniforms = {};
            return {
                p,
                u: name => (uniforms[name] ??= gl.getUniformLocation(p, name))
            };
        };

        const N = 'vec2(t.x,0)';
        const M = 'vec2(0,t.y)';
        const pr = {
            curl: compileProgram(`uniform sampler2D V;void main(){float L=texture(V,vUv-${N}).y,R=texture(V,vUv+${N}).y,T=texture(V,vUv+${M}).x,B=texture(V,vUv-${M}).x;o=vec4(.5*(R-L-T+B),0,0,1);}`),
            vort: compileProgram(`uniform sampler2D V,C;uniform float k,dt;void main(){float L=texture(C,vUv-${N}).x,R=texture(C,vUv+${N}).x,T=texture(C,vUv+${M}).x,B=texture(C,vUv-${M}).x,c=texture(C,vUv).x;vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+1e-4;f*=k*c;f.y*=-1.;o=vec4(texture(V,vUv).xy+f*dt,0,1);}`),
            div: compileProgram(`uniform sampler2D V;void main(){float L=texture(V,vUv-${N}).x,R=texture(V,vUv+${N}).x,T=texture(V,vUv+${M}).y,B=texture(V,vUv-${M}).y;o=vec4(.5*(R-L+T-B),0,0,1);}`),
            clr: compileProgram('uniform sampler2D S;uniform float v;void main(){o=v*texture(S,vUv);}'),
            prs: compileProgram(`uniform sampler2D P,D;void main(){float L=texture(P,vUv-${N}).x,R=texture(P,vUv+${N}).x,T=texture(P,vUv+${M}).x,B=texture(P,vUv-${M}).x;o=vec4((L+R+T+B-texture(D,vUv).x)*.25,0,0,1);}`),
            grad: compileProgram(`uniform sampler2D P,V;void main(){float L=texture(P,vUv-${N}).x,R=texture(P,vUv+${N}).x,T=texture(P,vUv+${M}).x,B=texture(P,vUv-${M}).x;o=vec4(texture(V,vUv).xy-vec2(R-L,T-B),0,1);}`),
            adv: compileProgram('uniform sampler2D V,S;uniform float dt,dis;void main(){o=texture(S,vUv-dt*texture(V,vUv).xy*t)/(1.+dis*dt);}'),
            spl: compileProgram('uniform sampler2D S;uniform vec2 p;uniform vec3 c;uniform float a,r;void main(){vec2 d=vUv-p;d.x*=a;o=vec4(texture(S,vUv).rgb+exp(-dot(d,d)/r)*c,1);}'),
            rad: compileProgram('uniform sampler2D S;uniform vec2 p,f;uniform float a,r,k;void main(){vec2 d=vUv-p;d.x*=a;float g=exp(-dot(d,d)/r);o=vec4(texture(S,vUv).xy+vec2(d.x/a,d.y)/sqrt(r)*k*g+f*g,0,1);}'),
            ring: compileProgram('uniform sampler2D S;uniform vec2 p;uniform vec3 c;uniform float a,r,w;void main(){vec2 d=vUv-p;d.x*=a;float l=length(d);o=vec4(texture(S,vUv).rgb+exp(-pow(l-r,2.)/w)*c,1);}'),
            dsp: compileProgram('uniform sampler2D D;void main(){vec3 c=texture(D,vUv).rgb;c=c/(1.+c);o=vec4(c,max(c.r,max(c.g,c.b)));}')
        };

        const createFBO = (w, h) => {
            const tx = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tx);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
            [
                [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
                [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
                [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
            ].forEach(([param, val]) => gl.texParameteri(gl.TEXTURE_2D, param, val));

            const fb = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
            gl.viewport(0, 0, w, h);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            return { tx, fb, w, h };
        };

        const createDoubleFBO = (w, h) => {
            const d = {
                a: createFBO(w, h),
                b: createFBO(w, h),
                sw() {
                    [d.a, d.b] = [d.b, d.a];
                }
            };
            return d;
        };

        let vel, dye, prs_, cur, dv, tx_, ty_, cw = 0, ch = 0;

        const run = (prog, target, textures, setUniforms) => {
            gl.useProgram(prog.p);
            gl.uniform2f(prog.u('t'), tx_, ty_);
            let unit = 0;
            for (const key in textures) {
                gl.activeTexture(gl.TEXTURE0 + unit);
                gl.bindTexture(gl.TEXTURE_2D, textures[key]);
                gl.uniform1i(prog.u(key), unit++);
            }
            if (setUniforms) setUniforms(prog.u);
            gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
            gl.viewport(0, 0, target ? target.w : cv.width, target ? target.h : cv.height);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };

        const setup = () => {
            cw = hero.clientWidth;
            ch = hero.clientHeight;
            cv.width = cw;
            cv.height = ch;
            const aspect = cw / ch;
            const sizeFor = r => (aspect >= 1 ? [Math.round(r * aspect), r] : [r, Math.round(r / aspect)]);
            const [vw, vh] = sizeFor(128);
            const [dw, dh] = sizeFor(512);
            tx_ = 1 / vw;
            ty_ = 1 / vh;
            vel = createDoubleFBO(vw, vh);
            dye = createDoubleFBO(dw, dh);
            prs_ = createDoubleFBO(vw, vh);
            cur = createFBO(vw, vh);
            dv = createFBO(vw, vh);
        };

        const hues = [0.07, 0.83, 0.62, 0.38, 0.11];
        let hi = 0;
        let ht = 0;

        const hslToRgb = h => {
            const f = n => {
                const k = (n + h * 6) % 6;
                return 1 - Math.max(0, Math.min(k, 4 - k, 1));
            };
            return [f(5), f(3), f(1)];
        };

        const splat = (x, y, dx, dy, color) => {
            const aspect = cw / ch;
            run(pr.spl, vel.b, { S: vel.a.tx }, u => {
                gl.uniform2f(u('p'), x, y);
                gl.uniform3f(u('c'), dx, dy, 0);
                gl.uniform1f(u('a'), aspect);
                gl.uniform1f(u('r'), 0.002);
            });
            vel.sw();

            run(pr.spl, dye.b, { S: dye.a.tx }, u => {
                gl.uniform2f(u('p'), x, y);
                gl.uniform3f(u('c'), color[0], color[1], color[2]);
                gl.uniform1f(u('a'), aspect);
                gl.uniform1f(u('r'), 0.0016);
            });
            dye.sw();
        };

        let lastRingTime = 0;
        const jelly = (x, y, dx, dy, color) => {
            const aspect = cw / ch;
            const now = performance.now();
            splat(x, y, dx * 2800, dy * 2800, color);
            if (now - lastRingTime < 110) return;
            lastRingTime = now;

            run(pr.rad, vel.b, { S: vel.a.tx }, u => {
                gl.uniform2f(u('p'), x, y);
                gl.uniform2f(u('f'), dx * 1600, dy * 1600);
                gl.uniform1f(u('a'), aspect);
                gl.uniform1f(u('r'), 0.008);
                gl.uniform1f(u('k'), 9);
            });
            vel.sw();

            run(pr.ring, dye.b, { S: dye.a.tx }, u => {
                gl.uniform2f(u('p'), x, y);
                gl.uniform3f(u('c'), color[0] * 1.4, color[1] * 1.4, color[2] * 1.4);
                gl.uniform1f(u('a'), aspect);
                gl.uniform1f(u('r'), 0.035);
                gl.uniform1f(u('w'), 0.0003);
            });
            dye.sw();
        };

        const step = dt => {
            run(pr.curl, cur, { V: vel.a.tx });
            run(pr.vort, vel.b, { V: vel.a.tx, C: cur.tx }, u => {
                gl.uniform1f(u('k'), 9);
                gl.uniform1f(u('dt'), dt);
            });
            vel.sw();

            run(pr.div, dv, { V: vel.a.tx });
            run(pr.clr, prs_.b, { S: prs_.a.tx }, u => gl.uniform1f(u('v'), 0.8));
            prs_.sw();

            for (let i = 0; i < 20; i++) {
                run(pr.prs, prs_.b, { P: prs_.a.tx, D: dv.tx });
                prs_.sw();
            }

            run(pr.grad, vel.b, { P: prs_.a.tx, V: vel.a.tx });
            vel.sw();

            run(pr.adv, vel.b, { V: vel.a.tx, S: vel.a.tx }, u => {
                gl.uniform1f(u('dt'), dt);
                gl.uniform1f(u('dis'), 1.2);
            });
            vel.sw();

            run(pr.adv, dye.b, { V: vel.a.tx, S: dye.a.tx }, u => {
                gl.uniform1f(u('dt'), dt);
                gl.uniform1f(u('dis'), 1);
            });
            dye.sw();

            run(pr.dsp, null, { D: dye.a.tx });
        };

        let px = -1;
        let py = -1;
        window.addEventListener('pointermove', e => {
            const r = hero.getBoundingClientRect();
            if (!cw || e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) {
                px = -1;
                return;
            }
            const x = (e.clientX - r.left) / r.width;
            const y = 1 - (e.clientY - r.top) / r.height;
            if (px >= 0 && (x !== px || y !== py)) {
                const now = performance.now();
                if (now - ht > 600) {
                    hi = (hi + 1) % hues.length;
                    ht = now;
                }
                jelly(
                    x,
                    y,
                    (x - px) * (r.width / r.height),
                    y - py,
                    hslToRgb(hues[hi] + (Math.random() - 0.5) * 0.05).map(v => v * 0.15)
                );
            }
            px = x;
            py = y;
        }, { passive: true });

        setup();
        let vis = true;
        let last = performance.now();
        let ok = false;

        new IntersectionObserver(entries => {
            vis = entries[0].isIntersecting;
        }).observe(hero);

        new ResizeObserver(() => {
            if (hero.clientWidth !== cw || Math.abs(hero.clientHeight - ch) > 100) {
                setup();
            }
        }).observe(hero);

        const loop = now => {
            const dt = Math.min((now - last) / 1000, 0.0167);
            last = now;
            if (vis && !document.hidden) {
                try {
                    step(dt);
                    if (!ok) {
                        ok = true;
                        hero.classList.add('fx');
                    }
                } catch (e) {
                    hero.classList.remove('fx');
                    return;
                }
            }
            requestAnimationFrame(loop);
        };

        requestAnimationFrame(loop);
    } catch (e) {}
})();
