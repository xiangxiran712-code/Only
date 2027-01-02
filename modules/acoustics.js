/* =========================================================================
   DOSSIER MODULE // 音乐厅（现代主页 + 赛博全息小提琴播放页 + 封面动态取色）
   结构：音乐主页（推荐 / 歌单 / 本地 / 搜索） -> 点击单曲展开赛博全息播放页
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
            --ac-accent-bright: #78a8ff;
            --ac-accent-deep: #00237a;
            --ac-accent-rgb: 47, 107, 255;
            --ac-bright-rgb: 120, 168, 255;
            --ac-accent-fg: #ffffff;

            /* 音乐主页浅色极简默认变量（自动响应主站暗夜模式） */
            --ac-home-bg: #f3f5f9;
            --ac-home-surface: rgba(255, 255, 255, 0.86);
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
            letter-spacing: 1.6px;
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

        /* 搜索框 + 导航胶囊 */
        .ac-home-tools {
            padding: 10px 14px 8px 14px;
            display: flex;
            flex-direction: column;
            gap: 9px;
            flex-shrink: 0;
        }
        .ac-search-row {
            display: flex;
            align-items: center;
            gap: 7px;
        }
        .ac-search-wrap {
            flex: 1;
            position: relative;
            display: flex;
            align-items: center;
        }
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

        /* 主页滚动视口 */
        .ac-home-scroll {
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            scrollbar-width: none;
            padding: 6px 14px 86px 14px;
            display: flex;
            flex-direction: column;
            gap: 16px;
            box-sizing: border-box;
        }
        .ac-home-scroll::-webkit-scrollbar { display: none; }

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

        /* 推荐歌单横向滚动画廊 */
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

        /* 我的歌单 2 列网格 */
        .ac-pl-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 10px;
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

        /* 歌单详情头部卡 */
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
        .ac-detail-meta {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            gap: 5px;
        }
        .ac-detail-name {
            font-family: var(--font-sans);
            font-size: 12px;
            font-weight: 700;
            color: var(--ac-home-ink);
            line-height: 1.35;
        }
        .ac-detail-sub {
            font-family: var(--font-typewriter);
            font-size: 7.5px;
            color: var(--ac-home-muted);
        }

        /* 极简线条歌曲列表行 */
        .ac-track-list {
            display: flex;
            flex-direction: column;
            gap: 7px;
        }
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
        .ac-track-info {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
            gap: 2px;
        }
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

        /* 主页底部：正在播放悬浮胶囊条 */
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
            border: 1px solid rgba(var(--ac-bright-rgb), 0.36);
            color: #ffffff;
            align-items: center;
            gap: 10px;
            z-index: 12;
            cursor: pointer;
            box-sizing: border-box;
            transition: border-color 0.45s ease;
        }
        .ac-home-nowbar.visible { display: flex; }
        .ac-nowbar-cover {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            overflow: hidden;
            background: rgba(var(--ac-accent-rgb), 0.28);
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
            border-color: rgba(var(--ac-bright-rgb), 0.7);
        }
        .ac-nowbar-btn svg { width: 13px; height: 13px; stroke: currentColor; fill: none; stroke-width: 1.8; }

        /* ================= 第二层：全屏赛博全息小提琴播放界面 ================= */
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
                radial-gradient(circle at 50% 41%, rgba(var(--ac-accent-rgb), 0.24) 0%, rgba(var(--ac-accent-rgb), 0.06) 40%, transparent 68%),
                #05060a;
            transform: translateY(104%);
            opacity: 0;
            pointer-events: none;
            transition: transform 0.38s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease, background 0.65s ease;
            overflow: hidden;
        }
        .ac-player-overlay.open {
            transform: translateY(0);
            opacity: 1;
            pointer-events: auto;
        }

        /* 极细赛博精密网格背景 + 封面暗雾氛围 */
        .ac-cyber-grid-bg {
            position: absolute;
            inset: 0;
            pointer-events: none;
            z-index: 0;
            background-image:
                linear-gradient(rgba(var(--ac-bright-rgb), 0.045) 1px, transparent 1px),
                linear-gradient(90deg, rgba(var(--ac-bright-rgb), 0.045) 1px, transparent 1px);
            background-size: 36px 36px;
            -webkit-mask-image: radial-gradient(circle at 50% 42%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.18) 58%, transparent 82%);
            mask-image: radial-gradient(circle at 50% 42%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.18) 58%, transparent 82%);
        }
        .ac-cover-blur-ambient {
            position: absolute;
            inset: -24px;
            background-size: cover;
            background-position: center;
            filter: blur(52px) saturate(135%);
            opacity: 0.16;
            pointer-events: none;
            z-index: 0;
            transition: opacity 0.6s ease;
        }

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
            padding: calc(16px + env(safe-area-inset-top, 0px)) 16px calc(22px + env(safe-area-inset-bottom, 0px)) 16px;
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
            height: 30px;
            padding: 0 11px;
            border-radius: 6px;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.28);
            color: #f4f6fa;
            font-family: var(--font-typewriter);
            font-size: 8px;
            font-weight: 600;
            letter-spacing: 0.8px;
            cursor: pointer;
            transition: border-color 0.25s ease, background 0.25s ease;
        }
        .acoustics-pill-btn:hover {
            background: rgba(var(--ac-accent-rgb), 0.22);
            border-color: var(--ac-accent-bright);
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
            height: 30px;
            padding: 0 11px;
            border-radius: 6px;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.18);
            color: rgba(255, 255, 255, 0.72);
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            letter-spacing: 0.7px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .acoustics-together-pill.is-shared {
            background: rgba(var(--ac-accent-rgb), 0.34);
            border-color: rgba(var(--ac-bright-rgb), 0.75);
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
            box-shadow: 0 0 8px var(--ac-accent-bright);
        }

        /* 赛博 HUD 顶部细线遥测标 */
        .ac-hud-telemetry {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 6px 2px 0 2px;
            font-family: var(--font-typewriter);
            font-size: 7px;
            letter-spacing: 1px;
            color: rgba(var(--ac-bright-rgb), 0.62);
            pointer-events: none;
        }

        /* 赛博小提琴全息主舞台 */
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
            position: absolute;
            top: 45%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: min(92vw, 390px);
            height: min(92vw, 390px);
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
        @keyframes slowOrbitSpinReverse {
            0% { transform: rotate(360deg); }
            100% { transform: rotate(0deg); }
        }

        .ac-hud-ring-outer {
            transform-origin: 140px 172px;
            animation: slowOrbitSpin 38s linear infinite;
            opacity: 0.48;
        }
        #view-acoustics.is-playing .ac-hud-ring-outer { animation-duration: 20s; opacity: 0.78; }

        .ac-hud-ring-inner {
            transform-origin: 140px 172px;
            animation: slowOrbitSpinReverse 26s linear infinite;
            opacity: 0.36;
        }
        #view-acoustics.is-playing .ac-hud-ring-inner { animation-duration: 14s; opacity: 0.68; }

        .violin-svg {
            width: 100%;
            height: 100%;
            overflow: visible;
            shape-rendering: geometricPrecision;
            filter: drop-shadow(0 0 8px rgba(var(--ac-accent-rgb), 0.45));
            transition: filter 0.6s ease;
        }
        .violin-svg path,
        .violin-svg line,
        .violin-svg rect,
        .violin-svg circle,
        .violin-svg polyline {
            vector-effect: non-scaling-stroke;
        }

        /* 琴身激光巡航能量流光 */
        .violin-cyber-trace {
            stroke-dasharray: 18 82;
            stroke-dashoffset: 100;
            opacity: 0.55;
            animation: cyberTraceSweep 4.2s linear infinite;
        }
        #view-acoustics.is-playing .violin-cyber-trace {
            opacity: 1;
            animation-duration: 1.9s;
        }
        @keyframes cyberTraceSweep {
            0% { stroke-dashoffset: 100; }
            100% { stroke-dashoffset: 0; }
        }

        /* 琴弓往复拉奏 */
        .violin-bow-group {
            transform-box: fill-box;
            transform-origin: center center;
            animation: violinBowDraw 4.6s cubic-bezier(0.42, 0.06, 0.58, 0.94) infinite alternate;
        }
        #view-acoustics.is-playing .violin-bow-group { animation-duration: 2.5s; }
        @keyframes violinBowDraw {
            0% { transform: translate(-48px, 5px) rotate(-4.5deg); }
            50% { transform: translate(0px, 0px) rotate(-1.5deg); }
            100% { transform: translate(48px, -5px) rotate(1.5deg); }
        }

        /* 琴弦高频震颤 */
        .violin-string-line {
            animation: stringVibrate 0.3s ease-in-out infinite alternate;
        }
        #view-acoustics.is-playing .violin-string-line { animation-duration: 0.12s; }
        @keyframes stringVibrate {
            0% { stroke-opacity: 0.45; }
            100% { stroke-opacity: 1; }
        }

        /* 弓弦共振激光脉冲核心 */
        .ac-resonance-core {
            transform-box: fill-box;
            transform-origin: center center;
            opacity: 0.38;
            animation: corePulseIdle 2.6s ease-in-out infinite alternate;
        }
        #view-acoustics.is-playing .ac-resonance-core {
            opacity: 0.95;
            animation: corePulsePlay 1.15s ease-in-out infinite;
        }
        @keyframes corePulseIdle {
            0% { transform: scale(0.75) rotate(0deg); opacity: 0.25; }
            100% { transform: scale(1.05) rotate(45deg); opacity: 0.6; }
        }
        @keyframes corePulsePlay {
            0% { transform: scale(0.72) rotate(0deg); opacity: 0.5; }
            50% { transform: scale(1.32) rotate(90deg); opacity: 1; }
            100% { transform: scale(0.72) rotate(180deg); opacity: 0.5; }
        }

        /* 双行歌词 */
        .acoustics-lyric-stage {
            width: 100%;
            min-height: 46px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 4px;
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
            text-shadow: 0 0 14px rgba(var(--ac-accent-rgb), 0.55);
            line-height: 1.5;
            min-height: 20px;
            transition: text-shadow 0.5s ease;
        }
        .acoustics-lyric-next {
            font-family: var(--font-typewriter);
            font-size: 9px;
            letter-spacing: 0.5px;
            color: rgba(255, 255, 255, 0.52);
            min-height: 14px;
        }

        /* 底部赛博玻璃控制舱 */
        .acoustics-deck {
            width: 100%;
            background: rgba(10, 12, 18, 0.72);
            backdrop-filter: blur(22px);
            -webkit-backdrop-filter: blur(22px);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.26);
            border-radius: 14px;
            padding: 14px 16px;
            display: flex;
            flex-direction: column;
            gap: 11px;
            position: relative;
            z-index: 6;
            transition: border-color 0.5s ease;
        }
        .acoustics-deck::before {
            content: '';
            position: absolute;
            top: 0;
            left: 18px;
            right: 18px;
            height: 1px;
            background: linear-gradient(90deg, transparent, var(--ac-accent-bright), transparent);
            opacity: 0.65;
            pointer-events: none;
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
            letter-spacing: 0.5px;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .acoustics-track-artist {
            font-family: var(--font-typewriter);
            font-size: 8.5px;
            color: rgba(255, 255, 255, 0.58);
            margin-top: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .acoustics-track-cover {
            width: 42px;
            height: 42px;
            border-radius: 8px;
            border: 1px solid rgba(var(--ac-bright-rgb), 0.45);
            background: rgba(var(--ac-accent-rgb), 0.22);
            overflow: hidden;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: border-color 0.5s ease;
        }
        .acoustics-track-cover img { width: 100%; height: 100%; object-fit: cover; display: none; }
        .acoustics-track-cover.has-img img { display: block; }
        .acoustics-track-cover.has-img svg { display: none; }
        .acoustics-track-cover svg { width: 17px; height: 17px; stroke: var(--ac-accent-bright); fill: none; }

        .acoustics-progress-row { display: flex; align-items: center; gap: 8px; }
        .acoustics-time-label {
            font-family: var(--font-typewriter);
            font-size: 8px;
            color: rgba(255, 255, 255, 0.58);
            min-width: 30px;
        }
        .acoustics-time-label.right { text-align: right; }
        .acoustics-seek-slider {
            flex: 1;
            -webkit-appearance: none;
            height: 2px;
            background: rgba(255, 255, 255, 0.16);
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
            box-shadow: 0 0 8px var(--ac-accent);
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
            transition: all 0.2s ease;
        }
        .acoustics-icon-btn:hover {
            background: rgba(var(--ac-accent-rgb), 0.22);
            border-color: rgba(var(--ac-bright-rgb), 0.45);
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
            border: 1px solid rgba(var(--ac-bright-rgb), 0.78);
            color: var(--ac-accent-fg);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            box-shadow: 0 0 18px rgba(var(--ac-accent-rgb), 0.45);
            transition: transform 0.2s ease, background 0.4s ease, box-shadow 0.4s ease;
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
            border: 1px solid rgba(var(--ac-bright-rgb, 120, 168, 255), 0.24);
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
            background: rgba(var(--ac-accent-rgb, 47, 107, 255), 0.30);
            border-color: rgba(var(--ac-bright-rgb, 120, 168, 255), 0.65);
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

        /* ================= 悬浮动态赛博小提琴迷你控制台（同步封面取色） ================= */
        #acoustics-mini-pill {
            --ac-accent: #2f6bff;
            --ac-accent-bright: #78a8ff;
            --ac-accent-rgb: 47, 107, 255;
            --ac-bright-rgb: 120, 168, 255;

            display: none;
            position: fixed;
            top: 66px;
            right: 12px;
            z-index: 1150;
            width: 54px;
            height: 54px;
            padding: 0;
            border-radius: 0;
            background: transparent;
            border: none;
            color: #f4f6fa;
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
                        border-color 0.45s ease;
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
            filter: drop-shadow(0 0 6px rgba(var(--ac-accent-rgb), 0.55));
            transition: transform 0.25s ease, filter 0.45s ease;
        }
        .mini-violin-svg path,
        .mini-violin-svg line { vector-effect: non-scaling-stroke; }
        .mini-note-fab:hover .mini-violin-svg { transform: scale(1.07); }

        .mini-violin-trace {
            stroke-dasharray: 22 78;
            stroke-dashoffset: 100;
            opacity: 0.78;
            animation: miniViolinTraceFlow 3.4s linear infinite;
        }
        #acoustics-mini-pill.is-playing .mini-violin-trace { opacity: 1; animation-duration: 1.5s; }
        @keyframes miniViolinTraceFlow { 0% { stroke-dashoffset: 100; } 100% { stroke-dashoffset: 0; } }

        .mini-violin-bow {
            transform-box: fill-box;
            transform-origin: center center;
            animation: miniViolinBowIdle 4.2s ease-in-out infinite alternate;
        }
        #acoustics-mini-pill.is-playing .mini-violin-bow {
            animation: miniViolinBowPlay 1.8s cubic-bezier(0.42, 0.06, 0.58, 0.94) infinite alternate;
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

        .mini-violin-wave { transform-box: fill-box; transform-origin: center center; opacity: 0; }
        #acoustics-mini-pill.is-playing .mini-violin-wave {
            animation: miniWaveRipple 1.75s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        #acoustics-mini-pill.is-playing .mini-violin-wave.wave-2 { animation-delay: 0.6s; }
        @keyframes miniWaveRipple {
            0% { opacity: 0; transform: scale(0.84); }
            35% { opacity: 0.9; }
            100% { opacity: 0; transform: scale(1.24); }
        }

        #acoustics-mini-pill.is-expanded {
            width: min(286px, calc(100vw - 24px));
            height: auto;
            padding: 10px 11px 9px 11px;
            border-radius: 12px;
            background:
                radial-gradient(circle at 12% 16%, rgba(var(--ac-accent-rgb), 0.32) 0%, transparent 56%),
                rgba(8, 10, 16, 0.92);
            backdrop-filter: blur(22px);
            -webkit-backdrop-filter: blur(22px);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.44);
            color: #f4f6fa;
            justify-content: flex-start;
            overflow: hidden;
        }
        #acoustics-mini-pill.is-expanded .mini-note-fab { display: none; }

        .mini-expanded-wrap {
            display: none;
            width: 100%;
            flex-direction: column;
            gap: 8px;
        }
        #acoustics-mini-pill.is-expanded .mini-expanded-wrap { display: flex; }

        .mini-exp-top { display: flex; align-items: center; gap: 9px; width: 100%; }
        .mini-vinyl-disc {
            width: 40px;
            height: 40px;
            border-radius: 7px;
            background: rgba(var(--ac-accent-rgb), 0.22);
            border: 1px solid rgba(var(--ac-bright-rgb), 0.48);
            flex-shrink: 0;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .mini-vinyl-disc img { width: 100%; height: 100%; object-fit: cover; display: none; }
        .mini-vinyl-disc.has-img img { display: block; }
        .mini-vinyl-disc.has-img svg { display: none; }
        .mini-vinyl-disc svg { width: 22px; height: 22px; }

        .mini-track-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .mini-track-name {
            font-family: var(--font-sans);
            font-size: 10.5px;
            font-weight: 700;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .mini-lyric-line {
            font-family: var(--font-serif);
            font-size: 8.5px;
            color: var(--ac-accent-bright);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .mini-top-ops { display: flex; align-items: center; gap: 4px; align-self: flex-start; flex-shrink: 0; }
        .mini-progress-track {
            width: 100%;
            height: 1.5px;
            background: rgba(255, 255, 255, 0.14);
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
            color: rgba(255, 255, 255, 0.62);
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
            background: rgba(255, 255, 255, 0.06);
            color: rgba(244, 246, 250, 0.88);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            padding: 0;
        }
        .mini-ctrl-btn.is-shared,
        .mini-ctrl-btn.is-play-main {
            background: var(--ac-accent);
            border-color: rgba(var(--ac-bright-rgb), 0.7);
            color: #ffffff;
        }
        .mini-ctrl-btn.is-play-main { width: 28px; }
        .mini-ctrl-btn.is-ghost { width: 20px; height: 20px; color: rgba(255, 255, 255, 0.6); }
        .mini-ctrl-btn svg { width: 11px; height: 11px; stroke: currentColor; stroke-width: 1.65; fill: none; }
    `;

    if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
        window.DossierBus.mountStyle('dossier-acoustics-style', ACOUSTICS_CSS);
    } else {
        const st = document.createElement('style');
        st.id = 'dossier-acoustics-style';
        st.textContent = ACOUSTICS_CSS;
        document.head.appendChild(st);
    }

    // ================= 2. 挂载 DOM（主页 + 赛博全息播放页 + 歌单抽屉 + 扫码弹窗 + 悬浮小提琴） =================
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

            <!-- 主页底部当前播放条（点击展开全屏赛博小提琴播放页） -->
            <div class="ac-home-nowbar" id="ac-home-nowbar" onclick="openAcousticsPlayerView()">
                <div class="ac-nowbar-cover" id="ac-nowbar-cover">
                    <svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    <img id="ac-nowbar-cover-img" src="" alt="">
                </div>
                <div class="ac-nowbar-meta">
                    <div class="ac-nowbar-title" id="ac-nowbar-title">尚未播放</div>
                    <div class="ac-nowbar-sub" id="ac-nowbar-sub">轻触展开全息播放界面</div>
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

        <!-- ================= 第二层：全屏赛博全息小提琴播放界面 ================= -->
        <div class="ac-player-overlay" id="ac-player-overlay">
            <div class="ac-cover-blur-ambient" id="ac-cover-blur-ambient"></div>
            <div class="ac-cyber-grid-bg"></div>
            <canvas id="acoustics-notes-canvas"></canvas>

            <div class="acoustics-shell">
                <div>
                    <header class="acoustics-top-bar">
                        <button type="button" class="acoustics-pill-btn" onclick="closeAcousticsPlayerView()" title="收起回到音乐主页">
                            <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
                            <span>主页</span>
                        </button>

                        <button type="button" class="acoustics-together-pill is-shared" id="acoustics-together-btn" onclick="toggleListenTogetherMode()">
                            <span class="acoustics-together-dot"></span>
                            <span id="acoustics-together-label">一起听歌 · 已开启</span>
                        </button>

                        <button type="button" class="acoustics-pill-btn" onclick="openNeteaseLoginModal()" title="配色与账号设置">
                            <span id="ac-color-mode-tag">封面随色</span>
                        </button>
                    </header>

                    <div class="ac-hud-telemetry">
                        <span id="ac-hud-freq">ACOUSTIC // 44.1 KHZ</span>
                        <span id="ac-hud-hex">CHROMA // #2F6BFF</span>
                    </div>
                </div>

                <!-- 赛博朋克全息小提琴核心区 -->
                <main class="violin-hero-stage">
                    <div class="violin-aura-halo">
                        <svg class="violin-svg" viewBox="0 0 280 340" xmlns="http://www.w3.org/2000/svg">
                            <defs>
                                <linearGradient id="cyberViolinMainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#8ab8ff"/>
                                    <stop offset="50%" stop-color="#2f6bff"/>
                                    <stop offset="100%" stop-color="#0038d1"/>
                                </linearGradient>
                                <linearGradient id="cyberTraceLaserGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stop-color="#ffffff"/>
                                    <stop offset="55%" stop-color="#8ab8ff"/>
                                    <stop offset="100%" stop-color="#2f6bff"/>
                                </linearGradient>
                                <linearGradient id="cyberBowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stop-color="#2f6bff" stop-opacity="0.6"/>
                                    <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
                                    <stop offset="100%" stop-color="#2f6bff" stop-opacity="0.8"/>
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

                            <!-- 赛博 HUD 双层精密旋转轨道 -->
                            <g class="ac-hud-ring-outer" stroke="url(#cyberViolinMainGrad)" fill="none">
                                <circle cx="140" cy="172" r="126" stroke-width="0.7" stroke-dasharray="36 14 6 14"/>
                                <circle cx="140" cy="172" r="132" stroke-width="0.45" stroke-dasharray="2 8" opacity="0.75"/>
                                <line x1="140" y1="36" x2="140" y2="48" stroke-width="1"/>
                                <line x1="140" y1="296" x2="140" y2="308" stroke-width="1"/>
                                <line x1="4" y1="172" x2="16" y2="172" stroke-width="1"/>
                                <line x1="264" y1="172" x2="276" y2="172" stroke-width="1"/>
                            </g>
                            <g class="ac-hud-ring-inner" stroke="url(#cyberTraceLaserGrad)" fill="none">
                                <circle cx="140" cy="172" r="108" stroke-width="0.65" stroke-dasharray="22 28 8 20"/>
                                <path d="M 52 104 L 44 104 L 44 112" stroke-width="0.9"/>
                                <path d="M 228 104 L 236 104 L 236 112" stroke-width="0.9"/>
                                <path d="M 52 240 L 44 240 L 44 232" stroke-width="0.9"/>
                                <path d="M 228 240 L 236 240 L 236 232" stroke-width="0.9"/>
                            </g>

                            <!-- 纯线条赛博全息小提琴本体 -->
                            <g transform="translate(140 172) rotate(42) scale(1.12) translate(-140 -172)">
                                <use href="#strad-body-contour" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="1.2"/>
                                <!-- 沿琴身流动的高能激光束 -->
                                <use class="violin-cyber-trace" pathLength="100" href="#strad-body-contour" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="2.1" stroke-linecap="round"/>

                                <g transform="translate(140 198) scale(0.955 0.964) translate(-140 -198)">
                                    <use href="#strad-body-contour" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.55" opacity="0.68"/>
                                </g>
                                <g transform="translate(140 198) scale(0.86 0.89) translate(-140 -198)">
                                    <use href="#strad-body-contour" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.4" stroke-dasharray="4 4" opacity="0.38"/>
                                </g>
                                <line x1="140" y1="112" x2="140" y2="284" stroke="url(#cyberViolinMainGrad)" stroke-width="0.4" stroke-dasharray="3 3" opacity="0.35"/>

                                <!-- 琴颈、弦轴箱与螺旋涡头 -->
                                <path d="M 135.2 110.5 L 136.6 64 L 143.4 64 L 144.8 110.5" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.85"/>
                                <path d="M 136.6 64 L 135.8 39 L 144.2 39 L 143.4 64" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.75"/>
                                <path d="M 135.8 39 C 133.5 32, 134.5 23.5, 140 23.5 C 145.5 23.5, 146.8 31, 143.2 35 C 140.5 37.8, 136.8 35.8, 137.4 32 C 137.8 29.2, 141.2 28.5, 141.8 31"
                                      fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.9" stroke-linecap="round"/>

                                <!-- 弦轴 -->
                                <path d="M 124.5 45 L 136 45 M 124.5 43.4 L 128.5 44.3 L 128.5 45.7 L 124.5 46.6 Z" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.65"/>
                                <path d="M 124.5 55 L 136.3 55 M 124.5 53.4 L 128.5 54.3 L 128.5 55.7 L 124.5 56.6 Z" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.65"/>
                                <path d="M 155.5 42 L 144 42 M 155.5 40.4 L 151.5 41.3 L 151.5 42.7 L 155.5 43.6 Z" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.65"/>
                                <path d="M 155.5 52 L 143.7 52 M 155.5 50.4 L 151.5 51.3 L 151.5 52.7 L 155.5 53.6 Z" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.65"/>

                                <!-- 指板、F 音孔、琴马、腮托、拉弦板 -->
                                <path d="M 136.8 64 L 143.2 64 L 146.5 186 Q 140 189.2 133.5 186 Z" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.75"/>
                                <path d="M 124.2 177.5 C 122 175.5, 119.5 178.5, 120.8 184 C 122.4 191, 121.6 205, 118.2 213 C 116.8 216.2, 113.8 216.5, 112.8 213.6" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.92" stroke-linecap="round"/>
                                <path d="M 155.8 177.5 C 158 175.5, 160.5 178.5, 159.2 184 C 157.6 191, 158.4 205, 161.8 213 C 163.2 216.2, 166.2 216.5, 167.2 213.6" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.92" stroke-linecap="round"/>
                                <path d="M 128.5 203.5 Q 140 199.5 151.5 203.5 L 150.2 208.5 L 144.8 208.5 Q 140 205.5 135.2 208.5 L 129.8 208.5 Z" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.78" stroke-linejoin="round"/>
                                <path d="M 101 247 C 93 256, 100 274, 123 277.5 C 130.5 278.5, 134 272.5, 131.5 265 C 127.5 255.5, 111.5 243.5, 101 247 Z" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.7"/>
                                <path d="M 133.2 232 L 146.8 232 L 143.4 279 L 136.6 279 Z" fill="none" stroke="url(#cyberViolinMainGrad)" stroke-width="0.75"/>

                                <!-- 四根共振琴弦 -->
                                <line class="violin-string-line" x1="137.6" y1="64" x2="135.4" y2="232" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.5"/>
                                <line class="violin-string-line" x1="139.2" y1="64" x2="138.5" y2="232" stroke="#ffffff" stroke-width="0.55"/>
                                <line class="violin-string-line" x1="140.8" y1="64" x2="141.5" y2="232" stroke="#ffffff" stroke-width="0.55"/>
                                <line class="violin-string-line" x1="142.4" y1="64" x2="144.6" y2="232" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.5"/>

                                <!-- 激光脉冲核心（弓弦共振点） -->
                                <path class="ac-resonance-core" d="M 140 187 L 142.2 194.2 L 149.4 196.4 L 142.2 198.6 L 140 205.8 L 137.8 198.6 L 130.6 196.4 L 137.8 194.2 Z"
                                      fill="#ffffff" stroke="url(#cyberViolinMainGrad)" stroke-width="0.6"/>

                                <!-- 动态琴弓 -->
                                <g class="violin-bow-group">
                                    <line x1="14" y1="196.5" x2="266" y2="196.5" stroke="#ffffff" stroke-width="0.55" opacity="0.9"/>
                                    <path d="M 12 193.8 Q 140 188.8 268 193.2" fill="none" stroke="url(#cyberBowGrad)" stroke-width="1.05" stroke-linecap="round"/>
                                    <path d="M 16 193.6 L 30 193.4 L 29 196.5 L 16 196.5 Z" fill="none" stroke="url(#cyberTraceLaserGrad)" stroke-width="0.65"/>
                                </g>
                            </g>
                        </svg>
                    </div>

                    <div class="acoustics-lyric-stage">
                        <div class="acoustics-lyric-now" id="acoustics-lyric-now">等待旋律响起</div>
                        <div class="acoustics-lyric-next" id="acoustics-lyric-next">色彩随封面自动流转</div>
                    </div>
                </main>

                <footer class="acoustics-deck">
                    <div class="acoustics-track-head">
                        <div class="acoustics-track-meta">
                            <div class="acoustics-track-title" id="acoustics-track-title">尚未选取曲目</div>
                            <div class="acoustics-track-artist" id="acoustics-track-artist">点击主页歌曲开始播放</div>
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

    <!-- 播放页快捷播放队列抽屉 -->
    <div class="acoustics-drawer-overlay" id="acoustics-drawer-overlay" onclick="if(event.target === this) closeAcousticsDrawer()">
        <div class="acoustics-drawer-sheet">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.12); padding-bottom:8px;">
                <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;">当前播放队列 (<span id="ac-track-count">0</span>)</span>
                <div style="display:flex; gap:6px; align-items:center;">
                    <button type="button" class="btn-sub-action" style="padding:3px 8px; font-size:7.5px; color:#f4f6fa; background:rgba(255,255,255,0.06); border-color:rgba(255,255,255,0.2);" onclick="document.getElementById('acoustics-local-picker').click()">+ 导入本地音频</button>
                    <button type="button" class="memory-modal-close" style="color:rgba(255,255,255,0.7);" onclick="closeAcousticsDrawer()">✕</button>
                </div>
            </div>
            <div class="acoustics-list-scroll" id="acoustics-tracks-host"></div>
        </div>
    </div>

    <!-- 网易云扫码登录 & 配色模式弹窗 -->
    <div class="memory-modal-overlay" id="netease-login-modal" onclick="if(event.target === this) closeNeteaseLoginModal()">
        <div class="memory-modal-sheet">
            <div class="memory-modal-head">
                <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;">网易云账号与视觉设置</span>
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
                <span class="editor-label">PLAYER CHROMA / 播放页配色模式</span>
                <div class="acoustics-theme-grid" id="acoustics-theme-grid">
                    <button type="button" class="acoustics-theme-chip active" data-ac-theme="cover-sync" onclick="setAcousticsTheme('cover-sync')">
                        <span class="acoustics-swatch-dot" style="background:linear-gradient(135deg,#60a5fa,#a78bfa);"></span>
                        <span>封面随色</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="blue-black" onclick="setAcousticsTheme('blue-black')">
                        <span class="acoustics-swatch-dot" style="background:#2f6bff;"></span>
                        <span>克莱因蓝</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="red-black" onclick="setAcousticsTheme('red-black')">
                        <span class="acoustics-swatch-dot" style="background:#e04f5a;"></span>
                        <span>深红脉冲</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="cyan-black" onclick="setAcousticsTheme('cyan-black')">
                        <span class="acoustics-swatch-dot" style="background:#22d3ee;"></span>
                        <span>冰青科技</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="violet-black" onclick="setAcousticsTheme('violet-black')">
                        <span class="acoustics-swatch-dot" style="background:#a78bfa;"></span>
                        <span>暗紫激光</span>
                    </button>
                    <button type="button" class="acoustics-theme-chip" data-ac-theme="mono-black" onclick="setAcousticsTheme('mono-black')">
                        <span class="acoustics-swatch-dot" style="background:#e2e8f0;"></span>
                        <span>钛银纯白</span>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- 全局悬浮动态赛博小提琴迷你控制台 -->
    <div id="acoustics-mini-pill" title="轻触展开迷你播放器，按住可自由拖动">
        <div class="mini-note-fab" id="mini-note-fab">
            <svg class="mini-violin-svg" viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="miniKleinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#8ab8ff"/>
                        <stop offset="50%" stop-color="#2f6bff"/>
                        <stop offset="100%" stop-color="#002FA7"/>
                    </linearGradient>
                    <linearGradient id="miniTraceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#ffffff"/>
                        <stop offset="55%" stop-color="#8ab8ff"/>
                        <stop offset="100%" stop-color="#2f6bff"/>
                    </linearGradient>
                </defs>

                <path class="mini-violin-wave" d="M 10 24 Q 15 14 25 11" fill="none" stroke="url(#miniTraceGrad)" stroke-width="1.05" stroke-linecap="round"/>
                <path class="mini-violin-wave wave-2" d="M 48 61 Q 58 57 62 47" fill="none" stroke="url(#miniKleinGrad)" stroke-width="1.0" stroke-linecap="round"/>

                <g transform="translate(36 36) rotate(45) translate(-32 -32)">
                    <path d="M 32 20 C 26.5 20, 22.8 23.2, 22.8 28 C 22.8 30.8, 24.4 32.3, 23.4 33.4 C 25.8 34.4, 26.4 36.2, 26.4 38 C 26.4 39.8, 25.2 41.4, 22.2 42.3 C 23.2 43.3, 20.2 45.6, 20.2 50.2 C 20.2 56.2, 25.2 60, 32 60 C 38.8 60, 43.8 56.2, 43.8 50.2 C 43.8 45.6, 40.8 43.3, 41.8 42.3 C 38.8 41.4, 37.6 39.8, 37.6 38 C 37.6 36.2, 38.2 34.4, 40.6 33.4 C 39.6 32.3, 41.2 30.8, 41.2 28 C 41.2 23.2, 37.5 20, 32 20 Z"
                          fill="none" stroke="url(#miniKleinGrad)" stroke-width="1.35" stroke-linejoin="round"/>
                    <path class="mini-violin-trace" pathLength="100"
                          d="M 32 20 C 26.5 20, 22.8 23.2, 22.8 28 C 22.8 30.8, 24.4 32.3, 23.4 33.4 C 25.8 34.4, 26.4 36.2, 26.4 38 C 26.4 39.8, 25.2 41.4, 22.2 42.3 C 23.2 43.3, 20.2 45.6, 20.2 50.2 C 20.2 56.2, 25.2 60, 32 60 C 38.8 60, 43.8 56.2, 43.8 50.2 C 43.8 45.6, 40.8 43.3, 41.8 42.3 C 38.8 41.4, 37.6 39.8, 37.6 38 C 37.6 36.2, 38.2 34.4, 40.6 33.4 C 39.6 32.3, 41.2 30.8, 41.2 28 C 41.2 23.2, 37.5 20, 32 20 Z"
                          fill="none" stroke="url(#miniTraceGrad)" stroke-width="1.9" stroke-linecap="round"/>
                    <path d="M 30.6 20 L 31 9 L 33 9 L 33.4 20" fill="none" stroke="url(#miniKleinGrad)" stroke-width="1.15"/>
                    <path d="M 31 9 C 30 6.8, 30.6 4.5, 32.2 4.5 C 33.8 4.5, 34.2 6.8, 32.8 8" fill="none" stroke="url(#miniTraceGrad)" stroke-width="1.15" stroke-linecap="round"/>
                    <line x1="31.5" y1="10" x2="31.3" y2="47.5" stroke="#ffffff" stroke-width="0.7"/>
                    <line x1="32.5" y1="10" x2="32.7" y2="47.5" stroke="#ffffff" stroke-width="0.7"/>
                    <g class="mini-violin-bow">
                        <line x1="5" y1="39.4" x2="59" y2="39.4" stroke="#ffffff" stroke-width="0.75" opacity="0.92"/>
                        <path d="M 4 37.9 Q 32 36.2 60 37.8" fill="none" stroke="url(#miniKleinGrad)" stroke-width="1.25" stroke-linecap="round"/>
                    </g>
                </g>
            </svg>
        </div>

        <div class="mini-expanded-wrap">
            <div class="mini-exp-top">
                <div class="mini-vinyl-disc" id="mini-vinyl-disc">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    <img id="mini-vinyl-img" src="" alt="Cover">
                </div>

                <div class="mini-track-body">
                    <div class="mini-track-name" id="mini-track-name">尚未选取曲目</div>
                    <div class="mini-lyric-line" id="mini-lyric-line">轻触进入全息播放页</div>
                </div>

                <div class="mini-top-ops mini-actions" onclick="event.stopPropagation()">
                    <button type="button" class="mini-ctrl-btn is-ghost" onclick="collapseAcousticsMiniPill()" title="收拢为小提琴">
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
        'blue-black':   { h: 222, s: 94, l: 58 },
        'red-black':    { h: 354, s: 82, l: 58 },
        'cyan-black':   { h: 188, s: 86, l: 56 },
        'violet-black': { h: 262, s: 84, l: 64 },
        'mono-black':   { h: 215, s: 12, l: 82 }
    };

    const acousticsState = {
        apiBase: (localStorage.getItem('dossier_netease_api_base') || '').trim() === BUILTIN_NETEASE_API_BASE
            ? ''
            : (localStorage.getItem('dossier_netease_api_base') || ''),
        cookie: localStorage.getItem('dossier_netease_cookie') || '',
        user: null,
        // 主页视图数据
        homeTab: 'discover',        // 'discover' | 'playlists' | 'local'
        homeSubView: 'tabs',        // 'tabs' | 'playlist_detail' | 'search'
        recPlaylists: [],
        recSongs: [],
        recLoaded: false,
        playlists: [],
        localTracks: [],
        detailPlaylist: null,
        detailTracks: [],
        searchQuery: '',
        searchResults: [],
        // 播放队列与状态
        tracks: [],
        currentIndex: -1,
        isPlaying: false,
        playerOpen: false,
        playMode: 'list',
        lyrics: [],
        activeLyricIdx: -1,
        // 视觉取色与动画
        themeMode: localStorage.getItem(ACOUSTICS_THEME_LS_KEY) || 'cover-sync',
        currentRgb: { r: 47, g: 107, b: 255 },
        targetRgb: { r: 47, g: 107, b: 255 },
        brightRgb: { r: 120, g: 168, b: 255 },
        qrPollTimer: null,
        qrKey: '',
        canvasRafId: null,
        notesPool: [],
        noteSpawnAcc: 0,
        lastCanvasTs: 0,
        ribbonPhase: 0,
        specBars: new Array(64).fill(0.08),
        listenTogether: localStorage.getItem('dossier_listen_together') !== 'false'
    };
    window.acousticsState = acousticsState;

    try {
        const savedUser = localStorage.getItem('dossier_netease_user');
        if (savedUser) acousticsState.user = JSON.parse(savedUser);
    } catch (e) {}

    // ================= 4. 赛博封面动态取色引擎（高定单色系提纯 + CORS 代理回退） =================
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

    function applyCyberChromaFromHsl(h, s, l) {
        // 校准为高定赛博光色：保留封面色相，提纯发光质感
        const isMono = s < 16;
        const mainS = isMono ? 10 : Math.max(66, Math.min(94, s * 1.12));
        const mainL = isMono ? 78 : Math.max(52, Math.min(64, l));
        const brightS = isMono ? 8 : Math.min(98, mainS + 6);
        const brightL = isMono ? 94 : Math.min(82, mainL + 18);
        const deepS = isMono ? 12 : Math.min(95, mainS + 4);
        const deepL = isMono ? 26 : 26;

        const mainRgb = hslToRgb(h, mainS, mainL);
        const brightRgb = hslToRgb(h, brightS, brightL);
        const deepRgb = hslToRgb(h, deepS, deepL);

        const mainHex = rgbToHex(mainRgb);
        const brightHex = rgbToHex(brightRgb);
        const deepHex = rgbToHex(deepRgb);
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
        });

        // 同步更新 SVG 激光渐变色标
        const setStops = (id, arr) => {
            const g = document.getElementById(id);
            if (!g) return;
            const stops = g.querySelectorAll('stop');
            arr.forEach((hex, idx) => { if (stops[idx]) stops[idx].setAttribute('stop-color', hex); });
        };
        setStops('cyberViolinMainGrad', [brightHex, mainHex, deepHex]);
        setStops('cyberTraceLaserGrad', ['#ffffff', brightHex, mainHex]);
        setStops('cyberBowGrad', [mainHex, '#ffffff', mainHex]);
        setStops('miniKleinGrad', [brightHex, mainHex, deepHex]);
        setStops('miniTraceGrad', ['#ffffff', brightHex, mainHex]);

        const hexTag = document.getElementById('ac-hud-hex');
        if (hexTag) hexTag.innerText = `CHROMA // ${mainHex}`;
    }

    function sampleImageElementHsl(img) {
        const canvas = document.createElement('canvas');
        canvas.width = 48;
        canvas.height = 48;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 48, 48);
        const data = ctx.getImageData(0, 0, 48, 48).data;

        // 12 个色相分桶，筛选出最具视觉代表性的封面主色
        const buckets = Array.from({ length: 12 }, () => ({ w: 0, hSum: 0, sSum: 0, lSum: 0 }));
        let totalVividWeight = 0;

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
            totalVividWeight += weight;
        }

        if (totalVividWeight < 6) {
            // 黑白灰风格封面 -> 高级冷钛银
            return { h: 215, s: 10, l: 80 };
        }
        buckets.sort((a, b) => b.w - a.w);
        const top = buckets[0];
        return {
            h: top.hSum / top.w,
            s: top.sSum / top.w,
            l: top.lSum / top.w
        };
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
        const curatedHues = [220, 192, 350, 265, 168, 34, 206, 326];
        const h = curatedHues[Math.abs(hash) % curatedHues.length];
        return { h, s: 82, l: 58 };
    }

    async function syncCyberColorFromTrack(track) {
        if (acousticsState.themeMode !== 'cover-sync') {
            const fixed = FIXED_PALETTES[acousticsState.themeMode] || FIXED_PALETTES['blue-black'];
            applyCyberChromaFromHsl(fixed.h, fixed.s, fixed.l);
            return;
        }

        const coverUrl = toHttpsUrl(track?.cover || '');
        if (!coverUrl) {
            const fb = fallbackHslFromTrackSeed(track);
            applyCyberChromaFromHsl(fb.h, fb.s, fb.l);
            return;
        }

        if (coverPaletteCache.has(coverUrl)) {
            const cached = coverPaletteCache.get(coverUrl);
            applyCyberChromaFromHsl(cached.h, cached.s, cached.l);
            return;
        }

        // 1. 先尝试直连跨域取色；若图床未开 CORS（如网易云），自动切开源缩略图 CORS 节点取色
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
                // 确保此时仍处于封面随色且未切走歌曲
                const curTrack = acousticsState.tracks[acousticsState.currentIndex];
                if (acousticsState.themeMode === 'cover-sync' && curTrack && toHttpsUrl(curTrack.cover) === coverUrl) {
                    applyCyberChromaFromHsl(hsl.h, hsl.s, hsl.l);
                }
                return;
            } catch (e) {}
        }

        const fb = fallbackHslFromTrackSeed(track);
        coverPaletteCache.set(coverUrl, fb);
        applyCyberChromaFromHsl(fb.h, fb.s, fb.l);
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
            'blue-black': '克莱因蓝',
            'red-black': '深红脉冲',
            'cyan-black': '冰青科技',
            'violet-black': '暗紫激光',
            'mono-black': '钛银纯白'
        };
        const modeTag = document.getElementById('ac-color-mode-tag');
        if (modeTag) modeTag.innerText = tagMap[safeKey] || '封面随色';

        if (safeKey === 'cover-sync') {
            const curTrack = acousticsState.tracks[acousticsState.currentIndex];
            if (curTrack) syncCyberColorFromTrack(curTrack);
            else applyCyberChromaFromHsl(222, 90, 58);
        } else {
            const p = FIXED_PALETTES[safeKey];
            applyCyberChromaFromHsl(p.h, p.s, p.l);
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

        if (!acousticsState.recLoaded) {
            loadDiscoverRecommendations(false);
        }
        if (acousticsState.user && acousticsState.playlists.length === 0) {
            fetchNeteaseUserPlaylists(false);
        }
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
        startAcousticsNotesCanvas();
    }

    function closeAcousticsPlayerView() {
        const overlay = document.getElementById('ac-player-overlay');
        acousticsState.playerOpen = false;
        if (overlay) overlay.classList.remove('open');
        stopAcousticsNotesCanvas();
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

    // 点击任意曲目 -> 注入播放队列 -> 立刻展开赛博全息小提琴播放页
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
            return `
                <div class="ac-home-track-row ${isCur ? 'is-active' : ''}" data-pool="${poolKey}" data-idx="${idx}">
                    <div class="ac-track-thumb">${coverHtml}</div>
                    <div class="ac-track-info">
                        <div class="ac-track-name">${escAcHtml(tr.name)}</div>
                        <div class="ac-track-artist">${escAcHtml(tr.artist)}</div>
                    </div>
                    <span class="ac-track-tag">${isCur ? (acousticsState.isPlaying ? '播放中' : '已暂停') : '播放'}</span>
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
                        <div class="ac-detail-sub">共 ${tracks.length} 首曲目 · 点击任意单曲进入全息播放</div>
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
                : `<div class="ac-empty-box">暂未获取到推荐歌单，点击右上角刷新重试</div>`;

            const recSongsHtml = acousticsState.recSongs.length > 0
                ? `<div class="ac-track-list">${buildTrackListHtml(acousticsState.recSongs, 'rec')}</div>`
                : `<div class="ac-empty-box">暂无推荐单曲，可点上方搜索或导入本地音频</div>`;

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
                        <span style="font-family:var(--font-typewriter); font-size:7px; color:var(--ac-home-muted);">点击即进全息播放</span>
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
                        <div>尚未登录网易云音乐账号<br>扫码登录后即可同步您的全部收藏与私人歌单</div>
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

        // 本地音频标签页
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
                        <div>暂未导入本地音频文件<br>支持 MP3 / FLAC / M4A / WAV 等常见格式</div>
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
        document.getElementById('ac-nowbar-sub').innerText = curLyric || '轻触展开全息播放界面';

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

    // ================= 7. 账号登录、本地音频导入与播放队列抽屉 =================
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

    function handleAcousticsLocalAudioUpload(e) {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        const startIdx = acousticsState.localTracks.length;
        files.forEach(file => {
            acousticsState.localTracks.push({
                source: 'local',
                id: 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                name: file.name.replace(/\.[^/.]+$/, ''),
                artist: '本地音频',
                cover: '',
                url: URL.createObjectURL(file)
            });
        });
        switchAcousticsHomeTab('local');
        playFromTrackPool(acousticsState.localTracks, startIdx);
    }

    function openAcousticsDrawer() {
        document.getElementById('acoustics-drawer-overlay')?.classList.add('active');
        renderAcousticsTracks();
    }
    function closeAcousticsDrawer() {
        document.getElementById('acoustics-drawer-overlay')?.classList.remove('active');
    }
    function switchAcousticsDrawerTab() {
        renderAcousticsTracks();
    }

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

        const coverBox = document.getElementById('acoustics-track-cover');
        const coverImg = document.getElementById('acoustics-track-cover-img');
        const blurBg = document.getElementById('ac-cover-blur-ambient');
        if (track.cover && coverImg && coverBox) {
            coverImg.src = track.cover;
            coverBox.classList.add('has-img');
            if (blurBg) blurBg.style.backgroundImage = `url("${track.cover}")`;
        } else {
            if (coverImg) coverImg.src = '';
            if (coverBox) coverBox.classList.remove('has-img');
            if (blurBg) blurBg.style.backgroundImage = 'none';
        }

        // 实时提取封面主色并切换整屏赛博视觉色彩
        syncCyberColorFromTrack(track);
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
            if (acousticsState.recSongs.length > 0) {
                playFromTrackPool(acousticsState.recSongs, 0);
            } else {
                openAcousticsChamber(false);
            }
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

    // ================= 9. 赛博全息声场 Canvas（64 通道环形频谱 + 流光声波 + 音符粒子） =================
    const MUSIC_GLYPHS = ['♪', '♫', '♩', '·', '✦'];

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

        const spawnParticle = (w, h) => {
            const cx = w * 0.5;
            const cy = h * 0.43;
            const angle = Math.random() * Math.PI * 2;
            const r = 68 + Math.random() * 55;
            return {
                glyph: MUSIC_GLYPHS[Math.floor(Math.random() * MUSIC_GLYPHS.length)],
                x: cx + Math.cos(angle) * r,
                y: cy + Math.sin(angle) * r,
                vx: Math.cos(angle) * (8 + Math.random() * 14),
                vy: -(14 + Math.random() * 20),
                size: 10 + Math.random() * 9,
                life: 0,
                maxLife: 3.4 + Math.random() * 2.2,
                isBright: Math.random() > 0.5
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

            // 帧间平滑插值颜色，切歌时色彩液态渐变
            const cur = acousticsState.currentRgb;
            const tgt = acousticsState.targetRgb;
            const lerp = Math.min(1, dt * 3.8);
            cur.r += (tgt.r - cur.r) * lerp;
            cur.g += (tgt.g - cur.g) * lerp;
            cur.b += (tgt.b - cur.b) * lerp;

            const r = Math.round(cur.r);
            const g = Math.round(cur.g);
            const b = Math.round(cur.b);
            const br = acousticsState.brightRgb;

            ctx.clearRect(0, 0, w, h);

            acousticsState.ribbonPhase += dt * (playing ? 2.4 : 0.75);
            const cx = w * 0.5;
            const cy = h * 0.43;

            // 1. 贯穿中部的三道赛博流光声波
            const ribbonAmp = playing ? 24 : 9;
            for (let idx = -1; idx <= 1; idx++) {
                ctx.beginPath();
                const yOff = idx * 14;
                for (let x = 0; x <= w; x += 12) {
                    const p = x / w;
                    const wave = Math.sin(p * Math.PI * 3.2 + acousticsState.ribbonPhase + idx * 0.55) * ribbonAmp
                        + Math.cos(p * Math.PI * 6.4 - acousticsState.ribbonPhase * 0.8) * (ribbonAmp * 0.32);
                    const y = cy + yOff + wave * Math.sin(p * Math.PI);
                    if (x === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.strokeStyle = idx === 0
                    ? `rgba(${br.r}, ${br.g}, ${br.b}, ${playing ? 0.52 : 0.24})`
                    : `rgba(${r}, ${g}, ${b}, ${playing ? 0.26 : 0.12})`;
                ctx.lineWidth = idx === 0 ? 1.2 : 0.65;
                ctx.stroke();
            }

            // 2. 围绕小提琴的 64 通道全息环形频谱柱
            const barCount = 64;
            const baseRadius = Math.min(w * 0.36, 154);
            const t = acousticsState.ribbonPhase;

            for (let i = 0; i < barCount; i++) {
                const targetAmp = playing
                    ? 0.16
                        + Math.abs(Math.sin(t * 2.1 + i * 0.37)) * 0.42
                        + Math.abs(Math.cos(t * 3.4 - i * 0.62)) * 0.32
                        + Math.abs(Math.sin(t * 5.2 + i * 0.19)) * 0.18
                    : 0.06 + Math.abs(Math.sin(t + i * 0.25)) * 0.08;

                acousticsState.specBars[i] += (targetAmp - acousticsState.specBars[i]) * Math.min(1, dt * 11);
                const val = acousticsState.specBars[i];
                const barLen = val * (playing ? 34 : 12);
                const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;

                const x1 = cx + Math.cos(angle) * baseRadius;
                const y1 = cy + Math.sin(angle) * baseRadius;
                const x2 = cx + Math.cos(angle) * (baseRadius + barLen);
                const y2 = cy + Math.sin(angle) * (baseRadius + barLen);

                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.strokeStyle = i % 2 === 0
                    ? `rgba(${br.r}, ${br.g}, ${br.b}, ${0.28 + val * 0.62})`
                    : `rgba(${r}, ${g}, ${b}, ${0.24 + val * 0.55})`;
                ctx.lineWidth = 1.6;
                ctx.lineCap = 'round';
                ctx.stroke();
            }

            // 3. 克制上浮的微光音符与粒子
            acousticsState.noteSpawnAcc += dt * (playing ? 2.6 : 0.8);
            if (acousticsState.noteSpawnAcc >= 1 && acousticsState.notesPool.length < (playing ? 22 : 10)) {
                acousticsState.noteSpawnAcc = 0;
                acousticsState.notesPool.push(spawnParticle(w, h));
            }
            for (let i = acousticsState.notesPool.length - 1; i >= 0; i--) {
                const p = acousticsState.notesPool[i];
                p.life += dt;
                if (p.life >= p.maxLife) {
                    acousticsState.notesPool.splice(i, 1);
                    continue;
                }
                const frac = p.life / p.maxLife;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                const alpha = Math.sin(frac * Math.PI) * (playing ? 0.82 : 0.42);
                ctx.font = `400 ${p.size}px "Playfair Display", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = p.isBright
                    ? `rgba(255, 255, 255, ${alpha})`
                    : `rgba(${br.r}, ${br.g}, ${br.b}, ${alpha})`;
                ctx.fillText(p.glyph, p.x, p.y);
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
                : (track.artist || '轻触展开全息播放页');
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
    if (typeof window.syncF2dVinylWidget === 'function') {
        window.syncF2dVinylWidget();
    }
})();
