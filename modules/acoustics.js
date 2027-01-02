/* =========================================================================
   DOSSIER MODULE // 音乐厅（现代主页 + 黑胶唱片与音乐海洋 + 封面动态取色）
   结构：音乐主页（推荐 / 歌单 / 本地 / 搜索） -> 点击单曲展开唱片海洋播放页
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

    function toHttpsUrl(url) {
        return String(url || '').trim().replace(/^http:\/\//i, 'https://');
    }

    // ================= 1. 挂载完整样式 =================
    const ACOUSTICS_CSS = `
        /* ================= 音乐模块根容器 ================= */
        #view-acoustics {
            --ac-accent: #2f6bff;
            --ac-accent-bright: #8ab8ff;
            --ac-accent-deep: #00237a;
            --ac-accent-rgb: 47, 107, 255;
            --ac-bright-rgb: 138, 184, 255;
            --ac-accent-fg: #ffffff;

            /* 音乐主页浅色极简默认变量（自动响应主站暗夜模式） */
            --ac-home-bg: #f4f6f9;
            --ac-home-surface: rgba(255, 255, 255, 0.88);
            --ac-home-surface-hover: #ffffff;
            --ac-home-line: rgba(18, 22, 30, 0.09);
            --ac-home-line-strong: rgba(18, 22, 30, 0.20);
            --ac-home-ink: #12151b;
            --ac-home-muted: #5e6675;

            display: none;
            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100%;
            background: var(--ac-home-bg);
            color: var(--ac-home-ink);
            z-index: 1050;
            overflow: hidden;
            box-sizing: border-box;
        }
        html[data-ui-theme="night"] #view-acoustics {
            --ac-home-bg: #080a0f;
            --ac-home-surface: rgba(20, 24, 32, 0.86);
            --ac-home-surface-hover: rgba(28, 34, 46, 0.94);
            --ac-home-line: rgba(255, 255, 255, 0.09);
            --ac-home-line-strong: rgba(255, 255, 255, 0.22);
            --ac-home-ink: #f1f4f8;
            --ac-home-muted: #8b93a0;
        }
        #view-acoustics.active { display: block; }

        /* ================= 第一层：音乐主页（推荐 / 歌单 / 本地） ================= */
        .ac-home-layer {
            width: 100%;
            max-width: 440px;
            height: 100%;
            margin: 0 auto;
            display: flex;
            flex-direction: column;
            padding-top: calc(12px + env(safe-area-inset-top, 0px));
            padding-bottom: env(safe-area-inset-bottom, 0px);
            box-sizing: border-box;
            position: relative;
            z-index: 2;
            overflow-x: hidden;
        }

        .ac-home-topbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 0 14px 10px 14px;
            border-bottom: 1px solid var(--ac-home-line);
            flex-shrink: 0;
        }
        .ac-home-back-btn {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            height: 32px;
            padding: 0 11px;
            border-radius: 16px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            color: var(--ac-home-ink);
            font-family: var(--font-sans);
            font-size: 8.5px;
            font-weight: 600;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: border-color 0.2s ease, background 0.2s ease;
        }
        .ac-home-back-btn:hover { border-color: var(--ac-home-line-strong); }
        .ac-home-back-btn svg {
            width: 13px;
            height: 13px;
            stroke: currentColor;
            stroke-width: 1.7;
            fill: none;
        }
        .ac-home-title {
            font-family: var(--font-sans);
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1.4px;
            color: var(--ac-home-ink);
        }
        .ac-home-account-btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            height: 32px;
            padding: 0 10px 0 5px;
            border-radius: 16px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            color: var(--ac-home-ink);
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            cursor: pointer;
            max-width: 130px;
        }
        .ac-home-account-av {
            width: 22px;
            height: 22px;
            border-radius: 50%;
            background: var(--ac-home-line);
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        .ac-home-account-av img { width: 100%; height: 100%; object-fit: cover; display: none; }
        .ac-home-account-av.has-img img { display: block; }
        .ac-home-account-av.has-img svg { display: none; }
        .ac-home-account-av svg { width: 11px; height: 11px; stroke: var(--ac-home-muted); fill: none; }
        .ac-home-account-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        .ac-home-tools {
            padding: 10px 14px 8px 14px;
            display: flex;
            flex-direction: column;
            gap: 9px;
            flex-shrink: 0;
        }
        .ac-search-row { display: flex; align-items: center; gap: 7px; }
        .ac-search-wrap { flex: 1; position: relative; display: flex; align-items: center; }
        .ac-search-wrap svg {
            position: absolute;
            left: 11px;
            width: 13px;
            height: 13px;
            stroke: var(--ac-home-muted);
            stroke-width: 1.7;
            fill: none;
            pointer-events: none;
        }
        .ac-search-input {
            width: 100%;
            height: 34px;
            padding: 0 28px 0 32px;
            border-radius: 17px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            color: var(--ac-home-ink);
            font-family: var(--font-sans);
            font-size: 10.5px;
            outline: none;
            box-sizing: border-box;
            transition: border-color 0.2s ease;
        }
        .ac-search-input:focus { border-color: var(--ac-home-line-strong); }
        .ac-search-input::placeholder { color: var(--ac-home-muted); opacity: 0.75; }
        .ac-search-clear {
            position: absolute;
            right: 8px;
            border: none;
            background: none;
            color: var(--ac-home-muted);
            font-size: 10px;
            cursor: pointer;
            display: none;
            padding: 3px 5px;
        }
        .ac-search-clear.visible { display: inline-block; }
        .ac-search-btn {
            height: 34px;
            padding: 0 13px;
            border-radius: 17px;
            background: var(--ac-home-ink);
            border: 1px solid var(--ac-home-ink);
            color: var(--ac-home-bg);
            font-family: var(--font-sans);
            font-size: 8.5px;
            font-weight: 600;
            letter-spacing: 0.5px;
            cursor: pointer;
            flex-shrink: 0;
        }

        .ac-home-tabs {
            display: flex;
            gap: 6px;
            padding: 3px;
            border-radius: 10px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
        }
        .ac-home-tab {
            flex: 1;
            height: 28px;
            border: none;
            border-radius: 7px;
            background: transparent;
            color: var(--ac-home-muted);
            font-family: var(--font-sans);
            font-size: 9px;
            font-weight: 600;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: background 0.18s ease, color 0.18s ease;
        }
        .ac-home-tab.active {
            background: var(--ac-home-ink);
            color: var(--ac-home-bg);
        }

        .ac-home-scroll {
            flex: 1;
            min-height: 0;
            width: 100%;
            overflow-y: auto;
            overflow-x: hidden;
            scrollbar-width: none;
            padding: 6px 14px 86px 14px;
            display: flex;
            flex-direction: column;
            gap: 16px;
            box-sizing: border-box;
        }
        .ac-home-scroll::-webkit-scrollbar { display: none; }
        .ac-home-scroll > section,
        .ac-home-scroll > div {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
        }

        .ac-section-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 8px;
        }
        .ac-section-title {
            font-family: var(--font-sans);
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.8px;
            color: var(--ac-home-ink);
        }
        .ac-section-action {
            padding: 3px 9px;
            border-radius: 12px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            color: var(--ac-home-muted);
            font-family: var(--font-sans);
            font-size: 7.5px;
            font-weight: 600;
            cursor: pointer;
        }
        .ac-section-action:hover {
            color: var(--ac-home-ink);
            border-color: var(--ac-home-line-strong);
        }

        .ac-h-scroll {
            display: flex;
            gap: 10px;
            overflow-x: auto;
            scrollbar-width: none;
            padding-bottom: 2px;
        }
        .ac-h-scroll::-webkit-scrollbar { display: none; }
        .ac-rec-pl-card {
            width: 112px;
            flex-shrink: 0;
            display: flex;
            flex-direction: column;
            gap: 6px;
            cursor: pointer;
        }
        .ac-rec-pl-cover {
            width: 112px;
            height: 112px;
            border-radius: 10px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            overflow: hidden;
            position: relative;
        }
        .ac-rec-pl-cover img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
            transition: transform 0.35s ease;
        }
        .ac-rec-pl-card:hover .ac-rec-pl-cover img { transform: scale(1.04); }
        .ac-rec-pl-badge {
            position: absolute;
            right: 5px;
            bottom: 5px;
            padding: 1.5px 6px;
            border-radius: 8px;
            background: rgba(10, 12, 18, 0.65);
            backdrop-filter: blur(6px);
            color: #ffffff;
            font-family: var(--font-typewriter);
            font-size: 6.5px;
        }
        .ac-rec-pl-name {
            font-family: var(--font-sans);
            font-size: 9px;
            font-weight: 600;
            line-height: 1.38;
            color: var(--ac-home-ink);
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }

        .ac-pl-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            width: 100%;
            box-sizing: border-box;
        }
        .ac-pl-grid-card {
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            border-radius: 12px;
            padding: 8px;
            display: flex;
            flex-direction: column;
            gap: 7px;
            cursor: pointer;
            min-width: 0;
            overflow: hidden;
            box-sizing: border-box;
            transition: border-color 0.2s ease, transform 0.2s ease;
        }
        .ac-pl-grid-card:hover {
            border-color: var(--ac-home-line-strong);
            transform: translateY(-1px);
        }
        .ac-pl-grid-cover {
            width: 100%;
            aspect-ratio: 1 / 1;
            border-radius: 8px;
            overflow: hidden;
            background: var(--ac-home-line);
        }
        .ac-pl-grid-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .ac-pl-grid-name {
            font-family: var(--font-sans);
            font-size: 9.5px;
            font-weight: 700;
            color: var(--ac-home-ink);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ac-pl-grid-sub {
            font-family: var(--font-typewriter);
            font-size: 7px;
            color: var(--ac-home-muted);
        }

        .ac-detail-hero {
            display: flex;
            gap: 12px;
            padding: 12px;
            border-radius: 12px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            align-items: center;
        }
        .ac-detail-cover {
            width: 72px;
            height: 72px;
            border-radius: 9px;
            object-fit: cover;
            background: var(--ac-home-line);
            flex-shrink: 0;
        }
        .ac-detail-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
        .ac-detail-name {
            font-family: var(--font-sans);
            font-size: 12px;
            font-weight: 700;
            color: var(--ac-home-ink);
            line-height: 1.35;
        }
        .ac-detail-sub { font-family: var(--font-typewriter); font-size: 7.5px; color: var(--ac-home-muted); }

        .ac-track-list { display: flex; flex-direction: column; gap: 7px; }
        .ac-home-track-row {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 10px;
            border-radius: 10px;
            background: var(--ac-home-surface);
            border: 1px solid var(--ac-home-line);
            cursor: pointer;
            transition: border-color 0.18s ease, background 0.18s ease;
        }
        .ac-home-track-row:hover {
            background: var(--ac-home-surface-hover);
            border-color: var(--ac-home-line-strong);
        }
        .ac-home-track-row.is-active {
            border-color: var(--ac-accent);
            background: rgba(var(--ac-accent-rgb), 0.10);
        }
        .ac-track-thumb {
            width: 40px;
            height: 40px;
            border-radius: 7px;
            background: var(--ac-home-line);
            overflow: hidden;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .ac-track-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .ac-track-thumb svg { width: 16px; height: 16px; stroke: var(--ac-home-muted); fill: none; }
        .ac-track-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .ac-track-name {
            font-family: var(--font-sans);
            font-size: 10.5px;
            font-weight: 600;
            color: var(--ac-home-ink);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ac-home-track-row.is-active .ac-track-name { color: var(--ac-accent); }
        .ac-track-artist {
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            color: var(--ac-home-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ac-track-tag {
            font-family: var(--font-typewriter);
            font-size: 7px;
            color: var(--ac-home-muted);
            flex-shrink: 0;
            padding: 2px 7px;
            border-radius: 10px;
            border: 1px solid var(--ac-home-line);
        }
        .ac-home-track-row.is-active .ac-track-tag {
            color: var(--ac-accent);
            border-color: var(--ac-accent);
        }
        .ac-h-scroll { max-width: 100%; box-sizing: border-box; }
        .ac-home-track-row,
        .ac-detail-hero {
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
        }
        .ac-track-del-btn {
            font-family: var(--font-sans);
            font-size: 7.5px;
            color: var(--ac-home-muted);
            background: transparent;
            border: 1px solid var(--ac-home-line);
            border-radius: 10px;
            padding: 2px 7px;
            cursor: pointer;
            flex-shrink: 0;
            transition: color 0.18s ease, border-color 0.18s ease;
        }
        .ac-track-del-btn:hover {
            color: #d9414d;
            border-color: rgba(217, 65, 77, 0.45);
        }

        .ac-empty-box {
            padding: 36px 14px;
            text-align: center;
            border-radius: 12px;
            border: 1px dashed var(--ac-home-line-strong);
            font-family: var(--font-typewriter);
            font-size: 8.5px;
            color: var(--ac-home-muted);
            line-height: 1.85;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 10px;
        }

        /* 主页底部正在播放胶囊条 */
        .ac-home-nowbar {
            display: none;
            position: absolute;
            left: 14px;
            right: 14px;
            bottom: calc(14px + env(safe-area-inset-bottom, 0px));
            height: 54px;
            padding: 0 10px 0 8px;
            border-radius: 27px;
            background: rgba(12, 14, 20, 0.90);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.34);
            color: #ffffff;
            align-items: center;
            gap: 10px;
            z-index: 12;
            cursor: pointer;
            box-sizing: border-box;
            transition: border-color 0.5s ease;
        }
        .ac-home-nowbar.visible { display: flex; }
        .ac-nowbar-cover {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            overflow: hidden;
            background: rgba(var(--ac-accent-rgb), 0.25);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.55);
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            animation: slowOrbitSpin 22s linear infinite;
            animation-play-state: paused;
        }
        #view-acoustics.is-playing .ac-nowbar-cover { animation-play-state: running; }
        .ac-nowbar-cover img { width: 100%; height: 100%; object-fit: cover; display: none; }
        .ac-nowbar-cover.has-img img { display: block; }
        .ac-nowbar-cover.has-img svg { display: none; }
        .ac-nowbar-cover svg { width: 16px; height: 16px; stroke: var(--ac-accent-bright); fill: none; }
        .ac-nowbar-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .ac-nowbar-title {
            font-family: var(--font-sans);
            font-size: 10.5px;
            font-weight: 700;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ac-nowbar-sub {
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            color: rgba(255, 255, 255, 0.62);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ac-nowbar-ops { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
        .ac-nowbar-btn {
            width: 30px;
            height: 30px;
            border-radius: 50%;
            border: 1px solid rgba(255, 255, 255, 0.22);
            background: rgba(255, 255, 255, 0.08);
            color: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
        }
        .ac-nowbar-btn.primary {
            background: var(--ac-accent);
            border-color: rgba(var(--ac-bright-rgb), 0.72);
        }
        .ac-nowbar-btn svg { width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.8; }

        /* ================= 第二层：圆形黑胶唱片 × 音乐海洋播放页 ================= */
        .ac-player-overlay {
            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100%;
            z-index: 25;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            background:
                radial-gradient(ellipse 92% 52% at 50% 66%, rgba(var(--ac-accent-rgb), 0.22) 0%, rgba(var(--ac-accent-rgb), 0.05) 54%, transparent 80%),
                #07090e;
            transform: translateY(104%);
            opacity: 0;
            pointer-events: none;
            transition: transform 0.38s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease, background 0.7s ease;
            overflow: hidden;
        }
        .ac-player-overlay.open {
            transform: translateY(0);
            opacity: 1;
            pointer-events: auto;
        }

        /* 极柔和的封面氛围底光 */
        .ac-cover-blur-ambient {
            position: absolute;
            inset: -32px;
            background-size: cover;
            background-position: center;
            filter: blur(58px) saturate(125%);
            opacity: 0.14;
            pointer-events: none;
            z-index: 0;
            transition: opacity 0.65s ease;
        }

        /* 音乐海洋 Canvas（位于唱片下方与四周，托举环绕唱片） */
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
            z-index: 3;
            width: 100%;
            max-width: 440px;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: calc(16px + env(safe-area-inset-top, 0px)) 18px calc(22px + env(safe-area-inset-bottom, 0px)) 18px;
            box-sizing: border-box;
        }

        .acoustics-top-bar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 8px;
            position: relative;
            z-index: 6;
        }
        .acoustics-pill-btn {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            height: 32px;
            padding: 0 12px;
            border-radius: 18px;
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.16);
            color: #f4f6fa;
            font-family: var(--font-sans);
            font-size: 8.5px;
            font-weight: 600;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: border-color 0.25s ease, background 0.25s ease;
        }
        .acoustics-pill-btn:hover {
            background: rgba(255, 255, 255, 0.12);
            border-color: rgba(var(--ac-bright-rgb), 0.55);
        }
        .acoustics-pill-btn svg {
            width: 13px;
            height: 13px;
            stroke: currentColor;
            stroke-width: 1.7;
            fill: none;
        }

        .acoustics-together-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            height: 32px;
            padding: 0 12px;
            border-radius: 18px;
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.16);
            color: rgba(255, 255, 255, 0.72);
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            letter-spacing: 0.6px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .acoustics-together-pill.is-shared {
            background: rgba(var(--ac-accent-rgb), 0.28);
            border-color: rgba(var(--ac-bright-rgb), 0.58);
            color: #ffffff;
        }
        .acoustics-together-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: currentColor;
            opacity: 0.5;
        }
        .acoustics-together-pill.is-shared .acoustics-together-dot {
            opacity: 1;
            background: var(--ac-accent-bright);
        }

        /* 中心黑胶唱片舞台（悬浮于音乐海洋之上） */
        .ac-vinyl-stage {
            flex: 1;
            min-height: 0;
            width: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 26px;
            position: relative;
            z-index: 4;
            padding-top: 4px;
        }

        .ac-vinyl-float-wrap {
            position: relative;
            width: 224px;
            height: 224px;
            display: flex;
            align-items: center;
            justify-content: center;
            animation: vinylOceanFloat 4.8s ease-in-out infinite;
            animation-play-state: paused;
        }
        #view-acoustics.is-playing .ac-vinyl-float-wrap { animation-play-state: running; }
        @keyframes vinylOceanFloat {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-7px); }
        }

        /* 唱片底部的海面微光倒影 */
        .ac-vinyl-sea-glow {
            position: absolute;
            bottom: -26px;
            left: 50%;
            transform: translateX(-50%);
            width: 196px;
            height: 26px;
            border-radius: 50%;
            background: radial-gradient(ellipse at center, rgba(var(--ac-bright-rgb), 0.42) 0%, rgba(var(--ac-accent-rgb), 0.14) 48%, transparent 74%);
            filter: blur(8px);
            pointer-events: none;
            opacity: 0.72;
            transition: background 0.65s ease;
        }

        /* 唱片本体：极简细纹黑胶 + 丝光折影 */
        .ac-vinyl-disc {
            position: relative;
            width: 214px;
            height: 214px;
            border-radius: 50%;
            background:
                conic-gradient(
                    from 35deg,
                    rgba(255, 255, 255, 0.00) 0deg,
                    rgba(var(--ac-bright-rgb), 0.16) 36deg,
                    rgba(255, 255, 255, 0.02) 78deg,
                    rgba(255, 255, 255, 0.00) 180deg,
                    rgba(var(--ac-bright-rgb), 0.13) 216deg,
                    rgba(255, 255, 255, 0.00) 260deg,
                    rgba(255, 255, 255, 0.00) 360deg
                ),
                repeating-radial-gradient(
                    circle at center,
                    rgba(255, 255, 255, 0.055) 0px,
                    rgba(255, 255, 255, 0.055) 0.7px,
                    transparent 0.7px,
                    transparent 4.2px
                ),
                radial-gradient(circle at center, #141720 0%, #090b10 72%, #111520 100%);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.36);
            box-shadow:
                0 18px 42px rgba(0, 0, 0, 0.55),
                0 0 28px rgba(var(--ac-accent-rgb), 0.18),
                inset 0 0 0 4px rgba(255, 255, 255, 0.03);
            display: flex;
            align-items: center;
            justify-content: center;
            animation: slowOrbitSpin 24s linear infinite;
            animation-play-state: paused;
            transition: border-color 0.6s ease, box-shadow 0.6s ease;
        }
        #view-acoustics.is-playing .ac-vinyl-disc { animation-play-state: running; }

        @keyframes slowOrbitSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        /* 唱片正中央的圆形歌曲封面 */
        .ac-vinyl-cover-ring {
            position: relative;
            width: 118px;
            height: 118px;
            border-radius: 50%;
            overflow: hidden;
            border: 1.5px solid rgba(var(--ac-bright-rgb), 0.62);
            background: radial-gradient(circle at 35% 30%, rgba(var(--ac-accent-rgb), 0.38), #0d1018 78%);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 0 0 5px rgba(8, 10, 16, 0.72);
            transition: border-color 0.6s ease;
        }
        .ac-vinyl-cover-ring img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: none;
        }
        .ac-vinyl-cover-ring.has-img img { display: block; }
        .ac-vinyl-cover-ring.has-img svg { display: none; }
        .ac-vinyl-cover-ring svg {
            width: 30px;
            height: 30px;
            stroke: var(--ac-accent-bright);
            stroke-width: 1.3;
            fill: none;
            opacity: 0.85;
        }

        /* 唱片轴心小孔 */
        .ac-vinyl-spindle {
            position: absolute;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            background: #080a0f;
            border: 1.5px solid rgba(255, 255, 255, 0.55);
            box-shadow: 0 0 0 2px rgba(8, 10, 16, 0.5);
            z-index: 3;
            pointer-events: none;
        }

        /* 歌词区（通透干净） */
        .acoustics-lyric-stage {
            width: 100%;
            min-height: 46px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 5px;
            padding: 0 10px;
            text-align: center;
            position: relative;
            z-index: 6;
        }
        .acoustics-lyric-now {
            font-family: var(--font-serif);
            font-size: 13.5px;
            font-weight: 600;
            letter-spacing: 0.8px;
            color: #ffffff;
            text-shadow: 0 1px 14px rgba(var(--ac-accent-rgb), 0.45);
            line-height: 1.5;
            min-height: 20px;
        }
        .acoustics-lyric-next {
            font-family: var(--font-typewriter);
            font-size: 9px;
            letter-spacing: 0.5px;
            color: rgba(255, 255, 255, 0.54);
            min-height: 14px;
        }

        /* 底部极简线条玻璃播控栏 */
        .acoustics-deck {
            width: 100%;
            background: rgba(10, 13, 20, 0.56);
            backdrop-filter: blur(22px);
            -webkit-backdrop-filter: blur(22px);
            border: 1px solid rgba(255, 255, 255, 0.13);
            border-radius: 18px;
            padding: 14px 16px;
            display: flex;
            flex-direction: column;
            gap: 11px;
            position: relative;
            z-index: 6;
            transition: border-color 0.5s ease;
        }
        .acoustics-track-head {
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            gap: 3px;
        }
        .acoustics-track-title {
            width: 100%;
            font-family: var(--font-sans);
            font-size: 13.5px;
            font-weight: 700;
            letter-spacing: 0.5px;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .acoustics-track-artist {
            width: 100%;
            font-family: var(--font-typewriter);
            font-size: 8.5px;
            color: rgba(255, 255, 255, 0.58);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .acoustics-progress-row { display: flex; align-items: center; gap: 8px; }
        .acoustics-time-label {
            font-family: var(--font-typewriter);
            font-size: 8px;
            color: rgba(255, 255, 255, 0.56);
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
            background: var(--ac-accent-bright);
            border: 1.5px solid #ffffff;
            cursor: pointer;
        }

        .acoustics-controls-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 2px 6px 0 6px;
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
            transition: all 0.2s ease;
        }
        .acoustics-icon-btn:hover {
            background: rgba(255, 255, 255, 0.09);
            border-color: rgba(var(--ac-bright-rgb), 0.35);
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
            background: var(--ac-accent);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.65);
            color: var(--ac-accent-fg);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: transform 0.2s ease, background 0.5s ease;
        }
        .acoustics-play-btn:hover { transform: scale(1.05); }
        .acoustics-play-btn svg {
            width: 19px;
            height: 19px;
            stroke: currentColor;
            stroke-width: 1.8;
            fill: currentColor;
        }

        /* ================= 播放队列抽屉与扫码弹窗 ================= */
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
            height: 68dvh;
            background: #080a10;
            border: 1px solid rgba(var(--ac-bright-rgb, 138, 184, 255), 0.22);
            border-bottom: none;
            border-radius: 16px 16px 0 0;
            padding: 14px 16px 20px 16px;
            display: flex;
            flex-direction: column;
            gap: 10px;
            color: #f4f6fa;
            box-sizing: border-box;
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
        .acoustics-song-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 9px 11px;
            border-radius: 9px;
            background: rgba(255, 255, 255, 0.035);
            border: 1px solid rgba(255, 255, 255, 0.09);
            color: #f4f6fa;
            cursor: pointer;
            transition: background 0.18s ease, border-color 0.18s ease;
        }
        .acoustics-song-row:hover { background: rgba(255, 255, 255, 0.08); }
        .acoustics-song-row.is-current {
            background: rgba(var(--ac-accent-rgb, 47, 107, 255), 0.28);
            border-color: rgba(var(--ac-bright-rgb, 138, 184, 255), 0.62);
        }
        .song-title {
            font-family: var(--font-sans);
            font-size: 10.5px;
            font-weight: 600;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .song-sub {
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            color: rgba(255, 255, 255, 0.52);
            margin-top: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        #netease-login-modal {
            --ink: #f4f6fa;
            --ink-muted: rgba(255, 255, 255, 0.56);
            background: rgba(0, 0, 0, 0.72);
            z-index: 1260;
        }
        #netease-login-modal .memory-modal-sheet {
            background: #0a0c12 !important;
            border: 1px solid rgba(255, 255, 255, 0.18) !important;
            color: #f4f6fa !important;
        }
        #netease-login-modal .editor-input {
            background: rgba(255, 255, 255, 0.07) !important;
            border: 1px solid rgba(255, 255, 255, 0.18) !important;
            color: #ffffff !important;
        }
        #netease-login-modal .setting-btn,
        #netease-login-modal .editor-primary-btn,
        #netease-login-modal .primary-glass-btn {
            background: #1d4ed8 !important;
            border: 1px solid rgba(147, 197, 253, 0.55) !important;
            color: #ffffff !important;
        }
        .netease-qr-frame {
            width: 172px;
            height: 172px;
            margin: 4px auto;
            border-radius: 10px;
            background: #ffffff;
            border: 1px solid rgba(255, 255, 255, 0.3);
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
        }
        .netease-qr-frame img { width: 158px; height: 158px; object-fit: contain; display: none; }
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

        .acoustics-theme-section {
            margin-top: 4px;
            padding-top: 10px;
            border-top: 1px dashed rgba(255, 255, 255, 0.14);
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .acoustics-theme-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 6px;
        }
        .acoustics-theme-chip {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            padding: 7px 6px;
            border-radius: 7px;
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.12);
            color: rgba(255, 255, 255, 0.72);
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            cursor: pointer;
            transition: border-color 0.2s ease, background 0.2s ease, color 0.2s ease;
        }
        .acoustics-theme-chip.active {
            border-color: #60a5fa;
            background: rgba(37, 99, 235, 0.26);
            color: #ffffff;
        }
        .acoustics-swatch-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            flex-shrink: 0;
        }

        /* ================= 原版精致悬浮动态小提琴迷你控制台（保留原质感 + 随封面换色） ================= */
        #acoustics-mini-pill {
            --ac-accent: #002FA7;
            --ac-accent-bright: #5a94ff;
            --ac-accent-rgb: 0, 47, 167;
            --ac-bright-rgb: 90, 148, 255;
            --ac-violin-stroke: #4d85ff;
            --ac-violin-string: #a6c6ff;
            --ac-spark-fill: #ffffff;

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

        #acoustics-mini-pill .mini-violin-svg [stroke]:not([stroke="none"]):not([stroke^="url("]) { stroke: var(--ac-violin-stroke) !important; }
        #acoustics-mini-pill .mini-violin-svg .mini-violin-string { stroke: var(--ac-violin-string) !important; }
        #acoustics-mini-pill .mini-violin-svg .mini-violin-spark {
            fill: var(--ac-spark-fill) !important;
            stroke: var(--ac-violin-stroke) !important;
            stroke-width: 0.78px;
        }
        #acoustics-mini-pill .mini-violin-svg .mini-violin-note { fill: var(--ac-violin-stroke) !important; }
        #acoustics-mini-pill .mini-vinyl-disc svg [stroke]:not([stroke="none"]) { stroke: var(--ac-violin-stroke) !important; }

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
                radial-gradient(circle at 12% 16%, rgba(var(--ac-accent-rgb), 0.32) 0%, transparent 56%),
                radial-gradient(circle at 92% 92%, rgba(var(--ac-bright-rgb), 0.14) 0%, transparent 52%),
                rgba(8, 10, 16, 0.92);
            backdrop-filter: blur(22px) saturate(165%);
            -webkit-backdrop-filter: blur(22px) saturate(165%);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.40);
            color: #f4f6fa;
            justify-content: flex-start;
            overflow: hidden;
        }
        #acoustics-mini-pill.is-expanded.is-playing { border-color: rgba(var(--ac-bright-rgb), 0.65); }
        #acoustics-mini-pill.is-expanded::before {
            content: '';
            position: absolute;
            top: 0;
            left: 14px;
            right: 14px;
            height: 1px;
            background: linear-gradient(90deg, transparent, rgba(var(--ac-bright-rgb), 0.82), transparent);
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
            background: rgba(var(--ac-accent-rgb), 0.22);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.42);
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
            color: var(--ac-accent-bright);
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
            background: linear-gradient(90deg, var(--ac-accent) 0%, var(--ac-accent-bright) 100%);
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
            background: var(--ac-accent-bright);
            border-radius: 1px;
            opacity: 0.72;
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
            border-color: rgba(var(--ac-bright-rgb), 0.65);
            background: rgba(var(--ac-accent-rgb), 0.28);
            color: #ffffff;
        }
        .mini-ctrl-btn.is-shared,
        .mini-ctrl-btn.is-play-main {
            background: var(--ac-accent);
            border-color: rgba(var(--ac-bright-rgb), 0.65);
            color: var(--ac-accent-fg, #ffffff);
        }
        .mini-ctrl-btn.is-play-main { width: 28px; }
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
    `;

    if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
        window.DossierBus.mountStyle('dossier-acoustics-style', ACOUSTICS_CSS);
    } else {
        const st = document.createElement('style');
        st.id = 'dossier-acoustics-style';
        st.textContent = ACOUSTICS_CSS;
        document.head.appendChild(st);
    }

    // ================= 2. 挂载 DOM（主页 + 黑胶唱片海洋播放页 + 歌单抽屉 + 扫码弹窗 + 原版悬浮小提琴） =================
    const ACOUSTICS_HTML = `
    <div id="view-acoustics">
        <audio id="acoustics-audio-el" preload="metadata"></audio>
        <input type="file" id="acoustics-local-picker" accept="audio/*" multiple style="display:none;" onchange="handleAcousticsLocalAudioUpload(event)">

        <!-- ================= 第一层：音乐主页 ================= -->
        <div class="ac-home-layer" id="ac-home-layer">
            <header class="ac-home-topbar">
                <button type="button" class="ac-home-back-btn" id="ac-home-back-btn" onclick="handleAcousticsHomeBack()">
                    <svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                    <span id="ac-home-back-text">返回</span>
                </button>
                <span class="ac-home-title" id="ac-home-header-title">MUSIC // 音乐</span>
                <button type="button" class="ac-home-account-btn" onclick="openNeteaseLoginModal()" title="网易云账号与配色设置">
                    <div class="ac-home-account-av" id="acoustics-user-avatar">
                        <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>
                        <img id="acoustics-user-avatar-img" src="" alt="User">
                    </div>
                    <span class="ac-home-account-name" id="acoustics-user-name">登录</span>
                </button>
            </header>

            <div class="ac-home-tools" id="ac-home-tools">
                <div class="ac-search-row">
                    <div class="ac-search-wrap">
                        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input type="text" class="ac-search-input" id="ac-search-input" placeholder="搜索歌曲、歌手或专辑..." oninput="onAcousticsSearchInput(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();executeAcousticsSearch();}">
                        <button type="button" class="ac-search-clear" id="ac-search-clear" onclick="clearAcousticsSearch()">✕</button>
                    </div>
                    <button type="button" class="ac-search-btn" onclick="executeAcousticsSearch()">搜索</button>
                </div>

                <div class="ac-home-tabs" id="ac-home-tabs">
                    <button type="button" class="ac-home-tab active" data-actab="discover" onclick="switchAcousticsHomeTab('discover')">推荐</button>
                    <button type="button" class="ac-home-tab" data-actab="playlists" onclick="switchAcousticsHomeTab('playlists')">歌单</button>
                    <button type="button" class="ac-home-tab" data-actab="local" onclick="switchAcousticsHomeTab('local')">本地音频</button>
                </div>
            </div>

            <main class="ac-home-scroll" id="ac-home-content"></main>

            <!-- 主页底部当前播放条（点击展开播放界面） -->
            <div class="ac-home-nowbar" id="ac-home-nowbar" onclick="openAcousticsPlayerView()">
                <div class="ac-nowbar-cover" id="ac-nowbar-cover">
                    <svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    <img id="ac-nowbar-cover-img" src="" alt="">
                </div>
                <div class="ac-nowbar-meta">
                    <div class="ac-nowbar-title" id="ac-nowbar-title">尚未播放</div>
                    <div class="ac-nowbar-sub" id="ac-nowbar-sub">轻触展开播放界面</div>
                </div>
                <div class="ac-nowbar-ops" onclick="event.stopPropagation()">
                    <button type="button" class="ac-nowbar-btn primary" onclick="toggleAcousticsPlay()" title="播放 / 暂停">
                        <svg id="ac-nowbar-play-icon" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/></svg>
                    </button>
                    <button type="button" class="ac-nowbar-btn" onclick="playNextAcousticsTrack()" title="下一曲">
                        <svg viewBox="0 0 24 24"><polygon points="5 4 15 12 5 20 5 4" fill="currentColor" stroke="none"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
                    </button>
                </div>
            </div>
        </div>

        <!-- ================= 第二层：黑胶唱片 × 音乐海洋播放页 ================= -->
        <div class="ac-player-overlay" id="ac-player-overlay">
            <div class="ac-cover-blur-ambient" id="ac-cover-blur-ambient"></div>
            <canvas id="acoustics-notes-canvas"></canvas>

            <div class="acoustics-shell">
                <header class="acoustics-top-bar">
                    <button type="button" class="acoustics-pill-btn" onclick="closeAcousticsPlayerView()" title="收起回到音乐主页">
                        <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
                        <span>收起</span>
                    </button>

                    <button type="button" class="acoustics-together-pill is-shared" id="acoustics-together-btn" onclick="toggleListenTogetherMode()">
                        <span class="acoustics-together-dot"></span>
                        <span id="acoustics-together-label">一起听歌 · 已开启</span>
                    </button>

                    <button type="button" class="acoustics-pill-btn" onclick="openNeteaseLoginModal()" title="配色与账号设置">
                        <span id="ac-color-mode-tag">封面随色</span>
                    </button>
                </header>

                <!-- 居中圆形黑胶唱片（由下方音乐海洋托举、声波环绕） -->
                <main class="ac-vinyl-stage">
                    <div class="ac-vinyl-float-wrap" id="ac-vinyl-anchor">
                        <div class="ac-vinyl-sea-glow"></div>
                        <div class="ac-vinyl-disc">
                            <div class="ac-vinyl-cover-ring" id="ac-vinyl-cover-box">
                                <svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                                <img id="ac-vinyl-cover-img" src="" alt="Cover">
                            </div>
                            <span class="ac-vinyl-spindle"></span>
                        </div>
                    </div>

                    <div class="acoustics-lyric-stage">
                        <div class="acoustics-lyric-now" id="acoustics-lyric-now">等待旋律响起</div>
                        <div class="acoustics-lyric-next" id="acoustics-lyric-next">海浪与色彩随封面流转</div>
                    </div>
                </main>

                <footer class="acoustics-deck">
                    <div class="acoustics-track-head">
                        <div class="acoustics-track-title" id="acoustics-track-title">尚未选取曲目</div>
                        <div class="acoustics-track-artist" id="acoustics-track-artist">点击主页歌曲开始播放</div>
                    </div>

                    <div class="acoustics-progress-row">
                        <span class="acoustics-time-label" id="acoustics-time-cur">00:00</span>
                        <input type="range" class="acoustics-seek-slider" id="acoustics-seek-bar" min="0" max="100" value="0" oninput="seekAcousticsProgress(this.value)">
                        <span class="acoustics-time-label right" id="acoustics-time-dur">00:00</span>
                    </div>

                    <div class="acoustics-controls-row">
                        <button type="button" class="acoustics-icon-btn" id="acoustics-mode-btn" onclick="cycleAcousticsPlayMode()" title="顺序循环">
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
                        <button type="button" class="acoustics-icon-btn" onclick="openAcousticsDrawer()" title="当前播放队列">
                            <svg viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    </div>

    <!-- 播放队列抽屉 -->
    <div class="acoustics-drawer-overlay" id="acoustics-drawer-overlay" onclick="if(event.target === this) closeAcousticsDrawer()">
        <div class="acoustics-drawer-sheet">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.12); padding-bottom:8px;">
                <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;">播放队列 (<span id="ac-track-count">0</span>)</span>
                <div style="display:flex; gap:6px; align-items:center;">
                    <button type="button" class="btn-sub-action" style="padding:3px 8px; font-size:7.5px; color:#f4f6fa; background:rgba(255,255,255,0.06); border-color:rgba(255,255,255,0.2);" onclick="document.getElementById('acoustics-local-picker').click()">+ 导入本地音频</button>
                    <button type="button" class="memory-modal-close" style="color:rgba(255,255,255,0.7);" onclick="closeAcousticsDrawer()">✕</button>
                </div>
            </div>
            <div class="acoustics-list-scroll" id="acoustics-tracks-host"></div>
        </div>
    </div>

    <!-- 网易云扫码登录 & 配色设置弹窗 -->
    <div class="memory-modal-overlay" id="netease-login-modal" onclick="if(event.target === this) closeNeteaseLoginModal()">
        <div class="memory-modal-sheet">
            <div class="memory-modal-head">
                <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;">网易云账号与色彩设置</span>
                <button type="button" class="memory-modal-close" onclick="closeNeteaseLoginModal()">✕</button>
            </div>

            <div class="editor-field">
                <label class="editor-label">API NODE / 接口地址（留空使用内置节点）</label>
                <div class="input-action-bar">
                    <input type="text" class="editor-input" id="netease-api-base" style="flex:1;" placeholder="留空即用默认内置节点，或填自定义地址">
                    <button type="button" class="setting-btn" onclick="saveNeteaseApiBaseAndRefresh()">保存</button>
                </div>
            </div>

            <div id="netease-logged-in-box" style="display:none; flex-direction:column; gap:10px; padding:10px; border-radius:10px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.14);">
                <div style="display:flex; align-items:center; gap:10px;">
                    <img id="netease-profile-img" src="" style="width:42px; height:42px; border-radius:50%; object-fit:cover;">
                    <div style="min-width:0; flex:1;">
                        <div style="font-family:var(--font-sans); font-size:11px; font-weight:700;" id="netease-profile-nick">--</div>
                        <div style="font-family:var(--font-typewriter); font-size:7.5px; opacity:0.65;" id="netease-profile-uid">UID // --</div>
                    </div>
                </div>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="primary-glass-btn" style="flex:1;" onclick="fetchNeteaseUserPlaylists(true)">刷新歌单与推荐</button>
                    <button type="button" class="editor-delete-btn" onclick="logoutNeteaseAccount()">退出登录</button>
                </div>
            </div>

            <div id="netease-qr-box" style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                <div class="netease-qr-frame" id="netease-qr-frame">
                    <span class="qr-placeholder">点击下方生成网易云二维码</span>
                    <img id="netease-qr-img" src="" alt="Netease QR">
                </div>
                <div id="netease-qr-status" style="font-family:var(--font-typewriter); font-size:8px; opacity:0.7; text-align:center;">
                    请使用网易云音乐 App 扫码登录
                </div>
                <button type="button" class="editor-primary-btn" style="width:100%;" id="btn-gen-netease-qr" onclick="startNeteaseQrLogin()">生成 / 刷新二维码</button>
            </div>

            <div class="acoustics-theme-section">
                <span class="editor-label">COLOR MODE / 海洋与悬浮小提琴配色</span>
                <div class="acoustics-theme-grid" id="acoustics-theme-grid">
                    <button type="button" class="acoustics-theme-chip active" data-ac-theme="cover-sync" onclick="setAcousticsTheme('cover-sync')">
                        <span class="acoustics-swatch-dot" style="background:linear-gradient(135deg,#60a5fa,#a78bfa);"></span>
                        <span>封面随色</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="blue-black" onclick="setAcousticsTheme('blue-black')">
                        <span class="acoustics-swatch-dot" style="background:#2f6bff;"></span>
                        <span>静海蓝</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="red-black" onclick="setAcousticsTheme('red-black')">
                        <span class="acoustics-swatch-dot" style="background:#d9414d;"></span>
                        <span>暗绯红</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="cyan-black" onclick="setAcousticsTheme('cyan-black')">
                        <span class="acoustics-swatch-dot" style="background:#22b8cf;"></span>
                        <span>松青色</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="violet-black" onclick="setAcousticsTheme('violet-black')">
                        <span class="acoustics-swatch-dot" style="background:#9d7cf4;"></span>
                        <span>暮紫色</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="mono-black" onclick="setAcousticsTheme('mono-black')">
                        <span class="acoustics-swatch-dot" style="background:#e2e8f0;"></span>
                        <span>月光白</span>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- 原版精细纯线条悬浮动态小提琴迷你控制台 -->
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
                    <div class="mini-lyric-line" id="mini-lyric-line">轻触展开播放界面</div>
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

    // ================= 3. 核心状态管理 =================
    const BUILTIN_NETEASE_API_BASE = 'https://api-enhanced-ob6b.onrender.com';
    const ACOUSTICS_THEME_LS_KEY = 'dossier_acoustics_theme';

    const FIXED_PALETTES = {
        'blue-black':   { h: 222, s: 88, l: 58 },
        'red-black':    { h: 354, s: 76, l: 56 },
        'cyan-black':   { h: 188, s: 74, l: 52 },
        'violet-black': { h: 258, s: 76, l: 64 },
        'mono-black':   { h: 215, s: 10, l: 82 }
    };

    const acousticsState = {
        apiBase: (localStorage.getItem('dossier_netease_api_base') || '').trim() === BUILTIN_NETEASE_API_BASE
            ? ''
            : (localStorage.getItem('dossier_netease_api_base') || ''),
        cookie: localStorage.getItem('dossier_netease_cookie') || '',
        user: null,
        homeTab: 'discover',
        homeSubView: 'tabs',
        recPlaylists: [],
        recSongs: [],
        recLoaded: false,
        playlists: [],
        localTracks: [],
        detailPlaylist: null,
        detailTracks: [],
        searchQuery: '',
        searchResults: [],
        tracks: [],
        currentIndex: -1,
        isPlaying: false,
        playerOpen: false,
        playMode: 'list',
        lyrics: [],
        activeLyricIdx: -1,
        themeMode: localStorage.getItem(ACOUSTICS_THEME_LS_KEY) || 'cover-sync',
        currentRgb: { r: 47, g: 107, b: 255 },
        targetRgb: { r: 47, g: 107, b: 255 },
        brightRgb: { r: 138, g: 184, b: 255 },
        qrPollTimer: null,
        qrKey: '',
        canvasRafId: null,
        foamPool: [],
        foamSpawnAcc: 0,
        lastCanvasTs: 0,
        oceanPhase: 0,
        listenTogether: localStorage.getItem('dossier_listen_together') !== 'false'
    };
    window.acousticsState = acousticsState;

    try {
        const savedUser = localStorage.getItem('dossier_netease_user');
        if (savedUser) acousticsState.user = JSON.parse(savedUser);
    } catch (e) {}

    // ================= 4. 封面取色引擎（统一单色系提纯，海洋与悬浮小提琴同步变色） =================
    const coverPaletteCache = new Map();

    function hslToRgb(h, s, l) {
        h = ((h % 360) + 360) % 360;
        s = Math.max(0, Math.min(1, s / 100));
        l = Math.max(0, Math.min(1, l / 100));
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = l - c / 2;
        let r = 0, g = 0, b = 0;
        if (h < 60) { r = c; g = x; }
        else if (h < 120) { r = x; g = c; }
        else if (h < 180) { g = c; b = x; }
        else if (h < 240) { g = x; b = c; }
        else if (h < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((b + m) * 255)
        };
    }

    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
            else if (max === g) h = ((b - r) / d + 2) * 60;
            else h = ((r - g) / d + 4) * 60;
        }
        return { h, s: s * 100, l: l * 100 };
    }

    function rgbToHex({ r, g, b }) {
        const to2 = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${to2(r)}${to2(g)}${to2(b)}`.toUpperCase();
    }

    function applyOceanChromaFromHsl(h, s, l) {
        const isMono = s < 16;
        const mainS = isMono ? 10 : Math.max(58, Math.min(86, s * 1.05));
        const mainL = isMono ? 78 : Math.max(50, Math.min(62, l));
        const brightS = isMono ? 8 : Math.min(92, mainS + 6);
        const brightL = isMono ? 94 : Math.min(82, mainL + 18);
        const deepS = isMono ? 12 : Math.min(90, mainS + 4);
        const deepL = isMono ? 30 : 28;

        const mainRgb = hslToRgb(h, mainS, mainL);
        const brightRgb = hslToRgb(h, brightS, brightL);
        const deepRgb = hslToRgb(h, deepS, deepL);
        const stringRgb = hslToRgb(h, isMono ? 6 : Math.min(95, brightS), isMono ? 98 : 88);

        const mainHex = rgbToHex(mainRgb);
        const brightHex = rgbToHex(brightRgb);
        const deepHex = rgbToHex(deepRgb);
        const stringHex = rgbToHex(stringRgb);
        const fgHex = isMono ? '#080a0f' : '#ffffff';

        acousticsState.targetRgb = mainRgb;
        acousticsState.brightRgb = brightRgb;

        const rootNodes = [
            document.getElementById('view-acoustics'),
            document.getElementById('acoustics-mini-pill'),
            document.getElementById('acoustics-drawer-overlay')
        ];
        rootNodes.forEach(el => {
            if (!el) return;
            el.style.setProperty('--ac-accent', mainHex);
            el.style.setProperty('--ac-accent-bright', brightHex);
            el.style.setProperty('--ac-accent-deep', deepHex);
            el.style.setProperty('--ac-accent-rgb', `${mainRgb.r}, ${mainRgb.g}, ${mainRgb.b}`);
            el.style.setProperty('--ac-bright-rgb', `${brightRgb.r}, ${brightRgb.g}, ${brightRgb.b}`);
            el.style.setProperty('--ac-accent-fg', fgHex);
            el.style.setProperty('--ac-violin-stroke', brightHex);
            el.style.setProperty('--ac-violin-string', stringHex);
            el.style.setProperty('--ac-spark-fill', '#ffffff');
        });

        const setStops = (id, arr) => {
            const g = document.getElementById(id);
            if (!g) return;
            const stops = g.querySelectorAll('stop');
            arr.forEach((hex, idx) => { if (stops[idx]) stops[idx].setAttribute('stop-color', hex); });
        };
        setStops('miniKleinGrad', [brightHex, mainHex, deepHex]);
        setStops('miniTraceGrad', ['#ffffff', brightHex, mainHex]);
    }

    function sampleImageElementHsl(img) {
        const canvas = document.createElement('canvas');
        canvas.width = 48;
        canvas.height = 48;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 48, 48);
        const data = ctx.getImageData(0, 0, 48, 48).data;

        const buckets = Array.from({ length: 12 }, () => ({ w: 0, hSum: 0, sSum: 0, lSum: 0 }));
        let totalWeight = 0;

        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 180) continue;
            const { h, s, l } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
            if (l < 11 || l > 90 || s < 14) continue;
            const weight = (s / 100) * (1 - Math.abs(l - 52) / 55);
            if (weight <= 0.05) continue;
            const bIdx = Math.floor(((h % 360) + 360) % 360 / 30) % 12;
            buckets[bIdx].w += weight;
            buckets[bIdx].hSum += h * weight;
            buckets[bIdx].sSum += s * weight;
            buckets[bIdx].lSum += l * weight;
            totalWeight += weight;
        }

        if (totalWeight < 6) return { h: 215, s: 10, l: 80 };
        buckets.sort((a, b) => b.w - a.w);
        const top = buckets[0];
        return { h: top.hSum / top.w, s: top.sSum / top.w, l: top.lSum / top.w };
    }

    function loadCorsImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            const timer = setTimeout(() => reject(new Error('timeout')), 5500);
            img.onload = () => { clearTimeout(timer); resolve(img); };
            img.onerror = () => { clearTimeout(timer); reject(new Error('load failed')); };
            img.src = src;
        });
    }

    function fallbackHslFromTrackSeed(track) {
        const key = String(track?.id || track?.name || 'dossier');
        let hash = 0;
        for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
        const curatedHues = [220, 194, 350, 260, 170, 32, 206, 330];
        return { h: curatedHues[Math.abs(hash) % curatedHues.length], s: 76, l: 56 };
    }

    async function syncColorFromTrack(track) {
        if (acousticsState.themeMode !== 'cover-sync') {
            const fixed = FIXED_PALETTES[acousticsState.themeMode] || FIXED_PALETTES['blue-black'];
            applyOceanChromaFromHsl(fixed.h, fixed.s, fixed.l);
            return;
        }

        const coverUrl = toHttpsUrl(track?.cover || '');
        if (!coverUrl) {
            const fb = fallbackHslFromTrackSeed(track);
            applyOceanChromaFromHsl(fb.h, fb.s, fb.l);
            return;
        }
        if (coverPaletteCache.has(coverUrl)) {
            const c = coverPaletteCache.get(coverUrl);
            applyOceanChromaFromHsl(c.h, c.s, c.l);
            return;
        }

        const tryUrls = coverUrl.startsWith('data:')
            ? [coverUrl]
            : [
                coverUrl,
                `https://wsrv.nl/?url=${encodeURIComponent(coverUrl)}&w=64&h=64&fit=cover&output=jpg`
            ];

        for (const u of tryUrls) {
            try {
                const img = await loadCorsImage(u);
                const hsl = sampleImageElementHsl(img);
                coverPaletteCache.set(coverUrl, hsl);
                const curTrack = acousticsState.tracks[acousticsState.currentIndex];
                if (acousticsState.themeMode === 'cover-sync' && curTrack && toHttpsUrl(curTrack.cover) === coverUrl) {
                    applyOceanChromaFromHsl(hsl.h, hsl.s, hsl.l);
                }
                return;
            } catch (e) {}
        }

        const fb = fallbackHslFromTrackSeed(track);
        coverPaletteCache.set(coverUrl, fb);
        applyOceanChromaFromHsl(fb.h, fb.s, fb.l);
    }

    function setAcousticsTheme(themeKey, persist = true) {
        const valid = themeKey === 'cover-sync' || Boolean(FIXED_PALETTES[themeKey]);
        const safeKey = valid ? themeKey : 'cover-sync';
        acousticsState.themeMode = safeKey;

        document.querySelectorAll('#acoustics-theme-grid .acoustics-theme-chip').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-ac-theme') === safeKey);
        });

        const tagMap = {
            'cover-sync': '封面随色',
            'blue-black': '静海蓝',
            'red-black': '暗绯红',
            'cyan-black': '松青色',
            'violet-black': '暮紫色',
            'mono-black': '月光白'
        };
        const modeTag = document.getElementById('ac-color-mode-tag');
        if (modeTag) modeTag.innerText = tagMap[safeKey] || '封面随色';

        if (safeKey === 'cover-sync') {
            const curTrack = acousticsState.tracks[acousticsState.currentIndex];
            if (curTrack) syncColorFromTrack(curTrack);
            else applyOceanChromaFromHsl(222, 86, 58);
        } else {
            const p = FIXED_PALETTES[safeKey];
            applyOceanChromaFromHsl(p.h, p.s, p.l);
        }

        if (persist) {
            try { localStorage.setItem(ACOUSTICS_THEME_LS_KEY, safeKey); } catch (e) {}
            if (typeof DossierDB !== 'undefined' && DossierDB.save) {
                DossierDB.save(ACOUSTICS_THEME_LS_KEY, safeKey);
            }
        }
    }

    // ================= 5. 网易云接口工具 =================
    function formatMusicClock(sec) {
        if (!isFinite(sec) || sec < 0) return '00:00';
        return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    }

    function formatPlayCount(cnt) {
        const n = Number(cnt) || 0;
        if (n >= 100000000) return `${(n / 100000000).toFixed(1)}亿`;
        if (n >= 10000) return `${Math.round(n / 10000)}万`;
        return n > 0 ? String(n) : '';
    }

    function getCleanNeteaseBase() {
        const custom = String(acousticsState.apiBase || '').trim().replace(/\/+$/, '');
        return custom || BUILTIN_NETEASE_API_BASE;
    }

    function buildNeteaseUrl(path, params = {}, withCookie = true) {
        const base = getCleanNeteaseBase();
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

    function normalizeNeteaseSong(s) {
        const artists = Array.isArray(s.ar) ? s.ar : (Array.isArray(s.artists) ? s.artists : (Array.isArray(s.song?.artists) ? s.song.artists : []));
        const album = s.al || s.album || s.song?.album || {};
        return {
            source: 'netease',
            id: s.id,
            name: s.name || '未知曲目',
            artist: artists.map(a => a.name).filter(Boolean).join(' / ') || '未知歌手',
            cover: toHttpsUrl(album.picUrl || s.picUrl || ''),
            url: ''
        };
    }

    // ================= 6. 音乐主页进出与内容渲染 =================
    function openAcousticsChamber(openPlayerDirect = false) {
        const view = document.getElementById('view-acoustics');
        const dock = document.querySelector('.bottom-line-dock');
        if (view) view.classList.add('active');
        if (dock) dock.style.display = 'none';
        document.getElementById('acoustics-mini-pill')?.classList.remove('active');

        syncAcousticsAccountUI();
        syncListenTogetherUI();
        syncHomeNowBar();

        if (!acousticsState.recLoaded) loadDiscoverRecommendations(false);
        if (acousticsState.user && acousticsState.playlists.length === 0) fetchNeteaseUserPlaylists(false);
        renderAcousticsHomeContent();

        if (openPlayerDirect && acousticsState.currentIndex >= 0 && acousticsState.tracks[acousticsState.currentIndex]) {
            openAcousticsPlayerView();
        } else {
            closeAcousticsPlayerView();
        }
    }

    function closeAcousticsChamber() {
        stopNeteaseQrPolling();
        closeAcousticsPlayerView();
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

    function openAcousticsPlayerView() {
        const overlay = document.getElementById('ac-player-overlay');
        if (!overlay) return;
        acousticsState.playerOpen = true;
        overlay.classList.add('open');
        startMusicOceanCanvas();
    }

    function closeAcousticsPlayerView() {
        const overlay = document.getElementById('ac-player-overlay');
        acousticsState.playerOpen = false;
        if (overlay) overlay.classList.remove('open');
        stopMusicOceanCanvas();
        syncHomeNowBar();
        renderAcousticsHomeContent();
    }

    function handleAcousticsHomeBack() {
        if (acousticsState.homeSubView !== 'tabs') {
            acousticsState.homeSubView = 'tabs';
            acousticsState.detailPlaylist = null;
            renderAcousticsHomeContent();
            return;
        }
        closeAcousticsChamber();
    }

    function switchAcousticsHomeTab(tab) {
        acousticsState.homeTab = tab;
        acousticsState.homeSubView = 'tabs';
        document.querySelectorAll('#ac-home-tabs .ac-home-tab').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-actab') === tab);
        });
        renderAcousticsHomeContent();
    }

    async function loadDiscoverRecommendations(forceRefresh = false) {
        if (acousticsState.recLoaded && !forceRefresh) return;
        acousticsState.recLoaded = true;
        renderAcousticsHomeContent(true);

        try {
            const [plRes, songRes] = await Promise.allSettled([
                fetch(buildNeteaseUrl('/personalized', { limit: 10 }, true)).then(r => r.json()),
                acousticsState.cookie
                    ? fetch(buildNeteaseUrl('/recommend/songs', {}, true)).then(r => r.json())
                    : fetch(buildNeteaseUrl('/personalized/newsong', { limit: 16 }, false)).then(r => r.json())
            ]);

            if (plRes.status === 'fulfilled' && Array.isArray(plRes.value?.result)) {
                acousticsState.recPlaylists = plRes.value.result.map(p => ({
                    id: p.id,
                    name: p.name || '推荐歌单',
                    coverImgUrl: toHttpsUrl(p.picUrl || p.coverImgUrl || ''),
                    playCount: p.playCount || 0,
                    trackCount: p.trackCount || 0
                }));
            }

            if (songRes.status === 'fulfilled') {
                const dailyList = songRes.value?.data?.dailySongs;
                const newSongList = songRes.value?.result;
                if (Array.isArray(dailyList) && dailyList.length > 0) {
                    acousticsState.recSongs = dailyList.slice(0, 24).map(normalizeNeteaseSong);
                } else if (Array.isArray(newSongList) && newSongList.length > 0) {
                    acousticsState.recSongs = newSongList.map(normalizeNeteaseSong);
                }
            }
        } catch (e) {}
        renderAcousticsHomeContent(false);
    }

    async function openPlaylistDetailView(playlistObj) {
        if (!playlistObj || !playlistObj.id) return;
        acousticsState.homeSubView = 'playlist_detail';
        acousticsState.detailPlaylist = playlistObj;
        acousticsState.detailTracks = [];
        renderAcousticsHomeContent(true);

        try {
            const resp = await fetch(buildNeteaseUrl('/playlist/track/all', { id: playlistObj.id, limit: 100 }, true));
            const data = await resp.json();
            const songs = Array.isArray(data?.songs) ? data.songs : [];
            acousticsState.detailTracks = songs.map(normalizeNeteaseSong);
        } catch (err) {
            acousticsState.detailTracks = [];
        }
        renderAcousticsHomeContent(false);
    }

    function onAcousticsSearchInput(val) {
        acousticsState.searchQuery = String(val || '').trim();
        document.getElementById('ac-search-clear')?.classList.toggle('visible', Boolean(acousticsState.searchQuery));
        if (!acousticsState.searchQuery && acousticsState.homeSubView === 'search') {
            acousticsState.homeSubView = 'tabs';
            renderAcousticsHomeContent();
        }
    }

    function clearAcousticsSearch() {
        acousticsState.searchQuery = '';
        const inp = document.getElementById('ac-search-input');
        if (inp) inp.value = '';
        document.getElementById('ac-search-clear')?.classList.remove('visible');
        if (acousticsState.homeSubView === 'search') {
            acousticsState.homeSubView = 'tabs';
            renderAcousticsHomeContent();
        }
    }

    async function executeAcousticsSearch() {
        const kw = (document.getElementById('ac-search-input')?.value || '').trim();
        if (!kw) return;
        acousticsState.searchQuery = kw;
        acousticsState.homeSubView = 'search';
        acousticsState.searchResults = [];
        renderAcousticsHomeContent(true);

        try {
            const resp = await fetch(buildNeteaseUrl('/cloudsearch', { keywords: kw, limit: 30, type: 1 }, true));
            const data = await resp.json();
            const songs = Array.isArray(data?.result?.songs) ? data.result.songs : [];
            acousticsState.searchResults = songs.map(normalizeNeteaseSong);
        } catch (err) {
            acousticsState.searchResults = [];
        }
        renderAcousticsHomeContent(false);
    }

    function playFromTrackPool(pool, idx) {
        if (!Array.isArray(pool) || idx < 0 || idx >= pool.length) return;
        acousticsState.tracks = pool.map(t => ({ ...t }));
        openAcousticsPlayerView();
        playAcousticsTrackAt(idx);
    }

    function buildTrackListHtml(list, poolKey) {
        const curTrack = acousticsState.tracks[acousticsState.currentIndex];
        return list.map((tr, idx) => {
            const isCur = Boolean(curTrack && curTrack.id === tr.id);
            const coverHtml = tr.cover
                ? `<img src="${escAcHtml(tr.cover)}" loading="lazy" alt="">`
                : `<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;
            const delBtnHtml = poolKey === 'local'
                ? `<button type="button" class="ac-track-del-btn" onclick="event.stopPropagation(); deleteAcousticsLocalTrack('${escAcHtml(tr.id)}')">删除</button>`
                : '';
            return `
                <div class="ac-home-track-row ${isCur ? 'is-active' : ''}" data-pool="${poolKey}" data-idx="${idx}">
                    <div class="ac-track-thumb">${coverHtml}</div>
                    <div class="ac-track-info">
                        <div class="ac-track-name">${escAcHtml(tr.name)}</div>
                        <div class="ac-track-artist">${escAcHtml(tr.artist)}</div>
                    </div>
                    <span class="ac-track-tag">${isCur ? (acousticsState.isPlaying ? '播放中' : '已暂停') : '播放'}</span>
                    ${delBtnHtml}
                </div>`;
        }).join('');
    }

    function renderAcousticsHomeContent(isLoading = false) {
        const host = document.getElementById('ac-home-content');
        const backText = document.getElementById('ac-home-back-text');
        const headerTitle = document.getElementById('ac-home-header-title');
        const toolsEl = document.getElementById('ac-home-tools');
        if (!host) return;

        const isSub = acousticsState.homeSubView !== 'tabs';
        if (backText) backText.innerText = isSub ? '返回主页' : '返回';
        if (toolsEl) toolsEl.style.display = acousticsState.homeSubView === 'playlist_detail' ? 'none' : 'flex';

        if (acousticsState.homeSubView === 'playlist_detail' && acousticsState.detailPlaylist) {
            const pl = acousticsState.detailPlaylist;
            if (headerTitle) headerTitle.innerText = '歌单详情';
            if (isLoading) {
                host.innerHTML = `<div class="ac-empty-box">正在展开「${escAcHtml(pl.name)}」曲目...</div>`;
                return;
            }
            const tracks = acousticsState.detailTracks || [];
            host.innerHTML = `
                <div class="ac-detail-hero">
                    <img class="ac-detail-cover" src="${escAcHtml(pl.coverImgUrl || '')}" alt="">
                    <div class="ac-detail-meta">
                        <div class="ac-detail-name">${escAcHtml(pl.name)}</div>
                        <div class="ac-detail-sub">共 ${tracks.length} 首曲目 · 点击单曲进入播放</div>
                        <div>
                            <button type="button" class="ac-search-btn" style="height:26px; padding:0 12px; font-size:8px;" onclick="playAcousticsDetailAll()">▶ 播放全部</button>
                        </div>
                    </div>
                </div>
                <div class="ac-track-list">${tracks.length > 0 ? buildTrackListHtml(tracks, 'detail') : '<div class="ac-empty-box">该歌单暂无可读取曲目</div>'}</div>
            `;
            bindHomeTrackRowClicks(host);
            return;
        }

        if (acousticsState.homeSubView === 'search') {
            if (headerTitle) headerTitle.innerText = '搜索结果';
            if (isLoading) {
                host.innerHTML = `<div class="ac-empty-box">正在检索「${escAcHtml(acousticsState.searchQuery)}」...</div>`;
                return;
            }
            const list = acousticsState.searchResults || [];
            host.innerHTML = `
                <div>
                    <div class="ac-section-head">
                        <span class="ac-section-title">搜索「${escAcHtml(acousticsState.searchQuery)}」(${list.length})</span>
                        <button type="button" class="ac-section-action" onclick="clearAcousticsSearch()">返回推荐</button>
                    </div>
                    <div class="ac-track-list">${list.length > 0 ? buildTrackListHtml(list, 'search') : '<div class="ac-empty-box">未找到相关曲目，请更换关键词重试</div>'}</div>
                </div>
            `;
            bindHomeTrackRowClicks(host);
            return;
        }

        if (headerTitle) headerTitle.innerText = 'MUSIC // 音乐';

        if (acousticsState.homeTab === 'discover') {
            if (isLoading && acousticsState.recPlaylists.length === 0 && acousticsState.recSongs.length === 0) {
                host.innerHTML = `<div class="ac-empty-box">正在加载音乐推荐与精选歌单...</div>`;
                return;
            }

            const plCardsHtml = acousticsState.recPlaylists.length > 0
                ? `<div class="ac-h-scroll">` + acousticsState.recPlaylists.map((p, idx) => `
                    <div class="ac-rec-pl-card" data-recpl-idx="${idx}">
                        <div class="ac-rec-pl-cover">
                            <img src="${escAcHtml(p.coverImgUrl)}" loading="lazy" alt="">
                            ${p.playCount ? `<span class="ac-rec-pl-badge">${formatPlayCount(p.playCount)}</span>` : ''}
                        </div>
                        <div class="ac-rec-pl-name">${escAcHtml(p.name)}</div>
                    </div>`).join('') + `</div>`
                : `<div class="ac-empty-box">暂未获取到推荐歌单，点击刷新重试</div>`;

            const recSongsHtml = acousticsState.recSongs.length > 0
                ? `<div class="ac-track-list">${buildTrackListHtml(acousticsState.recSongs, 'rec')}</div>`
                : `<div class="ac-empty-box">暂无推荐单曲，可搜索或导入本地音频</div>`;

            host.innerHTML = `
                <section>
                    <div class="ac-section-head">
                        <span class="ac-section-title">精选歌单</span>
                        <button type="button" class="ac-section-action" onclick="refreshAcousticsDiscover()">↻ 刷新推荐</button>
                    </div>
                    ${plCardsHtml}
                </section>
                <section>
                    <div class="ac-section-head">
                        <span class="ac-section-title">${acousticsState.cookie ? '每日推荐单曲' : '热门新曲推荐'}</span>
                        <span style="font-family:var(--font-typewriter); font-size:7px; color:var(--ac-home-muted);">点击进入播放</span>
                    </div>
                    ${recSongsHtml}
                </section>
            `;

            host.querySelectorAll('[data-recpl-idx]').forEach(el => {
                el.onclick = () => {
                    const idx = parseInt(el.getAttribute('data-recpl-idx'), 10);
                    if (acousticsState.recPlaylists[idx]) openPlaylistDetailView(acousticsState.recPlaylists[idx]);
                };
            });
            bindHomeTrackRowClicks(host);
            return;
        }

        if (acousticsState.homeTab === 'playlists') {
            if (!acousticsState.user || !acousticsState.cookie) {
                host.innerHTML = `
                    <div class="ac-empty-box">
                        <div>尚未登录网易云音乐账号<br>扫码登录后即可同步您的全部私人歌单</div>
                        <button type="button" class="ac-search-btn" onclick="openNeteaseLoginModal()">扫码登录网易云</button>
                    </div>`;
                return;
            }
            if (!acousticsState.playlists || acousticsState.playlists.length === 0) {
                host.innerHTML = `
                    <div class="ac-empty-box">
                        <div>暂未读取到私人歌单</div>
                        <button type="button" class="ac-search-btn" onclick="fetchNeteaseUserPlaylists(true)">刷新我的歌单</button>
                    </div>`;
                return;
            }
            host.innerHTML = `
                <section>
                    <div class="ac-section-head">
                        <span class="ac-section-title">我的网易云歌单 (${acousticsState.playlists.length})</span>
                        <button type="button" class="ac-section-action" onclick="fetchNeteaseUserPlaylists(true)">↻ 同步</button>
                    </div>
                    <div class="ac-pl-grid">
                        ${acousticsState.playlists.map((pl, idx) => `
                            <div class="ac-pl-grid-card" data-mypl-idx="${idx}">
                                <div class="ac-pl-grid-cover"><img src="${escAcHtml(toHttpsUrl(pl.coverImgUrl || ''))}" loading="lazy" alt=""></div>
                                <div class="ac-pl-grid-name">${escAcHtml(pl.name || '未命名歌单')}</div>
                                <div class="ac-pl-grid-sub">共 ${pl.trackCount || 0} 首</div>
                            </div>
                        `).join('')}
                    </div>
                </section>
            `;
            host.querySelectorAll('[data-mypl-idx]').forEach(el => {
                el.onclick = () => {
                    const idx = parseInt(el.getAttribute('data-mypl-idx'), 10);
                    const pl = acousticsState.playlists[idx];
                    if (pl) openPlaylistDetailView({ id: pl.id, name: pl.name, coverImgUrl: toHttpsUrl(pl.coverImgUrl || '') });
                };
            });
            return;
        }

        const localList = acousticsState.localTracks || [];
        host.innerHTML = `
            <section>
                <div class="ac-section-head">
                    <span class="ac-section-title">本地音频 (${localList.length})</span>
                    <button type="button" class="ac-section-action" onclick="document.getElementById('acoustics-local-picker').click()">+ 导入音频</button>
                </div>
                ${localList.length > 0
                    ? `<div class="ac-track-list">${buildTrackListHtml(localList, 'local')}</div>`
                    : `<div class="ac-empty-box">
                        <div>暂未导入本地音频文件<br>支持 MP3 / FLAC / M4A / WAV 等格式</div>
                        <button type="button" class="ac-search-btn" onclick="document.getElementById('acoustics-local-picker').click()">+ 选择本地音频</button>
                    </div>`}
            </section>
        `;
        bindHomeTrackRowClicks(host);
    }

    function bindHomeTrackRowClicks(container) {
        container.querySelectorAll('.ac-home-track-row').forEach(row => {
            row.onclick = () => {
                const poolKey = row.getAttribute('data-pool');
                const idx = parseInt(row.getAttribute('data-idx'), 10);
                const poolMap = {
                    rec: acousticsState.recSongs,
                    detail: acousticsState.detailTracks,
                    search: acousticsState.searchResults,
                    local: acousticsState.localTracks
                };
                playFromTrackPool(poolMap[poolKey] || [], idx);
            };
        });
    }

    function playAcousticsDetailAll() {
        if (acousticsState.detailTracks && acousticsState.detailTracks.length > 0) {
            playFromTrackPool(acousticsState.detailTracks, 0);
        }
    }

    function refreshAcousticsDiscover() {
        loadDiscoverRecommendations(true);
    }

    function syncHomeNowBar() {
        const bar = document.getElementById('ac-home-nowbar');
        const track = acousticsState.tracks[acousticsState.currentIndex];
        if (!bar) return;
        if (!track) {
            bar.classList.remove('visible');
            return;
        }
        bar.classList.add('visible');
        document.getElementById('ac-nowbar-title').innerText = track.name || '未知曲目';
        const curLyric = (acousticsState.activeLyricIdx >= 0 && acousticsState.lyrics[acousticsState.activeLyricIdx])
            ? acousticsState.lyrics[acousticsState.activeLyricIdx].text
            : track.artist;
        document.getElementById('ac-nowbar-sub').innerText = curLyric || '轻触展开播放界面';

        const cBox = document.getElementById('ac-nowbar-cover');
        const cImg = document.getElementById('ac-nowbar-cover-img');
        if (track.cover && cBox && cImg) {
            cImg.src = track.cover;
            cBox.classList.add('has-img');
        } else if (cBox && cImg) {
            cImg.src = '';
            cBox.classList.remove('has-img');
        }

        const pIcon = document.getElementById('ac-nowbar-play-icon');
        if (pIcon) {
            pIcon.innerHTML = acousticsState.isPlaying
                ? `<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>`
                : `<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>`;
        }
    }

    // ================= 7. 账号登录、本地音频与队列抽屉 =================
    function syncAcousticsAccountUI() {
        const nameEl = document.getElementById('acoustics-user-name');
        const avatarBox = document.getElementById('acoustics-user-avatar');
        const avatarImg = document.getElementById('acoustics-user-avatar-img');
        if (acousticsState.user && acousticsState.user.nickname) {
            if (nameEl) nameEl.innerText = acousticsState.user.nickname;
            if (acousticsState.user.avatarUrl && avatarImg && avatarBox) {
                avatarImg.src = toHttpsUrl(acousticsState.user.avatarUrl);
                avatarBox.classList.add('has-img');
            }
        } else {
            if (nameEl) nameEl.innerText = '登录';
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
            document.getElementById('netease-profile-nick').innerText = acousticsState.user.nickname || '网易云用户';
            document.getElementById('netease-profile-uid').innerText = `UID // ${acousticsState.user.userId || '--'}`;
            const pImg = document.getElementById('netease-profile-img');
            if (pImg) pImg.src = toHttpsUrl(acousticsState.user.avatarUrl || '');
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
        if (acousticsState.apiBase) localStorage.setItem('dossier_netease_api_base', acousticsState.apiBase);
        else localStorage.removeItem('dossier_netease_api_base');

        loadDiscoverRecommendations(true);
        if (acousticsState.user && acousticsState.cookie) fetchNeteaseUserPlaylists(true);
        else startNeteaseQrLogin();
    }

    async function startNeteaseQrLogin() {
        stopNeteaseQrPolling();
        const val = (document.getElementById('netease-api-base')?.value || '').trim().replace(/\/+$/, '');
        acousticsState.apiBase = val === BUILTIN_NETEASE_API_BASE ? '' : val;
        if (acousticsState.apiBase) localStorage.setItem('dossier_netease_api_base', acousticsState.apiBase);
        else localStorage.removeItem('dossier_netease_api_base');

        const statusEl = document.getElementById('netease-qr-status');
        const qrFrame = document.getElementById('netease-qr-frame');
        const qrImg = document.getElementById('netease-qr-img');
        if (statusEl) statusEl.innerText = '正在获取二维码...';

        try {
            const keyResp = await fetch(buildNeteaseUrl('/login/qr/key', {}, false));
            const keyData = await keyResp.json();
            const unikey = keyData?.data?.unikey;
            if (!unikey) throw new Error('未能获取二维码密钥');
            acousticsState.qrKey = unikey;

            const createResp = await fetch(buildNeteaseUrl('/login/qr/create', { key: unikey, qrimg: 'true' }, false));
            const createData = await createResp.json();
            const qrBase64 = createData?.data?.qrimg;
            if (!qrBase64) throw new Error('二维码生成失败');

            if (qrImg && qrFrame) {
                qrImg.src = qrBase64;
                qrFrame.classList.add('has-qr');
            }
            if (statusEl) statusEl.innerText = '请使用网易云音乐 App 扫一扫';

            acousticsState.qrPollTimer = setInterval(async () => {
                try {
                    const checkResp = await fetch(buildNeteaseUrl('/login/qr/check', { key: unikey }, false));
                    const checkData = await checkResp.json();
                    const code = checkData?.code;
                    if (code === 800) {
                        stopNeteaseQrPolling();
                        if (statusEl) statusEl.innerText = '二维码已过期，请重新生成';
                    } else if (code === 802) {
                        if (statusEl) statusEl.innerText = '已扫码，请在手机上点击确认登录';
                    } else if (code === 803) {
                        stopNeteaseQrPolling();
                        acousticsState.cookie = checkData.cookie || '';
                        localStorage.setItem('dossier_netease_cookie', acousticsState.cookie);
                        if (statusEl) statusEl.innerText = '登录成功，正在同步歌单...';
                        await hydrateNeteaseAccountAndPlaylists();
                        loadDiscoverRecommendations(true);
                        closeNeteaseLoginModal();
                    }
                } catch (e) {}
            }, 2500);
        } catch (err) {
            if (statusEl) statusEl.innerText = `获取受阻：${err.message}`;
        }
    }

    async function hydrateNeteaseAccountAndPlaylists() {
        const resp = await fetch(buildNeteaseUrl('/login/status', {}, true));
        const data = await resp.json();
        const profile = data?.data?.profile || data?.profile;
        if (profile && profile.userId) {
            acousticsState.user = {
                userId: profile.userId,
                nickname: profile.nickname || '网易云用户',
                avatarUrl: toHttpsUrl(profile.avatarUrl || '')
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
            renderAcousticsHomeContent();
            if (showAlert) alert(`已同步 ${acousticsState.playlists.length} 个歌单。`);
        } catch (err) {
            if (showAlert) alert(`歌单读取受阻：${err.message}`);
        }
    }

    function logoutNeteaseAccount() {
        if (!confirm('确认退出当前网易云账号？')) return;
        acousticsState.cookie = '';
        acousticsState.user = null;
        acousticsState.playlists = [];
        localStorage.removeItem('dossier_netease_cookie');
        localStorage.removeItem('dossier_netease_user');
        syncAcousticsAccountUI();
        loadDiscoverRecommendations(true);
        openNeteaseLoginModal();
    }

    const LOCAL_AUDIO_DB_NAME = 'dossier_acoustics_local_audio_db';
    const LOCAL_AUDIO_STORE = 'local_tracks';

    function openAcousticsLocalDB() {
        return new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') {
                reject(new Error('当前环境不支持 IndexedDB'));
                return;
            }
            const req = indexedDB.open(LOCAL_AUDIO_DB_NAME, 1);
            req.onupgradeneeded = (ev) => {
                const db = ev.target.result;
                if (!db.objectStoreNames.contains(LOCAL_AUDIO_STORE)) {
                    db.createObjectStore(LOCAL_AUDIO_STORE, { keyPath: 'id' });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    function readFileAsArrayBuffer(file) {
        if (file && typeof file.arrayBuffer === 'function') return file.arrayBuffer();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(file);
        });
    }

    async function saveAcousticsLocalTrackDB(record) {
        const db = await openAcousticsLocalDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(LOCAL_AUDIO_STORE, 'readwrite');
            tx.objectStore(LOCAL_AUDIO_STORE).put(record);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function loadAllAcousticsLocalTracksDB() {
        const db = await openAcousticsLocalDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(LOCAL_AUDIO_STORE, 'readonly');
            const req = tx.objectStore(LOCAL_AUDIO_STORE).getAll();
            req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
            req.onerror = () => reject(req.error);
        });
    }

    async function deleteAcousticsLocalTrackDB(id) {
        const db = await openAcousticsLocalDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(LOCAL_AUDIO_STORE, 'readwrite');
            tx.objectStore(LOCAL_AUDIO_STORE).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function restoreAcousticsLocalTracksFromDB() {
        try {
            const records = await loadAllAcousticsLocalTracksDB();
            records.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
            acousticsState.localTracks = records.map(rec => {
                const blob = rec.buffer
                    ? new Blob([rec.buffer], { type: rec.mimeType || 'audio/mpeg' })
                    : rec.blob;
                return {
                    source: 'local',
                    id: rec.id,
                    name: rec.name || '本地音频',
                    artist: rec.artist || '本地音频',
                    cover: '',
                    url: blob ? URL.createObjectURL(blob) : ''
                };
            }).filter(t => Boolean(t.url));
            renderAcousticsHomeContent();
        } catch (err) {
            console.warn('读取本地音频缓存失败:', err);
        }
    }

    async function deleteAcousticsLocalTrack(trackId) {
        if (!trackId) return;
        if (!confirm('确认删除这首本地音频？')) return;
        try {
            await deleteAcousticsLocalTrackDB(trackId);
        } catch (err) {}

        const localIdx = acousticsState.localTracks.findIndex(t => t.id === trackId);
        if (localIdx >= 0) {
            const removed = acousticsState.localTracks[localIdx];
            if (removed.url && removed.url.startsWith('blob:')) {
                try { URL.revokeObjectURL(removed.url); } catch (e) {}
            }
            acousticsState.localTracks.splice(localIdx, 1);
        }

        const curTrack = acousticsState.tracks[acousticsState.currentIndex];
        if (curTrack && curTrack.id === trackId) {
            const audio = document.getElementById('acoustics-audio-el');
            if (audio) { audio.pause(); audio.src = ''; }
            acousticsState.tracks = acousticsState.tracks.filter(t => t.id !== trackId);
            acousticsState.currentIndex = -1;
            setAcousticsPlayingState(false);
        } else {
            acousticsState.tracks = acousticsState.tracks.filter(t => t.id !== trackId);
            if (curTrack) {
                acousticsState.currentIndex = acousticsState.tracks.findIndex(t => t.id === curTrack.id);
            }
        }
        renderAcousticsHomeContent();
        renderAcousticsTracks();
        syncHomeNowBar();
    }

    async function handleAcousticsLocalAudioUpload(e) {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        const startIdx = acousticsState.localTracks.length;
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const id = 'local_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 6);
            const name = file.name.replace(/\.[^/.]+$/, '');
            const mimeType = file.type || 'audio/mpeg';
            let blobUrl = '';

            try {
                const buffer = await readFileAsArrayBuffer(file);
                await saveAcousticsLocalTrackDB({
                    id,
                    name,
                    artist: '本地音频',
                    mimeType,
                    buffer,
                    addedAt: Date.now() + i
                });
                blobUrl = URL.createObjectURL(new Blob([buffer], { type: mimeType }));
            } catch (err) {
                console.warn('本地音频持久化失败，已回退为本次会话播放:', err);
                blobUrl = URL.createObjectURL(file);
            }

            acousticsState.localTracks.push({
                source: 'local',
                id,
                name,
                artist: '本地音频',
                cover: '',
                url: blobUrl
            });
        }

        switchAcousticsHomeTab('local');
        renderAcousticsHomeContent();
        playFromTrackPool(acousticsState.localTracks, startIdx);
    }

    function openAcousticsDrawer() {
        document.getElementById('acoustics-drawer-overlay')?.classList.add('active');
        renderAcousticsTracks();
    }
    function closeAcousticsDrawer() {
        document.getElementById('acoustics-drawer-overlay')?.classList.remove('active');
    }
    function switchAcousticsDrawerTab() { renderAcousticsTracks(); }

    function renderAcousticsTracks() {
        const host = document.getElementById('acoustics-tracks-host');
        const countEl = document.getElementById('ac-track-count');
        if (countEl) countEl.innerText = acousticsState.tracks.length;
        if (!host) return;

        if (acousticsState.tracks.length === 0) {
            host.innerHTML = `<div style="text-align:center; padding:32px 10px; font-family:var(--font-typewriter); font-size:8.5px; opacity:0.6;">当前播放队列为空</div>`;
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
                <span style="font-family:var(--font-typewriter); font-size:8px; opacity:0.75;">${idx === acousticsState.currentIndex ? '播放中' : '播放'}</span>
            `;
            host.appendChild(row);
        });
    }

    // ================= 8. 核心音频播控与歌词 =================
    function parseLrcText(rawLrc) {
        const lines = [];
        String(rawLrc || '').split('\n').forEach(line => {
            const matches = [...line.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
            const text = line.replace(/\[[^\]]*\]/g, '').trim();
            if (!text || matches.length === 0) return;
            matches.forEach(m => {
                lines.push({
                    time: parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + (m[3] ? parseInt(m[3].padEnd(3, '0'), 10) : 0) / 1000,
                    text
                });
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

        document.getElementById('acoustics-track-title').innerText = track.name;
        document.getElementById('acoustics-track-artist').innerText = track.artist;
        document.getElementById('acoustics-lyric-now').innerText = track.name;
        document.getElementById('acoustics-lyric-next').innerText = track.artist;

        // 同步唱片中央圆形封面与柔和底光
        const vinylBox = document.getElementById('ac-vinyl-cover-box');
        const vinylImg = document.getElementById('ac-vinyl-cover-img');
        const blurBg = document.getElementById('ac-cover-blur-ambient');
        if (track.cover && vinylImg && vinylBox) {
            vinylImg.src = track.cover;
            vinylBox.classList.add('has-img');
            if (blurBg) blurBg.style.backgroundImage = `url("${track.cover}")`;
        } else {
            if (vinylImg) vinylImg.src = '';
            if (vinylBox) vinylBox.classList.remove('has-img');
            if (blurBg) blurBg.style.backgroundImage = 'none';
        }

        // 实时提取封面主色，驱动海洋、唱片光晕与悬浮小提琴变色
        syncColorFromTrack(track);
        renderAcousticsTracks();
        syncHomeNowBar();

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

            playUrl = toHttpsUrl(playUrl);
            const audio = document.getElementById('acoustics-audio-el');
            audio.src = playUrl;
            await audio.play();
            setAcousticsPlayingState(true);
            if (typeof window.syncAcousticsMediaSession === 'function') {
                window.syncAcousticsMediaSession(track);
            }
        } catch (err) {
            setAcousticsPlayingState(false);
            const nextEl = document.getElementById('acoustics-lyric-next');
            if (nextEl) nextEl.innerText = `播放受阻：${err.message}`;
        } finally {
            syncHomeNowBar();
            if (typeof window.syncF2dVinylWidget === 'function') window.syncF2dVinylWidget();
        }
    }

    function setAcousticsPlayingState(playing) {
        acousticsState.isPlaying = Boolean(playing);
        document.getElementById('view-acoustics')?.classList.toggle('is-playing', acousticsState.isPlaying);
        const icon = document.getElementById('acoustics-play-icon');
        if (icon) {
            icon.innerHTML = acousticsState.isPlaying
                ? `<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>`
                : `<polygon points="6 4 20 12 6 20 6 4"/>`;
        }
        syncHomeNowBar();
        updateAcousticsMiniPill();
        if (typeof window.syncF2dVinylWidget === 'function') window.syncF2dVinylWidget();
    }

    function toggleAcousticsPlay() {
        const audio = document.getElementById('acoustics-audio-el');
        if (!audio) return;
        if (acousticsState.tracks.length === 0) {
            if (acousticsState.recSongs.length > 0) playFromTrackPool(acousticsState.recSongs, 0);
            else openAcousticsChamber(false);
            return;
        }
        if (acousticsState.currentIndex === -1) {
            playAcousticsTrackAt(0);
            return;
        }
        if (audio.paused) audio.play().then(() => setAcousticsPlayingState(true)).catch(() => {});
        else {
            audio.pause();
            setAcousticsPlayingState(false);
        }
    }

    function playPrevAcousticsTrack() {
        const total = acousticsState.tracks.length;
        if (total === 0) return;
        playAcousticsTrackAt((acousticsState.currentIndex - 1 + total) % total);
    }

    function playNextAcousticsTrack() {
        const total = acousticsState.tracks.length;
        if (total === 0) return;
        if (acousticsState.playMode === 'shuffle' && total > 1) {
            let randIdx = acousticsState.currentIndex;
            while (randIdx === acousticsState.currentIndex) randIdx = Math.floor(Math.random() * total);
            playAcousticsTrackAt(randIdx);
            return;
        }
        playAcousticsTrackAt((acousticsState.currentIndex + 1) % total);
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
            btn.title = '随机播放';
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
                    const nowbarSub = document.getElementById('ac-nowbar-sub');
                    if (nowbarSub) nowbarSub.innerText = nowLine;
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

        audio.addEventListener('play', () => {
            setAcousticsPlayingState(true);
            const kaEl = document.getElementById('dossier-keepalive-audio');
            if (kaEl && !kaEl.paused) { try { kaEl.pause(); } catch (e) {} }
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

    // ================= 9. 音乐海洋托举与声波环绕 Canvas =================
    function startMusicOceanCanvas() {
        const canvas = document.getElementById('acoustics-notes-canvas');
        if (!canvas) return;
        stopMusicOceanCanvas();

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

        const spawnSeaDroplet = (w, seaY) => {
            const isNote = Math.random() > 0.72;
            return {
                x: w * (0.12 + Math.random() * 0.76),
                y: seaY + (Math.random() - 0.3) * 32,
                vx: (Math.random() - 0.5) * 14,
                vy: -(12 + Math.random() * 18),
                radius: 1.2 + Math.random() * 1.6,
                isNote,
                glyph: Math.random() > 0.5 ? '♪' : '♫',
                size: 10 + Math.random() * 6,
                swayPhase: Math.random() * Math.PI * 2,
                life: 0,
                maxLife: 3.4 + Math.random() * 2.4
            };
        };

        const renderFrame = (now) => {
            if (!acousticsState.playerOpen) return;
            acousticsState.canvasRafId = requestAnimationFrame(renderFrame);

            const dt = Math.min(0.05, Math.max(0.001, (now - acousticsState.lastCanvasTs) / 1000));
            acousticsState.lastCanvasTs = now;
            const w = window.innerWidth;
            const h = window.innerHeight;
            const playing = acousticsState.isPlaying;

            // 颜色平滑液态过渡
            const cur = acousticsState.currentRgb;
            const tgt = acousticsState.targetRgb;
            const lerp = Math.min(1, dt * 3.5);
            cur.r += (tgt.r - cur.r) * lerp;
            cur.g += (tgt.g - cur.g) * lerp;
            cur.b += (tgt.b - cur.b) * lerp;

            const r = Math.round(cur.r);
            const g = Math.round(cur.g);
            const b = Math.round(cur.b);
            const br = acousticsState.brightRgb;

            // 精准锁定唱片当前的屏幕坐标，让声波环与托举海浪严丝合缝
            const anchorEl = document.getElementById('ac-vinyl-anchor');
            let cx = w * 0.5;
            let cy = h * 0.37;
            let discRadius = 107;
            if (anchorEl) {
                const rect = anchorEl.getBoundingClientRect();
                if (rect.width > 0) {
                    cx = rect.left + rect.width * 0.5;
                    cy = rect.top + rect.height * 0.5;
                    discRadius = rect.width * 0.48;
                }
            }

            ctx.clearRect(0, 0, w, h);
            acousticsState.oceanPhase += dt * (playing ? 1.55 : 0.52);
            const t = acousticsState.oceanPhase;

            // 1. 环绕黑胶唱片的两道极细液态声波光环
            for (let ring = 0; ring < 2; ring++) {
                const baseR = discRadius + 15 + ring * 18;
                const amp = (playing ? 4.8 : 1.6) * (ring === 0 ? 1 : 1.35);
                ctx.beginPath();
                const steps = 96;
                for (let i = 0; i <= steps; i++) {
                    const ang = (i / steps) * Math.PI * 2;
                    const ripple = Math.sin(ang * (3 + ring) + t * (ring === 0 ? 1.4 : -1.1)) * amp
                        + Math.cos(ang * (5 - ring) - t * 0.9) * (amp * 0.45);
                    const px = cx + Math.cos(ang) * (baseR + ripple);
                    const py = cy + Math.sin(ang) * (baseR + ripple);
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.strokeStyle = ring === 0
                    ? `rgba(${br.r}, ${br.g}, ${br.b}, ${playing ? 0.42 : 0.22})`
                    : `rgba(${r}, ${g}, ${b}, ${playing ? 0.24 : 0.12})`;
                ctx.lineWidth = ring === 0 ? 1.05 : 0.75;
                ctx.stroke();
            }

            // 2. 五层丝绸音乐海洋（在唱片下方柔和托举，向两侧环抱舒展）
            const seaBaseY = cy + discRadius + 14;
            const waveLayers = [
                { yOff: -12, amp: 13, freq: 1.65, speed: 0.65, fillAlpha: 0.06, lineAlpha: 0.22, width: 0.75, cradle: 18 },
                { yOff: 4,   amp: 16, freq: 2.05, speed: -0.85, fillAlpha: 0.09, lineAlpha: 0.34, width: 0.90, cradle: 24 },
                { yOff: 22,  amp: 14, freq: 1.80, speed: 1.05, fillAlpha: 0.12, lineAlpha: 0.48, width: 1.15, cradle: 20 },
                { yOff: 44,  amp: 11, freq: 2.35, speed: -1.20, fillAlpha: 0.15, lineAlpha: 0.30, width: 0.85, cradle: 12 },
                { yOff: 70,  amp: 9,  freq: 1.50, speed: 0.78, fillAlpha: 0.18, lineAlpha: 0.18, width: 0.70, cradle: 6 }
            ];

            waveLayers.forEach((layer, idx) => {
                const ampMul = playing ? 1 : 0.42;
                const amp = layer.amp * ampMul;
                const baseY = seaBaseY + layer.yOff;

                ctx.beginPath();
                const pts = [];
                for (let x = 0; x <= w; x += 8) {
                    const nx = x / w;
                    // 中间托举碗形弧度：海浪从两侧优雅扬起环抱唱片，正下方柔和承托
                    const distFromCenter = Math.abs(x - cx) / (w * 0.52);
                    const cradleCurve = Math.min(1, distFromCenter * distFromCenter) * (-layer.cradle);

                    const w1 = Math.sin(nx * Math.PI * 2 * layer.freq + t * layer.speed + idx * 1.1) * amp;
                    const w2 = Math.cos(nx * Math.PI * 3.4 - t * layer.speed * 0.65 + idx) * (amp * 0.38);
                    const y = baseY + cradleCurve + w1 + w2;
                    pts.push([x, y]);
                    if (x === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }

                // 绘制半透明海面丝绸渐变填充
                ctx.lineTo(w, h);
                ctx.lineTo(0, h);
                ctx.closePath();
                const grad = ctx.createLinearGradient(0, baseY - 24, 0, Math.min(h, baseY + 190));
                grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${layer.fillAlpha})`);
                grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${layer.fillAlpha * 0.38})`);
                grad.addColorStop(1, 'rgba(7, 9, 14, 0)');
                ctx.fillStyle = grad;
                ctx.fill();

                // 绘制极简高光浪脊细线（唱片正下方略微提亮，模拟倒影）
                ctx.beginPath();
                pts.forEach(([px, py], pIdx) => {
                    if (pIdx === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                });
                const lineGrad = ctx.createLinearGradient(0, 0, w, 0);
                lineGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${layer.lineAlpha * 0.35})`);
                lineGrad.addColorStop(0.5, `rgba(${br.r}, ${br.g}, ${br.b}, ${layer.lineAlpha})`);
                lineGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${layer.lineAlpha * 0.35})`);
                ctx.strokeStyle = lineGrad;
                ctx.lineWidth = layer.width;
                ctx.stroke();
            });

            // 3. 从海浪升起的微光浮沫与稀疏音符
            acousticsState.foamSpawnAcc += dt * (playing ? 3.2 : 0.9);
            if (acousticsState.foamSpawnAcc >= 1 && acousticsState.foamPool.length < (playing ? 22 : 9)) {
                acousticsState.foamSpawnAcc = 0;
                acousticsState.foamPool.push(spawnSeaDroplet(w, seaBaseY));
            }
            for (let i = acousticsState.foamPool.length - 1; i >= 0; i--) {
                const p = acousticsState.foamPool[i];
                p.life += dt;
                if (p.life >= p.maxLife) {
                    acousticsState.foamPool.splice(i, 1);
                    continue;
                }
                const frac = p.life / p.maxLife;
                p.x += (p.vx + Math.sin(p.life * 2.0 + p.swayPhase) * 8) * dt;
                p.y += p.vy * dt;
                const alpha = Math.sin(frac * Math.PI) * (playing ? 0.72 : 0.35);

                if (p.isNote) {
                    ctx.font = `400 ${p.size}px "Playfair Display", Georgia, serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = `rgba(${br.r}, ${br.g}, ${br.b}, ${alpha})`;
                    ctx.fillText(p.glyph, p.x, p.y);
                } else {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
                    ctx.fill();
                }
            }
        };

        acousticsState.canvasRafId = requestAnimationFrame(renderFrame);
    }

    function stopMusicOceanCanvas() {
        if (acousticsState.canvasRafId) {
            cancelAnimationFrame(acousticsState.canvasRafId);
            acousticsState.canvasRafId = null;
        }
        if (acousticsState._resizeHandler) {
            window.removeEventListener('resize', acousticsState._resizeHandler);
            acousticsState._resizeHandler = null;
        }
    }

    // ================= 10. 一起听歌 & 悬浮迷你小提琴 =================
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
                : (track.artist || '轻触展开播放界面');
            if (lyricEl) lyricEl.innerText = activeLine;
        }
        if (statusEl) {
            statusEl.innerText = acousticsState.listenTogether
                ? (acousticsState.isPlaying ? '一起听歌 · 对方正同步聆听' : '一起听歌 · 已暂停')
                : (acousticsState.isPlaying ? '独自聆听 · 播放中' : '独自聆听 · 已暂停');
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
                pill.style.left = `${Math.min(maxLeft, Math.max(12, rect.left))}px`;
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
        if (pill) pill.classList.remove('is-expanded', 'active');
    }

    function initAcousticsMiniPillDrag() {
        const pill = document.getElementById('acoustics-mini-pill');
        if (!pill) return;
        let activePointerId = null, dragging = false, moved = false;
        let startX = 0, startY = 0, startLeft = 0, startTop = 0, lastExpandTs = 0;

        pill.addEventListener('pointerdown', (e) => {
            if (e.target.closest('.mini-actions') || activePointerId !== null) return;
            activePointerId = e.pointerId;
            const rect = pill.getBoundingClientRect();
            dragging = true; moved = false;
            startX = e.clientX; startY = e.clientY;
            startLeft = rect.left; startTop = rect.top;
            pill.style.right = 'auto'; pill.style.bottom = 'auto';
            pill.style.left = `${startLeft}px`; pill.style.top = `${startTop}px`;
            try { pill.setPointerCapture(e.pointerId); } catch (err) {}
        });

        pill.addEventListener('pointermove', (e) => {
            if (!dragging || e.pointerId !== activePointerId) return;
            const dx = e.clientX - startX, dy = e.clientY - startY;
            if (Math.hypot(dx, dy) > 6) moved = true;
            if (!moved) return;
            const maxLeft = Math.max(8, window.innerWidth - pill.offsetWidth - 8);
            const maxTop = Math.max(8, window.innerHeight - pill.offsetHeight - 8);
            pill.style.left = `${Math.min(maxLeft, Math.max(8, startLeft + dx))}px`;
            pill.style.top = `${Math.min(maxTop, Math.max(8, startTop + dy))}px`;
        });

        const finish = (e, cancel = false) => {
            if (!dragging || e.pointerId !== activePointerId) return;
            dragging = false; activePointerId = null;
            try { pill.releasePointerCapture(e.pointerId); } catch (err) {}
            if (cancel || moved) return;
            if (!pill.classList.contains('is-expanded')) {
                lastExpandTs = Date.now();
                expandAcousticsMiniPill();
            } else if (Date.now() - lastExpandTs > 260) {
                openAcousticsChamber(true);
            }
        };
        pill.addEventListener('pointerup', e => finish(e, false));
        pill.addEventListener('pointercancel', e => finish(e, true));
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
                snippet.push(`${i === acousticsState.activeLyricIdx ? '▶ 正在唱：' : '  '}${acousticsState.lyrics[i].text}`);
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

    // ================= 11. 全局挂载与启动初始化 =================
    window.__acousticsListenTogetherProvider = buildListenTogetherBlockInternal;

    Object.assign(window, {
        openAcousticsChamber,
        closeAcousticsChamber,
        openAcousticsPlayerView,
        closeAcousticsPlayerView,
        handleAcousticsHomeBack,
        switchAcousticsHomeTab,
        onAcousticsSearchInput,
        clearAcousticsSearch,
        executeAcousticsSearch,
        refreshAcousticsDiscover,
        playAcousticsDetailAll,
        toggleAcousticsPlay,
        playPrevAcousticsTrack,
        playNextAcousticsTrack,
        cycleAcousticsPlayMode,
        seekAcousticsProgress,
        openAcousticsDrawer,
        closeAcousticsDrawer,
        switchAcousticsDrawerTab,
        handleAcousticsLocalAudioUpload,
        deleteAcousticsLocalTrack,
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

    let savedTheme = 'cover-sync';
    try {
        const raw = localStorage.getItem(ACOUSTICS_THEME_LS_KEY);
        if (raw && (raw === 'cover-sync' || FIXED_PALETTES[raw])) savedTheme = raw;
    } catch (e) {}
    setAcousticsTheme(savedTheme, false);

    if (typeof DossierDB !== 'undefined' && DossierDB.init) {
        DossierDB.init().then(() => DossierDB.get(ACOUSTICS_THEME_LS_KEY)).then(dbVal => {
            if (dbVal && (dbVal === 'cover-sync' || FIXED_PALETTES[dbVal])) {
                setAcousticsTheme(dbVal, false);
            }
        }).catch(() => {});
    }

    syncListenTogetherUI();
    initAcousticsMiniPillDrag();
    restoreAcousticsLocalTracksFromDB();
    if (typeof window.syncF2dVinylWidget === 'function') {
        window.syncF2dVinylWidget();
    }
})();
