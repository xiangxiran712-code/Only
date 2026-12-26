/* =====================================================================
   DOSSIER // MODULE: CHAMBER 3D (夜室 · 独立 3D WebGL 模块)
   ===================================================================== */
(function installDossier3DChamberModule() {
    if (window.__dossier3DChamberLoaded) return;
    window.__dossier3DChamberLoaded = true;

    // 1. 挂载 3D 夜室专属样式（严格限定 :not(.is-2d-mode)，绝不干扰 2D 雅室）
    const CHAMBER_3D_CSS = `
        #view-features:not(.is-2d-mode) {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100dvh;
            z-index: 90;
            background: #07090e;
            overflow: hidden;
            user-select: none;
            touch-action: none;
        }
        #view-features:not(.is-2d-mode).active {
            display: block;
        }
        #webgl-chamber-canvas {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            outline: none;
            display: block;
        }
        .gladiolus-fine-labels {
            position: absolute;
            top: 48%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: min(85vw, 240px);
            height: 240px;
            pointer-events: none;
            visibility: hidden;
            opacity: 0;
            transition: opacity 0.38s 0.25s ease, visibility 0s linear 0.38s;
            z-index: 95;
        }
        .gladiolus-fine-labels.visible {
            visibility: visible;
            opacity: 1;
            transition: opacity 0.38s 0.25s ease, visibility 0s linear 0s;
        }
        .gladiolus-fine-labels .fine-spec-item {
            pointer-events: none;
        }
        .gladiolus-fine-labels.visible.interactive .fine-spec-item {
            pointer-events: auto;
        }
        .fine-spec-item {
            position: absolute;
            display: flex;
            align-items: center;
            cursor: pointer;
            transition: transform 0.2s ease, opacity 0.2s ease;
        }
        .fine-spec-item:hover {
            transform: scale(1.05);
        }
        .fine-spec-item:hover .spec-text {
            border-color: rgba(255, 255, 255, 0.9);
            background: rgba(255, 255, 255, 0.25);
        }
        .spec-stem {
            height: 1px;
            background: rgba(255, 255, 255, 0.4);
            position: relative;
        }
        .spec-dot {
            position: absolute;
            width: 3px;
            height: 3px;
            border-radius: 50%;
            background: #ffffff;
            box-shadow: 0 0 5px rgba(255, 255, 255, 0.8);
            top: -1px;
        }
        .fine-spec-item.left-aligned .spec-dot { left: 0; }
        .fine-spec-item.right-aligned .spec-dot { right: 0; }
        .spec-text {
            font-family: var(--font-sans);
            font-size: 7px;
            font-weight: 500;
            letter-spacing: 1px;
            color: #f7f6f2;
            padding: 2px 6px;
            background: rgba(255, 255, 255, 0.12);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 0.5px solid rgba(255, 255, 255, 0.35);
            border-radius: 2px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            white-space: nowrap;
        }
        .chamber-return-hud {
            position: absolute;
            top: 24px;
            left: 20px;
            display: flex;
            align-items: center;
            gap: 8px;
            z-index: 100;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.35s ease;
        }
        .chamber-return-hud.visible {
            opacity: 1;
            pointer-events: auto;
        }
        .hud-tag {
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(14px);
            border: 1px solid rgba(255, 255, 255, 0.2);
            color: #d8d5cb;
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            letter-spacing: 1px;
            padding: 4px 10px;
            border-radius: 20px;
            cursor: pointer;
            transition: all 0.2s;
        }
        .hud-tag:hover {
            background: rgba(255, 255, 255, 0.22);
            color: #ffffff;
        }
        .chamber-light-toast {
            position: absolute;
            top: 24px;
            right: 20px;
            z-index: 105;
            padding: 5px 12px;
            border-radius: 18px;
            background: rgba(20, 21, 26, 0.62);
            backdrop-filter: blur(14px);
            -webkit-backdrop-filter: blur(14px);
            border: 1px solid rgba(255, 255, 255, 0.20);
            color: #ece8df;
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            letter-spacing: 1px;
            pointer-events: none;
            opacity: 0;
            transform: translateY(-6px);
            transition: opacity 0.3s ease, transform 0.3s ease;
        }
        .chamber-light-toast.visible {
            opacity: 1;
            transform: translateY(0);
        }
    `;

    if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
        window.DossierBus.mountStyle('dossier-chamber-3d-style', CHAMBER_3D_CSS);
    } else if (!document.getElementById('dossier-chamber-3d-style')) {
        const st = document.createElement('style');
        st.id = 'dossier-chamber-3d-style';
        st.textContent = CHAMBER_3D_CSS;
        document.head.appendChild(st);
    }

    // 2. 自动向 #view-features 注入 3D 画布与特写 HUD（插在 2D 画板之前）
    function ensureChamber3DDom() {
        const view = document.getElementById('view-features');
        if (!view || document.getElementById('webgl-chamber-canvas')) return;

        const tpl = document.createElement('template');
        tpl.innerHTML = `
            <canvas id="webgl-chamber-canvas"></canvas>
            <div class="gladiolus-fine-labels" id="gladiolus-labels-hud">
                <div class="fine-spec-item left-aligned" style="top: 22px; left: 0px;" onclick="handleChamberAction('reading', event)">
                    <div class="spec-dot"></div>
                    <div class="spec-stem" style="width: 28px;"></div>
                    <div class="spec-text">阅微 // READING</div>
                </div>
                <div class="fine-spec-item right-aligned" style="top: 68px; right: 2px;" onclick="handleChamberAction('forum', event)">
                    <div class="spec-text">清谈 // FORUM</div>
                    <div class="spec-stem" style="width: 24px;"></div>
                    <div class="spec-dot"></div>
                </div>
                <div class="fine-spec-item left-aligned" style="top: 122px; left: 8px;" onclick="handleChamberAction('space', event)">
                    <div class="spec-dot"></div>
                    <div class="spec-stem" style="width: 32px;"></div>
                    <div class="spec-text">连理 // SPACE</div>
                </div>
                <div class="fine-spec-item right-aligned" style="top: 172px; right: 10px;" onclick="handleChamberAction('pending', event)">
                    <div class="spec-text">留白 // PENDING</div>
                    <div class="spec-stem" style="width: 30px;"></div>
                    <div class="spec-dot"></div>
                </div>
            </div>
            <div class="chamber-return-hud" id="chamber-return-hud">
                <button class="hud-tag" onclick="reset3DCameraOverview(event)">← 全景 // OVERVIEW</button>
            </div>
            <div class="chamber-light-toast" id="chamber-light-toast">灯境 // 暖色光</div>
        `.trim();

        const board2D = document.getElementById('features-2d-board');
        if (board2D) {
            view.insertBefore(tpl.content, board2D);
        } else {
            view.appendChild(tpl.content);
        }
    }

    ensureChamber3DDom();

    // 3. WebGL 梦境夜室核心引擎
    let scene3D, camera3D, renderer3D, glowSpriteTex;
    let potGroup, speakerGroup, waveBars = [], starField, driftingConstellationGroup, crescentMoonGroup;
    let leftCurtainMesh, rightCurtainMesh, leftDrapeMesh, rightDrapeMesh, curtainCoveMat, curtainCoveLight, flowerPointLight;
    let curtainOpenFactor = 1.0;
    let curtainTargetOpen = 1.0;
    let curtainDrapeDirty = true;
    let floorLampGroup, roomAmbientLight, roomCeilingLight, roomFrontFillLight, roomSkyLight, roomDeskLight, lampPointLight, lampDiffuserMat, lampHaloSprite;
    let roomLightMode = ['warm', 'cool', 'neutral'].includes(localStorage.getItem('dossier_3d_light_mode'))
        ? localStorage.getItem('dossier_3d_light_mode')
        : 'warm';
    let roomLightToastTimer = null;

    const ROOM_LIGHT_PRESETS = {
        warm: {
            label: '暖色光',
            hemiSky: 0xfff3e3, hemiGround: 0x3b3a3c, hemiInt: 0.86,
            ceilCol: 0xffefd8, ceilInt: 1.05,
            frontCol: 0xfff4e6, frontInt: 0.26,
            skyCol: 0xebeef5, skyInt: 0.34,
            deskCol: 0xffefd9, deskInt: 0.38,
            lampCol: 0xffe4c2, lampInt: 0.62,
            diffuserCol: 0x101114, diffuserEmissive: 0xffd199, diffuserEmissiveInt: 0.12,
            haloCol: 0xffe0b8, haloOp: 0.15,
            exposure: 1.04
        },
        cool: {
            label: '冷色光',
            hemiSky: 0xeaf2fc, hemiGround: 0x323946, hemiInt: 0.86,
            ceilCol: 0xe8f0fa, ceilInt: 1.06,
            frontCol: 0xf0f5fc, frontInt: 0.26,
            skyCol: 0xdfeafb, skyInt: 0.38,
            deskCol: 0xe8f0fb, deskInt: 0.36,
            lampCol: 0xdceafc, lampInt: 0.58,
            diffuserCol: 0x101114, diffuserEmissive: 0xc2d8fa, diffuserEmissiveInt: 0.12,
            haloCol: 0xd2e4fc, haloOp: 0.14,
            exposure: 1.02
        },
        neutral: {
            label: '正常光',
            hemiSky: 0xf4f5f7, hemiGround: 0x3a3c42, hemiInt: 0.92,
            ceilCol: 0xf9fafb, ceilInt: 1.10,
            frontCol: 0xffffff, frontInt: 0.28,
            skyCol: 0xf0f2f6, skyInt: 0.36,
            deskCol: 0xf7f8fa, deskInt: 0.38,
            lampCol: 0xf5f6f8, lampInt: 0.60,
            diffuserCol: 0x101114, diffuserEmissive: 0xe2e6ee, diffuserEmissiveInt: 0.10,
            haloCol: 0xeef1f7, haloOp: 0.12,
            exposure: 1.06
        }
    };

    function showChamberLightToast(text) {
        const el = document.getElementById('chamber-light-toast');
        if (!el) return;
        el.innerText = text;
        el.classList.add('visible');
        if (roomLightToastTimer) clearTimeout(roomLightToastTimer);
        roomLightToastTimer = setTimeout(() => el.classList.remove('visible'), 1800);
    }

    function cycleRoomLightMode() {
        const order = ['warm', 'cool', 'neutral'];
        roomLightMode = order[(order.indexOf(roomLightMode) + 1) % order.length];
        try { localStorage.setItem('dossier_3d_light_mode', roomLightMode); } catch (e) {}
        const p = ROOM_LIGHT_PRESETS[roomLightMode] || ROOM_LIGHT_PRESETS.warm;
        showChamberLightToast(`灯境 // ${p.label}`);
    }

    let birdcageGroup, cageDoorPivot, birdPerchAnchor, birdcageHitbox;
    let luminousBirdGroup, birdHeadPivot, birdLegsGroup, birdLeftWingPivot, birdRightWingPivot, birdLeftOuterWing, birdRightOuterWing, birdTailPivot, birdTailMidPivot;
    let birdPointLight, birdAuraSprite;
    let birdTrailPoints, birdTrailGeo, birdTrailPositions, birdTrailPool = [], birdTrailSpawnAcc = 0;
    let birdRibbons = [], birdLeftTipAnchor, birdRightTipAnchor, birdCoreTrailAnchor;
    let birdFlightCurve = null;
    let birdBankAngle = 0;
    let cageState = 'closed';
    let birdFlightState = 'perched';
    let birdFlightProgress = 0;
    let birdFlutterBoost = 0;
    let closeCageAfterReturn = false;
    let lastFrameElapsed = 0;
    let isChamberFocused = false;
    let isWebGlInitialized = false;
    let clock3D = typeof THREE !== 'undefined' ? new THREE.Clock() : null;

    const camTargetPos = typeof THREE !== 'undefined'
        ? new THREE.Vector3(0, 1.5, 7.2)
        : { x: 0, y: 1.5, z: 7.2, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };

    function updateCameraViewportConfig() {
        if (!camera3D) return;
        const aspect = window.innerWidth / window.innerHeight;
        camera3D.aspect = aspect;

        if (aspect < 1.0) {
            camera3D.fov = 60;
            if (!isChamberFocused) camTargetPos.set(0, 1.42, 7.45);
        } else {
            camera3D.fov = 50;
            if (!isChamberFocused) camTargetPos.set(0, 1.40, 7.05);
        }
        camera3D.updateProjectionMatrix();
        if (renderer3D) renderer3D.setSize(window.innerWidth, window.innerHeight);
    }

    function initWebGLChamber() {
        ensureChamber3DDom();
        if (isWebGlInitialized || typeof THREE === 'undefined') return;
        if (!clock3D) clock3D = new THREE.Clock();
        const canvas = document.getElementById('webgl-chamber-canvas');
        if (!canvas) return;

        scene3D = new THREE.Scene();
        scene3D.background = new THREE.Color(0x090b10);
        scene3D.fog = new THREE.FogExp2(0x0d1017, 0.012);

        camera3D = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
        camera3D.position.set(0, 1.42, 7.45);

        renderer3D = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
        renderer3D.setSize(window.innerWidth, window.innerHeight);
        renderer3D.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer3D.toneMapping = THREE.ACESFilmicToneMapping;
        renderer3D.toneMappingExposure = 1.30;

        canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
        }, false);

        const persistentDataTextures = [];
        function canvasToSafeDataTexture(srcCanvas, options = {}) {
            const ctx2d = srcCanvas.getContext('2d');
            const imgData = ctx2d.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
            const pixels = new Uint8Array(imgData.data);
            const tex = new THREE.DataTexture(pixels, srcCanvas.width, srcCanvas.height, THREE.RGBAFormat);
            tex.flipY = true;
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            if (options.repeat) {
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.repeat.set(options.repeat[0], options.repeat[1]);
            }
            tex.needsUpdate = true;
            persistentDataTextures.push(tex);
            return tex;
        }

        canvas.addEventListener('webglcontextrestored', () => {
            if (glowSpriteTex) glowSpriteTex.needsUpdate = true;
            persistentDataTextures.forEach(t => { if (t) t.needsUpdate = true; });
            updateCameraViewportConfig();
        }, false);

        const initP = ROOM_LIGHT_PRESETS[roomLightMode] || ROOM_LIGHT_PRESETS.warm;
        renderer3D.toneMappingExposure = initP.exposure;

        roomAmbientLight = new THREE.HemisphereLight(initP.hemiSky, initP.hemiGround, initP.hemiInt);
        scene3D.add(roomAmbientLight);

        roomCeilingLight = new THREE.PointLight(initP.ceilCol, initP.ceilInt, 20, 1.0);
        roomCeilingLight.position.set(0.25, 5.15, 2.35);
        scene3D.add(roomCeilingLight);

        roomFrontFillLight = new THREE.DirectionalLight(initP.frontCol, initP.frontInt);
        roomFrontFillLight.position.set(0.4, 3.6, 7.2);
        scene3D.add(roomFrontFillLight);

        roomSkyLight = new THREE.DirectionalLight(initP.skyCol, initP.skyInt);
        roomSkyLight.position.set(2.8, 6.2, -3.5);
        scene3D.add(roomSkyLight);

        roomDeskLight = new THREE.PointLight(initP.deskCol, initP.deskInt, 10, 1.2);
        roomDeskLight.position.set(-0.25, 2.15, 3.6);
        scene3D.add(roomDeskLight);

        flowerPointLight = new THREE.PointLight(0xe05d4e, 1.35, 3.2);
        flowerPointLight.position.set(0.45, 2.1, -0.35);
        scene3D.add(flowerPointLight);

        function createSoftGlowTexture() {
            const size = 64;
            const data = new Uint8Array(size * size * 4);
            const half = size * 0.5;
            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    const dx = (x + 0.5 - half) / half;
                    const dy = (y + 0.5 - half) / half;
                    const dist = Math.min(1, Math.sqrt(dx * dx + dy * dy));
                    let r, g, b, a;
                    if (dist <= 0.25) {
                        const t = dist / 0.25;
                        r = 255 - 35 * t;
                        g = 255 - 19 * t;
                        b = 255;
                        a = 1.0 - 0.25 * t;
                    } else if (dist <= 0.6) {
                        const t = (dist - 0.25) / 0.35;
                        r = 220 - 40 * t;
                        g = 236 - 26 * t;
                        b = 255 - 5 * t;
                        a = 0.75 - 0.55 * t;
                    } else {
                        const t = (dist - 0.6) / 0.4;
                        r = 180;
                        g = 210;
                        b = 250;
                        a = Math.max(0, 0.2 * (1 - t));
                    }
                    const idx = (y * size + x) * 4;
                    data[idx] = Math.round(r);
                    data[idx + 1] = Math.round(g);
                    data[idx + 2] = Math.round(b);
                    data[idx + 3] = Math.round(a * 255);
                }
            }
            const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
            return tex;
        }
        glowSpriteTex = createSoftGlowTexture();

        // 窗外天文摄影级冷月
        crescentMoonGroup = new THREE.Group();
        crescentMoonGroup.position.set(1.25, 3.85, -6.2);

        const realisticMoonTex = (function createRealisticMoonTexture() {
            const size = 512;
            const cx = size * 0.5;
            const cy = size * 0.5;
            const R = size * 0.36;

            const albedoCanvas = document.createElement('canvas');
            albedoCanvas.width = size;
            albedoCanvas.height = size;
            const aCtx = albedoCanvas.getContext('2d');

            aCtx.fillStyle = '#dde5f0';
            aCtx.fillRect(0, 0, size, size);

            const mariaSeeds = [
                [-0.36, -0.22, 0.42, 0.28], [-0.14, -0.34, 0.36, 0.24],
                [0.12, -0.18, 0.44, 0.26],  [-0.45, 0.14, 0.34, 0.22],
                [-0.08, 0.08, 0.38, 0.20],  [0.28, 0.16, 0.34, 0.22],
                [-0.24, 0.36, 0.30, 0.18],  [0.05, -0.46, 0.28, 0.18],
                [-0.58, -0.06, 0.26, 0.24], [0.42, -0.28, 0.28, 0.20]
            ];
            mariaSeeds.forEach(([ox, oy, rad, alpha]) => {
                const gx = cx + ox * R;
                const gy = cy + oy * R;
                const gr = rad * R;
                const g = aCtx.createRadialGradient(gx, gy, gr * 0.12, gx, gy, gr);
                g.addColorStop(0, `rgba(98, 109, 126, ${alpha})`);
                g.addColorStop(0.65, `rgba(124, 134, 150, ${alpha * 0.45})`);
                g.addColorStop(1, 'rgba(221, 229, 240, 0)');
                aCtx.fillStyle = g;
                aCtx.beginPath();
                aCtx.arc(gx, gy, gr, 0, Math.PI * 2);
                aCtx.fill();
            });

            let seed = 9137;
            const nextRand = () => {
                seed = (seed * 16807) % 2147483647;
                return (seed - 1) / 2147483646;
            };
            for (let k = 0; k < 70; k++) {
                const ang = nextRand() * Math.PI * 2;
                const dist = Math.sqrt(nextRand()) * R * 0.94;
                const px = cx + Math.cos(ang) * dist;
                const py = cy + Math.sin(ang) * dist;
                const cr = (2.5 + nextRand() * 14);
                const cg = aCtx.createRadialGradient(px + cr * 0.18, py - cr * 0.14, cr * 0.1, px, py, cr);
                cg.addColorStop(0, 'rgba(105, 114, 130, 0.22)');
                cg.addColorStop(0.75, 'rgba(130, 140, 156, 0.08)');
                cg.addColorStop(1, 'rgba(221, 229, 240, 0)');
                aCtx.fillStyle = cg;
                aCtx.beginPath();
                aCtx.arc(px, py, cr, 0, Math.PI * 2);
                aCtx.fill();
                aCtx.strokeStyle = 'rgba(248, 252, 255, 0.16)';
                aCtx.lineWidth = 1;
                aCtx.beginPath();
                aCtx.arc(px - cr * 0.10, py + cr * 0.08, cr * 0.85, 0.2, Math.PI * 1.15);
                aCtx.stroke();
            }

            const srcData = aCtx.getImageData(0, 0, size, size).data;
            const outCanvas = document.createElement('canvas');
            outCanvas.width = size;
            outCanvas.height = size;
            const oCtx = outCanvas.getContext('2d');
            const outImg = oCtx.createImageData(size, size);
            const dst = outImg.data;

            const rawLx = -0.86, rawLy = 0.28, rawLz = -0.42;
            const lLen = Math.hypot(rawLx, rawLy, rawLz);
            const Lx = rawLx / lLen, Ly = rawLy / lLen, Lz = rawLz / lLen;

            for (let y = 0; y < size; y++) {
                for (let x = 0; x < size; x++) {
                    const nx = (x - cx) / R;
                    const ny = -(y - cy) / R;
                    const r2 = nx * nx + ny * ny;
                    const idx = (y * size + x) * 4;

                    if (r2 > 1.03) {
                        dst[idx + 3] = 0;
                        continue;
                    }

                    const dist = Math.sqrt(r2);
                    const edgeAlpha = dist <= 0.985 ? 1.0 : Math.max(0, 1 - (dist - 0.985) / 0.030);
                    const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, r2)));
                    const ndotl = nx * Lx + ny * Ly + nz * Lz;

                    let shade = 0;
                    if (ndotl > 0) {
                        const softTerm = Math.pow(ndotl, 0.72);
                        const lommel = ndotl / (ndotl + Math.max(0.18, nz * 0.65));
                        const limbSoft = 0.84 + 0.16 * Math.pow(nz, 0.45);
                        shade = Math.min(1.08, (softTerm * 0.55 + lommel * 0.62) * limbSoft);
                    }

                    const earthshine = 0.068 * (0.65 + 0.35 * nz);
                    const finalLit = Math.max(earthshine, shade);

                    const baseR = srcData[idx];
                    const baseG = srcData[idx + 1];
                    const baseB = srcData[idx + 2];

                    const coolMix = Math.max(0, 1 - shade * 2.2);
                    const r = Math.min(255, baseR * finalLit * (1 - coolMix * 0.28) + coolMix * 8);
                    const g = Math.min(255, baseG * finalLit * (1 - coolMix * 0.14) + coolMix * 12);
                    const b = Math.min(255, baseB * finalLit * (1 + coolMix * 0.12) + coolMix * 20);

                    dst[idx] = Math.round(r);
                    dst[idx + 1] = Math.round(g);
                    dst[idx + 2] = Math.round(b);
                    dst[idx + 3] = Math.round(edgeAlpha * 255);
                }
            }
            oCtx.putImageData(outImg, 0, 0);
            return canvasToSafeDataTexture(outCanvas);
        })();

        const moonDiscMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(1.52, 1.52),
            new THREE.MeshBasicMaterial({
                map: realisticMoonTex,
                transparent: true,
                opacity: 0.96,
                fog: false,
                depthWrite: false
            })
        );
        moonDiscMesh.frustumCulled = false;
        moonDiscMesh.renderOrder = -4;
        crescentMoonGroup.add(moonDiscMesh);

        const moonInnerGlow = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glowSpriteTex,
                color: 0xd8e6fa,
                transparent: true,
                opacity: 0.24,
                fog: false,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            })
        );
        moonInnerGlow.scale.set(2.05, 2.05, 1);
        moonInnerGlow.position.set(-0.24, 0.08, -0.05);
        moonInnerGlow.renderOrder = -5;
        moonInnerGlow.frustumCulled = false;
        crescentMoonGroup.add(moonInnerGlow);

        const moonOuterHalo = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glowSpriteTex,
                color: 0xaec5e8,
                transparent: true,
                opacity: 0.14,
                fog: false,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            })
        );
        moonOuterHalo.scale.set(4.2, 4.2, 1);
        moonOuterHalo.position.set(-0.18, 0.05, -0.10);
        moonOuterHalo.renderOrder = -6;
        moonOuterHalo.frustumCulled = false;
        crescentMoonGroup.add(moonOuterHalo);
        scene3D.add(crescentMoonGroup);

        // 窗外深空星空
        const starGeo = new THREE.BufferGeometry();
        const starCount = 550;
        const starPos = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount * 3; i += 3) {
            starPos[i] = (Math.random() - 0.5) * 22;
            starPos[i + 1] = Math.random() * 11 + 0.4;
            starPos[i + 2] = -5.5 - Math.random() * 8.5;
        }
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        const starMat = new THREE.PointsMaterial({
            size: 0.13,
            map: glowSpriteTex,
            color: 0xeaf2ff,
            transparent: true,
            opacity: 0.94,
            fog: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        starField = new THREE.Points(starGeo, starMat);
        starField.frustumCulled = false;
        starField.renderOrder = -10;
        scene3D.add(starField);

        // 室内游弋星图
        driftingConstellationGroup = new THREE.Group();
        const haloStarCount = 48;
        const haloPositions = new Float32Array(haloStarCount * 3);
        const starNodes = [];

        for (let i = 0; i < haloStarCount; i++) {
            const sx = (Math.random() - 0.5) * 4.6;
            const sy = Math.random() * 4.2 - 0.1;
            const sz = (Math.random() - 0.5) * 4.8 + 1.0;
            haloPositions[i * 3] = sx;
            haloPositions[i * 3 + 1] = sy;
            haloPositions[i * 3 + 2] = sz;
            starNodes.push(new THREE.Vector3(sx, sy, sz));
        }

        const haloStarGeo = new THREE.BufferGeometry();
        haloStarGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
        const haloStarMat = new THREE.PointsMaterial({
            size: 0.082,
            map: glowSpriteTex,
            color: 0xe6f0ff,
            transparent: true,
            opacity: 0.85,
            fog: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const haloStarsPoints = new THREE.Points(haloStarGeo, haloStarMat);
        haloStarsPoints.frustumCulled = false;
        haloStarsPoints.renderOrder = 5;
        driftingConstellationGroup.add(haloStarsPoints);

        const lineVertices = [];
        for (let i = 0; i < starNodes.length; i++) {
            for (let j = i + 1; j < starNodes.length; j++) {
                const dist = starNodes[i].distanceTo(starNodes[j]);
                if (dist < 0.78) {
                    lineVertices.push(starNodes[i].x, starNodes[i].y, starNodes[i].z);
                    lineVertices.push(starNodes[j].x, starNodes[j].y, starNodes[j].z);
                }
            }
        }
        const constLineGeo = new THREE.BufferGeometry();
        constLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVertices, 3));
        const constLineMat = new THREE.LineBasicMaterial({
            color: 0xa8ccf8,
            transparent: true,
            opacity: 0.18,
            fog: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const constLines = new THREE.LineSegments(constLineGeo, constLineMat);
        constLines.frustumCulled = false;
        constLines.renderOrder = 4;
        driftingConstellationGroup.add(constLines);
        scene3D.add(driftingConstellationGroup);

        // 建筑空间骨架
        const ROOM_FLOOR_Y = -0.36;
        const ROOM_CEIL_Y = 5.72;
        const ROOM_H = ROOM_CEIL_Y - ROOM_FLOOR_Y;

        const wallMat = new THREE.MeshStandardMaterial({
            color: 0x282a30,
            roughness: 0.88,
            metalness: 0.03
        });

        const marbleAssets = (function createLuxuryDarkMarbleTextures() {
            const size = 1024;
            const colCanvas = document.createElement('canvas');
            colCanvas.width = size;
            colCanvas.height = size;
            const ctx = colCanvas.getContext('2d');

            const roughCanvas = document.createElement('canvas');
            roughCanvas.width = size;
            roughCanvas.height = size;
            const rCtx = roughCanvas.getContext('2d');

            ctx.fillStyle = '#181a1f';
            ctx.fillRect(0, 0, size, size);
            rCtx.fillStyle = '#484848';
            rCtx.fillRect(0, 0, size, size);

            for (let c = 0; c < 46; c++) {
                const cx = Math.random() * size;
                const cy = Math.random() * size;
                const rad = 110 + Math.random() * 240;
                const isLighter = Math.random() > 0.42;
                const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
                g.addColorStop(0, isLighter ? 'rgba(54, 59, 70, 0.14)' : 'rgba(10, 11, 14, 0.22)');
                g.addColorStop(1, 'rgba(24, 26, 31, 0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, size, size);
            }

            function drawOrganicVein(startX, startY, angleRad, length, baseWidth, colorStr, steps = 90) {
                const pts = [];
                let x = startX;
                let y = startY;
                let a = angleRad;
                const stepLen = length / steps;
                for (let s = 0; s <= steps; s++) {
                    pts.push([x, y]);
                    a += (Math.sin(s * 0.22 + startX * 0.01) * 0.065) + (Math.random() - 0.5) * 0.09;
                    x += Math.cos(a) * stepLen;
                    y += Math.sin(a) * stepLen;
                }
                [
                    { ox: 0, oy: 0 }, { ox: size, oy: 0 }, { ox: -size, oy: 0 },
                    { ox: 0, oy: size }, { ox: 0, oy: -size }
                ].forEach(({ ox, oy }) => {
                    ctx.beginPath();
                    pts.forEach(([px, py], idx) => {
                        if (idx === 0) ctx.moveTo(px + ox, py + oy);
                        else ctx.lineTo(px + ox, py + oy);
                    });
                    ctx.strokeStyle = colorStr;
                    ctx.lineWidth = baseWidth;
                    ctx.lineCap = 'round';
                    ctx.stroke();

                    rCtx.beginPath();
                    pts.forEach(([px, py], idx) => {
                        if (idx === 0) rCtx.moveTo(px + ox, py + oy);
                        else rCtx.lineTo(px + ox, py + oy);
                    });
                    rCtx.strokeStyle = 'rgba(115, 115, 115, 0.25)';
                    rCtx.lineWidth = baseWidth * 1.4;
                    rCtx.stroke();
                });
            }

            for (let v = 0; v < 7; v++) {
                const sx = Math.random() * size;
                const sy = Math.random() * size;
                const ang = 0.52 + (Math.random() - 0.5) * 0.35;
                drawOrganicVein(sx, sy, ang, 700 + Math.random() * 550, 7 + Math.random() * 10, 'rgba(66, 72, 84, 0.16)');
                drawOrganicVein(sx + 2, sy - 2, ang, 620 + Math.random() * 480, 1.4 + Math.random() * 1.4, 'rgba(150, 160, 178, 0.22)');
            }
            for (let f = 0; f < 14; f++) {
                const sx = Math.random() * size;
                const sy = Math.random() * size;
                const ang = 0.45 + (Math.random() - 0.5) * 0.75;
                drawOrganicVein(sx, sy, ang, 240 + Math.random() * 340, 0.8 + Math.random() * 0.9, 'rgba(135, 146, 166, 0.16)', 48);
            }

            ctx.strokeStyle = 'rgba(7, 8, 10, 0.62)';
            ctx.lineWidth = 2.5;
            rCtx.strokeStyle = '#c8c8c8';
            rCtx.lineWidth = 4;
            [0, size / 2].forEach(p => {
                ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
                rCtx.beginPath(); rCtx.moveTo(p, 0); rCtx.lineTo(p, size); rCtx.stroke();
                rCtx.beginPath(); rCtx.moveTo(0, p); rCtx.lineTo(size, p); rCtx.stroke();
            });

            const map = canvasToSafeDataTexture(colCanvas, { repeat: [3.2, 3.8] });
            const roughnessMap = canvasToSafeDataTexture(roughCanvas, { repeat: [3.2, 3.8] });
            return { map, roughnessMap };
        })();

        const floorMat = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            map: marbleAssets.map,
            roughnessMap: marbleAssets.roughnessMap,
            roughness: 0.42,
            metalness: 0.08,
            clearcoat: 0.62,
            clearcoatRoughness: 0.20
        });
        const ceilMat = new THREE.MeshStandardMaterial({ color: 0x25272d, roughness: 0.90, metalness: 0.02 });
        const darkWalnutMat = new THREE.MeshStandardMaterial({ color: 0x23252b, roughness: 0.80, metalness: 0.05 });
        const bronzeTrimMat = new THREE.MeshStandardMaterial({ color: 0x454952, roughness: 0.32, metalness: 0.82 });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e2026, roughness: 0.38, metalness: 0.55 });

        const roomArchGroup = new THREE.Group();

        const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 11.5), floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(0.25, ROOM_FLOOR_Y, 3.9);
        floorMesh.frustumCulled = false;
        roomArchGroup.add(floorMesh);

        const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 11.5), ceilMat);
        ceilMesh.rotation.x = Math.PI / 2;
        ceilMesh.position.set(0.25, ROOM_CEIL_Y, 3.9);
        roomArchGroup.add(ceilMesh);

        const moonWashCanvas = document.createElement('canvas');
        moonWashCanvas.width = 256;
        moonWashCanvas.height = 256;
        const mwCtx = moonWashCanvas.getContext('2d');
        const mwGrad = mwCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
        mwGrad.addColorStop(0, 'rgba(210, 226, 250, 0.04)');
        mwGrad.addColorStop(0.55, 'rgba(180, 204, 238, 0.015)');
        mwGrad.addColorStop(1, 'rgba(180, 204, 238, 0)');
        mwCtx.fillStyle = mwGrad;
        mwCtx.fillRect(0, 0, 256, 256);
        const moonWashTex = new THREE.CanvasTexture(moonWashCanvas);
        const moonFloorPool = new THREE.Mesh(
            new THREE.PlaneGeometry(4.4, 3.6),
            new THREE.MeshBasicMaterial({
                map: moonWashTex,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            })
        );
        moonFloorPool.rotation.x = -Math.PI / 2;
        moonFloorPool.position.set(0.35, ROOM_FLOOR_Y + 0.003, 1.35);
        roomArchGroup.add(moonFloorPool);

        const LEFT_WALL_X = -2.65;
        const RIGHT_WALL_X = 3.15;
        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, ROOM_H, 11.2), wallMat);
        leftWall.position.set(LEFT_WALL_X, ROOM_FLOOR_Y + ROOM_H / 2, 4.1);
        roomArchGroup.add(leftWall);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, ROOM_H, 11.2), wallMat);
        rightWall.position.set(RIGHT_WALL_X, ROOM_FLOOR_Y + ROOM_H / 2, 4.1);
        roomArchGroup.add(rightWall);

        [LEFT_WALL_X + 0.085, RIGHT_WALL_X - 0.085].forEach(wx => {
            const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 11.0), darkWalnutMat);
            skirt.position.set(wx, ROOM_FLOOR_Y + 0.038, 4.1);
            roomArchGroup.add(skirt);
        });

        const WIN_LEFT = -1.52;
        const WIN_RIGHT = 2.22;
        const WIN_CENTER_X = (WIN_LEFT + WIN_RIGHT) / 2;
        const WIN_W = WIN_RIGHT - WIN_LEFT;
        const WIN_SILL_TOP_Y = 1.36;
        const WIN_HEAD_Y = 5.62;
        const BACK_WALL_Z = -1.06;

        const leftPierW = Math.max(0.5, WIN_LEFT - (LEFT_WALL_X - 0.2));
        const leftPier = new THREE.Mesh(new THREE.BoxGeometry(leftPierW, ROOM_H, 0.28), wallMat);
        leftPier.position.set(WIN_LEFT - leftPierW / 2, ROOM_FLOOR_Y + ROOM_H / 2, BACK_WALL_Z);
        roomArchGroup.add(leftPier);

        const rightPierW = Math.max(0.5, (RIGHT_WALL_X + 0.2) - WIN_RIGHT);
        const rightPier = new THREE.Mesh(new THREE.BoxGeometry(rightPierW, ROOM_H, 0.28), wallMat);
        rightPier.position.set(WIN_RIGHT + rightPierW / 2, ROOM_FLOOR_Y + ROOM_H / 2, BACK_WALL_Z);
        roomArchGroup.add(rightPier);

        const lintelH = ROOM_CEIL_Y - WIN_HEAD_Y + 0.14;
        const topLintel = new THREE.Mesh(new THREE.BoxGeometry(WIN_W + 0.1, lintelH, 0.34), wallMat);
        topLintel.position.set(WIN_CENTER_X, WIN_HEAD_Y + lintelH / 2, BACK_WALL_Z);
        roomArchGroup.add(topLintel);

        const bayBodyH = (WIN_SILL_TOP_Y - 0.08) - ROOM_FLOOR_Y;
        const bayBaseBody = new THREE.Mesh(new THREE.BoxGeometry(WIN_W + 0.06, bayBodyH, 1.10), wallMat);
        bayBaseBody.position.set(WIN_CENTER_X, ROOM_FLOOR_Y + bayBodyH / 2, -0.60);
        roomArchGroup.add(bayBaseBody);

        const bayToeKick = new THREE.Mesh(new THREE.BoxGeometry(WIN_W + 0.08, 0.06, 0.03), ceilMat);
        bayToeKick.position.set(WIN_CENTER_X, ROOM_FLOOR_Y + 0.03, -0.04);
        roomArchGroup.add(bayToeKick);

        const windowsill = new THREE.Mesh(
            new THREE.BoxGeometry(WIN_W + 0.22, 0.08, 1.24),
            new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.42, metalness: 0.18 })
        );
        windowsill.position.set(WIN_CENTER_X, WIN_SILL_TOP_Y - 0.04, -0.56);
        roomArchGroup.add(windowsill);

        const sillTrim = new THREE.Mesh(new THREE.BoxGeometry(WIN_W + 0.24, 0.010, 0.014), bronzeTrimMat);
        sillTrim.position.set(WIN_CENTER_X, WIN_SILL_TOP_Y - 0.004, 0.062);
        roomArchGroup.add(sillTrim);

        const winH = WIN_HEAD_Y - WIN_SILL_TOP_Y;
        const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.055, winH, 0.42), frameMat);
        leftJamb.position.set(WIN_LEFT + 0.025, WIN_SILL_TOP_Y + winH / 2, -1.16);
        roomArchGroup.add(leftJamb);

        const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.055, winH, 0.42), frameMat);
        rightJamb.position.set(WIN_RIGHT - 0.025, WIN_SILL_TOP_Y + winH / 2, -1.16);
        roomArchGroup.add(rightJamb);

        const topJamb = new THREE.Mesh(new THREE.BoxGeometry(WIN_W, 0.06, 0.42), frameMat);
        topJamb.position.set(WIN_CENTER_X, WIN_HEAD_Y - 0.02, -1.16);
        roomArchGroup.add(topJamb);

        [-0.42, 1.56].forEach(mx => {
            const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.026, winH, 0.045), frameMat);
            mullion.position.set(mx, WIN_SILL_TOP_Y + winH / 2, -1.24);
            roomArchGroup.add(mullion);
        });

        // 暗藏窗帘盒与灯带
        const SHEER_CURTAIN_Z = 0.22;
        const DRAPE_CURTAIN_Z = 0.36;
        const PELMET_FRONT_Z = 0.50;
        const PELMET_BOTTOM_Y = ROOM_CEIL_Y - 0.22;

        const pelmetFascia = new THREE.Mesh(new THREE.BoxGeometry(5.86, 0.24, 0.07), wallMat);
        pelmetFascia.position.set(WIN_CENTER_X, ROOM_CEIL_Y - 0.12, PELMET_FRONT_Z);
        roomArchGroup.add(pelmetFascia);

        curtainCoveMat = new THREE.MeshBasicMaterial({
            color: initP.diffuserEmissive,
            transparent: true,
            opacity: 0.62
        });
        const coveStrip = new THREE.Mesh(new THREE.BoxGeometry(5.52, 0.014, 0.018), curtainCoveMat);
        coveStrip.position.set(WIN_CENTER_X, PELMET_BOTTOM_Y + 0.04, PELMET_FRONT_Z - 0.042);
        roomArchGroup.add(coveStrip);

        curtainCoveLight = new THREE.PointLight(initP.lampCol, 0.45, 7.5, 1.35);
        curtainCoveLight.position.set(WIN_CENTER_X, PELMET_BOTTOM_Y - 0.10, DRAPE_CURTAIN_Z + 0.08);
        roomArchGroup.add(curtainCoveLight);

        const railMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.45, metalness: 0.6 });
        [SHEER_CURTAIN_Z, DRAPE_CURTAIN_Z].forEach(rz => {
            const track = new THREE.Mesh(new THREE.BoxGeometry(5.58, 0.018, 0.022), railMat);
            track.position.set(WIN_CENTER_X, ROOM_CEIL_Y - 0.06, rz);
            roomArchGroup.add(track);
        });

        // 落地灯
        floorLampGroup = new THREE.Group();
        floorLampGroup.position.set(-1.34, ROOM_FLOOR_Y, 0.98);

        const lampUnifiedMetalMat = new THREE.MeshStandardMaterial({
            color: 0x17181c,
            roughness: 0.38,
            metalness: 0.65
        });

        const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.182, 0.026, 48), lampUnifiedMetalMat);
        lampBase.position.y = 0.013;
        floorLampGroup.add(lampBase);

        const lampCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.028, 28), lampUnifiedMetalMat);
        lampCollar.position.y = 0.040;
        floorLampGroup.add(lampCollar);

        const poleH = 1.68;
        const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, poleH, 20), lampUnifiedMetalMat);
        lampStem.position.y = 0.050 + poleH / 2;
        floorLampGroup.add(lampStem);

        lampDiffuserMat = new THREE.MeshStandardMaterial({
            color: initP.diffuserCol,
            emissive: initP.diffuserEmissive,
            emissiveIntensity: initP.diffuserEmissiveInt * 0.78,
            roughness: 0.90,
            metalness: 0.0,
            side: THREE.DoubleSide
        });
        const shadeY = 1.82;
        const shadeH = 0.38;
        const shadeTopR = 0.185;
        const shadeBotR = 0.242;

        const lampShade = new THREE.Mesh(
            new THREE.CylinderGeometry(shadeTopR, shadeBotR, shadeH, 48, 1, true),
            lampDiffuserMat
        );
        lampShade.position.y = shadeY;
        floorLampGroup.add(lampShade);

        const shadeTopRim = new THREE.Mesh(new THREE.TorusGeometry(shadeTopR, 0.0035, 10, 48), lampUnifiedMetalMat);
        shadeTopRim.rotation.x = Math.PI / 2;
        shadeTopRim.position.y = shadeY + shadeH / 2;
        floorLampGroup.add(shadeTopRim);

        const shadeBotRim = new THREE.Mesh(new THREE.TorusGeometry(shadeBotR, 0.0038, 10, 48), lampUnifiedMetalMat);
        shadeBotRim.rotation.x = Math.PI / 2;
        shadeBotRim.position.y = shadeY - shadeH / 2;
        floorLampGroup.add(shadeBotRim);

        const bulbSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.06, 20), lampUnifiedMetalMat);
        bulbSocket.position.y = 1.72;
        floorLampGroup.add(bulbSocket);

        const bulbCore = new THREE.Mesh(
            new THREE.SphereGeometry(0.044, 20, 16),
            new THREE.MeshBasicMaterial({ color: 0xfff8eb })
        );
        bulbCore.position.y = 1.78;
        floorLampGroup.add(bulbCore);

        for (let sp = 0; sp < 3; sp++) {
            const ang = (sp * Math.PI * 2) / 3;
            const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, shadeTopR, 6), lampUnifiedMetalMat);
            spoke.rotation.z = Math.PI / 2;
            spoke.rotation.y = ang;
            spoke.position.set(Math.cos(ang) * shadeTopR * 0.5, shadeY + shadeH / 2 - 0.015, -Math.sin(ang) * shadeTopR * 0.5);
            floorLampGroup.add(spoke);
        }

        const beamCanvas = document.createElement('canvas');
        beamCanvas.width = 16;
        beamCanvas.height = 128;
        const bCtx = beamCanvas.getContext('2d');
        const bGrad = bCtx.createLinearGradient(0, 0, 0, 128);
        bGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.52)');
        bGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.26)');
        bGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.07)');
        bGrad.addColorStop(1.00, 'rgba(255, 255, 255, 0.00)');
        bCtx.fillStyle = bGrad;
        bCtx.fillRect(0, 0, 16, 128);
        const beamTex = new THREE.CanvasTexture(beamCanvas);

        const beamMat = new THREE.MeshBasicMaterial({
            map: beamTex,
            color: initP.haloCol,
            transparent: true,
            opacity: initP.haloOp * 1.45,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const beamH = shadeY - shadeH / 2 - 0.01;
        lampHaloSprite = new THREE.Mesh(
            new THREE.CylinderGeometry(0.215, 0.88, beamH, 40, 1, true),
            beamMat
        );
        lampHaloSprite.position.set(0, beamH / 2 + 0.01, 0);
        lampHaloSprite.raycast = () => {};
        floorLampGroup.add(lampHaloSprite);

        const floorSpotMat = new THREE.MeshBasicMaterial({
            map: glowSpriteTex,
            color: initP.haloCol,
            transparent: true,
            opacity: initP.haloOp * 1.35,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const lampFloorSpot = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.95), floorSpotMat);
        lampFloorSpot.rotation.x = -Math.PI / 2;
        lampFloorSpot.position.set(0, 0.007, 0);
        lampFloorSpot.raycast = () => {};
        floorLampGroup.add(lampFloorSpot);
        lampHaloSprite.userData.floorMat = floorSpotMat;

        const lampSpotTarget = new THREE.Object3D();
        lampSpotTarget.position.set(0, 0, 0);
        floorLampGroup.add(lampSpotTarget);

        lampPointLight = new THREE.SpotLight(initP.lampCol, initP.lampInt * 3.8, 6.2, Math.PI / 3.2, 0.82, 1.35);
        lampPointLight.position.set(0, shadeY + 0.04, 0);
        lampPointLight.target = lampSpotTarget;
        floorLampGroup.add(lampPointLight);

        const lampHitbox = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.20, 2.08, 14),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        lampHitbox.position.y = 1.04;
        floorLampGroup.add(lampHitbox);

        roomArchGroup.add(floorLampGroup);
        scene3D.add(roomArchGroup);

        // 双层蛇形电动落地帘
        const CURTAIN_TOP_Y = ROOM_CEIL_Y - 0.08;
        const CURTAIN_BOT_Y = ROOM_FLOOR_Y + 0.025;
        const CURTAIN_FULL_H = CURTAIN_TOP_Y - CURTAIN_BOT_Y;
        const CURTAIN_MID_Y = (CURTAIN_TOP_Y + CURTAIN_BOT_Y) / 2;

        const heavyDrapeMat = new THREE.MeshStandardMaterial({
            color: 0x181a1f,
            roughness: 0.82,
            metalness: 0.06,
            side: THREE.DoubleSide
        });

        function createTailoredCurtainMesh(segX, segY, mat, zPos, config) {
            const geo = new THREE.PlaneGeometry(1, CURTAIN_FULL_H, segX, segY);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(0, CURTAIN_MID_Y, zPos);
            mesh.userData = { ...config, halfH: CURTAIN_FULL_H / 2, segX, segY };
            return mesh;
        }

        leftDrapeMesh = createTailoredCurtainMesh(46, 22, heavyDrapeMat, DRAPE_CURTAIN_Z, {
            side: -1, anchorX: -2.54, openWidth: 1.00, closedWidth: 1.98, pleats: 5.5, maxDepth: 0.078
        });
        rightDrapeMesh = createTailoredCurtainMesh(46, 22, heavyDrapeMat, DRAPE_CURTAIN_Z, {
            side: 1, anchorX: 3.04, openWidth: 0.88, closedWidth: 1.88, pleats: 5.0, maxDepth: 0.078
        });
        scene3D.add(leftDrapeMesh, rightDrapeMesh);

        const sheerCurtainMat = new THREE.MeshPhysicalMaterial({
            color: 0xcbd2dd,
            transparent: true,
            opacity: 0.20,
            roughness: 0.55,
            metalness: 0.0,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        leftCurtainMesh = createTailoredCurtainMesh(28, 22, sheerCurtainMat, SHEER_CURTAIN_Z, {
            side: -1, anchorX: -2.42, openWidth: 1.32, closedWidth: 2.38, pleats: 7.5, maxDepth: 0.036
        });
        rightCurtainMesh = createTailoredCurtainMesh(28, 22, sheerCurtainMat, SHEER_CURTAIN_Z, {
            side: 1, anchorX: 2.92, openWidth: 1.24, closedWidth: 2.28, pleats: 7.0, maxDepth: 0.036
        });
        scene3D.add(leftCurtainMesh, rightCurtainMesh);
        curtainDrapeDirty = true;

        // 飘窗核心：曜黑花器 + 丝绒剑兰
        potGroup = new THREE.Group();
        potGroup.position.set(0.42, 1.36, -0.45);

        const vaseProfile = [
            new THREE.Vector2(0.001, 0.000), new THREE.Vector2(0.115, 0.000),
            new THREE.Vector2(0.122, 0.016), new THREE.Vector2(0.146, 0.095),
            new THREE.Vector2(0.198, 0.235), new THREE.Vector2(0.204, 0.318),
            new THREE.Vector2(0.175, 0.392), new THREE.Vector2(0.132, 0.434),
            new THREE.Vector2(0.138, 0.464), new THREE.Vector2(0.124, 0.468),
            new THREE.Vector2(0.114, 0.425)
        ];
        const vaseMat = new THREE.MeshPhysicalMaterial({
            color: 0x121418,
            roughness: 0.42,
            metalness: 0.16,
            clearcoat: 0.45,
            clearcoatRoughness: 0.35
        });
        potGroup.add(new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 48), vaseMat));

        const potNeckRing = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.0038, 10, 48), bronzeTrimMat);
        potNeckRing.rotation.x = Math.PI / 2;
        potNeckRing.position.y = 0.436;
        potGroup.add(potNeckRing);

        const soilMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.115, 0.115, 0.025, 32),
            new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.94, metalness: 0.05 })
        );
        soilMesh.position.y = 0.428;
        potGroup.add(soilMesh);

        const stemMat = new THREE.MeshStandardMaterial({ color: 0x1e2c24, roughness: 0.68, metalness: 0.04 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x1b2922, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
        const calyxMat = new THREE.MeshStandardMaterial({ color: 0x26382d, roughness: 0.65, side: THREE.DoubleSide });
        const velvetDeepMat = new THREE.MeshStandardMaterial({
            color: 0x7d1620, emissive: 0x260509, emissiveIntensity: 0.16,
            roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide
        });
        const velvetMidMat = new THREE.MeshStandardMaterial({
            color: 0xa8242e, emissive: 0x33070c, emissiveIntensity: 0.18,
            roughness: 0.64, metalness: 0.04, side: THREE.DoubleSide
        });
        const budVelvetMat = new THREE.MeshStandardMaterial({
            color: 0x6b121a, emissive: 0x220408, emissiveIntensity: 0.14, roughness: 0.68
        });
        const stamenFilMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 0.55 });
        const antherMat = new THREE.MeshStandardMaterial({ color: 0xc9a86c, roughness: 0.45, metalness: 0.2 });

        const leafSpecs = [
            { h: 1.04, w: 0.048, bend: 0.11, leanOut: 0.10, rotY: -0.95 },
            { h: 1.16, w: 0.050, bend: 0.10, leanOut: 0.07, rotY: -0.45 },
            { h: 0.96, w: 0.045, bend: 0.12, leanOut: 0.12, rotY:  0.55 },
            { h: 1.06, w: 0.048, bend: 0.10, leanOut: 0.09, rotY:  1.15 },
            { h: 0.92, w: 0.044, bend: 0.11, leanOut: 0.11, rotY:  2.25 },
            { h: 1.10, w: 0.049, bend: 0.09, leanOut: 0.08, rotY:  3.15 },
            { h: 0.98, w: 0.046, bend: 0.11, leanOut: 0.11, rotY:  4.25 }
        ];
        leafSpecs.forEach(ls => {
            const lGeo = new THREE.PlaneGeometry(ls.w, ls.h, 3, 16);
            const pos = lGeo.attributes.position;
            for (let k = 0; k < pos.count; k++) {
                const origX = pos.getX(k);
                const origY = pos.getY(k);
                const t = (origY + ls.h / 2) / ls.h;
                const widthProfile = Math.max(0.06, 0.45 * (1 - t) + Math.sin(Math.pow(t, 0.62) * Math.PI * 0.94) * (0.92 - t * 0.56));
                const creaseZ = Math.abs(origX / (ls.w * 0.5)) * 0.007 * (1 - t * 0.5);
                const bendCurve = t < 0.18 ? 0 : Math.pow((t - 0.18) / 0.82, 2.0) * ls.bend;
                pos.setX(k, origX * widthProfile);
                pos.setY(k, t * ls.h);
                pos.setZ(k, bendCurve + creaseZ);
            }
            lGeo.computeVertexNormals();
            const leafMesh = new THREE.Mesh(lGeo, leafMat);
            leafMesh.position.set(0, 0.35, 0);
            leafMesh.rotation.order = 'YXZ';
            leafMesh.rotation.set(ls.leanOut, ls.rotY, 0);
            potGroup.add(leafMesh);
        });

        function createRuffledGladiolusPetal(w, len, curlAmt, ruffleAmp) {
            const geo = new THREE.PlaneGeometry(w, len, 10, 12);
            const pos = geo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const u = pos.getX(i) / (w / 2);
                const v = (pos.getY(i) + len / 2) / len;
                const profile = Math.pow(Math.sin(Math.pow(v, 0.68) * Math.PI), 0.78);
                const px = pos.getX(i) * (0.20 + profile * 1.18);
                const py = v * len;
                const ruffle = Math.sin(u * Math.PI * 2.5 + v * 3.0) * ruffleAmp * Math.pow(v, 1.5) * Math.abs(u);
                const cup = (1 - u * u) * 0.016 * Math.sin(v * Math.PI);
                const reflex = Math.sin(v * Math.PI) * 0.022 - Math.pow(v, 2.1) * curlAmt;
                pos.setXYZ(i, px, py, cup + reflex + ruffle);
            }
            geo.computeVertexNormals();
            return geo;
        }

        const outerPetalGeo = createRuffledGladiolusPetal(0.072, 0.132, 0.048, 0.0085);
        const innerPetalGeo = createRuffledGladiolusPetal(0.060, 0.118, 0.036, 0.0105);
        const calyxGeo = createRuffledGladiolusPetal(0.030, 0.095, -0.015, 0.002);

        function createGladiolusBlossom(scale = 1.0, openness = 1.0) {
            const fl = new THREE.Group();
            fl.scale.setScalar(scale);

            [-0.38, 0.38].forEach(ang => {
                const bract = new THREE.Mesh(calyxGeo, calyxMat);
                bract.rotation.set(0.22, ang * 0.6, ang);
                bract.position.set(0, -0.018, -0.012);
                fl.add(bract);
            });

            const throat = new THREE.Mesh(
                new THREE.CylinderGeometry(0.020 * openness, 0.008, 0.048, 12, 1, true),
                velvetDeepMat
            );
            throat.rotation.x = Math.PI / 2;
            throat.position.z = 0.016;
            fl.add(throat);

            const outerAngles = [0, (Math.PI * 2) / 3 + 0.12, -(Math.PI * 2) / 3 - 0.12];
            outerAngles.forEach((az, i) => {
                const p = new THREE.Mesh(outerPetalGeo, velvetDeepMat);
                const spread = (i === 0 ? 0.56 : 0.74) * openness + 0.18;
                p.rotation.z = az;
                p.rotation.x = spread;
                p.position.z = 0.016;
                fl.add(p);
            });

            const innerAngles = [Math.PI / 3 - 0.08, -Math.PI / 3 + 0.08, Math.PI];
            innerAngles.forEach((az, i) => {
                const p = new THREE.Mesh(innerPetalGeo, velvetMidMat);
                const spread = (i === 2 ? 0.72 : 0.48) * openness + 0.15;
                p.rotation.z = az;
                p.rotation.x = spread;
                p.position.z = 0.022;
                fl.add(p);
            });

            [-0.010, 0, 0.010].forEach((sx, idx) => {
                const fCurve = new THREE.QuadraticBezierCurve3(
                    new THREE.Vector3(sx * 0.4, 0, 0.014),
                    new THREE.Vector3(sx, 0.014 + (idx === 1 ? 0.008 : 0), 0.056),
                    new THREE.Vector3(sx * 1.15, 0.022 + (idx === 1 ? 0.008 : 0), 0.084)
                );
                fl.add(new THREE.Mesh(new THREE.TubeGeometry(fCurve, 8, 0.0014, 5, false), stamenFilMat));
                const anther = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 6, 6), antherMat);
                anther.scale.set(0.7, 0.7, 1.8);
                anther.position.copy(fCurve.getPointAt(1));
                fl.add(anther);
            });

            return fl;
        }

        function createGladiolusBud(scale = 1.0) {
            const bud = new THREE.Group();
            bud.scale.setScalar(scale);

            const budCore = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 12), budVelvetMat);
            budCore.scale.set(0.72, 2.25, 0.72);
            budCore.position.y = 0.036;
            bud.add(budCore);

            const sheath = new THREE.Mesh(calyxGeo, calyxMat);
            sheath.scale.set(0.85, 0.82, 0.85);
            sheath.rotation.x = 0.14;
            sheath.position.set(0, -0.006, -0.012);
            bud.add(sheath);
            return bud;
        }

        function buildGladiolusSpike(curvePoints, blossomSpecs, budSpecs) {
            const curve = new THREE.CatmullRomCurve3(curvePoints);
            const segs = 32;
            const frames = curve.computeFrenetFrames(segs, false);
            const rSegs = 8;
            const verts = [];
            const inds = [];
            for (let i = 0; i <= segs; i++) {
                const u = i / segs;
                const P = curve.getPointAt(u);
                const N = frames.normals[i];
                const B = frames.binormals[i];
                const rad = 0.0155 * (1 - u * 0.65);
                for (let j = 0; j <= rSegs; j++) {
                    const a = (j / rSegs) * Math.PI * 2;
                    verts.push(
                        P.x + rad * (Math.cos(a) * N.x + Math.sin(a) * B.x),
                        P.y + rad * (Math.cos(a) * N.y + Math.sin(a) * B.y),
                        P.z + rad * (Math.cos(a) * N.z + Math.sin(a) * B.z)
                    );
                }
            }
            const stride = rSegs + 1;
            for (let i = 0; i < segs; i++) {
                for (let j = 0; j < rSegs; j++) {
                    const a = i * stride + j;
                    const b = (i + 1) * stride + j;
                    const c = (i + 1) * stride + (j + 1);
                    const d = i * stride + (j + 1);
                    inds.push(a, b, d, b, c, d);
                }
            }
            const stemGeo = new THREE.BufferGeometry();
            stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
            stemGeo.setIndex(inds);
            stemGeo.computeVertexNormals();
            potGroup.add(new THREE.Mesh(stemGeo, stemMat));

            blossomSpecs.forEach(bs => {
                const pt = curve.getPointAt(bs.t);
                const fl = createGladiolusBlossom(bs.scale, bs.open);
                fl.position.set(pt.x + bs.side * 0.022, pt.y, pt.z + 0.016);
                fl.rotation.set(bs.pitch ?? 0.22, bs.side * 0.42 + (bs.yaw ?? 0), -bs.side * 0.14);
                potGroup.add(fl);
            });

            budSpecs.forEach(bd => {
                const pt = curve.getPointAt(bd.t);
                const bud = createGladiolusBud(bd.scale);
                bud.position.set(pt.x + bd.side * 0.012, pt.y, pt.z + 0.008);
                bud.rotation.set(0.28, bd.side * 0.35, -bd.side * 0.24);
                potGroup.add(bud);
            });
        }

        buildGladiolusSpike(
            [
                new THREE.Vector3(-0.012, 0.43, 0.00), new THREE.Vector3(-0.005, 0.88, 0.02),
                new THREE.Vector3(0.036, 1.38, 0.04),  new THREE.Vector3(0.088, 1.76, 0.05),
                new THREE.Vector3(0.118, 1.94, 0.04)
            ],
            [
                { t: 0.34, side: -1, scale: 1.06, open: 1.02, pitch: 0.18 },
                { t: 0.45, side: 1,  scale: 1.00, open: 0.98, pitch: 0.20 },
                { t: 0.56, side: -1, scale: 0.94, open: 0.92, pitch: 0.22 },
                { t: 0.67, side: 1,  scale: 0.86, open: 0.82, pitch: 0.24 },
                { t: 0.77, side: -1, scale: 0.74, open: 0.68, pitch: 0.26 }
            ],
            [
                { t: 0.85, side: 1,  scale: 0.96 },
                { t: 0.92, side: -1, scale: 0.80 },
                { t: 0.98, side: 0,  scale: 0.64 }
            ]
        );

        buildGladiolusSpike(
            [
                new THREE.Vector3(0.018, 0.43, -0.015), new THREE.Vector3(-0.045, 0.82, 0.00),
                new THREE.Vector3(-0.135, 1.24, 0.025), new THREE.Vector3(-0.195, 1.54, 0.035)
            ],
            [
                { t: 0.44, side: -1, scale: 0.92, open: 0.95, pitch: 0.20 },
                { t: 0.59, side: 1,  scale: 0.82, open: 0.84, pitch: 0.22 },
                { t: 0.73, side: -1, scale: 0.70, open: 0.68, pitch: 0.25 }
            ],
            [
                { t: 0.84, side: 1,  scale: 0.86 },
                { t: 0.95, side: -1, scale: 0.66 }
            ]
        );
        scene3D.add(potGroup);

        // 起居区：毛绒地毯 + 炭石圆茶几 + 声波音响 + 红酒 + 黑真皮沙发
        const furnitureGroup = new THREE.Group();
        furnitureGroup.position.set(-0.68, ROOM_FLOOR_Y, 2.72);
        furnitureGroup.rotation.y = 0.22;

        const woolCanvas = document.createElement('canvas');
        woolCanvas.width = 256;
        woolCanvas.height = 256;
        const wCtx = woolCanvas.getContext('2d');
        const wImg = wCtx.createImageData(256, 256);
        for (let i = 0; i < wImg.data.length; i += 4) {
            const v = 185 + Math.floor(Math.random() * 70);
            wImg.data[i] = v;
            wImg.data[i + 1] = v;
            wImg.data[i + 2] = v;
            wImg.data[i + 3] = 255;
        }
        wCtx.putImageData(wImg, 0, 0);
        const woolMicroTex = new THREE.CanvasTexture(woolCanvas);
        woolMicroTex.wrapS = THREE.RepeatWrapping;
        woolMicroTex.wrapT = THREE.RepeatWrapping;
        woolMicroTex.repeat.set(16, 12);

        const shadowCanvas = document.createElement('canvas');
        shadowCanvas.width = 128;
        shadowCanvas.height = 128;
        const shCtx = shadowCanvas.getContext('2d');
        const shGrad = shCtx.createRadialGradient(64, 64, 14, 64, 64, 62);
        shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
        shGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0.22)');
        shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        shCtx.fillStyle = shGrad;
        shCtx.fillRect(0, 0, 128, 128);
        const contactShadowTex = new THREE.CanvasTexture(shadowCanvas);

        const RUG_TOP_Y = 0.028;
        (function buildPlushRug() {
            const rw = 3.72, rd = 2.16, rr = 0.52;
            const rugShape = new THREE.Shape();
            const x = -rw / 2, y = -rd / 2;
            rugShape.moveTo(x + rr, y);
            rugShape.lineTo(x + rw - rr, y);
            rugShape.quadraticCurveTo(x + rw, y, x + rw, y + rr);
            rugShape.lineTo(x + rw, y + rd - rr);
            rugShape.quadraticCurveTo(x + rw, y + rd, x + rw - rr, y + rd);
            rugShape.lineTo(x + rr, y + rd);
            rugShape.quadraticCurveTo(x, y + rd, x, y + rd - rr);
            rugShape.lineTo(x, y + rr);
            rugShape.quadraticCurveTo(x, y, x + rr, y);

            const rugGeo = new THREE.ExtrudeGeometry(rugShape, {
                steps: 1, depth: 0.012, bevelEnabled: true,
                bevelThickness: 0.008, bevelSize: 0.018, bevelSegments: 4
            });
            rugGeo.rotateX(Math.PI / 2);

            const rugMat = new THREE.MeshStandardMaterial({
                color: 0x26282e, roughness: 0.95, metalness: 0.02,
                bumpMap: woolMicroTex, bumpScale: 0.016, roughnessMap: woolMicroTex
            });

            const rugMesh = new THREE.Mesh(rugGeo, rugMat);
            rugMesh.position.set(0.98, 0.020, 0.14);
            furnitureGroup.add(rugMesh);

            const rugBaseShadow = new THREE.Mesh(
                new THREE.PlaneGeometry(4.02, 2.46),
                new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.55, depthWrite: false })
            );
            rugBaseShadow.rotation.x = -Math.PI / 2;
            rugBaseShadow.position.set(0.98, 0.003, 0.14);
            furnitureGroup.add(rugBaseShadow);
        })();

        const TABLE_TOP_Y = RUG_TOP_Y + 0.455;
        const glassTableGroup = new THREE.Group();
        glassTableGroup.position.set(0, RUG_TOP_Y, 0);

        const tableShadow = new THREE.Mesh(
            new THREE.PlaneGeometry(0.95, 0.95),
            new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.72, depthWrite: false })
        );
        tableShadow.rotation.x = -Math.PI / 2;
        tableShadow.position.y = 0.002;
        glassTableGroup.add(tableShadow);

        const plinthH = 0.43;
        const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.78, metalness: 0.08 });
        const tablePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, plinthH, 48), plinthMat);
        tablePlinth.position.y = plinthH / 2;
        glassTableGroup.add(tablePlinth);

        const plinthFootRing = new THREE.Mesh(new THREE.TorusGeometry(0.271, 0.005, 12, 48), bronzeTrimMat);
        plinthFootRing.rotation.x = Math.PI / 2;
        plinthFootRing.position.y = 0.008;
        glassTableGroup.add(plinthFootRing);

        const plinthNeckRing = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.005, 12, 48), bronzeTrimMat);
        plinthNeckRing.rotation.x = Math.PI / 2;
        plinthNeckRing.position.y = plinthH - 0.006;
        glassTableGroup.add(plinthNeckRing);

        const tableGlassMat = new THREE.MeshPhysicalMaterial({
            color: 0x9aa4b0, transparent: true, opacity: 0.30,
            roughness: 0.05, metalness: 0.14, clearcoat: 0.9,
            depthWrite: false, side: THREE.DoubleSide
        });
        const roundGlassTop = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.024, 56), tableGlassMat);
        roundGlassTop.position.y = plinthH + 0.012;
        glassTableGroup.add(roundGlassTop);

        const tableRimRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.009, 14, 56), bronzeTrimMat);
        tableRimRing.rotation.x = Math.PI / 2;
        tableRimRing.position.y = plinthH + 0.012;
        glassTableGroup.add(tableRimRing);
        furnitureGroup.add(glassTableGroup);

        // 曜黑圆柱音响
        speakerGroup = new THREE.Group();
        speakerGroup.position.set(-0.20, TABLE_TOP_Y, -0.05);

        const cylinderMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.084, 0.086, 0.24, 48),
            new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.28, metalness: 0.55 })
        );
        cylinderMesh.position.y = 0.12;
        speakerGroup.add(cylinderMesh);

        const topBezel = new THREE.Mesh(new THREE.TorusGeometry(0.083, 0.0032, 12, 48), bronzeTrimMat);
        topBezel.rotation.x = Math.PI / 2;
        topBezel.position.y = 0.24;
        speakerGroup.add(topBezel);

        const topHaloRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.068, 0.0055, 16, 48),
            new THREE.MeshBasicMaterial({ color: 0xb8d4ff, transparent: true, opacity: 0.88 })
        );
        topHaloRing.rotation.x = Math.PI / 2;
        topHaloRing.position.y = 0.242;
        topHaloRing.name = 'topHaloRing';
        speakerGroup.add(topHaloRing);

        waveBars = [];
        const layerConfigs = [
            { radius: 0.140, baseY: 0.185, barCount: 44, barWidth: 0.0046, maxAmp: 0.056, tiltX: 0.10,  tiltZ: -0.05, rotSpeed: 0.95,  waveFreq: 4, phaseOffset: 0.0 },
            { radius: 0.196, baseY: 0.130, barCount: 56, barWidth: 0.0042, maxAmp: 0.070, tiltX: -0.11, tiltZ: 0.08,  rotSpeed: -0.70, waveFreq: 6, phaseOffset: Math.PI * 0.65 },
            { radius: 0.252, baseY: 0.075, barCount: 64, barWidth: 0.0038, maxAmp: 0.048, tiltX: 0.07,  tiltZ: 0.09,  rotSpeed: 0.52,  waveFreq: 3, phaseOffset: Math.PI * 1.3 }
        ];
        const unitPillGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.0, 8);

        layerConfigs.forEach((cfg) => {
            const layerPivot = new THREE.Group();
            layerPivot.position.y = cfg.baseY;
            layerPivot.rotation.x = cfg.tiltX;
            layerPivot.rotation.z = cfg.tiltZ;

            const bars = [];
            for (let b = 0; b < cfg.barCount; b++) {
                const theta = (b / cfg.barCount) * Math.PI * 2;
                const barMat = new THREE.MeshBasicMaterial({
                    color: 0xb8d4ff, transparent: true, opacity: 0.72,
                    depthWrite: false, blending: THREE.AdditiveBlending
                });
                const barMesh = new THREE.Mesh(unitPillGeo, barMat);
                barMesh.position.set(Math.cos(theta) * cfg.radius, 0, Math.sin(theta) * cfg.radius);
                barMesh.scale.set(cfg.barWidth, 0.012, cfg.barWidth);
                layerPivot.add(barMesh);
                bars.push({ mesh: barMesh, theta: theta });
            }

            speakerGroup.add(layerPivot);
            waveBars.push({ pivot: layerPivot, bars: bars, cfg: cfg });
        });
        furnitureGroup.add(speakerGroup);

        // 红酒瓶与高脚杯
        const wineGlassGroup = new THREE.Group();
        wineGlassGroup.position.set(0.20, TABLE_TOP_Y, 0.09);

        const glassUnit = new THREE.Group();
        glassUnit.position.set(-0.02, 0, 0.05);

        const coasterMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.046, 0.048, 0.005, 36),
            new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.70, metalness: 0.16 })
        );
        coasterMesh.position.y = 0.0025;
        glassUnit.add(coasterMesh);

        const crystalProfile = [
            new THREE.Vector2(0.001, 0.005),  new THREE.Vector2(0.036, 0.005),
            new THREE.Vector2(0.036, 0.0075), new THREE.Vector2(0.011, 0.011),
            new THREE.Vector2(0.0036, 0.017), new THREE.Vector2(0.0030, 0.068),
            new THREE.Vector2(0.0034, 0.112), new THREE.Vector2(0.009, 0.121),
            new THREE.Vector2(0.026, 0.129),  new THREE.Vector2(0.040, 0.147),
            new THREE.Vector2(0.043, 0.169),  new THREE.Vector2(0.041, 0.193),
            new THREE.Vector2(0.036, 0.214),  new THREE.Vector2(0.033, 0.225)
        ];
        const crystalMat = new THREE.MeshPhysicalMaterial({
            color: 0xf6f9ff, transparent: true, opacity: 0.26,
            roughness: 0.03, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.02,
            depthWrite: false, side: THREE.DoubleSide
        });
        glassUnit.add(new THREE.Mesh(new THREE.LatheGeometry(crystalProfile, 48), crystalMat));

        const glassLipRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.033, 0.0009, 8, 48),
            new THREE.MeshBasicMaterial({ color: 0xeaf1fc, transparent: true, opacity: 0.56 })
        );
        glassLipRing.rotation.x = Math.PI / 2;
        glassLipRing.position.y = 0.225;
        glassUnit.add(glassLipRing);

        const wineProfile = [
            new THREE.Vector2(0.001, 0.123), new THREE.Vector2(0.024, 0.131),
            new THREE.Vector2(0.037, 0.148), new THREE.Vector2(0.040, 0.166),
            new THREE.Vector2(0.0395, 0.175)
        ];
        glassUnit.add(new THREE.Mesh(
            new THREE.LatheGeometry(wineProfile, 40),
            new THREE.MeshStandardMaterial({
                color: 0x4b0913, emissive: 0x260409, emissiveIntensity: 0.45,
                roughness: 0.08, metalness: 0.12
            })
        ));

        const wineMeniscus = new THREE.Mesh(
            new THREE.CircleGeometry(0.0395, 40),
            new THREE.MeshStandardMaterial({
                color: 0x62101d, emissive: 0x2a050b, emissiveIntensity: 0.40,
                roughness: 0.04, metalness: 0.24
            })
        );
        wineMeniscus.rotation.x = -Math.PI / 2;
        wineMeniscus.position.y = 0.175;
        glassUnit.add(wineMeniscus);
        wineGlassGroup.add(glassUnit);

        const bottleGroup = new THREE.Group();
        bottleGroup.position.set(0.105, 0, -0.055);

        const bottleProfile = [
            new THREE.Vector2(0.001, 0.000),  new THREE.Vector2(0.046, 0.000),
            new THREE.Vector2(0.049, 0.010),  new THREE.Vector2(0.049, 0.218),
            new THREE.Vector2(0.046, 0.246),  new THREE.Vector2(0.036, 0.272),
            new THREE.Vector2(0.020, 0.294),  new THREE.Vector2(0.0172, 0.312),
            new THREE.Vector2(0.0168, 0.366), new THREE.Vector2(0.0202, 0.371),
            new THREE.Vector2(0.0202, 0.383), new THREE.Vector2(0.0162, 0.385),
            new THREE.Vector2(0.001, 0.385)
        ];
        const bottleGlassMat = new THREE.MeshPhysicalMaterial({
            color: 0x0a140f, roughness: 0.08, metalness: 0.12,
            clearcoat: 1.0, clearcoatRoughness: 0.05
        });
        bottleGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bottleProfile, 48), bottleGlassMat));

        const foilCapsule = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0176, 0.0180, 0.068, 32),
            new THREE.MeshStandardMaterial({ color: 0x450b15, roughness: 0.40, metalness: 0.28 })
        );
        foilCapsule.position.y = 0.351;
        bottleGroup.add(foilCapsule);

        const bottleCollarRing = new THREE.Mesh(new THREE.TorusGeometry(0.0181, 0.0014, 8, 32), bronzeTrimMat);
        bottleCollarRing.rotation.x = Math.PI / 2;
        bottleCollarRing.position.y = 0.317;
        bottleGroup.add(bottleCollarRing);

        const labelH = 0.106;
        const labelY = 0.136;
        const wineLabel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0496, 0.0496, labelH, 40, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
            new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide })
        );
        wineLabel.position.y = labelY;
        wineLabel.rotation.y = 0.30;
        bottleGroup.add(wineLabel);

        [labelY + labelH / 2 - 0.003, labelY - labelH / 2 + 0.003].forEach(ly => {
            const lLine = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0498, 0.0498, 0.0024, 40, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
                bronzeTrimMat
            );
            lLine.position.y = ly;
            lLine.rotation.y = 0.30;
            bottleGroup.add(lLine);
        });

        wineGlassGroup.add(bottleGroup);
        furnitureGroup.add(wineGlassGroup);

        // 意式十字拉扣黑色真皮大沙发
        const leatherSofaGroup = new THREE.Group();
        leatherSofaGroup.position.set(1.94, RUG_TOP_Y, 0.16);
        leatherSofaGroup.rotation.y = -0.48;

        const sofaShadow = new THREE.Mesh(
            new THREE.PlaneGeometry(2.55, 1.38),
            new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.82, depthWrite: false })
        );
        sofaShadow.rotation.x = -Math.PI / 2;
        sofaShadow.position.set(0.02, 0.002, 0.02);
        leatherSofaGroup.add(sofaShadow);

        const blackLeatherCushionMat = new THREE.MeshPhysicalMaterial({
            color: 0x16171b, roughness: 0.35, metalness: 0.06, clearcoat: 0.30, clearcoatRoughness: 0.38
        });
        const blackLeatherFrameMat = new THREE.MeshPhysicalMaterial({
            color: 0x111216, roughness: 0.30, metalness: 0.08, clearcoat: 0.36, clearcoatRoughness: 0.34
        });
        const leatherButtonMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.28, metalness: 0.18 });
        const stitchSeamMat = new THREE.MeshStandardMaterial({ color: 0x2c2b29, roughness: 0.65, metalness: 0.12 });

        function createTailoredBoxGeo(w, h, d, radius = 0.028, segX = 22, segY = 14, segZ = 20, tuftFace = null) {
            const geo = new THREE.BoxGeometry(w, h, d, segX, segY, segZ);
            const pos = geo.attributes.position;
            const hw = w / 2, hh = h / 2, hd = d / 2;
            const r = Math.min(radius, hw * 0.42, hh * 0.42, hd * 0.42);
            const ihw = hw - r, ihh = hh - r, ihd = hd - r;

            for (let i = 0; i < pos.count; i++) {
                let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
                const cx = Math.max(-ihw, Math.min(ihw, x));
                const cy = Math.max(-ihh, Math.min(ihh, y));
                const cz = Math.max(-ihd, Math.min(ihd, z));
                const dx = x - cx, dy = y - cy, dz = z - cz;
                const len = Math.hypot(dx, dy, dz);
                if (len > 1e-6) {
                    x = cx + (dx / len) * r;
                    y = cy + (dy / len) * r;
                    z = cz + (dz / len) * r;
                }

                if (tuftFace === 'top' && y > ihh * 0.6) {
                    const nx = x / hw, nz = z / hd;
                    const env = Math.max(0, 1 - Math.pow(nx, 6)) * Math.max(0, 1 - Math.pow(nz, 6));
                    const loft = Math.sin(Math.abs(nx) * Math.PI) * Math.sin(Math.abs(nz) * Math.PI) * 0.015;
                    const crossX = Math.exp(-(x * x) / (0.020 * 0.020));
                    const crossZ = Math.exp(-(z * z) / (0.020 * 0.020));
                    const centerDimple = Math.exp(-(x * x + z * z) / (0.052 * 0.052));
                    y += (loft - Math.max(crossX, crossZ) * 0.012 - centerDimple * 0.024) * env;
                } else if (tuftFace === 'front' && z > ihd * 0.6) {
                    const nx = x / hw, ny = y / hh;
                    const env = Math.max(0, 1 - Math.pow(nx, 6)) * Math.max(0, 1 - Math.pow(ny, 6));
                    const loft = Math.sin(Math.abs(nx) * Math.PI) * Math.sin(Math.abs(ny) * Math.PI) * 0.016;
                    const crossX = Math.exp(-(x * x) / (0.020 * 0.020));
                    const crossY = Math.exp(-(y * y) / (0.020 * 0.020));
                    const centerDimple = Math.exp(-(x * x + y * y) / (0.050 * 0.050));
                    z += (loft - Math.max(crossX, crossY) * 0.012 - centerDimple * 0.026) * env;
                }

                pos.setXYZ(i, x, y, z);
            }
            geo.computeVertexNormals();
            return geo;
        }

        const sofaMetalPlinth = new THREE.Mesh(
            new THREE.BoxGeometry(2.04, 0.045, 0.92),
            new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.36, metalness: 0.72 })
        );
        sofaMetalPlinth.position.set(0.02, 0.0225, 0);
        leatherSofaGroup.add(sofaMetalPlinth);

        const sofaBase = new THREE.Mesh(createTailoredBoxGeo(2.14, 0.135, 1.00, 0.020, 12, 8, 10), blackLeatherFrameMat);
        sofaBase.position.set(0.02, 0.112, 0.01);
        leatherSofaGroup.add(sofaBase);

        [-0.95, 0.99].forEach(ax => {
            const arm = new THREE.Mesh(createTailoredBoxGeo(0.20, 0.37, 0.98, 0.026, 12, 10, 14), blackLeatherFrameMat);
            arm.position.set(ax, 0.365, 0.01);
            leatherSofaGroup.add(arm);
        });

        const backShell = new THREE.Mesh(createTailoredBoxGeo(2.14, 0.58, 0.14, 0.022, 14, 10, 8), blackLeatherFrameMat);
        backShell.position.set(0.02, 0.47, -0.42);
        leatherSofaGroup.add(backShell);

        [-0.41, 0.45].forEach(sx => {
            const seatGroup = new THREE.Group();
            seatGroup.position.set(sx, 0.265, 0.06);
            const seatW = 0.84, seatH = 0.17, seatD = 0.86;
            seatGroup.add(new THREE.Mesh(createTailoredBoxGeo(seatW, seatH, seatD, 0.032, 26, 10, 26, 'top'), blackLeatherCushionMat));

            const seamA = new THREE.Mesh(new THREE.BoxGeometry(seatW - 0.06, 0.004, 0.0045), stitchSeamMat);
            seamA.position.y = seatH / 2 - 0.010;
            seatGroup.add(seamA);

            const seamB = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.004, seatD - 0.06), stitchSeamMat);
            seamB.position.y = seatH / 2 - 0.010;
            seatGroup.add(seamB);

            const seatBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.008, 20), leatherButtonMat);
            seatBtn.position.y = seatH / 2 - 0.028;
            seatGroup.add(seatBtn);
            leatherSofaGroup.add(seatGroup);
        });

        [-0.41, 0.45].forEach(bx => {
            const backGroup = new THREE.Group();
            backGroup.position.set(bx, 0.585, -0.265);
            backGroup.rotation.x = -0.13;
            const backW = 0.84, backH = 0.47, backD = 0.18;
            backGroup.add(new THREE.Mesh(createTailoredBoxGeo(backW, backH, backD, 0.034, 26, 22, 10, 'front'), blackLeatherCushionMat));

            const bSeamH = new THREE.Mesh(new THREE.BoxGeometry(backW - 0.07, 0.0045, 0.004), stitchSeamMat);
            bSeamH.position.z = backD / 2 - 0.010;
            backGroup.add(bSeamH);

            const bSeamV = new THREE.Mesh(new THREE.BoxGeometry(0.0045, backH - 0.07, 0.004), stitchSeamMat);
            bSeamV.position.z = backD / 2 - 0.010;
            backGroup.add(bSeamV);

            const backBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 20), leatherButtonMat);
            backBtn.rotation.x = Math.PI / 2;
            backBtn.position.z = backD / 2 - 0.028;
            backGroup.add(backBtn);
            leatherSofaGroup.add(backGroup);
        });

        furnitureGroup.add(leatherSofaGroup);
        scene3D.add(furnitureGroup);

        // 右隅落地鸟架与凤笼
        const standBaseX = 1.56;
        const standBaseZ = 0.88;
        const cageHangX = 1.18;
        const cageHangY = 3.04;

        const standMetalMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.34, metalness: 0.76 });
        const cageMetalMat = new THREE.MeshStandardMaterial({ color: 0x454b57, roughness: 0.28, metalness: 0.82 });
        const cageSilverMat = new THREE.MeshStandardMaterial({ color: 0x9aa5b8, roughness: 0.24, metalness: 0.85 });
        const cageBaseMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.42, metalness: 0.36 });

        const birdStandGroup = new THREE.Group();
        const standShadow = new THREE.Mesh(
            new THREE.PlaneGeometry(0.76, 0.76),
            new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.72, depthWrite: false })
        );
        standShadow.rotation.x = -Math.PI / 2;
        standShadow.position.set(standBaseX, ROOM_FLOOR_Y + 0.004, standBaseZ);
        birdStandGroup.add(standShadow);

        const standFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.215, 0.032, 44), cageBaseMat);
        standFoot.position.set(standBaseX, ROOM_FLOOR_Y + 0.016, standBaseZ);
        birdStandGroup.add(standFoot);

        const standFootRing = new THREE.Mesh(new THREE.TorusGeometry(0.204, 0.004, 10, 44), cageMetalMat);
        standFootRing.rotation.x = Math.PI / 2;
        standFootRing.position.set(standBaseX, ROOM_FLOOR_Y + 0.032, standBaseZ);
        birdStandGroup.add(standFootRing);

        const standCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.038, 0.034, 24), standMetalMat);
        standCollar.position.set(standBaseX, ROOM_FLOOR_Y + 0.048, standBaseZ);
        birdStandGroup.add(standCollar);

        const standCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(standBaseX, ROOM_FLOOR_Y + 0.04, standBaseZ),
            new THREE.Vector3(standBaseX, 1.35, standBaseZ),
            new THREE.Vector3(standBaseX - 0.02, 2.55, standBaseZ),
            new THREE.Vector3(standBaseX - 0.14, 3.16, standBaseZ),
            new THREE.Vector3(cageHangX + 0.04, 3.22, standBaseZ),
            new THREE.Vector3(cageHangX, cageHangY + 0.015, standBaseZ)
        ]);
        birdStandGroup.add(new THREE.Mesh(new THREE.TubeGeometry(standCurve, 44, 0.013, 12, false), standMetalMat));

        const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 10, 22), cageSilverMat);
        hookRing.position.set(cageHangX, cageHangY, standBaseZ);
        birdStandGroup.add(hookRing);
        scene3D.add(birdStandGroup);

        const cageAnchorPos = new THREE.Vector3(cageHangX, cageHangY - 0.015, standBaseZ);
        const cageRadius = 0.36;
        const cageWallH = 0.56;
        const domeH = 0.28;
        const shortChainLen = 0.16;
        const cageDropLength = shortChainLen + 0.045 + domeH + cageWallH / 2;

        birdcageGroup = new THREE.Group();
        birdcageGroup.position.copy(cageAnchorPos);

        const hangChain = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, shortChainLen, 8), cageSilverMat);
        hangChain.position.y = -shortChainLen / 2;
        birdcageGroup.add(hangChain);

        const cageBody = new THREE.Group();
        cageBody.position.set(0, -cageDropLength, 0);
        birdcageGroup.add(cageBody);

        const topLoop = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0055, 12, 28), cageSilverMat);
        topLoop.position.y = cageWallH / 2 + domeH + 0.042;
        cageBody.add(topLoop);

        const topCrown = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.007, 12, 28), cageMetalMat);
        topCrown.rotation.x = Math.PI / 2;
        topCrown.position.y = cageWallH / 2 + domeH;
        cageBody.add(topCrown);

        const cageBaseUpper = new THREE.Mesh(new THREE.CylinderGeometry(cageRadius, cageRadius * 0.94, 0.032, 40), cageBaseMat);
        cageBaseUpper.position.y = -cageWallH / 2;
        cageBody.add(cageBaseUpper);

        const cageBaseLower = new THREE.Mesh(new THREE.CylinderGeometry(cageRadius * 0.85, cageRadius * 0.60, 0.036, 36), cageMetalMat);
        cageBaseLower.position.y = -cageWallH / 2 - 0.030;
        cageBody.add(cageBaseLower);

        const bottomFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 1), cageSilverMat);
        bottomFinial.scale.set(0.68, 1.5, 0.68);
        bottomFinial.position.y = -cageWallH / 2 - 0.076;
        cageBody.add(bottomFinial);

        [-cageWallH / 2 + 0.018, 0.02, cageWallH / 2].forEach((ry, rIdx) => {
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(cageRadius, 0.0058, 10, 44), rIdx === 1 ? cageSilverMat : cageMetalMat);
            hoop.rotation.x = Math.PI / 2;
            hoop.position.y = ry;
            cageBody.add(hoop);
        });

        const domeMidRing = new THREE.Mesh(new THREE.TorusGeometry(cageRadius * 0.72, 0.0044, 10, 36), cageMetalMat);
        domeMidRing.rotation.x = Math.PI / 2;
        domeMidRing.position.y = cageWallH / 2 + domeH * 0.52;
        cageBody.add(domeMidRing);

        const barCount = 16;
        for (let i = 0; i < barCount; i++) {
            const theta = (i / barCount) * Math.PI * 2;
            const isFrontDoorGap = Math.abs(theta - Math.PI / 2) < 0.44;
            const archCurve = new THREE.QuadraticBezierCurve3(
                new THREE.Vector3(Math.cos(theta) * cageRadius, cageWallH / 2, Math.sin(theta) * cageRadius),
                new THREE.Vector3(Math.cos(theta) * cageRadius * 0.84, cageWallH / 2 + domeH * 0.86, Math.sin(theta) * cageRadius * 0.84),
                new THREE.Vector3(Math.cos(theta) * 0.056, cageWallH / 2 + domeH, Math.sin(theta) * 0.056)
            );
            cageBody.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 12, 0.0042, 6, false), cageMetalMat));

            if (!isFrontDoorGap) {
                const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, cageWallH, 6), cageMetalMat);
                vBar.position.set(Math.cos(theta) * cageRadius, 0, Math.sin(theta) * cageRadius);
                cageBody.add(vBar);
            }
        }

        const perchBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, cageRadius * 1.66, 12), cageBaseMat);
        perchBar.rotation.z = Math.PI / 2;
        perchBar.position.set(0, -0.075, 0);
        cageBody.add(perchBar);

        birdPerchAnchor = new THREE.Object3D();
        birdPerchAnchor.position.set(0, -0.052, 0);
        cageBody.add(birdPerchAnchor);

        const doorW = 0.29;
        const doorH = 0.40;
        cageDoorPivot = new THREE.Group();
        cageDoorPivot.position.set(-doorW / 2, -0.03, cageRadius - 0.010);

        const doorLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, doorH, 6), cageSilverMat);
        const doorRight = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, doorH, 6), cageSilverMat);
        doorRight.position.x = doorW;
        const doorInner1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, doorH, 6), cageMetalMat);
        doorInner1.position.x = doorW * 0.33;
        const doorInner2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, doorH, 6), cageMetalMat);
        doorInner2.position.x = doorW * 0.67;
        const doorTop = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, doorW, 6), cageSilverMat);
        doorTop.rotation.z = Math.PI / 2;
        doorTop.position.set(doorW / 2, doorH / 2, 0);
        const doorBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, doorW, 6), cageSilverMat);
        doorBottom.rotation.z = Math.PI / 2;
        doorBottom.position.set(doorW / 2, -doorH / 2, 0);
        const doorLatch = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0035, 8, 18), cageSilverMat);
        doorLatch.position.set(doorW - 0.018, 0, 0.010);

        cageDoorPivot.add(doorLeft, doorRight, doorInner1, doorInner2, doorTop, doorBottom, doorLatch);
        cageBody.add(cageDoorPivot);

        birdcageHitbox = new THREE.Mesh(
            new THREE.SphereGeometry(0.54, 14, 14),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        birdcageHitbox.position.y = 0.02;
        cageBody.add(birdcageHitbox);
        scene3D.add(birdcageGroup);

        // 月华雪灵雀
        luminousBirdGroup = new THREE.Group();

        function createUnifiedSnowMaterial(coreHex, rimHex) {
            return new THREE.ShaderMaterial({
                uniforms: {
                    uCoreColor: { value: new THREE.Color(coreHex) },
                    uRimColor:  { value: new THREE.Color(rimHex) }
                },
                vertexShader: `
                    varying vec3 vNormalView;
                    varying vec3 vViewDir;
                    void main() {
                        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                        vNormalView = normalMatrix * normal;
                        vViewDir = -mvPos.xyz;
                        gl_Position = projectionMatrix * mvPos;
                    }
                `,
                fragmentShader: `
                    uniform vec3 uCoreColor;
                    uniform vec3 uRimColor;
                    varying vec3 vNormalView;
                    varying vec3 vViewDir;
                    void main() {
                        float nLen = length(vNormalView);
                        float vLen = length(vViewDir);
                        vec3 N = nLen > 0.0001 ? (vNormalView / nLen) : vec3(0.0, 0.0, 1.0);
                        vec3 V = vLen > 0.0001 ? (vViewDir / vLen) : vec3(0.0, 0.0, 1.0);
                        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
                        float rim = pow(1.0 - ndotv, 1.55);
                        vec3 col = mix(uCoreColor, uRimColor, rim) + vec3(0.14) * rim;
                        gl_FragColor = vec4(col, 1.0);
                    }
                `,
                transparent: false,
                depthWrite: true,
                side: THREE.DoubleSide,
                fog: false
            });
        }

        const snowBodyMat    = createUnifiedSnowMaterial(0xdbe8fb, 0xffffff);
        const snowBrightMat  = createUnifiedSnowMaterial(0xeef5ff, 0xffffff);
        const snowFeatherMat = createUnifiedSnowMaterial(0xe3effe, 0xffffff);

        function createSolidSnowFeatherGeo(w, len, arch = 0.009, drop = 0.006) {
            const geo = new THREE.PlaneGeometry(w, len, 4, 10);
            const pos = geo.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const ox = pos.getX(i);
                const oy = pos.getY(i);
                const v = (oy + len / 2) / len;
                const wFactor = Math.max(0.10, Math.sin(Math.pow(v, 0.70) * Math.PI * 0.92) * 0.92 + 0.16 * (1 - v));
                const curveY = Math.sin(v * Math.PI) * arch - Math.pow(v, 2.0) * drop;
                pos.setXYZ(i, ox * wFactor, curveY, -v * len);
            }
            geo.computeVertexNormals();
            return geo;
        }

        const torsoProfile = [
            new THREE.Vector2(0.005, -0.092), new THREE.Vector2(0.016, -0.082),
            new THREE.Vector2(0.038, -0.050), new THREE.Vector2(0.056, -0.008),
            new THREE.Vector2(0.060,  0.034), new THREE.Vector2(0.050,  0.072),
            new THREE.Vector2(0.033,  0.096), new THREE.Vector2(0.005,  0.106)
        ];
        const torsoGeo = new THREE.LatheGeometry(torsoProfile, 36);
        torsoGeo.rotateX(Math.PI * 0.30);
        torsoGeo.scale(0.86, 0.94, 1.08);
        const torsoMesh = new THREE.Mesh(torsoGeo, snowBodyMat);
        torsoMesh.position.set(0, 0.068, 0.004);
        luminousBirdGroup.add(torsoMesh);

        birdHeadPivot = new THREE.Group();
        birdHeadPivot.position.set(0, 0.126, 0.064);

        const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.041, 30, 24), snowBrightMat);
        headMesh.scale.set(0.95, 0.94, 1.04);
        birdHeadPivot.add(headMesh);

        const beakMesh = new THREE.Mesh(new THREE.ConeGeometry(0.0098, 0.032, 18), snowBrightMat);
        beakMesh.rotation.x = Math.PI / 2 + 0.06;
        beakMesh.position.set(0, -0.002, 0.050);
        birdHeadPivot.add(beakMesh);

        [
            { x:  0.000, y: 0.035, len: 0.058, w: 0.009, rotY:  0.00, rotX: 0.22 },
            { x: -0.008, y: 0.032, len: 0.046, w: 0.007, rotY: -0.18, rotX: 0.16 },
            { x:  0.008, y: 0.032, len: 0.046, w: 0.007, rotY:  0.18, rotX: 0.16 }
        ].forEach(cs => {
            const crest = new THREE.Mesh(createSolidSnowFeatherGeo(cs.w, cs.len, 0.008, 0.003), snowBrightMat);
            crest.position.set(cs.x, cs.y, 0.004);
            crest.rotation.set(cs.rotX, cs.rotY, 0);
            birdHeadPivot.add(crest);
        });
        luminousBirdGroup.add(birdHeadPivot);

        birdLegsGroup = new THREE.Group();
        [-0.019, 0.019].forEach(lx => {
            const leg = new THREE.Group();
            const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0020, 0.040, 8), snowBodyMat);
            shin.position.set(lx, 0.016, 0.004);
            shin.rotation.x = 0.14;
            leg.add(shin);

            [-0.26, 0, 0.26].forEach(ang => {
                const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0010, 0.020, 6), snowBodyMat);
                toe.rotation.x = Math.PI / 2 + 0.32;
                toe.rotation.z = ang;
                toe.position.set(lx + Math.sin(ang) * 0.0045, -0.004, 0.014);
                leg.add(toe);
            });
            const backToe = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0010, 0.016, 6), snowBodyMat);
            backToe.rotation.x = Math.PI / 2 - 0.36;
            backToe.position.set(lx, -0.004, -0.005);
            leg.add(backToe);
            birdLegsGroup.add(leg);
        });
        luminousBirdGroup.add(birdLegsGroup);

        birdTailPivot = new THREE.Group();
        birdTailPivot.position.set(0, 0.016, -0.066);

        [
            { ang: -0.22, len: 0.125, w: 0.020 }, { ang: -0.11, len: 0.138, w: 0.022 },
            { ang:  0.00, len: 0.145, w: 0.024 }, { ang:  0.11, len: 0.138, w: 0.022 },
            { ang:  0.22, len: 0.125, w: 0.020 }
        ].forEach((ts, idx) => {
            const f = new THREE.Mesh(createSolidSnowFeatherGeo(ts.w, ts.len, 0.006, 0.010), snowFeatherMat);
            f.rotation.y = ts.ang;
            f.position.y = idx === 2 ? 0.002 : 0;
            birdTailPivot.add(f);
        });

        birdTailMidPivot = new THREE.Group();
        birdTailMidPivot.position.set(0, -0.004, -0.056);
        [
            { ang: -0.14, len: 0.155, w: 0.017, drop: 0.022 },
            { ang:  0.00, len: 0.195, w: 0.020, drop: 0.030 },
            { ang:  0.14, len: 0.155, w: 0.017, drop: 0.022 }
        ].forEach(rs => {
            const longF = new THREE.Mesh(createSolidSnowFeatherGeo(rs.w, rs.len, 0.008, rs.drop), snowBrightMat);
            longF.rotation.y = rs.ang;
            birdTailMidPivot.add(longF);
        });
        birdTailPivot.add(birdTailMidPivot);
        luminousBirdGroup.add(birdTailPivot);

        function createSnowCanaryWing(sideDir) {
            const innerPivot = new THREE.Group();
            innerPivot.position.set(sideDir * 0.036, 0.074, 0.012);

            for (let s = 0; s < 6; s++) {
                const u = s / 5;
                const len = 0.098 + u * 0.028;
                const sec = new THREE.Mesh(createSolidSnowFeatherGeo(0.026, len, 0.009, 0.005), snowFeatherMat);
                sec.position.set(sideDir * (0.004 + u * 0.068), 0.002 - u * 0.004, -0.002 - u * 0.010);
                sec.rotation.y = -sideDir * (0.08 + u * 0.18);
                innerPivot.add(sec);
            }

            const outerPivot = new THREE.Group();
            outerPivot.position.set(sideDir * 0.074, -0.002, -0.012);

            for (let p = 0; p < 7; p++) {
                const u = p / 6;
                const pLen = 0.112 + Math.sin(u * Math.PI * 0.85) * 0.044;
                const primary = new THREE.Mesh(createSolidSnowFeatherGeo(0.022, pLen, 0.010, 0.007), snowBrightMat);
                primary.position.set(sideDir * u * 0.074, -u * 0.004, -u * 0.014);
                primary.rotation.y = -sideDir * (0.24 + u * 0.56);
                outerPivot.add(primary);
            }

            innerPivot.add(outerPivot);
            return { innerPivot, outerPivot };
        }

        const leftWingParts = createSnowCanaryWing(-1);
        const rightWingParts = createSnowCanaryWing(1);
        birdLeftWingPivot = leftWingParts.innerPivot;
        birdLeftOuterWing = leftWingParts.outerPivot;
        birdRightWingPivot = rightWingParts.innerPivot;
        birdRightOuterWing = rightWingParts.outerPivot;
        luminousBirdGroup.add(birdLeftWingPivot, birdRightWingPivot);

        birdAuraSprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glowSpriteTex, color: 0xdcecff, transparent: true,
                opacity: 0.42, fog: false, depthWrite: false, blending: THREE.AdditiveBlending
            })
        );
        birdAuraSprite.scale.set(0.56, 0.56, 1);
        birdAuraSprite.position.set(0, 0.074, 0.01);
        birdAuraSprite.frustumCulled = false;
        luminousBirdGroup.add(birdAuraSprite);

        birdPointLight = new THREE.PointLight(0xe4f0ff, 1.45, 3.6, 1.4);
        birdPointLight.position.set(0, 0.10, 0.06);
        luminousBirdGroup.add(birdPointLight);

        luminousBirdGroup.scale.set(1.18, 1.18, 1.18);
        luminousBirdGroup.position.set(cageAnchorPos.x, cageAnchorPos.y - cageDropLength - 0.070, cageAnchorPos.z);
        scene3D.add(luminousBirdGroup);

        // 双层月光轻雾 + 星尘尾流
        birdLeftTipAnchor = new THREE.Object3D();
        birdLeftTipAnchor.position.set(-0.11, 0.0, -0.06);
        birdLeftOuterWing.add(birdLeftTipAnchor);

        birdRightTipAnchor = new THREE.Object3D();
        birdRightTipAnchor.position.set(0.11, 0.0, -0.06);
        birdRightOuterWing.add(birdRightTipAnchor);

        birdCoreTrailAnchor = new THREE.Object3D();
        birdCoreTrailAnchor.position.set(0, 0.04, -0.10);
        luminousBirdGroup.add(birdCoreTrailAnchor);
        birdRibbons = [];

        const mistCount = 54;
        const birdMistPositions = new Float32Array(mistCount * 3);
        const birdMistColors = new Float32Array(mistCount * 3);
        const birdMistPool = [];
        for (let i = 0; i < mistCount; i++) {
            birdMistPositions[i * 3 + 1] = -999;
            birdMistPool.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1.5, phase: Math.random() * 6.28 });
        }
        const birdMistGeo = new THREE.BufferGeometry();
        birdMistGeo.setAttribute('position', new THREE.BufferAttribute(birdMistPositions, 3));
        birdMistGeo.setAttribute('color', new THREE.BufferAttribute(birdMistColors, 3));
        const birdMistPoints = new THREE.Points(
            birdMistGeo,
            new THREE.PointsMaterial({
                size: 0.34, map: glowSpriteTex, vertexColors: true,
                transparent: true, opacity: 0.24, fog: false, depthWrite: false, blending: THREE.AdditiveBlending
            })
        );
        birdMistPoints.frustumCulled = false;
        birdMistPoints.renderOrder = 17;
        scene3D.add(birdMistPoints);

        const trailCount = 140;
        birdTrailPositions = new Float32Array(trailCount * 3);
        const birdTrailColors = new Float32Array(trailCount * 3);
        birdTrailPool = [];
        for (let i = 0; i < trailCount; i++) {
            birdTrailPositions[i * 3 + 1] = -999;
            birdTrailPool.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1.4, phase: Math.random() * 6.28 });
        }
        birdTrailGeo = new THREE.BufferGeometry();
        birdTrailGeo.setAttribute('position', new THREE.BufferAttribute(birdTrailPositions, 3));
        birdTrailGeo.setAttribute('color', new THREE.BufferAttribute(birdTrailColors, 3));
        const birdTrailMat = new THREE.PointsMaterial({
            size: 0.082, map: glowSpriteTex, vertexColors: true,
            transparent: true, opacity: 0.92, fog: false, depthWrite: false, blending: THREE.AdditiveBlending
        });
        birdTrailPoints = new THREE.Points(birdTrailGeo, birdTrailMat);
        birdTrailPoints.frustumCulled = false;
        birdTrailPoints.renderOrder = 18;
        scene3D.add(birdTrailPoints);

        const _spawnPt = new THREE.Vector3();
        let mistSpawnAcc = 0;
        let wingDustAcc = 0;

        function spawnMistAt(pos, spread, driftY) {
            const slot = birdMistPool.find(p => p.life <= 0);
            if (!slot) return;
            slot.x = pos.x + (Math.random() - 0.5) * spread;
            slot.y = pos.y + (Math.random() - 0.5) * spread * 0.7;
            slot.z = pos.z + (Math.random() - 0.5) * spread;
            slot.vx = (Math.random() - 0.5) * 0.08;
            slot.vy = driftY + (Math.random() - 0.5) * 0.04;
            slot.vz = (Math.random() - 0.5) * 0.08;
            slot.maxLife = 1.3 + Math.random() * 0.8;
            slot.life = slot.maxLife;
        }

        function spawnSparkleAt(pos, spread, speed) {
            const slot = birdTrailPool.find(p => p.life <= 0);
            if (!slot) return;
            slot.x = pos.x + (Math.random() - 0.5) * spread;
            slot.y = pos.y + (Math.random() - 0.5) * spread * 0.8;
            slot.z = pos.z + (Math.random() - 0.5) * spread;
            slot.vx = (Math.random() - 0.5) * speed;
            slot.vy = -0.02 + (Math.random() - 0.5) * speed * 0.7;
            slot.vz = (Math.random() - 0.5) * speed;
            slot.maxLife = 1.1 + Math.random() * 0.9;
            slot.life = slot.maxLife;
        }

        function resetBirdRibbons() {
            luminousBirdGroup.updateMatrixWorld(true);
            birdCoreTrailAnchor.getWorldPosition(_spawnPt);
            for (let k = 0; k < 10; k++) spawnSparkleAt(_spawnPt, 0.16, 0.24);
            for (let k = 0; k < 4; k++) spawnMistAt(_spawnPt, 0.14, 0.02);
        }

        function updateBirdRibbons(isFlyingNow, dt) {
            luminousBirdGroup.updateMatrixWorld(true);

            if (isFlyingNow) {
                mistSpawnAcc += dt;
                if (mistSpawnAcc >= 0.048) {
                    mistSpawnAcc = 0;
                    birdCoreTrailAnchor.getWorldPosition(_spawnPt);
                    spawnMistAt(_spawnPt, 0.09, -0.015);
                }
                wingDustAcc += dt;
                if (wingDustAcc >= 0.026) {
                    wingDustAcc = 0;
                    const anchor = Math.random() < 0.42
                        ? birdLeftTipAnchor
                        : (Math.random() < 0.84 ? birdRightTipAnchor : birdCoreTrailAnchor);
                    anchor.getWorldPosition(_spawnPt);
                    spawnSparkleAt(_spawnPt, 0.06, 0.16);
                }
            }

            const drag = Math.pow(0.45, dt);
            let mistDirty = false;
            for (let i = 0; i < mistCount; i++) {
                const p = birdMistPool[i];
                if (p.life > 0) {
                    p.life -= dt;
                    p.vx *= drag; p.vz *= drag;
                    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
                    const i3 = i * 3;
                    if (p.life <= 0) {
                        birdMistPositions[i3 + 1] = -999;
                        birdMistColors[i3] = birdMistColors[i3 + 1] = birdMistColors[i3 + 2] = 0;
                    } else {
                        const fade = Math.sin((p.life / p.maxLife) * Math.PI);
                        birdMistPositions[i3] = p.x;
                        birdMistPositions[i3 + 1] = p.y;
                        birdMistPositions[i3 + 2] = p.z;
                        birdMistColors[i3] = 0.84 * fade;
                        birdMistColors[i3 + 1] = 0.92 * fade;
                        birdMistColors[i3 + 2] = 1.00 * fade;
                    }
                    mistDirty = true;
                }
            }
            if (mistDirty) {
                birdMistGeo.attributes.position.needsUpdate = true;
                birdMistGeo.attributes.color.needsUpdate = true;
            }

            let trailDirty = false;
            for (let i = 0; i < trailCount; i++) {
                const p = birdTrailPool[i];
                if (p.life > 0) {
                    p.life -= dt;
                    p.vx *= drag; p.vz *= drag;
                    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
                    const i3 = i * 3;
                    if (p.life <= 0) {
                        birdTrailPositions[i3 + 1] = -999;
                        birdTrailColors[i3] = birdTrailColors[i3 + 1] = birdTrailColors[i3 + 2] = 0;
                    } else {
                        const twinkle = 0.72 + 0.28 * Math.sin(p.life * 11.0 + p.phase);
                        const fade = Math.sin((p.life / p.maxLife) * Math.PI) * twinkle;
                        birdTrailPositions[i3] = p.x;
                        birdTrailPositions[i3 + 1] = p.y;
                        birdTrailPositions[i3 + 2] = p.z;
                        birdTrailColors[i3] = 0.92 * fade;
                        birdTrailColors[i3 + 1] = 0.96 * fade;
                        birdTrailColors[i3 + 2] = 1.00 * fade;
                    }
                    trailDirty = true;
                }
            }
            if (trailDirty) {
                birdTrailGeo.attributes.position.needsUpdate = true;
                birdTrailGeo.attributes.color.needsUpdate = true;
            }
        }

        function buildGrandBirdFlightCurve(startWorldPos) {
            const camZ = camera3D ? camera3D.position.z : 7.45;
            const camY = camera3D ? camera3D.position.y : 1.42;
            const ultraCloseZ = camZ - 1.25;

            return new THREE.CatmullRomCurve3([
                startWorldPos.clone(),
                new THREE.Vector3(1.16, 2.26, 1.62),
                new THREE.Vector3(0.58, 3.35, 0.78),
                new THREE.Vector3(-1.05, 2.58, 1.75),
                new THREE.Vector3(-0.75, 1.02, 3.32),
                new THREE.Vector3(-0.50, camY + 0.16, ultraCloseZ - 0.5),
                new THREE.Vector3(0.14, camY + 0.08, ultraCloseZ),
                new THREE.Vector3(0.60, camY + 0.56, ultraCloseZ - 0.65),
                new THREE.Vector3(-0.28, 3.82, 1.05),
                new THREE.Vector3(-1.12, 2.15, 2.68),
                new THREE.Vector3(-0.18, camY + 0.30, camZ - 2.15),
                new THREE.Vector3(1.12, 3.40, 1.62),
                new THREE.Vector3(1.18, 2.24, 1.56),
                startWorldPos.clone()
            ], false, 'centripetal', 0.5);
        }

        // 射线交互
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();

        function isHittingBirdcage(clientX, clientY) {
            pointer.x = (clientX / window.innerWidth) * 2 - 1;
            pointer.y = -(clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(pointer, camera3D);
            const cageHit = birdcageGroup && raycaster.intersectObjects(birdcageGroup.children, true).length > 0;
            const birdHit = luminousBirdGroup && raycaster.intersectObjects(luminousBirdGroup.children, true).length > 0;
            return cageHit || birdHit;
        }

        function handleBirdcageShortTap() {
            if (cageState === 'closed') {
                cageState = 'open';
                closeCageAfterReturn = false;
                birdFlutterBoost = 0.85;
                return;
            }
            if (cageState === 'open' && birdFlightState === 'perched') {
                const livePerch = new THREE.Vector3();
                birdPerchAnchor.getWorldPosition(livePerch);
                birdFlightCurve = buildGrandBirdFlightCurve(livePerch);
                birdFlightState = 'flying';
                birdFlightProgress = 0;
                birdBankAngle = 0;
                closeCageAfterReturn = false;
                resetBirdRibbons();
            }
        }

        function handleBirdcageLongPress() {
            if (cageState === 'closed') return;
            if (birdFlightState === 'perched') {
                cageState = 'closed';
                closeCageAfterReturn = false;
            } else {
                closeCageAfterReturn = true;
            }
        }

        function handleChamberInteraction(clientX, clientY) {
            pointer.x = (clientX / window.innerWidth) * 2 - 1;
            pointer.y = -(clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(pointer, camera3D);

            const candidates = [];
            const pushHit = (kind, objs, recursive = true, distBias = 0) => {
                const list = (Array.isArray(objs) ? objs : [objs]).filter(Boolean);
                if (list.length === 0) return;
                const hits = raycaster.intersectObjects(list, recursive);
                if (hits.length > 0) {
                    candidates.push({ kind, dist: hits[0].distance + distBias });
                }
            };

            pushHit('speaker', speakerGroup ? speakerGroup.children : null, true, -0.15);
            pushHit('wine', wineGlassGroup ? wineGlassGroup.children : null, true, -0.05);
            pushHit('birdcage', [birdcageGroup, luminousBirdGroup], true, 0);
            pushHit('lamp', floorLampGroup ? floorLampGroup.children : null, true, 0);
            pushHit('pot', potGroup ? potGroup.children : null, true, 0);
            pushHit('curtain', [leftDrapeMesh, rightDrapeMesh], false, 0.05);

            if (candidates.length === 0) return;
            candidates.sort((a, b) => a.dist - b.dist);

            const hitKind = candidates[0].kind;
            if (hitKind === 'speaker') {
                if (typeof openAcousticsChamber === 'function') openAcousticsChamber();
            } else if (hitKind === 'wine') {
                alert('「清酌 // RESERVE」\n醒酒微醺，敬这静谧良夜。');
            } else if (hitKind === 'birdcage') {
                handleBirdcageShortTap();
            } else if (hitKind === 'lamp') {
                cycleRoomLightMode();
            } else if (hitKind === 'pot') {
                zoomCameraToGladiolus();
            } else if (hitKind === 'curtain') {
                curtainTargetOpen = curtainTargetOpen > 0.7 ? 0.38 : 1.0;
                showChamberLightToast(curtainTargetOpen > 0.7 ? '电动帘 // 敞开赏月' : '电动帘 // 静谧半合');
            }
        }

        let pDownX = 0, pDownY = 0;
        let cageLongPressTimer = null;
        let cageLongPressConsumed = false;

        canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        canvas.addEventListener('pointerdown', (e) => {
            pDownX = e.clientX;
            pDownY = e.clientY;
            cageLongPressConsumed = false;
            if (cageLongPressTimer) {
                clearTimeout(cageLongPressTimer);
                cageLongPressTimer = null;
            }
            if (isHittingBirdcage(e.clientX, e.clientY)) {
                cageLongPressTimer = setTimeout(() => {
                    cageLongPressConsumed = true;
                    handleBirdcageLongPress();
                }, 450);
            }
        });

        canvas.addEventListener('pointermove', (e) => {
            if (!cageLongPressTimer) return;
            if (Math.hypot(e.clientX - pDownX, e.clientY - pDownY) > 12) {
                clearTimeout(cageLongPressTimer);
                cageLongPressTimer = null;
            }
        });

        canvas.addEventListener('pointerup', (e) => {
            if (cageLongPressTimer) {
                clearTimeout(cageLongPressTimer);
                cageLongPressTimer = null;
            }
            if (cageLongPressConsumed) {
                cageLongPressConsumed = false;
                return;
            }
            if (Math.hypot(e.clientX - pDownX, e.clientY - pDownY) <= 12) {
                handleChamberInteraction(e.clientX, e.clientY);
            }
        });

        canvas.addEventListener('pointercancel', () => {
            if (cageLongPressTimer) {
                clearTimeout(cageLongPressTimer);
                cageLongPressTimer = null;
            }
            cageLongPressConsumed = false;
        });

        window.addEventListener('resize', updateCameraViewportConfig);
        updateCameraViewportConfig();

        function animateLoop() {
            requestAnimationFrame(animateLoop);
            const featureView = document.getElementById('view-features');
            if (!featureView || !featureView.classList.contains('active') || featureView.classList.contains('is-2d-mode') || document.hidden) return;
            const overlayIds = [
                'view-reading', 'yw-reader-view', 'view-forum', 'view-acoustics',
                'view-chat-chamber', 'view-group-chamber', 'view-story-chamber',
                'view-voice-call', 'view-video-call'
            ];
            if (overlayIds.some(id => document.getElementById(id)?.classList.contains('active'))) return;

            const elapsed = clock3D.getElapsedTime();

            const targetLP = ROOM_LIGHT_PRESETS[roomLightMode] || ROOM_LIGHT_PRESETS.warm;
            if (roomAmbientLight) {
                roomAmbientLight.color.lerp(new THREE.Color(targetLP.hemiSky), 0.06);
                roomAmbientLight.groundColor.lerp(new THREE.Color(targetLP.hemiGround), 0.06);
                roomAmbientLight.intensity = THREE.MathUtils.lerp(roomAmbientLight.intensity, targetLP.hemiInt, 0.06);
            }
            if (roomCeilingLight) {
                roomCeilingLight.color.lerp(new THREE.Color(targetLP.ceilCol), 0.06);
                roomCeilingLight.intensity = THREE.MathUtils.lerp(roomCeilingLight.intensity, targetLP.ceilInt, 0.06);
            }
            if (roomFrontFillLight) {
                roomFrontFillLight.color.lerp(new THREE.Color(targetLP.frontCol), 0.06);
                roomFrontFillLight.intensity = THREE.MathUtils.lerp(roomFrontFillLight.intensity, targetLP.frontInt, 0.06);
            }
            if (roomSkyLight) {
                roomSkyLight.color.lerp(new THREE.Color(targetLP.skyCol), 0.06);
                roomSkyLight.intensity = THREE.MathUtils.lerp(roomSkyLight.intensity, targetLP.skyInt, 0.06);
            }
            if (roomDeskLight) {
                roomDeskLight.color.lerp(new THREE.Color(targetLP.deskCol), 0.06);
                roomDeskLight.intensity = THREE.MathUtils.lerp(roomDeskLight.intensity, targetLP.deskInt, 0.06);
            }
            if (lampPointLight) {
                lampPointLight.color.lerp(new THREE.Color(targetLP.lampCol), 0.06);
                lampPointLight.intensity = THREE.MathUtils.lerp(lampPointLight.intensity, targetLP.lampInt * 3.8, 0.06);
            }
            if (lampDiffuserMat) {
                lampDiffuserMat.color.lerp(new THREE.Color(targetLP.diffuserCol), 0.06);
                lampDiffuserMat.emissive.lerp(new THREE.Color(targetLP.diffuserEmissive), 0.06);
                lampDiffuserMat.emissiveIntensity = THREE.MathUtils.lerp(lampDiffuserMat.emissiveIntensity, targetLP.diffuserEmissiveInt, 0.06);
            }
            if (lampHaloSprite) {
                const haloTargetCol = new THREE.Color(targetLP.haloCol);
                lampHaloSprite.material.color.lerp(haloTargetCol, 0.06);
                lampHaloSprite.material.opacity = THREE.MathUtils.lerp(lampHaloSprite.material.opacity, targetLP.haloOp * 1.45, 0.06);
                if (lampHaloSprite.userData && lampHaloSprite.userData.floorMat) {
                    lampHaloSprite.userData.floorMat.color.lerp(haloTargetCol, 0.06);
                    lampHaloSprite.userData.floorMat.opacity = THREE.MathUtils.lerp(lampHaloSprite.userData.floorMat.opacity, targetLP.haloOp * 1.35, 0.06);
                }
            }
            if (renderer3D) {
                renderer3D.toneMappingExposure = THREE.MathUtils.lerp(renderer3D.toneMappingExposure, targetLP.exposure, 0.06);
            }
            if (curtainCoveMat) curtainCoveMat.color.lerp(new THREE.Color(targetLP.diffuserEmissive), 0.06);
            if (curtainCoveLight) curtainCoveLight.color.lerp(new THREE.Color(targetLP.lampCol), 0.06);

            const openDelta = Math.abs(curtainOpenFactor - curtainTargetOpen);
            if (openDelta > 0.001) {
                curtainOpenFactor = THREE.MathUtils.lerp(curtainOpenFactor, curtainTargetOpen, 0.065);
                curtainDrapeDirty = true;
            } else if (curtainOpenFactor !== curtainTargetOpen) {
                curtainOpenFactor = curtainTargetOpen;
                curtainDrapeDirty = true;
            }

            if (curtainDrapeDirty) {
                curtainDrapeDirty = false;
                [leftDrapeMesh, rightDrapeMesh].forEach((drape) => {
                    if (!drape) return;
                    const cfg = drape.userData;
                    const pos = drape.geometry.attributes.position;
                    const uv = drape.geometry.attributes.uv;
                    const curW = THREE.MathUtils.lerp(cfg.closedWidth, cfg.openWidth, curtainOpenFactor);
                    const depthNow = cfg.maxDepth * THREE.MathUtils.lerp(0.68, 1.0, curtainOpenFactor);

                    for (let i = 0; i < pos.count; i++) {
                        const uRaw = uv.getX(i);
                        const vRaw = uv.getY(i);
                        const fromWall = cfg.side === -1 ? uRaw : (1 - uRaw);
                        const dropFrac = 1 - vRaw;
                        const hemFlare = 1 + dropFrac * 0.032;
                        const phase = fromWall * Math.PI * 2 * cfg.pleats;
                        const xPos = cfg.anchorX - cfg.side * (fromWall * curW * hemFlare);
                        const zPleat = Math.sin(phase) * depthNow * (0.86 + 0.14 * Math.sin(dropFrac * Math.PI));
                        pos.setX(i, xPos);
                        pos.setZ(i, zPleat);
                    }
                    pos.needsUpdate = true;
                    drape.geometry.computeVertexNormals();
                });
            }

            [leftCurtainMesh, rightCurtainMesh].forEach((sheer, idx) => {
                if (!sheer) return;
                const cfg = sheer.userData;
                const pos = sheer.geometry.attributes.position;
                const uv = sheer.geometry.attributes.uv;
                const curW = THREE.MathUtils.lerp(cfg.closedWidth, cfg.openWidth, curtainOpenFactor);
                const depthNow = cfg.maxDepth * THREE.MathUtils.lerp(0.70, 1.0, curtainOpenFactor);

                for (let i = 0; i < pos.count; i++) {
                    const uRaw = uv.getX(i);
                    const vRaw = uv.getY(i);
                    const fromWall = cfg.side === -1 ? uRaw : (1 - uRaw);
                    const dropFrac = 1 - vRaw;
                    const dropWeight = Math.pow(dropFrac, 1.35);
                    const phase = fromWall * Math.PI * 2 * cfg.pleats;
                    const xPos = cfg.anchorX - cfg.side * (fromWall * curW);
                    const basePleat = Math.sin(phase) * depthNow;
                    const edgeWeight = 0.35 + 0.65 * fromWall;
                    const breeze = (Math.sin(elapsed * 1.45 + dropFrac * 4.2 + fromWall * 3.1 + idx * 1.6) * 0.052 + 0.022) * dropWeight * edgeWeight;
                    const ripple = Math.cos(elapsed * 2.3 - dropFrac * 5.6) * 0.014 * dropWeight * edgeWeight;
                    pos.setX(i, xPos);
                    pos.setZ(i, Math.max(-0.055, basePleat + breeze + ripple));
                }
                pos.needsUpdate = true;
                sheer.geometry.computeVertexNormals();
            });

            if (driftingConstellationGroup) {
                driftingConstellationGroup.rotation.y = Math.sin(elapsed * 0.25) * 0.22;
                driftingConstellationGroup.position.x = Math.sin(elapsed * 0.35) * 0.28;
                driftingConstellationGroup.position.y = Math.cos(elapsed * 0.45) * 0.16;
            }
            if (crescentMoonGroup) {
                crescentMoonGroup.position.y = 3.85 + Math.sin(elapsed * 0.9) * 0.05;
            }
            if (flowerPointLight) {
                flowerPointLight.color.setHex(0xb8464c);
                flowerPointLight.intensity = 0.52 + Math.sin(elapsed * 1.5) * 0.12;
            }

            if (speakerGroup) {
                const moonSilver = new THREE.Color(0xaecbff);
                const champagneGold = new THREE.Color(0xe6c89e);

                const topHalo = speakerGroup.getObjectByName('topHaloRing');
                if (topHalo) {
                    const topBlend = (Math.sin(elapsed * 1.1) + 1) * 0.5;
                    topHalo.material.color.copy(moonSilver).lerp(champagneGold, topBlend);
                    const haloScale = 1.0 + Math.sin(elapsed * 2.6) * 0.03;
                    topHalo.scale.set(haloScale, haloScale, 1);
                }

                waveBars.forEach((layer) => {
                    const { pivot, bars, cfg } = layer;
                    pivot.rotation.y = elapsed * cfg.rotSpeed;
                    const baseColorShift = (Math.sin(elapsed * 1.05 + cfg.phaseOffset) + 1) * 0.5;

                    bars.forEach((b) => {
                        const primaryWave = Math.sin(b.theta * cfg.waveFreq + elapsed * 4.4 + cfg.phaseOffset);
                        const harmonicWave = Math.cos(b.theta * (cfg.waveFreq * 2) - elapsed * 3.1);
                        const envelope = Math.max(0, primaryWave * 0.65 + harmonicWave * 0.35);

                        const barHeight = 0.010 + Math.pow(envelope, 1.45) * cfg.maxAmp;
                        b.mesh.scale.y = barHeight;

                        const localBlend = Math.min(1, Math.max(0, baseColorShift * 0.75 + envelope * 0.25));
                        b.mesh.material.color.copy(moonSilver).lerp(champagneGold, localBlend);
                        b.mesh.material.opacity = 0.34 + envelope * 0.42;
                    });
                });
            }

            const dt = Math.min(0.05, Math.max(0.001, elapsed - lastFrameElapsed));
            lastFrameElapsed = elapsed;

            if (birdcageGroup) {
                birdcageGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.022;
                birdcageGroup.rotation.x = Math.cos(elapsed * 0.68) * 0.012;
            }
            if (cageDoorPivot) {
                const targetDoorAngle = cageState === 'open' ? -Math.PI * 0.78 : 0;
                cageDoorPivot.rotation.y = THREE.MathUtils.lerp(cageDoorPivot.rotation.y, targetDoorAngle, 0.11);
            }

            if (luminousBirdGroup && birdPerchAnchor) {
                const perchWorldPos = new THREE.Vector3();
                birdPerchAnchor.getWorldPosition(perchWorldPos);
                perchWorldPos.y -= 0.018;

                const isFlying = birdFlightState === 'flying';
                if (birdPointLight) {
                    birdPointLight.intensity = (isFlying ? 2.15 : 1.45) + Math.sin(elapsed * 2.2) * 0.22;
                }
                if (birdAuraSprite) {
                    const auraPulse = (isFlying ? 0.76 : 0.58) + Math.sin(elapsed * 2.2) * 0.05;
                    birdAuraSprite.scale.set(auraPulse, auraPulse, 1);
                }

                if (!isFlying) {
                    luminousBirdGroup.position.lerp(perchWorldPos, 0.24);
                    const idleBodyYaw = -0.22 + Math.sin(elapsed * 0.72) * 0.15;
                    luminousBirdGroup.rotation.set(Math.sin(elapsed * 2.0) * 0.025, idleBodyYaw, 0);

                    if (birdLegsGroup) birdLegsGroup.scale.y = THREE.MathUtils.lerp(birdLegsGroup.scale.y, 1.0, 0.2);
                    if (birdHeadPivot) {
                        const headLookY = Math.sin(elapsed * 1.1) * 0.34 + Math.sin(elapsed * 2.4) * 0.10;
                        const headTiltZ = Math.sin(elapsed * 0.8) * 0.16;
                        const headNodX = -0.04 + Math.sin(elapsed * 1.7) * 0.06;
                        birdHeadPivot.rotation.set(headNodX, headLookY, headTiltZ);
                    }
                    if (birdTailPivot) {
                        birdTailPivot.rotation.x = -0.52 + Math.sin(elapsed * 2.2) * 0.04;
                        if (birdTailMidPivot) {
                            birdTailMidPivot.rotation.x = -0.18 + Math.sin(elapsed * 2.2 - 0.7) * 0.06;
                            birdTailMidPivot.rotation.y = Math.sin(elapsed * 1.5) * 0.05;
                        }
                    }

                    if (birdFlutterBoost > 0) {
                        birdFlutterBoost = Math.max(0, birdFlutterBoost - dt);
                        const fWave = Math.sin(elapsed * 28) * 0.55;
                        birdLeftWingPivot.rotation.set(0, 0.14, 0.15 + fWave);
                        birdRightWingPivot.rotation.set(0, -0.14, -0.15 - fWave);
                        if (birdLeftOuterWing) birdLeftOuterWing.rotation.set(0, 0, Math.sin(elapsed * 28 - 0.6) * 0.34);
                        if (birdRightOuterWing) birdRightOuterWing.rotation.set(0, 0, -Math.sin(elapsed * 28 - 0.6) * 0.34);
                    } else {
                        birdLeftWingPivot.rotation.x = THREE.MathUtils.lerp(birdLeftWingPivot.rotation.x, -0.10, 0.14);
                        birdLeftWingPivot.rotation.y = THREE.MathUtils.lerp(birdLeftWingPivot.rotation.y, 0.70, 0.14);
                        birdLeftWingPivot.rotation.z = THREE.MathUtils.lerp(birdLeftWingPivot.rotation.z, 1.14, 0.14);

                        birdRightWingPivot.rotation.x = THREE.MathUtils.lerp(birdRightWingPivot.rotation.x, -0.10, 0.14);
                        birdRightWingPivot.rotation.y = THREE.MathUtils.lerp(birdRightWingPivot.rotation.y, -0.70, 0.14);
                        birdRightWingPivot.rotation.z = THREE.MathUtils.lerp(birdRightWingPivot.rotation.z, -1.14, 0.14);

                        if (birdLeftOuterWing) birdLeftOuterWing.rotation.set(0, 0.42, 0.22);
                        if (birdRightOuterWing) birdRightOuterWing.rotation.set(0, -0.42, -0.22);
                    }

                    birdTrailSpawnAcc += dt;
                    if (birdTrailSpawnAcc >= 0.24) {
                        birdTrailSpawnAcc = 0;
                        const freeSlot = birdTrailPool.find(p => p.life <= 0);
                        if (freeSlot) {
                            freeSlot.x = perchWorldPos.x + (Math.random() - 0.5) * 0.16;
                            freeSlot.y = perchWorldPos.y + 0.06 + Math.random() * 0.10;
                            freeSlot.z = perchWorldPos.z + (Math.random() - 0.5) * 0.16;
                            freeSlot.vx = (Math.random() - 0.5) * 0.04;
                            freeSlot.vy = 0.08 + Math.random() * 0.07;
                            freeSlot.vz = (Math.random() - 0.5) * 0.04;
                            freeSlot.maxLife = 1.6 + Math.random() * 0.8;
                            freeSlot.life = freeSlot.maxLife;
                        }
                    }
                } else if (birdFlightCurve) {
                    birdFlightProgress += dt / 12.8;
                    if (birdFlightProgress >= 1) {
                        birdFlightProgress = 0;
                        birdFlightState = 'perched';
                        birdBankAngle = 0;
                        luminousBirdGroup.position.copy(perchWorldPos);
                        if (closeCageAfterReturn) {
                            cageState = 'closed';
                            closeCageAfterReturn = false;
                        }
                    } else {
                        const t = birdFlightProgress;
                        let easedT = t;
                        if (t < 0.06) easedT = (t * t) / 0.06;
                        else if (t > 0.94) {
                            const r = 1 - t;
                            easedT = 1 - (r * r) / 0.06;
                        }

                        const currPos = birdFlightCurve.getPoint(easedT);
                        const nextPos = birdFlightCurve.getPoint(Math.min(1, easedT + 0.01));
                        const nextNextPos = birdFlightCurve.getPoint(Math.min(1, easedT + 0.022));

                        if (t < 0.05) currPos.lerpVectors(perchWorldPos, currPos, t / 0.05);
                        else if (t > 0.95) currPos.lerpVectors(currPos, perchWorldPos, (t - 0.95) / 0.05);

                        luminousBirdGroup.position.copy(currPos);
                        luminousBirdGroup.lookAt(nextPos);

                        const tan1 = nextPos.clone().sub(currPos).normalize();
                        const tan2 = nextNextPos.clone().sub(nextPos).normalize();
                        const turnSign = tan1.x * tan2.z - tan1.z * tan2.x;
                        const targetBank = THREE.MathUtils.clamp(turnSign * 13.5, -0.74, 0.74);
                        birdBankAngle = THREE.MathUtils.lerp(birdBankAngle, targetBank, 0.14);
                        luminousBirdGroup.rotateZ(birdBankAngle);

                        if (birdLegsGroup) birdLegsGroup.scale.y = THREE.MathUtils.lerp(birdLegsGroup.scale.y, 0.15, 0.25);
                        if (birdHeadPivot) birdHeadPivot.rotation.set(-0.08, 0, 0);

                        const isGlide = (t > 0.36 && t < 0.48) || (t > 0.72 && t < 0.79);
                        const flapFreq = isGlide ? 8.5 : 21.0;
                        const innerAmp = isGlide ? 0.20 : 0.72;
                        const outerAmp = isGlide ? 0.14 : 0.48;

                        const innerAngle = Math.sin(elapsed * flapFreq) * innerAmp;
                        const outerAngle = Math.sin(elapsed * flapFreq - 0.75) * outerAmp;

                        birdLeftWingPivot.rotation.set(0, 0.05, innerAngle);
                        birdRightWingPivot.rotation.set(0, -0.05, -innerAngle);
                        if (birdLeftOuterWing) birdLeftOuterWing.rotation.set(0, 0, outerAngle);
                        if (birdRightOuterWing) birdRightOuterWing.rotation.set(0, 0, -outerAngle);

                        if (birdTailPivot) {
                            birdTailPivot.rotation.x = 0.06 + Math.sin(elapsed * flapFreq - 0.3) * 0.09;
                            if (birdTailMidPivot) {
                                birdTailMidPivot.rotation.x = Math.sin(elapsed * flapFreq - 1.1) * 0.16;
                                birdTailMidPivot.rotation.y = -birdBankAngle * 0.42;
                            }
                        }

                        birdTrailSpawnAcc += dt;
                        if (birdTrailSpawnAcc >= 0.030) {
                            birdTrailSpawnAcc = 0;
                            const freeSlot = birdTrailPool.find(p => p.life <= 0);
                            if (freeSlot) {
                                freeSlot.x = currPos.x + (Math.random() - 0.5) * 0.11;
                                freeSlot.y = currPos.y + (Math.random() - 0.5) * 0.08;
                                freeSlot.z = currPos.z + (Math.random() - 0.5) * 0.11;
                                freeSlot.vx = (Math.random() - 0.5) * 0.09;
                                freeSlot.vy = -0.04 - Math.random() * 0.06;
                                freeSlot.vz = (Math.random() - 0.5) * 0.09;
                                freeSlot.maxLife = 1.15 + Math.random() * 0.65;
                                freeSlot.life = freeSlot.maxLife;
                            }
                        }
                    }
                }
            }

            updateBirdRibbons(birdFlightState === 'flying', dt);
            camera3D.position.lerp(camTargetPos, 0.06);
            renderer3D.render(scene3D, camera3D);
        }
        animateLoop();

        isWebGlInitialized = true;
    }

    let gladiolusInteractTimer = null;

    function zoomCameraToGladiolus() {
        if (isChamberFocused) return;
        isChamberFocused = true;
        const isPortrait = window.innerWidth / window.innerHeight < 1.0;
        camTargetPos.set(0.42, isPortrait ? 2.25 : 2.1, isPortrait ? 1.55 : 1.35);

        const labelsHud = document.getElementById('gladiolus-labels-hud');
        const returnHud = document.getElementById('chamber-return-hud');
        if (gladiolusInteractTimer) clearTimeout(gladiolusInteractTimer);
        if (labelsHud) {
            labelsHud.classList.remove('interactive');
            labelsHud.classList.add('visible');
            gladiolusInteractTimer = setTimeout(() => {
                if (isChamberFocused) labelsHud.classList.add('interactive');
            }, 480);
        }
        if (returnHud) returnHud.classList.add('visible');
    }

    function reset3DCameraOverview(e) {
        if (e) e.stopPropagation();
        isChamberFocused = false;
        if (gladiolusInteractTimer) {
            clearTimeout(gladiolusInteractTimer);
            gladiolusInteractTimer = null;
        }
        updateCameraViewportConfig();

        const labelsHud = document.getElementById('gladiolus-labels-hud');
        const returnHud = document.getElementById('chamber-return-hud');
        if (labelsHud) labelsHud.classList.remove('visible', 'interactive');
        if (returnHud) returnHud.classList.remove('visible');
    }

    function handleChamberAction(type, e) {
        if (e) e.stopPropagation();
        const labelsHud = document.getElementById('gladiolus-labels-hud');
        if (!isChamberFocused || !labelsHud || !labelsHud.classList.contains('interactive')) {
            return;
        }
        if (type === 'reading') {
            if (typeof openYueweiReadingHub === 'function') {
                openYueweiReadingHub();
                return;
            }
        }
        if (type === 'forum') {
            if (typeof openQingtanForum === 'function') {
                openQingtanForum();
                return;
            }
        }
        const titles = {
            reading: '「阅微 // READING」\n展卷阅读。',
            forum: '「清谈 // FORUM」\n长廊聚首，畅叙幽情。',
            space: '「连理 // SPACE」\n同心结印，两情脉脉。',
            pending: '「留白 // PENDING」\n万象更新，待赋新章。'
        };
        alert(titles[type] || '正在前往...');
    }

    function activate3DChamberView() {
        initWebGLChamber();
        updateCameraViewportConfig();
        if (clock3D) lastFrameElapsed = clock3D.getElapsedTime();
        if (glowSpriteTex) glowSpriteTex.needsUpdate = true;
    }

    // 4. 暴露标准全局接口供本体及连理等插件无缝联动
    window.initWebGLChamber = initWebGLChamber;
    window.updateCameraViewportConfig = updateCameraViewportConfig;
    window.activate3DChamberView = activate3DChamberView;
    window.zoomCameraToGladiolus = zoomCameraToGladiolus;
    window.reset3DCameraOverview = reset3DCameraOverview;
    window.handleChamberAction = handleChamberAction;
    window.cycleRoomLightMode = cycleRoomLightMode;

    // 5. 若模块载入完成时用户已停留在 3D 夜室页，立即唤启渲染（防首帧白屏竞态）
    const featView = document.getElementById('view-features');
    if (featView && featView.classList.contains('active') && !featView.classList.contains('is-2d-mode')) {
        activate3DChamberView();
    }
})();
