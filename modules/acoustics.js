/* =========================================================================
   DOSSIER MODULE // 清响音乐厅（独立外置模块）
   功能：五色主题 / 克莱因蓝纯线条小提琴 / 舞动音符画布 / 网易云扫码与歌单 /
        本地音频导入 / 双行歌词 / 一起听歌 AI 同步 / 可拖拽悬浮迷你播放器
   ========================================================================= */
(function installAcousticsExternalModule() {
    if (window.__dossierAcousticsMounted) return;
    window.__dossierAcousticsMounted = true;

    function escAcHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // ================= 1. 挂载完整样式 =================
    const ACOUSTICS_CSS = `
        /* ================= 清响 // ACOUSTICS 纯黑夜境与克莱因蓝小提琴 ================= */
        #view-acoustics {
            display: none;
            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100%;
            background:
                radial-gradient(circle at 50% 42%, rgba(0, 47, 167, 0.22) 0%, rgba(0, 47, 167, 0.05) 38%, transparent 66%),
                #06070a;
            z-index: 1050;
            overflow: hidden;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            box-sizing: border-box;
        }
        #view-acoustics.active { display: flex; }

        #acoustics-notes-canvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 1;
        }

        .acoustics-shell {
            position: relative;
            z-index: 2;
            width: 100%;
            max-width: 440px;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(22px + env(safe-area-inset-bottom, 0px)) 16px;
            box-sizing: border-box;
        }

        .acoustics-top-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 8px;
        }
        .acoustics-pill-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 32px;
            padding: 0 12px;
            border-radius: 18px;
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.18);
            color: #f4f6fa;
            font-family: var(--font-sans);
            font-size: 8.5px;
            font-weight: 600;
            letter-spacing: 0.8px;
            cursor: pointer;
            box-shadow: none;
            transition: all 0.22s ease;
        }
        .acoustics-pill-btn:hover {
            background: rgba(255, 255, 255, 0.14);
            border-color: rgba(255, 255, 255, 0.45);
        }
        .acoustics-pill-btn svg {
            width: 13px;
            height: 13px;
            stroke: currentColor;
            stroke-width: 1.6;
            fill: none;
        }
        .acoustics-account-chip {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 32px;
            padding: 0 11px 0 6px;
            border-radius: 18px;
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.18);
            color: #f4f6fa;
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            letter-spacing: 0.6px;
            cursor: pointer;
            box-shadow: none;
            transition: all 0.22s ease;
            max-width: 165px;
        }
        .acoustics-account-chip:hover {
            background: rgba(255, 255, 255, 0.14);
            border-color: rgba(255, 255, 255, 0.45);
        }
        .acoustics-account-avatar {
            width: 21px;
            height: 21px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.12);
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        .acoustics-account-avatar img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: none;
        }
        .acoustics-account-avatar.has-img img { display: block; }
        .acoustics-account-avatar.has-img svg { display: none; }
        .acoustics-account-avatar svg {
            width: 11px;
            height: 11px;
            stroke: rgba(255, 255, 255, 0.78);
            fill: none;
        }
        .acoustics-account-name {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .acoustics-top-bar,
        .acoustics-deck {
            position: relative;
            z-index: 6;
        }

        .violin-hero-stage {
            flex: 1;
            min-height: 0;
            width: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: flex-end;
            position: relative;
            padding-bottom: 10px;
            overflow: visible;
        }
        .violin-aura-halo {
            position: fixed;
            top: 43%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: min(172vw, 760px);
            height: min(172vw, 760px);
            display: flex;
            align-items: center;
            justify-content: center;
            pointer-events: none;
            overflow: visible;
            z-index: 2;
        }
        @keyframes slowOrbitSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        .violin-svg {
            width: 100%;
            height: 100%;
            overflow: visible;
            filter: none;
            shape-rendering: geometricPrecision;
        }
        .violin-svg path,
        .violin-svg line,
        .violin-svg rect,
        .violin-svg polyline {
            vector-effect: non-scaling-stroke;
        }

        .violin-bow-group {
            transform-box: fill-box;
            transform-origin: center center;
            animation: violinBowDraw 4.6s cubic-bezier(0.42, 0.06, 0.58, 0.94) infinite alternate;
        }
        #view-acoustics.is-playing .violin-bow-group { animation-duration: 2.7s; }
        @keyframes violinBowDraw {
            0% { transform: translate(-58px, 6px) rotate(-5deg); }
            50% { transform: translate(0px, 0px) rotate(-2deg); }
            100% { transform: translate(58px, -6px) rotate(1deg); }
        }

        .violin-string-line {
            animation: stringVibrate 0.28s ease-in-out infinite alternate;
        }
        #view-acoustics.is-playing .violin-string-line { animation-duration: 0.14s; }
        @keyframes stringVibrate {
            0% { stroke-opacity: 0.5; }
            100% { stroke-opacity: 1; }
        }

        .acoustics-lyric-stage {
            width: 100%;
            min-height: 44px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
            padding: 0 12px;
            text-align: center;
            position: relative;
            z-index: 6;
        }
        .acoustics-lyric-now {
            font-family: var(--font-serif);
            font-size: 13px;
            font-weight: 600;
            letter-spacing: 0.9px;
            color: #ffffff;
            line-height: 1.5;
            min-height: 19px;
            transition: opacity 0.35s ease;
        }
        .acoustics-lyric-next {
            font-family: var(--font-typewriter);
            font-size: 9px;
            letter-spacing: 0.5px;
            color: rgba(255, 255, 255, 0.56);
            min-height: 14px;
        }

        .acoustics-deck {
            width: 100%;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.14);
            border-radius: 16px;
            padding: 14px 16px;
            display: flex;
            flex-direction: column;
            gap: 11px;
            box-shadow: none;
        }
        .acoustics-track-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
        }
        .acoustics-track-meta { min-width: 0; flex: 1; }
        .acoustics-track-title {
            font-family: var(--font-sans);
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.6px;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .acoustics-track-artist {
            font-family: var(--font-typewriter);
            font-size: 8.5px;
            color: rgba(255, 255, 255, 0.55);
            margin-top: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .acoustics-track-cover {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            border: 1px solid rgba(255, 255, 255, 0.25);
            background: rgba(0, 47, 167, 0.22);
            overflow: hidden;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            animation: slowOrbitSpin 24s linear infinite;
            animation-play-state: paused;
        }
        #view-acoustics.is-playing .acoustics-track-cover { animation-play-state: running; }
        .acoustics-track-cover img { width: 100%; height: 100%; object-fit: cover; display: none; }
        .acoustics-track-cover.has-img img { display: block; }
        .acoustics-track-cover.has-img svg { display: none; }
        .acoustics-track-cover svg { width: 16px; height: 16px; stroke: #6e9bff; fill: none; }

        .acoustics-progress-row { display: flex; align-items: center; gap: 8px; }
        .acoustics-time-label {
            font-family: var(--font-typewriter);
            font-size: 8px;
            color: rgba(255, 255, 255, 0.55);
            min-width: 30px;
        }
        .acoustics-time-label.right { text-align: right; }
        .acoustics-seek-slider {
            flex: 1;
            -webkit-appearance: none;
            height: 2px;
            background: rgba(255, 255, 255, 0.18);
            border-radius: 2px;
            outline: none;
            cursor: pointer;
        }
        .acoustics-seek-slider::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #2f6bff;
            border: 1.5px solid #ffffff;
            cursor: pointer;
        }

        .acoustics-controls-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 2px 4px 0 4px;
        }
        .acoustics-icon-btn {
            width: 34px;
            height: 34px;
            border-radius: 50%;
            border: 1px solid transparent;
            background: transparent;
            color: rgba(255, 255, 255, 0.85);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: none;
            transition: all 0.2s ease;
        }
        .acoustics-icon-btn:hover {
            background: rgba(255, 255, 255, 0.1);
            border-color: rgba(255, 255, 255, 0.28);
            color: #ffffff;
        }
        .acoustics-icon-btn svg {
            width: 17px;
            height: 17px;
            stroke: currentColor;
            stroke-width: 1.6;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
        }
        .acoustics-play-btn {
            width: 48px;
            height: 48px;
            border-radius: 50%;
            background: #002FA7;
            border: 1px solid rgba(130, 174, 255, 0.55);
            color: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: none;
            transition: transform 0.2s ease, background 0.2s ease;
        }
        .acoustics-play-btn:hover { background: #0d3fc2; transform: scale(1.04); }
        .acoustics-play-btn svg {
            width: 19px;
            height: 19px;
            stroke: currentColor;
            stroke-width: 1.8;
            fill: currentColor;
        }

        .acoustics-drawer-overlay {
            --ink: #f4f6fa;
            --ink-muted: rgba(255, 255, 255, 0.54);
            display: none;
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.72);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            z-index: 1220;
            align-items: flex-end;
            justify-content: center;
        }
        .acoustics-drawer-overlay.active { display: flex; }
        .acoustics-drawer-sheet {
            width: 100%;
            max-width: 440px;
            height: 72dvh;
            background: #080a0f;
            border: 1px solid rgba(255, 255, 255, 0.14);
            border-bottom: none;
            border-radius: 18px 18px 0 0;
            padding: 14px 16px 20px 16px;
            display: flex;
            flex-direction: column;
            gap: 11px;
            color: #f4f6fa;
            box-shadow: none;
            box-sizing: border-box;
        }
        .acoustics-drawer-sheet > div:first-child { border-bottom-color: rgba(255, 255, 255, 0.12) !important; }
        #acoustics-drawer-overlay .btn-sub-action {
            background: rgba(255, 255, 255, 0.05) !important;
            border: 1px solid rgba(255, 255, 255, 0.22) !important;
            color: #f4f6fa !important;
        }
        #acoustics-drawer-overlay .btn-sub-action:hover {
            background: rgba(0, 47, 167, 0.35) !important;
            border-color: #4d85ff !important;
        }
        #acoustics-drawer-overlay .memory-modal-close { color: rgba(255, 255, 255, 0.68); }
        #acoustics-drawer-overlay .memory-mode-segment {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.12);
        }
        #acoustics-drawer-overlay .memory-mode-btn { color: rgba(255, 255, 255, 0.56); }
        #acoustics-drawer-overlay .memory-mode-btn.active {
            background: #002FA7;
            color: #ffffff;
            border: 1px solid rgba(110, 158, 255, 0.55);
        }

        .acoustics-list-scroll {
            flex: 1;
            overflow-y: auto;
            scrollbar-width: none;
            display: flex;
            flex-direction: column;
            gap: 7px;
        }
        .acoustics-list-scroll::-webkit-scrollbar { display: none; }

        .acoustics-playlist-card {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 10px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.035);
            border: 1px solid rgba(255, 255, 255, 0.11);
            color: #f4f6fa;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        .acoustics-playlist-card:hover {
            background: rgba(0, 47, 167, 0.22);
            border-color: #3b78ff;
        }
        .acoustics-playlist-thumb {
            width: 42px;
            height: 42px;
            border-radius: 8px;
            object-fit: cover;
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.1);
            flex-shrink: 0;
        }
        .acoustics-song-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 9px 11px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.09);
            color: #f4f6fa;
            cursor: pointer;
            transition: all 0.18s ease;
        }
        .acoustics-song-row:hover {
            background: rgba(255, 255, 255, 0.08);
            border-color: rgba(255, 255, 255, 0.22);
        }
        .acoustics-song-row.is-current {
            background: #002FA7;
            color: #ffffff;
            border-color: #5b8eff;
        }
        .acoustics-song-row.is-current .song-sub { color: rgba(226, 238, 255, 0.82); }
        .song-title {
            font-family: var(--font-sans);
            font-size: 10.5px;
            font-weight: 600;
            color: inherit;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .song-sub {
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            color: rgba(255, 255, 255, 0.5);
            margin-top: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        #netease-login-modal {
            --ink: #f4f6fa;
            --ink-muted: rgba(255, 255, 255, 0.54);
            background: rgba(0, 0, 0, 0.74);
        }
        #netease-login-modal .memory-modal-sheet {
            background: #090b11 !important;
            border: 1px solid rgba(255, 255, 255, 0.16) !important;
            color: #f4f6fa !important;
        }
        #netease-login-modal .memory-modal-head { border-bottom-color: rgba(255, 255, 255, 0.12) !important; }
        #netease-login-modal .editor-input {
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.18);
            color: #ffffff;
        }
        #netease-login-modal .editor-input:focus {
            border-color: #4d85ff;
            background: rgba(255, 255, 255, 0.1);
            box-shadow: none;
        }
        #netease-login-modal .setting-btn,
        #netease-login-modal .editor-primary-btn,
        #netease-login-modal .primary-glass-btn {
            background: #002FA7 !important;
            border: 1px solid rgba(110, 158, 255, 0.5) !important;
            color: #ffffff !important;
        }
        #netease-login-modal #netease-logged-in-box {
            background: rgba(255, 255, 255, 0.05) !important;
            border-color: rgba(255, 255, 255, 0.14) !important;
        }
        .netease-qr-frame {
            width: 176px;
            height: 176px;
            margin: 4px auto;
            border-radius: 12px;
            background: #ffffff;
            border: 1px solid rgba(77, 133, 255, 0.55);
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
            overflow: hidden;
        }
        .netease-qr-frame img { width: 162px; height: 162px; object-fit: contain; display: none; }
        .netease-qr-frame.has-qr img { display: block; }
        .netease-qr-frame.has-qr .qr-placeholder { display: none; }
        .qr-placeholder {
            font-family: var(--font-typewriter);
            font-size: 8px;
            color: #555555;
            text-align: center;
            padding: 12px;
            line-height: 1.6;
        }

        /* ================= 共听 & 悬浮动态小提琴迷你控制台 ================= */
        .acoustics-together-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            height: 28px;
            padding: 0 11px;
            border-radius: 16px;
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.18);
            color: rgba(255, 255, 255, 0.65);
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            letter-spacing: 0.9px;
            cursor: pointer;
            box-shadow: none;
            transition: all 0.25s ease;
        }
        .acoustics-together-pill.is-shared {
            background: #002FA7;
            border-color: rgba(130, 174, 255, 0.55);
            color: #ffffff;
        }
        .acoustics-together-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: currentColor;
            opacity: 0.5;
            transition: opacity 0.25s ease;
        }
        .acoustics-together-pill.is-shared .acoustics-together-dot {
            opacity: 1;
            background: #ffffff;
            box-shadow: none;
        }

        #acoustics-mini-pill {
            display: none;
            position: fixed;
            top: 66px;
            right: 12px;
            z-index: 1150;
            width: 52px;
            height: 52px;
            padding: 0;
            border-radius: 0;
            background: transparent;
            border: none;
            color: #f4f6fa;
            box-shadow: none !important;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            user-select: none;
            -webkit-user-select: none;
            touch-action: none;
            cursor: pointer;
            overflow: visible;
            transition: width 0.28s cubic-bezier(0.16, 1, 0.3, 1),
                        border-radius 0.28s cubic-bezier(0.16, 1, 0.3, 1),
                        background 0.24s ease,
                        border-color 0.24s ease;
        }
        #acoustics-mini-pill.active { display: flex; }

        .mini-note-fab {
            width: 54px;
            height: 54px;
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
            overflow: visible;
        }
        .mini-violin-svg {
            width: 54px;
            height: 54px;
            overflow: visible;
            shape-rendering: geometricPrecision;
            filter: none !important;
            transition: transform 0.25s ease;
        }
        .mini-violin-svg path,
        .mini-violin-svg line,
        .mini-violin-svg polyline { vector-effect: non-scaling-stroke; }
        .mini-note-fab:hover .mini-violin-svg { transform: scale(1.07); }

        .mini-violin-trace {
            stroke-dasharray: 22 78;
            stroke-dashoffset: 100;
            opacity: 0.72;
            animation: miniViolinTraceFlow 3.6s linear infinite;
        }
        #acoustics-mini-pill.is-playing .mini-violin-trace { opacity: 1; animation-duration: 1.55s; }
        @keyframes miniViolinTraceFlow { 0% { stroke-dashoffset: 100; } 100% { stroke-dashoffset: 0; } }

        .mini-violin-bow {
            transform-box: fill-box;
            transform-origin: center center;
            animation: miniViolinBowIdle 4.2s ease-in-out infinite alternate;
        }
        #acoustics-mini-pill.is-playing .mini-violin-bow {
            animation: miniViolinBowPlay 1.9s cubic-bezier(0.42, 0.06, 0.58, 0.94) infinite alternate;
        }
        @keyframes miniViolinBowIdle {
            0% { transform: translate(-4px, 1px) rotate(-3deg); }
            100% { transform: translate(4px, -1px) rotate(2deg); }
        }
        @keyframes miniViolinBowPlay {
            0% { transform: translate(-10px, 2px) rotate(-6deg); }
            50% { transform: translate(0px, 0px) rotate(-1deg); }
            100% { transform: translate(10px, -2px) rotate(3deg); }
        }

        .mini-violin-string { opacity: 0.78; }
        #acoustics-mini-pill.is-playing .mini-violin-string { animation: miniStringShimmer 0.16s ease-in-out infinite alternate; }
        @keyframes miniStringShimmer { 0% { opacity: 0.45; } 100% { opacity: 1; } }

        .mini-violin-spark {
            transform-box: fill-box;
            transform-origin: center center;
            opacity: 0.35;
            animation: miniSparkIdle 2.8s ease-in-out infinite alternate;
        }
        #acoustics-mini-pill.is-playing .mini-violin-spark { animation: miniSparkPlay 1.25s ease-in-out infinite; }
        @keyframes miniSparkIdle {
            0% { transform: scale(0.65) rotate(0deg); opacity: 0.2; }
            100% { transform: scale(1.0) rotate(45deg); opacity: 0.65; }
        }
        @keyframes miniSparkPlay {
            0% { transform: scale(0.55) rotate(0deg); opacity: 0.25; }
            50% { transform: scale(1.38) rotate(90deg); opacity: 1; }
            100% { transform: scale(0.55) rotate(180deg); opacity: 0.25; }
        }

        .mini-violin-wave {
            transform-box: fill-box;
            transform-origin: center center;
            opacity: 0;
        }
        #acoustics-mini-pill.is-playing .mini-violin-wave {
            animation: miniWaveRipple 1.75s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        #acoustics-mini-pill.is-playing .mini-violin-wave.wave-2 { animation-delay: 0.55s; }
        #acoustics-mini-pill.is-playing .mini-violin-wave.wave-3 { animation-delay: 1.05s; }
        @keyframes miniWaveRipple {
            0% { opacity: 0; transform: scale(0.84); }
            35% { opacity: 0.95; }
            100% { opacity: 0; transform: scale(1.24); }
        }

        .mini-violin-note { opacity: 0; font-family: var(--font-serif); pointer-events: none; }
        #acoustics-mini-pill.is-playing .mini-violin-note { animation: miniNoteDrift 2.4s ease-out infinite; }
        #acoustics-mini-pill.is-playing .mini-violin-note.n2 { animation-delay: 0.8s; }
        #acoustics-mini-pill.is-playing .mini-violin-note.n3 { animation-delay: 1.6s; }
        @keyframes miniNoteDrift {
            0% { opacity: 0; transform: translate(0px, 2px) scale(0.65); }
            25% { opacity: 0.95; }
            100% { opacity: 0; transform: translate(7px, -16px) scale(1.08); }
        }

        #acoustics-mini-pill.is-expanded {
            width: min(286px, calc(100vw - 24px));
            height: auto;
            padding: 10px 11px 9px 11px;
            border-radius: 12px;
            background:
                radial-gradient(circle at 12% 16%, rgba(0, 47, 167, 0.34) 0%, transparent 56%),
                radial-gradient(circle at 92% 92%, rgba(47, 107, 255, 0.16) 0%, transparent 52%),
                rgba(8, 10, 16, 0.92);
            backdrop-filter: blur(22px) saturate(165%);
            -webkit-backdrop-filter: blur(22px) saturate(165%);
            border: 1px solid rgba(98, 148, 255, 0.36);
            color: #f4f6fa;
            justify-content: flex-start;
            overflow: hidden;
        }
        #acoustics-mini-pill.is-expanded.is-playing { border-color: rgba(114, 164, 255, 0.62); }
        #acoustics-mini-pill.is-expanded::before {
            content: '';
            position: absolute;
            top: 0;
            left: 14px;
            right: 14px;
            height: 1px;
            background: linear-gradient(90deg, transparent, rgba(118, 168, 255, 0.85), transparent);
            pointer-events: none;
        }
        #acoustics-mini-pill.is-expanded .mini-note-fab { display: none; }

        .mini-expanded-wrap {
            display: none;
            width: 100%;
            flex-direction: column;
            gap: 8px;
            position: relative;
            z-index: 1;
        }
        #acoustics-mini-pill.is-expanded .mini-expanded-wrap { display: flex; }

        .mini-exp-top { display: flex; align-items: center; gap: 9px; width: 100%; }
        .mini-vinyl-disc {
            width: 40px;
            height: 40px;
            border-radius: 7px;
            background: rgba(0, 47, 167, 0.20);
            border: 1px solid rgba(114, 164, 255, 0.42);
            flex-shrink: 0;
            position: relative;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: none !important;
        }
        .mini-vinyl-disc::after {
            content: '';
            position: absolute;
            inset: 3px;
            border: 0.5px solid rgba(255, 255, 255, 0.16);
            border-radius: 4px;
            pointer-events: none;
        }
        .mini-vinyl-disc img { width: 100%; height: 100%; object-fit: cover; display: none; }
        .mini-vinyl-disc.has-img img { display: block; }
        .mini-vinyl-disc.has-img svg { display: none; }
        .mini-vinyl-disc svg { width: 24px; height: 24px; overflow: visible; }

        .mini-track-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .mini-track-name {
            font-family: var(--font-sans);
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: 0.4px;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            line-height: 1.25;
        }
        .mini-lyric-line {
            font-family: var(--font-serif);
            font-size: 8.5px;
            color: rgba(176, 206, 255, 0.86);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            line-height: 1.3;
        }
        .mini-top-ops { display: flex; align-items: center; gap: 4px; align-self: flex-start; flex-shrink: 0; }

        .mini-progress-track {
            width: 100%;
            height: 1.5px;
            background: rgba(255, 255, 255, 0.12);
            border-radius: 2px;
            overflow: hidden;
        }
        .mini-progress-fill {
            width: 0%;
            height: 100%;
            background: linear-gradient(90deg, #002FA7 0%, #5a94ff 70%, #b8d2ff 100%);
            transition: width 0.25s linear;
        }

        .mini-exp-bottom { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
        .mini-status-line {
            display: flex;
            align-items: center;
            gap: 5px;
            font-family: var(--font-typewriter);
            font-size: 7px;
            letter-spacing: 0.5px;
            color: rgba(255, 255, 255, 0.58);
            min-width: 0;
            flex: 1;
        }
        .mini-status-line #mini-status-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .mini-wave-bars { display: inline-flex; align-items: flex-end; gap: 1.5px; height: 9px; flex-shrink: 0; }
        .mini-wave-bars i {
            display: block;
            width: 1.5px;
            height: 3px;
            background: #5a94ff;
            border-radius: 1px;
            opacity: 0.68;
        }
        #acoustics-mini-pill.is-playing .mini-wave-bars i:nth-child(1) { animation: miniWavePulse 0.85s ease-in-out infinite; }
        #acoustics-mini-pill.is-playing .mini-wave-bars i:nth-child(2) { animation: miniWavePulse 0.65s ease-in-out 0.18s infinite; }
        #acoustics-mini-pill.is-playing .mini-wave-bars i:nth-child(3) { animation: miniWavePulse 0.98s ease-in-out 0.32s infinite; }
        #acoustics-mini-pill.is-playing .mini-wave-bars i:nth-child(4) { animation: miniWavePulse 0.76s ease-in-out 0.12s infinite; }
        @keyframes miniWavePulse { 0%, 100% { height: 2.5px; opacity: 0.42; } 50% { height: 9px; opacity: 1; } }

        .mini-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
        .mini-ctrl-btn {
            width: 24px;
            height: 24px;
            border-radius: 6px;
            border: 1px solid rgba(255, 255, 255, 0.16);
            background: rgba(255, 255, 255, 0.05);
            color: rgba(244, 246, 250, 0.88);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            padding: 0;
            box-shadow: none !important;
            transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
        }
        .mini-ctrl-btn:hover {
            border-color: rgba(114, 164, 255, 0.68);
            background: rgba(0, 47, 167, 0.30);
            color: #ffffff;
        }
        .mini-ctrl-btn.is-shared {
            background: rgba(0, 47, 167, 0.55);
            color: #ffffff;
            border-color: rgba(124, 174, 255, 0.72);
        }
        .mini-ctrl-btn.is-play-main {
            width: 28px;
            height: 24px;
            border-radius: 6px;
            background: #002FA7;
            border-color: rgba(130, 178, 255, 0.65);
            color: #ffffff;
        }
        .mini-ctrl-btn.is-play-main:hover { background: #1045cf; }
        .mini-ctrl-btn.is-ghost {
            width: 20px;
            height: 20px;
            border-radius: 5px;
            border-color: rgba(255, 255, 255, 0.12);
            background: rgba(255, 255, 255, 0.03);
            color: rgba(255, 255, 255, 0.62);
        }
        .mini-ctrl-btn.is-ghost:hover {
            color: #ffffff;
            border-color: rgba(255, 255, 255, 0.35);
            background: rgba(255, 255, 255, 0.12);
        }
        .mini-ctrl-btn svg {
            width: 11px;
            height: 11px;
            stroke: currentColor;
            stroke-width: 1.65;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
        }

        /* ================= 清响 // 五套主题配色系统 ================= */
        :root,
        html[data-acoustics-theme="blue-black"] {
            --ac-page-bg: radial-gradient(circle at 50% 42%, rgba(0, 47, 167, 0.22) 0%, rgba(0, 47, 167, 0.05) 38%, transparent 66%), #06070a;
            --ac-text: #ffffff;
            --ac-text-soft: rgba(255, 255, 255, 0.86);
            --ac-text-muted: rgba(255, 255, 255, 0.56);
            --ac-pill-bg: rgba(255, 255, 255, 0.06);
            --ac-pill-border: rgba(255, 255, 255, 0.18);
            --ac-pill-hover: rgba(255, 255, 255, 0.14);
            --ac-deck-bg: rgba(255, 255, 255, 0.05);
            --ac-deck-border: rgba(255, 255, 255, 0.14);
            --ac-accent: #002FA7;
            --ac-accent-hover: #0d3fc2;
            --ac-accent-bright: #5a94ff;
            --ac-accent-border: rgba(130, 174, 255, 0.58);
            --ac-accent-fg: #ffffff;
            --ac-track-bg: rgba(255, 255, 255, 0.18);
            --ac-thumb-border: #ffffff;
            --ac-sheet-bg: #080a0f;
            --ac-sheet-border: rgba(255, 255, 255, 0.15);
            --ac-row-bg: rgba(255, 255, 255, 0.035);
            --ac-row-border: rgba(255, 255, 255, 0.10);
            --ac-input-bg: rgba(255, 255, 255, 0.06);
            --ac-mini-bg: radial-gradient(circle at 12% 16%, rgba(0, 47, 167, 0.34) 0%, transparent 56%), radial-gradient(circle at 92% 92%, rgba(47, 107, 255, 0.16) 0%, transparent 52%), rgba(8, 10, 16, 0.92);
            --ac-mini-border: rgba(98, 148, 255, 0.42);
            --ac-mini-border-play: rgba(114, 164, 255, 0.68);
            --ac-mini-top-line: linear-gradient(90deg, transparent, rgba(118, 168, 255, 0.85), transparent);
            --ac-mini-lyric: rgba(176, 206, 255, 0.88);
            --ac-mini-progress: linear-gradient(90deg, #002FA7 0%, #5a94ff 70%, #b8d2ff 100%);
            --ac-mini-cover-bg: rgba(0, 47, 167, 0.22);
            --ac-violin-stroke: #4d85ff;
            --ac-violin-string: #a6c6ff;
            --ac-spark-fill: #ffffff;
        }
        html[data-acoustics-theme="blue-white"] {
            --ac-page-bg: radial-gradient(circle at 50% 42%, rgba(0, 47, 167, 0.10) 0%, rgba(0, 47, 167, 0.03) 40%, transparent 68%), #f5f7fb;
            --ac-text: #111827;
            --ac-text-soft: rgba(17, 24, 39, 0.86);
            --ac-text-muted: rgba(30, 41, 59, 0.56);
            --ac-pill-bg: rgba(255, 255, 255, 0.78);
            --ac-pill-border: rgba(0, 47, 167, 0.20);
            --ac-pill-hover: rgba(0, 47, 167, 0.08);
            --ac-deck-bg: rgba(255, 255, 255, 0.82);
            --ac-deck-border: rgba(0, 47, 167, 0.18);
            --ac-accent: #002FA7;
            --ac-accent-hover: #0d3fc2;
            --ac-accent-bright: #1b56e8;
            --ac-accent-border: rgba(0, 47, 167, 0.42);
            --ac-accent-fg: #ffffff;
            --ac-track-bg: rgba(0, 47, 167, 0.16);
            --ac-thumb-border: #ffffff;
            --ac-sheet-bg: #f8faff;
            --ac-sheet-border: rgba(0, 47, 167, 0.18);
            --ac-row-bg: rgba(0, 47, 167, 0.04);
            --ac-row-border: rgba(0, 47, 167, 0.12);
            --ac-input-bg: #ffffff;
            --ac-mini-bg: radial-gradient(circle at 12% 16%, rgba(0, 47, 167, 0.12) 0%, transparent 56%), rgba(248, 250, 255, 0.94);
            --ac-mini-border: rgba(0, 47, 167, 0.30);
            --ac-mini-border-play: rgba(0, 47, 167, 0.58);
            --ac-mini-top-line: linear-gradient(90deg, transparent, rgba(0, 47, 167, 0.55), transparent);
            --ac-mini-lyric: #002FA7;
            --ac-mini-progress: linear-gradient(90deg, #002FA7 0%, #3b78ff 100%);
            --ac-mini-cover-bg: rgba(0, 47, 167, 0.09);
            --ac-violin-stroke: #1f5eff;
            --ac-violin-string: #9cc0ff;
            --ac-spark-fill: #ffffff;
        }
        html[data-acoustics-theme="red-black"] {
            --ac-page-bg: radial-gradient(circle at 50% 42%, rgba(168, 22, 34, 0.25) 0%, rgba(168, 22, 34, 0.06) 38%, transparent 66%), #080607;
            --ac-text: #fcf5f6;
            --ac-text-soft: rgba(252, 245, 246, 0.88);
            --ac-text-muted: rgba(245, 224, 227, 0.56);
            --ac-pill-bg: rgba(255, 255, 255, 0.06);
            --ac-pill-border: rgba(232, 92, 102, 0.24);
            --ac-pill-hover: rgba(168, 22, 34, 0.22);
            --ac-deck-bg: rgba(255, 255, 255, 0.045);
            --ac-deck-border: rgba(232, 92, 102, 0.20);
            --ac-accent: #9e1b24;
            --ac-accent-hover: #be2430;
            --ac-accent-bright: #e04f5a;
            --ac-accent-border: rgba(240, 118, 128, 0.56);
            --ac-accent-fg: #ffffff;
            --ac-track-bg: rgba(255, 255, 255, 0.18);
            --ac-thumb-border: #ffffff;
            --ac-sheet-bg: #0c0809;
            --ac-sheet-border: rgba(232, 92, 102, 0.20);
            --ac-row-bg: rgba(255, 255, 255, 0.035);
            --ac-row-border: rgba(232, 92, 102, 0.14);
            --ac-input-bg: rgba(255, 255, 255, 0.06);
            --ac-mini-bg: radial-gradient(circle at 12% 16%, rgba(168, 22, 34, 0.36) 0%, transparent 56%), radial-gradient(circle at 92% 92%, rgba(224, 79, 90, 0.16) 0%, transparent 52%), rgba(13, 8, 9, 0.93);
            --ac-mini-border: rgba(224, 79, 90, 0.40);
            --ac-mini-border-play: rgba(240, 110, 120, 0.68);
            --ac-mini-top-line: linear-gradient(90deg, transparent, rgba(240, 112, 122, 0.85), transparent);
            --ac-mini-lyric: rgba(255, 184, 190, 0.88);
            --ac-mini-progress: linear-gradient(90deg, #9e1b24 0%, #e04f5a 70%, #ffc2c7 100%);
            --ac-mini-cover-bg: rgba(168, 22, 34, 0.24);
            --ac-violin-stroke: #d9414d;
            --ac-violin-string: #f5a6ad;
            --ac-spark-fill: #ffffff;
        }
        html[data-acoustics-theme="red-white"] {
            --ac-page-bg: radial-gradient(circle at 50% 42%, rgba(166, 34, 43, 0.10) 0%, rgba(166, 34, 43, 0.03) 40%, transparent 68%), #faf6f4;
            --ac-text: #221416;
            --ac-text-soft: rgba(34, 20, 22, 0.86);
            --ac-text-muted: rgba(74, 48, 52, 0.58);
            --ac-pill-bg: rgba(255, 255, 255, 0.80);
            --ac-pill-border: rgba(166, 34, 43, 0.22);
            --ac-pill-hover: rgba(166, 34, 43, 0.08);
            --ac-deck-bg: rgba(255, 255, 255, 0.84);
            --ac-deck-border: rgba(166, 34, 43, 0.18);
            --ac-accent: #a6222b;
            --ac-accent-hover: #c22d37;
            --ac-accent-bright: #cc3a44;
            --ac-accent-border: rgba(166, 34, 43, 0.42);
            --ac-accent-fg: #ffffff;
            --ac-track-bg: rgba(166, 34, 43, 0.16);
            --ac-thumb-border: #ffffff;
            --ac-sheet-bg: #fcf9f7;
            --ac-sheet-border: rgba(166, 34, 43, 0.20);
            --ac-row-bg: rgba(166, 34, 43, 0.04);
            --ac-row-border: rgba(166, 34, 43, 0.12);
            --ac-input-bg: #ffffff;
            --ac-mini-bg: radial-gradient(circle at 12% 16%, rgba(166, 34, 43, 0.12) 0%, transparent 56%), rgba(252, 249, 247, 0.94);
            --ac-mini-border: rgba(166, 34, 43, 0.30);
            --ac-mini-border-play: rgba(166, 34, 43, 0.58);
            --ac-mini-top-line: linear-gradient(90deg, transparent, rgba(166, 34, 43, 0.55), transparent);
            --ac-mini-lyric: #a6222b;
            --ac-mini-progress: linear-gradient(90deg, #a6222b 0%, #dc555f 100%);
            --ac-mini-cover-bg: rgba(166, 34, 43, 0.09);
            --ac-violin-stroke: #d93845;
            --ac-violin-string: #ffaab2;
            --ac-spark-fill: #ffffff;
        }
        html[data-acoustics-theme="mono-black"] {
            --ac-page-bg: radial-gradient(circle at 50% 42%, rgba(226, 232, 242, 0.11) 0%, rgba(226, 232, 242, 0.03) 38%, transparent 66%), #060709;
            --ac-text: #f4f6f9;
            --ac-text-soft: rgba(244, 246, 249, 0.88);
            --ac-text-muted: rgba(210, 216, 226, 0.55);
            --ac-pill-bg: rgba(255, 255, 255, 0.06);
            --ac-pill-border: rgba(255, 255, 255, 0.20);
            --ac-pill-hover: rgba(255, 255, 255, 0.14);
            --ac-deck-bg: rgba(255, 255, 255, 0.045);
            --ac-deck-border: rgba(255, 255, 255, 0.16);
            --ac-accent: #eef1f6;
            --ac-accent-hover: #ffffff;
            --ac-accent-bright: #d4dce8;
            --ac-accent-border: rgba(255, 255, 255, 0.55);
            --ac-accent-fg: #090b0f;
            --ac-track-bg: rgba(255, 255, 255, 0.18);
            --ac-thumb-border: #090b0f;
            --ac-sheet-bg: #0a0b0e;
            --ac-sheet-border: rgba(255, 255, 255, 0.16);
            --ac-row-bg: rgba(255, 255, 255, 0.04);
            --ac-row-border: rgba(255, 255, 255, 0.12);
            --ac-input-bg: rgba(255, 255, 255, 0.06);
            --ac-mini-bg: radial-gradient(circle at 12% 16%, rgba(255, 255, 255, 0.14) 0%, transparent 56%), rgba(10, 11, 14, 0.93);
            --ac-mini-border: rgba(255, 255, 255, 0.28);
            --ac-mini-border-play: rgba(255, 255, 255, 0.58);
            --ac-mini-top-line: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.72), transparent);
            --ac-mini-lyric: rgba(232, 236, 242, 0.84);
            --ac-mini-progress: linear-gradient(90deg, #8b94a3 0%, #ffffff 100%);
            --ac-mini-cover-bg: rgba(255, 255, 255, 0.08);
            --ac-violin-stroke: #cfd6e2;
            --ac-violin-string: #ffffff;
            --ac-spark-fill: #ffffff;
        }

        #view-acoustics { background: var(--ac-page-bg) !important; }
        #view-acoustics .acoustics-pill-btn,
        #view-acoustics .acoustics-account-chip,
        #view-acoustics .acoustics-together-pill {
            background: var(--ac-pill-bg) !important;
            border-color: var(--ac-pill-border) !important;
            color: var(--ac-text) !important;
        }
        #view-acoustics .acoustics-pill-btn:hover,
        #view-acoustics .acoustics-account-chip:hover {
            background: var(--ac-pill-hover) !important;
            border-color: var(--ac-accent-border) !important;
        }
        #view-acoustics .acoustics-together-pill.is-shared {
            background: var(--ac-accent) !important;
            border-color: var(--ac-accent-border) !important;
            color: var(--ac-accent-fg) !important;
        }
        #view-acoustics .acoustics-together-pill.is-shared .acoustics-together-dot {
            background: var(--ac-accent-fg) !important;
        }
        #view-acoustics .acoustics-account-avatar svg { stroke: var(--ac-text-soft) !important; }
        #view-acoustics .acoustics-lyric-now,
        #view-acoustics .acoustics-track-title { color: var(--ac-text) !important; }
        #view-acoustics .acoustics-lyric-next,
        #view-acoustics .acoustics-track-artist,
        #view-acoustics .acoustics-time-label { color: var(--ac-text-muted) !important; }
        #view-acoustics .acoustics-deck {
            background: var(--ac-deck-bg) !important;
            border-color: var(--ac-deck-border) !important;
        }
        #view-acoustics .acoustics-track-cover {
            background: var(--ac-mini-cover-bg) !important;
            border-color: var(--ac-pill-border) !important;
        }
        #view-acoustics .acoustics-track-cover svg { stroke: var(--ac-accent-bright) !important; }
        #view-acoustics .acoustics-seek-slider { background: var(--ac-track-bg) !important; }
        #view-acoustics .acoustics-seek-slider::-webkit-slider-thumb {
            background: var(--ac-accent-bright) !important;
            border-color: var(--ac-thumb-border) !important;
        }
        #view-acoustics .acoustics-icon-btn { color: var(--ac-text-soft) !important; }
        #view-acoustics .acoustics-icon-btn:hover {
            background: var(--ac-pill-hover) !important;
            border-color: var(--ac-pill-border) !important;
            color: var(--ac-text) !important;
        }
        #view-acoustics .acoustics-play-btn {
            background: var(--ac-accent) !important;
            border-color: var(--ac-accent-border) !important;
            color: var(--ac-accent-fg) !important;
        }
        #view-acoustics .acoustics-play-btn:hover { background: var(--ac-accent-hover) !important; }

        #view-acoustics .violin-svg [stroke]:not([stroke="none"]):not([stroke^="url("]) { stroke: var(--ac-violin-stroke) !important; }
        #view-acoustics .violin-svg .violin-string-line { stroke: var(--ac-violin-string) !important; }
        #acoustics-mini-pill .mini-violin-svg [stroke]:not([stroke="none"]):not([stroke^="url("]) { stroke: var(--ac-violin-stroke) !important; }
        #acoustics-mini-pill .mini-violin-svg .mini-violin-string { stroke: var(--ac-violin-string) !important; }
        #acoustics-mini-pill .mini-violin-svg .mini-violin-spark {
            fill: var(--ac-spark-fill) !important;
            stroke: var(--ac-violin-stroke) !important;
            stroke-width: 0.78px;
        }
        #acoustics-mini-pill .mini-violin-svg .mini-violin-note { fill: var(--ac-violin-stroke) !important; }
        #acoustics-mini-pill .mini-vinyl-disc svg [stroke]:not([stroke="none"]) { stroke: var(--ac-violin-stroke) !important; }

        #acoustics-mini-pill.is-expanded {
            background: var(--ac-mini-bg) !important;
            border-color: var(--ac-mini-border) !important;
            color: var(--ac-text) !important;
        }
        #acoustics-mini-pill.is-expanded.is-playing { border-color: var(--ac-mini-border-play) !important; }
        #acoustics-mini-pill.is-expanded::before { background: var(--ac-mini-top-line) !important; }
        #acoustics-mini-pill .mini-vinyl-disc {
            background: var(--ac-mini-cover-bg) !important;
            border-color: var(--ac-mini-border) !important;
        }
        #acoustics-mini-pill .mini-track-name { color: var(--ac-text) !important; }
        #acoustics-mini-pill .mini-lyric-line { color: var(--ac-mini-lyric) !important; }
        #acoustics-mini-pill .mini-status-line { color: var(--ac-text-muted) !important; }
        #acoustics-mini-pill .mini-wave-bars i { background: var(--ac-accent-bright) !important; }
        #acoustics-mini-pill .mini-progress-track { background: var(--ac-track-bg) !important; }
        #acoustics-mini-pill .mini-progress-fill { background: var(--ac-mini-progress) !important; }
        #acoustics-mini-pill .mini-ctrl-btn {
            background: var(--ac-pill-bg) !important;
            border-color: var(--ac-pill-border) !important;
            color: var(--ac-text-soft) !important;
        }
        #acoustics-mini-pill .mini-ctrl-btn:hover {
            background: var(--ac-pill-hover) !important;
            border-color: var(--ac-accent-border) !important;
            color: var(--ac-text) !important;
        }
        #acoustics-mini-pill .mini-ctrl-btn.is-shared,
        #acoustics-mini-pill .mini-ctrl-btn.is-play-main {
            background: var(--ac-accent) !important;
            border-color: var(--ac-accent-border) !important;
            color: var(--ac-accent-fg) !important;
        }
        #acoustics-mini-pill .mini-ctrl-btn.is-play-main:hover { background: var(--ac-accent-hover) !important; }

        #acoustics-drawer-overlay { --ink: var(--ac-text); --ink-muted: var(--ac-text-muted); }
        #acoustics-drawer-overlay .acoustics-drawer-sheet {
            background: var(--ac-sheet-bg) !important;
            border-color: var(--ac-sheet-border) !important;
            color: var(--ac-text) !important;
        }
        #acoustics-drawer-overlay .acoustics-drawer-sheet > div:first-child { border-bottom-color: var(--ac-row-border) !important; }
        #acoustics-drawer-overlay .btn-sub-action {
            background: var(--ac-pill-bg) !important;
            border-color: var(--ac-pill-border) !important;
            color: var(--ac-text) !important;
        }
        #acoustics-drawer-overlay .memory-modal-close { color: var(--ac-text-muted) !important; }
        #acoustics-drawer-overlay .memory-mode-segment {
            background: var(--ac-row-bg) !important;
            border-color: var(--ac-row-border) !important;
        }
        #acoustics-drawer-overlay .memory-mode-btn { color: var(--ac-text-muted) !important; }
        #acoustics-drawer-overlay .memory-mode-btn.active {
            background: var(--ac-accent) !important;
            border-color: var(--ac-accent-border) !important;
            color: var(--ac-accent-fg) !important;
        }
        #acoustics-drawer-overlay .acoustics-playlist-card,
        #acoustics-drawer-overlay .acoustics-song-row {
            background: var(--ac-row-bg) !important;
            border-color: var(--ac-row-border) !important;
            color: var(--ac-text) !important;
        }
        #acoustics-drawer-overlay .song-sub { color: var(--ac-text-muted) !important; }
        #acoustics-drawer-overlay .acoustics-song-row.is-current {
            background: var(--ac-accent) !important;
            border-color: var(--ac-accent-border) !important;
            color: var(--ac-accent-fg) !important;
        }
        #acoustics-drawer-overlay .acoustics-song-row.is-current .song-sub {
            color: var(--ac-accent-fg) !important;
            opacity: 0.78;
        }

        #netease-login-modal { --ink: var(--ac-text); --ink-muted: var(--ac-text-muted); }
        #netease-login-modal .memory-modal-sheet {
            background: var(--ac-sheet-bg) !important;
            border: 1px solid var(--ac-sheet-border) !important;
            color: var(--ac-text) !important;
        }
        #netease-login-modal .memory-modal-head { border-bottom-color: var(--ac-row-border) !important; }
        #netease-login-modal .memory-modal-close,
        #netease-login-modal .editor-label { color: var(--ac-text-muted) !important; }
        #netease-login-modal .editor-input {
            background: var(--ac-input-bg) !important;
            border: 1px solid var(--ac-pill-border) !important;
            color: var(--ac-text) !important;
        }
        #netease-login-modal .setting-btn,
        #netease-login-modal .editor-primary-btn,
        #netease-login-modal .primary-glass-btn {
            background: var(--ac-accent) !important;
            border: 1px solid var(--ac-accent-border) !important;
            color: var(--ac-accent-fg) !important;
        }
        #netease-login-modal #netease-logged-in-box {
            background: var(--ac-row-bg) !important;
            border: 1px solid var(--ac-row-border) !important;
        }
        #netease-login-modal .netease-qr-frame { border-color: var(--ac-accent-border) !important; }

        .acoustics-theme-section {
            margin-top: 4px;
            padding-top: 10px;
            border-top: 1px dashed var(--ac-row-border);
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .acoustics-theme-grid {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 6px;
        }
        .acoustics-theme-chip {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 5px;
            padding: 7px 4px 6px 4px;
            border-radius: 8px;
            background: var(--ac-row-bg);
            border: 1px solid var(--ac-row-border);
            color: var(--ac-text-muted);
            font-family: var(--font-sans);
            font-size: 7.5px;
            font-weight: 600;
            letter-spacing: 0.4px;
            cursor: pointer;
            transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease, transform 0.18s ease;
        }
        .acoustics-theme-chip:hover {
            border-color: var(--ac-accent-border);
            color: var(--ac-text);
            transform: translateY(-1px);
        }
        .acoustics-theme-chip.active {
            border-color: var(--ac-accent-bright);
            background: var(--ac-pill-hover);
            color: var(--ac-text);
        }
        .acoustics-swatch-split {
            width: 24px;
            height: 12px;
            border-radius: 3px;
            border: 1px solid rgba(128, 128, 128, 0.35);
            overflow: hidden;
            display: flex;
        }
        .acoustics-swatch-split i { flex: 1; display: block; height: 100%; }
    `;

    if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
        window.DossierBus.mountStyle('dossier-acoustics-style', ACOUSTICS_CSS);
    } else {
        const st = document.createElement('style');
        st.id = 'dossier-acoustics-style';
        st.textContent = ACOUSTICS_CSS;
        document.head.appendChild(st);
    }

    // ================= 2. 挂载音乐厅 / 歌单匣 / 扫码窗 / 悬浮小提琴 DOM =================
    const ACOUSTICS_HTML = `
    <div id="view-acoustics">
        <canvas id="acoustics-notes-canvas"></canvas>
        <audio id="acoustics-audio-el" preload="metadata"></audio>
        <input type="file" id="acoustics-local-picker" accept="audio/*" multiple style="display:none;" onchange="handleAcousticsLocalAudioUpload(event)">

        <div class="acoustics-shell">
            <header class="acoustics-top-bar">
                <button type="button" class="acoustics-pill-btn" onclick="closeAcousticsChamber()">
                    <svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                    <span>归室</span>
                </button>

                <button type="button" class="acoustics-together-pill is-shared" id="acoustics-together-btn" onclick="toggleListenTogetherMode()" title="开启后对方会同步知道您正在听的曲目与歌词内容">
                    <span class="acoustics-together-dot"></span>
                    <span id="acoustics-together-label">一起听歌 · 已开启</span>
                </button>

                <button type="button" class="acoustics-account-chip" onclick="openNeteaseLoginModal()" title="网易云账号扫码与歌单">
                    <div class="acoustics-account-avatar" id="acoustics-user-avatar">
                        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>
                        <img id="acoustics-user-avatar-img" src="" alt="User">
                    </div>
                    <span class="acoustics-account-name" id="acoustics-user-name">扫码登录</span>
                </button>
            </header>

            <main class="violin-hero-stage">
                <div class="violin-aura-halo">
                    <svg class="violin-svg" viewBox="0 0 280 340" xmlns="http://www.w3.org/2000/svg">
                        <defs>
                            <linearGradient id="kleinLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stop-color="#5a8fff"/>
                                <stop offset="45%" stop-color="#0038d1"/>
                                <stop offset="100%" stop-color="#2a66ff"/>
                            </linearGradient>
                            <linearGradient id="kleinSubtleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                                <stop offset="0%" stop-color="#709eff" stop-opacity="0.78"/>
                                <stop offset="50%" stop-color="#002FA7" stop-opacity="0.92"/>
                                <stop offset="100%" stop-color="#3b78ff" stop-opacity="0.58"/>
                            </linearGradient>
                            <linearGradient id="bowStickGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stop-color="#4d85ff" stop-opacity="0.65"/>
                                <stop offset="50%" stop-color="#8bb3ff" stop-opacity="1"/>
                                <stop offset="100%" stop-color="#0038d1" stop-opacity="0.85"/>
                            </linearGradient>
                            <path id="strad-body-contour"
                                  d="M 140 110
                                     C 116 110, 98 123, 98 145
                                     C 98 157, 104 164, 100 168
                                     C 110 172, 113 180, 113 188
                                     C 113 196, 108 203, 95 207
                                     C 99 211, 86 221, 86 242
                                     C 86 269, 108 286, 140 286
                                     C 172 286, 194 269, 194 242
                                     C 194 221, 181 211, 185 207
                                     C 172 203, 167 196, 167 188
                                     C 167 180, 170 172, 180 168
                                     C 176 164, 182 157, 182 145
                                     C 182 123, 164 110, 140 110 Z"/>
                        </defs>

                        <g transform="translate(140 172) rotate(45) scale(1.46) translate(-140 -172)">
                            <use href="#strad-body-contour" fill="none" stroke="url(#kleinLineGrad)" stroke-width="1.15"/>
                            <g transform="translate(140 198) scale(0.955 0.964) translate(-140 -198)">
                                <use href="#strad-body-contour" fill="none" stroke="url(#kleinSubtleGrad)" stroke-width="0.55"/>
                            </g>
                            <g transform="translate(140 198) scale(0.86 0.89) translate(-140 -198)">
                                <use href="#strad-body-contour" fill="none" stroke="#2f6bff" stroke-width="0.4" opacity="0.28"/>
                            </g>
                            <line x1="140" y1="112" x2="140" y2="284" stroke="#3b78ff" stroke-width="0.35" opacity="0.24"/>

                            <path d="M 135.2 110.5 L 136.6 64 L 143.4 64 L 144.8 110.5" fill="none" stroke="#2f6bff" stroke-width="0.8"/>
                            <path d="M 136.6 64 L 135.8 39 L 144.2 39 L 143.4 64" fill="none" stroke="#4d85ff" stroke-width="0.72"/>
                            <line x1="138.2" y1="42" x2="138.2" y2="62" stroke="#1f5eff" stroke-width="0.4" opacity="0.65"/>
                            <line x1="141.8" y1="42" x2="141.8" y2="62" stroke="#1f5eff" stroke-width="0.4" opacity="0.65"/>
                            <path d="M 135.8 39 C 133.5 32, 134.5 23.5, 140 23.5 C 145.5 23.5, 146.8 31, 143.2 35 C 140.5 37.8, 136.8 35.8, 137.4 32 C 137.8 29.2, 141.2 28.5, 141.8 31"
                                  fill="none" stroke="#6396ff" stroke-width="0.85" stroke-linecap="round"/>

                            <path d="M 124.5 45 L 136 45 M 124.5 43.4 L 128.5 44.3 L 128.5 45.7 L 124.5 46.6 Z" fill="none" stroke="#3b78ff" stroke-width="0.62" stroke-linejoin="round"/>
                            <path d="M 124.5 55 L 136.3 55 M 124.5 53.4 L 128.5 54.3 L 128.5 55.7 L 124.5 56.6 Z" fill="none" stroke="#3b78ff" stroke-width="0.62" stroke-linejoin="round"/>
                            <path d="M 155.5 42 L 144 42 M 155.5 40.4 L 151.5 41.3 L 151.5 42.7 L 155.5 43.6 Z" fill="none" stroke="#3b78ff" stroke-width="0.62" stroke-linejoin="round"/>
                            <path d="M 155.5 52 L 143.7 52 M 155.5 50.4 L 151.5 51.3 L 151.5 52.7 L 155.5 53.6 Z" fill="none" stroke="#3b78ff" stroke-width="0.62" stroke-linejoin="round"/>

                            <path d="M 136.8 64 L 143.2 64 L 146.5 186 Q 140 189.2 133.5 186 Z" fill="none" stroke="#4d85ff" stroke-width="0.72"/>
                            <line x1="136.5" y1="64" x2="143.5" y2="64" stroke="#8bb3ff" stroke-width="0.9"/>

                            <path d="M 124.2 177.5 C 122 175.5, 119.5 178.5, 120.8 184 C 122.4 191, 121.6 205, 118.2 213 C 116.8 216.2, 113.8 216.5, 112.8 213.6"
                                  fill="none" stroke="#4d85ff" stroke-width="0.88" stroke-linecap="round"/>
                            <line x1="119.2" y1="197.5" x2="122.8" y2="196.8" stroke="#4d85ff" stroke-width="0.55"/>

                            <path d="M 155.8 177.5 C 158 175.5, 160.5 178.5, 159.2 184 C 157.6 191, 158.4 205, 161.8 213 C 163.2 216.2, 166.2 216.5, 167.2 213.6"
                                  fill="none" stroke="#4d85ff" stroke-width="0.88" stroke-linecap="round"/>
                            <line x1="157.2" y1="196.8" x2="160.8" y2="197.5" stroke="#4d85ff" stroke-width="0.55"/>

                            <path d="M 128.5 203.5 Q 140 199.5 151.5 203.5 L 150.2 208.5 L 144.8 208.5 Q 140 205.5 135.2 208.5 L 129.8 208.5 Z"
                                  fill="none" stroke="#7aa7ff" stroke-width="0.72" stroke-linejoin="round"/>
                            <path d="M 136.5 203.8 Q 140 202.2 143.5 203.8" fill="none" stroke="#4d85ff" stroke-width="0.45"/>

                            <path d="M 101 247 C 93 256, 100 274, 123 277.5 C 130.5 278.5, 134 272.5, 131.5 265 C 127.5 255.5, 111.5 243.5, 101 247 Z"
                                  fill="none" stroke="#2a66ff" stroke-width="0.68"/>
                            <path d="M 104 250.5 C 98 257.5, 103.5 271.5, 121.5 274.2" fill="none" stroke="#2a66ff" stroke-width="0.4" opacity="0.52"/>

                            <path d="M 133.2 232 L 146.8 232 L 143.4 279 L 136.6 279 Z" fill="none" stroke="#3b78ff" stroke-width="0.72" stroke-linejoin="round"/>
                            <line x1="140" y1="232" x2="140" y2="279" stroke="#2f6bff" stroke-width="0.42" opacity="0.6"/>
                            <line x1="135.5" y1="286" x2="144.5" y2="286" stroke="#5a8fff" stroke-width="0.85"/>
                            <line x1="138.2" y1="279" x2="138.2" y2="286" stroke="#2f6bff" stroke-width="0.45"/>
                            <line x1="141.8" y1="279" x2="141.8" y2="286" stroke="#2f6bff" stroke-width="0.45"/>

                            <line class="violin-string-line" x1="137.6" y1="64" x2="135.4" y2="232" stroke="#6e9eff" stroke-width="0.45"/>
                            <line class="violin-string-line" x1="139.2" y1="64" x2="138.5" y2="232" stroke="#a6c6ff" stroke-width="0.5"/>
                            <line class="violin-string-line" x1="140.8" y1="64" x2="141.5" y2="232" stroke="#a6c6ff" stroke-width="0.5"/>
                            <line class="violin-string-line" x1="142.4" y1="64" x2="144.6" y2="232" stroke="#6e9eff" stroke-width="0.45"/>

                            <g class="violin-bow-group">
                                <line x1="6" y1="196.5" x2="274" y2="196.5" stroke="#8bb3ff" stroke-width="0.5"/>
                                <path d="M 4 193.8 Q 140 188.6 276 193.2" fill="none" stroke="url(#bowStickGrad)" stroke-width="0.95" stroke-linecap="round"/>
                                <path d="M 8 193.6 L 23 193.4 L 22 196.5 L 8 196.5 Z" fill="none" stroke="#4d85ff" stroke-width="0.6"/>
                                <path d="M 274 196.5 L 276.8 193.2 L 272 193.2" fill="none" stroke="#8bb3ff" stroke-width="0.68" stroke-linejoin="round"/>
                            </g>
                        </g>
                    </svg>
                </div>

                <div class="acoustics-lyric-stage">
                    <div class="acoustics-lyric-now" id="acoustics-lyric-now">弦月清辉 · 静候启音</div>
                    <div class="acoustics-lyric-next" id="acoustics-lyric-next">点击右上角扫码登录网易云，或轻触右下歌单匣</div>
                </div>
            </main>

            <footer class="acoustics-deck">
                <div class="acoustics-track-head">
                    <div class="acoustics-track-meta">
                        <div class="acoustics-track-title" id="acoustics-track-title">尚未选取曲目</div>
                        <div class="acoustics-track-artist" id="acoustics-track-artist">松风清响 // 静候佳音</div>
                    </div>
                    <div class="acoustics-track-cover" id="acoustics-track-cover">
                        <svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                        <img id="acoustics-track-cover-img" src="" alt="Cover">
                    </div>
                </div>

                <div class="acoustics-progress-row">
                    <span class="acoustics-time-label" id="acoustics-time-cur">00:00</span>
                    <input type="range" class="acoustics-seek-slider" id="acoustics-seek-bar" min="0" max="100" value="0" oninput="seekAcousticsProgress(this.value)">
                    <span class="acoustics-time-label right" id="acoustics-time-dur">00:00</span>
                </div>

                <div class="acoustics-controls-row">
                    <button type="button" class="acoustics-icon-btn" id="acoustics-mode-btn" onclick="cycleAcousticsPlayMode()" title="播放模式">
                        <svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                    </button>
                    <button type="button" class="acoustics-icon-btn" onclick="playPrevAcousticsTrack()" title="上一曲">
                        <svg viewBox="0 0 24 24"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>
                    </button>
                    <button type="button" class="acoustics-play-btn" id="acoustics-play-btn" onclick="toggleAcousticsPlay()" title="播放 / 暂停">
                        <svg id="acoustics-play-icon" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                    </button>
                    <button type="button" class="acoustics-icon-btn" onclick="playNextAcousticsTrack()" title="下一曲">
                        <svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
                    </button>
                    <button type="button" class="acoustics-icon-btn" onclick="openAcousticsDrawer()" title="歌单匣与曲目">
                        <svg viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                    </button>
                </div>
            </footer>
        </div>
    </div>

    <div class="acoustics-drawer-overlay" id="acoustics-drawer-overlay" onclick="if(event.target === this) closeAcousticsDrawer()">
        <div class="acoustics-drawer-sheet">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(0,0,0,0.06); padding-bottom:8px;">
                <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;" id="acoustics-drawer-title">松风歌单匣 // PLAYLISTS</span>
                <div style="display:flex; gap:6px; align-items:center;">
                    <button type="button" class="btn-sub-action" style="padding:3px 8px; font-size:7.5px;" onclick="document.getElementById('acoustics-local-picker').click()">+ 导入本地音频</button>
                    <button type="button" class="memory-modal-close" onclick="closeAcousticsDrawer()">✕</button>
                </div>
            </div>

            <div class="memory-mode-segment">
                <button type="button" class="memory-mode-btn active" id="ac-tab-playlists" onclick="switchAcousticsDrawerTab('playlists')">网易云歌单</button>
                <button type="button" class="memory-mode-btn" id="ac-tab-tracks" onclick="switchAcousticsDrawerTab('tracks')">当前曲目 (<span id="ac-track-count">0</span>)</button>
            </div>

            <div class="acoustics-list-scroll" id="acoustics-playlists-host">
                <div style="text-align:center; padding:32px 10px; font-family:var(--font-typewriter); font-size:8.5px; color:var(--ink-muted); line-height:1.8;">
                    尚未登入网易云账号<br>轻触右上角扫码即可同步您的私人歌单
                </div>
            </div>

            <div class="acoustics-list-scroll" id="acoustics-tracks-host" style="display:none;"></div>
        </div>
    </div>

    <div class="memory-modal-overlay" id="netease-login-modal" onclick="if(event.target === this) closeNeteaseLoginModal()">
        <div class="memory-modal-sheet">
            <div class="memory-modal-head">
                <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;">网易云连弦 // NETEASE LOGIN</span>
                <button type="button" class="memory-modal-close" onclick="closeNeteaseLoginModal()">✕</button>
            </div>

            <div class="editor-field">
                <label class="editor-label">API NODE / 网易云接口服务地址 (NeteaseCloudMusicApi)</label>
                <div class="input-action-bar">
                    <input type="text" class="editor-input" id="netease-api-base" style="flex:1;" placeholder="留空即用默认内置节点，或填自定义地址">
                    <button type="button" class="setting-btn" onclick="saveNeteaseApiBaseAndRefresh()">保存</button>
                </div>
                <span style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted); line-height:1.5;">
                    已内置默认连接节点，留空即可直接扫码；如需切换为自己的 NeteaseCloudMusicApi 节点，填写后点保存即可生效。
                </span>
            </div>

            <div id="netease-logged-in-box" style="display:none; flex-direction:column; gap:10px; padding:10px; border-radius:10px; background:rgba(255,255,255,0.62); border:1px solid rgba(0,0,0,0.06);">
                <div style="display:flex; align-items:center; gap:10px;">
                    <img id="netease-profile-img" src="" style="width:42px; height:42px; border-radius:50%; object-fit:cover; border:1px solid rgba(255,255,255,0.9);">
                    <div style="min-width:0; flex:1;">
                        <div style="font-family:var(--font-sans); font-size:11px; font-weight:700;" id="netease-profile-nick">--</div>
                        <div style="font-family:var(--font-typewriter); font-size:7.5px; color:var(--ink-muted);" id="netease-profile-uid">UID // --</div>
                    </div>
                </div>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="primary-glass-btn" style="flex:1;" onclick="fetchNeteaseUserPlaylists(true)">刷新我的歌单</button>
                    <button type="button" class="editor-delete-btn" onclick="logoutNeteaseAccount()">退出登录</button>
                </div>
            </div>

            <div id="netease-qr-box" style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                <div class="netease-qr-frame" id="netease-qr-frame">
                    <span class="qr-placeholder">留空即用默认节点<br>点击下方获取网易云二维码</span>
                    <img id="netease-qr-img" src="" alt="Netease QR">
                </div>
                <div id="netease-qr-status" style="font-family:var(--font-typewriter); font-size:8px; color:var(--ink-muted); text-align:center;">
                    请使用网易云音乐 App 扫一扫
                </div>
                <button type="button" class="editor-primary-btn" style="width:100%;" id="btn-gen-netease-qr" onclick="startNeteaseQrLogin()">生成 / 刷新扫码二维码</button>
            </div>

            <div class="acoustics-theme-section">
                <span class="editor-label">PALETTE / 清响配色（同步音乐主页与悬浮小提琴）</span>
                <div class="acoustics-theme-grid" id="acoustics-theme-grid">
                    <button type="button" class="acoustics-theme-chip active" data-ac-theme="blue-black" onclick="setAcousticsTheme('blue-black')">
                        <span class="acoustics-swatch-split"><i style="background:#002FA7;"></i><i style="background:#0a0c12;"></i></span>
                        <span>蓝黑</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="blue-white" onclick="setAcousticsTheme('blue-white')">
                        <span class="acoustics-swatch-split"><i style="background:#002FA7;"></i><i style="background:#f5f7fb;"></i></span>
                        <span>蓝白</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="red-black" onclick="setAcousticsTheme('red-black')">
                        <span class="acoustics-swatch-split"><i style="background:#a81622;"></i><i style="background:#0c0809;"></i></span>
                        <span>红黑</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="red-white" onclick="setAcousticsTheme('red-white')">
                        <span class="acoustics-swatch-split"><i style="background:#a6222b;"></i><i style="background:#faf6f4;"></i></span>
                        <span>红白</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="mono-black" onclick="setAcousticsTheme('mono-black')">
                        <span class="acoustics-swatch-split"><i style="background:#e8ecf2;"></i><i style="background:#090b0f;"></i></span>
                        <span>黑白</span>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <div id="acoustics-mini-pill" title="轻触展开迷你播放器，按住可自由拖动">
        <div class="mini-note-fab" id="mini-note-fab">
            <svg class="mini-violin-svg" viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="miniKleinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#6fa5ff"/>
                        <stop offset="50%" stop-color="#0f4ef0"/>
                        <stop offset="100%" stop-color="#002FA7"/>
                    </linearGradient>
                    <linearGradient id="miniTraceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#ffffff"/>
                        <stop offset="55%" stop-color="#8ab8ff"/>
                        <stop offset="100%" stop-color="#1b5eff"/>
                    </linearGradient>
                </defs>

                <path class="mini-violin-wave" d="M 10 24 Q 15 14 25 11" fill="none" stroke="#4d85ff" stroke-width="1.05" stroke-linecap="round"/>
                <path class="mini-violin-wave wave-2" d="M 6 20 Q 13 9 24 6" fill="none" stroke="#9ec4ff" stroke-width="0.8" stroke-linecap="round"/>
                <path class="mini-violin-wave wave-3" d="M 48 61 Q 58 57 62 47" fill="none" stroke="#2f6bff" stroke-width="1.0" stroke-linecap="round"/>

                <text class="mini-violin-note n1" x="14" y="18" font-size="9" fill="#4d85ff">♪</text>
                <text class="mini-violin-note n2" x="52" y="20" font-size="8" fill="#8bb5ff">✦</text>
                <text class="mini-violin-note n3" x="48" y="34" font-size="8.5" fill="#1a5cff">♫</text>

                <g transform="translate(36 36) rotate(45) translate(-32 -32)">
                    <path d="M 32 20 C 26.5 20, 22.8 23.2, 22.8 28 C 22.8 30.8, 24.4 32.3, 23.4 33.4 C 25.8 34.4, 26.4 36.2, 26.4 38 C 26.4 39.8, 25.2 41.4, 22.2 42.3 C 23.2 43.3, 20.2 45.6, 20.2 50.2 C 20.2 56.2, 25.2 60, 32 60 C 38.8 60, 43.8 56.2, 43.8 50.2 C 43.8 45.6, 40.8 43.3, 41.8 42.3 C 38.8 41.4, 37.6 39.8, 37.6 38 C 37.6 36.2, 38.2 34.4, 40.6 33.4 C 39.6 32.3, 41.2 30.8, 41.2 28 C 41.2 23.2, 37.5 20, 32 20 Z"
                          fill="none" stroke="url(#miniKleinGrad)" stroke-width="1.35" stroke-linejoin="round"/>
                    <path class="mini-violin-trace" pathLength="100"
                          d="M 32 20 C 26.5 20, 22.8 23.2, 22.8 28 C 22.8 30.8, 24.4 32.3, 23.4 33.4 C 25.8 34.4, 26.4 36.2, 26.4 38 C 26.4 39.8, 25.2 41.4, 22.2 42.3 C 23.2 43.3, 20.2 45.6, 20.2 50.2 C 20.2 56.2, 25.2 60, 32 60 C 38.8 60, 43.8 56.2, 43.8 50.2 C 43.8 45.6, 40.8 43.3, 41.8 42.3 C 38.8 41.4, 37.6 39.8, 37.6 38 C 37.6 36.2, 38.2 34.4, 40.6 33.4 C 39.6 32.3, 41.2 30.8, 41.2 28 C 41.2 23.2, 37.5 20, 32 20 Z"
                          fill="none" stroke="url(#miniTraceGrad)" stroke-width="1.85" stroke-linecap="round"/>

                    <path d="M 30.6 20 L 31 9 L 33 9 L 33.4 20" fill="none" stroke="#2f6bff" stroke-width="1.15"/>
                    <path d="M 31 9 C 30 6.8, 30.6 4.5, 32.2 4.5 C 33.8 4.5, 34.2 6.8, 32.8 8" fill="none" stroke="#6aa0ff" stroke-width="1.15" stroke-linecap="round"/>
                    <line x1="27.8" y1="7.2" x2="31" y2="7.2" stroke="#2f6bff" stroke-width="0.95" stroke-linecap="round"/>
                    <line x1="33" y1="6.4" x2="36.2" y2="6.4" stroke="#2f6bff" stroke-width="0.95" stroke-linecap="round"/>
                    <path d="M 31.1 10 L 32.9 10 L 33.6 36.5 L 30.4 36.5 Z" fill="none" stroke="#4d85ff" stroke-width="0.85"/>
                    <path d="M 30.4 47.5 L 33.6 47.5 L 32.8 58 L 31.2 58 Z" fill="none" stroke="#2f6bff" stroke-width="0.9"/>
                    <path d="M 28.8 41.5 Q 32 40.2 35.2 41.5" fill="none" stroke="#8ab8ff" stroke-width="1.05"/>
                    <path d="M 28.2 36.2 C 27.2 38.8, 27.6 42.2, 26.2 44.6" fill="none" stroke="#4d85ff" stroke-width="1.0" stroke-linecap="round"/>
                    <path d="M 35.8 36.2 C 36.8 38.8, 36.4 42.2, 37.8 44.6" fill="none" stroke="#4d85ff" stroke-width="1.0" stroke-linecap="round"/>
                    <line class="mini-violin-string" x1="31.5" y1="10" x2="31.3" y2="47.5" stroke="#a8ccff" stroke-width="0.7"/>
                    <line class="mini-violin-string" x1="32.5" y1="10" x2="32.7" y2="47.5" stroke="#a8ccff" stroke-width="0.7"/>
                    <g class="mini-violin-bow">
                        <line x1="5" y1="39.4" x2="59" y2="39.4" stroke="#b8d5ff" stroke-width="0.75" opacity="0.92"/>
                        <path d="M 4 37.9 Q 32 36.2 60 37.8" fill="none" stroke="#2f6bff" stroke-width="1.25" stroke-linecap="round"/>
                    </g>
                    <path class="mini-violin-spark" d="M 32 35.2 L 33.1 38.3 L 36.2 39.4 L 33.1 40.5 L 32 43.6 L 30.9 40.5 L 27.8 39.4 L 30.9 38.3 Z"
                          fill="#ffffff" stroke="#4d85ff" stroke-width="0.45"/>
                </g>
            </svg>
        </div>

        <div class="mini-expanded-wrap">
            <div class="mini-exp-top">
                <div class="mini-vinyl-disc" id="mini-vinyl-disc">
                    <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
                        <g transform="translate(32 32) rotate(45) translate(-32 -32)">
                            <path d="M 32 20 C 26.5 20, 22.8 23.2, 22.8 28 C 22.8 30.8, 24.4 32.3, 23.4 33.4 C 25.8 34.4, 26.4 36.2, 26.4 38 C 26.4 39.8, 25.2 41.4, 22.2 42.3 C 23.2 43.3, 20.2 45.6, 20.2 50.2 C 20.2 56.2, 25.2 60, 32 60 C 38.8 60, 43.8 56.2, 43.8 50.2 C 43.8 45.6, 40.8 43.3, 41.8 42.3 C 38.8 41.4, 37.6 39.8, 37.6 38 C 37.6 36.2, 38.2 34.4, 40.6 33.4 C 39.6 32.3, 41.2 30.8, 41.2 28 C 41.2 23.2, 37.5 20, 32 20 Z"
                                  fill="none" stroke="#6fa3ff" stroke-width="2.2"/>
                            <line x1="32" y1="8" x2="32" y2="54" stroke="#b6d2ff" stroke-width="1.6"/>
                            <line x1="10" y1="39" x2="54" y2="39" stroke="#6fa3ff" stroke-width="1.6"/>
                        </g>
                    </svg>
                    <img id="mini-vinyl-img" src="" alt="Cover">
                </div>

                <div class="mini-track-body">
                    <div class="mini-track-name" id="mini-track-name">尚未选取曲目</div>
                    <div class="mini-lyric-line" id="mini-lyric-line">轻触进入清响舞台</div>
                </div>

                <div class="mini-top-ops mini-actions" onclick="event.stopPropagation()">
                    <button type="button" class="mini-ctrl-btn is-ghost" onclick="collapseAcousticsMiniPill()" title="折回动态小提琴">
                        <svg viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </button>
                    <button type="button" class="mini-ctrl-btn is-ghost" onclick="dismissAcousticsMiniPill()" title="暂停并关闭">
                        <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                </div>
            </div>

            <div class="mini-progress-track">
                <div class="mini-progress-fill" id="mini-progress-fill"></div>
            </div>

            <div class="mini-exp-bottom">
                <div class="mini-status-line">
                    <span class="mini-wave-bars"><i></i><i></i><i></i><i></i></span>
                    <span id="mini-status-text">一起听歌 · 共听中</span>
                </div>

                <div class="mini-actions" onclick="event.stopPropagation()">
                    <button type="button" class="mini-ctrl-btn is-shared" id="mini-together-btn" onclick="toggleListenTogetherMode()" title="切换一起听歌">
                        <svg viewBox="0 0 24 24"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
                    </button>
                    <button type="button" class="mini-ctrl-btn" onclick="playPrevAcousticsTrack()" title="上一曲">
                        <svg viewBox="0 0 24 24"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>
                    </button>
                    <button type="button" class="mini-ctrl-btn is-play-main" id="mini-play-btn" onclick="toggleAcousticsPlay()" title="播放 / 暂停">
                        <svg id="mini-play-icon" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/></svg>
                    </button>
                    <button type="button" class="mini-ctrl-btn" onclick="playNextAcousticsTrack()" title="下一曲">
                        <svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
                    </button>
                </div>
            </div>
        </div>
    </div>
    `;

    if (!document.getElementById('view-acoustics')) {
        const tpl = document.createElement('template');
        tpl.innerHTML = ACOUSTICS_HTML.trim();
        document.body.appendChild(tpl.content);
    }

    // ================= 3. 核心状态与网易云 / 播控 / 歌词 / 音符引擎 =================
    const BUILTIN_NETEASE_API_BASE = 'https://api-enhanced-ob6b.onrender.com';
    const acousticsState = {
        apiBase: (localStorage.getItem('dossier_netease_api_base') || '').trim() === BUILTIN_NETEASE_API_BASE
            ? ''
            : (localStorage.getItem('dossier_netease_api_base') || ''),
        cookie: localStorage.getItem('dossier_netease_cookie') || '',
        user: null,
        playlists: [],
        tracks: [],
        currentIndex: -1,
        isPlaying: false,
        playMode: 'list',
        lyrics: [],
        activeLyricIdx: -1,
        qrPollTimer: null,
        qrKey: '',
        canvasRafId: null,
        notesPool: [],
        noteSpawnAcc: 0,
        lastCanvasTs: 0,
        ribbonPhase: 0,
        listenTogether: localStorage.getItem('dossier_listen_together') !== 'false'
    };
    window.acousticsState = acousticsState;

    try {
        const savedUser = localStorage.getItem('dossier_netease_user');
        if (savedUser) acousticsState.user = JSON.parse(savedUser);
    } catch (e) {}

    function formatMusicClock(sec) {
        if (!isFinite(sec) || sec < 0) return '00:00';
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(Math.floor(sec % 60)).padStart(2, '0');
        return `${m}:${s}`;
    }

    function getCleanNeteaseBase() {
        const custom = String(acousticsState.apiBase || '').trim().replace(/\/+$/, '');
        return custom || BUILTIN_NETEASE_API_BASE;
    }

    function buildNeteaseUrl(path, params = {}, withCookie = true) {
        const base = getCleanNeteaseBase();
        if (!base) throw new Error('请先在扫码弹窗中填写有效的 NeteaseCloudMusicApi 接口地址');
        const qs = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
        });
        qs.set('timestamp', String(Date.now()));
        if (withCookie && acousticsState.cookie) {
            qs.set('cookie', acousticsState.cookie);
        }
        return `${base}${path}?${qs.toString()}`;
    }

    function openAcousticsChamber() {
        const view = document.getElementById('view-acoustics');
        const dock = document.querySelector('.bottom-line-dock');
        if (view) view.classList.add('active');
        if (dock) dock.style.display = 'none';
        document.getElementById('acoustics-mini-pill')?.classList.remove('active');
        syncAcousticsAccountUI();
        syncListenTogetherUI();
        startAcousticsNotesCanvas();
        if (acousticsState.user && acousticsState.playlists.length === 0 && getCleanNeteaseBase()) {
            fetchNeteaseUserPlaylists(false);
        }
    }

    function closeAcousticsChamber() {
        stopNeteaseQrPolling();
        stopAcousticsNotesCanvas();
        const view = document.getElementById('view-acoustics');
        const dock = document.querySelector('.bottom-line-dock');
        if (view) view.classList.remove('active');
        const anyFullOverlayOpen = Boolean(document.querySelector(
            '#view-chat-chamber.active, #view-group-chamber.active, #view-story-chamber.active, ' +
            '#view-reading.active, #yw-reader-view.active, #view-forum.active, #view-market.active, ' +
            '#view-worldbook.active, [id^="view-subpage-"].active, ' +
            '#qt-topic-view.active, #qt-following-view.active, #qt-user-profile-view.active, ' +
            '#qt-post-detail-view.active, #qt-dm-room-view.active, #qt-settings-view.active, ' +
            '#view-lianli.active'
        ));
        if (dock && !anyFullOverlayOpen) dock.style.display = 'flex';
        if (acousticsState.currentIndex >= 0 && acousticsState.tracks[acousticsState.currentIndex]) {
            updateAcousticsMiniPill();
            const pill = document.getElementById('acoustics-mini-pill');
            if (pill) {
                pill.classList.remove('is-expanded');
                pill.classList.add('active');
            }
        }
    }

    function syncAcousticsAccountUI() {
        const nameEl = document.getElementById('acoustics-user-name');
        const avatarBox = document.getElementById('acoustics-user-avatar');
        const avatarImg = document.getElementById('acoustics-user-avatar-img');

        if (acousticsState.user && acousticsState.user.nickname) {
            if (nameEl) nameEl.innerText = acousticsState.user.nickname;
            if (acousticsState.user.avatarUrl && avatarImg && avatarBox) {
                avatarImg.src = acousticsState.user.avatarUrl;
                avatarBox.classList.add('has-img');
            }
        } else {
            if (nameEl) nameEl.innerText = '扫码登录';
            if (avatarImg) avatarImg.src = '';
            if (avatarBox) avatarBox.classList.remove('has-img');
        }
    }

    function openNeteaseLoginModal() {
        const baseInput = document.getElementById('netease-api-base');
        if (baseInput) baseInput.value = acousticsState.apiBase || '';

        const loggedBox = document.getElementById('netease-logged-in-box');
        const qrBox = document.getElementById('netease-qr-box');

        if (acousticsState.user && acousticsState.cookie) {
            document.getElementById('netease-profile-nick').innerText = acousticsState.user.nickname || '网易云乐友';
            document.getElementById('netease-profile-uid').innerText = `UID // ${acousticsState.user.userId || '--'}`;
            const pImg = document.getElementById('netease-profile-img');
            if (pImg) pImg.src = acousticsState.user.avatarUrl || '';
            if (loggedBox) loggedBox.style.display = 'flex';
            if (qrBox) qrBox.style.display = 'none';
        } else {
            if (loggedBox) loggedBox.style.display = 'none';
            if (qrBox) qrBox.style.display = 'flex';
        }

        document.getElementById('netease-login-modal')?.classList.add('active');
    }

    function closeNeteaseLoginModal() {
        stopNeteaseQrPolling();
        document.getElementById('netease-login-modal')?.classList.remove('active');
    }

    function stopNeteaseQrPolling() {
        if (acousticsState.qrPollTimer) {
            clearInterval(acousticsState.qrPollTimer);
            acousticsState.qrPollTimer = null;
        }
    }

    function saveNeteaseApiBaseAndRefresh() {
        const val = (document.getElementById('netease-api-base')?.value || '').trim().replace(/\/+$/, '');
        acousticsState.apiBase = val === BUILTIN_NETEASE_API_BASE ? '' : val;
        if (acousticsState.apiBase) {
            localStorage.setItem('dossier_netease_api_base', acousticsState.apiBase);
        } else {
            localStorage.removeItem('dossier_netease_api_base');
        }
        if (acousticsState.user && acousticsState.cookie) {
            fetchNeteaseUserPlaylists(true);
        } else {
            startNeteaseQrLogin();
        }
    }

    async function startNeteaseQrLogin() {
        stopNeteaseQrPolling();
        const val = (document.getElementById('netease-api-base')?.value || '').trim().replace(/\/+$/, '');
        acousticsState.apiBase = val === BUILTIN_NETEASE_API_BASE ? '' : val;
        if (acousticsState.apiBase) {
            localStorage.setItem('dossier_netease_api_base', acousticsState.apiBase);
        } else {
            localStorage.removeItem('dossier_netease_api_base');
        }
        if (!getCleanNeteaseBase()) {
            alert('当前暂无可用音乐接口节点，请在上方填写您的 NeteaseCloudMusicApi 地址。');
            return;
        }

        const statusEl = document.getElementById('netease-qr-status');
        const qrFrame = document.getElementById('netease-qr-frame');
        const qrImg = document.getElementById('netease-qr-img');
        if (statusEl) statusEl.innerText = '正在向云端请取登录二维码...';

        try {
            const keyResp = await fetch(buildNeteaseUrl('/login/qr/key', {}, false));
            if (!keyResp.ok) throw new Error(`接口响应异常 HTTP ${keyResp.status}`);
            const keyData = await keyResp.json();
            const unikey = keyData?.data?.unikey;
            if (!unikey) throw new Error('未能获取二维码密钥，请检查节点地址是否正确');
            acousticsState.qrKey = unikey;

            const createResp = await fetch(buildNeteaseUrl('/login/qr/create', { key: unikey, qrimg: 'true' }, false));
            const createData = await createResp.json();
            const qrBase64 = createData?.data?.qrimg;
            if (!qrBase64) throw new Error('二维码生成失败');

            if (qrImg && qrFrame) {
                qrImg.src = qrBase64;
                qrFrame.classList.add('has-qr');
            }
            if (statusEl) statusEl.innerText = '请打开网易云音乐 App 扫描二维码';

            acousticsState.qrPollTimer = setInterval(async () => {
                try {
                    const checkResp = await fetch(buildNeteaseUrl('/login/qr/check', { key: unikey }, false));
                    const checkData = await checkResp.json();
                    const code = checkData?.code;

                    if (code === 800) {
                        stopNeteaseQrPolling();
                        if (statusEl) statusEl.innerText = '二维码已过期，请点击下方重新生成';
                    } else if (code === 801) {
                        if (statusEl) statusEl.innerText = '等待网易云 App 扫描二维码...';
                    } else if (code === 802) {
                        const nick = checkData?.nickname ? `（${checkData.nickname}）` : '';
                        if (statusEl) statusEl.innerText = `已扫描${nick}，请在手机上点击确认登录`;
                    } else if (code === 803) {
                        stopNeteaseQrPolling();
                        acousticsState.cookie = checkData.cookie || '';
                        localStorage.setItem('dossier_netease_cookie', acousticsState.cookie);
                        if (statusEl) statusEl.innerText = '授权成功，正在读取账号与歌单...';
                        await hydrateNeteaseAccountAndPlaylists();
                        closeNeteaseLoginModal();
                        openAcousticsDrawer();
                    }
                } catch (pollErr) {}
            }, 2500);
        } catch (err) {
            if (statusEl) statusEl.innerText = `请取受阻：${err.message}`;
        }
    }

    async function hydrateNeteaseAccountAndPlaylists() {
        const resp = await fetch(buildNeteaseUrl('/login/status', {}, true));
        const data = await resp.json();
        const profile = data?.data?.profile || data?.profile;
        if (profile && profile.userId) {
            acousticsState.user = {
                userId: profile.userId,
                nickname: profile.nickname || '网易云乐友',
                avatarUrl: profile.avatarUrl || ''
            };
            localStorage.setItem('dossier_netease_user', JSON.stringify(acousticsState.user));
            syncAcousticsAccountUI();
            await fetchNeteaseUserPlaylists(false);
        }
    }

    async function fetchNeteaseUserPlaylists(showAlert = false) {
        if (!acousticsState.user || !acousticsState.user.userId) return;
        try {
            const resp = await fetch(buildNeteaseUrl('/user/playlist', { uid: acousticsState.user.userId, limit: 60 }, true));
            const data = await resp.json();
            acousticsState.playlists = Array.isArray(data?.playlist) ? data.playlist : [];
            renderAcousticsPlaylists();
            if (showAlert) alert(`已同步 ${acousticsState.playlists.length} 个网易云歌单。`);
        } catch (err) {
            if (showAlert) alert(`歌单读取受阻：${err.message}`);
        }
    }

    function logoutNeteaseAccount() {
        if (!confirm('确认退出当前网易云账号并清除本地歌单缓存？')) return;
        acousticsState.cookie = '';
        acousticsState.user = null;
        acousticsState.playlists = [];
        localStorage.removeItem('dossier_netease_cookie');
        localStorage.removeItem('dossier_netease_user');
        syncAcousticsAccountUI();
        renderAcousticsPlaylists();
        openNeteaseLoginModal();
    }

    function openAcousticsDrawer() {
        document.getElementById('acoustics-drawer-overlay')?.classList.add('active');
        renderAcousticsPlaylists();
        renderAcousticsTracks();
    }

    function closeAcousticsDrawer() {
        document.getElementById('acoustics-drawer-overlay')?.classList.remove('active');
    }

    function switchAcousticsDrawerTab(tab) {
        const isPlaylists = tab === 'playlists';
        document.getElementById('ac-tab-playlists')?.classList.toggle('active', isPlaylists);
        document.getElementById('ac-tab-tracks')?.classList.toggle('active', !isPlaylists);
        const plHost = document.getElementById('acoustics-playlists-host');
        const trHost = document.getElementById('acoustics-tracks-host');
        if (plHost) plHost.style.display = isPlaylists ? 'flex' : 'none';
        if (trHost) trHost.style.display = isPlaylists ? 'none' : 'flex';
    }

    function renderAcousticsPlaylists() {
        const host = document.getElementById('acoustics-playlists-host');
        if (!host) return;
        if (!acousticsState.playlists || acousticsState.playlists.length === 0) {
            host.innerHTML = `<div style="text-align:center; padding:32px 10px; font-family:var(--font-typewriter); font-size:8.5px; color:var(--ink-muted); line-height:1.8;">
                ${acousticsState.user ? '暂无网易云歌单，可点击账号卡片刷新' : '尚未登入网易云账号<br>轻触右上角扫码即可同步您的私人歌单，或直接导入本地音频'}
            </div>`;
            return;
        }
        host.innerHTML = '';
        acousticsState.playlists.forEach(pl => {
            const card = document.createElement('div');
            card.className = 'acoustics-playlist-card';
            card.onclick = () => loadNeteasePlaylistTracks(pl.id, pl.name);
            card.innerHTML = `
                <img class="acoustics-playlist-thumb" src="${pl.coverImgUrl || ''}" alt="">
                <div style="min-width:0; flex:1;">
                    <div class="song-title">${escAcHtml(pl.name || '未命名歌单')}</div>
                    <div class="song-sub">共 ${pl.trackCount || 0} 首 · 轻触展开曲目</div>
                </div>
            `;
            host.appendChild(card);
        });
    }

    async function loadNeteasePlaylistTracks(playlistId, playlistName) {
        const tracksHost = document.getElementById('acoustics-tracks-host');
        switchAcousticsDrawerTab('tracks');
        if (tracksHost) {
            tracksHost.innerHTML = `<div style="text-align:center; padding:32px 0; font-family:var(--font-typewriter); font-size:8.5px; color:var(--ink-muted);">正在展开「${escAcHtml(playlistName)}」曲目...</div>`;
        }
        try {
            const resp = await fetch(buildNeteaseUrl('/playlist/track/all', { id: playlistId, limit: 100 }, true));
            const data = await resp.json();
            const songs = Array.isArray(data?.songs) ? data.songs : [];
            acousticsState.tracks = songs.map(s => ({
                source: 'netease',
                id: s.id,
                name: s.name || '未知曲目',
                artist: Array.isArray(s.ar) ? s.ar.map(a => a.name).join(' / ') : '未知乐手',
                cover: s.al?.picUrl || '',
                url: ''
            }));
            acousticsState.currentIndex = -1;
            renderAcousticsTracks();
        } catch (err) {
            if (tracksHost) {
                tracksHost.innerHTML = `<div style="text-align:center; padding:32px 0; font-family:var(--font-typewriter); font-size:8.5px; color:#b54a3f;">读取失败：${escAcHtml(err.message)}</div>`;
            }
        }
    }

    function handleAcousticsLocalAudioUpload(e) {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        const startIdx = acousticsState.tracks.length;
        files.forEach(file => {
            const cleanName = file.name.replace(/\.[^/.]+$/, '');
            acousticsState.tracks.push({
                source: 'local',
                id: 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                name: cleanName,
                artist: '本地乐谱 // LOCAL',
                cover: '',
                url: URL.createObjectURL(file)
            });
        });
        switchAcousticsDrawerTab('tracks');
        renderAcousticsTracks();
        playAcousticsTrackAt(startIdx);
    }

    function renderAcousticsTracks() {
        const host = document.getElementById('acoustics-tracks-host');
        const countEl = document.getElementById('ac-track-count');
        if (countEl) countEl.innerText = acousticsState.tracks.length;
        if (!host) return;

        if (acousticsState.tracks.length === 0) {
            host.innerHTML = `<div style="text-align:center; padding:32px 10px; font-family:var(--font-typewriter); font-size:8.5px; color:var(--ink-muted);">暂无待播曲目，请先选择歌单或导入本地音频</div>`;
            return;
        }
        host.innerHTML = '';
        acousticsState.tracks.forEach((tr, idx) => {
            const row = document.createElement('div');
            row.className = `acoustics-song-row ${idx === acousticsState.currentIndex ? 'is-current' : ''}`;
            row.onclick = () => {
                playAcousticsTrackAt(idx);
                closeAcousticsDrawer();
            };
            row.innerHTML = `
                <div style="min-width:0; flex:1;">
                    <div class="song-title">${idx + 1}. ${escAcHtml(tr.name)}</div>
                    <div class="song-sub">${escAcHtml(tr.artist)}</div>
                </div>
                <span style="font-family:var(--font-typewriter); font-size:8px; opacity:0.65;">${idx === acousticsState.currentIndex ? '♪ 演奏中' : '播放'}</span>
            `;
            host.appendChild(row);
        });
    }

    function parseLrcText(rawLrc) {
        const lines = [];
        String(rawLrc || '').split('\n').forEach(line => {
            const matches = [...line.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
            const text = line.replace(/\[[^\]]*\]/g, '').trim();
            if (!text || matches.length === 0) return;
            matches.forEach(m => {
                const min = parseInt(m[1], 10);
                const sec = parseInt(m[2], 10);
                const ms = m[3] ? parseInt(m[3].padEnd(3, '0'), 10) : 0;
                lines.push({ time: min * 60 + sec + ms / 1000, text });
            });
        });
        return lines.sort((a, b) => a.time - b.time);
    }

    async function playAcousticsTrackAt(idx) {
        if (idx < 0 || idx >= acousticsState.tracks.length) return;
        const track = acousticsState.tracks[idx];
        acousticsState.currentIndex = idx;
        acousticsState.lyrics = [];
        acousticsState.activeLyricIdx = -1;

        const titleEl = document.getElementById('acoustics-track-title');
        const artistEl = document.getElementById('acoustics-track-artist');
        const lyrNowEl = document.getElementById('acoustics-lyric-now');
        const lyrNextEl = document.getElementById('acoustics-lyric-next');
        if (titleEl) titleEl.innerText = track.name;
        if (artistEl) artistEl.innerText = track.artist;
        if (lyrNowEl) lyrNowEl.innerText = track.name;
        if (lyrNextEl) lyrNextEl.innerText = track.artist;

        const coverBox = document.getElementById('acoustics-track-cover');
        const coverImg = document.getElementById('acoustics-track-cover-img');
        if (track.cover && coverImg && coverBox) {
            coverImg.src = track.cover;
            coverBox.classList.add('has-img');
        } else if (coverImg && coverBox) {
            coverImg.src = '';
            coverBox.classList.remove('has-img');
        }

        renderAcousticsTracks();

        try {
            let playUrl = track.url;
            if (track.source === 'netease') {
                let urlResp = await fetch(buildNeteaseUrl('/song/url/v1', { id: track.id, level: 'standard' }, true));
                let urlData = await urlResp.json();
                playUrl = urlData?.data?.[0]?.url || '';
                if (!playUrl) {
                    urlResp = await fetch(buildNeteaseUrl('/song/url', { id: track.id }, true));
                    urlData = await urlResp.json();
                    playUrl = urlData?.data?.[0]?.url || '';
                }
                if (!playUrl) throw new Error('该曲目暂无可用音源（可能受版权或 VIP 限制）');

                fetch(buildNeteaseUrl('/lyric', { id: track.id }, true))
                    .then(r => r.json())
                    .then(ld => {
                        if (acousticsState.currentIndex === idx && ld?.lrc?.lyric) {
                            acousticsState.lyrics = parseLrcText(ld.lrc.lyric);
                        }
                    }).catch(() => {});
            }

            if (typeof playUrl === 'string' && playUrl.startsWith('http://')) {
                playUrl = playUrl.replace(/^http:\/\//i, 'https://');
            }
            const audio = document.getElementById('acoustics-audio-el');
            audio.src = playUrl;
            await audio.play();
            setAcousticsPlayingState(true);
            if (typeof window.syncAcousticsMediaSession === 'function') {
                window.syncAcousticsMediaSession(track);
            }
        } catch (err) {
            setAcousticsPlayingState(false);
            if (lyrNextEl) lyrNextEl.innerText = `播放受阻：${err.message}`;
        } finally {
            if (typeof window.syncF2dVinylWidget === 'function') {
                window.syncF2dVinylWidget();
            }
        }
    }

    function setAcousticsPlayingState(playing) {
        acousticsState.isPlaying = Boolean(playing);
        const view = document.getElementById('view-acoustics');
        if (view) view.classList.toggle('is-playing', acousticsState.isPlaying);

        const icon = document.getElementById('acoustics-play-icon');
        if (icon) {
            icon.innerHTML = acousticsState.isPlaying
                ? `<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>`
                : `<polygon points="6 4 20 12 6 20 6 4"/>`;
        }
        updateAcousticsMiniPill();
        if (typeof window.syncF2dVinylWidget === 'function') {
            window.syncF2dVinylWidget();
        }
    }

    function toggleAcousticsPlay() {
        const audio = document.getElementById('acoustics-audio-el');
        if (!audio) return;
        if (acousticsState.tracks.length === 0) {
            openAcousticsDrawer();
            return;
        }
        if (acousticsState.currentIndex === -1) {
            playAcousticsTrackAt(0);
            return;
        }
        if (audio.paused) {
            audio.play().then(() => setAcousticsPlayingState(true)).catch(() => {});
        } else {
            audio.pause();
            setAcousticsPlayingState(false);
        }
    }

    function playPrevAcousticsTrack() {
        const total = acousticsState.tracks.length;
        if (total === 0) return;
        const nextIdx = (acousticsState.currentIndex - 1 + total) % total;
        playAcousticsTrackAt(nextIdx);
    }

    function playNextAcousticsTrack() {
        const total = acousticsState.tracks.length;
        if (total === 0) return;
        if (acousticsState.playMode === 'shuffle' && total > 1) {
            let randIdx = acousticsState.currentIndex;
            while (randIdx === acousticsState.currentIndex) {
                randIdx = Math.floor(Math.random() * total);
            }
            playAcousticsTrackAt(randIdx);
            return;
        }
        const nextIdx = (acousticsState.currentIndex + 1) % total;
        playAcousticsTrackAt(nextIdx);
    }

    function cycleAcousticsPlayMode() {
        const modes = ['list', 'single', 'shuffle'];
        const next = modes[(modes.indexOf(acousticsState.playMode) + 1) % modes.length];
        acousticsState.playMode = next;
        const btn = document.getElementById('acoustics-mode-btn');
        if (!btn) return;
        if (next === 'single') {
            btn.title = '单曲循环';
            btn.innerHTML = `<svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><text x="10.2" y="14.2" font-size="6.5" stroke="none" fill="currentColor" font-weight="700">1</text></svg>`;
        } else if (next === 'shuffle') {
            btn.title = '随机流转';
            btn.innerHTML = `<svg viewBox="0 0 24 24"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`;
        } else {
            btn.title = '顺序循环';
            btn.innerHTML = `<svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`;
        }
    }

    function seekAcousticsProgress(pct) {
        const audio = document.getElementById('acoustics-audio-el');
        if (!audio || !isFinite(audio.duration) || audio.duration <= 0) return;
        audio.currentTime = (parseFloat(pct) / 100) * audio.duration;
    }

    (function initAcousticsAudioBindings() {
        const audio = document.getElementById('acoustics-audio-el');
        if (!audio) return;

        audio.addEventListener('timeupdate', () => {
            const cur = audio.currentTime || 0;
            const dur = isFinite(audio.duration) ? audio.duration : 0;
            const curEl = document.getElementById('acoustics-time-cur');
            const durEl = document.getElementById('acoustics-time-dur');
            const seekEl = document.getElementById('acoustics-seek-bar');
            if (curEl) curEl.innerText = formatMusicClock(cur);
            if (durEl) durEl.innerText = formatMusicClock(dur);
            if (dur > 0) {
                const pct = (cur / dur) * 100;
                if (seekEl) seekEl.value = pct;
                const miniBar = document.getElementById('mini-progress-fill');
                if (miniBar) miniBar.style.width = `${pct}%`;
            }

            if (acousticsState.lyrics.length > 0) {
                let foundIdx = -1;
                for (let i = 0; i < acousticsState.lyrics.length; i++) {
                    if (cur >= acousticsState.lyrics[i].time) foundIdx = i;
                    else break;
                }
                if (foundIdx !== acousticsState.activeLyricIdx && foundIdx >= 0) {
                    acousticsState.activeLyricIdx = foundIdx;
                    const nowLine = acousticsState.lyrics[foundIdx].text;
                    const nowEl = document.getElementById('acoustics-lyric-now');
                    const nextEl = document.getElementById('acoustics-lyric-next');
                    if (nowEl) nowEl.innerText = nowLine;
                    if (nextEl) nextEl.innerText = acousticsState.lyrics[foundIdx + 1]?.text || '';
                    const miniLyricEl = document.getElementById('mini-lyric-line');
                    if (miniLyricEl) miniLyricEl.innerText = nowLine;
                }
            }
        });

        audio.addEventListener('ended', () => {
            if (acousticsState.playMode === 'single') {
                audio.currentTime = 0;
                audio.play().catch(() => {});
            } else {
                playNextAcousticsTrack();
            }
        });

        // 与后台静默驻留通道无缝交接
        audio.addEventListener('play', () => {
            setAcousticsPlayingState(true);
            const kaEl = document.getElementById('dossier-keepalive-audio');
            if (kaEl && !kaEl.paused) {
                try { kaEl.pause(); } catch (e) {}
            }
        });
        ['pause', 'ended'].forEach(ev => {
            audio.addEventListener(ev, () => {
                if (ev === 'pause') setAcousticsPlayingState(false);
                if (localStorage.getItem('dossier_keep_alive_enabled') === '1') {
                    setTimeout(() => {
                        if (audio.paused || audio.ended) {
                            const kaEl = document.getElementById('dossier-keepalive-audio');
                            if (kaEl && kaEl.paused) kaEl.play().catch(() => {});
                        }
                    }, 220);
                }
            });
        });
    })();

    // ================= 4. 舞动音符与五线光波 Canvas =================
    const MUSIC_GLYPHS = ['♪', '♫', '♩', '♬', '𝄞'];

    function startAcousticsNotesCanvas() {
        const canvas = document.getElementById('acoustics-notes-canvas');
        if (!canvas) return;
        stopAcousticsNotesCanvas();

        const ctx = canvas.getContext('2d');
        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener('resize', resize);
        acousticsState._resizeHandler = resize;
        acousticsState.lastCanvasTs = performance.now();

        const spawnNote = (w, h, fromCenter = true) => {
            const cx = w * 0.5;
            const cy = h * 0.44;
            const angle = (Math.random() - 0.5) * Math.PI * 1.1;
            return {
                glyph: MUSIC_GLYPHS[Math.floor(Math.random() * MUSIC_GLYPHS.length)],
                x: fromCenter ? cx + (Math.random() - 0.5) * 75 : Math.random() * w,
                y: fromCenter ? cy + (Math.random() - 0.5) * 60 : h * (0.2 + Math.random() * 0.6),
                vx: Math.sin(angle) * (14 + Math.random() * 20),
                vy: -(18 + Math.random() * 24),
                size: 13 + Math.random() * 14,
                swayAmp: 12 + Math.random() * 20,
                swayFreq: 1.4 + Math.random() * 1.6,
                phase: Math.random() * Math.PI * 2,
                rot: (Math.random() - 0.5) * 0.4,
                rotSpeed: (Math.random() - 0.5) * 0.7,
                life: 0,
                maxLife: 4.2 + Math.random() * 2.8,
                tone: Math.random() > 0.45 ? 'ink' : 'gold'
            };
        };

        if (acousticsState.notesPool.length === 0) {
            for (let i = 0; i < 6; i++) {
                const n = spawnNote(window.innerWidth, window.innerHeight, false);
                n.life = Math.random() * n.maxLife * 0.6;
                acousticsState.notesPool.push(n);
            }
        }

        const renderFrame = (now) => {
            const view = document.getElementById('view-acoustics');
            if (!view || !view.classList.contains('active')) return;
            acousticsState.canvasRafId = requestAnimationFrame(renderFrame);

            const dt = Math.min(0.05, Math.max(0.001, (now - acousticsState.lastCanvasTs) / 1000));
            acousticsState.lastCanvasTs = now;
            const w = window.innerWidth;
            const h = window.innerHeight;
            const playing = acousticsState.isPlaying;

            ctx.clearRect(0, 0, w, h);

            acousticsState.ribbonPhase += dt * (playing ? 1.65 : 0.72);
            const centerY = h * 0.43;
            const ribbonAmp = playing ? 28 : 16;

            for (let lineIdx = -2; lineIdx <= 2; lineIdx++) {
                ctx.beginPath();
                const yOffset = lineIdx * 11;
                for (let x = 0; x <= w; x += 14) {
                    const progress = x / w;
                    const wave1 = Math.sin(progress * Math.PI * 2.4 + acousticsState.ribbonPhase + lineIdx * 0.22) * ribbonAmp;
                    const wave2 = Math.cos(progress * Math.PI * 4.2 - acousticsState.ribbonPhase * 0.7) * (ribbonAmp * 0.34);
                    const edgeFade = Math.sin(progress * Math.PI);
                    const y = centerY + yOffset + (wave1 + wave2) * edgeFade;
                    if (x === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                const acPal = getAcousticsThemePalette();
                ctx.strokeStyle = lineIdx === 0
                    ? `rgba(${acPal.waveMain}, ${playing ? 0.54 : 0.36})`
                    : `rgba(${acPal.waveSub}, ${playing ? 0.16 : 0.09})`;
                ctx.lineWidth = lineIdx === 0 ? 1.25 : 0.65;
                ctx.stroke();
            }

            acousticsState.noteSpawnAcc += dt * (playing ? 3.2 : 1.35);
            if (acousticsState.noteSpawnAcc >= 1 && acousticsState.notesPool.length < (playing ? 32 : 18)) {
                acousticsState.noteSpawnAcc = 0;
                acousticsState.notesPool.push(spawnNote(w, h, true));
            }

            for (let i = acousticsState.notesPool.length - 1; i >= 0; i--) {
                const n = acousticsState.notesPool[i];
                n.life += dt * (playing ? 1.05 : 0.72);
                if (n.life >= n.maxLife) {
                    acousticsState.notesPool.splice(i, 1);
                    continue;
                }

                const frac = n.life / n.maxLife;
                const speedMul = playing ? 1.05 : 0.68;
                n.x += n.vx * dt * speedMul;
                n.y += n.vy * dt * speedMul;
                n.rot += n.rotSpeed * dt * speedMul;

                const danceX = n.x + Math.sin(n.life * n.swayFreq + n.phase) * n.swayAmp;
                const alpha = Math.sin(frac * Math.PI) * (playing ? 0.88 : 0.58);

                ctx.save();
                ctx.translate(danceX, n.y);
                ctx.rotate(n.rot + Math.sin(n.life * 2.2 + n.phase) * 0.25);
                ctx.font = `400 ${n.size}px "Playfair Display", Georgia, serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const notePal = getAcousticsThemePalette();
                ctx.fillStyle = n.tone === 'gold'
                    ? `rgba(${notePal.notePrimary}, ${alpha})`
                    : `rgba(${notePal.noteSecondary}, ${alpha * 0.92})`;
                ctx.fillText(n.glyph, 0, 0);
                ctx.restore();
            }
        };

        acousticsState.canvasRafId = requestAnimationFrame(renderFrame);
    }

    function stopAcousticsNotesCanvas() {
        if (acousticsState.canvasRafId) {
            cancelAnimationFrame(acousticsState.canvasRafId);
            acousticsState.canvasRafId = null;
        }
        if (acousticsState._resizeHandler) {
            window.removeEventListener('resize', acousticsState._resizeHandler);
            acousticsState._resizeHandler = null;
        }
    }

    // ================= 5. 五套主题配色驱动 =================
    const ACOUSTICS_THEME_LS_KEY = 'dossier_acoustics_theme';
    const ACOUSTICS_THEME_PALETTES = {
        'blue-black': {
            kleinLine: ['#5a8fff', '#0038d1', '#2a66ff'],
            kleinSubtle: ['#709eff', '#002FA7', '#3b78ff'],
            bowStick: ['#4d85ff', '#8bb3ff', '#0038d1'],
            miniGrad: ['#6fa5ff', '#0f4ef0', '#002FA7'],
            miniTrace: ['#ffffff', '#8ab8ff', '#1b5eff'],
            waveMain: '36, 98, 255',
            waveSub: '255, 255, 255',
            notePrimary: '64, 126, 255',
            noteSecondary: '255, 255, 255'
        },
        'blue-white': {
            kleinLine: ['#3b78ff', '#002FA7', '#1a56e8'],
            kleinSubtle: ['#5a8fff', '#002FA7', '#2f6bff'],
            bowStick: ['#2f6bff', '#002FA7', '#4d85ff'],
            miniGrad: ['#6ea4ff', '#1654f0', '#002FA7'],
            miniTrace: ['#ffffff', '#8ab8ff', '#1b5eff'],
            waveMain: '0, 47, 167',
            waveSub: '17, 24, 39',
            notePrimary: '0, 47, 167',
            noteSecondary: '30, 58, 138'
        },
        'red-black': {
            kleinLine: ['#f06570', '#a81622', '#d93644'],
            kleinSubtle: ['#f5848d', '#9e1b24', '#cc3542'],
            bowStick: ['#d9414d', '#ffa6ad', '#9e1b24'],
            miniGrad: ['#f06570', '#b81d29', '#7d0e18'],
            miniTrace: ['#ffffff', '#ff9aa3', '#cc2532'],
            waveMain: '214, 48, 62',
            waveSub: '255, 232, 234',
            notePrimary: '232, 76, 88',
            noteSecondary: '255, 242, 243'
        },
        'red-white': {
            kleinLine: ['#d43b47', '#9e1b24', '#b82530'],
            kleinSubtle: ['#e0606a', '#a6222b', '#c73842'],
            bowStick: ['#c73842', '#8f1720', '#de626b'],
            miniGrad: ['#f06570', '#c42330', '#8f121d'],
            miniTrace: ['#ffffff', '#ff9ea6', '#cc2532'],
            waveMain: '166, 34, 43',
            waveSub: '34, 20, 22',
            notePrimary: '166, 34, 43',
            noteSecondary: '115, 24, 32'
        },
        'mono-black': {
            kleinLine: ['#ffffff', '#aeb7c4', '#dce2ec'],
            kleinSubtle: ['#e4e9f0', '#8d96a6', '#cfd6e2'],
            bowStick: ['#aeb7c4', '#ffffff', '#7c8594'],
            miniGrad: ['#ffffff', '#b8c0ce', '#7b8494'],
            miniTrace: ['#ffffff', '#dfe5ef', '#9aa3b2'],
            waveMain: '230, 236, 245',
            waveSub: '255, 255, 255',
            notePrimary: '235, 240, 248',
            noteSecondary: '180, 188, 200'
        }
    };

    let currentAcousticsTheme = 'blue-black';

    function getAcousticsThemePalette() {
        return ACOUSTICS_THEME_PALETTES[currentAcousticsTheme] || ACOUSTICS_THEME_PALETTES['blue-black'];
    }

    function syncSvgGradientStops(gradId, colors) {
        const grad = document.getElementById(gradId);
        if (!grad || !Array.isArray(colors)) return;
        const stops = grad.querySelectorAll('stop');
        colors.forEach((hex, idx) => {
            if (stops[idx]) stops[idx].setAttribute('stop-color', hex);
        });
    }

    function setAcousticsTheme(themeKey, persist = true) {
        const safeKey = ACOUSTICS_THEME_PALETTES[themeKey] ? themeKey : 'blue-black';
        currentAcousticsTheme = safeKey;
        document.documentElement.setAttribute('data-acoustics-theme', safeKey);

        const pal = ACOUSTICS_THEME_PALETTES[safeKey];
        syncSvgGradientStops('kleinLineGrad', pal.kleinLine);
        syncSvgGradientStops('kleinSubtleGrad', pal.kleinSubtle);
        syncSvgGradientStops('bowStickGrad', pal.bowStick);
        syncSvgGradientStops('miniKleinGrad', pal.miniGrad);
        syncSvgGradientStops('miniTraceGrad', pal.miniTrace);

        document.querySelectorAll('#acoustics-theme-grid .acoustics-theme-chip').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-ac-theme') === safeKey);
        });

        if (persist) {
            try { localStorage.setItem(ACOUSTICS_THEME_LS_KEY, safeKey); } catch (e) {}
            if (typeof DossierDB !== 'undefined' && DossierDB.save) {
                DossierDB.save(ACOUSTICS_THEME_LS_KEY, safeKey);
            }
        }
    }

    // ================= 6. 一起听歌 & 悬浮迷你控制台 =================
    function syncListenTogetherUI() {
        const on = Boolean(acousticsState.listenTogether);
        const mainBtn = document.getElementById('acoustics-together-btn');
        const mainLabel = document.getElementById('acoustics-together-label');
        const miniBtn = document.getElementById('mini-together-btn');

        if (mainBtn) mainBtn.classList.toggle('is-shared', on);
        if (mainLabel) mainLabel.innerText = on ? '一起听歌 · 已开启' : '独自聆听 · 未共享';
        if (miniBtn) miniBtn.classList.toggle('is-shared', on);
        updateAcousticsMiniPill();
    }

    function toggleListenTogetherMode() {
        acousticsState.listenTogether = !acousticsState.listenTogether;
        localStorage.setItem('dossier_listen_together', String(acousticsState.listenTogether));
        syncListenTogetherUI();
    }

    function updateAcousticsMiniPill() {
        const pill = document.getElementById('acoustics-mini-pill');
        if (!pill) return;

        const track = acousticsState.tracks[acousticsState.currentIndex];
        pill.classList.toggle('is-playing', acousticsState.isPlaying);

        const nameEl = document.getElementById('mini-track-name');
        const statusEl = document.getElementById('mini-status-text');
        const lyricEl = document.getElementById('mini-lyric-line');
        const discEl = document.getElementById('mini-vinyl-disc');
        const discImg = document.getElementById('mini-vinyl-img');
        const playIcon = document.getElementById('mini-play-icon');

        if (track) {
            if (nameEl) nameEl.innerText = `${track.name} · ${track.artist}`;
            if (discEl && discImg) {
                if (track.cover) {
                    discImg.src = track.cover;
                    discEl.classList.add('has-img');
                } else {
                    discImg.src = '';
                    discEl.classList.remove('has-img');
                }
            }
            const activeLine = (acousticsState.activeLyricIdx >= 0 && acousticsState.lyrics[acousticsState.activeLyricIdx])
                ? acousticsState.lyrics[acousticsState.activeLyricIdx].text
                : (track.artist || '轻触回到小提琴舞台');
            if (lyricEl) lyricEl.innerText = activeLine;
        }

        if (statusEl) {
            if (acousticsState.listenTogether) {
                statusEl.innerText = acousticsState.isPlaying ? '一起听歌 · 对方正同步聆听' : '一起听歌 · 已暂停';
            } else {
                statusEl.innerText = acousticsState.isPlaying ? '独自聆听 · 播放中' : '独自聆听 · 已暂停';
            }
        }

        if (playIcon) {
            playIcon.innerHTML = acousticsState.isPlaying
                ? `<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>`
                : `<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>`;
        }
    }

    function expandAcousticsMiniPill() {
        const pill = document.getElementById('acoustics-mini-pill');
        if (!pill) return;
        pill.classList.add('is-expanded');

        requestAnimationFrame(() => {
            if (pill.style.left && pill.style.left !== 'auto') {
                const rect = pill.getBoundingClientRect();
                const maxLeft = Math.max(12, window.innerWidth - rect.width - 12);
                const safeLeft = Math.min(maxLeft, Math.max(12, rect.left));
                pill.style.left = `${safeLeft}px`;
            }
        });
    }

    function collapseAcousticsMiniPill() {
        document.getElementById('acoustics-mini-pill')?.classList.remove('is-expanded');
    }

    function dismissAcousticsMiniPill() {
        const audio = document.getElementById('acoustics-audio-el');
        if (audio && !audio.paused) audio.pause();
        acousticsState.currentIndex = -1;
        acousticsState.activeLyricIdx = -1;
        acousticsState.lyrics = [];
        setAcousticsPlayingState(false);
        const pill = document.getElementById('acoustics-mini-pill');
        if (pill) {
            pill.classList.remove('is-expanded');
            pill.classList.remove('active');
        }
    }

    function initAcousticsMiniPillDrag() {
        const pill = document.getElementById('acoustics-mini-pill');
        if (!pill) return;

        let activePointerId = null;
        let dragging = false;
        let moved = false;
        let startX = 0, startY = 0;
        let startLeft = 0, startTop = 0;
        let lastExpandTs = 0;

        pill.addEventListener('pointerdown', (e) => {
            if (e.target.closest('.mini-actions')) return;
            if (activePointerId !== null) return;
            activePointerId = e.pointerId;
            const rect = pill.getBoundingClientRect();
            dragging = true;
            moved = false;
            startX = e.clientX;
            startY = e.clientY;
            startLeft = rect.left;
            startTop = rect.top;
            pill.style.right = 'auto';
            pill.style.bottom = 'auto';
            pill.style.left = `${startLeft}px`;
            pill.style.top = `${startTop}px`;
            try { pill.setPointerCapture(e.pointerId); } catch (err) {}
        });

        pill.addEventListener('pointermove', (e) => {
            if (!dragging || e.pointerId !== activePointerId) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (Math.hypot(dx, dy) > 6) moved = true;
            if (!moved) return;

            const maxLeft = Math.max(8, window.innerWidth - pill.offsetWidth - 8);
            const maxTop = Math.max(8, window.innerHeight - pill.offsetHeight - 8);
            pill.style.left = `${Math.min(maxLeft, Math.max(8, startLeft + dx))}px`;
            pill.style.top = `${Math.min(maxTop, Math.max(8, startTop + dy))}px`;
        });

        const finishPointer = (e, isCancel = false) => {
            if (!dragging || e.pointerId !== activePointerId) return;
            dragging = false;
            activePointerId = null;
            try { pill.releasePointerCapture(e.pointerId); } catch (err) {}

            if (isCancel || moved) return;

            if (!pill.classList.contains('is-expanded')) {
                lastExpandTs = Date.now();
                expandAcousticsMiniPill();
            } else if (Date.now() - lastExpandTs > 260) {
                openAcousticsChamber();
            }
        };

        pill.addEventListener('pointerup', (e) => finishPointer(e, false));
        pill.addEventListener('pointercancel', (e) => finishPointer(e, true));
    }

    function buildListenTogetherBlockInternal() {
        if (!acousticsState.listenTogether) return '';
        const track = acousticsState.tracks[acousticsState.currentIndex];
        if (!track) return '';

        const audio = document.getElementById('acoustics-audio-el');
        const curClock = formatMusicClock(audio?.currentTime || 0);
        const durClock = formatMusicClock(isFinite(audio?.duration) ? audio.duration : 0);
        const playDesc = acousticsState.isPlaying ? '正在播放中' : '当前已暂停（停留在曲中）';

        const cleanLyrics = (acousticsState.lyrics || [])
            .map(l => l.text.trim())
            .filter(t => t && !/^(作词|作曲|编曲|制作人|混音|母带|录音|吉他|钢琴|弦乐|和声|统筹|出品|监制|OP|SP)\s*[:：]/i.test(t));

        let nowLyricBlock = '（该曲暂未加载到时间轴歌词）';
        if (acousticsState.activeLyricIdx >= 0 && acousticsState.lyrics.length > 0) {
            const start = Math.max(0, acousticsState.activeLyricIdx - 1);
            const end = Math.min(acousticsState.lyrics.length - 1, acousticsState.activeLyricIdx + 2);
            const snippet = [];
            for (let i = start; i <= end; i++) {
                const mark = i === acousticsState.activeLyricIdx ? '▶ 正在唱：' : '  ';
                snippet.push(`${mark}${acousticsState.lyrics[i].text}`);
            }
            nowLyricBlock = snippet.join('\n');
        }

        const fullLyricDigest = cleanLyrics.length > 0
            ? cleanLyrics.join(' / ').slice(0, 620)
            : '（暂无文字歌词，可根据曲名、歌手与音乐氛围感受意境）';

        return `\n\n【一起听歌 · 实时共听现场】
你正与对方开启「一起听歌」功能，双方耳机里同步流淌着同一首曲子：
- 曲目：《${track.name}》
- 歌手/乐手：${track.artist}
- 状态：${playDesc}（进度 ${curClock} / ${durClock}）
- 此刻耳畔旋律：
${nowLyricBlock}
- 歌曲歌词内容（供你理解这首歌在唱什么）：
${fullLyricDigest}

请自然保持你原本的人格与语气：你确实听得到这首歌，也知道这首歌的歌名、正在唱到的歌词以及整首歌表达的内容与情绪；如果对方聊起这首歌或在听歌氛围中对话，请温柔自然地呼应，不必像机器人一样生硬背诵数据。`;
    }

    // ================= 7. 对外挂载与启动初始化 =================
    window.__acousticsListenTogetherProvider = buildListenTogetherBlockInternal;

    Object.assign(window, {
        openAcousticsChamber,
        closeAcousticsChamber,
        toggleAcousticsPlay,
        playPrevAcousticsTrack,
        playNextAcousticsTrack,
        cycleAcousticsPlayMode,
        seekAcousticsProgress,
        openAcousticsDrawer,
        closeAcousticsDrawer,
        switchAcousticsDrawerTab,
        handleAcousticsLocalAudioUpload,
        openNeteaseLoginModal,
        closeNeteaseLoginModal,
        saveNeteaseApiBaseAndRefresh,
        startNeteaseQrLogin,
        fetchNeteaseUserPlaylists,
        logoutNeteaseAccount,
        setAcousticsTheme,
        toggleListenTogetherMode,
        collapseAcousticsMiniPill,
        dismissAcousticsMiniPill,
        playAcousticsTrackAt,
        setAcousticsPlayingState,
        syncListenTogetherUI
    });

    if (window.DossierBus && typeof window.DossierBus.registerOverlay === 'function') {
        window.DossierBus.registerOverlay('view-acoustics', closeAcousticsChamber);
    }

    // 恢复主题配色与拖拽监听
    let savedTheme = 'blue-black';
    try {
        const raw = localStorage.getItem(ACOUSTICS_THEME_LS_KEY);
        if (raw && ACOUSTICS_THEME_PALETTES[raw]) savedTheme = raw;
    } catch (e) {}
    setAcousticsTheme(savedTheme, false);
    if (typeof DossierDB !== 'undefined' && DossierDB.init) {
        DossierDB.init().then(() => DossierDB.get(ACOUSTICS_THEME_LS_KEY)).then(dbVal => {
            if (dbVal && ACOUSTICS_THEME_PALETTES[dbVal]) {
                setAcousticsTheme(dbVal, false);
            }
        }).catch(() => {});
    }

    syncListenTogetherUI();
    initAcousticsMiniPillDrag();
    if (typeof window.syncF2dVinylWidget === 'function') {
        window.syncF2dVinylWidget();
    }
})();
