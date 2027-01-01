/* =========================================================================
   DOSSIER MODULE // 开发者上下文 Token 日志 & 拾萃全量实耗预估
   功能：圆形可拖拽悬浮按钮（支持自定义图片）/ 实时捕获 AI 完整读取顺序 /
        精准拆分跨室时间轴 / 日志保留条数设置（超限自动删旧）/ 拾萃实耗预估
   ========================================================================= */
(function installDevContextLogModule() {
    if (window.__dossierDevContextLogMounted) return;
    window.__dossierDevContextLogMounted = true;

    const FAB_ENABLED_KEY = 'dossier_dev_fab_enabled';
    const FAB_POS_KEY = 'dossier_dev_fab_pos';
    const FAB_IMG_DB_KEY = 'dossier_dev_fab_image';
    const LOG_LIMIT_KEY = 'dossier_dev_log_limit';
    const DEV_LOGS_DB_KEY = 'dossier_dev_context_logs';

    const devLogs = [];
    let selectedLogId = null;
    let fabImgUrl = '';
    let fabEnabled = true;
    let maxLogEntries = 12;
    let saveLogsTimer = null;

    function saveDevLogsToDB(immediate = false) {
        if (typeof DossierDB === 'undefined' || !DossierDB.save) return;
        const doSave = () => {
            saveLogsTimer = null;
            try {
                Promise.resolve(DossierDB.save(DEV_LOGS_DB_KEY, devLogs)).catch(() => {});
            } catch (e) {}
        };
        if (saveLogsTimer) clearTimeout(saveLogsTimer);
        if (immediate) doSave();
        else saveLogsTimer = setTimeout(doSave, 180);
    }

    try {
        fabEnabled = localStorage.getItem(FAB_ENABLED_KEY) !== '0';
        const savedLim = parseInt(localStorage.getItem(LOG_LIMIT_KEY), 10);
        if (Number.isFinite(savedLim) && savedLim >= 1 && savedLim <= 100) {
            maxLogEntries = savedLim;
        }
    } catch (e) {}

    function escDevHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function estTokens(str) {
        if (!str) return 0;
        if (typeof estimateTextTokens === 'function') return estimateTextTokens(str);
        let t = 0;
        for (const ch of String(str)) {
            t += ch.charCodeAt(0) > 255 ? 0.95 : 0.3;
        }
        return Math.ceil(t);
    }

    function fmtClock(ts) {
        const d = new Date(ts || Date.now());
        const pad = n => String(n).padStart(2, '0');
        return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }

    function pruneExcessDevLogs() {
        if (devLogs.length > maxLogEntries) {
            devLogs.length = maxLogEntries;
            if (selectedLogId && !devLogs.some(x => x.id === selectedLogId)) {
                selectedLogId = devLogs[0]?.id || null;
            }
        }
    }

    // ================= 1. 挂载简约线条风样式（自动适配白昼 / 暗夜） =================
    const DEV_CSS = `
        #dossier-dev-fab {
            display: none;
            position: fixed;
            right: 14px;
            bottom: calc(96px + env(safe-area-inset-bottom, 0px));
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background: rgba(248, 250, 253, 0.90);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid rgba(18, 21, 27, 0.22);
            color: #12151b;
            z-index: 1185;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            touch-action: none;
            overflow: hidden;
            box-sizing: border-box;
            box-shadow: none !important;
            transition: border-color 0.2s ease, transform 0.18s ease;
        }
        #dossier-dev-fab.visible { display: flex; }
        #dossier-dev-fab:active { transform: scale(0.95); }
        #dossier-dev-fab img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: none;
            pointer-events: none;
        }
        #dossier-dev-fab.has-img img { display: block; }
        #dossier-dev-fab.has-img svg { display: none; }
        #dossier-dev-fab svg {
            width: 18px;
            height: 18px;
            stroke: currentColor;
            stroke-width: 1.5;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
            pointer-events: none;
        }
        html[data-ui-theme="night"] #dossier-dev-fab {
            background: rgba(18, 21, 28, 0.90);
            border-color: rgba(255, 255, 255, 0.28);
            color: #f1f4f8;
        }

        #dossier-dev-panel-overlay {
            display: none;
            position: fixed;
            inset: 0;
            width: 100%;
            max-width: 100vw;
            height: 100%;
            overflow: hidden;
            background: rgba(14, 18, 24, 0.42);
            backdrop-filter: blur(14px);
            -webkit-backdrop-filter: blur(14px);
            z-index: 1520;
            align-items: flex-end;
            justify-content: center;
            padding: 0;
            box-sizing: border-box;
        }
        #dossier-dev-panel-overlay.active { display: flex; }

        .dev-panel-sheet {
            width: 100%;
            max-width: min(440px, 100%);
            min-width: 0;
            height: 84dvh;
            background: #f8fafd;
            border: 1px solid rgba(18, 21, 27, 0.14);
            border-bottom: none;
            border-radius: 16px 16px 0 0;
            color: #12151b;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            box-sizing: border-box;
            padding-bottom: env(safe-area-inset-bottom, 0px);
        }
        html[data-ui-theme="night"] .dev-panel-sheet {
            background: #101319;
            border-color: rgba(255, 255, 255, 0.16);
            color: #f1f4f8;
        }

        .dev-panel-head {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 8px;
            padding: 12px 14px;
            border-bottom: 1px solid rgba(18, 21, 27, 0.08);
            flex-shrink: 0;
        }
        html[data-ui-theme="night"] .dev-panel-head { border-bottom-color: rgba(255, 255, 255, 0.10); }
        .dev-panel-title {
            font-family: var(--font-sans);
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.8px;
        }
        .dev-head-ops { display: flex; align-items: center; gap: 6px; }
        .dev-mini-btn {
            padding: 3.5px 9px;
            border-radius: 6px;
            border: 1px solid rgba(18, 21, 27, 0.16);
            background: #ffffff;
            color: #12151b;
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            cursor: pointer;
        }
        .dev-mini-btn.danger { color: #a84239; border-color: rgba(168, 66, 57, 0.35); }
        html[data-ui-theme="night"] .dev-mini-btn {
            background: rgba(255, 255, 255, 0.07);
            border-color: rgba(255, 255, 255, 0.20);
            color: #f1f4f8;
        }
        html[data-ui-theme="night"] .dev-mini-btn.danger {
            color: #f08a80;
            border-color: rgba(240, 138, 128, 0.42);
        }

        .dev-history-strip {
            display: flex;
            gap: 6px;
            overflow-x: auto;
            scrollbar-width: none;
            padding: 8px 14px;
            border-bottom: 1px dashed rgba(18, 21, 27, 0.08);
            flex-shrink: 0;
        }
        .dev-history-strip::-webkit-scrollbar { display: none; }
        html[data-ui-theme="night"] .dev-history-strip { border-bottom-color: rgba(255, 255, 255, 0.10); }
        .dev-hist-pill {
            padding: 4px 10px;
            border-radius: 14px;
            border: 1px solid rgba(18, 21, 27, 0.12);
            background: #ffffff;
            color: #5a6270;
            font-family: var(--font-typewriter);
            font-size: 7.8px;
            white-space: nowrap;
            cursor: pointer;
            flex-shrink: 0;
        }
        .dev-hist-pill.active { background: #14181f; border-color: #14181f; color: #ffffff; }
        html[data-ui-theme="night"] .dev-hist-pill {
            background: rgba(255, 255, 255, 0.05);
            border-color: rgba(255, 255, 255, 0.16);
            color: #9aa3b2;
        }
        html[data-ui-theme="night"] .dev-hist-pill.active {
            background: #f1f4f8;
            border-color: #f1f4f8;
            color: #0b0d10;
        }

        .dev-panel-body {
            flex: 1;
            width: 100%;
            max-width: 100%;
            min-width: 0;
            min-height: 0;
            overflow-x: hidden !important;
            overflow-y: auto;
            touch-action: pan-y;
            overscroll-behavior: none;
            scrollbar-width: none;
            padding: 12px 14px 20px 14px;
            display: flex;
            flex-direction: column;
            gap: 11px;
            box-sizing: border-box;
        }
        .dev-panel-body > * {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
        }
        .dev-panel-body::-webkit-scrollbar { display: none; }

        .dev-config-card {
            display: flex;
            flex-direction: column;
            gap: 8px;
            padding: 9px 11px;
            border-radius: 8px;
            background: #ffffff;
            border: 1px dashed rgba(18, 21, 27, 0.16);
        }
        html[data-ui-theme="night"] .dev-config-card {
            background: rgba(255, 255, 255, 0.04);
            border-color: rgba(255, 255, 255, 0.18);
        }
        .dev-config-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }
        .dev-config-row + .dev-config-row {
            padding-top: 8px;
            border-top: 1px dashed rgba(18, 21, 27, 0.08);
        }
        html[data-ui-theme="night"] .dev-config-row + .dev-config-row {
            border-top-color: rgba(255, 255, 255, 0.10);
        }
        .dev-limit-input {
            width: 50px;
            padding: 3px 6px;
            border-radius: 6px;
            border: 1px solid rgba(18, 21, 27, 0.18);
            background: #f8fafd;
            color: inherit;
            font-family: var(--font-typewriter);
            font-size: 9px;
            font-weight: 700;
            text-align: center;
            outline: none;
        }
        html[data-ui-theme="night"] .dev-limit-input {
            background: rgba(255, 255, 255, 0.08);
            border-color: rgba(255, 255, 255, 0.22);
            color: #f1f4f8;
        }

        .dev-metrics-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
            width: 100%;
            min-width: 0;
        }
        .dev-metric-card {
            min-width: 0;
            max-width: 100%;
            overflow: hidden;
            box-sizing: border-box;
            padding: 9px 11px;
            border-radius: 8px;
            background: #ffffff;
            border: 1px solid rgba(18, 21, 27, 0.09);
            display: flex;
            flex-direction: column;
            gap: 3px;
        }
        html[data-ui-theme="night"] .dev-metric-card {
            background: rgba(255, 255, 255, 0.05);
            border-color: rgba(255, 255, 255, 0.12);
        }
        .dev-metric-label {
            font-family: var(--font-sans);
            font-size: 7.5px;
            font-weight: 600;
            color: #5a6270;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        html[data-ui-theme="night"] .dev-metric-label { color: #8b93a0; }
        .dev-metric-val {
            font-family: var(--font-typewriter);
            font-size: 13px;
            font-weight: 700;
            color: inherit;
            max-width: 100%;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .dev-metric-sub {
            font-family: var(--font-typewriter);
            font-size: 7px;
            color: #5a6270;
            word-break: break-word;
            overflow-wrap: anywhere;
        }
        html[data-ui-theme="night"] .dev-metric-sub { color: #8b93a0; }

        .dev-order-box {
            padding: 10px 11px;
            border-radius: 8px;
            background: #ffffff;
            border: 1px solid rgba(18, 21, 27, 0.09);
            display: flex;
            flex-direction: column;
            gap: 7px;
        }
        html[data-ui-theme="night"] .dev-order-box {
            background: rgba(255, 255, 255, 0.05);
            border-color: rgba(255, 255, 255, 0.12);
        }
        .dev-order-flow { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
        .dev-order-chip {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            max-width: 100%;
            padding: 3px 8px;
            border-radius: 12px;
            border: 1px solid rgba(18, 21, 27, 0.14);
            background: #f4f6fa;
            font-family: var(--font-sans);
            font-size: 8px;
            font-weight: 600;
            color: inherit;
            white-space: normal;
            word-break: break-word;
            overflow-wrap: anywhere;
            box-sizing: border-box;
        }
        .dev-order-chip.is-reply { background: #14181f; border-color: #14181f; color: #ffffff; }
        html[data-ui-theme="night"] .dev-order-chip {
            background: rgba(255, 255, 255, 0.08);
            border-color: rgba(255, 255, 255, 0.18);
        }
        html[data-ui-theme="night"] .dev-order-chip.is-reply {
            background: #f1f4f8;
            border-color: #f1f4f8;
            color: #0b0d10;
        }
        .dev-order-arrow { font-family: var(--font-typewriter); font-size: 9px; opacity: 0.45; }

        .dev-section-item {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
            border-radius: 8px;
            background: #ffffff;
            border: 1px solid rgba(18, 21, 27, 0.09);
            overflow: hidden;
        }
        html[data-ui-theme="night"] .dev-section-item {
            background: rgba(255, 255, 255, 0.045);
            border-color: rgba(255, 255, 255, 0.12);
        }
        .dev-section-head {
            width: 100%;
            max-width: 100%;
            min-width: 0;
            box-sizing: border-box;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 9px 11px;
            cursor: pointer;
        }
        .dev-section-left { display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1; }
        .dev-seq-num {
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 1px solid rgba(18, 21, 27, 0.22);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-family: var(--font-typewriter);
            font-size: 8px;
            font-weight: 700;
            flex-shrink: 0;
        }
        html[data-ui-theme="night"] .dev-seq-num { border-color: rgba(255, 255, 255, 0.28); }
        .dev-sec-name {
            font-family: var(--font-sans);
            font-size: 9.5px;
            font-weight: 700;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .dev-role-badge {
            font-family: var(--font-typewriter);
            font-size: 6.8px;
            padding: 1px 5px;
            border-radius: 4px;
            border: 1px solid rgba(18, 21, 27, 0.14);
            opacity: 0.72;
            flex-shrink: 0;
        }
        html[data-ui-theme="night"] .dev-role-badge { border-color: rgba(255, 255, 255, 0.20); }
        .dev-sec-tok { font-family: var(--font-typewriter); font-size: 8.5px; font-weight: 700; flex-shrink: 0; }
        .dev-bar-track { height: 2px; width: 100%; background: rgba(18, 21, 27, 0.06); }
        html[data-ui-theme="night"] .dev-bar-track { background: rgba(255, 255, 255, 0.08); }
        .dev-bar-fill { height: 100%; background: #2b3442; }
        html[data-ui-theme="night"] .dev-bar-fill { background: #cfd7e3; }
        .dev-sec-content {
            display: none;
            width: 100%;
            max-width: 100%;
            box-sizing: border-box;
            padding: 9px 11px 11px 11px;
            border-top: 1px dashed rgba(18, 21, 27, 0.08);
            font-family: var(--font-typewriter);
            font-size: 8.5px;
            line-height: 1.62;
            white-space: pre-wrap;
            word-break: break-word;
            overflow-wrap: anywhere;
            max-height: 280px;
            overflow-x: hidden;
            overflow-y: auto;
            color: #363c46;
            background: rgba(244, 246, 250, 0.55);
            user-select: text;
            -webkit-user-select: text;
        }
        html[data-ui-theme="night"] .dev-sec-content {
            border-top-color: rgba(255, 255, 255, 0.10);
            color: #d6dce6;
            background: rgba(255, 255, 255, 0.025);
        }
        .dev-section-item.open .dev-sec-content { display: block; }

        .dev-confirm-overlay {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 1560;
            background: rgba(14, 18, 24, 0.36);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            align-items: center;
            justify-content: center;
            padding: 20px;
            box-sizing: border-box;
        }
        .dev-confirm-overlay.active { display: flex; }
        .dev-confirm-box {
            width: 100%;
            max-width: 280px;
            background: #ffffff;
            border: 1px solid rgba(18, 21, 27, 0.14);
            border-radius: 12px;
            padding: 16px;
            color: #12151b;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        html[data-ui-theme="night"] .dev-confirm-box {
            background: #151922;
            border-color: rgba(255, 255, 255, 0.18);
            color: #f1f4f8;
        }
        .dev-confirm-title {
            font-family: var(--font-sans);
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.4px;
        }
        .dev-confirm-desc {
            font-family: var(--font-sans);
            font-size: 9px;
            line-height: 1.6;
            color: #5a6270;
        }
        html[data-ui-theme="night"] .dev-confirm-desc { color: #9aa3b2; }
        .dev-confirm-actions {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
            margin-top: 4px;
        }
        .dev-confirm-btn {
            padding: 5px 12px;
            border-radius: 6px;
            border: 1px solid rgba(18, 21, 27, 0.16);
            background: #f8fafd;
            color: #12151b;
            font-family: var(--font-sans);
            font-size: 9px;
            font-weight: 600;
            cursor: pointer;
        }
        .dev-confirm-btn.danger {
            background: #a84239;
            border-color: #a84239;
            color: #ffffff;
        }
        html[data-ui-theme="night"] .dev-confirm-btn {
            background: rgba(255, 255, 255, 0.08);
            border-color: rgba(255, 255, 255, 0.20);
            color: #f1f4f8;
        }
        html[data-ui-theme="night"] .dev-confirm-btn.danger {
            background: #c4574d;
            border-color: #c4574d;
            color: #ffffff;
        }
    `;

    if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
        window.DossierBus.mountStyle('dossier-dev-context-log-style', DEV_CSS);
    } else {
        const st = document.createElement('style');
        st.id = 'dossier-dev-context-log-style';
        st.textContent = DEV_CSS;
        document.head.appendChild(st);
    }

    // ================= 2. 挂载圆形悬浮按钮与日志面板 DOM =================
    const DEV_HTML = `
    <input type="file" id="dossier-dev-fab-picker" accept="image/*" style="display:none;">
    <div id="dossier-dev-fab" title="开发者上下文日志（轻触打开，按住可自由拖动）">
        <svg viewBox="0 0 24 24">
            <polyline points="4 17 10 11 4 5"/>
            <line x1="12" y1="19" x2="20" y2="19"/>
        </svg>
        <img id="dossier-dev-fab-img" src="" alt="Dev">
    </div>

    <div id="dossier-dev-panel-overlay" onclick="if(event.target === this) closeDevContextLogPanel()">
        <div class="dev-panel-sheet">
            <div class="dev-panel-head">
                <span class="dev-panel-title">上下文日志 // CONTEXT LOG</span>
                <div class="dev-head-ops">
                    <button type="button" class="dev-mini-btn" onclick="copySelectedDevContextLog()">复制</button>
                    <button type="button" class="dev-mini-btn danger" onclick="clearAllDevContextLogs()">清空</button>
                    <button type="button" class="dev-mini-btn" onclick="closeDevContextLogPanel()">关闭</button>
                </div>
            </div>

            <div class="dev-history-strip" id="dev-log-history-strip"></div>

            <div class="dev-panel-body" id="dev-log-panel-body"></div>
        </div>
    </div>

    <div id="dossier-dev-confirm-overlay" class="dev-confirm-overlay" onclick="if(event.target === this) closeDevClearConfirm()">
        <div class="dev-confirm-box">
            <div class="dev-confirm-title">确认清空日志</div>
            <div class="dev-confirm-desc" id="dev-confirm-desc">清空后将删除全部已保存的上下文日志，无法恢复。</div>
            <div class="dev-confirm-actions">
                <button type="button" class="dev-confirm-btn" onclick="closeDevClearConfirm()">取消</button>
                <button type="button" class="dev-confirm-btn danger" onclick="confirmClearAllDevContextLogs()">确认清空</button>
            </div>
        </div>
    </div>
    `;

    if (!document.getElementById('dossier-dev-fab')) {
        const tpl = document.createElement('template');
        tpl.innerHTML = DEV_HTML.trim();
        document.body.appendChild(tpl.content);
    }

    // ================= 3. 悬浮按钮显示、图片自定义、保留条数设置与自由拖拽 =================
    function syncDevFabUI() {
        const fab = document.getElementById('dossier-dev-fab');
        const img = document.getElementById('dossier-dev-fab-img');
        if (fab) {
            fab.classList.toggle('visible', fabEnabled);
            fab.classList.toggle('has-img', Boolean(fabImgUrl));
        }
        if (img) img.src = fabImgUrl || '';

        const sw = document.getElementById('cfg-dev-fab-switch');
        const tip = document.getElementById('cfg-dev-fab-tip');
        if (sw) sw.classList.toggle('active', fabEnabled);
        if (tip) {
            tip.innerText = fabEnabled
                ? '已开启 · 悬浮圆钮随时查看 AI 读取顺序与 Token 日志（支持自定义图片）'
                : '已关闭 · 开启后在界面显示圆形开发者悬浮按钮';
        }
    }

    window.toggleDevFabSwitch = async function() {
        fabEnabled = !fabEnabled;
        try { localStorage.setItem(FAB_ENABLED_KEY, fabEnabled ? '1' : '0'); } catch (e) {}
        if (typeof DossierDB !== 'undefined' && DossierDB.save) {
            await DossierDB.save(FAB_ENABLED_KEY, fabEnabled ? '1' : '0');
        }
        syncDevFabUI();
    };

    window.updateDevLogRetentionLimit = async function(rawVal) {
        const num = Math.max(1, Math.min(100, parseInt(rawVal, 10) || 12));
        maxLogEntries = num;
        try { localStorage.setItem(LOG_LIMIT_KEY, String(num)); } catch (e) {}
        if (typeof DossierDB !== 'undefined' && DossierDB.save) {
            await DossierDB.save(LOG_LIMIT_KEY, num);
        }
        pruneExcessDevLogs();
        saveDevLogsToDB(true);
        renderDevLogPanel();
    };

    window.pickDevFabCustomImage = function() {
        document.getElementById('dossier-dev-fab-picker')?.click();
    };

    window.clearDevFabCustomImage = async function() {
        fabImgUrl = '';
        if (typeof DossierDB !== 'undefined' && DossierDB.delete) {
            await DossierDB.delete(FAB_IMG_DB_KEY);
        }
        syncDevFabUI();
        renderDevLogPanel();
    };

    const pickerEl = document.getElementById('dossier-dev-fab-picker');
    if (pickerEl) {
        pickerEl.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try {
                const dataUrl = typeof compressImageToJpeg === 'function'
                    ? await compressImageToJpeg(file, 360, 0.88)
                    : await new Promise((res, rej) => {
                        const fr = new FileReader();
                        fr.onload = ev => res(ev.target.result);
                        fr.onerror = rej;
                        fr.readAsDataURL(file);
                    });
                fabImgUrl = dataUrl;
                if (typeof DossierDB !== 'undefined' && DossierDB.save) {
                    await DossierDB.save(FAB_IMG_DB_KEY, dataUrl);
                }
                syncDevFabUI();
                renderDevLogPanel();
            } catch (err) {
                alert('图片载入失败：' + err.message);
            }
        });
    }

    function initDevFabDrag() {
        const fab = document.getElementById('dossier-dev-fab');
        if (!fab) return;

        try {
            const savedPos = JSON.parse(localStorage.getItem(FAB_POS_KEY) || 'null');
            if (savedPos && Number.isFinite(savedPos.left) && Number.isFinite(savedPos.top)) {
                const safeL = Math.max(8, Math.min(window.innerWidth - 52, savedPos.left));
                const safeT = Math.max(8, Math.min(window.innerHeight - 52, savedPos.top));
                fab.style.right = 'auto';
                fab.style.bottom = 'auto';
                fab.style.left = `${safeL}px`;
                fab.style.top = `${safeT}px`;
            }
        } catch (e) {}

        let pid = null, dragging = false, moved = false;
        let sx = 0, sy = 0, sLeft = 0, sTop = 0;

        fab.addEventListener('pointerdown', (e) => {
            if (pid !== null) return;
            pid = e.pointerId;
            const rect = fab.getBoundingClientRect();
            dragging = true;
            moved = false;
            sx = e.clientX;
            sy = e.clientY;
            sLeft = rect.left;
            sTop = rect.top;
            fab.style.right = 'auto';
            fab.style.bottom = 'auto';
            fab.style.left = `${sLeft}px`;
            fab.style.top = `${sTop}px`;
            try { fab.setPointerCapture(e.pointerId); } catch (err) {}
        });

        fab.addEventListener('pointermove', (e) => {
            if (!dragging || e.pointerId !== pid) return;
            const dx = e.clientX - sx;
            const dy = e.clientY - sy;
            if (Math.hypot(dx, dy) > 6) moved = true;
            if (!moved) return;
            const maxL = Math.max(8, window.innerWidth - fab.offsetWidth - 8);
            const maxT = Math.max(8, window.innerHeight - fab.offsetHeight - 8);
            fab.style.left = `${Math.min(maxL, Math.max(8, sLeft + dx))}px`;
            fab.style.top = `${Math.min(maxT, Math.max(8, sTop + dy))}px`;
        });

        const finish = (e, cancel = false) => {
            if (!dragging || e.pointerId !== pid) return;
            dragging = false;
            pid = null;
            try { fab.releasePointerCapture(e.pointerId); } catch (err) {}

            if (moved) {
                const rect = fab.getBoundingClientRect();
                try {
                    localStorage.setItem(FAB_POS_KEY, JSON.stringify({ left: Math.round(rect.left), top: Math.round(rect.top) }));
                } catch (err) {}
                return;
            }
            if (!cancel) openDevContextLogPanel();
        };

        fab.addEventListener('pointerup', e => finish(e, false));
        fab.addEventListener('pointercancel', e => finish(e, true));
    }

    // ================= 4. 解析 AI 上下文真实读取顺序（无损保留 100% 原始发信内容） =================
    function detectSceneName(messages) {
        const first = messages[0];
        const sys = first?.role === 'system' ? String(first.content || '') : '';
        const firstUser = messages.find(m => m && m.role === 'user');
        const userTxt = typeof firstUser?.content === 'string' ? firstUser.content : '';

        if (sys.includes('[线下剧情扮演角色：')) return '线下剧情';
        if (sys.includes('多人实时聊天群')) return '群聊';
        if (sys.includes('自主寻访决策任务')) return '主动寻访';
        if (sys.includes('实时视频通话') || userTxt.includes('打来一通视频电话')) return '视频通话';
        if (sys.includes('实时语音通话') || userTxt.includes('拨打了一通语音电话')) return '语音通话';
        if (sys.includes('【发信模式与特殊交互指令】')) return '线上单聊';
        if (
            sys.includes('客观细腻的记录者') ||
            /第\s*\d+\s*[条楼]至第\s*\d+\s*[条楼]/.test(userTxt)
        ) return '拾萃总结';
        if (/社交论坛「清谈」|「清谈」(?:极简)?社交论坛/.test(sys)) return '清谈论坛';
        if (sys.includes('短篇网文')) return '阅微阅读';
        if (
            sys.includes('买手店「集物」') ||
            userTxt.includes('逛到「集物」商城') ||
            (userTxt.includes('在「集物」购物软件') && userTxt.includes('代付请求'))
        ) return '集物商城';
        if (sys.includes('你正在扮演角色:') || sys.includes('你正在扮演角色：')) return '线上单聊';
        return 'AI 请求';
    }

    function classifySystemHeading(headingLine, scene) {
        const h = String(headingLine || '');
        if (/世界书\s*[·・]?\s*前置/.test(h)) return '世界书（前置）';
        if (/世界书\s*[·・]?\s*设定补充|关联世界书/.test(h)) return '世界书（设定后）';
        if (/世界观/.test(h)) return '世界书 / 世界观';
        if (/多人实时聊天群|群室概况/.test(h)) return '群室概况';
        if (/人物身份隔离|本群独立成员|候选成员/.test(h)) return '成员隔离与名单';
        if (/你正在扮演角色|线下剧情扮演角色|角色深层设定|完整角色设定/.test(h)) return '角色设定';
        if (/身份面具|主视角身份|主人面具|对方（主人）面具|面具设定/.test(h)) return '面具设定';
        if (/识海拾遗|共同记忆|你们的记忆|专属记忆/.test(h)) return '读取到的记忆';
        if (/向量记忆|语义回忆|语义检索/.test(h)) return '向量记忆';
        if (/现实世界时间|当前现实时间/.test(h)) return '现实时间感知';
        if (/被对方拉黑|过往联络状态|联络状态/.test(h)) return '拉黑状态感知';
        if (/跨室|线上线下时间轴|单群时间轴|临境互通/.test(h)) return '跨室互通准则';
        if (/拼手气红包/.test(h)) return '群红包状态';
        if (/一起听歌/.test(h)) return '一起听歌';
        if (/阅微共读/.test(h)) return '阅微共读';
        if (/连理|情侣空间/.test(h)) return '连理空间';
        if (/发信模式|线下模式输出|严格人数|通话准则|发信规制|商城买礼物/.test(h)) return '系统规则指令';
        if (/自主寻访/.test(h)) return '主动寻访规则';

        const m = h.match(/^【([^】]{1,18})】/);
        if (m) return m[1].trim();
        return scene === '线下剧情' ? '剧情预设' : '系统设定';
    }

    function splitSystemPromptToOrderedSections(sysText, scene) {
        const text = String(sysText || '').trim();
        if (!text) return [];

        const lines = text.split('\n');
        const headingRe = /^(?:【[^】\n]{1,64}】|\[(?:你正在扮演角色|线下剧情扮演角色)|你正在导演一个名为)/;
        const charOpenRe = /^<character\b[^>]*name="([^"]*)"[^>]*>/i;
        const charCloseRe = /<\/character>\s*$/i;
        const blocks = [];
        let curTitle = scene === '线下剧情' ? '剧情预设（前置）' : '前置系统设定';
        let curLines = [];
        let inCharacterBlock = false;

        const flush = () => {
            const joined = curLines.join('\n').trim();
            if (!joined) return;
            const prev = blocks[blocks.length - 1];
            if (prev && prev.name === curTitle) {
                prev.content += '\n\n' + joined;
                prev.tokens = estTokens(prev.content);
            } else {
                blocks.push({
                    name: curTitle,
                    role: 'system',
                    content: joined,
                    tokens: estTokens(joined)
                });
            }
            curLines = [];
        };

        lines.forEach(line => {
            const trimmed = line.trim();

            if (!inCharacterBlock) {
                const openMatch = trimmed.match(charOpenRe);
                if (openMatch) {
                    flush();
                    const cName = (openMatch[1] || '').trim();
                    curTitle = cName ? `角色设定 · ${cName}` : '角色设定';
                    inCharacterBlock = true;
                    curLines.push(line);
                    if (charCloseRe.test(trimmed)) {
                        flush();
                        inCharacterBlock = false;
                        curTitle = scene === '线下剧情' ? '剧情预设' : '系统设定';
                    }
                    return;
                }
            } else {
                curLines.push(line);
                if (charCloseRe.test(trimmed)) {
                    flush();
                    inCharacterBlock = false;
                    curTitle = scene === '线下剧情' ? '剧情预设' : '系统设定';
                }
                return;
            }

            if (headingRe.test(trimmed)) {
                flush();
                curTitle = classifySystemHeading(trimmed, scene);
                curLines.push(line);
            } else {
                curLines.push(line);
            }
        });
        flush();

        return blocks;
    }

    function extractMessagePlainAndImgInfo(content) {
        if (typeof content === 'string') {
            return { text: content, imgCount: 0 };
        }
        if (Array.isArray(content)) {
            let imgCount = 0;
            const texts = [];
            content.forEach(part => {
                if (!part) return;
                if (part.type === 'text' && typeof part.text === 'string') texts.push(part.text);
                else if (part.type === 'image_url') imgCount++;
            });
            const joined = texts.join('\n') + (imgCount > 0 ? `\n[附带图片 ×${imgCount}]` : '');
            return { text: joined.trim(), imgCount };
        }
        return { text: '', imgCount: 0 };
    }

    const TIMELINE_BLOCK_RE = /(\[时间轴(?:衔接|插叙|推进)[^\n]*\][\s\S]*?\[以上(?:线上手机聊天|线上单聊|手机聊天|线下剧情|线下|群聊消息|群聊片段|群聊|私下单聊|私聊片段|私聊|单聊片段|单聊|跨室)[^\]]*\])/g;

    function countBridgeBlockLines(blockText) {
        const lines = String(blockText || '').split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length <= 2) return 0;
        const inner = lines.slice(1, -1);
        const msgLines = inner.filter(l => l.includes('：') || l.startsWith('['));
        return msgLines.length || inner.length;
    }

    function buildOrderedSectionsFromPayload(payload) {
        const msgs = Array.isArray(payload?.messages) ? payload.messages : [];
        const scene = detectSceneName(msgs);
        const sections = [];
        let histBucket = null;
        let rawCharCount = 0;
        let estBubbleCount = 0;

        const countOriginalBubbles = (role, txt) => {
            const s = String(txt || '').trim();
            if (!s) return 1;
            if (scene === '群聊') {
                const lines = s.split('\n').map(l => l.trim()).filter(Boolean);
                const tagged = lines.filter(l => /^(?:\[[^\]]+\]\s*)?(?:\[群室动态\]|[^:\n]{1,32}:::)/.test(l));
                return tagged.length || 1;
            }
            if (scene === '线上单聊') {
                if (role === 'assistant') {
                    return s.split(/\s*\|\|\|\s*/).filter(x => x.trim()).length || 1;
                }
                const compact = s.replace(/\[之前的(?:语音|视频)通话记录[\s\S]*?\[通话结束\]/g, '[通话记录]');
                const lines = compact.split('\n').map(l => l.trim()).filter(Boolean);
                const timeStamped = lines.filter(l => /^\[20\d{2}年\d{1,2}月\d{1,2}日/.test(l));
                if (timeStamped.length > 0) return timeStamped.length;
                // 跳过转发记录与分享帖内部的缩进子行，避免多算
                const topLines = lines.filter(l => !/^(?:作者：|标题：|正文：|话题：|【帖子评论区|↳|\d+\.\s)/.test(l));
                return topLines.length || 1;
            }
            return 1;
        };

        const flushHistoryBucket = () => {
            if (!histBucket) return;
            const hasMerged = histBucket.bubbleCount > histBucket.count;
            sections.push({
                name: hasMerged
                    ? `历史记录（约 ${histBucket.bubbleCount} 条 · 合并 ${histBucket.count} 段）`
                    : `历史记录（${histBucket.count}段）`,
                shortName: hasMerged ? `历史(约${histBucket.bubbleCount}条)` : `历史(${histBucket.count})`,
                role: 'history',
                content: histBucket.lines.join('\n\n'),
                tokens: histBucket.tokens
            });
            histBucket = null;
        };

        const pushHistoryChunk = (role, txt, imgCount = 0) => {
            if (!txt && imgCount === 0) return;
            if (!histBucket) histBucket = { count: 0, bubbleCount: 0, lines: [], tokens: 0 };
            const origCnt = countOriginalBubbles(role, txt);
            histBucket.count++;
            histBucket.bubbleCount += origCnt;
            estBubbleCount += origCnt;
            const rTag = role === 'assistant' ? 'AI' : '用户';
            const cntTag = origCnt > 1 ? ` · 含${origCnt}条` : '';

            let displayBody = txt;
            if (scene === '线上单聊' && role === 'assistant' && origCnt > 1) {
                const parts = txt.split(/\s*\|\|\|\s*/).map(s => s.trim()).filter(Boolean);
                displayBody = '\n' + parts.map((p, i) => `  (${i + 1}) ${p}`).join('\n');
            } else if (scene === '群聊' && origCnt > 1) {
                const parts = txt.split('\n').map(s => s.trim()).filter(Boolean);
                displayBody = '\n' + parts.map((p, i) => `  (${i + 1}) ${p}`).join('\n');
            }
            histBucket.lines.push(`[第${histBucket.count}段 · ${rTag}${cntTag}] ${displayBody}`);
            histBucket.tokens += estTokens(txt) + 4 + imgCount * 256;
        };

        const pushTimelineBlock = (role, blkText) => {
            flushHistoryBucket();
            const lineCnt = countBridgeBlockLines(blkText);
            const allLines = String(blkText || '').split('\n').map(l => l.trim()).filter(Boolean);
            const firstLine = allLines[0] || '';
            const lastLine = allLines[allLines.length - 1] || '';
            const endTag = (lastLine.match(/以上[^，。,\]]*/) || [''])[0];
            // 优先仅按首行括号前主体判定，彻底避免尾注“发生在前后两段线下剧情之间”干扰分类
            const headCore = firstLine.replace(/[（(][\s\S]*$/, '');

            let baseTag = '跨室记录';
            if (/线上|手机/.test(headCore)) baseTag = '跨室·线上单聊';
            else if (/群聊/.test(headCore)) baseTag = '跨室·群聊';
            else if (/线下|临境|剧情/.test(headCore)) baseTag = '跨室·线下剧情';
            else if (/私聊|单聊|私下/.test(headCore)) baseTag = '跨室·单聊';
            else if (/线上|手机/.test(endTag)) baseTag = '跨室·线上单聊';
            else if (/群聊/.test(endTag)) baseTag = '跨室·群聊';
            else if (/线下|临境|剧情/.test(endTag)) baseTag = '跨室·线下剧情';
            else if (/私聊|单聊|私下/.test(endTag)) baseTag = '跨室·单聊';

            let targetName = '';
            const bracketMatch = firstLine.match(/[「『]([^」』]{1,20})[」』]/);
            if (bracketMatch && bracketMatch[1]) {
                targetName = bracketMatch[1].trim();
            } else {
                const withMatch = firstLine.match(/与([^\s的（(，,：:\[\]]{1,16})的(?:私下|单聊|私聊)/);
                if (withMatch && withMatch[1]) targetName = withMatch[1].trim();
            }

            const titleBase = targetName ? `${baseTag}·${targetName}` : baseTag;
            const label = lineCnt > 0 ? `${titleBase}（${lineCnt}条）` : titleBase;
            sections.push({
                name: label,
                shortName: label,
                role: role,
                content: blkText,
                tokens: estTokens(blkText) + 4
            });
        };

        const pushNonTimelineSegment = (role, segText, isLastMsg, segImgCount = 0) => {
            const raw = String(segText || '').trim();
            if (!raw && segImgCount === 0) return;

            const wbStartRe = /^\[(?:世界书\s*[·・]|法则补充\])/;
            const wbEndRe = /^\[以上世界书补充\]$/;
            const triggerStartRe = /^\[(?:开篇指令|续写指令|系统指令)/;
            const isChatLine = (trimmed) => {
                if (scene === '群聊' && /^(?:\[[^\]]+\]\s*)?(?:\[群室动态\]|[^:\[\]\n]{1,24}:::)/.test(trimmed)) {
                    return true;
                }
                return /^\[20\d{2}[年\-\/]\d{1,2}[月\-\/]\d{1,2}/.test(trimmed);
            };

            const emitPiece = (kind, pieceText, pImgCount = 0) => {
                const t = String(pieceText || '').trim();
                if (!t && pImgCount === 0) return;
                if (kind === 'wb') {
                    flushHistoryBucket();
                    sections.push({
                        name: '世界书（@D 深度）',
                        shortName: '世界书(@D)',
                        role: role,
                        content: t,
                        tokens: estTokens(t) + 4
                    });
                    return;
                }
                if (kind === 'trigger') {
                    flushHistoryBucket();
                    sections.push({
                        name: '触发指令',
                        shortName: '触发指令',
                        role: role,
                        content: t,
                        tokens: estTokens(t) + 4
                    });
                    return;
                }
                if (role === 'system') {
                    flushHistoryBucket();
                    sections.push({
                        name: scene === '线下剧情' ? '剧情预设（@D 深度）' : '系统深度指令',
                        shortName: scene === '线下剧情' ? '预设(@D)' : '系统指令',
                        role: 'system',
                        content: t,
                        tokens: estTokens(t) + 4
                    });
                    return;
                }
                pushHistoryChunk(role, t, pImgCount);
            };

            if (!/(?:^|\n)\s*\[(?:世界书\s*[·・]|法则补充\])/.test(raw)) {
                if (isLastMsg && role === 'user' && triggerStartRe.test(raw)) {
                    emitPiece('trigger', raw, 0);
                } else {
                    emitPiece('normal', raw, segImgCount);
                }
                return;
            }

            const lines = raw.split('\n');
            let curKind = 'normal';
            let curLines = [];
            let imgUsed = false;

            const flushPiece = () => {
                const joined = curLines.join('\n').trim();
                curLines = [];
                if (!joined) return;
                const useImg = curKind === 'normal' && !imgUsed ? segImgCount : 0;
                if (useImg > 0) imgUsed = true;
                emitPiece(curKind, joined, useImg);
            };

            lines.forEach(line => {
                const trimmed = line.trim();
                if (wbStartRe.test(trimmed)) {
                    if (curKind !== 'wb') {
                        flushPiece();
                        curKind = 'wb';
                    }
                    curLines.push(line);
                } else if (curKind === 'wb' && wbEndRe.test(trimmed)) {
                    curLines.push(line);
                    flushPiece();
                    curKind = 'normal';
                } else if (isLastMsg && role === 'user' && triggerStartRe.test(trimmed)) {
                    flushPiece();
                    curKind = 'trigger';
                    curLines.push(line);
                } else if (curKind === 'wb' && isChatLine(trimmed)) {
                    flushPiece();
                    curKind = 'normal';
                    curLines.push(line);
                } else {
                    curLines.push(line);
                }
            });
            flushPiece();
        };

        msgs.forEach((m, idx) => {
            if (!m) return;
            const { text, imgCount } = extractMessagePlainAndImgInfo(m.content);
            if (!text && imgCount === 0) return;
            rawCharCount += String(text || '').replace(/\s+/g, '').length;

            if (idx === 0 && m.role === 'system') {
                const sysParts = splitSystemPromptToOrderedSections(text, scene);
                sysParts.forEach(p => sections.push({ ...p, shortName: p.name }));
                return;
            }

            let mainText = text;
            let tailDirective = '';
            const tailIdx = mainText.indexOf('[系统发信硬性规制');
            if (tailIdx !== -1) {
                tailDirective = mainText.slice(tailIdx).trim();
                mainText = mainText.slice(0, tailIdx).trim();
            }

            if (mainText || imgCount > 0) {
                // 仅在 user / system 消息中拆离跨室时间轴与 @D 世界书，绝不误拆 AI 回复正文
                TIMELINE_BLOCK_RE.lastIndex = 0;
                const hasTimeline = m.role !== 'assistant' && TIMELINE_BLOCK_RE.test(mainText);
                TIMELINE_BLOCK_RE.lastIndex = 0;

                if (hasTimeline) {
                    const segs = mainText.split(TIMELINE_BLOCK_RE);
                    let imgAssigned = false;
                    segs.forEach(seg => {
                        const t = seg.trim();
                        if (!t) return;
                        if (t.startsWith('[时间轴衔接') || t.startsWith('[时间轴插叙') || t.startsWith('[时间轴推进')) {
                            pushTimelineBlock(m.role, t);
                        } else {
                            pushNonTimelineSegment(m.role, t, idx === msgs.length - 1, !imgAssigned ? imgCount : 0);
                            imgAssigned = true;
                        }
                    });
                } else if (m.role !== 'assistant') {
                    pushNonTimelineSegment(m.role, mainText, idx === msgs.length - 1, imgCount);
                } else {
                    pushHistoryChunk(m.role, mainText, imgCount);
                }
            }

            if (tailDirective) {
                flushHistoryBucket();
                sections.push({
                    name: '尾注发信规制',
                    shortName: '尾注规制',
                    role: 'user',
                    content: tailDirective,
                    tokens: estTokens(tailDirective) + 4
                });
            }
        });

        flushHistoryBucket();
        return { scene, sections, rawMsgCount: msgs.length, rawCharCount, estBubbleCount };
    }

    // ================= 5. 接入 DossierFetchPipeline 实时捕获完整请求与回复 =================
    async function parseResponseForLog(respClone) {
        let replyText = '';
        let usage = null;
        const mergeUsage = (u) => {
            if (!u || typeof u !== 'object') return;
            usage = { ...(usage || {}), ...u };
        };
        try {
            const ct = (respClone.headers.get('content-type') || '').toLowerCase();
            if (ct.includes('text/event-stream')) {
                const raw = await respClone.text();
                raw.split(/\r?\n/).forEach(line => {
                    const t = line.trim();
                    if (!t.startsWith('data:')) return;
                    const body = t.slice(5).trim();
                    if (!body || body === '[DONE]') return;
                    try {
                        const obj = JSON.parse(body);
                        if (obj.message && obj.message.usage) mergeUsage(obj.message.usage);
                        if (obj.usage) mergeUsage(obj.usage);
                        const delta = obj.choices?.[0]?.delta || obj.choices?.[0]?.message;
                        if (typeof delta?.content === 'string') replyText += delta.content;
                        else if (obj.type === 'content_block_delta' && typeof obj.delta?.text === 'string') replyText += obj.delta.text;
                    } catch (e) {}
                });
            } else {
                const rawText = await respClone.text();
                let data = null;
                try { data = JSON.parse(rawText); } catch (e) {}
                if (data && typeof data === 'object') {
                    if (data.usage) mergeUsage(data.usage);
                    const msg = data?.choices?.[0]?.message;
                    if (typeof msg?.content === 'string') replyText = msg.content;
                    else if (Array.isArray(msg?.content)) {
                        replyText = msg.content.filter(p => p && p.type !== 'thinking' && typeof p.text === 'string').map(p => p.text).join('');
                    } else if (typeof data?.choices?.[0]?.text === 'string') {
                        replyText = data.choices[0].text;
                    } else if (Array.isArray(data?.content)) {
                        replyText = data.content.filter(p => p && p.type === 'text' && typeof p.text === 'string').map(p => p.text).join('');
                    } else if (data.error) {
                        replyText = `接口报错：${data.error.message || data.error.code || JSON.stringify(data.error).slice(0, 260)}`;
                    }
                } else if (rawText.trim()) {
                    replyText = rawText.trim().slice(0, 300);
                }
            }
        } catch (e) {}
        return { replyText: String(replyText || '').trim(), usage };
    }

    function attachPipelineLogger() {
        if (!window.DossierFetchPipeline || typeof window.DossierFetchPipeline.onExchange !== 'function') return;

        window.DossierFetchPipeline.onExchange((ev) => {
            if (!ev || !ev.reqId) return;

            if (ev.phase === 'start') {
                const { scene, sections, rawMsgCount, rawCharCount, estBubbleCount } = buildOrderedSectionsFromPayload(ev.payload);
                const estPromptTokens = sections.reduce((sum, s) => sum + (s.tokens || 0), 0);
                const record = {
                    id: ev.reqId,
                    scene,
                    model: String(ev.payload?.model || 'unknown'),
                    stream: Boolean(ev.payload?.stream),
                    startedAt: ev.startedAt || Date.now(),
                    elapsedMs: 0,
                    status: 'pending',
                    rawMsgCount,
                    rawCharCount,
                    estBubbleCount,
                    estPromptTokens,
                    estReplyTokens: 0,
                    apiUsage: null,
                    sections,
                    replyText: ''
                };
                devLogs.unshift(record);
                pruneExcessDevLogs();
                selectedLogId = record.id;
                saveDevLogsToDB();

                if (document.getElementById('dossier-dev-panel-overlay')?.classList.contains('active')) {
                    renderDevLogPanel();
                }
                return;
            }

            const target = devLogs.find(x => x.id === ev.reqId);
            if (!target) return;

            if (ev.phase === 'error') {
                target.status = 'error';
                target.elapsedMs = ev.elapsedMs || (Date.now() - target.startedAt);
                target.replyText = `请求异常：${ev.error?.message || '未知错误'}`;
                saveDevLogsToDB(true);
                if (document.getElementById('dossier-dev-panel-overlay')?.classList.contains('active')) {
                    renderDevLogPanel();
                }
                return;
            }

            if (ev.phase === 'end' && ev.respClone) {
                parseResponseForLog(ev.respClone).then(({ replyText, usage }) => {
                    target.status = ev.ok === false ? 'error' : 'done';
                    target.elapsedMs = Date.now() - target.startedAt;
                    target.replyText = replyText || (ev.ok === false ? `HTTP ${ev.status || '异常'}` : '（空回复）');
                    target.estReplyTokens = estTokens(target.replyText);
                    if (usage && typeof usage === 'object') target.apiUsage = usage;
                    saveDevLogsToDB(true);

                    if (document.getElementById('dossier-dev-panel-overlay')?.classList.contains('active')) {
                        renderDevLogPanel();
                    }
                }).catch(() => {});
            }
        });
    }

    // ================= 6. 渲染开发者日志面板 =================
    window.openDevContextLogPanel = function() {
        document.getElementById('dossier-dev-panel-overlay')?.classList.add('active');
        renderDevLogPanel();
    };

    window.closeDevContextLogPanel = function() {
        document.getElementById('dossier-dev-panel-overlay')?.classList.remove('active');
    };

    window.selectDevContextLog = function(id) {
        selectedLogId = id;
        renderDevLogPanel();
    };

    window.clearAllDevContextLogs = function() {
        if (devLogs.length === 0) return;
        const descEl = document.getElementById('dev-confirm-desc');
        if (descEl) {
            descEl.innerText = `确定要清空当前已保存的 ${devLogs.length} 条上下文日志吗？清空后无法恢复。`;
        }
        document.getElementById('dossier-dev-confirm-overlay')?.classList.add('active');
    };

    window.closeDevClearConfirm = function() {
        document.getElementById('dossier-dev-confirm-overlay')?.classList.remove('active');
    };

    window.confirmClearAllDevContextLogs = async function() {
        devLogs.length = 0;
        selectedLogId = null;
        closeDevClearConfirm();
        if (typeof DossierDB !== 'undefined' && DossierDB.delete) {
            try { await DossierDB.delete(DEV_LOGS_DB_KEY); } catch (e) {}
        } else {
            saveDevLogsToDB(true);
        }
        renderDevLogPanel();
    };

    window.copySelectedDevContextLog = async function() {
        const rec = devLogs.find(x => x.id === selectedLogId) || devLogs[0];
        if (!rec) return alert('当前暂无可复制的日志。');

        const orderChain = [
            ...rec.sections.map((s, i) => `${i + 1}.${s.name}(约${s.tokens}tok)`),
            rec.replyText ? `${rec.sections.length + 1}.本次回复(约${rec.estReplyTokens}tok)` : ''
        ].filter(Boolean).join(' -> ');

        const rIn = rec.apiUsage?.prompt_tokens ?? rec.apiUsage?.input_tokens ?? 0;
        const rOut = rec.apiUsage?.completion_tokens ?? rec.apiUsage?.output_tokens ?? 0;
        const rTot = rec.apiUsage?.total_tokens ?? ((rIn && rOut) ? (rIn + rOut) : 0);
        const realLine = rTot
            ? ` | 接口实报：输入 ${rIn} / 输出 ${rOut} / 总计 ${rTot} Tokens`
            : '';

        const fullTxt = [
            `场景：${rec.scene} | 模型：${rec.model} | 时刻：${fmtClock(rec.startedAt)}`,
            `读取顺序：${orderChain}`,
            `历史约 ${rec.estBubbleCount || 0} 条 · 总报文 ${rec.rawMsgCount || 0} 段 · 共 ${(rec.rawCharCount || 0).toLocaleString()} 字`,
            `本地估算：输入 ${rec.estPromptTokens} / 回复 ${rec.estReplyTokens} Tokens${realLine}`,
            '========================================',
            ...rec.sections.map((s, i) => `\n【${i + 1}. ${s.name} (${s.role} · 约 ${s.tokens} Tokens)】\n${s.content}`),
            rec.replyText ? `\n【${rec.sections.length + 1}. 本次回复 (assistant · 约 ${rec.estReplyTokens} Tokens)】\n${rec.replyText}` : ''
        ].join('\n');

        try {
            await navigator.clipboard.writeText(fullTxt);
            alert('已复制本次完整上下文与 Token 日志。');
        } catch (e) {
            alert('剪贴板受限，您可在下方展开对应区块长按复制原文。');
        }
    };

    function buildDevConfigCardHtml() {
        return `
            <div class="dev-config-card">
                <div class="dev-config-row">
                    <span style="font-family:var(--font-sans); font-size:8.5px; font-weight:600;">圆形悬浮按钮图片</span>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="dev-mini-btn" onclick="pickDevFabCustomImage()">自定义图片</button>
                        ${fabImgUrl ? `<button type="button" class="dev-mini-btn danger" onclick="clearDevFabCustomImage()">恢复默认</button>` : ''}
                    </div>
                </div>
                <div class="dev-config-row">
                    <span style="font-family:var(--font-sans); font-size:8.5px; font-weight:600;">日志保留条数 <span style="font-family:var(--font-typewriter); font-size:7.5px; font-weight:400; opacity:0.65;">（当前 ${devLogs.length}/${maxLogEntries} · 超限自动删旧）</span></span>
                    <div style="display:flex; align-items:center; gap:5px;">
                        <input type="number" class="dev-limit-input" id="dev-log-limit-input" min="1" max="100" value="${maxLogEntries}" onchange="updateDevLogRetentionLimit(this.value)">
                        <span style="font-family:var(--font-typewriter); font-size:7.5px; opacity:0.65;">条</span>
                    </div>
                </div>
            </div>
        `;
    }

    function renderDevLogPanel() {
        const strip = document.getElementById('dev-log-history-strip');
        const body = document.getElementById('dev-log-panel-body');
        if (!strip || !body) return;

        if (devLogs.length === 0) {
            strip.innerHTML = `<span style="font-family:var(--font-typewriter); font-size:7.5px; opacity:0.6;">等待捕获 AI 请求...</span>`;
            body.innerHTML = `
                ${buildDevConfigCardHtml()}
                <div style="text-align:center; padding:38px 12px; font-family:var(--font-typewriter); font-size:8.5px; opacity:0.62; line-height:1.9;">
                    暂无上下文日志<br>发一条消息触发 AI 回复后，即可在此查看完整读取顺序与每段 Token 消耗。
                </div>`;
            return;
        }

        const rec = devLogs.find(x => x.id === selectedLogId) || devLogs[0];
        selectedLogId = rec.id;

        strip.innerHTML = devLogs.map((item, idx) => `
            <button type="button" class="dev-hist-pill ${item.id === rec.id ? 'active' : ''}" onclick="selectDevContextLog('${escDevHtml(item.id)}')">
                #${devLogs.length - idx} ${escDevHtml(item.scene)} · ${fmtClock(item.startedAt)}
            </button>
        `).join('');

        const totalEst = rec.estPromptTokens + rec.estReplyTokens;
        const realPromptTok = rec.apiUsage?.prompt_tokens ?? rec.apiUsage?.input_tokens ?? 0;
        const realReplyTok = rec.apiUsage?.completion_tokens ?? rec.apiUsage?.output_tokens ?? 0;
        const realTotalTok = rec.apiUsage?.total_tokens ?? ((realPromptTok && realReplyTok) ? (realPromptTok + realReplyTok) : 0);

        const promptDisplay = realPromptTok
            ? `${realPromptTok.toLocaleString()} (接口实报)`
            : `≈ ${rec.estPromptTokens.toLocaleString()} (本地估算)`;
        const replyDisplay = realReplyTok
            ? `${realReplyTok.toLocaleString()} (接口实报)`
            : (rec.status === 'pending' ? '生成中...' : `≈ ${rec.estReplyTokens.toLocaleString()} (本地估算)`);
        const totalDisplay = realTotalTok
            ? `${realTotalTok.toLocaleString()} (接口实报)`
            : `≈ ${totalEst.toLocaleString()} (本地估算)`;

        const allDisplaySections = [
            ...rec.sections,
            {
                name: '本次回复',
                shortName: '本次回复',
                role: 'assistant',
                content: rec.status === 'pending' ? '（正在等待 AI 返回正文...）' : (rec.replyText || '（无正文）'),
                tokens: rec.estReplyTokens,
                isReply: true
            }
        ];

        const orderFlowHtml = allDisplaySections.map((s, idx) => `
            <span class="dev-order-chip ${s.isReply ? 'is-reply' : ''}">${idx + 1}. ${escDevHtml(s.shortName || s.name)}</span>
            ${idx < allDisplaySections.length - 1 ? '<span class="dev-order-arrow">→</span>' : ''}
        `).join('');

        const maxBase = Math.max(1, totalEst);
        const sectionsHtml = allDisplaySections.map((s, idx) => {
            const pct = Math.min(100, Math.round(((s.tokens || 0) / maxBase) * 100));
            const charCount = String(s.content || '').replace(/\s+/g, '').length;
            return `
                <div class="dev-section-item" onclick="this.classList.toggle('open')">
                    <div class="dev-section-head">
                        <div class="dev-section-left">
                            <span class="dev-seq-num">${idx + 1}</span>
                            <span class="dev-sec-name">${escDevHtml(s.name)}</span>
                            <span class="dev-role-badge">${escDevHtml(s.role)}</span>
                        </div>
                        <span class="dev-sec-tok">${(s.tokens || 0).toLocaleString()} tok · ${pct}%</span>
                    </div>
                    <div class="dev-bar-track"><div class="dev-bar-fill" style="width:${pct}%;"></div></div>
                    <div class="dev-sec-content" onclick="event.stopPropagation()">${escDevHtml(s.content || '')}\n\n── 共 ${charCount} 字 · 估算 ${(s.tokens || 0).toLocaleString()} Tokens ──</div>
                </div>
            `;
        }).join('');

        body.innerHTML = `
            ${buildDevConfigCardHtml()}

            <div class="dev-metrics-grid">
                <div class="dev-metric-card">
                    <span class="dev-metric-label">模型 // ${escDevHtml(rec.scene)}</span>
                    <span class="dev-metric-val" title="${escDevHtml(rec.model)}">${escDevHtml(rec.model)}</span>
                    <span class="dev-metric-sub">${rec.stream ? '流式' : '非流式'} · ${rec.elapsedMs ? (rec.elapsedMs / 1000).toFixed(1) + 's' : '进行中'}</span>
                </div>
                <div class="dev-metric-card">
                    <span class="dev-metric-label">本次总计 Token</span>
                    <span class="dev-metric-val">${totalDisplay}</span>
                    <span class="dev-metric-sub">本地估算 ≈ ${totalEst.toLocaleString()}</span>
                </div>
                <div class="dev-metric-card">
                    <span class="dev-metric-label">读取上下文 Token</span>
                    <span class="dev-metric-val">${promptDisplay}</span>
                    <span class="dev-metric-sub">历史约 ${rec.estBubbleCount || 0} 条 · 总报文 ${rec.rawMsgCount || 0} 段 · ${(rec.rawCharCount || 0).toLocaleString()} 字</span>
                </div>
                <div class="dev-metric-card">
                    <span class="dev-metric-label">本次回复 Token</span>
                    <span class="dev-metric-val">${replyDisplay}</span>
                    <span class="dev-metric-sub">${rec.status === 'done' ? `本地估算 ≈ ${rec.estReplyTokens.toLocaleString()}` : (rec.status === 'error' ? '请求异常' : '生成中...')}</span>
                </div>
            </div>

            <div class="dev-order-box">
                <span class="dev-metric-label">CONTEXT ORDER // 本次 AI 真实读取顺序</span>
                <div class="dev-order-flow">${orderFlowHtml}</div>
                <span class="dev-metric-sub">注：接口协议会自动合并相邻同身份消息（如连续续写或连发），故段数可能略少于原始楼层数，全部文字均 100% 保留。</span>
            </div>

            <div style="display:flex; flex-direction:column; gap:7px;">
                <span class="dev-metric-label" style="padding:0 2px;">DETAIL // 点击任意区块展开查看发送给 AI 的原文</span>
                ${sectionsHtml}
            </div>
        `;
    }

    // ================= 7. 「拾萃总结」双项全量 Token 实耗预估 =================
    async function refreshSummaryTurnTokenEstimate() {
        const valEl = document.getElementById('summary-turn-tokens');
        const subEl = document.getElementById('summary-turn-breakdown');
        if (!valEl || !subEl) return;

        const mode = window.__DossierSummaryMode || 'single';
        let historyTok = 0;
        let personaTok = 0;
        let wbTok = 0;
        let memTok = 0;
        let presetTok = 0;
        let bridgeTok = 0;
        let ruleTok = 240;

        try {
            if (mode === 'group') {
                const grp = window.__DossierGroupBridge?.getCurrentGroupInfo?.();
                if (!grp) return;
                const allMsgs = window.__DossierGroupBridge.getCurrentGroupMessages() || [];
                const activeP = typeof getEffectivePersonaForChar === 'function' ? getEffectivePersonaForChar(null) : null;
                const selfName = activeP ? activeP.name : '我';
                const ctxWindow = typeof sliceByUnlimitedCount === 'function'
                    ? sliceByUnlimitedCount(allMsgs, grp.contextCount, 25)
                    : allMsgs.slice(-25);

                ctxWindow.forEach(m => {
                    historyTok += formatMessageForSummary(m, selfName, grp.name).tokens;
                });

                const mutedSet = new Set(grp.mutedIds || []);
                const memberIds = (grp.memberIds || []).filter(id => !mutedSet.has(id));
                personaTok += estTokens(activeP?.name) + estTokens(activeP?.desc) + estTokens(grp.notice);
                window.__inGroupAiRequest = true;
                try {
                    memberIds.forEach(cid => {
                        const ch = (characterList || []).find(c => c.id === cid);
                        if (ch) personaTok += estTokens(ch.name) + estTokens(ch.desc || ch.brief);
                        if (typeof buildActiveMemoryPrompt === 'function') {
                            memTok += estTokens(buildActiveMemoryPrompt(cid, allMsgs));
                        }
                    });
                } finally {
                    window.__inGroupAiRequest = false;
                }

                if (typeof evaluateWorldbookForChat === 'function') {
                    const gWb = evaluateWorldbookForChat(null, allMsgs);
                    wbTok += estTokens(gWb.beforeChar) + estTokens(gWb.afterChar) +
                        (gWb.depthInjections || []).reduce((a, d) => a + estTokens(d.content), 0);
                }

                if (grp.bridgeSingleEnabled && Array.isArray(grp.bridgeSingleCharIds)) {
                    grp.bridgeSingleCharIds.forEach(cid => {
                        if (!memberIds.includes(cid)) return;
                        const sList = sliceByUnlimitedCount((chatHistories[cid] || []).filter(m => m && m.type !== 'typing'), grp.bridgeSingleCount, 10);
                        sList.forEach(m => { bridgeTok += estTokens(m.text || ''); });
                    });
                }
                ruleTok = 320;
            } else if (mode === 'story') {
                const cid = currentChatCharId;
                const target = (characterList || []).find(c => c.id === cid);
                const activeP = typeof getEffectivePersonaForChar === 'function' ? getEffectivePersonaForChar(cid) : null;
                const selfName = activeP ? activeP.name : '用户';
                const targetName = target ? target.name : '角色';
                const allFloors = typeof getValidChatListForSummary === 'function' ? getValidChatListForSummary() : [];

                let ctxFloors = 16;
                let syncOnline = false;
                let syncOnlineCnt = 10;
                try {
                    const rawPrefs = JSON.parse(localStorage.getItem('dossier_story_prefs') || '{}');
                    if (rawPrefs.contextFloors !== undefined) ctxFloors = rawPrefs.contextFloors;
                    if (typeof rawPrefs.syncOnlineChat === 'boolean') syncOnline = rawPrefs.syncOnlineChat;
                    if (rawPrefs.syncOnlineCount !== undefined) syncOnlineCnt = rawPrefs.syncOnlineCount;

                    const charPrefsMap = await DossierDB.get('dossier_story_char_prefs');
                    const cp = charPrefsMap && charPrefsMap[cid];
                    if (cp) {
                        if (cp.contextFloors !== undefined) ctxFloors = cp.contextFloors;
                        if (typeof cp.syncOnlineChat === 'boolean') syncOnline = cp.syncOnlineChat;
                        if (cp.syncOnlineCount !== undefined) syncOnlineCnt = cp.syncOnlineCount;
                    }

                    if (rawPrefs.presetsEnabled !== false) {
                        const presets = await DossierDB.get('dossier_story_presets');
                        if (Array.isArray(presets) && presets.length > 0) {
                            const activePreset = presets.find(p => p.id === rawPrefs.activePresetId) || presets[0];
                            (activePreset?.entries || []).forEach(e => {
                                if (e && e.enabled !== false && e.content) presetTok += estTokens(e.content);
                            });
                        }
                    }
                } catch (e) {}

                const floorWindow = typeof sliceByUnlimitedCount === 'function'
                    ? sliceByUnlimitedCount(allFloors, ctxFloors, 16)
                    : allFloors.slice(-16);
                floorWindow.forEach(m => {
                    historyTok += formatMessageForSummary(m, selfName, targetName).tokens;
                });

                personaTok += estTokens(target?.name) + estTokens(target?.desc) + estTokens(activeP?.name) + estTokens(activeP?.desc);
                if (typeof evaluateWorldbookForChat === 'function') {
                    const wb = evaluateWorldbookForChat(cid, allFloors);
                    wbTok += estTokens(wb.beforeChar) + estTokens(wb.afterChar) +
                        (wb.depthInjections || []).reduce((a, d) => a + estTokens(d.content), 0);
                }
                if (typeof buildActiveMemoryPrompt === 'function') {
                    window.__storyModeInternalReq = (window.__storyModeInternalReq || 0) + 1;
                    try { memTok += estTokens(buildActiveMemoryPrompt(cid, allFloors)); }
                    finally { window.__storyModeInternalReq = Math.max(0, window.__storyModeInternalReq - 1); }
                }
                if (syncOnline && Array.isArray(chatHistories[cid])) {
                    const sList = sliceByUnlimitedCount(chatHistories[cid].filter(m => m && m.type !== 'typing'), syncOnlineCnt, 10);
                    sList.forEach(m => { bridgeTok += estTokens(m.text || '') + 4; });
                }
                ruleTok = 160;
            } else {
                const cid = currentChatCharId;
                const target = (characterList || []).find(c => c.id === cid);
                const cfg = target?.chatConfig || {};
                const activeP = typeof getEffectivePersonaForChar === 'function' ? getEffectivePersonaForChar(cid) : null;
                const selfName = activeP ? activeP.name : '用户';
                const targetName = target ? target.name : '角色';
                const allMsgs = typeof getValidChatListForSummary === 'function' ? getValidChatListForSummary() : [];

                const ctxWindow = typeof sliceByUnlimitedCount === 'function'
                    ? sliceByUnlimitedCount(allMsgs, cfg.contextCount, 15)
                    : allMsgs.slice(-15);
                ctxWindow.forEach(m => {
                    historyTok += formatMessageForSummary(m, selfName, targetName).tokens;
                });

                personaTok += estTokens(target?.name) + estTokens(target?.desc) + estTokens(activeP?.name) + estTokens(activeP?.desc);
                if (typeof evaluateWorldbookForChat === 'function') {
                    const wb = evaluateWorldbookForChat(cid, allMsgs);
                    wbTok += estTokens(wb.beforeChar) + estTokens(wb.afterChar) +
                        (wb.depthInjections || []).reduce((a, d) => a + estTokens(d.content), 0);
                }
                if (typeof buildActiveMemoryPrompt === 'function') {
                    window.__inOnlineTimelineMerge = true;
                    try { memTok += estTokens(buildActiveMemoryPrompt(cid, allMsgs)); }
                    finally { window.__inOnlineTimelineMerge = false; }
                }
                if (cfg.bridgeStoryEnabled && window.__DossierStoryBridge?.getRecentStoryItems) {
                    const sCnt = parseUnlimitedCount(cfg.bridgeStoryCount, 6);
                    const sItems = window.__DossierStoryBridge.getRecentStoryItems(cid, sCnt, targetName, selfName) || [];
                    sItems.forEach(st => { bridgeTok += estTokens(st.text); });
                }
                if (cfg.bridgeGroupEnabled && Array.isArray(cfg.bridgeGroupIds) && window.__DossierGroupBridge?.getGroupMessagesById) {
                    cfg.bridgeGroupIds.forEach(gid => {
                        const gMsgs = sliceByUnlimitedCount(window.__DossierGroupBridge.getGroupMessagesById(gid) || [], cfg.bridgeGroupCount, 10);
                        gMsgs.forEach(gm => { bridgeTok += estTokens(gm.text || ''); });
                    });
                }
            }

            const totalTurn = historyTok + personaTok + wbTok + memTok + presetTok + bridgeTok + ruleTok;
            valEl.innerText = totalTurn.toLocaleString();

            const parts = [
                `窗口记录 ${historyTok}`,
                `人设面具 ${personaTok}`,
                wbTok > 0 ? `世界书 ${wbTok}` : '',
                memTok > 0 ? `记忆 ${memTok}` : '',
                presetTok > 0 ? `预设 ${presetTok}` : '',
                bridgeTok > 0 ? `互通 ${bridgeTok}` : '',
                `指令 ${ruleTok}`
            ].filter(Boolean);
            subEl.innerText = parts.join(' · ');
        } catch (err) {
            valEl.innerText = '--';
            subEl.innerText = '测算异常';
        }
    }

    ['openSummarySubpage', 'openGroupSummarySubpage', 'openStorySummaryModal'].forEach(fnName => {
        if (typeof window[fnName] === 'function' && !window[fnName].__withFullTurnTokens) {
            const orig = window[fnName];
            window[fnName] = function(...args) {
                const res = orig.apply(this, args);
                refreshSummaryTurnTokenEstimate();
                return res;
            };
            window[fnName].__withFullTurnTokens = true;
        }
    });

    if (typeof window.openAestheticsSubpage === 'function' && !window.openAestheticsSubpage.__withDevFabSync) {
        const origAes = window.openAestheticsSubpage;
        window.openAestheticsSubpage = function(...args) {
            const res = origAes.apply(this, args);
            syncDevFabUI();
            return res;
        };
        window.openAestheticsSubpage.__withDevFabSync = true;
    }

    // ================= 8. 启动初始化 =================
    if (window.DossierBus && typeof window.DossierBus.registerOverlay === 'function') {
        window.DossierBus.registerOverlay('dossier-dev-panel-overlay', window.closeDevContextLogPanel);
    }
    attachPipelineLogger();
    initDevFabDrag();
    syncDevFabUI();

    if (typeof DossierDB !== 'undefined' && DossierDB.init) {
        DossierDB.init().then(async () => {
            try {
                const [savedImg, savedEn, savedLim, savedLogs] = await Promise.all([
                    DossierDB.get(FAB_IMG_DB_KEY),
                    DossierDB.get(FAB_ENABLED_KEY),
                    DossierDB.get(LOG_LIMIT_KEY),
                    DossierDB.get(DEV_LOGS_DB_KEY)
                ]);
                if (typeof savedImg === 'string' && savedImg) fabImgUrl = savedImg;
                if ((savedEn === '0' || savedEn === '1') && localStorage.getItem(FAB_ENABLED_KEY) === null) {
                    fabEnabled = savedEn !== '0';
                }
                const limNum = parseInt(savedLim, 10);
                if (Number.isFinite(limNum) && limNum >= 1 && limNum <= 100 && localStorage.getItem(LOG_LIMIT_KEY) === null) {
                    maxLogEntries = limNum;
                }
                if (Array.isArray(savedLogs) && savedLogs.length > 0) {
                    const existingIds = new Set(devLogs.map(x => x.id));
                    savedLogs.forEach(item => {
                        if (!item || !item.id || existingIds.has(item.id)) return;
                        if (item.status === 'pending') {
                            item.status = 'done';
                            if (!item.replyText) item.replyText = '（页面刷新中断，未捕获到回复）';
                        }
                        devLogs.push(item);
                    });
                    devLogs.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
                    pruneExcessDevLogs();
                    if (!selectedLogId && devLogs.length > 0) {
                        selectedLogId = devLogs[0].id;
                    }
                } else {
                    pruneExcessDevLogs();
                }
                syncDevFabUI();
                if (document.getElementById('dossier-dev-panel-overlay')?.classList.contains('active')) {
                    renderDevLogPanel();
                }
            } catch (e) {}
        }).catch(() => {});
    }
})();
