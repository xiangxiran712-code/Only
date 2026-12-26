/* ================= 机甲内舱 3D 开屏模块 // modules/mecha_splash.js ================= */
(function installCyberMechaLabSplashModule() {
    const PIN_LS_KEY = 'dossier_splash_passcode';
    const SPLASH_ENABLED_LS_KEY = 'dossier_splash_enabled';
    const SPLASH_STYLE_LS_KEY = 'dossier_splash_style';
    const SEC_Q_LS_KEY = 'dossier_splash_sec_question';
    const SEC_A_LS_KEY = 'dossier_splash_sec_answer';
    const DEFAULT_PIN = '1314';
    const HOLD_DURATION_MS = 820;
    const RING_CIRCUMFERENCE = 201;

    function clearMechaBootCurtain() {
        document.documentElement.removeAttribute('data-mecha-boot');
    }

    // 未开启开屏、或当前选用简约白/黑开屏时，直接静默退出，零性能占用
    try {
        const spStyle = localStorage.getItem(SPLASH_STYLE_LS_KEY) || 'minimal-light';
        if (localStorage.getItem(SPLASH_ENABLED_LS_KEY) === '0' || spStyle === 'minimal-light' || spStyle === 'minimal-dark') {
            clearMechaBootCurtain();
            return;
        }
    } catch (e) {}

    if (typeof THREE === 'undefined') {
        clearMechaBootCurtain();
        return;
    }

    // ================= 0. 动态挂载 3D 机甲开屏专属样式与结构 =================
    const MECHA_SPLASH_CSS = `
        #dossier-launch-splash {
            --sp-bg: #e7edf5;
            --sp-ink: #132238;
            --sp-muted: rgba(34, 58, 92, 0.72);
            --sp-accent: #2b6cb0;
            --sp-accent-bright: #5b9be0;
            --sp-accent-deep: #0b2a66;
            --sp-accent-soft: rgba(43, 108, 176, 0.10);
            --sp-accent-glow: rgba(74, 144, 226, 0.42);
            --sp-line: rgba(43, 108, 176, 0.34);
            --sp-alarm-edge: rgba(11, 42, 102, 0.36);
            --sp-hud-bg: rgba(246, 250, 255, 0.42);
            --sp-key-bg: rgba(255, 255, 255, 0.12);

            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100dvh;
            z-index: 99999;
            background: var(--sp-bg);
            overflow: hidden;
            user-select: none;
            -webkit-user-select: none;
            -webkit-touch-callout: none;
            font-family: var(--font-sans);
            transition: opacity 0.45s ease;
        }
        html[data-ui-theme="night"] #dossier-launch-splash {
            --sp-bg: #08090c;
            --sp-ink: #f3e9eb;
            --sp-muted: rgba(230, 198, 204, 0.68);
            --sp-accent: #b01e31;
            --sp-accent-bright: #df4d60;
            --sp-accent-deep: #6e0c18;
            --sp-accent-soft: rgba(176, 30, 49, 0.12);
            --sp-accent-glow: rgba(214, 58, 78, 0.46);
            --sp-line: rgba(214, 68, 86, 0.36);
            --sp-alarm-edge: rgba(128, 14, 28, 0.40);
            --sp-hud-bg: rgba(16, 12, 14, 0.46);
            --sp-key-bg: rgba(255, 255, 255, 0.04);
        }
        #dossier-launch-splash.is-transparent-bg { background: transparent; }
        #dossier-launch-splash.is-done { opacity: 0; pointer-events: none; }

        #sp-3d-canvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            display: block;
            outline: none;
            touch-action: none;
            z-index: 1;
        }
        .sp-hud-top {
            position: absolute;
            top: 16px;
            left: 50%;
            transform: translateX(-50%);
            width: min(416px, calc(100vw - 24px));
            display: flex;
            justify-content: space-between;
            align-items: center;
            z-index: 10;
            pointer-events: none;
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            letter-spacing: 1.2px;
        }
        .sp-hud-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 3.5px 9px;
            background: var(--sp-hud-bg);
            border: 0.75px solid var(--sp-line);
            border-radius: 3px;
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            color: var(--sp-ink);
        }
        .sp-status-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: var(--sp-accent-bright);
            box-shadow: 0 0 6px var(--sp-accent-glow);
            transition: background 0.35s ease;
        }
        .sp-alarm-vignette {
            position: absolute;
            inset: 0;
            pointer-events: none;
            z-index: 9;
            opacity: 0;
            box-shadow: inset 0 0 96px var(--sp-alarm-edge);
        }
        #dossier-launch-splash.is-alarm .sp-alarm-vignette {
            animation: spDeepBreath 1.25s ease-in-out infinite;
        }
        #dossier-launch-splash.is-alarm .sp-status-dot {
            background: var(--sp-accent-deep);
            animation: spDotPulse 0.9s ease-in-out infinite;
        }
        @keyframes spDeepBreath { 0%, 100% { opacity: 0.18; } 50% { opacity: 0.82; } }
        @keyframes spDotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }

        .sp-bottom-cue {
            position: absolute;
            bottom: 34px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 10;
            padding: 5px 15px;
            background: var(--sp-hud-bg);
            border: 0.75px solid var(--sp-line);
            border-radius: 16px;
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            color: var(--sp-ink);
            font-size: 8.5px;
            font-weight: 500;
            letter-spacing: 1.4px;
            white-space: nowrap;
            pointer-events: none;
            transition: opacity 0.3s ease, transform 0.3s ease;
        }
        .sp-bottom-cue.is-hidden { opacity: 0; transform: translate(-50%, 8px); }

        .sp-finger-float-layer {
            position: absolute;
            inset: 0;
            z-index: 16;
            pointer-events: none;
            opacity: 0;
            transition: opacity 0.42s ease;
        }
        .sp-finger-float-layer.active { opacity: 1; }
        .sp-finger-orb {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) scale(0.9);
            width: 78px;
            height: 78px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            pointer-events: none;
            touch-action: none;
            background: transparent;
            border: none;
            transition: transform 0.46s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .sp-finger-float-layer.active .sp-finger-orb {
            transform: translate(-50%, -50%) scale(1);
            pointer-events: auto;
        }
        .sp-finger-ripple {
            position: absolute;
            inset: 4px;
            border-radius: 50%;
            border: 0.65px solid var(--sp-accent-bright);
            opacity: 0;
            pointer-events: none;
            animation: spFineRipple 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .sp-finger-ripple.r2 { animation-delay: 1.1s; }
        @keyframes spFineRipple {
            0% { transform: scale(0.92); opacity: 0.62; }
            100% { transform: scale(1.42); opacity: 0; }
        }
        .sp-finger-svg {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            overflow: visible;
            pointer-events: none;
        }
        .sp-hair-ring-outer {
            fill: none;
            stroke: var(--sp-accent-bright);
            stroke-width: 0.65;
            stroke-dasharray: 16 8 2 8;
            opacity: 0.65;
            transform-origin: 39px 39px;
            animation: spFineSpinCW 18s linear infinite;
        }
        .sp-hair-ring-inner {
            fill: none;
            stroke: var(--sp-accent-bright);
            stroke-width: 0.55;
            stroke-dasharray: 7 11;
            opacity: 0.45;
            transform-origin: 39px 39px;
            animation: spFineSpinCCW 11s linear infinite;
        }
        .sp-hair-ticks {
            stroke: var(--sp-accent-bright);
            stroke-width: 0.7;
            opacity: 0.85;
            filter: drop-shadow(0 0 3px var(--sp-accent-glow));
        }
        .sp-finger-orb.is-holding .sp-hair-ring-outer { animation-duration: 3.4s; opacity: 1; }
        .sp-finger-orb.is-holding .sp-hair-ring-inner { animation-duration: 2.2s; opacity: 0.9; }
        @keyframes spFineSpinCW { to { transform: rotate(360deg); } }
        @keyframes spFineSpinCCW { to { transform: rotate(-360deg); } }

        .sp-finger-prog-ring {
            fill: none;
            stroke: #ffffff;
            stroke-width: 1.45;
            stroke-linecap: round;
            stroke-dasharray: 201;
            stroke-dashoffset: 201;
            transform: rotate(-90deg);
            transform-origin: 39px 39px;
            filter: drop-shadow(0 0 5px var(--sp-accent-glow)) drop-shadow(0 0 2px #ffffff);
        }
        .sp-finger-core {
            position: relative;
            width: 50px;
            height: 50px;
            border-radius: 50%;
            background: radial-gradient(circle, var(--sp-accent-soft) 0%, transparent 72%);
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            transition: transform 0.2s ease, background 0.2s ease;
        }
        .sp-finger-orb.is-holding .sp-finger-core {
            transform: scale(0.95);
            background: radial-gradient(circle, var(--sp-accent-glow) 0%, transparent 75%);
        }
        .sp-finger-icon {
            width: 32px;
            height: 32px;
            stroke: var(--sp-accent-bright);
            stroke-width: 1.05;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
            filter: drop-shadow(0 0 4px var(--sp-accent-glow));
            transition: transform 0.22s ease, stroke 0.22s ease;
        }
        .sp-finger-orb.is-holding .sp-finger-icon {
            transform: scale(1.06);
            stroke: #ffffff;
            filter: drop-shadow(0 0 7px var(--sp-accent-glow)) drop-shadow(0 0 2px #ffffff);
        }
        .sp-finger-scanbar {
            position: absolute;
            left: 8px;
            right: 8px;
            height: 1px;
            background: linear-gradient(90deg, transparent, #ffffff, transparent);
            box-shadow: 0 0 8px var(--sp-accent-glow), 0 0 3px #ffffff;
            top: 20%;
            opacity: 0;
            pointer-events: none;
        }
        .sp-finger-orb.is-holding .sp-finger-scanbar {
            opacity: 1;
            animation: spFingerLaser 0.65s ease-in-out infinite alternate;
        }
        @keyframes spFingerLaser { 0% { top: 18%; } 100% { top: 82%; } }

        .sp-finger-caption {
            position: absolute;
            top: calc(50% + 50px);
            left: 50%;
            transform: translateX(-50%);
            font-family: var(--font-typewriter);
            font-size: 8px;
            font-weight: 600;
            letter-spacing: 2.2px;
            color: var(--sp-ink);
            opacity: 0.88;
            white-space: nowrap;
            text-shadow: 0 0 8px var(--sp-accent-glow);
            pointer-events: none;
        }
        #sp-digital-barrier {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            z-index: 14;
            pointer-events: none;
            display: block;
            opacity: 0;
        }
        html[data-ui-theme="day"] .sp-finger-caption {
            text-shadow: 0 1px 6px rgba(255, 255, 255, 0.9);
        }

        .sp-holo-layer {
            position: absolute;
            inset: 0;
            z-index: 24;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.08s linear;
        }
        .sp-holo-layer.active { opacity: 1; pointer-events: auto; }
        .sp-holo-modal {
            position: relative;
            width: min(286px, calc(100vw - 44px));
            padding: 16px 15px 14px 15px;
            background: transparent;
            border: 0.75px solid var(--sp-line);
            border-radius: 4px;
            backdrop-filter: blur(5px);
            -webkit-backdrop-filter: blur(5px);
            box-shadow: inset 0 0 18px var(--sp-accent-soft), 0 0 18px var(--sp-accent-soft);
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 11px;
            box-sizing: border-box;
            transform: scaleY(0.14) scaleX(0.92);
            transition: transform 0.34s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .sp-holo-layer.active .sp-holo-modal { transform: scaleY(1) scaleX(1); }
        .sp-holo-modal.is-shake { animation: spHoloShake 0.32s ease; }
        @keyframes spHoloShake {
            0%, 100% { transform: translateX(0); }
            22% { transform: translateX(-7px); }
            48% { transform: translateX(7px); }
            74% { transform: translateX(-4px); }
        }
        .sp-holo-corner {
            position: absolute;
            width: 8px;
            height: 8px;
            border-color: var(--sp-accent-bright);
            border-style: solid;
            pointer-events: none;
        }
        .sp-holo-corner.tl { top: -1px; left: -1px; border-width: 1.2px 0 0 1.2px; }
        .sp-holo-corner.tr { top: -1px; right: -1px; border-width: 1.2px 1.2px 0 0; }
        .sp-holo-corner.bl { bottom: -1px; left: -1px; border-width: 0 0 1.2px 1.2px; }
        .sp-holo-corner.br { bottom: -1px; right: -1px; border-width: 0 1.2px 1.2px 0; }

        .sp-holo-head {
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding-bottom: 7px;
            border-bottom: 0.65px solid var(--sp-line);
        }
        .sp-holo-title { font-size: 9px; font-weight: 600; letter-spacing: 1.8px; color: var(--sp-ink); }
        .sp-holo-badge {
            font-family: var(--font-typewriter);
            font-size: 7px;
            padding: 1.5px 6px;
            border: 0.65px solid var(--sp-line);
            color: var(--sp-accent-bright);
        }
        .sp-holo-tip {
            font-family: var(--font-typewriter);
            font-size: 8px;
            color: var(--sp-ink);
            opacity: 0.85;
            text-align: center;
            min-height: 13px;
            letter-spacing: 0.6px;
        }
        .sp-pin-slots { display: flex; gap: 10px; margin: 1px 0; }
        .sp-pin-cell {
            width: 40px;
            height: 40px;
            border: 0.75px solid var(--sp-line);
            border-radius: 3px;
            background: var(--sp-key-bg);
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: var(--font-typewriter);
            font-size: 16px;
            font-weight: 600;
            color: var(--sp-ink);
            transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }
        .sp-pin-cell.filled {
            border-color: var(--sp-accent-bright);
            box-shadow: inset 0 0 10px var(--sp-accent-soft), 0 0 8px var(--sp-accent-soft);
        }
        .sp-keypad { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .sp-key-btn {
            height: 36px;
            border: 0.75px solid var(--sp-line);
            border-radius: 3px;
            background: var(--sp-key-bg);
            color: var(--sp-ink);
            font-family: var(--font-typewriter);
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.12s ease, transform 0.1s ease, border-color 0.12s ease;
        }
        .sp-key-btn:active {
            transform: scale(0.95);
            background: var(--sp-accent);
            border-color: var(--sp-accent-bright);
            color: #ffffff;
        }
        .sp-key-btn.is-fn { font-family: var(--font-sans); font-size: 8.5px; font-weight: 500; color: var(--sp-muted); }

        .sp-pin-panel { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 11px; }
        .sp-pin-panel.is-hidden { display: none; }
        .sp-recover-panel { width: 100%; display: none; flex-direction: column; gap: 8px; }
        .sp-recover-panel.active { display: flex; }
        .sp-recover-label { font-family: var(--font-typewriter); font-size: 7.5px; letter-spacing: 0.8px; color: var(--sp-muted); }
        .sp-recover-question {
            width: 100%;
            padding: 8px 10px;
            border: 0.75px solid var(--sp-line);
            border-radius: 3px;
            background: var(--sp-key-bg);
            color: var(--sp-ink);
            font-size: 10px;
            line-height: 1.5;
            box-sizing: border-box;
            word-break: break-word;
        }
        .sp-recover-input {
            width: 100%;
            height: 34px;
            padding: 0 10px;
            border: 0.75px solid var(--sp-line);
            border-radius: 3px;
            background: var(--sp-key-bg);
            color: var(--sp-ink);
            font-family: var(--font-typewriter);
            font-size: 11px;
            outline: none;
            box-sizing: border-box;
        }
        .sp-recover-input:focus { border-color: var(--sp-accent-bright); }
        .sp-recover-actions { display: flex; gap: 6px; margin-top: 2px; }
        .sp-recover-actions .sp-key-btn {
            flex: 1;
            height: 34px;
            font-family: var(--font-sans);
            font-size: 9px;
            font-weight: 600;
            letter-spacing: 0.8px;
        }
        .sp-recover-actions .sp-key-btn.is-primary {
            background: var(--sp-accent);
            border-color: var(--sp-accent-bright);
            color: #ffffff;
        }
    `;

    const MECHA_SPLASH_HTML = `
        <div id="dossier-launch-splash">
            <canvas id="sp-3d-canvas"></canvas>

            <div class="sp-hud-top">
                <span class="sp-hud-pill"><i class="sp-status-dot"></i><span id="sp-hud-status">BAY 09 // 静默潜入</span></span>
                <span class="sp-hud-pill" id="sp-preload-tag">SYNCING...</span>
            </div>
            <div class="sp-alarm-vignette"></div>
            <canvas id="sp-digital-barrier"></canvas>

            <div class="sp-bottom-cue" id="sp-bottom-cue">拖动屏幕环顾实验室 · 轻触操作台箱内药剂</div>

            <div class="sp-finger-float-layer" id="sp-finger-float-layer">
                <div class="sp-finger-orb" id="sp-finger-orb">
                    <span class="sp-finger-ripple"></span>
                    <span class="sp-finger-ripple r2"></span>
                    <svg class="sp-finger-svg" viewBox="0 0 78 78">
                        <circle class="sp-hair-ring-outer" cx="39" cy="39" r="36.5"/>
                        <circle class="sp-hair-ring-inner" cx="39" cy="39" r="32.5"/>
                        <g class="sp-hair-ticks">
                            <line x1="39" y1="0.5" x2="39" y2="5.5"/>
                            <line x1="39" y1="72.5" x2="39" y2="77.5"/>
                            <line x1="0.5" y1="39" x2="5.5" y2="39"/>
                            <line x1="72.5" y1="39" x2="77.5" y2="39"/>
                        </g>
                        <circle class="sp-finger-prog-ring" id="sp-finger-prog" cx="39" cy="39" r="32"/>
                    </svg>
                    <div class="sp-finger-core">
                        <div class="sp-finger-scanbar"></div>
                        <svg class="sp-finger-icon" viewBox="0 0 24 24">
                            <path d="M5.2 9.4A7.6 7.6 0 0 1 18.8 9.4"/>
                            <path d="M3.8 13.5c.3-1.4.4-2.8.4-4.1"/>
                            <path d="M7.4 18.8c.9-1.7 1.3-3.7 1.3-5.8a3.3 3.3 0 0 1 6.6 0c0 1.4-.1 2.8-.4 4.1"/>
                            <path d="M10.4 20.6c.8-1.8 1.2-3.7 1.2-5.7v-1.8a.4.4 0 0 1 .8 0v1.8c0 2.2-.4 4.4-1.2 6.4"/>
                            <path d="M14.3 20.5c.7-1.6 1.1-3.4 1.3-5.2"/>
                            <path d="M6.4 15.6c.2-.9.3-1.7.3-2.6a5.3 5.3 0 0 1 10.6 0c0 1.1-.1 2.3-.3 3.4"/>
                            <path d="M19.8 13.2c.2-1.2.2-2.5.1-3.8"/>
                        </svg>
                    </div>
                </div>
                <div class="sp-finger-caption" id="sp-finger-caption">长按指纹识别</div>
            </div>

            <div class="sp-holo-layer" id="sp-holo-layer">
                <div class="sp-holo-modal" id="sp-holo-modal">
                    <span class="sp-holo-corner tl"></span>
                    <span class="sp-holo-corner tr"></span>
                    <span class="sp-holo-corner bl"></span>
                    <span class="sp-holo-corner br"></span>
                    <div class="sp-holo-head">
                        <span class="sp-holo-title">HATCH 09 // 密钥光屏</span>
                        <span class="sp-holo-badge" id="sp-holo-badge">PASSCODE</span>
                    </div>
                    <div class="sp-holo-tip" id="sp-holo-tip">指纹已核准 · 请输入 4 位密钥</div>

                    <div class="sp-pin-panel" id="sp-pin-panel">
                        <div class="sp-pin-slots" id="sp-pin-slots">
                            <div class="sp-pin-cell"></div>
                            <div class="sp-pin-cell"></div>
                            <div class="sp-pin-cell"></div>
                            <div class="sp-pin-cell"></div>
                        </div>

                        <div class="sp-keypad">
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('1')">1</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('2')">2</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('3')">3</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('4')">4</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('5')">5</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('6')">6</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('7')">7</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('8')">8</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('9')">9</button>
                            <button type="button" class="sp-key-btn is-fn" onclick="openSplashRecoverPanel()">忘记密码</button>
                            <button type="button" class="sp-key-btn" onclick="pressSplashPinDigit('0')">0</button>
                            <button type="button" class="sp-key-btn is-fn" onclick="backspaceSplashPin()">⌫</button>
                        </div>
                    </div>

                    <div class="sp-recover-panel" id="sp-recover-panel">
                        <span class="sp-recover-label">SECURITY QUESTION // 密保问题</span>
                        <div class="sp-recover-question" id="sp-recover-question-text">--</div>

                        <span class="sp-recover-label">ANSWER // 请输入答案</span>
                        <input type="text" class="sp-recover-input" id="sp-recover-answer" placeholder="输入密保答案...">

                        <span class="sp-recover-label">NEW PASSCODE // 新 4 位密钥（选填，留空则直接开门）</span>
                        <input type="text" class="sp-recover-input" id="sp-recover-newpin" maxlength="4" inputmode="numeric" placeholder="如需顺便重设密码，填 4 位数字">

                        <div class="sp-recover-actions">
                            <button type="button" class="sp-key-btn is-fn" onclick="closeSplashRecoverPanel()">返回输入</button>
                            <button type="button" class="sp-key-btn is-primary" onclick="submitSplashRecoverPin()">验证并开门</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
        window.DossierBus.mountStyle('dossier-mecha-splash-style', MECHA_SPLASH_CSS);
    } else if (!document.getElementById('dossier-mecha-splash-style')) {
        const st = document.createElement('style');
        st.id = 'dossier-mecha-splash-style';
        st.textContent = MECHA_SPLASH_CSS;
        document.head.appendChild(st);
    }

    if (!document.getElementById('dossier-launch-splash')) {
        document.body.insertAdjacentHTML('afterbegin', MECHA_SPLASH_HTML);
    }

    const splashEl = document.getElementById('dossier-launch-splash');
    const canvas = document.getElementById('sp-3d-canvas');
    const barrierCanvas = document.getElementById('sp-digital-barrier');
    if (!splashEl || !canvas) {
        clearMechaBootCurtain();
        return;
    }

    const isNight = document.documentElement.getAttribute('data-ui-theme') === 'night';
    const PAL = isNight ? {
        bg: 0x06070a,
        fog: 0x08090d,
        shellA: '#1d2028',
        shellB: '#12141a',
        seamDark: '#050608',
        seamHi: '#3d4352',
        floorA: '#101218',
        floorB: '#1b1f29',
        metal: 0x2c313e,
        steel: 0x9aa4b6,
        darkAlloy: 0x12151c,
        normalLight: 0xdce2ee,
        alarmLight: 0x8f1424,
        accentNormal: 0xb82438,
        accentAlarm: 0x6b0b18,
        accentHex: '#c92a3e',
        accentBrightHex: '#ff5c72',
        barrierTintRgba: 'rgba(175, 22, 46, 0.16)',
        barrierEdgeGlow: 'rgba(255, 62, 92, 0.55)',
        barrierDigitMain: '#ff3b5c',
        barrierDigitBright: '#ffe4e9',
        barrierDigitGlow: 'rgba(255, 42, 76, 0.95)',
        barrier3dCol: 0x8f1628,
        barrier3dEmissive: 0xc9243d,
        tankFluid: 0x280d14,
        tankEmissive: 0x4d111d,
        heartInner: 0x6e0d1d,
        heartOuter: 0xd9304a,
        boneCol: 0xc8beb9,
        boneEmissive: 0x241014,
        dnaA: 0xe6455c,
        dnaB: 0xd8dce6,
        nerveCol: 0xd4384e,
        vialCol: 0xa61d30,
        vialEmissive: 0xd9384e,
        hemiSky: 0x383d4a,
        hemiGround: 0x0d0f14,
        exposure: 1.14
    } : {
        bg: 0xcfd9e6,
        fog: 0xc8d4e3,
        shellA: '#ced8e5',
        shellB: '#b3c2d6',
        seamDark: '#697b94',
        seamHi: '#f8fbff',
        floorA: '#b4c2d4',
        floorB: '#96a8c0',
        metal: 0xa5b6cc,
        steel: 0xedf4fc,
        darkAlloy: 0x3c4d66,
        normalLight: 0xdcecff,
        alarmLight: 0x0c347d,
        accentNormal: 0x3b86de,
        accentAlarm: 0x0a2e78,
        accentHex: '#1d5ec4',
        accentBrightHex: '#4f9cf2',
        barrierTintRgba: 'rgba(42, 118, 232, 0.13)',
        barrierEdgeGlow: 'rgba(56, 148, 255, 0.55)',
        barrierDigitMain: '#1b6ef3',
        barrierDigitBright: '#7cc4ff',
        barrierDigitGlow: 'rgba(30, 128, 255, 0.95)',
        barrier3dCol: 0x4b96f0,
        barrier3dEmissive: 0x1e6be0,
        tankFluid: 0x9cc4ec,
        tankEmissive: 0x2c6cb8,
        heartInner: 0x8f1a2d,
        heartOuter: 0xe04860,
        boneCol: 0xe2e7ee,
        boneEmissive: 0x243b5c,
        dnaA: 0x2270d6,
        dnaB: 0xf0f6ff,
        nerveCol: 0x2f7de0,
        vialCol: 0x2068c7,
        vialEmissive: 0x4b9cf5,
        hemiSky: 0xf4f9ff,
        hemiGround: 0x8fa4bf,
        exposure: 1.12
    };

    let phase = 'lab';
    let phaseTime = 0;
    let rafId = null;
    let lastTs = performance.now();
    let currentPinInput = '';
    let alarmTimer = null;
    let splashAudioCtx = null;
    let holdRafId = null;
    let holdStartTs = 0;
    let isHoldingFinger = false;
    let isFingerVerified = false;
    let isDoorUnlocked = false;
    let alarmBlend = 0;
    let stageFlag = { s2: false, s3: false };
    const disposableTextures = [];

    const orbitState = {
        yaw: 0.14,
        targetYaw: 0.14,
        pitch: 0.14,
        targetPitch: 0.14,
        dist: 3.55,
        targetDist: 3.55,
        pivot: new THREE.Vector3(0, 1.46, 0.25)
    };
    let escapeCurve = null;

    function getSavedSplashPin() {
        try {
            const raw = (localStorage.getItem(PIN_LS_KEY) || '').trim();
            return /^\d{4}$/.test(raw) ? raw : DEFAULT_PIN;
        } catch (e) { return DEFAULT_PIN; }
    }
    function saveSplashPin(newPin) {
        try { localStorage.setItem(PIN_LS_KEY, newPin); } catch (e) {}
        if (typeof DossierDB !== 'undefined' && DossierDB.save) DossierDB.save(PIN_LS_KEY, newPin);
    }
    if (typeof DossierDB !== 'undefined' && DossierDB.init) {
        DossierDB.init().then(() => DossierDB.get(PIN_LS_KEY)).then(v => {
            if (typeof v === 'string' && /^\d{4}$/.test(v)) {
                try { localStorage.setItem(PIN_LS_KEY, v); } catch (e) {}
            }
        }).catch(() => {});
    }

    (function monitorPreload() {
        const tag = document.getElementById('sp-preload-tag');
        if (!tag) return;
        const boot = Date.now();
        const iv = setInterval(() => {
            const ready = (typeof isChatHistoriesHydrated !== 'undefined' && isChatHistoriesHydrated) || (Date.now() - boot > 2400);
            if (ready) {
                tag.innerText = 'SYS READY';
                clearInterval(iv);
            }
        }, 140);
    })();

    // 写实机械与数字解构音效
    function getAudio() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        if (!splashAudioCtx) splashAudioCtx = new Ctx();
        if (splashAudioCtx.state === 'suspended') splashAudioCtx.resume().catch(() => {});
        return splashAudioCtx;
    }
    function playTone(freq, dur, vol = 0.05, type = 'sine', endFreq = null) {
        const ctx = getAudio();
        if (!ctx) return;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(vol, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.03);
        } catch (e) {}
    }
    function playMechClunk(baseFreq = 92, dur = 0.26) {
        playTone(baseFreq, dur, 0.11, 'triangle', baseFreq * 0.42);
        playTone(baseFreq * 2.2, dur * 0.42, 0.032, 'sine', baseFreq * 0.85);
    }
    function playHydraulicHiss(dur = 0.78) {
        const ctx = getAudio();
        if (!ctx) return;
        try {
            const len = Math.floor(ctx.sampleRate * dur);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.48));
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1320, ctx.currentTime);
            filter.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + dur);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.048, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            src.start();
        } catch (e) {}
    }
    function startAlarmSound() {
        stopAlarmSound();
        const pulse = () => playTone(540, 0.26, 0.038, 'sine', 420);
        pulse();
        alarmTimer = setInterval(pulse, 1150);
    }
    function stopAlarmSound() {
        if (alarmTimer) { clearInterval(alarmTimer); alarmTimer = null; }
    }

    // ================= 1. 彻底免疫墙面壁纸消失：全部贴图转纯内存 DataTexture =================
    function makeSafeDataTex(cv, repX = 1, repY = 1) {
        const ctx2d = cv.getContext('2d');
        const imgData = ctx2d.getImageData(0, 0, cv.width, cv.height);
        const pixels = new Uint8Array(imgData.data);
        const t = new THREE.DataTexture(pixels, cv.width, cv.height, THREE.RGBAFormat);
        t.flipY = true;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(repX, repY);
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.needsUpdate = true;
        disposableTextures.push(t);
        return t;
    }

    function createHighContrastMetalEnvMap() {
        const faces = [];
        for (let f = 0; f < 6; f++) {
            const c = document.createElement('canvas');
            c.width = 128; c.height = 128;
            const g = c.getContext('2d');
            const gr = g.createLinearGradient(0, 0, 0, 128);
            if (isNight) {
                gr.addColorStop(0.00, '#5a6375');
                gr.addColorStop(0.28, '#1b1f29');
                gr.addColorStop(0.50, '#07080c');
                gr.addColorStop(0.74, '#242936');
                gr.addColorStop(1.00, '#050608');
            } else {
                gr.addColorStop(0.00, '#ffffff');
                gr.addColorStop(0.24, '#dce8f6');
                gr.addColorStop(0.46, '#566882');
                gr.addColorStop(0.54, '#2e3c52');
                gr.addColorStop(0.72, '#c5d5ea');
                gr.addColorStop(1.00, '#445670');
            }
            g.fillStyle = gr;
            g.fillRect(0, 0, 128, 128);
            if (f === 2 || f === 0 || f === 1 || f === 4 || f === 5) {
                g.fillStyle = isNight ? 'rgba(218,228,246,0.42)' : 'rgba(255,255,255,0.92)';
                g.fillRect(10, 18, 108, 12);
                g.fillStyle = isNight ? 'rgba(195,210,235,0.22)' : 'rgba(240,248,255,0.68)';
                g.fillRect(10, 96, 108, 8);
            }
            faces.push(c);
        }
        const cube = new THREE.CubeTexture(faces);
        cube.needsUpdate = true;
        disposableTextures.push(cube);
        return cube;
    }

    function createBrushedAlloyPanelTex(repX = 1, repY = 1, codeStr = 'LAB-09') {
        const S = 512;
        const cCol = document.createElement('canvas'); cCol.width = S; cCol.height = S;
        const ctx = cCol.getContext('2d');
        const cBump = document.createElement('canvas'); cBump.width = S; cBump.height = S;
        const bCtx = cBump.getContext('2d');
        const cRough = document.createElement('canvas'); cRough.width = S; cRough.height = S;
        const rCtx = cRough.getContext('2d');

        const bgGrad = ctx.createLinearGradient(0, 0, S, S);
        bgGrad.addColorStop(0, PAL.shellA);
        bgGrad.addColorStop(0.5, PAL.shellB);
        bgGrad.addColorStop(1, PAL.shellA);
        ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, S, S);

        bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, S, S);
        rCtx.fillStyle = isNight ? '#585858' : '#4a4a4a'; rCtx.fillRect(0, 0, S, S);

        ctx.fillStyle = PAL.shellB;
        ctx.fillRect(0, 0, 256, 170);
        ctx.fillRect(256, 340, 256, 172);
        rCtx.fillStyle = isNight ? '#767676' : '#646464';
        rCtx.fillRect(0, 0, 256, 170);
        rCtx.fillRect(256, 340, 256, 172);

        for (let y = 0; y < S; y += 2) {
            const a = 0.022 + Math.random() * 0.030;
            ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
            ctx.fillRect(0, y, S, 1);
        }

        const strokeWithAO = (drawFn) => {
            ctx.save();
            ctx.shadowColor = isNight ? 'rgba(0,0,0,0.88)' : 'rgba(30,48,74,0.45)';
            ctx.shadowBlur = 8;
            ctx.strokeStyle = PAL.seamDark;
            ctx.lineWidth = 2.2;
            drawFn(ctx);
            ctx.restore();

            ctx.save();
            ctx.translate(1.5, 1.5);
            ctx.strokeStyle = PAL.seamHi;
            ctx.globalAlpha = isNight ? 0.30 : 0.85;
            ctx.lineWidth = 1.0;
            drawFn(ctx);
            ctx.restore();

            bCtx.strokeStyle = '#141414'; bCtx.lineWidth = 4; drawFn(bCtx);
            rCtx.strokeStyle = '#dcdcdc'; rCtx.lineWidth = 5; drawFn(rCtx);
        };

        strokeWithAO((g) => {
            g.beginPath();
            g.moveTo(0, 170); g.lineTo(512, 170);
            g.moveTo(0, 340); g.lineTo(512, 340);
            g.moveTo(256, 0); g.lineTo(256, 512);
            g.moveTo(58, 204); g.lineTo(198, 204); g.lineTo(215, 221); g.lineTo(215, 306); g.lineTo(75, 306); g.lineTo(58, 289); g.closePath();
            g.stroke();
        });

        [
            [18, 18], [238, 18], [274, 18], [494, 18],
            [18, 152], [238, 152], [274, 152], [494, 152],
            [18, 358], [238, 358], [274, 358], [494, 358],
            [18, 494], [238, 494], [274, 494], [494, 494]
        ].forEach(([sx, sy]) => {
            ctx.fillStyle = PAL.seamDark; ctx.fillRect(sx - 3, sy - 3, 6, 6);
            ctx.fillStyle = PAL.seamHi; ctx.fillRect(sx - 2, sy - 2, 2.5, 2.5);
            bCtx.fillStyle = '#1c1c1c'; bCtx.fillRect(sx - 3.5, sy - 3.5, 7, 7);
        });

        ctx.fillStyle = isNight ? 'rgba(255,255,255,0.18)' : 'rgba(22,44,78,0.38)';
        ctx.font = '700 12px monospace';
        ctx.fillText(`TITANIUM // ${codeStr}`, 280, 44);
        ctx.font = '400 9px monospace';
        ctx.fillText('ALLOY BULKHEAD · CLASS IV', 280, 58);

        return {
            map: makeSafeDataTex(cCol, repX, repY),
            bumpMap: makeSafeDataTex(cBump, repX, repY),
            roughnessMap: makeSafeDataTex(cRough, repX, repY)
        };
    }

    function createDeckPlateTex(repX = 4, repY = 4) {
        const S = 512;
        const cCol = document.createElement('canvas'); cCol.width = S; cCol.height = S;
        const ctx = cCol.getContext('2d');
        const cBump = document.createElement('canvas'); cBump.width = S; cBump.height = S;
        const bCtx = cBump.getContext('2d');

        ctx.fillStyle = PAL.floorA; ctx.fillRect(0, 0, S, S);
        bCtx.fillStyle = '#707070'; bCtx.fillRect(0, 0, S, S);

        ctx.fillStyle = PAL.floorB;
        bCtx.fillStyle = '#3c3c3c';
        for (let y = 18; y < S; y += 32) {
            for (let x = 22; x < S; x += 64) {
                ctx.fillRect(x, y, 36, 7);
                bCtx.fillRect(x, y, 36, 7);
            }
        }
        ctx.strokeStyle = PAL.seamDark; ctx.lineWidth = 6; ctx.strokeRect(3, 3, S - 6, S - 6);
        bCtx.strokeStyle = '#181818'; bCtx.lineWidth = 8; bCtx.strokeRect(3, 3, S - 6, S - 6);

        return {
            map: makeSafeDataTex(cCol, repX, repY),
            bumpMap: makeSafeDataTex(cBump, repX, repY)
        };
    }

    function createLabScreenTex(title, mode = 'wave') {
        const c = document.createElement('canvas'); c.width = 256; c.height = 160;
        const g = c.getContext('2d');
        g.fillStyle = isNight ? '#0a0709' : '#0b1830';
        g.fillRect(0, 0, 256, 160);
        g.strokeStyle = PAL.accentBrightHex;
        g.lineWidth = 1.5;
        g.strokeRect(6, 6, 244, 148);
        g.fillStyle = PAL.accentBrightHex;
        g.font = 'bold 12px monospace';
        g.fillText(title, 15, 26);

        if (mode === 'ecg') {
            g.beginPath();
            for (let x = 14; x < 242; x += 4) {
                const local = (x % 56);
                let y = 84;
                if (local === 16) y = 70;
                else if (local === 20) y = 102;
                else if (local === 24) y = 44;
                else if (local === 28) y = 112;
                else if (local === 32) y = 80;
                else if (local === 40) y = 74;
                if (x === 14) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.strokeStyle = PAL.accentBrightHex;
            g.lineWidth = 2;
            g.stroke();
        } else {
            g.beginPath();
            for (let x = 16; x < 240; x += 6) {
                const y = 76 + Math.sin(x * 0.08) * 18 + Math.cos(x * 0.22) * 8;
                if (x === 16) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.strokeStyle = PAL.accentBrightHex;
            g.lineWidth = 2;
            g.stroke();
            for (let i = 0; i < 14; i++) {
                const h = 10 + ((i * 17) % 24);
                g.fillStyle = i % 4 === 0 ? '#ffffff' : PAL.accentHex;
                g.fillRect(16 + i * 16, 142 - h, 9, h);
            }
        }
        return makeSafeDataTex(c, 1, 1);
    }

    function normalizePlanarUV(geo, scale = 0.35) {
        const pos = geo.attributes.position;
        const uv = geo.attributes.uv;
        if (!pos || !uv) return;
        for (let i = 0; i < pos.count; i++) {
            uv.setXY(i, pos.getX(i) * scale + 0.5, pos.getY(i) * scale + 0.5);
        }
        uv.needsUpdate = true;
    }

    // ================= 2. 场景、阴影与布光 =================
    const spScene = new THREE.Scene();
    spScene.background = new THREE.Color(PAL.bg);
    spScene.fog = new THREE.FogExp2(PAL.fog, 0.024);
    const envCube = createHighContrastMetalEnvMap();
    spScene.environment = envCube;

    const spCamera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.12, 95);

    const spRenderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
    });
    spRenderer.setSize(window.innerWidth, window.innerHeight);
    spRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    spRenderer.shadowMap.enabled = true;
    spRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    spRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    spRenderer.toneMappingExposure = PAL.exposure;

    canvas.addEventListener('webglcontextlost', e => e.preventDefault(), false);
    canvas.addEventListener('webglcontextrestored', () => {
        disposableTextures.forEach(t => { if (t) t.needsUpdate = true; });
    }, false);

    spScene.add(new THREE.HemisphereLight(PAL.hemiSky, PAL.hemiGround, isNight ? 0.78 : 0.92));

    const keyLight = new THREE.DirectionalLight(PAL.normalLight, isNight ? 1.35 : 1.15);
    keyLight.position.set(3.4, 5.8, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0012;
    spScene.add(keyLight);

    const sceneLights = [];
    [
        [0, 4.1, 0.4, 15, isNight ? 1.55 : 1.10],
        [-3.8, 3.8, -0.5, 11, isNight ? 1.15 : 0.80],
        [3.8, 3.8, -0.5, 11, isNight ? 1.15 : 0.80],
        [0, 3.4, -10.5, 12, isNight ? 1.40 : 0.92],
        [0, 3.4, -19.0, 12, isNight ? 1.45 : 0.96],
        [0, 3.1, -23.2, 10, isNight ? 1.60 : 1.05]
    ].forEach(([lx, ly, lz, dist, inten]) => {
        const pl = new THREE.PointLight(PAL.normalLight, inten, dist, 1.4);
        pl.position.set(lx, ly, lz);
        spScene.add(pl);
        sceneLights.push(pl);
    });

    const vialLight = new THREE.PointLight(PAL.vialEmissive, isNight ? 1.6 : 0.95, 4.0, 1.45);
    vialLight.position.set(0, 1.56, 0.28);
    spScene.add(vialLight);

    const labWallTex = createBrushedAlloyPanelTex(3, 1.2, 'LAB-09');
    const hatchTex = createBrushedAlloyPanelTex(1, 1, 'GATE-09');
    const labFloorTex = createDeckPlateTex(4.5, 4.5);
    const corrFloorTex = createDeckPlateTex(2, 8);

    const hullMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: labWallTex.map,
        bumpMap: labWallTex.bumpMap,
        bumpScale: 0.022,
        roughnessMap: labWallTex.roughnessMap,
        roughness: isNight ? 0.34 : 0.25,
        metalness: isNight ? 0.80 : 0.78,
        clearcoat: 0.42,
        clearcoatRoughness: 0.24,
        envMap: envCube,
        envMapIntensity: isNight ? 1.18 : 1.32,
        side: THREE.DoubleSide
    });
    const hatchArmorMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: hatchTex.map,
        bumpMap: hatchTex.bumpMap,
        bumpScale: 0.028,
        roughnessMap: hatchTex.roughnessMap,
        roughness: isNight ? 0.28 : 0.22,
        metalness: isNight ? 0.86 : 0.84,
        clearcoat: 0.52,
        clearcoatRoughness: 0.18,
        envMap: envCube,
        envMapIntensity: isNight ? 1.30 : 1.42
    });
    const labDeckMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: labFloorTex.map,
        bumpMap: labFloorTex.bumpMap,
        bumpScale: 0.018,
        roughness: isNight ? 0.28 : 0.24,
        metalness: isNight ? 0.82 : 0.76,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
        envMap: envCube,
        envMapIntensity: isNight ? 1.10 : 1.22,
        side: THREE.DoubleSide
    });
    const corrDeckMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: corrFloorTex.map,
        bumpMap: corrFloorTex.bumpMap,
        bumpScale: 0.018,
        roughness: isNight ? 0.28 : 0.24,
        metalness: isNight ? 0.82 : 0.76,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
        envMap: envCube,
        envMapIntensity: 1.15,
        side: THREE.DoubleSide
    });
    const satinMetalMat = new THREE.MeshStandardMaterial({
        color: PAL.metal, roughness: 0.22, metalness: 0.90, envMap: envCube, envMapIntensity: 1.28
    });
    const brushedSteelMat = new THREE.MeshStandardMaterial({
        color: PAL.steel, roughness: 0.12, metalness: 0.96, envMap: envCube, envMapIntensity: 1.45
    });
    const darkAlloyMat = new THREE.MeshStandardMaterial({
        color: PAL.darkAlloy, roughness: 0.34, metalness: 0.84, envMap: envCube, envMapIntensity: 1.15
    });
    const indicatorMat = new THREE.MeshStandardMaterial({
        color: PAL.accentNormal,
        emissive: PAL.accentNormal,
        emissiveIntensity: isNight ? 1.20 : 0.82,
        roughness: 0.22,
        metalness: 0.15
    });
    const lampBarMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: PAL.normalLight,
        emissiveIntensity: isNight ? 1.05 : 0.82,
        roughness: 0.18
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: isNight ? 0.18 : 0.22,
        roughness: 0.04,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMap: envCube,
        envMapIntensity: 1.4,
        depthWrite: false,
        side: THREE.FrontSide
    });
    const tankFluidMat = new THREE.MeshPhysicalMaterial({
        color: PAL.tankFluid,
        emissive: PAL.tankEmissive,
        emissiveIntensity: isNight ? 0.48 : 0.22,
        transparent: true,
        opacity: isNight ? 0.30 : 0.22,
        roughness: 0.10,
        metalness: 0.02,
        depthWrite: false,
        side: THREE.FrontSide
    });

    const heartInnerSolidMat = new THREE.MeshPhysicalMaterial({
        color: PAL.heartInner,
        emissive: PAL.heartOuter,
        emissiveIntensity: isNight ? 0.72 : 0.48,
        roughness: 0.28,
        metalness: 0.06,
        clearcoat: 0.65,
        transparent: false,
        depthWrite: true
    });
    const heartOuterGlassMat = new THREE.MeshPhysicalMaterial({
        color: PAL.heartOuter,
        emissive: PAL.heartOuter,
        emissiveIntensity: isNight ? 0.45 : 0.30,
        transparent: true,
        opacity: 0.52,
        roughness: 0.10,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMap: envCube,
        depthWrite: false,
        side: THREE.FrontSide
    });
    const heartVeinMat = new THREE.MeshStandardMaterial({
        color: 0xffd6dc,
        emissive: PAL.heartOuter,
        emissiveIntensity: isNight ? 1.35 : 0.95,
        roughness: 0.2
    });
    const boneMat = new THREE.MeshPhysicalMaterial({
        color: PAL.boneCol,
        emissive: PAL.boneEmissive,
        emissiveIntensity: 0.28,
        roughness: 0.34,
        metalness: 0.28,
        clearcoat: 0.38,
        envMap: envCube,
        envMapIntensity: 0.98
    });
    const dnaMatA = new THREE.MeshPhysicalMaterial({
        color: PAL.dnaA, emissive: PAL.dnaA, emissiveIntensity: isNight ? 0.85 : 0.55,
        roughness: 0.18, metalness: 0.35, clearcoat: 0.8, envMap: envCube
    });
    const dnaMatB = new THREE.MeshPhysicalMaterial({
        color: PAL.dnaB, emissive: PAL.normalLight, emissiveIntensity: 0.35,
        roughness: 0.16, metalness: 0.65, clearcoat: 0.9, envMap: envCube
    });
    const nerveMat = new THREE.MeshPhysicalMaterial({
        color: PAL.nerveCol, emissive: PAL.nerveCol, emissiveIntensity: isNight ? 0.92 : 0.58,
        roughness: 0.22, metalness: 0.25, clearcoat: 0.7
    });

    // ================= 3. 宽阔大型全金属机甲科研实验室大厅 =================
    const worldEnvGroup = new THREE.Group();
    spScene.add(worldEnvGroup);

    function addNoCullMesh(parent, mesh) {
        mesh.frustumCulled = false;
        parent.add(mesh);
        return mesh;
    }

    const labFloor = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.PlaneGeometry(12.6, 11.8), labDeckMat));
    labFloor.rotation.x = -Math.PI / 2;
    labFloor.position.set(0, 0, 0.2);
    labFloor.receiveShadow = true;

    const labCeil = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.PlaneGeometry(12.6, 11.8), hullMat));
    labCeil.rotation.x = Math.PI / 2;
    labCeil.position.set(0, 4.7, 0.2);

    [-1, 1].forEach(side => {
        const sideWall = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.8, 11.8), hullMat));
        sideWall.position.set(side * 6.1, 2.35, 0.2);
        sideWall.receiveShadow = true;

        const upperChamfer = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 11.8), darkAlloyMat));
        upperChamfer.position.set(side * 5.6, 4.35, 0.2);
        upperChamfer.rotation.z = side * 0.72;

        [-3.8, 0.2, 4.2].forEach(pz => {
            const col = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.7, 0.44), darkAlloyMat));
            col.position.set(side * 5.86, 2.35, pz);
        });
    });

    const rearWall = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(12.6, 4.8, 0.26), hullMat));
    rearWall.position.set(0, 2.35, 5.9);

    [-4.25, 4.25].forEach(fx => {
        const frontWing = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(4.1, 4.8, 0.34), hullMat));
        frontWing.position.set(fx, 2.35, -5.5);
    });
    const frontHeader = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.05, 0.42), darkAlloyMat));
    frontHeader.position.set(0, 4.22, -5.5);

    [-3.2, 0.2, 3.6].forEach(lz => {
        [-2.4, 0, 2.4].forEach(lx => {
            const housing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.42), darkAlloyMat);
            housing.position.set(lx, 4.65, lz);
            const panel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.025, 0.32), lampBarMat);
            panel.position.set(lx, 4.60, lz);
            worldEnvGroup.add(housing, panel);
        });
    });

    const ceilingGantries = [];
    [-1.55, 1.95].forEach((gz, idx) => {
        const bridge = new THREE.Group();
        bridge.position.set(0, 4.46, gz);
        [-0.14, 0.14].forEach(rz => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.08, 0.07), darkAlloyMat);
            rail.position.z = rz;
            bridge.add(rail);
        });
        const carriage = new THREE.Group();
        const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.46), satinMetalMat);
        const cTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.50), darkAlloyMat);
        cTrimL.position.x = -0.42;
        const cTrimR = cTrimL.clone(); cTrimR.position.x = 0.42;
        const scanSlit = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.016, 0.03), indicatorMat);
        scanSlit.position.y = -0.075;
        carriage.add(cBody, cTrimL, cTrimR, scanSlit);
        carriage.userData = { seed: idx * 2.4 };
        bridge.add(carriage);
        ceilingGantries.push(carriage);
        worldEnvGroup.add(bridge);
    });

    // ================= 4. 六座培养柱 =================
    const tankAnimList = [];
    const tankBubbles = [];
    const prismBubbleGeo = new THREE.OctahedronGeometry(0.018, 0);
    const prismBubbleMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: isNight ? 0.52 : 0.72, depthWrite: false
    });

    function createSculptedHeartSpecimen() {
        const hGroup = new THREE.Group();
        const chamberProfile = [
            new THREE.Vector2(0.002, -0.46),
            new THREE.Vector2(0.085, -0.38),
            new THREE.Vector2(0.195, -0.22),
            new THREE.Vector2(0.285, -0.02),
            new THREE.Vector2(0.310,  0.14),
            new THREE.Vector2(0.250,  0.27),
            new THREE.Vector2(0.130,  0.32),
            new THREE.Vector2(0.002,  0.29)
        ];
        const outerGeo = new THREE.LatheGeometry(chamberProfile, 36);
        outerGeo.scale(1.06, 1.0, 0.86);
        const oPos = outerGeo.attributes.position;
        for (let i = 0; i < oPos.count; i++) {
            const vx = oPos.getX(i), vy = oPos.getY(i), vz = oPos.getZ(i);
            const lean = (-vy + 0.1) * 0.14;
            const groove = Math.exp(-Math.pow((vx - 0.02) / 0.08, 2)) * (vy > 0.12 ? -0.045 : -0.015);
            oPos.setXYZ(i, vx + lean, vy + groove, vz);
        }
        outerGeo.computeVertexNormals();

        const innerGeo = outerGeo.clone();
        innerGeo.scale(0.70, 0.70, 0.70);
        const innerMesh = new THREE.Mesh(innerGeo, heartInnerSolidMat);
        innerMesh.renderOrder = 2;
        const outerMesh = new THREE.Mesh(outerGeo, heartOuterGlassMat);
        outerMesh.renderOrder = 4;

        const atriumGeo = new THREE.LatheGeometry(chamberProfile, 24);
        atriumGeo.scale(0.56, 0.56, 0.56);
        const atriumOuter = new THREE.Mesh(atriumGeo, heartOuterGlassMat);
        atriumOuter.position.set(-0.16, 0.15, 0.06);
        atriumOuter.rotation.z = 0.42;
        atriumOuter.renderOrder = 4;
        const atriumInner = new THREE.Mesh(atriumGeo, heartInnerSolidMat);
        atriumInner.scale.setScalar(0.68);
        atriumInner.position.copy(atriumOuter.position);
        atriumInner.rotation.z = 0.42;
        atriumInner.renderOrder = 2;

        hGroup.add(innerMesh, atriumInner, outerMesh, atriumOuter);

        [
            { r: 0.056, pts: [new THREE.Vector3(-0.02, 0.22, 0.02), new THREE.Vector3(-0.04, 0.50, 0.04), new THREE.Vector3(0.08, 0.62, -0.04), new THREE.Vector3(0.20, 0.40, -0.08)] },
            { r: 0.042, pts: [new THREE.Vector3(-0.19, 0.16, -0.02), new THREE.Vector3(-0.24, 0.42, -0.04), new THREE.Vector3(-0.20, 0.64, -0.02)] },
            { r: 0.036, pts: [new THREE.Vector3(0.08, 0.20, 0.10), new THREE.Vector3(0.18, 0.40, 0.14), new THREE.Vector3(0.28, 0.54, 0.08)] }
        ].forEach(v => {
            const curve = new THREE.CatmullRomCurve3(v.pts);
            const mIn = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, v.r * 0.64, 10, false), heartInnerSolidMat);
            const mOut = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, v.r, 10, false), heartOuterGlassMat);
            mIn.renderOrder = 2; mOut.renderOrder = 4;
            hGroup.add(mIn, mOut);
        });

        [
            [new THREE.Vector3(-0.02, 0.22, 0.24), new THREE.Vector3(-0.06, 0.04, 0.26), new THREE.Vector3(0.04, -0.18, 0.20), new THREE.Vector3(0.06, -0.40, 0.08)],
            [new THREE.Vector3(-0.06, 0.04, 0.26), new THREE.Vector3(-0.22, -0.08, 0.18), new THREE.Vector3(-0.24, -0.24, 0.06)],
            [new THREE.Vector3(0.04, -0.06, 0.25), new THREE.Vector3(0.22, -0.16, 0.16), new THREE.Vector3(0.24, -0.28, 0.04)],
            [new THREE.Vector3(0.00, 0.20, -0.23), new THREE.Vector3(0.10, -0.04, -0.24), new THREE.Vector3(0.04, -0.34, -0.12)]
        ].forEach(pts => {
            const vm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.009, 6, false), heartVeinMat);
            vm.renderOrder = 3;
            hGroup.add(vm);
        });

        const topRod = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.85, 8), brushedSteelMat);
        topRod.position.set(-0.03, 0.94, 0);
        const botRod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.85, 8), brushedSteelMat);
        botRod.position.set(0.05, -0.86, 0);
        hGroup.add(topRod, botRod);
        return hGroup;
    }

    function createDragonKeelSpecimen() {
        const dGroup = new THREE.Group();
        const spinePts = [];
        for (let i = 0; i <= 26; i++) {
            const u = i / 26;
            const ang = u * Math.PI * 2.15;
            const rad = 0.22 * Math.sin(u * Math.PI * 0.88 + 0.15);
            spinePts.push(new THREE.Vector3(Math.cos(ang) * rad, -1.02 + u * 1.98, Math.sin(ang) * rad));
        }
        const spineCurve = new THREE.CatmullRomCurve3(spinePts);
        dGroup.add(new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 44, 0.024, 7, false), boneMat));

        for (let i = 1; i <= 15; i++) {
            const u = i / 16;
            const pt = spineCurve.getPointAt(u);
            const tan = spineCurve.getTangentAt(u);
            const vNode = new THREE.Group();
            vNode.position.copy(pt);
            vNode.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());

            const taper = Math.sin(u * Math.PI * 0.92 + 0.08);
            vNode.add(new THREE.Mesh(new THREE.CylinderGeometry(0.036 * taper + 0.012, 0.042 * taper + 0.012, 0.085, 6), boneMat));

            const fin = new THREE.Mesh(new THREE.ConeGeometry(0.018 * taper + 0.008, 0.16 * taper + 0.05, 4), boneMat);
            fin.rotation.x = -Math.PI * 0.42;
            fin.position.set(0, -0.02, -0.075 * taper - 0.03);
            vNode.add(fin);

            if (i >= 4 && i <= 12) {
                const ribScale = Math.sin(((i - 3) / 10) * Math.PI) * 0.26 + 0.08;
                [-1, 1].forEach(side => {
                    const rCurve = new THREE.CatmullRomCurve3([
                        new THREE.Vector3(side * 0.02, 0, 0),
                        new THREE.Vector3(side * ribScale * 0.82, -0.03, 0.08),
                        new THREE.Vector3(side * ribScale * 0.56, -0.10, ribScale * 0.85)
                    ]);
                    vNode.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 10, 0.011, 5, false), boneMat));
                });
            }
            dGroup.add(vNode);
        }

        const headPos = spineCurve.getPointAt(1.0);
        const skull = new THREE.Group();
        skull.position.set(headPos.x, headPos.y + 0.06, headPos.z);
        skull.rotation.set(0.28, -0.4, 0.06);

        const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.22), boneMat);
        const snout = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.30, 4), boneMat);
        snout.rotation.x = Math.PI / 2; snout.rotation.z = Math.PI / 4;
        snout.scale.set(0.9, 1.0, 0.58); snout.position.set(0, -0.01, 0.22);
        const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 4), boneMat);
        jaw.rotation.x = Math.PI / 2 + 0.22; jaw.rotation.z = Math.PI / 4;
        jaw.scale.set(0.88, 1.0, 0.36); jaw.position.set(0, -0.085, 0.16);
        skull.add(cranium, snout, jaw);

        [-1, 1].forEach(side => {
            const hornCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(side * 0.065, 0.04, -0.04),
                new THREE.Vector3(side * 0.14, 0.14, -0.20),
                new THREE.Vector3(side * 0.18, 0.28, -0.34)
            ]);
            skull.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.017, 6, false), boneMat));

            const eyeSlit = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), indicatorMat);
            eyeSlit.scale.set(0.6, 0.6, 1.8);
            eyeSlit.position.set(side * 0.072, 0.01, 0.08);
            skull.add(eyeSlit);
        });
        dGroup.add(skull);
        return dGroup;
    }

    function createDnaHelixSpecimen(twistTurns = 4.2, radius = 0.28) {
        const g = new THREE.Group();
        for (let s = 0; s < 2; s++) {
            const pts = [];
            for (let k = 0; k <= 34; k++) {
                const u = k / 34;
                const a = u * Math.PI * twistTurns + s * Math.PI;
                pts.push(new THREE.Vector3(Math.cos(a) * radius, -1.04 + u * 2.08, Math.sin(a) * radius));
            }
            g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.026, 8, false), s === 0 ? dnaMatA : dnaMatB));
        }
        for (let r = 0; r < 11; r++) {
            const u = (r + 0.5) / 11;
            const a = u * Math.PI * twistTurns;
            const y = -1.04 + u * 2.08;
            const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, radius * 1.92, 6), brushedSteelMat);
            rung.rotation.z = Math.PI / 2;
            rung.rotation.y = -a;
            rung.position.y = y;
            const nodeA = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), dnaMatA);
            nodeA.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
            const nodeB = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), dnaMatB);
            nodeB.position.set(-Math.cos(a) * radius, y, -Math.sin(a) * radius);
            g.add(rung, nodeA, nodeB);
        }
        return g;
    }

    function createNeuralTreeSpecimen() {
        const nGroup = new THREE.Group();
        const trunkCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, -1.05, 0),
            new THREE.Vector3(0.06, -0.35, 0.04),
            new THREE.Vector3(-0.04, 0.32, -0.04),
            new THREE.Vector3(0.02, 0.96, 0)
        ]);
        nGroup.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 26, 0.042, 6, false), boneMat));

        for (let b = 0; b < 9; b++) {
            const u = 0.22 + (b / 9) * 0.72;
            const root = trunkCurve.getPointAt(u);
            const ang = b * 2.15;
            const reach = 0.26 + (1 - Math.abs(u - 0.58)) * 0.20;
            const tip = new THREE.Vector3(
                root.x + Math.cos(ang) * reach,
                root.y + 0.22 + (b % 3) * 0.08,
                root.z + Math.sin(ang) * reach
            );
            const mid = root.clone().lerp(tip, 0.52);
            mid.y += 0.06;
            nGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([root, mid, tip]), 12, 0.015, 5, false), nerveMat));

            const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), indicatorMat);
            bud.scale.set(0.75, 1.45, 0.75);
            bud.position.copy(tip);
            nGroup.add(bud);
        }
        return nGroup;
    }

    function createGyroCoreSpecimen() {
        const g = new THREE.Group();
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 6, 36), brushedSteelMat);
        const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 6, 32), darkAlloyMat);
        const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 28), indicatorMat);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), dnaMatA);
        core.scale.set(0.85, 1.55, 0.85);
        g.add(r1, r2, r3, core);
        g.userData.rings = [r1, r2, r3, core];
        return g;
    }

    function buildGiantBioTank(tx, tz, kind, seedIdx) {
        const tank = new THREE.Group();
        tank.position.set(tx, 0, tz);

        const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 0.46, 8), darkAlloyMat);
        basePlinth.rotation.y = Math.PI / 8;
        basePlinth.position.y = 0.23;
        basePlinth.castShadow = true;
        basePlinth.receiveShadow = true;
        const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 0.14, 32), satinMetalMat);
        baseCollar.position.y = 0.53;
        const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.012, 10, 40), indicatorMat);
        baseRing.rotation.x = Math.PI / 2;
        baseRing.position.y = 0.60;
        tank.add(basePlinth, baseCollar, baseRing);

        const topCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.78, 0.18, 32), satinMetalMat);
        topCollar.position.y = 3.56;
        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.86, 0.46, 8), darkAlloyMat);
        topCap.rotation.y = Math.PI / 8;
        topCap.position.y = 3.88;
        [-0.36, 0.36].forEach(px => {
            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.75, 12), brushedSteelMat);
            pipe.position.set(px, 4.35, 0);
            tank.add(pipe);
        });
        tank.add(topCollar, topCap);

        for (let p = 0; p < 4; p++) {
            const ang = (p * Math.PI) / 2 + Math.PI / 4;
            const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 3.12, 10), brushedSteelMat);
            strut.position.set(Math.cos(ang) * 0.78, 2.06, Math.sin(ang) * 0.78);
            tank.add(strut);
        }

        const fluidCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.67, 2.82, 28, 1, true), tankFluidMat);
        fluidCyl.position.y = 2.05;
        fluidCyl.renderOrder = 8;
        fluidCyl.frustumCulled = false;
        const outerGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.94, 36, 1, true), glassMat);
        outerGlass.position.y = 2.07;
        outerGlass.renderOrder = 10;
        outerGlass.frustumCulled = false;
        tank.add(fluidCyl, outerGlass);

        let specObj = null;
        if (kind === 'heart') specObj = createSculptedHeartSpecimen();
        else if (kind === 'dragon') specObj = createDragonKeelSpecimen();
        else if (kind === 'dna') specObj = createDnaHelixSpecimen(4.2, 0.28);
        else if (kind === 'dna_alt') specObj = createDnaHelixSpecimen(5.4, 0.24);
        else if (kind === 'nerve') specObj = createNeuralTreeSpecimen();
        else specObj = createGyroCoreSpecimen();

        specObj.position.set(0, 2.08, 0);
        specObj.userData.kind = kind;
        specObj.userData.baseY = 2.08;
        specObj.userData.seed = seedIdx * 1.45;
        tank.add(specObj);
        tankAnimList.push(specObj);

        for (let b = 0; b < 9; b++) {
            const bub = new THREE.Mesh(prismBubbleGeo, prismBubbleMat);
            const rad = 0.18 + Math.random() * 0.38;
            const ang = Math.random() * Math.PI * 2;
            bub.position.set(Math.cos(ang) * rad, 0.75 + Math.random() * 2.5, Math.sin(ang) * rad);
            bub.scale.setScalar(0.55 + Math.random() * 0.85);
            bub.renderOrder = 6;
            bub.userData = { speed: 0.22 + Math.random() * 0.28 };
            tank.add(bub);
            tankBubbles.push(bub);
        }

        worldEnvGroup.add(tank);
    }

    buildGiantBioTank(-4.65, -3.1, 'dragon',  1);
    buildGiantBioTank(-4.65,  0.4, 'heart',   2);
    buildGiantBioTank(-4.65,  3.7, 'dna_alt', 3);
    buildGiantBioTank( 4.65, -3.1, 'dna',     4);
    buildGiantBioTank( 4.65,  0.4, 'nerve',   5);
    buildGiantBioTank( 4.65,  3.7, 'gyro',    6);

    // ================= 5. 侧翼金属副实验台 =================
    const labMonitorTex1 = createLabScreenTex('CARDIAC // 72 BPM', 'ecg');
    const labMonitorTex2 = createLabScreenTex('GENOME // HELIX-09', 'wave');

    function buildSideWorkstation(sx, sz, rotY) {
        const ws = new THREE.Group();
        ws.position.set(sx, 0, sz);
        ws.rotation.y = rotY;

        const top = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.88), hullMat);
        top.position.y = 0.90;
        top.castShadow = true;
        top.receiveShadow = true;
        ws.add(top);

        [-1.02, 1.02].forEach(lx => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.88, 0.78), darkAlloyMat);
            leg.position.set(lx, 0.44, 0);
            leg.castShadow = true;
            ws.add(leg);
        });
        const underShelf = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.05, 0.68), darkAlloyMat);
        underShelf.position.y = 0.24;
        ws.add(underShelf);

        const petriGroup = new THREE.Group();
        petriGroup.position.set(-0.62, 0.94, 0.08);
        const petriPad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.025, 32), darkAlloyMat);
        const petriGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.075, 32), glassMat);
        petriGlass.position.y = 0.05; petriGlass.renderOrder = 10;
        const petriCulture = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 28), tankFluidMat);
        petriCulture.position.y = 0.032; petriCulture.renderOrder = 8;
        const cultureRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 28), heartVeinMat);
        cultureRing.rotation.x = Math.PI / 2;
        cultureRing.position.y = 0.045;
        petriGroup.add(petriPad, petriGlass, petriCulture, cultureRing);
        ws.add(petriGroup);

        const scope = new THREE.Group();
        scope.position.set(0.05, 0.94, 0.06);
        const scBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.28), darkAlloyMat);
        scBase.position.y = 0.022;
        const scArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.34, 12), satinMetalMat);
        scArm.position.set(0, 0.19, -0.07);
        scArm.rotation.x = 0.26;
        const scStage = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.16), brushedSteelMat);
        scStage.position.set(0, 0.14, 0.02);
        const scTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.22, 14), darkAlloyMat);
        scTube.position.set(0, 0.32, 0.02);
        scTube.rotation.x = -0.35;
        scope.add(scBase, scArm, scStage, scTube);
        ws.add(scope);

        const rack = new THREE.Group();
        rack.position.set(0.66, 0.94, 0.14);
        const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.12), darkAlloyMat);
        const rTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.12), brushedSteelMat);
        rTop.position.y = 0.11;
        rack.add(rBase, rTop);
        for (let t = 0; t < 6; t++) {
            const tx = -0.15 + t * 0.06;
            const tubeG = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.20, 10), glassMat);
            tubeG.position.set(tx, 0.11, 0); tubeG.renderOrder = 10;
            const liqH = 0.06 + ((t * 13) % 9) * 0.01;
            const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, liqH, 8), indicatorMat);
            liq.position.set(tx, 0.02 + liqH / 2, 0);
            rack.add(tubeG, liq);
        }
        ws.add(rack);

        [-0.45, 0.45].forEach((mx, idx) => {
            const mon = new THREE.Group();
            mon.position.set(mx, 1.32, -0.28);
            mon.rotation.y = mx > 0 ? -0.18 : 0.18;
            const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.34, 10), darkAlloyMat);
            stand.position.y = -0.22;
            const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.03), darkAlloyMat);
            const scr = new THREE.Mesh(
                new THREE.PlaneGeometry(0.62, 0.36),
                new THREE.MeshBasicMaterial({ map: idx === 0 ? labMonitorTex1 : labMonitorTex2 })
            );
            scr.position.z = 0.018;
            mon.add(stand, bezel, scr);
            ws.add(mon);
        });

        worldEnvGroup.add(ws);
    }

    buildSideWorkstation(-2.85, -3.2, 0.32);
    buildSideWorkstation( 2.85, -3.2, -0.32);
    buildSideWorkstation(-2.75,  3.8, 2.75);
    buildSideWorkstation( 2.75,  3.8, -2.75);

    // ================= 6. 核心八角金属操作台与恒温箱 =================
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(0, 0, 0.25);
    worldEnvGroup.add(consoleGroup);

    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.24, 0.14, 8), darkAlloyMat);
    baseFoot.rotation.y = Math.PI / 8;
    baseFoot.position.y = 0.07;
    baseFoot.receiveShadow = true;
    consoleGroup.add(baseFoot);

    const pedestalCore = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.94, 0.78, 8), hullMat);
    pedestalCore.rotation.y = Math.PI / 8;
    pedestalCore.position.y = 0.53;
    pedestalCore.castShadow = true;
    pedestalCore.receiveShadow = true;
    consoleGroup.add(pedestalCore);

    for (let f = 0; f < 5; f++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.032, 0.08), satinMetalMat);
        fin.position.set(0, 0.28 + f * 0.11, 0.84);
        consoleGroup.add(fin);
    }

    [-0.96, 0.96].forEach(sx => {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.52, 16), darkAlloyMat);
        sleeve.position.set(sx, 0.36, 0.10);
        sleeve.rotation.z = sx > 0 ? 0.16 : -0.16;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.86, 16), brushedSteelMat);
        rod.position.set(sx, 0.54, 0.10);
        rod.rotation.z = sx > 0 ? 0.16 : -0.16;
        consoleGroup.add(sleeve, rod);

        const cCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sx * 1.38, 0.02, 0.55),
            new THREE.Vector3(sx * 1.18, 0.26, 0.32),
            new THREE.Vector3(sx * 0.82, 0.62, 0.18)
        ]);
        consoleGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cCurve, 18, 0.026, 8, false), darkAlloyMat));
    });

    const deckShape = new THREE.Shape();
    const tw = 1.28, td = 0.68, tc = 0.18;
    deckShape.moveTo(-tw + tc, -td); deckShape.lineTo(tw - tc, -td);
    deckShape.lineTo(tw, -td + tc);  deckShape.lineTo(tw, td - tc);
    deckShape.lineTo(tw - tc, td);   deckShape.lineTo(-tw + tc, td);
    deckShape.lineTo(-tw, td - tc);  deckShape.lineTo(-tw, -td + tc);
    deckShape.closePath();

    const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
        depth: 0.08, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 3
    });
    deckGeo.rotateX(Math.PI / 2);
    normalizePlanarUV(deckGeo, 0.5);
    const benchDeck = new THREE.Mesh(deckGeo, hullMat);
    benchDeck.position.y = 1.00;
    benchDeck.castShadow = true;
    benchDeck.receiveShadow = true;
    consoleGroup.add(benchDeck);

    const benchGlowTrim = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.012, 0.014), indicatorMat);
    benchGlowTrim.position.set(0, 0.96, 0.705);
    consoleGroup.add(benchGlowTrim);

    const screenTexL = createLabScreenTex('BIO-CORE // 99.4%', 'wave');
    const screenTexR = createLabScreenTex('SAMPLE // NO.09', 'ecg');
    [[-0.90, 0.38, screenTexL], [0.90, -0.38, screenTexR]].forEach(([sx, rotY, tex]) => {
        const monGroup = new THREE.Group();
        monGroup.position.set(sx, 1.24, -0.14);
        monGroup.rotation.y = rotY;
        monGroup.rotation.x = -0.14;
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 10), satinMetalMat);
        arm.position.set(0, -0.18, -0.02);
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.30, 0.025), darkAlloyMat);
        const scr = new THREE.Mesh(
            new THREE.PlaneGeometry(0.42, 0.26),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92 })
        );
        scr.position.z = 0.016;
        monGroup.add(arm, bezel, scr);
        consoleGroup.add(monGroup);
    });

    const caseGroup = new THREE.Group();
    caseGroup.position.set(0, 1.02, 0.04);
    consoleGroup.add(caseGroup);

    const caseFloor = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.09, 0.68), darkAlloyMat);
    caseFloor.position.y = 0.045;
    caseFloor.receiveShadow = true;
    caseGroup.add(caseFloor);

    const wallF = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.17, 0.075), satinMetalMat);
    wallF.position.set(0, 0.135, 0.305);
    const wallB = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.17, 0.075), satinMetalMat);
    wallB.position.set(0, 0.135, -0.305);
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.17, 0.54), satinMetalMat);
    wallL.position.set(-0.468, 0.135, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.17, 0.54), satinMetalMat);
    wallR.position.set(0.468, 0.135, 0);
    caseGroup.add(wallF, wallB, wallL, wallR);

    [[-0.48, 0.31], [0.48, 0.31], [-0.48, -0.31], [0.48, -0.31]].forEach(([cx, cz]) => {
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.21, 0.11), darkAlloyMat);
        clamp.position.set(cx, 0.13, cz);
        caseGroup.add(clamp);
    });

    const padBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.04, 32), darkAlloyMat);
    padBase.position.y = 0.105;
    const padRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.008, 12, 42), indicatorMat);
    padRing1.rotation.x = Math.PI / 2;
    padRing1.position.y = 0.128;
    const padRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.006, 10, 32), brushedSteelMat);
    padRing2.rotation.x = Math.PI / 2;
    padRing2.position.y = 0.130;
    caseGroup.add(padBase, padRing1, padRing2);

    const clawPivots = [];
    for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3 + Math.PI / 6;
        const pivot = new THREE.Group();
        pivot.position.set(Math.cos(ang) * 0.16, 0.13, Math.sin(ang) * 0.16);
        pivot.rotation.y = -ang;
        const jawLower = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.19, 0.034), brushedSteelMat);
        jawLower.position.set(-0.02, 0.09, 0);
        jawLower.rotation.z = 0.22;
        const jawTip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.026), darkAlloyMat);
        jawTip.position.set(-0.048, 0.21, 0);
        jawTip.rotation.z = -0.35;
        pivot.add(jawLower, jawTip);
        caseGroup.add(pivot);
        clawPivots.push(pivot);
    }

    const caseLidPivot = new THREE.Group();
    caseLidPivot.position.set(0, 0.22, -0.32);
    caseLidPivot.rotation.x = -1.90;
    const lidShell = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.075, 0.66), hatchArmorMat);
    lidShell.position.set(0, 0.038, 0.32);
    const lidInnerRim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.03, 0.50), darkAlloyMat);
    lidInnerRim.position.set(0, 0.0, 0.32);
    const lidLed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.024), indicatorMat);
    lidLed.position.set(0, -0.014, 0.36);
    caseLidPivot.add(lidShell, lidInnerRim, lidLed);
    caseGroup.add(caseLidPivot);

    [-0.43, 0.43].forEach(hx => {
        const lidStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), brushedSteelMat);
        lidStrut.position.set(hx, 0.32, -0.26);
        lidStrut.rotation.x = 0.44;
        caseGroup.add(lidStrut);
    });

    const vialGroup = new THREE.Group();
    vialGroup.position.set(0, 1.50, 0.29);
    spScene.add(vialGroup);

    const capProf = [
        new THREE.Vector2(0.001, 0.23),
        new THREE.Vector2(0.046, 0.23),
        new THREE.Vector2(0.062, 0.21),
        new THREE.Vector2(0.082, 0.195),
        new THREE.Vector2(0.082, 0.150),
        new THREE.Vector2(0.068, 0.142)
    ];
    const capTop = new THREE.Mesh(new THREE.LatheGeometry(capProf, 32), brushedSteelMat);
    const capBot = new THREE.Mesh(new THREE.LatheGeometry(capProf, 32), brushedSteelMat);
    capBot.rotation.x = Math.PI;
    vialGroup.add(capTop, capBot);

    const vialGlassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.30, 36, 1, true), glassMat);
    vialGlassCyl.renderOrder = 10;
    vialGroup.add(vialGlassCyl);
    for (let r = 0; r < 4; r++) {
        const ang = (r * Math.PI) / 2 + Math.PI / 4;
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.32, 8), darkAlloyMat);
        rib.position.set(Math.cos(ang) * 0.078, 0, Math.sin(ang) * 0.078);
        vialGroup.add(rib);
    }
    const liquidMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.22, 28),
        new THREE.MeshPhysicalMaterial({
            color: PAL.vialCol,
            emissive: PAL.vialEmissive,
            emissiveIntensity: isNight ? 1.25 : 0.78,
            roughness: 0.14
        })
    );
    liquidMesh.position.y = -0.015;
    vialGroup.add(liquidMesh);

    vialGroup.add(new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.86, 0.76),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    ));

    // ================= 6.5 警告光屏 =================
    const warningHoloGroup = new THREE.Group();
    warningHoloGroup.visible = false;
    worldEnvGroup.add(warningHoloGroup);
    const warningHoloPanels = [];

    const frontAlertGroup = new THREE.Group();
    frontAlertGroup.visible = false;
    spScene.add(frontAlertGroup);
    const frontAlertPanels = [];

    function createWarningHoloTex(codeTag, mainTitle, subLine) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 224;
        const g = c.getContext('2d');
        g.clearRect(0, 0, 512, 224);

        g.fillStyle = isNight ? 'rgba(32, 5, 10, 0.54)' : 'rgba(10, 34, 78, 0.44)';
        g.beginPath();
        g.moveTo(22, 6); g.lineTo(506, 6); g.lineTo(506, 202);
        g.lineTo(490, 218); g.lineTo(6, 218); g.lineTo(6, 22);
        g.closePath();
        g.fill();

        g.fillStyle = isNight ? 'rgba(224, 34, 60, 0.44)' : 'rgba(28, 114, 240, 0.42)';
        g.fillRect(10, 10, 492, 42);

        g.strokeStyle = PAL.accentBrightHex;
        g.lineWidth = 2.2;
        g.stroke();

        g.strokeStyle = '#ffffff';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(6, 48); g.lineTo(6, 22); g.lineTo(22, 6); g.lineTo(56, 6);
        g.moveTo(456, 218); g.lineTo(490, 218); g.lineTo(506, 202); g.lineTo(506, 174);
        g.stroke();

        g.strokeStyle = '#ffffff';
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(38, 17); g.lineTo(51, 41); g.lineTo(25, 41); g.closePath();
        g.stroke();
        g.fillStyle = '#ffffff';
        g.font = '700 17px monospace';
        g.fillText('!', 34.5, 38);

        g.fillStyle = '#ffffff';
        g.font = '700 18px monospace';
        g.fillText(codeTag, 66, 37);

        g.fillStyle = '#ffffff';
        g.font = '800 32px "Inter", "PingFang SC", sans-serif';
        g.fillText(mainTitle, 26, 114);

        g.fillStyle = isNight ? '#ffd2d9' : '#d6ebff';
        g.font = '600 20px "Inter", "PingFang SC", sans-serif';
        g.fillText(subLine, 26, 158);

        g.fillStyle = PAL.accentBrightHex;
        g.font = '500 13px monospace';
        g.fillText('SECTOR-09 // SECURITY OVERRIDE · LOCKDOWN ACTIVE', 26, 198);

        return makeSafeDataTex(c, 1, 1);
    }

    const frontAlertSpecs = [
        { code: 'ALERT // 01', title: '一级警报 · 样本失窃', sub: '09号药剂脱离恒温槽 · 全区立即封锁', lx: 0.00, ly: 0.24, lz: 0.00, w: 1.06, h: 0.46, ry: 0, delay: 0.00 },
        { code: 'LOCK // 02',  title: '安全协议触发',       sub: '主气密舱门倒计时锁定中',           lx: -0.78, ly: -0.26, lz: 0.14, w: 0.74, h: 0.32, ry:  0.26, delay: 0.06 },
        { code: 'ROUTE // 03', title: '撤离通道警戒',       sub: '前往 09 号机械大门进行生物核验',   lx:  0.78, ly: -0.24, lz: 0.14, w: 0.74, h: 0.32, ry: -0.26, delay: 0.10 }
    ];
    frontAlertSpecs.forEach((fs, idx) => {
        const mat = new THREE.MeshBasicMaterial({
            map: createWarningHoloTex(fs.code, fs.title, fs.sub),
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
            fog: false
        });
        const m = addNoCullMesh(frontAlertGroup, new THREE.Mesh(new THREE.PlaneGeometry(fs.w, fs.h), mat));
        m.position.set(fs.lx, fs.ly, fs.lz);
        m.rotation.y = fs.ry;
        m.renderOrder = 16;
        m.userData = { baseY: fs.ly, delay: fs.delay, seed: idx * 1.9, mat };
        frontAlertPanels.push(m);
    });

    const warnSpecs = [
        { code: 'WARN // L1',  title: '恒温箱失压',       sub: '中央操作台密封已解除',       x: -2.10, y: 2.30, z: -1.10, w: 1.24, h: 0.54, delay: 0.04 },
        { code: 'WARN // L2',  title: '未授权生物接触',   sub: '已记录异常侵入轨迹',         x:  2.10, y: 2.34, z: -1.10, w: 1.24, h: 0.54, delay: 0.06 },
        { code: 'SYS // L3',   title: '全区封锁生效',     sub: '实验室出口即将完全闭合',     x:  0.00, y: 2.95, z: -2.20, w: 1.46, h: 0.62, delay: 0.05 },
        { code: 'BREACH // 01', title: '禁止通行 · 警戒区', sub: '撤离通道已启动动态封锁',     x:  0.00, y: 1.88, z: -7.8,  w: 1.56, h: 0.68, delay: 0.10, isPathCenter: true },
        { code: 'ALERT // 02',  title: '生物追踪已锁定',   sub: '检测到携带 09 号样本高速移动', x:  0.06, y: 1.92, z: -11.8, w: 1.52, h: 0.66, delay: 0.14, isPathCenter: true },
        { code: 'LOCK // 03',   title: '主闸门封锁倒计时', sub: '前方 09 号机械大门已落锁',   x: -0.06, y: 1.90, z: -15.8, w: 1.52, h: 0.66, delay: 0.18, isPathCenter: true },
        { code: 'GATE // 04',   title: '请核验指纹与密钥', sub: '抵达 09 号主机械舱门',       x:  0.00, y: 1.92, z: -18.8, w: 1.44, h: 0.62, delay: 0.20, isPathCenter: true },
        { code: 'SIDE // 01',   title: '星空外廊封锁',     sub: '左侧观测舱已隔离',           x: -1.72, y: 2.42, z: -9.8,  w: 1.12, h: 0.48, delay: 0.12, fixedRotY:  0.46 },
        { code: 'SIDE // 02',   title: '全频段警报响起',   sub: '右侧观测舱已隔离',           x:  1.72, y: 2.40, z: -13.8, w: 1.12, h: 0.48, delay: 0.15, fixedRotY: -0.46 }
    ];

    warnSpecs.forEach((ws, idx) => {
        const mat = new THREE.MeshBasicMaterial({
            map: createWarningHoloTex(ws.code, ws.title, ws.sub),
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
            fog: false
        });
        const mesh = addNoCullMesh(warningHoloGroup, new THREE.Mesh(new THREE.PlaneGeometry(ws.w, ws.h), mat));
        mesh.position.set(ws.x, ws.y, ws.z);
        mesh.renderOrder = 14;
        if (ws.isPathCenter) mesh.rotation.y = 0;
        else if (ws.fixedRotY !== undefined) mesh.rotation.y = ws.fixedRotY;
        else mesh.lookAt(0, ws.y - 0.15, 0.25);
        mesh.userData = {
            baseY: ws.y,
            baseZ: ws.z,
            isPathCenter: Boolean(ws.isPathCenter),
            delay: ws.delay,
            seed: idx * 1.37,
            mat
        };
        warningHoloPanels.push(mesh);
    });

    // ================= 7. 全金属斜切撤离长廊（星空全景窗） =================
    const corrFloor = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.PlaneGeometry(5.4, 19.1), corrDeckMat));
    corrFloor.rotation.x = -Math.PI / 2;
    corrFloor.position.set(0, 0, -15.0);
    corrFloor.receiveShadow = true;

    const corrCeil = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.PlaneGeometry(4.6, 19.1), hullMat));
    corrCeil.rotation.x = Math.PI / 2;
    corrCeil.position.set(0, 3.85, -15.0);

    const panGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xdff0ff,
        transparent: true,
        opacity: 0.13,
        roughness: 0.04,
        metalness: 0.10,
        clearcoat: 1.0,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const winSpans = [
        { zCenter: -10.8, len: 6.8 },
        { zCenter: -19.2, len: 6.8 }
    ];
    const pillarSpans = [
        { zCenter: -6.42, len: 1.96 },
        { zCenter: -15.0, len: 1.60 },
        { zCenter: -23.58, len: 1.96 }
    ];

    [-1, 1].forEach(side => {
        const wx = side * 2.58;
        const wallBot = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 19.1), hullMat));
        wallBot.position.set(wx, 0.84, -15.0);
        const wallTop = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.50, 19.1), hullMat));
        wallTop.position.set(wx, 2.89, -15.0);

        pillarSpans.forEach(ps => {
            const pier = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.56, ps.len), hullMat));
            pier.position.set(wx, 1.88, ps.zCenter);
        });

        winSpans.forEach(ws => {
            const sillBar = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, ws.len + 0.08), darkAlloyMat));
            sillBar.position.set(wx, 1.12, ws.zCenter);
            const headBar = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, ws.len + 0.08), darkAlloyMat));
            headBar.position.set(wx, 2.64, ws.zCenter);

            const trimLine = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, ws.len), brushedSteelMat));
            trimLine.position.set(side * 2.44, 1.15, ws.zCenter);

            [-2.2, 2.2].forEach(dz => {
                const mullion = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.48, 0.05), darkAlloyMat));
                mullion.position.set(wx, 1.88, ws.zCenter + dz);
            });

            const pane = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.PlaneGeometry(ws.len, 1.48), panGlassMat));
            pane.rotation.y = side * -Math.PI / 2;
            pane.position.set(wx, 1.88, ws.zCenter);
            pane.renderOrder = 9;
        });

        const cSlope = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.15, 19.1), darkAlloyMat));
        cSlope.position.set(side * 2.22, 3.44, -15.0);
        cSlope.rotation.z = side * 0.72;

        const cSkirt = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.85, 19.1), darkAlloyMat));
        cSkirt.position.set(side * 2.34, 0.34, -15.0);
        cSkirt.rotation.z = -side * 0.68;
    });

    [-6.6, -15.0, -23.4].forEach(z => {
        const rib = new THREE.Group();
        rib.position.set(0, 0, z);
        [-1, 1].forEach(s => {
            const p = addNoCullMesh(rib, new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.38, 0.36), darkAlloyMat));
            p.position.set(s * 2.40, 1.84, 0);
            const arm = addNoCullMesh(rib, new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.12, 0.34), darkAlloyMat));
            arm.position.set(s * 2.08, 3.36, 0);
            arm.rotation.z = s * 0.72;
        });
        const beam = addNoCullMesh(rib, new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 0.36), darkAlloyMat));
        beam.position.set(0, 3.70, 0);
        worldEnvGroup.add(rib);
    });
    [-8.0, -11.5, -15.0, -18.5, -22.0].forEach(z => {
        const lamp = addNoCullMesh(worldEnvGroup, new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.032, 0.14), lampBarMat));
        lamp.position.set(0, 3.78, z);
    });

    const starSpaceGroup = new THREE.Group();
    worldEnvGroup.add(starSpaceGroup);

    function createSpaceBackdropTex() {
        const c = document.createElement('canvas'); c.width = 512; c.height = 256;
        const g = c.getContext('2d');
        const bg = g.createLinearGradient(0, 0, 0, 256);
        bg.addColorStop(0, '#02040a');
        bg.addColorStop(0.5, isNight ? '#0a0611' : '#050b1c');
        bg.addColorStop(1, '#020308');
        g.fillStyle = bg;
        g.fillRect(0, 0, 512, 256);

        for (let n = 0; n < 4; n++) {
            const nx = 80 + n * 120;
            const ny = 90 + ((n * 47) % 80);
            const gr = g.createRadialGradient(nx, ny, 8, nx, ny, 120);
            gr.addColorStop(0, isNight ? 'rgba(130, 38, 68, 0.18)' : 'rgba(42, 108, 210, 0.22)');
            gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
            g.fillStyle = gr;
            g.fillRect(0, 0, 512, 256);
        }
        for (let s = 0; s < 380; s++) {
            const sx = Math.random() * 512;
            const sy = Math.random() * 256;
            const sr = Math.random() < 0.12 ? 1.5 : 0.75;
            g.fillStyle = Math.random() < 0.25 ? '#b8d8ff' : '#ffffff';
            g.globalAlpha = 0.35 + Math.random() * 0.65;
            g.fillRect(sx, sy, sr, sr);
        }
        g.globalAlpha = 1;
        return makeSafeDataTex(c, 1, 1);
    }

    const spaceWallMat = new THREE.MeshBasicMaterial({
        map: createSpaceBackdropTex(),
        fog: false,
        side: THREE.DoubleSide
    });

    [-1, 1].forEach(side => {
        const spaceWall = addNoCullMesh(starSpaceGroup, new THREE.Mesh(new THREE.PlaneGeometry(24, 13), spaceWallMat));
        spaceWall.position.set(side * 10.5, 2.2, -15.0);
        spaceWall.rotation.y = side * -Math.PI / 2;

        const spaceEndFront = addNoCullMesh(starSpaceGroup, new THREE.Mesh(new THREE.PlaneGeometry(8, 13), spaceWallMat));
        spaceEndFront.position.set(side * 6.6, 2.2, -5.4);
        const spaceEndBack = addNoCullMesh(starSpaceGroup, new THREE.Mesh(new THREE.PlaneGeometry(8, 13), spaceWallMat));
        spaceEndBack.position.set(side * 6.6, 2.2, -24.5);
    });

    const starPositions = [];
    for (let i = 0; i < 420; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const sx = side * (3.6 + Math.random() * 6.2);
        const sy = -0.8 + Math.random() * 6.6;
        const sz = -6.0 - Math.random() * 18.0;
        starPositions.push(sx, sy, sz);
    }
    const corridorStarGeo = new THREE.BufferGeometry();
    corridorStarGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const corridorStars = addNoCullMesh(
        starSpaceGroup,
        new THREE.Points(corridorStarGeo, new THREE.PointsMaterial({
            size: 0.085,
            color: 0xeaf4ff,
            transparent: true,
            opacity: 0.92,
            fog: false,
            depthWrite: false
        }))
    );

    // ================= 8. 终幕：精密机械舱门与高透屏障 =================
    const gateAssembly = new THREE.Group();
    gateAssembly.position.set(0, 0, -24.6);
    spScene.add(gateAssembly);

    const frameOuter = new THREE.Shape();
    frameOuter.moveTo(-7.5, -3.0); frameOuter.lineTo(7.5, -3.0);
    frameOuter.lineTo(7.5, 7.2);   frameOuter.lineTo(-7.5, 7.2);
    frameOuter.closePath();
    const frameHole = new THREE.Path();
    frameHole.absarc(0, 1.82, 1.98, 0, Math.PI * 2, true);
    frameOuter.holes.push(frameHole);

    const frameGeo = new THREE.ExtrudeGeometry(frameOuter, {
        depth: 0.72, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.04, bevelSegments: 4
    });
    frameGeo.translate(0, 0, -0.36);
    normalizePlanarUV(frameGeo, 0.22);
    addNoCullMesh(gateAssembly, new THREE.Mesh(frameGeo, darkAlloyMat));

    const gateBezelRing = new THREE.Mesh(new THREE.TorusGeometry(2.00, 0.068, 16, 64), brushedSteelMat);
    gateBezelRing.position.set(0, 1.82, 0.36);
    const gateThinGlow = new THREE.Mesh(new THREE.TorusGeometry(1.94, 0.012, 10, 64), indicatorMat);
    gateThinGlow.position.set(0, 1.82, 0.40);
    gateAssembly.add(gateBezelRing, gateThinGlow);

    const innerBarrierMat = new THREE.MeshPhysicalMaterial({
        color: PAL.barrier3dCol,
        emissive: PAL.barrier3dEmissive,
        emissiveIntensity: isNight ? 0.36 : 0.22,
        transparent: true,
        opacity: isNight ? 0.16 : 0.12,
        roughness: 0.05,
        metalness: 0.10,
        clearcoat: 1.0,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide
    });
    const innerBarrierDisc = addNoCullMesh(gateAssembly, new THREE.Mesh(new THREE.CircleGeometry(2.02, 48), innerBarrierMat));
    innerBarrierDisc.position.set(0, 1.82, -0.24);
    innerBarrierDisc.renderOrder = 12;

    const irisBlades = [];
    for (let b = 0; b < 6; b++) {
        const ang = (b * Math.PI) / 3;
        const bladeRoot = new THREE.Group();
        bladeRoot.position.set(0, 1.82, 0.02);
        bladeRoot.rotation.z = ang;

        const bladeMover = new THREE.Group();
        const bs = new THREE.Shape();
        bs.moveTo(0.0, 0.0); bs.lineTo(2.06, -0.14);
        bs.lineTo(2.06, 1.24); bs.lineTo(1.06, 1.88); bs.lineTo(0.0, 0.04);
        bs.closePath();

        const bGeo = new THREE.ExtrudeGeometry(bs, {
            depth: 0.14, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.015, bevelSegments: 2
        });
        bGeo.translate(0, 0, -0.07);
        normalizePlanarUV(bGeo, 0.38);
        bladeMover.add(new THREE.Mesh(bGeo, hatchArmorMat));

        const ribBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.04), darkAlloyMat);
        ribBar.position.set(1.08, 0.44, 0.09);
        ribBar.rotation.z = 0.42;
        const steelPin = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 6), brushedSteelMat);
        steelPin.rotation.x = Math.PI / 2;
        steelPin.position.set(1.52, 0.86, 0.09);
        bladeMover.add(ribBar, steelPin);

        bladeRoot.add(bladeMover);
        gateAssembly.add(bladeRoot);
        irisBlades.push(bladeMover);
    }

    const outerShrouds = [];
    const shroudSpecs = [
        { sx: -1, sy:  1, bx: -0.96, by: 2.68, dx: -1.48, dy:  1.15 },
        { sx:  1, sy:  1, bx:  0.96, by: 2.68, dx:  1.48, dy:  1.15 },
        { sx: -1, sy: -1, bx: -0.96, by: 0.96, dx: -1.48, dy: -1.15 },
        { sx:  1, sy: -1, bx:  0.96, by: 0.96, dx:  1.48, dy: -1.15 }
    ];
    shroudSpecs.forEach(cfg => {
        const g = new THREE.Group();
        const sh = new THREE.Shape();
        const w = 0.78, h = 0.54, cut = 0.24;
        sh.moveTo(-w + cut, -h); sh.lineTo(w, -h);
        sh.lineTo(w, h - cut);   sh.lineTo(w - cut, h);
        sh.lineTo(-w, h);        sh.lineTo(-w, -h + cut);
        sh.closePath();

        const sGeo = new THREE.ExtrudeGeometry(sh, {
            depth: 0.12, bevelEnabled: true, bevelThickness: 0.024, bevelSize: 0.022, bevelSegments: 3
        });
        normalizePlanarUV(sGeo, 0.40);
        g.add(new THREE.Mesh(sGeo, hatchArmorMat));

        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 12), brushedSteelMat);
        strut.rotation.z = cfg.sx * cfg.sy * -0.78;
        strut.position.set(cfg.sx * 0.42, cfg.sy * 0.34, -0.02);
        const fineLine = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.012, 0.02), indicatorMat);
        fineLine.position.set(0, -cfg.sy * 0.24, 0.14);
        g.add(strut, fineLine);

        g.position.set(cfg.bx, cfg.by, 0.16);
        g.userData = cfg;
        gateAssembly.add(g);
        outerShrouds.push(g);
    });

    const lockDialGroup = new THREE.Group();
    lockDialGroup.position.set(0, 1.82, 0.22);
    gateAssembly.add(lockDialGroup);

    const dialOuter = new THREE.Group();
    dialOuter.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.048, 16, 48), darkAlloyMat));
    for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.08), satinMetalMat);
        lug.position.set(Math.cos(a) * 0.51, Math.sin(a) * 0.51, 0);
        lug.rotation.z = a + Math.PI / 2;
        dialOuter.add(lug);
    }
    lockDialGroup.add(dialOuter);

    const dialInner = new THREE.Group();
    dialInner.add(new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 14, 48), brushedSteelMat));
    dialInner.add(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.008, 10, 48), indicatorMat));
    const dialCore = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.10, 6), darkAlloyMat);
    dialCore.rotation.x = Math.PI / 2;
    dialInner.add(dialCore);
    lockDialGroup.add(dialInner);

    // ================= 9. 完整屏障 -> 缓慢化作数字数据消退引擎 =================
    const barrierEngine = {
        inited: false,
        ctx: null,
        w: 0,
        h: 0,
        cellW: 22,
        cellH: 26,
        cols: 0,
        rows: 0,
        cells: []
    };

    function initDigitalBarrierGrid() {
        if (!barrierCanvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        barrierCanvas.width = Math.floor(w * dpr);
        barrierCanvas.height = Math.floor(h * dpr);
        const ctx = barrierCanvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        barrierEngine.ctx = ctx;
        barrierEngine.w = w;
        barrierEngine.h = h;
        barrierEngine.cellW = w < 420 ? 15 : 18;
        barrierEngine.cellH = w < 420 ? 19 : 22;
        barrierEngine.cols = Math.ceil(w / barrierEngine.cellW);
        barrierEngine.rows = Math.ceil(h / barrierEngine.cellH);
        barrierEngine.cells = [];

        const cx = barrierEngine.cols * 0.5;
        const cy = barrierEngine.rows * 0.5;
        const maxD = Math.hypot(cx, cy) || 1;

        for (let r = 0; r < barrierEngine.rows; r++) {
            for (let c = 0; c < barrierEngine.cols; c++) {
                const distNorm = Math.hypot(c - cx, r - cy) / maxD;
                const wave = Math.sin(c * 0.32 + r * 0.22) * 0.08 + (Math.random() - 0.5) * 0.24;
                const startAt = Math.max(0.06, Math.min(0.64, 0.08 + distNorm * 0.44 + wave));
                const span = 0.26 + Math.random() * 0.14;
                barrierEngine.cells.push({
                    x: c * barrierEngine.cellW,
                    y: r * barrierEngine.cellH,
                    startAt,
                    span,
                    digit: String(Math.floor(Math.random() * 10)),
                    digitNext: String(Math.floor(Math.random() * 10)),
                    flipRate: 4 + Math.random() * 10,
                    seed: Math.random() * 100,
                    driftSpeed: 10 + Math.random() * 18
                });
            }
        }
        barrierEngine.inited = true;
    }

    function drawDigitalBarrierFrame(progress, nowSec) {
        if (!barrierEngine.inited || !barrierEngine.ctx) return;
        const { ctx, w, h, cellW, cellH, cells } = barrierEngine;
        ctx.clearRect(0, 0, w, h);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSize = Math.round(cellW * 0.66);

        ctx.shadowBlur = 0;
        ctx.fillStyle = PAL.barrierTintRgba;
        for (let i = 0; i < cells.length; i++) {
            const cell = cells[i];
            const local = (progress - cell.startAt) / cell.span;
            if (local <= 0) {
                ctx.globalAlpha = 1;
                ctx.fillRect(cell.x, cell.y, cellW + 0.5, cellH + 0.5);
            } else if (local < 0.28) {
                const f = local / 0.28;
                ctx.globalAlpha = 1 - f;
                ctx.fillRect(cell.x, cell.y, cellW + 0.5, cellH + 0.5);
                ctx.strokeStyle = PAL.barrierEdgeGlow;
                ctx.lineWidth = 0.8;
                ctx.globalAlpha = Math.sin(f * Math.PI) * 0.55;
                ctx.strokeRect(cell.x + 0.5, cell.y + 0.5, cellW - 1, cellH - 1);
            }
        }

        ctx.shadowColor = PAL.barrierDigitGlow;
        for (let i = 0; i < cells.length; i++) {
            const cell = cells[i];
            const local = (progress - cell.startAt) / cell.span;
            if (local <= 0 || local >= 1) continue;

            const dChar = String(Math.floor((nowSec * cell.flipRate + cell.seed) % 10));
            if (local < 0.30) {
                const f = local / 0.30;
                ctx.globalAlpha = Math.min(1, f * 1.15);
                ctx.shadowBlur = 7;
                ctx.fillStyle = PAL.barrierDigitBright;
                ctx.font = `600 ${fontSize}px "Courier Prime", monospace`;
                ctx.fillText(dChar, cell.x + cellW * 0.5, cell.y + cellH * 0.5);
            } else {
                const fadeU = (local - 0.30) / 0.70;
                const alpha = Math.pow(1 - fadeU, 1.25);
                const dropY = fadeU * cell.driftSpeed;

                ctx.globalAlpha = alpha;
                ctx.shadowBlur = 6 * (1 - fadeU * 0.45);
                ctx.fillStyle = fadeU < 0.28 ? PAL.barrierDigitBright : PAL.barrierDigitMain;
                ctx.font = `${fadeU < 0.28 ? '700' : '600'} ${fontSize}px "Courier Prime", monospace`;
                ctx.fillText(dChar, cell.x + cellW * 0.5, cell.y + cellH * 0.5 + dropY);
            }
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
    }

    // ================= 10. 自由拖拽环顾 + 双指缩放 + 轻触窃药 =================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const grabStartPos = new THREE.Vector3();
    const activePointers = new Map();
    let dragTotalMove = 0;
    let prevSinglePos = null;
    let prevPinchDist = null;

    function buildDynamicEscapePath(startPos) {
        const sideSign = startPos.x >= 0 ? 1 : -1;
        const pts = [startPos.clone()];
        if (startPos.z > -1.0) {
            pts.push(new THREE.Vector3(sideSign * 1.85, 1.72, Math.min(startPos.z - 0.6, 0.2)));
            pts.push(new THREE.Vector3(sideSign * 1.15, 1.70, -3.4));
        } else {
            pts.push(new THREE.Vector3(startPos.x * 0.55, 1.70, -4.4));
        }
        pts.push(
            new THREE.Vector3(0.18, 1.70, -9.8),
            new THREE.Vector3(-0.08, 1.76, -16.8),
            new THREE.Vector3(0.00, 1.82, -20.55)
        );
        return new THREE.CatmullRomCurve3(pts);
    }

    function tryGrabVialAt(clientX, clientY) {
        if (phase !== 'lab') return;
        pointer.x = (clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, spCamera);

        const hitVial = raycaster.intersectObjects(vialGroup.children, true).length > 0;
        const hitCase = raycaster.intersectObjects(caseGroup.children, true).length > 0;
        if (!hitVial && !hitCase) return;

        phase = 'grab';
        phaseTime = 0;
        grabStartPos.copy(vialGroup.position);
        escapeCurve = buildDynamicEscapePath(spCamera.position);

        const camDir = new THREE.Vector3();
        spCamera.getWorldDirection(camDir);
        frontAlertGroup.position.copy(spCamera.position).addScaledVector(camDir, 2.05);
        frontAlertGroup.lookAt(spCamera.position);
        frontAlertGroup.visible = true;

        warningHoloGroup.visible = true;
        initDigitalBarrierGrid();
        splashEl.classList.add('is-alarm');
        document.getElementById('sp-hud-status').innerText = 'ALERT // 样本已窃取，正在撤离';
        document.getElementById('sp-bottom-cue').innerText = '警报响起 · 正在奔向机甲主舱门';

        if (navigator.vibrate) {
            try { navigator.vibrate([30, 40, 60]); } catch (e) {}
        }
        playHydraulicHiss(0.32);
        playTone(680, 0.14, 0.05, 'sine', 960);
        setTimeout(startAlarmSound, 200);
    }

    canvas.addEventListener('pointerdown', (e) => {
        if (phase !== 'lab') return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.size === 1) {
            dragTotalMove = 0;
            prevSinglePos = { x: e.clientX, y: e.clientY };
            prevPinchDist = null;
        } else if (activePointers.size === 2) {
            const pts = Array.from(activePointers.values());
            prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            dragTotalMove = 99;
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        if (phase !== 'lab' || !activePointers.has(e.pointerId)) return;
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 1 && prevSinglePos) {
            const dx = e.clientX - prevSinglePos.x;
            const dy = e.clientY - prevSinglePos.y;
            dragTotalMove += Math.hypot(dx, dy);
            prevSinglePos = { x: e.clientX, y: e.clientY };

            orbitState.targetYaw -= dx * 0.0058;
            orbitState.targetPitch = Math.max(-0.18, Math.min(0.62, orbitState.targetPitch + dy * 0.0046));
        } else if (activePointers.size === 2) {
            const pts = Array.from(activePointers.values());
            const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (prevPinchDist !== null) {
                const delta = curDist - prevPinchDist;
                orbitState.targetDist = Math.max(2.05, Math.min(4.55, orbitState.targetDist - delta * 0.008));
            }
            prevPinchDist = curDist;
        }
    });

    function handleCanvasPointerEnd(e) {
        const wasSingle = activePointers.size === 1;
        activePointers.delete(e.pointerId);
        if (activePointers.size < 2) prevPinchDist = null;
        if (activePointers.size === 1) {
            const rem = Array.from(activePointers.values())[0];
            prevSinglePos = { x: rem.x, y: rem.y };
        } else {
            prevSinglePos = null;
        }
        if (phase === 'lab' && wasSingle && dragTotalMove <= 10) {
            tryGrabVialAt(e.clientX, e.clientY);
        }
    }
    canvas.addEventListener('pointerup', handleCanvasPointerEnd);
    canvas.addEventListener('pointercancel', handleCanvasPointerEnd);
    canvas.addEventListener('wheel', (e) => {
        if (phase !== 'lab') return;
        orbitState.targetDist = Math.max(2.05, Math.min(4.55, orbitState.targetDist + e.deltaY * 0.002));
    }, { passive: true });

    // ================= 11. 主渲染循环 =================
    const lookTmp = new THREE.Vector3();
    const colNormalLight = new THREE.Color(PAL.normalLight);
    const colAlarmLight = new THREE.Color(PAL.alarmLight);
    const colAccNormal = new THREE.Color(PAL.accentNormal);
    const colAccAlarm = new THREE.Color(PAL.accentAlarm);
    const colTmp = new THREE.Color();

    function easeOutCubic(x) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3); }
    function easeInOutCubic(x) {
        const c = Math.max(0, Math.min(1, x));
        return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    }

    let firstFrameRendered = false;

    function renderLoop(now) {
        if (phase === 'done') return;
        rafId = requestAnimationFrame(renderLoop);

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        phaseTime += dt;
        const t = now * 0.001;

        if (worldEnvGroup.visible) {
            tankAnimList.forEach(sp => {
                const kind = sp.userData.kind;
                const seed = sp.userData.seed;
                if (kind === 'heart') {
                    const cyc = ((t * 1.15 + seed) % 1.0);
                    const b1 = Math.exp(-Math.pow((cyc - 0.14) / 0.055, 2)) * 0.08;
                    const b2 = Math.exp(-Math.pow((cyc - 0.30) / 0.065, 2)) * 0.05;
                    const sc = 1.18 * (1 + b1 + b2);
                    sp.scale.set(sc, sc * 0.99, sc);
                    sp.position.y = sp.userData.baseY + Math.sin(t * 1.0 + seed) * 0.05;
                    sp.rotation.y = Math.sin(t * 0.35 + seed) * 0.50;
                } else if (kind === 'gyro') {
                    sp.position.y = sp.userData.baseY + Math.sin(t * 1.2 + seed) * 0.07;
                    const [r1, r2, r3, core] = sp.userData.rings || [];
                    if (r1) { r1.rotation.x = t * 0.7; r1.rotation.y = t * 0.5; }
                    if (r2) { r2.rotation.y = -t * 1.1; r2.rotation.z = t * 0.6; }
                    if (r3) { r3.rotation.x = -t * 1.4; r3.rotation.z = -t * 0.9; }
                    if (core) { core.rotation.y = t * 1.6; }
                } else {
                    const rotSpeed = (kind === 'dna' || kind === 'dna_alt') ? 0.55 : 0.24;
                    sp.position.y = sp.userData.baseY + Math.sin(t * 0.95 + seed) * 0.06;
                    sp.rotation.y = t * rotSpeed + seed;
                }
            });

            tankBubbles.forEach(bub => {
                bub.position.y += bub.userData.speed * dt;
                bub.rotation.y += dt * 1.4;
                if (bub.position.y > 3.42) bub.position.y = 0.72;
            });
            ceilingGantries.forEach(cg => {
                cg.position.x = Math.sin(t * 0.28 + cg.userData.seed) * 3.4;
            });

            if (frontAlertGroup.visible) {
                const fadeEscape = phase === 'grab' ? 1 : Math.max(0, 1 - phaseTime / 0.28);
                frontAlertPanels.forEach(fp => {
                    const d = fp.userData;
                    const age = (phase === 'grab' ? phaseTime : 2.1) - d.delay;
                    const pop = easeOutCubic(Math.max(0, Math.min(1, age / 0.20)));
                    fp.scale.set(0.90 + pop * 0.10, Math.max(0.02, pop), 1);
                    fp.position.y = d.baseY + Math.sin(t * 2.4 + d.seed) * 0.018;
                    const pulse = 0.86 + 0.14 * Math.sin(t * 5.0 + d.seed);
                    d.mat.opacity = pop * pulse * fadeEscape * 0.96;
                });
                if (fadeEscape <= 0) frontAlertGroup.visible = false;
            }

            if (warningHoloGroup.visible) {
                warningHoloPanels.forEach(wp => {
                    const d = wp.userData;
                    const age = (phase === 'grab' ? phaseTime : phaseTime + 2.15) - d.delay;
                    const pop = easeOutCubic(Math.max(0, Math.min(1, age / 0.22)));
                    wp.scale.set(0.88 + pop * 0.12, Math.max(0.02, pop), 1);
                    wp.position.y = d.baseY + Math.sin(t * 2.2 + d.seed) * 0.030;

                    let passFade = 1;
                    if (d.isPathCenter) {
                        const distAhead = spCamera.position.z - d.baseZ;
                        if (distAhead < 0.35) passFade = 0;
                        else if (distAhead < 2.2) passFade = (distAhead - 0.35) / 1.85;
                    }
                    const pulse = 0.82 + 0.18 * Math.sin(t * 4.8 + d.seed);
                    d.mat.opacity = pop * pulse * passFade * (isNight ? 0.92 : 0.90);
                });
            }
            if (corridorStars) {
                corridorStars.material.opacity = 0.82 + 0.14 * Math.sin(t * 1.8);
            }
        }

        const inAlert = phase === 'grab' || phase === 'escape' || phase === 'finger' || phase === 'pin';
        const targetBlend = inAlert ? 1 : 0;
        alarmBlend += (targetBlend - alarmBlend) * Math.min(1, dt * 3.0);

        if (alarmBlend > 0.005) {
            const breath = 0.55 + 0.45 * Math.sin(t * 4.0);
            const mixAmt = alarmBlend * (0.55 + 0.45 * breath);
            colTmp.copy(colNormalLight).lerp(colAlarmLight, mixAmt);
            keyLight.color.copy(colTmp);
            sceneLights.forEach(pl => { pl.color.copy(colTmp); });
            lampBarMat.emissive.copy(colTmp);

            colTmp.copy(colAccNormal).lerp(colAccAlarm, mixAmt);
            indicatorMat.color.copy(colTmp);
            indicatorMat.emissive.copy(colTmp);
            indicatorMat.emissiveIntensity = (isNight ? 1.20 : 0.82) + mixAmt * 0.55;
        }

        if (phase === 'lab') {
            vialGroup.position.y = 1.50 + Math.sin(t * 2.1) * 0.020;
            vialGroup.rotation.y = t * 0.72;

            orbitState.yaw += (orbitState.targetYaw - orbitState.yaw) * Math.min(1, dt * 9);
            orbitState.pitch += (orbitState.targetPitch - orbitState.pitch) * Math.min(1, dt * 9);
            orbitState.dist += (orbitState.targetDist - orbitState.dist) * Math.min(1, dt * 9);

            const horiz = Math.cos(orbitState.pitch) * orbitState.dist;
            const cx = orbitState.pivot.x + Math.sin(orbitState.yaw) * horiz;
            const cz = orbitState.pivot.z + Math.cos(orbitState.yaw) * horiz;
            const cy = Math.max(0.92, Math.min(3.95, orbitState.pivot.y + Math.sin(orbitState.pitch) * orbitState.dist));

            spCamera.position.set(
                Math.max(-4.85, Math.min(4.85, cx)),
                cy,
                Math.max(-4.35, Math.min(4.75, cz))
            );
            spCamera.lookAt(orbitState.pivot);
        } else if (phase === 'grab') {
            const grabU = Math.min(1, phaseTime / 0.50);
            const e = easeOutCubic(grabU);
            clawPivots.forEach(p => { p.rotation.z = -e * 0.68; });

            if (grabU < 1) {
                const pocketPos = new THREE.Vector3(spCamera.position.x, spCamera.position.y - 0.35, spCamera.position.z - 0.35);
                vialGroup.position.lerpVectors(grabStartPos, pocketPos, e);
                vialGroup.scale.setScalar(1 - e * 0.58);
                vialLight.intensity = (isNight ? 1.6 : 0.95) * (1 - e);
            } else {
                vialGroup.visible = false;
                vialLight.intensity = 0;
            }

            if (phaseTime >= 2.15) {
                phase = 'escape';
                phaseTime = 0;
                document.getElementById('sp-hud-status').innerText = 'EVADING // 冲出实验室通道';
            }
        } else if (phase === 'escape' && escapeCurve) {
            const dur = 2.05;
            const u = Math.min(1, phaseTime / dur);
            const eased = u < 0.85 ? (u / 0.85) * 0.92 : 0.92 + ((u - 0.85) / 0.15) * 0.08;
            const pos = escapeCurve.getPoint(Math.min(1, eased));
            const ahead = escapeCurve.getPoint(Math.min(1, eased + 0.09));

            spCamera.fov = 52 + Math.sin(u * Math.PI) * 7.5;
            spCamera.updateProjectionMatrix();

            const bobFade = 1 - Math.pow(u, 3);
            const bobY = Math.abs(Math.sin(phaseTime * 11.4)) * 0.095 * bobFade;
            const rollZ = Math.sin(phaseTime * 5.7) * 0.028 * bobFade;

            spCamera.position.set(pos.x, pos.y + bobY, pos.z);
            lookTmp.set(ahead.x * 0.35, 1.82, Math.min(ahead.z - 2.6, -24.6));
            spCamera.lookAt(lookTmp);
            spCamera.rotation.z += rollZ;

            if (u >= 1) {
                spCamera.fov = 52;
                spCamera.updateProjectionMatrix();
                spCamera.position.set(0, 1.82, -20.55);
                spCamera.lookAt(0, 1.82, -24.6);

                phase = 'finger';
                phaseTime = 0;
                document.getElementById('sp-hud-status').innerText = 'HATCH 09 // 生物指纹核验';
                document.getElementById('sp-bottom-cue')?.classList.add('is-hidden');
                document.getElementById('sp-finger-float-layer')?.classList.add('active');
                playTone(580, 0.14, 0.045, 'sine', 820);
            }
        } else if (phase === 'finger' || phase === 'pin') {
            spCamera.position.set(0, 1.82, -20.55);
            spCamera.lookAt(0, 1.82, -24.6);

            const spinMul = isHoldingFinger ? 3.4 : 0.42;
            dialOuter.rotation.z += dt * 0.18 * spinMul;
            dialInner.rotation.z -= dt * 0.32 * spinMul;
        } else if (phase === 'opening') {
            if (phaseTime < 0.90) {
                const p1 = easeInOutCubic(phaseTime / 0.90);
                dialOuter.rotation.z = p1 * Math.PI * 0.90;
                dialInner.rotation.z = -p1 * Math.PI * 1.60;
                lockDialGroup.position.z = 0.22 - p1 * 0.24;
                lockDialGroup.scale.setScalar(1 - p1 * 0.38);
            } else if (phaseTime < 1.85) {
                if (!stageFlag.s2) {
                    stageFlag.s2 = true;
                    lockDialGroup.visible = false;
                    playMechClunk(88, 0.28);
                    playHydraulicHiss(0.80);
                }
                const p2 = (phaseTime - 0.90) / 0.95;
                const popZ = easeOutCubic(Math.min(1, p2 / 0.28));
                const slide = easeInOutCubic(Math.max(0, (p2 - 0.20) / 0.80));
                outerShrouds.forEach(s => {
                    const c = s.userData;
                    s.position.z = 0.16 + popZ * 0.24;
                    s.position.x = c.bx + slide * c.dx;
                    s.position.y = c.by + slide * c.dy;
                });
            } else {
                if (!stageFlag.s3) {
                    stageFlag.s3 = true;
                    warningHoloGroup.visible = false;
                    spScene.background = null;
                    spScene.fog = null;
                    spRenderer.setClearColor(0x000000, 0);
                    splashEl.classList.add('is-transparent-bg');
                    if (!barrierEngine.inited) initDigitalBarrierGrid();
                    playMechClunk(70, 0.32);
                    playHydraulicHiss(1.15);
                }
                const p3 = Math.min(1, (phaseTime - 1.85) / 1.45);
                const irisEase = easeInOutCubic(Math.min(1, p3 / 0.72));
                const camEase = easeInOutCubic(Math.max(0, (p3 - 0.10) / 0.90));

                irisBlades.forEach(bm => {
                    bm.position.x = irisEase * 2.04;
                    bm.position.y = irisEase * 0.98;
                    bm.rotation.z = -irisEase * 0.38;
                });

                if (!stageFlag.voiceHalf && irisEase >= 0.45) {
                    stageFlag.voiceHalf = true;
                    if (typeof window.__playSplashVoiceAtHalfDoor === 'function') {
                        window.__playSplashVoiceAtHalfDoor();
                    }
                }
                outerShrouds.forEach(s => {
                    const c = s.userData;
                    s.position.x = c.bx + c.dx * (1 + irisEase * 0.72);
                    s.position.y = c.by + c.dy * (1 + irisEase * 0.72);
                });

                spCamera.position.z = -20.55 - camEase * 4.30;
                spCamera.lookAt(0, 1.82, -29.0);

                if (p3 > 0.78 && barrierCanvas) {
                    const handoff = (p3 - 0.78) / 0.22;
                    barrierCanvas.style.opacity = String(handoff);
                    innerBarrierMat.opacity = (isNight ? 0.16 : 0.12) * (1 - handoff);
                    drawDigitalBarrierFrame(0, t);
                }

                if (p3 >= 1) {
                    if (barrierCanvas) barrierCanvas.style.opacity = '1';
                    canvas.style.display = 'none';
                    document.getElementById('sp-hud-status').innerText = 'DECRYPTING // 光屏数据消融中';
                    playTone(440, 0.55, 0.036, 'sine', 660);
                    phase = 'barrier_dissolve';
                    phaseTime = 0;
                    return;
                }
            }
        } else if (phase === 'barrier_dissolve') {
            const dissolveDur = 4.2;
            const prog = Math.min(1, phaseTime / dissolveDur);
            drawDigitalBarrierFrame(prog, t);

            const hudTop = splashEl.querySelector('.sp-hud-top');
            if (hudTop && prog > 0.65) {
                hudTop.style.opacity = String(Math.max(0, 1 - (prog - 0.65) / 0.35));
            }

            if (prog >= 1) {
                finishAndDisposeSplash();
            }
            return;
        }

        spRenderer.render(spScene, spCamera);
        if (!firstFrameRendered) {
            firstFrameRendered = true;
            clearMechaBootCurtain();
        }
    }

    function onResizeSplash() {
        if (phase === 'done') return;
        spCamera.aspect = window.innerWidth / window.innerHeight;
        spCamera.updateProjectionMatrix();
        spRenderer.setSize(window.innerWidth, window.innerHeight);
        if (barrierEngine.inited && phase === 'barrier_dissolve') {
            initDigitalBarrierGrid();
        }
    }
    window.addEventListener('resize', onResizeSplash);

    function finishAndDisposeSplash() {
        phase = 'done';
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('resize', onResizeSplash);
        stopAlarmSound();
        clearMechaBootCurtain();

        splashEl.classList.add('is-done');
        setTimeout(() => {
            try {
                disposableTextures.forEach(t => { if (t) t.dispose(); });
                spScene.traverse(obj => {
                    if (obj.geometry) obj.geometry.dispose();
                    if (obj.material) {
                        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                        else obj.material.dispose();
                    }
                });
                spRenderer.dispose();
            } catch (e) {}
            splashEl.remove();
            document.getElementById('dossier-mecha-splash-style')?.remove();
        }, 320);
    }

    // ================= 12. 指纹长按 -> 纯透明光屏密码 =================
    function setFingerRing(frac) {
        const c = Math.max(0, Math.min(1, frac));
        const prog = document.getElementById('sp-finger-prog');
        const cap = document.getElementById('sp-finger-caption');
        if (prog) prog.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - c));
        if (cap) cap.innerText = c >= 1 ? '识别通过' : `扫描中 ${Math.round(c * 100)}%`;
    }

    function cancelFingerHold() {
        isHoldingFinger = false;
        if (holdRafId) { cancelAnimationFrame(holdRafId); holdRafId = null; }
        document.getElementById('sp-finger-orb')?.classList.remove('is-holding');
        if (!isFingerVerified) {
            setFingerRing(0);
            const cap = document.getElementById('sp-finger-caption');
            if (cap) cap.innerText = '长按指纹识别';
        }
    }

    function completeFingerAndShowPin() {
        if (isFingerVerified) return;
        isFingerVerified = true;
        isHoldingFinger = false;
        if (holdRafId) cancelAnimationFrame(holdRafId);

        playTone(720, 0.14, 0.055, 'sine', 1060);
        if (navigator.vibrate) {
            try { navigator.vibrate([20, 28, 40]); } catch (e) {}
        }

        document.getElementById('sp-finger-float-layer')?.classList.remove('active');
        document.getElementById('sp-hud-status').innerText = 'HATCH 09 // 密钥光屏';
        phase = 'pin';
        document.getElementById('sp-holo-layer')?.classList.add('active');
    }

    const fingerOrb = document.getElementById('sp-finger-orb');
    if (fingerOrb) {
        fingerOrb.addEventListener('contextmenu', e => e.preventDefault());
        fingerOrb.addEventListener('pointerdown', e => {
            if (isFingerVerified || phase !== 'finger') return;
            e.preventDefault();
            isHoldingFinger = true;
            holdStartTs = performance.now();
            fingerOrb.classList.add('is-holding');
            playTone(480, 0.10, 0.04, 'sine', 640);

            const tick = (now) => {
                if (!isHoldingFinger || isFingerVerified) return;
                const frac = (now - holdStartTs) / HOLD_DURATION_MS;
                setFingerRing(frac);
                if (frac >= 1) {
                    completeFingerAndShowPin();
                    return;
                }
                holdRafId = requestAnimationFrame(tick);
            };
            holdRafId = requestAnimationFrame(tick);
        });

        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => {
            fingerOrb.addEventListener(ev, () => {
                if (!isFingerVerified && isHoldingFinger) cancelFingerHold();
            });
        });
    }

    function renderPinSlots() {
        document.querySelectorAll('#sp-pin-slots .sp-pin-cell').forEach((cell, idx) => {
            const ch = currentPinInput[idx] || '';
            cell.textContent = ch ? '•' : '';
            cell.classList.toggle('filled', Boolean(ch));
        });
    }

    function triggerHoloShake() {
        const modal = document.getElementById('sp-holo-modal');
        if (!modal) return;
        modal.classList.remove('is-shake');
        void modal.offsetWidth;
        modal.classList.add('is-shake');
    }

    function unlockSplashDoor(successTip = '密钥核准 · 机甲舱门开启中') {
        if (isDoorUnlocked) return;
        isDoorUnlocked = true;
        stopAlarmSound();
        playTone(587.33, 0.14, 0.06, 'sine');
        setTimeout(() => playTone(880, 0.22, 0.06, 'sine'), 100);
        playMechClunk(104, 0.24);
        playHydraulicHiss(0.48);
        if (navigator.vibrate) {
            try { navigator.vibrate([30, 40, 65]); } catch (e) {}
        }

        if (typeof window.__primeSplashVoiceForDoorOpen === 'function') {
            window.__primeSplashVoiceForDoorOpen();
        }

        const tip = document.getElementById('sp-holo-tip');
        if (tip) tip.innerText = successTip;
        splashEl.classList.remove('is-alarm');
        document.getElementById('sp-hud-status').innerText = 'UNLOCKING // 舱门开启中';

        document.getElementById('sp-holo-layer')?.classList.remove('active');
        stageFlag = { s2: false, s3: false, voiceHalf: false };
        phase = 'opening';
        phaseTime = 0;
    }

    function getSavedSplashSecurity() {
        try {
            return {
                question: (localStorage.getItem(SEC_Q_LS_KEY) || '').trim(),
                answer: (localStorage.getItem(SEC_A_LS_KEY) || '').trim()
            };
        } catch (e) {
            return { question: '', answer: '' };
        }
    }

    window.pressSplashPinDigit = function(digit) {
        if (isDoorUnlocked || currentPinInput.length >= 4) return;
        playTone(680, 0.045, 0.035, 'sine');
        currentPinInput += String(digit);
        renderPinSlots();

        if (currentPinInput.length === 4) {
            const expected = getSavedSplashPin();
            const tip = document.getElementById('sp-holo-tip');

            if (currentPinInput === expected) {
                unlockSplashDoor('密钥核准 · 机甲舱门开启中');
            } else {
                playTone(210, 0.20, 0.06, 'triangle', 150);
                if (tip) tip.innerText = '密钥错误 · 请重新输入';
                triggerHoloShake();
                setTimeout(() => { currentPinInput = ''; renderPinSlots(); }, 320);
            }
        }
    };

    window.backspaceSplashPin = function() {
        if (!currentPinInput || isDoorUnlocked) return;
        currentPinInput = currentPinInput.slice(0, -1);
        renderPinSlots();
    };

    window.openSplashRecoverPanel = function() {
        if (isDoorUnlocked) return;
        const sec = getSavedSplashSecurity();
        const tip = document.getElementById('sp-holo-tip');
        if (!sec.question || !sec.answer) {
            playTone(210, 0.16, 0.05, 'triangle', 160);
            if (tip) tip.innerText = '尚未在「见素 → 开屏」设置密保问题与答案';
            triggerHoloShake();
            return;
        }

        const qEl = document.getElementById('sp-recover-question-text');
        const ansEl = document.getElementById('sp-recover-answer');
        const newPinEl = document.getElementById('sp-recover-newpin');
        const badge = document.getElementById('sp-holo-badge');
        if (qEl) qEl.innerText = sec.question;
        if (ansEl) ansEl.value = '';
        if (newPinEl) newPinEl.value = '';
        if (badge) badge.innerText = 'RECOVERY';
        if (tip) tip.innerText = '回答密保问题以核验身份';

        document.getElementById('sp-pin-panel')?.classList.add('is-hidden');
        document.getElementById('sp-recover-panel')?.classList.add('active');
        setTimeout(() => ansEl?.focus(), 80);
    };

    window.closeSplashRecoverPanel = function() {
        const tip = document.getElementById('sp-holo-tip');
        const badge = document.getElementById('sp-holo-badge');
        if (badge) badge.innerText = 'PASSCODE';
        if (tip) tip.innerText = '指纹已核准 · 请输入 4 位密钥';
        document.getElementById('sp-recover-panel')?.classList.remove('active');
        document.getElementById('sp-pin-panel')?.classList.remove('is-hidden');
    };

    window.submitSplashRecoverPin = function() {
        if (isDoorUnlocked) return;
        const sec = getSavedSplashSecurity();
        const tip = document.getElementById('sp-holo-tip');
        const ansIn = (document.getElementById('sp-recover-answer')?.value || '').trim();
        const newPinIn = (document.getElementById('sp-recover-newpin')?.value || '').trim();

        if (!ansIn || ansIn !== sec.answer) {
            playTone(210, 0.20, 0.06, 'triangle', 150);
            if (tip) tip.innerText = '密保答案不正确 · 请重新核对';
            triggerHoloShake();
            return;
        }

        if (newPinIn) {
            if (!/^\d{4}$/.test(newPinIn)) {
                playTone(210, 0.16, 0.05, 'triangle', 160);
                if (tip) tip.innerText = '新密钥须为 4 位纯数字';
                triggerHoloShake();
                return;
            }
            saveSplashPin(newPinIn);
            unlockSplashDoor('密保通过 · 已更新密钥并开启舱门');
        } else {
            unlockSplashDoor('密保通过 · 机甲舱门开启中');
        }
    };

    rafId = requestAnimationFrame(renderLoop);
})();
