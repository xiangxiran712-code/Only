/* =========================================================================
   DOSSIER // 映象 (IMAGING) 独立外接生图与拍立得摄影模块
   - 挂载路径: ./modules/photo_gen.js
   - 依赖总线: window.DossierBus & window.DossierDB
   - 视觉规范: 现代极简线条 / ins 冷调拍立得（自动适配白昼冷钛白 & 暗夜黑曜石）
   ========================================================================= */
(function installDossierPhotoGenModule() {
    if (window.DossierPhotoGen) return;

    const CFG_DB_KEY = 'dossier_photo_gen_config';
    const CHAR_VISUAL_DB_KEY = 'dossier_photo_char_visuals';
    const PERSONA_VISUAL_DB_KEY = 'dossier_photo_persona_visuals';
    const CHAR_PREF_DB_KEY = 'dossier_photo_char_prefs';
    const PHOTO_INDEX_DB_KEY = 'dossier_photo_img_index';
    const LOCAL_REF_TOKEN = '[已载入锁定参考图]';

    const DEFAULT_IMG_CONFIG = {
        mode: 'auto',               // 'auto' 有API即实图否则自拟 | 'virtual_only' 始终自拟拍立得
        protocol: 'openai',         // 'openai' | 'chat_image' | 'sdwebui'
        baseUrl: '',
        apiKey: '',
        model: 'Kwai-Kolors/Kolors',
        aspectRatio: '3:4',         // '3:4' | '1:1' | '4:3'
        positivePrompt: 'masterpiece, best quality, natural lighting, clean composition, cinematic film grain, crisp focus',
        negativePrompt: 'lowres, bad anatomy, bad hands, blurry, watermark, text, logo, extra fingers, deformed, oversaturated',
        refStrength: 0.62,          // 图生图重绘幅度 (SD WebUI / 支持参考图端点)
        sendRefImage: true          // 拍本人(self)且有参考图时自动携带参考图
    };

    const ASPECT_SIZE_MAP = {
        '3:4': { w: 768, h: 1024, size: '768x1024', ratioCss: '3 / 4', label: '3:4 竖版拍立得' },
        '1:1': { w: 1024, h: 1024, size: '1024x1024', ratioCss: '1 / 1', label: '1:1 经典方幅' },
        '4:3': { w: 1024, h: 768, size: '1024x768', ratioCss: '4 / 3', label: '4:3 横幅纪实' }
    };

    const state = {
        hydrated: false,
        config: { ...DEFAULT_IMG_CONFIG },
        charVisuals: {},            // { [charId]: { appearancePrompt: '', refImage: '' } }
        personaVisuals: {},         // { [personaId]: { appearancePrompt: '', refImage: '' } }
        charPrefs: {},              // { [charId]: { enabled: true, freq: 'ask' } }
        pendingRefData: '',
        pendingPersonaRefData: '',
        viewingMsgRef: null,        // { charId, msgId, photoId }
        generatingIds: new Set(),
        photoImgIndex: {}           // { [photoId]: charId } 底片归属索引，用于清理僵尸图片
    };

    const runtimePhotoImgCache = new Map(); // photoId -> dataUrl / url
    const autoTriggeredIds = new Set();     // 防止 onDeliver 与卡片渲染重复触发同张生图
    const SESSION_BOOT_TS = Date.now();     // 会话时间围栏：历史旧图绝不因重开页面自动重绘
    let saveQueue = Promise.resolve();
    let orphanSweepTimer = null;

    function getPhotoCreatedAt(msg) {
        if (!msg) return 0;
        if (typeof msg.photoCreatedAt === 'number' && msg.photoCreatedAt > 0) return msg.photoCreatedAt;
        if (typeof msg.timestamp === 'number' && msg.timestamp > 0) return msg.timestamp;
        if (typeof msg.timestamp === 'string' && msg.timestamp) {
            const parsed = Date.parse(msg.timestamp);
            if (!isNaN(parsed)) return parsed;
        }
        const m = String(msg.photoId || '').match(/^pht_(\d{10,})_/);
        if (m) return Number(m[1]);
        return 0;
    }

    function persistChatAfterPhotoChange() {
        if (typeof saveChatToStorage === 'function') saveChatToStorage();
        else if (typeof saveChatHistories === 'function') saveChatHistories();
        else if (typeof saveChatData === 'function') saveChatData();
    }

    function escHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatPolaroidDate(ts) {
        const d = new Date(ts || Date.now());
        if (isNaN(d.getTime())) return 'TODAY';
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function hasConfiguredImageApi() {
        if (state.config.mode === 'virtual_only') return false;
        const url = String(state.config.baseUrl || '').trim();
        const key = String(state.config.apiKey || '').trim();
        if (state.config.protocol === 'sdwebui') {
            return Boolean(url);
        }
        return Boolean(url && key);
    }

    function getCharPhotoPref(charId) {
        const raw = (charId && state.charPrefs[charId]) ? state.charPrefs[charId] : null;
        return {
            enabled: raw ? raw.enabled !== false : true,
            freq: (raw && ['ask', 'low', 'medium', 'high'].includes(raw.freq)) ? raw.freq : 'ask'
        };
    }

    function getCharVisual(charId) {
        const raw = (charId && state.charVisuals[charId]) ? state.charVisuals[charId] : null;
        return {
            appearancePrompt: raw?.appearancePrompt || '',
            refImage: (raw?.refImage && !String(raw.refImage).startsWith('[DB_REF]:')) ? raw.refImage : ''
        };
    }

    function getPersonaVisual(personaId) {
        const raw = (personaId && state.personaVisuals[personaId]) ? state.personaVisuals[personaId] : null;
        return {
            appearancePrompt: raw?.appearancePrompt || '',
            refImage: (raw?.refImage && !String(raw.refImage).startsWith('[DB_REF]:')) ? raw.refImage : ''
        };
    }

    function getEffectivePersonaVisualForChar(charId) {
        const activePersona = typeof getEffectivePersonaForChar === 'function'
            ? getEffectivePersonaForChar(charId || null)
            : null;
        if (!activePersona || !activePersona.id) {
            return { personaId: '', personaName: '我', appearancePrompt: '', refImage: '' };
        }
        const vis = getPersonaVisual(activePersona.id);
        return {
            personaId: activePersona.id,
            personaName: activePersona.name || '我',
            appearancePrompt: vis.appearancePrompt,
            refImage: vis.refImage
        };
    }

    function getPhotoModeMeta(mode) {
        if (mode === 'self') {
            return {
                chip: 'SELF',
                cardLabel: 'PORTRAIT · 拍立得',
                viewerMeta: 'PORTRAIT // 对方出镜',
                virtualLabel: 'SELF SNAPSHOT // 自拟个人拍立得',
                fallbackCaption: '随手留影',
                textTag: '个人'
            };
        }
        if (mode === 'user') {
            return {
                chip: 'YOU',
                cardLabel: 'FOR YOU · 拍立得',
                viewerMeta: 'FOR YOU // 镜头里的你',
                virtualLabel: 'USER SNAPSHOT // 镜头里的你',
                fallbackCaption: '镜头里的你',
                textTag: '你的'
            };
        }
        if (mode === 'couple') {
            return {
                chip: 'COUPLE',
                cardLabel: 'TOGETHER · 拍立得',
                viewerMeta: 'TOGETHER // 双人合照',
                virtualLabel: 'COUPLE SNAPSHOT // 自拟双人合照',
                fallbackCaption: '此刻同框',
                textTag: '双人合照'
            };
        }
        return {
            chip: 'SCENE',
            cardLabel: 'SNAPSHOT · 拍立得',
            viewerMeta: 'SCENERY // 随手取景',
            virtualLabel: 'SCENE SNAPSHOT // 自拟风物拍立得',
            fallbackCaption: '眼前一景',
            textTag: ''
        };
    }

    // ================= 1. 样式注入（冷调极简线条 ins 拍立得 · 日夜双模式） =================
    function mountPhotoGenStyles() {
        const css = `
            /* 拍立得卡片本体（极简冷白相纸 + 上窄下宽留白比例） */
            .pg-polaroid-card {
                width: min(214px, 60vw);
                max-width: 100%;
                background: #f9fbfd;
                border: 1px solid rgba(18, 21, 27, 0.14);
                border-radius: 6px;
                padding: 8px 8px 11px 8px;
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                gap: 8px;
                cursor: pointer;
                text-align: left;
                color: #12151b;
                transition: transform 0.2s ease, border-color 0.2s ease;
            }
            .pg-polaroid-card:hover {
                transform: translateY(-1px);
                border-color: rgba(18, 21, 27, 0.36);
            }

            /* 取景画幅容器 */
            .pg-polaroid-frame {
                position: relative;
                width: 100%;
                aspect-ratio: 4 / 5;
                border-radius: 3px;
                overflow: hidden;
                background: #eef2f7;
                border: 0.6px solid rgba(18, 21, 27, 0.08);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                box-sizing: border-box;
            }
            .pg-polaroid-frame.ratio-1-1 { aspect-ratio: 1 / 1; }
            .pg-polaroid-frame.ratio-4-3 { aspect-ratio: 4 / 3; }

            .pg-polaroid-img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                display: block;
                animation: pgPhotoReveal 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            @keyframes pgPhotoReveal {
                0% { opacity: 0.15; filter: blur(6px) grayscale(40%); }
                100% { opacity: 1; filter: blur(0px) grayscale(0%); }
            }

            /* 四角极细取景标线（ins 线条风） */
            .pg-corner {
                position: absolute;
                width: 8px;
                height: 8px;
                border-color: rgba(18, 21, 27, 0.32);
                border-style: solid;
                pointer-events: none;
                z-index: 3;
            }
            .pg-polaroid-frame.has-real-img .pg-corner {
                border-color: rgba(255, 255, 255, 0.72);
            }
            .pg-corner.tl { top: 7px; left: 7px; border-width: 1px 0 0 1px; }
            .pg-corner.tr { top: 7px; right: 7px; border-width: 1px 1px 0 0; }
            .pg-corner.bl { bottom: 7px; left: 7px; border-width: 0 0 1px 1px; }
            .pg-corner.br { bottom: 7px; right: 7px; border-width: 0 1px 1px 0; }

            /* 画面右上微标（肖像 / 风景） */
            .pg-mode-chip {
                position: absolute;
                top: 7px;
                right: 7px;
                z-index: 4;
                padding: 1.5px 6px;
                border-radius: 3px;
                font-family: var(--font-typewriter);
                font-size: 6.5px;
                letter-spacing: 0.7px;
                background: rgba(248, 250, 253, 0.84);
                border: 0.6px solid rgba(18, 21, 27, 0.14);
                color: #12151b;
                pointer-events: none;
            }
            .pg-polaroid-frame.has-real-img .pg-mode-chip {
                background: rgba(18, 21, 27, 0.56);
                border-color: rgba(255, 255, 255, 0.28);
                color: #f8fafd;
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
            }

            /* 自拟照片卡片内部视觉（极简线条快门 + 克制氛围文字） */
            .pg-virtual-stage {
                position: relative;
                width: 100%;
                height: 100%;
                padding: 18px 14px;
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 8px;
                text-align: center;
                background:
                    linear-gradient(145deg, rgba(255, 255, 255, 0.62) 0%, rgba(220, 225, 232, 0.42) 100%);
            }
            .pg-shutter-ring {
                width: 34px;
                height: 34px;
                border-radius: 50%;
                border: 1px solid rgba(18, 21, 27, 0.22);
                display: flex;
                align-items: center;
                justify-content: center;
                background: rgba(255, 255, 255, 0.56);
            }
            .pg-shutter-ring svg {
                width: 15px;
                height: 15px;
                stroke: #12151b;
                stroke-width: 1.4;
                fill: none;
                stroke-linecap: round;
                stroke-linejoin: round;
            }
            .pg-virtual-label {
                font-family: var(--font-typewriter);
                font-size: 7px;
                letter-spacing: 1.2px;
                color: #5a6270;
            }
            .pg-virtual-excerpt {
                font-family: var(--font-sans);
                font-size: 9px;
                line-height: 1.55;
                color: #2b313c;
                display: -webkit-box;
                -webkit-line-clamp: 3;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }
            .pg-virtual-tap {
                font-family: var(--font-typewriter);
                font-size: 6.8px;
                color: #5a6270;
                border-bottom: 0.6px dashed rgba(18, 21, 27, 0.28);
                padding-bottom: 1px;
                margin-top: 2px;
            }

            /* 显影中动效 */
            .pg-developing-stage {
                position: relative;
                width: 100%;
                height: 100%;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 9px;
                padding: 14px;
                box-sizing: border-box;
                background: linear-gradient(135deg, #edf1f6 0%, #dce2ea 50%, #edf1f6 100%);
                background-size: 200% 200%;
                animation: pgDevelopShimmer 2.4s ease-in-out infinite;
            }
            @keyframes pgDevelopShimmer {
                0% { background-position: 0% 50%; }
                50% { background-position: 100% 50%; }
                100% { background-position: 0% 50%; }
            }
            .pg-dev-spinner {
                width: 24px;
                height: 24px;
                border-radius: 50%;
                border: 1.2px solid rgba(18, 21, 27, 0.16);
                border-top-color: #12151b;
                animation: pgSpin 1s linear infinite;
            }
            @keyframes pgSpin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }

            /* 相纸底部题签栏 */
            .pg-polaroid-foot {
                display: flex;
                flex-direction: column;
                gap: 3px;
                padding: 0 2px;
            }
            .pg-polaroid-caption {
                font-family: var(--font-serif);
                font-size: 11px;
                font-weight: 600;
                color: #12151b;
                line-height: 1.38;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .pg-polaroid-meta {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-family: var(--font-typewriter);
                font-size: 6.8px;
                color: #5a6270;
                letter-spacing: 0.4px;
            }

            /* 暗夜机能模式适配（冷黑曜石拍立得） */
            html[data-ui-theme="night"] .pg-polaroid-card {
                background: #13171f;
                border-color: rgba(255, 255, 255, 0.22);
                color: #f1f4f8;
            }
            html[data-ui-theme="night"] .pg-polaroid-frame {
                background: #0b0e14;
                border-color: rgba(255, 255, 255, 0.12);
            }
            html[data-ui-theme="night"] .pg-virtual-stage {
                background: linear-gradient(145deg, rgba(28, 34, 45, 0.72) 0%, rgba(11, 14, 20, 0.92) 100%);
            }
            html[data-ui-theme="night"] .pg-shutter-ring {
                background: rgba(255, 255, 255, 0.06);
                border-color: rgba(255, 255, 255, 0.26);
            }
            html[data-ui-theme="night"] .pg-shutter-ring svg { stroke: #f1f4f8; }
            html[data-ui-theme="night"] .pg-corner { border-color: rgba(255, 255, 255, 0.34); }
            html[data-ui-theme="night"] .pg-virtual-excerpt,
            html[data-ui-theme="night"] .pg-polaroid-caption { color: #f1f4f8; }
            html[data-ui-theme="night"] .pg-virtual-label,
            html[data-ui-theme="night"] .pg-virtual-tap,
            html[data-ui-theme="night"] .pg-polaroid-meta { color: #8b93a0; border-bottom-color: rgba(255, 255, 255, 0.24); }
            html[data-ui-theme="night"] .pg-mode-chip {
                background: rgba(19, 23, 31, 0.86);
                border-color: rgba(255, 255, 255, 0.22);
                color: #f1f4f8;
            }
            html[data-ui-theme="night"] .pg-developing-stage {
                background: linear-gradient(135deg, #10141c 0%, #1d2330 50%, #10141c 100%);
                background-size: 200% 200%;
            }
            html[data-ui-theme="night"] .pg-dev-spinner {
                border-color: rgba(255, 255, 255, 0.16);
                border-top-color: #f1f4f8;
            }

            /* 拍立得展阅浮窗 */
            #pg-polaroid-viewer-modal {
                z-index: 1460;
            }
            .pg-viewer-polaroid-box {
                background: #f9fbfd;
                border: 1px solid rgba(18, 21, 27, 0.14);
                border-radius: 8px;
                padding: 10px 10px 14px 10px;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            html[data-ui-theme="night"] .pg-viewer-polaroid-box {
                background: #13171f;
                border-color: rgba(255, 255, 255, 0.20);
            }
            .pg-viewer-img-wrap {
                width: 100%;
                max-height: 46dvh;
                border-radius: 4px;
                overflow: hidden;
                background: #eef2f7;
                display: flex;
                align-items: center;
                justify-content: center;
                position: relative;
            }
            html[data-ui-theme="night"] .pg-viewer-img-wrap {
                background: #0b0e14;
            }
            .pg-viewer-img-wrap img {
                width: 100%;
                max-height: 46dvh;
                object-fit: contain;
                display: block;
                cursor: zoom-in;
            }
            .pg-viewer-desc-card {
                padding: 10px 12px;
                border-radius: 8px;
                background: rgba(18, 21, 27, 0.035);
                border: 1px solid rgba(18, 21, 27, 0.08);
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            html[data-ui-theme="night"] .pg-viewer-desc-card {
                background: rgba(255, 255, 255, 0.05);
                border-color: rgba(255, 255, 255, 0.12);
            }
            .pg-viewer-desc-text {
                font-family: var(--font-sans);
                font-size: 11px;
                line-height: 1.72;
                color: var(--ink);
                white-space: pre-wrap;
                word-break: break-word;
            }
            .pg-viewer-prompt-fold {
                font-family: var(--font-typewriter);
                font-size: 8px;
                line-height: 1.55;
                color: var(--ink-muted);
                padding: 7px 9px;
                border-radius: 6px;
                border: 1px dashed rgba(128, 128, 128, 0.28);
                word-break: break-all;
            }

            /* 角色形象锁定区 & 参考图微预览 */
            .pg-section-divider {
                margin-top: 8px;
                padding-top: 10px;
                border-top: 1px dashed rgba(128, 128, 128, 0.24);
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .pg-ref-row {
                display: flex;
                gap: 10px;
                align-items: center;
            }
            .pg-ref-thumb {
                width: 60px;
                height: 76px;
                border-radius: 6px;
                border: 1px dashed rgba(128, 128, 128, 0.34);
                background: rgba(128, 128, 128, 0.06);
                overflow: hidden;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                font-family: var(--font-typewriter);
                font-size: 6.5px;
                color: var(--ink-muted);
                text-align: center;
                cursor: pointer;
            }
            .pg-ref-thumb img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                display: block;
            }
            .pg-status-pill {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 3px 8px;
                border-radius: 4px;
                font-family: var(--font-typewriter);
                font-size: 7.5px;
                border: 1px solid rgba(128, 128, 128, 0.25);
                color: var(--ink-muted);
            }
            .pg-status-pill.is-ready {
                color: var(--ink);
                border-color: currentColor;
            }
        `;
        if (window.DossierBus && typeof window.DossierBus.mountStyle === 'function') {
            window.DossierBus.mountStyle('dossier-photo-gen-style', css);
        } else {
            const st = document.createElement('style');
            st.id = 'dossier-photo-gen-style';
            st.textContent = css;
            document.head.appendChild(st);
        }
    }

    // ================= 2. 持久化水合与落盘（15GB IndexedDB，自动跟随「溯影」备份） =================
    async function hydratePhotoGenStorage() {
        if (state.hydrated) return;
        if (typeof DossierDB !== 'undefined' && DossierDB.init) {
            await DossierDB.init();
            try {
                let rawCfg = await DossierDB.get(CFG_DB_KEY);
                if (!rawCfg) {
                    const lsCfg = localStorage.getItem(CFG_DB_KEY);
                    if (lsCfg) rawCfg = JSON.parse(lsCfg);
                }
                if (rawCfg && typeof rawCfg === 'object') {
                    state.config = { ...DEFAULT_IMG_CONFIG, ...rawCfg };
                }
            } catch (e) {}

            try {
                let rawVis = await DossierDB.get(CHAR_VISUAL_DB_KEY);
                if (typeof rawVis === 'string') { try { rawVis = JSON.parse(rawVis); } catch (e) {} }
                if (rawVis && typeof rawVis === 'object') {
                    state.charVisuals = rawVis;
                    for (const cid of Object.keys(state.charVisuals)) {
                        const v = state.charVisuals[cid];
                        if (v && v.refImage && String(v.refImage).startsWith('[DB_REF]:')) {
                            const refKey = v.refImage.replace('[DB_REF]:', '');
                            const restored = await DossierDB.get(refKey);
                            v.refImage = restored || '';
                        }
                    }
                }
            } catch (e) {}

            try {
                let rawPVis = await DossierDB.get(PERSONA_VISUAL_DB_KEY);
                if (typeof rawPVis === 'string') { try { rawPVis = JSON.parse(rawPVis); } catch (e) {} }
                if (rawPVis && typeof rawPVis === 'object') {
                    state.personaVisuals = rawPVis;
                    for (const pid of Object.keys(state.personaVisuals)) {
                        const v = state.personaVisuals[pid];
                        if (v && v.refImage && String(v.refImage).startsWith('[DB_REF]:')) {
                            const refKey = v.refImage.replace('[DB_REF]:', '');
                            const restored = await DossierDB.get(refKey);
                            v.refImage = restored || '';
                        }
                    }
                }
            } catch (e) {}

            try {
                let rawPrefs = await DossierDB.get(CHAR_PREF_DB_KEY);
                if (typeof rawPrefs === 'string') { try { rawPrefs = JSON.parse(rawPrefs); } catch (e) {} }
                if (rawPrefs && typeof rawPrefs === 'object') {
                    state.charPrefs = rawPrefs;
                }
            } catch (e) {}

            try {
                let rawIdx = await DossierDB.get(PHOTO_INDEX_DB_KEY);
                if (typeof rawIdx === 'string') { try { rawIdx = JSON.parse(rawIdx); } catch (e) {} }
                if (rawIdx && typeof rawIdx === 'object') {
                    state.photoImgIndex = rawIdx;
                }
            } catch (e) {}
        }
        state.hydrated = true;
    }

    function savePhotoConfig() {
        saveQueue = saveQueue.then(async () => {
            if (typeof DossierDB !== 'undefined' && DossierDB.save) {
                await DossierDB.save(CFG_DB_KEY, state.config);
            }
            try { localStorage.setItem(CFG_DB_KEY, JSON.stringify(state.config)); } catch (e) {}
        });
        return saveQueue;
    }

    function saveCharVisuals() {
        saveQueue = saveQueue.then(async () => {
            const safeObj = {};
            for (const [cid, v] of Object.entries(state.charVisuals || {})) {
                const copy = {
                    appearancePrompt: String(v?.appearancePrompt || '').trim(),
                    refImage: String(v?.refImage || '').trim()
                };
                const refKey = `photo_ref_${cid}`;
                if (copy.refImage && copy.refImage.startsWith('data:image')) {
                    await DossierDB.save(refKey, copy.refImage);
                    copy.refImage = `[DB_REF]:${refKey}`;
                } else if (!copy.refImage) {
                    await DossierDB.delete(refKey);
                }
                safeObj[cid] = copy;
            }
            await DossierDB.save(CHAR_VISUAL_DB_KEY, safeObj);
        });
        return saveQueue;
    }

    function savePersonaVisuals() {
        saveQueue = saveQueue.then(async () => {
            const safeObj = {};
            for (const [pid, v] of Object.entries(state.personaVisuals || {})) {
                const copy = {
                    appearancePrompt: String(v?.appearancePrompt || '').trim(),
                    refImage: String(v?.refImage || '').trim()
                };
                const refKey = `photo_persona_ref_${pid}`;
                if (copy.refImage && copy.refImage.startsWith('data:image')) {
                    await DossierDB.save(refKey, copy.refImage);
                    copy.refImage = `[DB_REF]:${refKey}`;
                } else if (!copy.refImage) {
                    await DossierDB.delete(refKey);
                }
                safeObj[pid] = copy;
            }
            await DossierDB.save(PERSONA_VISUAL_DB_KEY, safeObj);
        });
        return saveQueue;
    }

    function saveCharPrefs() {
        saveQueue = saveQueue.then(async () => {
            await DossierDB.save(CHAR_PREF_DB_KEY, state.charPrefs);
        });
        return saveQueue;
    }

    function savePhotoImgIndex() {
        saveQueue = saveQueue.then(async () => {
            if (typeof DossierDB !== 'undefined' && DossierDB.save) {
                await DossierDB.save(PHOTO_INDEX_DB_KEY, state.photoImgIndex);
            }
        });
        return saveQueue;
    }

    function registerPhotoInIndex(photoId, charId) {
        if (!photoId) return;
        const cid = String(charId || '');
        if (state.photoImgIndex[photoId] === cid) return;
        state.photoImgIndex[photoId] = cid;
        savePhotoImgIndex();
    }

    async function deletePhotoAsset(photoId) {
        if (!photoId) return;
        runtimePhotoImgCache.delete(photoId);
        autoTriggeredIds.delete(photoId);
        delete state.photoImgIndex[photoId];
        if (typeof DossierDB !== 'undefined' && DossierDB.delete) {
            try { await DossierDB.delete(`photo_gen_img_${photoId}`); } catch (e) {}
        }
    }

    // 兼容扫描历史版本遗留在 IndexedDB 中的 photo_gen_img_* 键，连旧僵尸图一并清理
    async function listExistingPhotoKeysFromDB() {
        try {
            if (typeof DossierDB === 'undefined' || !DossierDB) return [];
            if (typeof DossierDB.keys === 'function') {
                const ks = await DossierDB.keys();
                return Array.isArray(ks) ? ks.filter(k => String(k).startsWith('photo_gen_img_')) : [];
            }
            if (typeof DossierDB.getAllKeys === 'function') {
                const ks = await DossierDB.getAllKeys();
                return Array.isArray(ks) ? ks.filter(k => String(k).startsWith('photo_gen_img_')) : [];
            }
            const rawDb = DossierDB.db || DossierDB._db;
            if (rawDb && rawDb.objectStoreNames && rawDb.objectStoreNames.length > 0) {
                const storeName = rawDb.objectStoreNames[0];
                const ks = await new Promise((resolve) => {
                    try {
                        const tx = rawDb.transaction(storeName, 'readonly');
                        const req = tx.objectStore(storeName).getAllKeys();
                        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
                        req.onerror = () => resolve([]);
                    } catch (e) { resolve([]); }
                });
                return ks.filter(k => String(k).startsWith('photo_gen_img_'));
            }
        } catch (e) {}
        return [];
    }

    async function pruneOrphanPhotos() {
        if (typeof chatHistories !== 'object' || !chatHistories) return 0;

        // 1. 收集当前所有存活聊天记录中的 photoId，并补录旧照片到索引
        const aliveIds = new Set();
        let indexDirty = false;
        for (const [cid, list] of Object.entries(chatHistories)) {
            if (!Array.isArray(list)) continue;
            for (const m of list) {
                if (m && m.photoId) {
                    aliveIds.add(m.photoId);
                    if (state.photoImgIndex[m.photoId] !== cid) {
                        state.photoImgIndex[m.photoId] = cid;
                        indexDirty = true;
                    }
                }
            }
        }

        // 2. 汇总所有待核验的 photoId（索引 + 内存缓存 + 本地库扫描）
        const candidateIds = new Set([
            ...Object.keys(state.photoImgIndex || {}),
            ...Array.from(runtimePhotoImgCache.keys())
        ]);
        const dbKeys = await listExistingPhotoKeysFromDB();
        for (const k of dbKeys) {
            const pid = String(k).replace(/^photo_gen_img_/, '');
            if (pid) candidateIds.add(pid);
        }

        // 3. 精准清扫孤立底片（保护正在显影中及 15 秒内刚创建的底片，绝不误删）
        const now = Date.now();
        let removedCount = 0;
        for (const pid of candidateIds) {
            if (aliveIds.has(pid) || state.generatingIds.has(pid)) continue;
            const tsMatch = String(pid).match(/^pht_(\d{10,})_/);
            if (tsMatch && (now - Number(tsMatch[1])) < 15000) continue;

            await deletePhotoAsset(pid);
            removedCount++;
            indexDirty = true;
        }

        if (indexDirty) await savePhotoImgIndex();
        return removedCount;
    }

    function scheduleOrphanPhotoSweep() {
        if (orphanSweepTimer) clearTimeout(orphanSweepTimer);
        orphanSweepTimer = setTimeout(() => {
            orphanSweepTimer = null;
            pruneOrphanPhotos().catch(() => {});
        }, 1200);
    }

    function hookChatPersistenceForGC() {
        ['saveChatToStorage', 'saveChatHistories', 'saveChatData'].forEach((fnName) => {
            if (typeof window[fnName] === 'function' && !window[fnName].__withPhotoGC) {
                const _prev = window[fnName];
                window[fnName] = function(...args) {
                    const res = _prev.apply(this, args);
                    scheduleOrphanPhotoSweep();
                    return res;
                };
                window[fnName].__withPhotoGC = true;
            }
        });
    }

    // ================= 3. 动态挂载 UI：接口枢纽「映象 // IMG」面板 =================
    function injectApiHubImagingTab() {
        const apiView = document.getElementById('view-subpage-api');
        if (!apiView || document.getElementById('api-panel-img')) return;

        // 3.1 顶部页签栏加入第四个按钮
        const navDock = apiView.querySelector('.msg-subnav-dock');
        if (navDock) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'msg-subnav-btn';
            btn.id = 'api-tab-btn-img';
            btn.textContent = '映象 // IMG';
            btn.onclick = function() {
                if (typeof switchApiTab === 'function') switchApiTab('img', btn);
            };
            navDock.appendChild(btn);
        }

        // 3.2 在 #api-panel-asr 下方挂载生图配置卡片
        const asrPanel = document.getElementById('api-panel-asr');
        if (!asrPanel) return;

        const imgPanel = document.createElement('div');
        imgPanel.className = 'backdrop-setting-card';
        imgPanel.id = 'api-panel-img';
        imgPanel.style.display = 'none';
        imgPanel.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span class="setting-section-title">IMAGING ENGINE // 角色生图与拍立得</span>
                <span class="pg-status-pill" id="pg-api-status-pill">未填API · 自拟拍立得</span>
            </div>

            <div class="editor-field">
                <label class="editor-label">RENDER MODE / 照片呈现模式</label>
                <div class="wb-segment-row">
                    <button type="button" class="wb-seg-btn active" id="pg-mode-auto" onclick="DossierPhotoGen.setApiModeUI('auto')">自动（有API出图 · 无API自拟）</button>
                    <button type="button" class="wb-seg-btn" id="pg-mode-virtual" onclick="DossierPhotoGen.setApiModeUI('virtual_only')">始终自拟拍立得</button>
                </div>
            </div>

            <div class="editor-field">
                <label class="editor-label">PROTOCOL / 生图接口协议</label>
                <select class="api-select-box" id="cfg-img-protocol" onchange="DossierPhotoGen.syncProtocolHint()">
                    <option value="openai">OpenAI 兼容 (/images/generations · 硅基流动/FLUX/DALL-E)</option>
                    <option value="chat_image">Chat 多模态生图 (/chat/completions · Gemini/GPT出图 · 原生参考图锁定)</option>
                    <option value="sdwebui">SD WebUI 协议 (/sdapi/v1/txt2img & img2img)</option>
                </select>
                <span id="cfg-img-proto-tip" style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted); margin-top:2px;">填至 /v1 或完整生图端点即可，留空自动使用自拟拍立得卡片。</span>
            </div>

            <div class="editor-field">
                <label class="editor-label">IMAGE API URL / 生图接口地址（留空则自动使用自拟拍立得）</label>
                <input type="text" class="editor-input" id="cfg-img-url" placeholder="例如: https://api.siliconflow.cn/v1" oninput="DossierPhotoGen.refreshApiStatusPill()">
            </div>

            <div class="editor-field">
                <label class="editor-label">IMAGE API KEY / 生图通信密钥</label>
                <input type="text" class="editor-input dossier-masked-secret" id="cfg-img-key" autocomplete="off" spellcheck="false" data-lpignore="true" placeholder="sk-..." oninput="DossierPhotoGen.refreshApiStatusPill()">
            </div>

            <div class="wb-grid-2col">
                <div class="editor-field">
                    <label class="editor-label">IMAGE MODEL / 生图模型</label>
                    <input type="text" class="editor-input" id="cfg-img-model" placeholder="Kwai-Kolors/Kolors">
                </div>
                <div class="editor-field">
                    <label class="editor-label">ASPECT RATIO / 默认画幅</label>
                    <select class="api-select-box" id="cfg-img-ratio">
                        <option value="3:4">3:4 竖版拍立得 (768×1024)</option>
                        <option value="1:1">1:1 经典方幅 (1024×1024)</option>
                        <option value="4:3">4:3 横幅纪实 (1024×768)</option>
                    </select>
                </div>
            </div>

            <div class="editor-field">
                <label class="editor-label">POSITIVE PROMPT / 全局正面画质提示词（自动叠加至所有生图）</label>
                <textarea class="editor-textarea" id="cfg-img-pos" style="min-height:62px;" placeholder="如: masterpiece, natural light, clean aesthetic, film photography..."></textarea>
            </div>

            <div class="editor-field">
                <label class="editor-label">NEGATIVE PROMPT / 全局负面过滤提示词</label>
                <textarea class="editor-textarea" id="cfg-img-neg" style="min-height:62px;" placeholder="如: lowres, bad anatomy, bad hands, watermark, blurry, text..."></textarea>
            </div>

            <div class="editor-field" id="cfg-img-ref-opts">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div>
                        <label class="editor-label">REFERENCE LOCK / 人物出镜携带参考图</label>
                        <div style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted); margin-top:1px;">拍角色、拍你或双人合照时按人锁定，拍纯风景/静物绝不附带</div>
                    </div>
                    <div class="minimal-switch active" id="cfg-img-sendref" onclick="this.classList.toggle('active')"></div>
                </div>
                <div class="api-range-row" id="cfg-img-strength-row" style="margin-top:4px;">
                    <label class="editor-label" style="font-size:8.5px;">DENOISING / 参考图重绘幅度 (SD WebUI)</label>
                    <span class="api-val-badge" id="val-img-strength">0.62</span>
                </div>
                <input type="range" class="api-slider" id="cfg-img-strength" min="0.25" max="0.90" step="0.01" value="0.62" oninput="document.getElementById('val-img-strength').innerText=this.value">
            </div>

            <div style="display:flex; gap:6px; justify-content:flex-end; margin-top:4px;">
                <button type="button" class="setting-btn outline" id="btn-pg-test-gen" onclick="DossierPhotoGen.testImageGeneration()">⚡ TEST / 测试生图</button>
            </div>
        `;
        asrPanel.parentNode.insertBefore(imgPanel, asrPanel.nextSibling);

        // 3.3 挂钩接口枢纽切换、载入与保存函数
        if (typeof window.switchApiTab === 'function' && !window.switchApiTab.__withPhotoGen) {
            const _prevSwitch = window.switchApiTab;
            window.switchApiTab = function(tabKey, btnEl) {
                const imgP = document.getElementById('api-panel-img');
                if (tabKey === 'img') {
                    document.querySelectorAll('#view-subpage-api .msg-subnav-btn').forEach(b => b.classList.remove('active'));
                    if (btnEl) btnEl.classList.add('active');
                    ['api-panel-llm', 'api-panel-tts', 'api-panel-asr'].forEach(id => {
                        const el = document.getElementById(id);
                        if (el) el.style.display = 'none';
                    });
                    if (imgP) imgP.style.display = 'flex';
                    populateImageConfigToForm();
                    return;
                }
                if (imgP) imgP.style.display = 'none';
                return _prevSwitch.call(this, tabKey, btnEl);
            };
            window.switchApiTab.__withPhotoGen = true;
        }

        if (typeof window.openApiSubpage === 'function' && !window.openApiSubpage.__withPhotoGen) {
            const _prevOpen = window.openApiSubpage;
            window.openApiSubpage = function(...args) {
                const res = _prevOpen.apply(this, args);
                populateImageConfigToForm();
                return res;
            };
            window.openApiSubpage.__withPhotoGen = true;
        }

        if (typeof window.commitApiSettings === 'function' && !window.commitApiSettings.__withPhotoGen) {
            const _prevCommit = window.commitApiSettings;
            window.commitApiSettings = function(...args) {
                syncFormToPhotoConfig();
                savePhotoConfig();
                return _prevCommit.apply(this, args);
            };
            window.commitApiSettings.__withPhotoGen = true;
        }
    }

    function populateImageConfigToForm() {
        const c = state.config;
        const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
        setV('cfg-img-protocol', c.protocol || 'openai');
        setV('cfg-img-url', c.baseUrl || '');
        setV('cfg-img-key', c.apiKey || '');
        setV('cfg-img-model', c.model || '');
        setV('cfg-img-ratio', c.aspectRatio || '3:4');
        setV('cfg-img-pos', c.positivePrompt || '');
        setV('cfg-img-neg', c.negativePrompt || '');
        setV('cfg-img-strength', c.refStrength ?? 0.62);
        const stVal = document.getElementById('val-img-strength');
        if (stVal) stVal.innerText = String(c.refStrength ?? 0.62);
        document.getElementById('cfg-img-sendref')?.classList.toggle('active', c.sendRefImage !== false);
        setApiModeUI(c.mode || 'auto', false);
        syncProtocolHint();
        refreshApiStatusPill();
    }

    function syncFormToPhotoConfig() {
        const getV = (id) => (document.getElementById(id)?.value || '').trim();
        const isVirtualOnly = document.getElementById('pg-mode-virtual')?.classList.contains('active');
        state.config = {
            mode: isVirtualOnly ? 'virtual_only' : 'auto',
            protocol: document.getElementById('cfg-img-protocol')?.value || 'openai',
            baseUrl: getV('cfg-img-url').replace(/\/+$/, ''),
            apiKey: getV('cfg-img-key'),
            model: getV('cfg-img-model') || 'Kwai-Kolors/Kolors',
            aspectRatio: document.getElementById('cfg-img-ratio')?.value || '3:4',
            positivePrompt: (document.getElementById('cfg-img-pos')?.value || '').trim(),
            negativePrompt: (document.getElementById('cfg-img-neg')?.value || '').trim(),
            refStrength: parseFloat(document.getElementById('cfg-img-strength')?.value) || 0.62,
            sendRefImage: Boolean(document.getElementById('cfg-img-sendref')?.classList.contains('active'))
        };
    }

    function setApiModeUI(mode, refreshPill = true) {
        const m = mode === 'virtual_only' ? 'virtual_only' : 'auto';
        document.getElementById('pg-mode-auto')?.classList.toggle('active', m === 'auto');
        document.getElementById('pg-mode-virtual')?.classList.toggle('active', m === 'virtual_only');
        if (refreshPill) refreshApiStatusPill();
    }

    function syncProtocolHint() {
        const proto = document.getElementById('cfg-img-protocol')?.value || 'openai';
        const tip = document.getElementById('cfg-img-proto-tip');
        const strRow = document.getElementById('cfg-img-strength-row');
        const strSlider = document.getElementById('cfg-img-strength');
        const urlInp = document.getElementById('cfg-img-url');

        if (proto === 'chat_image') {
            if (tip) tip.innerText = '走 /chat/completions 协议，原生支持携带角色参考图锁定外貌（推荐 Gemini Image / GPT-4o 图像中转）。';
            if (urlInp) urlInp.placeholder = '例如: https://api.openai.com/v1';
        } else if (proto === 'sdwebui') {
            if (tip) tip.innerText = '直连 SD WebUI / Forge，拍本人有参考图时自动走 img2img 垫图，拍风景自动走 txt2img。';
            if (urlInp) urlInp.placeholder = '例如: http://127.0.0.1:7860';
        } else {
            if (tip) tip.innerText = '标准 OpenAI 生图协议 (/images/generations)，兼容硅基流动 Kolors/FLUX 及各大中转站。';
            if (urlInp) urlInp.placeholder = '例如: https://api.siliconflow.cn/v1';
        }
        const showStrength = proto === 'sdwebui';
        if (strRow) strRow.style.display = showStrength ? 'flex' : 'none';
        if (strSlider) strSlider.style.display = showStrength ? 'block' : 'none';
        refreshApiStatusPill();
    }

    function refreshApiStatusPill() {
        const pill = document.getElementById('pg-api-status-pill');
        if (!pill) return;
        const isVirtualOnly = document.getElementById('pg-mode-virtual')?.classList.contains('active');
        const proto = document.getElementById('cfg-img-protocol')?.value || 'openai';
        const url = (document.getElementById('cfg-img-url')?.value || '').trim();
        const key = (document.getElementById('cfg-img-key')?.value || '').trim();
        const ready = !isVirtualOnly && (proto === 'sdwebui' ? Boolean(url) : Boolean(url && key));

        pill.classList.toggle('is-ready', ready);
        if (isVirtualOnly) {
            pill.innerText = '自拟拍立得模式';
        } else if (ready) {
            pill.innerText = '● API 已就绪 · 实图显影';
        } else {
            pill.innerText = '未填API · 自动自拟拍立得';
        }
    }

    // ================= 4. 动态挂载 UI：角色卡修纂页（形象提示词 + 参考图锁定） =================
    function injectCharacterEditorVisualBlock() {
        const editorCard = document.querySelector('#view-subpage-char-editor .editor-sheet-card');
        const footer = editorCard?.querySelector('.editor-footer-actions');
        if (!editorCard || !footer || document.getElementById('pg-char-visual-section')) return;

        const block = document.createElement('div');
        block.className = 'pg-section-divider';
        block.id = 'pg-char-visual-section';
        block.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="setting-section-title">VISUAL IDENTITY // 角色生图形象锁定</span>
                <span style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted);">仅本人出镜时生效</span>
            </div>

            <div class="editor-field">
                <label class="editor-label">APPEARANCE PROMPT / 人物固定外貌提示词（防止跑偏）</label>
                <textarea class="editor-textarea" id="pg-char-appearance" style="min-height:66px;" placeholder="建议填入固定发色、瞳色、脸型、痣、体态或常穿风格（中英皆可，英文更稳）。拍风景/他物时系统会自动屏蔽此栏，绝不影响风景照。"></textarea>
            </div>

            <div class="editor-field">
                <label class="editor-label">REFERENCE PHOTO / 锁定形象参考图（选填，垫图锁定长相）</label>
                <div class="pg-ref-row">
                    <div class="pg-ref-thumb" id="pg-char-ref-preview" onclick="document.getElementById('pg-char-ref-file').click()" title="轻触上传参考图">
                        <span>REF<br>未设定</span>
                    </div>
                    <div style="flex:1; display:flex; flex-direction:column; gap:6px; min-width:0;">
                        <input type="text" class="custom-url-field" id="pg-char-ref-url" placeholder="输入参考图直链或点下方上传..." oninput="DossierPhotoGen.onCharRefUrlInput(this.value)">
                        <div class="input-action-bar">
                            <button type="button" class="setting-btn" style="flex:1;" onclick="document.getElementById('pg-char-ref-file').click()">上传参考图</button>
                            <button type="button" class="setting-btn outline" onclick="DossierPhotoGen.clearCharRefInput()">清除</button>
                            <input type="file" id="pg-char-ref-file" accept="image/*" style="display:none;" onchange="DossierPhotoGen.handleCharRefUpload(event)">
                        </div>
                    </div>
                </div>
            </div>
        `;
        editorCard.insertBefore(block, footer);

        // 挂钩打开编辑页 & 保存角色档案
        if (typeof window.openCharacterEditor === 'function' && !window.openCharacterEditor.__withPhotoGen) {
            const _prevOpenEdit = window.openCharacterEditor;
            window.openCharacterEditor = function(charId = null) {
                const res = _prevOpenEdit.call(this, charId);
                populateCharVisualToEditor(charId);
                return res;
            };
            window.openCharacterEditor.__withPhotoGen = true;
        }

        if (typeof window.saveCharacterDossier === 'function' && !window.saveCharacterDossier.__withPhotoGen) {
            const _prevSaveChar = window.saveCharacterDossier;
            window.saveCharacterDossier = async function(...args) {
                const editingIdBefore = (document.getElementById('form-char-id')?.value || '').trim();
                const appearancePrompt = (document.getElementById('pg-char-appearance')?.value || '').trim();
                const rawRefUrl = (document.getElementById('pg-char-ref-url')?.value || '').trim();
                const finalRefImg = rawRefUrl === LOCAL_REF_TOKEN ? state.pendingRefData : rawRefUrl;

                const res = await _prevSaveChar.apply(this, args);

                // 新建角色时，原逻辑会 unshift 至 characterList[0]
                const resolvedId = editingIdBefore || (Array.isArray(characterList) && characterList[0] ? characterList[0].id : '');
                if (resolvedId) {
                    state.charVisuals[resolvedId] = {
                        appearancePrompt,
                        refImage: finalRefImg
                    };
                    await saveCharVisuals();
                }
                return res;
            };
            window.saveCharacterDossier.__withPhotoGen = true;
        }
    }

    function updateCharRefThumbUI(imgSrc) {
        const box = document.getElementById('pg-char-ref-preview');
        if (!box) return;
        const clean = String(imgSrc || '').trim();
        if (clean && !clean.startsWith('[DB_REF]:')) {
            box.innerHTML = `<img src="${clean}" alt="Ref">`;
        } else {
            box.innerHTML = `<span>REF<br>未设定</span>`;
        }
    }

    function populateCharVisualToEditor(charId) {
        const apInp = document.getElementById('pg-char-appearance');
        const urlInp = document.getElementById('pg-char-ref-url');
        state.pendingRefData = '';

        if (!charId) {
            if (apInp) apInp.value = '';
            if (urlInp) urlInp.value = '';
            updateCharRefThumbUI('');
            return;
        }

        const vis = getCharVisual(charId);
        if (apInp) apInp.value = vis.appearancePrompt || '';
        if (vis.refImage && vis.refImage.startsWith('data:')) {
            state.pendingRefData = vis.refImage;
            if (urlInp) urlInp.value = LOCAL_REF_TOKEN;
        } else {
            if (urlInp) urlInp.value = vis.refImage || '';
        }
        updateCharRefThumbUI(vis.refImage);
    }

    // ================= 4.5 动态挂载 UI：面具谱编辑页（我的外貌提示词 + 参考图锁定） =================
    function injectPersonaEditorVisualBlock() {
        const editorCard = document.getElementById('persona-sheet-editor');
        const footer = editorCard?.querySelector('.editor-footer-actions');
        if (!editorCard || !footer || document.getElementById('pg-persona-visual-section')) return;

        const block = document.createElement('div');
        block.className = 'pg-section-divider';
        block.id = 'pg-persona-visual-section';
        block.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="setting-section-title">VISUAL IDENTITY // 面具生图形象锁定</span>
                <span style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted);">拍你或双人合照时生效</span>
            </div>

            <div class="editor-field">
                <label class="editor-label">MY APPEARANCE PROMPT / 我的固定外貌提示词（防止跑偏）</label>
                <textarea class="editor-textarea" id="pg-persona-appearance" style="min-height:66px;" placeholder="建议填入此面具下的性别、发色、发型、瞳色、脸型或常穿风格（中英皆可，英文更稳）。对方拍你或发双人合照时自动启用，拍风景与对方单人照时不会串入。"></textarea>
            </div>

            <div class="editor-field">
                <label class="editor-label">MY REFERENCE PHOTO / 我的锁定形象参考图（选填，垫图锁定长相）</label>
                <div class="pg-ref-row">
                    <div class="pg-ref-thumb" id="pg-persona-ref-preview" onclick="document.getElementById('pg-persona-ref-file').click()" title="轻触上传我的参考图">
                        <span>REF<br>未设定</span>
                    </div>
                    <div style="flex:1; display:flex; flex-direction:column; gap:6px; min-width:0;">
                        <input type="text" class="custom-url-field" id="pg-persona-ref-url" placeholder="输入参考图直链或点下方上传..." oninput="DossierPhotoGen.onPersonaRefUrlInput(this.value)">
                        <div class="input-action-bar">
                            <button type="button" class="setting-btn" style="flex:1;" onclick="document.getElementById('pg-persona-ref-file').click()">上传参考图</button>
                            <button type="button" class="setting-btn outline" onclick="DossierPhotoGen.clearPersonaRefInput()">清除</button>
                            <input type="file" id="pg-persona-ref-file" accept="image/*" style="display:none;" onchange="DossierPhotoGen.handlePersonaRefUpload(event)">
                        </div>
                    </div>
                </div>
            </div>
        `;
        editorCard.insertBefore(block, footer);

        if (typeof window.openPersonaEditorForNew === 'function' && !window.openPersonaEditorForNew.__withPhotoGen) {
            const _prevNew = window.openPersonaEditorForNew;
            window.openPersonaEditorForNew = function(...args) {
                const res = _prevNew.apply(this, args);
                populatePersonaVisualToEditor(null);
                return res;
            };
            window.openPersonaEditorForNew.__withPhotoGen = true;
        }

        if (typeof window.openPersonaEditorForEdit === 'function' && !window.openPersonaEditorForEdit.__withPhotoGen) {
            const _prevEdit = window.openPersonaEditorForEdit;
            window.openPersonaEditorForEdit = function(personaId) {
                const res = _prevEdit.call(this, personaId);
                populatePersonaVisualToEditor(personaId);
                return res;
            };
            window.openPersonaEditorForEdit.__withPhotoGen = true;
        }

        if (typeof window.commitPersonaSheet === 'function' && !window.commitPersonaSheet.__withPhotoGen) {
            const _prevCommitP = window.commitPersonaSheet;
            window.commitPersonaSheet = async function(...args) {
                const editingIdBefore = (document.getElementById('form-persona-id')?.value || '').trim();
                const appearancePrompt = (document.getElementById('pg-persona-appearance')?.value || '').trim();
                const rawRefUrl = (document.getElementById('pg-persona-ref-url')?.value || '').trim();
                const finalRefImg = rawRefUrl === LOCAL_REF_TOKEN ? state.pendingPersonaRefData : rawRefUrl;
                const prevIds = new Set((typeof personaList !== 'undefined' && Array.isArray(personaList)) ? personaList.map(p => p.id) : []);

                const res = await _prevCommitP.apply(this, args);

                let resolvedId = editingIdBefore;
                if (!resolvedId && typeof personaList !== 'undefined' && Array.isArray(personaList)) {
                    const newlyCreated = personaList.find(p => p && p.id && !prevIds.has(p.id));
                    if (newlyCreated) resolvedId = newlyCreated.id;
                }
                if (resolvedId) {
                    state.personaVisuals[resolvedId] = {
                        appearancePrompt,
                        refImage: finalRefImg
                    };
                    await savePersonaVisuals();
                }
                return res;
            };
            window.commitPersonaSheet.__withPhotoGen = true;
        }

        if (typeof window.destroyCurrentPersona === 'function' && !window.destroyCurrentPersona.__withPhotoGen) {
            const _prevDestroyP = window.destroyCurrentPersona;
            window.destroyCurrentPersona = async function(...args) {
                const candidateId = (document.getElementById('form-persona-id')?.value || '').trim();
                const res = await _prevDestroyP.apply(this, args);
                const stillExists = typeof personaList !== 'undefined' && Array.isArray(personaList) && personaList.some(p => p.id === candidateId);
                if (candidateId && !stillExists) {
                    if (state.personaVisuals[candidateId]) {
                        delete state.personaVisuals[candidateId];
                        await savePersonaVisuals();
                    }
                    await DossierDB.delete(`photo_persona_ref_${candidateId}`);
                }
                return res;
            };
            window.destroyCurrentPersona.__withPhotoGen = true;
        }
    }

    function updatePersonaRefThumbUI(imgSrc) {
        const box = document.getElementById('pg-persona-ref-preview');
        if (!box) return;
        const clean = String(imgSrc || '').trim();
        if (clean && !clean.startsWith('[DB_REF]:')) {
            box.innerHTML = `<img src="${clean}" alt="My Ref">`;
        } else {
            box.innerHTML = `<span>REF<br>未设定</span>`;
        }
    }

    function populatePersonaVisualToEditor(personaId) {
        const apInp = document.getElementById('pg-persona-appearance');
        const urlInp = document.getElementById('pg-persona-ref-url');
        state.pendingPersonaRefData = '';

        if (!personaId) {
            if (apInp) apInp.value = '';
            if (urlInp) urlInp.value = '';
            updatePersonaRefThumbUI('');
            return;
        }

        const vis = getPersonaVisual(personaId);
        if (apInp) apInp.value = vis.appearancePrompt || '';
        if (vis.refImage && vis.refImage.startsWith('data:')) {
            state.pendingPersonaRefData = vis.refImage;
            if (urlInp) urlInp.value = LOCAL_REF_TOKEN;
        } else {
            if (urlInp) urlInp.value = vis.refImage || '';
        }
        updatePersonaRefThumbUI(vis.refImage);
    }

    // ================= 5. 动态挂载 UI：单聊设置页（拍照开关 + 频率 + 快捷进形象锁定） =================
    function injectChatSettingsPhotoBlock() {
        const stickerSelect = document.getElementById('cfg-sticker-freq');
        const anchorField = stickerSelect?.closest('.editor-field');
        if (!anchorField || document.getElementById('pg-chat-cfg-section')) return;

        const block = document.createElement('div');
        block.className = 'editor-field';
        block.id = 'pg-chat-cfg-section';
        block.style.cssText = 'margin-top:8px; padding-top:8px; border-top:1px dashed rgba(128,128,128,0.22); gap:6px;';
        block.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                    <label class="editor-label">POLAROID PHOTO / 角色拍照发图开关</label>
                    <div id="pg-chat-cfg-tip" style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted); margin-top:2px;">已开启 · 未填生图API时自动发自拟拍立得</div>
                </div>
                <div class="minimal-switch active" id="pg-cfg-photo-switch" onclick="DossierPhotoGen.toggleChatPhotoSwitchUI()"></div>
            </div>
            <div id="pg-cfg-photo-detail" style="display:flex; flex-direction:column; gap:6px;">
                <select class="api-select-box" id="pg-cfg-photo-freq">
                    <option value="ask">依情境自然响应（被要照片或特别想分享时拍 · 推荐）</option>
                    <option value="low">偶尔随手拍（约 15% 概率主动发照）</option>
                    <option value="medium">乐于分享（约 35% 概率主动发照）</option>
                    <option value="high">热衷拍照记录（约 60% 概率主动发照）</option>
                </select>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span id="pg-cfg-visual-summary" style="font-family:var(--font-typewriter); font-size:7px; color:var(--ink-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">形象锁定：未设外貌词 · 未传参考图</span>
                    <button type="button" class="btn-sub-action" style="padding:2px 8px; font-size:7px; flex-shrink:0;" onclick="DossierPhotoGen.jumpToCharVisualEditor()">编辑形象锁定 ↗</button>
                </div>
            </div>
        `;
        anchorField.parentNode.insertBefore(block, anchorField.nextSibling);

        if (typeof window.triggerChatSettings === 'function' && !window.triggerChatSettings.__withPhotoGen) {
            const _prevCfg = window.triggerChatSettings;
            window.triggerChatSettings = function(...args) {
                const res = _prevCfg.apply(this, args);
                populateChatPhotoSettingsUI(currentChatCharId);
                return res;
            };
            window.triggerChatSettings.__withPhotoGen = true;
        }

        if (typeof window.saveCurrentChatSettings === 'function' && !window.saveCurrentChatSettings.__withPhotoGen) {
            const _prevSave = window.saveCurrentChatSettings;
            window.saveCurrentChatSettings = async function(...args) {
                const cid = currentChatCharId;
                if (cid) {
                    const enabled = Boolean(document.getElementById('pg-cfg-photo-switch')?.classList.contains('active'));
                    const freq = document.getElementById('pg-cfg-photo-freq')?.value || 'ask';
                    state.charPrefs[cid] = { enabled, freq };
                    await saveCharPrefs();
                }
                return _prevSave.apply(this, args);
            };
            window.saveCurrentChatSettings.__withPhotoGen = true;
        }
    }

    function populateChatPhotoSettingsUI(charId) {
        const pref = getCharPhotoPref(charId);
        const vis = getCharVisual(charId);
        const sw = document.getElementById('pg-cfg-photo-switch');
        const freqSel = document.getElementById('pg-cfg-photo-freq');
        const summary = document.getElementById('pg-cfg-visual-summary');

        if (sw) sw.classList.toggle('active', pref.enabled);
        if (freqSel) freqSel.value = pref.freq;
        refreshChatPhotoTipUI();

        if (summary) {
            const uVis = getEffectivePersonaVisualForChar(charId);
            const cTag = (vis.appearancePrompt || vis.refImage) ? '已锁' : '未设';
            const uTag = (uVis.appearancePrompt || uVis.refImage) ? '已锁' : '未设';
            summary.innerText = `形象锁定：角色${cTag} · 我方${uTag}`;
        }
    }

    function refreshChatPhotoTipUI() {
        const on = Boolean(document.getElementById('pg-cfg-photo-switch')?.classList.contains('active'));
        const detail = document.getElementById('pg-cfg-photo-detail');
        const tip = document.getElementById('pg-chat-cfg-tip');
        if (detail) detail.style.display = on ? 'flex' : 'none';
        if (tip) {
            if (!on) {
                tip.innerText = '已关闭 · 对方不会发送照片或拍立得卡片';
            } else {
                tip.innerText = hasConfiguredImageApi()
                    ? '已开启 · 当前走生图 API 实图显影模式'
                    : '已开启 · 当前未填生图 API，将发自拟文字拍立得卡片';
            }
        }
    }

    // ================= 6. 拍立得展阅详情弹窗 =================
    function mountPolaroidViewerModal() {
        if (document.getElementById('pg-polaroid-viewer-modal')) return;
        const html = `
            <div class="memory-modal-overlay" id="pg-polaroid-viewer-modal" onclick="if(event.target===this) DossierPhotoGen.closeViewer()">
                <div class="memory-modal-sheet">
                    <div class="memory-modal-head">
                        <span style="font-family:var(--font-sans); font-size:10px; font-weight:700; letter-spacing:1px;" id="pg-vw-head-title">映象拍立得 // POLAROID</span>
                        <button type="button" class="memory-modal-close" onclick="DossierPhotoGen.closeViewer()">✕</button>
                    </div>

                    <div class="pg-viewer-polaroid-box">
                        <div class="pg-viewer-img-wrap" id="pg-vw-visual-host"></div>
                        <div class="pg-polaroid-foot">
                            <div class="pg-polaroid-caption" id="pg-vw-caption" style="font-size:12.5px; white-space:normal;">--</div>
                            <div class="pg-polaroid-meta">
                                <span id="pg-vw-mode-meta">--</span>
                                <span id="pg-vw-time-meta">--</span>
                            </div>
                        </div>
                    </div>

                    <div class="pg-viewer-desc-card">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span class="editor-label">SCENE DESCRIPTION // 画面详述</span>
                            <button type="button" class="btn-sub-action" style="padding:2px 7px; font-size:7px;" onclick="DossierPhotoGen.toggleViewerPrompt()">查看生图词</button>
                        </div>
                        <div class="pg-viewer-desc-text" id="pg-vw-desc">--</div>
                        <div class="pg-viewer-prompt-fold" id="pg-vw-prompt-box" style="display:none;"></div>
                    </div>

                    <div id="pg-vw-error-tip" style="display:none; font-family:var(--font-typewriter); font-size:7.5px; color:#b54a3f; line-height:1.5;"></div>

                    <div style="display:flex; gap:7px; flex-wrap:wrap;" id="pg-vw-actions"></div>
                </div>
            </div>
        `;
        if (window.DossierBus && typeof window.DossierBus.mountHtml === 'function') {
            window.DossierBus.mountHtml('pg-polaroid-viewer-modal', html);
            window.DossierBus.registerOverlay('pg-polaroid-viewer-modal', () => closeViewer());
        }
    }

    async function resolvePhotoImageSrc(msg) {
        if (!msg || !msg.photoId) return '';
        if (runtimePhotoImgCache.has(msg.photoId)) {
            return runtimePhotoImgCache.get(msg.photoId);
        }
        if (msg.photoImgUrl && !String(msg.photoImgUrl).startsWith('[DB_REF]:')) {
            runtimePhotoImgCache.set(msg.photoId, msg.photoImgUrl);
            return msg.photoImgUrl;
        }
        const dbKey = `photo_gen_img_${msg.photoId}`;
        const saved = await DossierDB.get(dbKey);
        if (typeof saved === 'string' && saved) {
            runtimePhotoImgCache.set(msg.photoId, saved);
            return saved;
        }
        return '';
    }

    async function openPolaroidViewer(charId, msgId, e) {
        if (e) e.stopPropagation();
        if (typeof isBatchSelectMode !== 'undefined' && isBatchSelectMode) return;
        const cid = charId || currentChatCharId;
        if (!cid) return;
        const msg = (chatHistories[cid] || []).find(m => m && m.id === msgId);
        if (!msg) return;

        state.viewingMsgRef = { charId: cid, msgId: msg.id, photoId: msg.photoId };
        await renderPolaroidViewerModal(msg);
        document.getElementById('pg-polaroid-viewer-modal')?.classList.add('active');
    }

    async function renderPolaroidViewerModal(msg) {
        const modeMeta = getPhotoModeMeta(msg.photoMode);
        let status = msg.photoStatus || 'virtual';
        let imgSrc = status === 'ready' ? await resolvePhotoImageSrc(msg) : '';

        // 若历史卡片状态滞留在 developing，但本地底片库已有原图，直接无损自愈展示
        if (status === 'developing' && !state.generatingIds.has(msg.photoId)) {
            const recovered = await resolvePhotoImageSrc(msg);
            if (recovered) {
                msg.photoStatus = 'ready';
                msg.photoImgUrl = `[DB_REF]:photo_gen_img_${msg.photoId}`;
                msg.photoError = '';
                status = 'ready';
                imgSrc = recovered;
                persistChatAfterPhotoChange();
            }
        }

        document.getElementById('pg-vw-head-title').innerText =
            status === 'ready' ? '显影实图 // POLAROID' : (status === 'developing' ? '显影中 // DEVELOPING' : '自拟拍立得 // SNAPSHOT');
        document.getElementById('pg-vw-caption').innerText = msg.photoCaption || modeMeta.fallbackCaption;
        document.getElementById('pg-vw-mode-meta').innerText = modeMeta.viewerMeta;
        document.getElementById('pg-vw-time-meta').innerText = formatPolaroidDate(msg.timestamp);
        document.getElementById('pg-vw-desc').innerText = msg.photoDesc || '照片定格了此刻的光影瞬间。';

        const promptBox = document.getElementById('pg-vw-prompt-box');
        if (promptBox) {
            promptBox.style.display = 'none';
            const dbg = msg.photoDebugMeta ? `${msg.photoDebugMeta}\n----------------\n` : '';
            const negDisplay = msg.photoFinalNegativePrompt || '（未填写）';
            promptBox.innerText = `${dbg}POSITIVE PROMPT:\n${msg.photoFinalPrompt || msg.photoPrompt || '（纯文字描述）'}\n\nNEGATIVE PROMPT:\n${negDisplay}`;
        }

        const errTip = document.getElementById('pg-vw-error-tip');
        if (errTip) {
            if (msg.photoError) {
                errTip.style.display = 'block';
                errTip.innerText = `显影提示：${msg.photoError}（已自动保留自拟拍立得描述）`;
            } else {
                errTip.style.display = 'none';
                errTip.innerText = '';
            }
        }

        const visHost = document.getElementById('pg-vw-visual-host');
        if (visHost) {
            if (status === 'ready' && imgSrc) {
                visHost.innerHTML = `<img src="${imgSrc}" alt="${escHtml(msg.photoCaption || '')}" onclick="if(typeof openDossierImageLightboxByUrl==='function') openDossierImageLightboxByUrl(this.src)">`;
            } else if (status === 'developing') {
                visHost.innerHTML = `
                    <div class="pg-developing-stage" style="height:220px;">
                        <div class="pg-dev-spinner"></div>
                        <span class="pg-virtual-label">DEVELOPING // 正在显影中...</span>
                    </div>`;
            } else {
                visHost.innerHTML = `
                    <div class="pg-virtual-stage" style="height:190px;">
                        <span class="pg-corner tl"></span><span class="pg-corner tr"></span>
                        <span class="pg-corner bl"></span><span class="pg-corner br"></span>
                        <div class="pg-shutter-ring">
                            <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                        </div>
                        <span class="pg-virtual-label">${modeMeta.virtualLabel}</span>
                        <span style="font-family:var(--font-typewriter); font-size:7px; opacity:0.65;">下方为定格画面细节</span>
                    </div>`;
            }
        }

        const actHost = document.getElementById('pg-vw-actions');
        if (actHost) {
            const apiReady = hasConfiguredImageApi();
            const isBusy = state.generatingIds.has(msg.photoId);
            const btns = [];

            if (status === 'ready' && imgSrc) {
                btns.push(`<button type="button" class="glass-btn" onclick="DossierPhotoGen.downloadCurrentViewerImg()">保存原图</button>`);
            }
            if (apiReady) {
                const regenLabel = isBusy
                    ? '显影中...'
                    : (status === 'ready' ? '↻ 重新显影' : '⚡ 显影成实图');
                btns.push(`<button type="button" class="primary-glass-btn" style="flex:1;" ${isBusy ? 'disabled' : ''} onclick="DossierPhotoGen.retryDevelopViewingPhoto()">${regenLabel}</button>`);
            } else {
                btns.push(`<button type="button" class="glass-btn" style="flex:1;" onclick="DossierPhotoGen.openImagingApiConfig()">前往配置生图 API</button>`);
            }
            btns.push(`<button type="button" class="glass-btn" onclick="DossierPhotoGen.closeViewer()">合上</button>`);
            actHost.innerHTML = btns.join('');
        }
    }

    function closeViewer() {
        document.getElementById('pg-polaroid-viewer-modal')?.classList.remove('active');
        state.viewingMsgRef = null;
    }

    // ================= 7. 生图核心请求引擎（三协议 + 角色/面具/合照三轨精准隔离） =================
    function composePromptsForPhoto(charId, photoMode, rawScenePrompt, rawDesc) {
        const cleanClause = (txt) => String(txt || '')
            .replace(/[\r\n]+/g, ', ')
            .replace(/^[,，\s]+|[,，\s]+$/g, '')
            .trim();

        const mode = ['self', 'user', 'couple', 'scene'].includes(photoMode) ? photoMode : 'scene';
        const charVis = getCharVisual(charId);
        const userVis = getEffectivePersonaVisualForChar(charId);
        const charAppearance = cleanClause(charVis.appearancePrompt);
        const userAppearance = cleanClause(userVis.appearancePrompt);
        const posGlobal = cleanClause(state.config.positivePrompt);
        const negGlobal = cleanClause(state.config.negativePrompt);
        const coreSubject = cleanClause(rawScenePrompt || rawDesc) || 'aesthetic candid photograph';

        const posParts = [];
        const refImages = [];
        const allowRef = state.config.sendRefImage !== false;
        let usedCharPrompt = false;
        let usedUserPrompt = false;

        if (mode === 'self') {
            // 单人角色图：仅引用角色外貌词 + 角色参考图 + API正/负面词
            if (charAppearance) {
                posParts.push(charAppearance);
                usedCharPrompt = true;
            }
            if (allowRef && charVis.refImage) {
                refImages.push({ role: 'character', url: charVis.refImage });
            }
        } else if (mode === 'user') {
            // 单人用户图：仅引用面具外貌词 + 面具参考图 + API正/负面词
            if (userAppearance) {
                posParts.push(userAppearance);
                usedUserPrompt = true;
            }
            if (allowRef && userVis.refImage) {
                refImages.push({ role: 'user', url: userVis.refImage });
            }
        } else if (mode === 'couple') {
            // 双人合照：同时引用角色与面具的外貌词和参考图 + API正/负面词
            if (charAppearance && userAppearance) {
                posParts.push(`two distinct people together: Person 1 (${charAppearance}), Person 2 (${userAppearance})`);
                usedCharPrompt = true;
                usedUserPrompt = true;
            } else if (charAppearance) {
                posParts.push(`two distinct people together: Person 1 (${charAppearance})`);
                usedCharPrompt = true;
            } else if (userAppearance) {
                posParts.push(`two distinct people together: Person 2 (${userAppearance})`);
                usedUserPrompt = true;
            }
            if (allowRef) {
                if (charVis.refImage) refImages.push({ role: 'character', url: charVis.refImage });
                if (userVis.refImage) refImages.push({ role: 'user', url: userVis.refImage });
            }
        }
        // mode === 'scene'（风景/物品/其他）：彻底屏蔽双方外貌词与参考图，仅保留场景词与 API 正/负面词

        posParts.push(coreSubject);
        if (posGlobal) posParts.push(posGlobal);

        return {
            photoMode: mode,
            prompt: posParts.filter(Boolean).join(', '),
            negativePrompt: negGlobal,
            refImage: refImages[0]?.url || '',
            refImages,
            meta: {
                allowRef,
                personaName: userVis.personaName || '未绑定面具',
                usedApiPos: Boolean(posGlobal),
                usedApiNeg: Boolean(negGlobal),
                usedCharPrompt,
                usedUserPrompt,
                hasCharRef: Boolean(charVis.refImage),
                hasUserRef: Boolean(userVis.refImage),
                sentCharRef: refImages.some(r => r.role === 'character'),
                sentUserRef: refImages.some(r => r.role === 'user')
            }
        };
    }

    async function convertImageUrlToCompressedDataUrl(rawUrl) {
        if (!rawUrl) return '';
        if (rawUrl.startsWith('data:image/')) {
            try {
                const blob = await fetch(rawUrl).then(r => r.blob());
                if (typeof compressImageToJpeg === 'function') {
                    return await compressImageToJpeg(blob, 1080, 0.86);
                }
            } catch (e) {}
            return rawUrl;
        }
        // 尝试拉取远程临时图并永久转存本地，遇 CORS 则安全回退原始直链
        try {
            const resp = await fetch(rawUrl);
            if (!resp.ok) return rawUrl;
            const blob = await resp.blob();
            if (typeof compressImageToJpeg === 'function') {
                return await compressImageToJpeg(blob, 1080, 0.86);
            }
            return await new Promise((resolve) => {
                const fr = new FileReader();
                fr.onload = () => resolve(fr.result || rawUrl);
                fr.onerror = () => resolve(rawUrl);
                fr.readAsDataURL(blob);
            });
        } catch (err) {
            return rawUrl;
        }
    }
    async function fetchWithTimeout(url, options, timeoutMs = 120000) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        try {
            const reqOpts = controller ? { ...options, signal: controller.signal } : options;
            return await fetch(url, reqOpts);
        } catch (err) {
            if (err && err.name === 'AbortError') {
                throw new Error(`生图请求超时（${Math.round(timeoutMs / 1000)}秒），请检查接口负载或切换模型`);
            }
            throw err;
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    function loadHtmlImageSafe(src, allowCors = false) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            if (allowCors && !String(src).startsWith('data:')) img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('参考图加载受阻'));
            img.src = src;
        });
    }

    // 发送前对本地 base64 参考图做轻量瘦身（长边≤768px），显著降低双图上传耗时与超时率
    async function shrinkRefImageForTransport(src, maxSide = 768) {
        if (!src || !String(src).startsWith('data:image/')) return src;
        try {
            const img = await loadHtmlImageSafe(src, false);
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (!w || !h) return src;
            if (Math.max(w, h) <= maxSide && src.length < 180000) return src;
            const scale = Math.min(1, maxSide / Math.max(w, h));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/jpeg', 0.84);
        } catch (e) {
            return src;
        }
    }

    // 单图协议（OpenAI兼容 / SD WebUI）双人合照时，实时把角色图(左)与主人图(右)合成双人参考底图，绝不丢弃主人参考图
    async function composeDualRefSideBySide(leftSrc, rightSrc) {
        try {
            const [imgL, imgR] = await Promise.all([
                loadHtmlImageSafe(leftSrc, true),
                loadHtmlImageSafe(rightSrc, true)
            ]);
            const cellW = 448;
            const cellH = 560;
            const gap = 8;
            const canvas = document.createElement('canvas');
            canvas.width = cellW * 2 + gap;
            canvas.height = cellH;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const drawCover = (img, dx, dy, dw, dh) => {
                const iw = img.naturalWidth || img.width;
                const ih = img.naturalHeight || img.height;
                const scale = Math.max(dw / iw, dh / ih);
                const sw = dw / scale;
                const sh = dh / scale;
                const sx = (iw - sw) / 2;
                const sy = Math.max(0, (ih - sh) * 0.28); // 偏上构图，优先完整保住头部与五官
                ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
            };

            drawCover(imgL, 0, 0, cellW, cellH);
            drawCover(imgR, cellW + gap, 0, cellW, cellH);
            return canvas.toDataURL('image/jpeg', 0.86);
        } catch (e) {
            return '';
        }
    }

    async function requestImageFromApi({ prompt, negativePrompt, refImage, refImages, photoMode }) {
        const cfg = state.config;
        const proto = cfg.protocol || 'openai';
        const base = String(cfg.baseUrl || '').trim().replace(/\/+$/, '');
        const key = String(cfg.apiKey || '').trim();
        const model = String(cfg.model || '').trim();
        const aspect = ASPECT_SIZE_MAP[cfg.aspectRatio] || ASPECT_SIZE_MAP['3:4'];

        const rawRefs = (Array.isArray(refImages) && refImages.length > 0)
            ? refImages.filter(r => r && r.url)
            : (refImage ? [{ role: 'character', url: refImage }] : []);

        // 发送前对参考图做轻量瘦身（仅作用于本次传输，不损原图），大幅降低上传超时
        const refs = await Promise.all(rawRefs.map(async (r) => ({
            role: r.role,
            url: await shrinkRefImageForTransport(r.url, 768)
        })));

        if (!base) throw new Error('未填写生图 API 地址');
        if (proto !== 'sdwebui' && !key) throw new Error('未填写生图 API 密钥');

        // 单图协议（OpenAI兼容 / SD WebUI）合照时，自动将双人参考图左右拼合，绝不扔掉主人参考图
        let singleRefForLegacyProto = refs[0]?.url || '';
        let effectivePrompt = prompt;
        if (proto !== 'chat_image' && refs.length >= 2) {
            const charR = refs.find(r => r.role === 'character') || refs[0];
            const userR = refs.find(r => r.role === 'user') || refs[1];
            const merged = await composeDualRefSideBySide(charR.url, userR.url);
            if (merged) {
                singleRefForLegacyProto = merged;
                effectivePrompt = `Reference image shows two distinct people side by side: Person 1 is on the LEFT half, Person 2 is on the RIGHT half. Strictly preserve BOTH faces and identities from the left and right halves respectively. ${prompt}`;
            }
        }

        // ---- 协议 1：SD WebUI (/sdapi/v1/txt2img & img2img) ----
        if (proto === 'sdwebui') {
            const useImg2Img = Boolean(singleRefForLegacyProto);
            const cleanBase = base.replace(/\/sdapi\/v1\/(?:txt2img|img2img)$/i, '');
            const endpoint = `${cleanBase}/sdapi/v1/${useImg2Img ? 'img2img' : 'txt2img'}`;
            const body = {
                prompt: effectivePrompt,
                negative_prompt: negativePrompt || '',
                width: aspect.w,
                height: aspect.h,
                steps: 24,
                cfg_scale: 7
            };
            if (useImg2Img) {
                body.init_images = [singleRefForLegacyProto];
                body.denoising_strength = Number(cfg.refStrength) || 0.62;
            }
            const headers = { 'Content-Type': 'application/json' };
            if (key) headers['Authorization'] = `Bearer ${key}`;

            const resp = await fetchWithTimeout(endpoint, { method: 'POST', headers, body: JSON.stringify(body) }, 120000);
            if (!resp.ok) throw new Error(`SD WebUI HTTP ${resp.status}`);
            const data = await resp.json();
            const b64 = Array.isArray(data?.images) ? data.images[0] : '';
            if (!b64) throw new Error('SD WebUI 未返回图像数据');
            return b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`;
        }

        // ---- 协议 2：Chat 多模态生图 (/chat/completions · 图文交错逐人锚定，双人锁脸最强) ----
        if (proto === 'chat_image') {
            const endpoint = /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
            const negClause = negativePrompt ? `\nAvoid: ${negativePrompt}` : '';

            let userContent;
            if (refs.length >= 2) {
                const charRef = refs.find(r => r.role === 'character') || refs[0];
                const userRef = refs.find(r => r.role === 'user') || refs[1];
                userContent = [
                    {
                        type: 'text',
                        text: `You will receive TWO separate identity reference photos for two DIFFERENT people who must BOTH appear together in one generated photograph. You MUST inspect and preserve BOTH faces with equal fidelity.`
                    },
                    {
                        type: 'text',
                        text: `[Reference Photo 1 = Person 1] Strictly keep this exact person's facial structure, eyes, hair color, hairstyle, and likeness as Person 1:`
                    },
                    { type: 'image_url', image_url: { url: charRef.url, detail: 'high' } },
                    {
                        type: 'text',
                        text: `[Reference Photo 2 = Person 2] Strictly keep this exact person's facial structure, eyes, hair color, hairstyle, and likeness as Person 2. DO NOT ignore, alter, genericize, or blend Person 2 with Person 1:`
                    },
                    { type: 'image_url', image_url: { url: userRef.url, detail: 'high' } },
                    {
                        type: 'text',
                        text: `Now generate a single natural candid photograph (${aspect.ratioCss} aspect ratio) featuring BOTH Person 1 (from Reference Photo 1) and Person 2 (from Reference Photo 2) together in this scene:\n${prompt}${negClause}\nCritical requirement: Person 1 must look unmistakably like Reference Photo 1, and Person 2 must look unmistakably like Reference Photo 2. Output the generated image directly.`
                    }
                ];
            } else if (refs.length === 1 && photoMode === 'couple') {
                const which = refs[0].role === 'user' ? 'Person 2' : 'Person 1';
                userContent = [
                    {
                        type: 'text',
                        text: `[Reference Photo = ${which}] Strictly preserve this exact person's facial features, hair, eyes, and identity as ${which}:`
                    },
                    { type: 'image_url', image_url: { url: refs[0].url, detail: 'high' } },
                    {
                        type: 'text',
                        text: `Generate a single natural candid two-person photograph (${aspect.ratioCss} aspect ratio) featuring ${which} (from the reference photo above) together with the other person described in this scene:\n${prompt}${negClause}\nOutput the generated image directly.`
                    }
                ];
            } else if (refs.length === 1) {
                userContent = [
                    {
                        type: 'text',
                        text: `[Reference Photo] Strictly preserve this exact person's facial structure, eyes, hair color, hairstyle, and identity:`
                    },
                    { type: 'image_url', image_url: { url: refs[0].url, detail: 'high' } },
                    {
                        type: 'text',
                        text: `Generate a single natural candid photograph (${aspect.ratioCss} aspect ratio) of the exact person from the reference photo above in this new scene:\n${prompt}${negClause}\nOutput the generated image directly.`
                    }
                ];
            } else {
                userContent = `Generate a single natural candid photograph (${aspect.ratioCss} aspect ratio) matching this description:\n${prompt}${negClause}\nOutput the generated image directly.`;
            }

            const resp = await fetchWithTimeout(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${key}`
                },
                body: JSON.stringify({
                    model: model || 'gemini-2.5-flash-image-preview',
                    messages: [{ role: 'user', content: userContent }],
                    modalities: ['image', 'text']
                })
            }, 120000);

            let finalResp = resp;
            if (resp.status === 400) {
                // 部分中转站不接受 modalities 字段，自动剥离重试
                finalResp = await fetchWithTimeout(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
                    body: JSON.stringify({
                        model: model || 'gemini-2.5-flash-image-preview',
                        messages: [{ role: 'user', content: userContent }]
                    })
                }, 120000);
            }
            if (!finalResp.ok) {
                const errT = await finalResp.text().catch(() => '');
                throw new Error(`HTTP ${finalResp.status} ${errT.slice(0, 120)}`);
            }
            const data = await finalResp.json();
            if (data?.error) throw new Error(data.error.message || '生图接口返回错误');

            const msg = data?.choices?.[0]?.message || {};
            if (Array.isArray(msg.images) && msg.images[0]) {
                const u = msg.images[0]?.image_url?.url || msg.images[0]?.url || msg.images[0];
                if (typeof u === 'string' && u) return u;
            }
            if (Array.isArray(msg.content)) {
                for (const part of msg.content) {
                    if (part?.image_url?.url) return part.image_url.url;
                    if (part?.inline_data?.data) {
                        return `data:${part.inline_data.mime_type || 'image/png'};base64,${part.inline_data.data}`;
                    }
                }
            }
            const txt = typeof msg.content === 'string' ? msg.content : '';
            const mdMatch = txt.match(/!\[[^\]]*\]\((data:image\/[^)\s]+|https?:\/\/[^)\s]+)\)/i);
            if (mdMatch && mdMatch[1]) return mdMatch[1];
            const b64Match = txt.match(/(data:image\/[a-zA-Z+]+;base64,[A-Za-z0-9+/=]+)/);
            if (b64Match && b64Match[1]) return b64Match[1];
            const urlMatch = txt.match(/(https?:\/\/[^\s"'<>]+\.(?:png|jpg|jpeg|webp)(?:\?[^\s"'<>]*)?)/i);
            if (urlMatch && urlMatch[1]) return urlMatch[1];

            throw new Error('接口未返回可识别的图片结果');
        }

        // ---- 协议 3：OpenAI 兼容生图 (/images/generations) ----
        const endpoint = /\/images\/(?:generations|edits)$/i.test(base)
            ? base
            : `${base}/images/generations`;

        const payload = {
            model: model || 'Kwai-Kolors/Kolors',
            prompt: effectivePrompt,
            n: 1,
            size: aspect.size
        };
        if (negativePrompt) payload.negative_prompt = negativePrompt;
        if (singleRefForLegacyProto) payload.image = singleRefForLegacyProto;

        const postOpenAI = (b) => fetchWithTimeout(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify(b)
        }, 120000);

        const withInlineNeg = (basePrompt) => negativePrompt
            ? `${basePrompt}. Strictly avoid: ${negativePrompt}`
            : basePrompt;

        let resp = await postOpenAI(payload);
        if (resp.status === 400) {
            // 1) 若携带了参考图和独立 negative_prompt，先保留参考图、将负面词并入 prompt 重试（避免误删参考图）
            if (payload.image && payload.negative_prompt) {
                const keepImgPayload = {
                    model: payload.model,
                    prompt: withInlineNeg(effectivePrompt),
                    n: 1,
                    size: payload.size,
                    image: payload.image
                };
                resp = await postOpenAI(keepImgPayload);
            }

            // 2) 若接口不支持 image 字段，降级为纯文生图（还原不含拼图指令的原始 prompt，优先保留独立 negative_prompt）
            if (resp.status === 400 && payload.image) {
                const textOnlyPayload = {
                    model: payload.model,
                    prompt: prompt,
                    n: 1,
                    size: payload.size
                };
                if (negativePrompt) textOnlyPayload.negative_prompt = negativePrompt;
                resp = await postOpenAI(textOnlyPayload);

                // 若仍报 400 且带了 negative_prompt，将负面词改写并入 prompt，确保负面约束绝不丢失
                if (resp.status === 400 && negativePrompt) {
                    delete textOnlyPayload.negative_prompt;
                    textOnlyPayload.prompt = withInlineNeg(prompt);
                    resp = await postOpenAI(textOnlyPayload);
                }
                if (resp.status === 400 && textOnlyPayload.size !== '1024x1024') {
                    textOnlyPayload.size = '1024x1024';
                    resp = await postOpenAI(textOnlyPayload);
                }
            } else if (resp.status === 400) {
                // 3) 无参考图场景：不支持 negative_prompt 字段时改写并入 prompt；不支持非方幅时兜底 1024x1024
                const fallbackPayload = {
                    model: payload.model,
                    prompt: withInlineNeg(prompt),
                    n: 1,
                    size: payload.size
                };
                if (payload.negative_prompt) {
                    resp = await postOpenAI(fallbackPayload);
                }
                if (resp.status === 400 && fallbackPayload.size !== '1024x1024') {
                    fallbackPayload.size = '1024x1024';
                    resp = await postOpenAI(fallbackPayload);
                }
            }
        }

        if (!resp.ok) {
            const errTxt = await resp.text().catch(() => '');
            throw new Error(`HTTP ${resp.status} ${errTxt.slice(0, 140)}`);
        }
        const data = await resp.json();
        if (data?.error) throw new Error(data.error.message || '生图返回错误');

        const first = (Array.isArray(data?.data) ? data.data[0] : null)
            || (Array.isArray(data?.images) ? data.images[0] : null);
        if (!first) throw new Error('生图接口未返回图像数组');

        if (first.b64_json) return `data:image/png;base64,${first.b64_json}`;
        if (first.url) return first.url;
        if (typeof first === 'string') return first.startsWith('http') || first.startsWith('data:') ? first : `data:image/png;base64,${first}`;
        throw new Error('未能解析返回的图片地址');
    }

    async function developPhotoMessageInBackground(photoId, charId, isAuto = false) {
        if (!photoId || state.generatingIds.has(photoId)) return;
        autoTriggeredIds.add(photoId);

        let realCharId = (typeof charId === 'string' && charId)
            ? charId
            : (charId?.charId || (typeof currentChatCharId === 'string' ? currentChatCharId : ''));

        // 轮询等待消息落入 chatHistories（最长 15 秒），并支持全库按 photoId 反查兜底
        let msg = null;
        for (let i = 0; i < 60; i++) {
            if (realCharId && Array.isArray(chatHistories[realCharId])) {
                msg = chatHistories[realCharId].find(m => m && m.photoId === photoId);
            }
            if (!msg && typeof chatHistories === 'object' && chatHistories) {
                for (const [cid, list] of Object.entries(chatHistories)) {
                    if (!Array.isArray(list)) continue;
                    const hit = list.find(m => m && m.photoId === photoId);
                    if (hit) {
                        msg = hit;
                        realCharId = cid;
                        break;
                    }
                }
            }
            if (msg) break;
            await new Promise(r => setTimeout(r, 250));
        }
        if (!msg || !realCharId) return;

        // 自动触发前先核查本地底片库：若原图已存在则直接无损恢复，绝不重复调 API 覆写
        if (isAuto) {
            const existingImg = await resolvePhotoImageSrc(msg);
            if (existingImg) {
                msg.photoStatus = 'ready';
                msg.photoImgUrl = `[DB_REF]:photo_gen_img_${photoId}`;
                msg.photoError = '';
                persistChatAfterPhotoChange();
                refreshChatAndViewerForPhoto(realCharId, msg);
                return;
            }
        }

        state.generatingIds.add(photoId);
        msg.photoStatus = 'developing';
        msg.photoError = '';
        refreshChatAndViewerForPhoto(realCharId, msg);

        try {
            const composed = composePromptsForPhoto(realCharId, msg.photoMode, msg.photoPrompt, msg.photoDesc);
            msg.photoFinalPrompt = composed.prompt;
            msg.photoFinalNegativePrompt = composed.negativePrompt || '';

            const m = composed.meta || {};
            const proto = state.config.protocol || 'openai';
            const dualMergeNote = (proto !== 'chat_image' && m.sentCharRef && m.sentUserRef)
                ? '（单图协议已左右拼合双人参考图）'
                : '';
            msg.photoDebugMeta = [
                `MODE: ${composed.photoMode} | PROTOCOL: ${proto}`,
                `API PROMPT: 正面 ${m.usedApiPos ? '✓ 已应用' : '－未填'} | 负面 ${m.usedApiNeg ? '✓ 已应用' : '－未填'}`,
                `APPEARANCE: 角色外貌词 ${m.usedCharPrompt ? '✓ 已应用' : '✕ 未引用'} | 面具外貌词(${m.personaName}) ${m.usedUserPrompt ? '✓ 已应用' : '✕ 未引用'}`,
                `REF SENT: 角色参考图 ${m.sentCharRef ? '✓ 已附带' : '✕ 未附带'} | 面具参考图(${m.personaName}) ${m.sentUserRef ? '✓ 已附带' : '✕ 未附带'}${dualMergeNote}`
            ].join('\n');

            let rawResult = '';
            try {
                rawResult = await requestImageFromApi(composed);
            } catch (firstErr) {
                // 自动触发若遇瞬时限流或超时，错峰静默重试 1 次
                const retryable = isAuto && /(?:超时|Failed to fetch|NetworkError|429|502|503|504)/i.test(String(firstErr?.message || ''));
                if (!retryable) throw firstErr;
                await new Promise(r => setTimeout(r, 1800));
                rawResult = await requestImageFromApi(composed);
            }

            const persistedImg = await convertImageUrlToCompressedDataUrl(rawResult);
            if (!persistedImg) throw new Error('图片数据为空');

            const dbKey = `photo_gen_img_${photoId}`;
            await DossierDB.save(dbKey, persistedImg);
            runtimePhotoImgCache.set(photoId, persistedImg);
            registerPhotoInIndex(photoId, realCharId);

            msg.photoStatus = 'ready';
            msg.photoImgUrl = `[DB_REF]:${dbKey}`;
            msg.photoError = '';
            msg.photoAspect = state.config.aspectRatio || '3:4';
        } catch (err) {
            // 生图受阻时优雅降级为自拟拍立得，不丢画面描述
            msg.photoStatus = 'virtual';
            msg.photoError = err.message || '生图请求失败';
        } finally {
            state.generatingIds.delete(photoId);
            persistChatAfterPhotoChange();
            refreshChatAndViewerForPhoto(realCharId, msg);
        }
    }

    function refreshChatAndViewerForPhoto(charId, msg) {
        if (currentChatCharId === charId && document.getElementById('view-chat-chamber')?.classList.contains('active')) {
            if (typeof renderChatStream === 'function') {
                renderChatStream({ preserveScroll: true });
            }
        }
        if (state.viewingMsgRef && state.viewingMsgRef.photoId === msg.photoId &&
            document.getElementById('pg-polaroid-viewer-modal')?.classList.contains('active')) {
            renderPolaroidViewerModal(msg);
        }
    }

    // ================= 8. 拍立得消息卡片渲染（接入 DossierBus） =================
    function buildPolaroidCardHtml(msg) {
        const cid = currentChatCharId || '';
        const safeMid = escHtml(msg.id);
        const safeCid = escHtml(cid);
        const modeMeta = getPhotoModeMeta(msg.photoMode);
        const status = msg.photoStatus || 'virtual';
        const ratioKey = msg.photoAspect || state.config.aspectRatio || '3:4';
        const ratioClass = ratioKey === '1:1' ? 'ratio-1-1' : (ratioKey === '4:3' ? 'ratio-4-3' : '');
        const modeTag = modeMeta.chip;
        const caption = msg.photoCaption || modeMeta.fallbackCaption;
        const dateLabel = formatPolaroidDate(msg.timestamp);

        let frameInner = '';
        let hasRealImgClass = '';

        if (status === 'ready') {
            const cached = runtimePhotoImgCache.get(msg.photoId);
            if (cached) {
                hasRealImgClass = 'has-real-img';
                frameInner = `<img class="pg-polaroid-img" src="${cached}" alt="${escHtml(caption)}">`;
            } else {
                // 异步从 IndexedDB 唤醒原图填入，避免阻塞列表渲染
                frameInner = `
                    <div class="pg-developing-stage" id="pg-lazy-${escHtml(msg.photoId)}">
                        <div class="pg-dev-spinner"></div>
                        <span class="pg-virtual-label">LOADING // 显影读取</span>
                    </div>`;
                resolvePhotoImageSrc(msg).then(src => {
                    if (!src) return;
                    const slot = document.getElementById(`pg-lazy-${msg.photoId}`);
                    if (slot && slot.parentNode) {
                        slot.parentNode.classList.add('has-real-img');
                        slot.outerHTML = `<img class="pg-polaroid-img" src="${src}" alt="${escHtml(caption)}">`;
                    }
                });
            }
        } else if (status === 'developing') {
            const isRunning = state.generatingIds.has(msg.photoId);
            const createdAt = getPhotoCreatedAt(msg);
            const isCurrentSessionPhoto = createdAt > 0 && createdAt >= (SESSION_BOOT_TS - 5000);
            const ageMs = createdAt > 0 ? Math.max(0, Date.now() - createdAt) : Infinity;

            if (isRunning) {
                frameInner = `
                    <div class="pg-developing-stage">
                        <div class="pg-dev-spinner"></div>
                        <span class="pg-virtual-label">DEVELOPING // 正在显影</span>
                    </div>`;
            } else if (!isCurrentSessionPhoto) {
                // 重开页面遇到的历史 developing 卡片：严禁自动调 API，仅从本地底片库尝试无损找回原图
                const cached = runtimePhotoImgCache.get(msg.photoId);
                if (cached) {
                    msg.photoStatus = 'ready';
                    msg.photoImgUrl = `[DB_REF]:photo_gen_img_${msg.photoId}`;
                    hasRealImgClass = 'has-real-img';
                    frameInner = `<img class="pg-polaroid-img" src="${cached}" alt="${escHtml(caption)}">`;
                } else {
                    const slotId = `pg-recover-${escHtml(msg.photoId)}`;
                    frameInner = `
                        <div class="pg-developing-stage" id="${slotId}">
                            <div class="pg-dev-spinner"></div>
                            <span class="pg-virtual-label">LOADING // 读取底片</span>
                        </div>`;
                    resolvePhotoImageSrc(msg).then(src => {
                        const slot = document.getElementById(slotId);
                        if (src) {
                            msg.photoStatus = 'ready';
                            msg.photoImgUrl = `[DB_REF]:photo_gen_img_${msg.photoId}`;
                            msg.photoError = '';
                            persistChatAfterPhotoChange();
                            if (slot && slot.parentNode) {
                                slot.parentNode.classList.add('has-real-img');
                                const metaSpan = slot.closest('.pg-polaroid-card')?.querySelector('.pg-polaroid-meta span:first-child');
                                if (metaSpan) metaSpan.textContent = 'POLAROID';
                                slot.outerHTML = `<img class="pg-polaroid-img" src="${src}" alt="${escHtml(caption)}">`;
                            }
                        } else if (slot && slot.parentNode) {
                            slot.outerHTML = `
                                <div class="pg-virtual-stage">
                                    <div class="pg-shutter-ring">
                                        <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                                    </div>
                                    <span class="pg-virtual-label">INTERRUPTED // 显影中断</span>
                                    <span class="pg-virtual-tap">轻触卡片重新显影 ↗</span>
                                </div>`;
                        }
                    });
                }
            } else {
                // 仅限本次会话刚收到的新拍立得，才允许兜底自动触发一次显影
                if (msg.photoId && !autoTriggeredIds.has(msg.photoId) && hasConfiguredImageApi() && ageMs < 30000) {
                    autoTriggeredIds.add(msg.photoId);
                    setTimeout(() => {
                        developPhotoMessageInBackground(msg.photoId, cid, true);
                    }, 700);
                }

                const isStuck = !autoTriggeredIds.has(msg.photoId) && ageMs > 15000;
                frameInner = isStuck
                    ? `
                        <div class="pg-virtual-stage">
                            <div class="pg-shutter-ring">
                                <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                            </div>
                            <span class="pg-virtual-label">INTERRUPTED // 显影中断</span>
                            <span class="pg-virtual-tap">轻触卡片重新显影 ↗</span>
                        </div>`
                    : `
                        <div class="pg-developing-stage">
                            <div class="pg-dev-spinner"></div>
                            <span class="pg-virtual-label">DEVELOPING // 正在显影</span>
                        </div>`;
            }
        } else {
            frameInner = `
                <div class="pg-virtual-stage">
                    <div class="pg-shutter-ring">
                        <svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                    </div>
                    <span class="pg-virtual-label">${modeMeta.cardLabel}</span>
                    <div class="pg-virtual-excerpt">${escHtml(msg.photoDesc || '照片定格了此刻画面')}</div>
                    <span class="pg-virtual-tap">轻触展阅画面 ↗</span>
                </div>`;
        }

        return `
            <div class="pg-polaroid-card" onclick="DossierPhotoGen.openViewer('${safeCid}', '${safeMid}', event)">
                <div class="pg-polaroid-frame ${ratioClass} ${hasRealImgClass}">
                    <span class="pg-corner tl"></span>
                    <span class="pg-corner tr"></span>
                    <span class="pg-corner bl"></span>
                    <span class="pg-corner br"></span>
                    <span class="pg-mode-chip">${modeTag}</span>
                    ${frameInner}
                </div>
                <div class="pg-polaroid-foot">
                    <div class="pg-polaroid-caption">${escHtml(caption)}</div>
                    <div class="pg-polaroid-meta">
                        <span>${status === 'ready' ? 'POLAROID' : (status === 'developing' ? 'DEVELOPING' : 'SNAPSHOT')}</span>
                        <span>${escHtml(dateLabel)}</span>
                    </div>
                </div>
            </div>
        `;
    }

    // ================= 9. 注册进 DossierBus（提示词注入 + 标签解析 + 卡片渲染 + 清理） =================
    function registerWithDossierBus() {
        if (!window.DossierBus) return;

        // 9.1 提示词注入：精准区分 拍自己(self) / 拍对方(user) / 双人合照(couple) / 风景他物(scene)
        window.DossierBus.registerPromptHook(({ targetCharId, isGroup, sysText }) => {
            if (isGroup || !targetCharId) return '';
            // 仅在正式单聊和主动寻访时注入
            if (!sysText.includes('【发信模式与特殊交互指令】') && !sysText.includes('【自主寻访决策任务】')) {
                return '';
            }
            const pref = getCharPhotoPref(targetCharId);
            if (!pref.enabled) return '';

            const cVis = getCharVisual(targetCharId);
            const uVis = getEffectivePersonaVisualForChar(targetCharId);
            const isMultiRefProto = state.config.protocol === 'chat_image';
            const hasCharLock = Boolean(cVis.appearancePrompt || (isMultiRefProto && state.config.sendRefImage && cVis.refImage));
            const hasUserLock = Boolean(uVis.appearancePrompt || (isMultiRefProto && state.config.sendRefImage && uVis.refImage));

            const selfPromptRule = hasCharLock
                ? '英文生图提示词（只写本次动作、表情、服饰、构图与光线，无需重复你的基础外貌）'
                : '英文生图提示词（务必先依据你的人设写清性别、年龄感、发色发型、瞳色与显著五官特征，再写本次动作、表情、服饰、构图与光线）';

            const userPromptRule = hasUserLock
                ? '英文生图提示词（只写对方此刻的动作、神态、服饰、构图与光线，无需重复对方基础外貌）'
                : '英文生图提示词（务必先依据对方身份面具写清其性别、年龄感、发色发型与气质，再写动作、神态、服饰、构图与光线）';

            const couplePromptRule = (hasCharLock && hasUserLock)
                ? '英文生图提示词（必须明确用 Person 1 指代你自己、Person 2 指代对方，分别写清两人的站位、互动、表情与穿搭，再写构图与光线）'
                : '英文生图提示词（必须用 Person 1 指代你自己、Person 2 指代对方；未锁定外貌的一方请依人设/面具补齐性别、发色与气质，分别写清两人站位、互动、穿搭与光线）';

            const freqHintMap = {
                ask: '仅当对方明确向你要照片/让你拍照，或当前氛围非常适合分享眼前景象时，再自然拍一张发送（平时切勿每轮强行发图）。',
                low: '日常聊天中偶尔可以随手拍一张分享（约 15% 概率）；若对方主动要照片则自然响应。',
                medium: '你比较喜欢用照片分享日常，合适的话题下可以自然发一张拍立得（约 35% 概率）；对方要照片时更会积极拍给对方。',
                high: '你非常热衷于拍照记录生活并分享给对方（约 60% 概率穿插发照）。'
            };

            return `【拍照与发照片能力（像真人聊天一样自然发拍立得照片）】：
- 你随时可以拿起手机拍照或翻出相册发给对方（自拍、拍对方、你们的合照、眼前的风景、食物、街景或宠物）。
- 频率把握：${freqHintMap[pref.freq] || freqHintMap.ask}
- 穿插节奏（非常重要）：切勿机械地总把照片放在整轮回复的最后一条！请像真人聊天一样，根据说话语气把照片作为独立气泡（用 ||| 分隔）自然插在最契合的节点——可以先直接甩图再开口解释、也可以聊到一半发图再接着点评、或者说完铺垫顺手递图，单轮最多发 1 张。
- 凡涉及对方本人入镜（哪怕只是侧脸、半身或合影）务必严格选用 user 或 couple，切勿误用 scene：
  1) 仅【你自己出镜】（自拍、他拍、你的单人照）：
     [PHOTO:self|中文画面详述（30~80字）|${selfPromptRule}|极简题签（4~10字）]
  2) 仅【对方/主人出镜】（你帮对方拍的照片、偷拍对方的单人照、相册里存的对方照片）：
     [PHOTO:user|中文画面详述（30~80字）|${userPromptRule}|极简题签（4~10字）]
  3) 【你与对方双人同框】（双人合照、自拍合影、一起出镜）：
     [PHOTO:couple|中文画面详述（30~80字）|${couplePromptRule}|极简题签（4~10字）]
  4) 【纯风景或静物】（画面中不含你也不含对方，如咖啡、雨夜、街景、宠物、礼物物品）：
     [PHOTO:scene|中文画面详述（30~80字）|英文生图提示词（只写风景或静物本身，切勿出现人物）|极简题签（4~10字）]
- 自然穿插示范（请灵活变换位置，不要千篇一律放末尾）：
  · 示范A（先发图，再自然开口）：[PHOTO:self|靠在落地窗边的暗色沙发上微微偏头看镜头，袖口半挽，窗外暮色冷光落在肩侧，神色淡然带着一点笑意。|leaning on dark sofa by floor-to-ceiling window, slight head tilt looking at camera, rolled-up sleeves, cool dusk light, candid smartphone selfie|窗边暮色] ||| 刚靠下来歇口气 ||| 你那边现在忙完了吗
  · 示范B（插在对话中间，发完图继续聊）：翻相册刚好划到上次那张 ||| [PHOTO:user|午后咖啡馆靠窗的木桌旁，你微微低头搅拌冰拿铁，柔和斜阳落在发梢与浅色针织袖口上，神情安静放松。|sitting by cafe window at wooden table, looking down gently stirring iced latte, soft afternoon sunlight on hair and light knit sleeve, candid portrait photography|午后侧影] ||| 那天光线落你肩上挺好看的，就顺手留下来了
  · 示范C（聊到一半递合照再补一句）：对了，那天在天台拍的还在我手机里 ||| [PHOTO:couple|傍晚天台微风吹过，两人肩并肩对着手机镜头轻轻偏头，身后是渐暗的城市天际线与柔白晚霞。|Person 1 holding smartphone taking a candid selfie with Person 2 standing shoulder to shoulder on rooftop at dusk, Person 1 in dark coat smiling subtly, Person 2 tilting head slightly in light knitwear, soft twilight city skyline behind, natural film look|天台暮风] ||| 风把头发都吹乱了，但看着还挺顺眼的`;
        });

        // 9.2 标签解析器：高容错解析 self / user / couple / scene
        window.DossierBus.registerReplyTag(['PHOTO', '照片', '拍照', '图片'], {
            onParse(inner) {
                const rawParts = String(inner || '').split(/[|｜]/).map(s => s.trim());
                if (rawParts.length === 0 || !rawParts.join('')) return null;

                let mode = '';
                let desc = '';
                let prompt = '';
                let caption = '';

                const firstLower = (rawParts[0] || '').toLowerCase();
                const isExplicitSelf = /^(?:self|portrait|me|char|自拍|本人|人像|人物)$/.test(firstLower);
                const isExplicitUser = /^(?:user|you|partner|master|persona|拍你|你的照片|偷拍|对方|主人|面具)$/.test(firstLower);
                const isExplicitCouple = /^(?:couple|both|together|duo|合照|合影|双人|同框)$/.test(firstLower);
                const isExplicitScene = /^(?:scene|scenery|view|object|item|food|pet|still|风景|景物|静物|物品|环境|他物|其他)$/.test(firstLower);

                if (isExplicitSelf || isExplicitUser || isExplicitCouple || isExplicitScene) {
                    mode = isExplicitSelf ? 'self' : (isExplicitUser ? 'user' : (isExplicitCouple ? 'couple' : 'scene'));
                    desc = rawParts[1] || '';
                    prompt = rawParts[2] || '';
                    caption = rawParts[3] || '';
                } else {
                    desc = rawParts[0] || '';
                    prompt = rawParts[1] || '';
                    caption = rawParts[2] || '';
                    if (/(?:合照|合影|我们俩|同框)/.test(desc)) mode = 'couple';
                    else if (/(?:偷拍你|拍下的你|镜头里的你|你靠在|你坐在|你低头)/.test(desc)) mode = 'user';
                    else if (/(?:自拍|镜子里|看镜头|对着镜头|我穿着|露脸|半身照)/.test(desc)) mode = 'self';
                    else mode = 'scene';
                }

                // 智能纠偏：仅在明确指向“你我合照/拍你”时纠偏，严防纯风景/物品因出现路人或“双人套餐”等词被误拉人脸
                const combinedHint = `${desc} ${prompt}`;
                const explicitCoupleHit = /(?:合照|合影|双人照|双人自拍|同框|person 1[\s\S]*person 2|selfie together)/i.test(combinedHint);
                const softCoupleHit = /(?:我们俩|两个人|两人|肩并肩|靠在(?:你|我)肩|搂着(?:你|我)|和你一起|与你一起|two people|both people|couple|side by side|standing together|sitting together)/i.test(combinedHint);
                const explicitUserOnlyHit = /(?:偷拍你|拍下的你|镜头里的你|帮(?:你|对方)拍|你的单人照|你独处)/i.test(desc);

                if (mode === 'scene') {
                    // 明确标为 scene 时，只有强命中“合照/合影/同框”或“拍你”才纠偏，绝不因路人 two people 误判
                    if (explicitCoupleHit) mode = 'couple';
                    else if (explicitUserOnlyHit) mode = 'user';
                } else if (mode !== 'couple' && (explicitCoupleHit || softCoupleHit)) {
                    mode = 'couple';
                } else if (mode === 'self' && explicitUserOnlyHit && !/(?:我|自拍|一起|同框)/.test(desc)) {
                    mode = 'user';
                }

                if (!desc && !prompt) return null;
                if (!desc) desc = prompt;
                if (!caption) {
                    const cleanSnippet = desc.replace(/[，。！？、；：“”"'\s]+/g, ' ').trim();
                    caption = cleanSnippet.slice(0, 10) + (cleanSnippet.length > 10 ? '…' : '');
                }

                const modeMeta = getPhotoModeMeta(mode);
                const willUseApi = hasConfiguredImageApi();
                const photoId = 'pht_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

                return {
                    type: 'photo_card',
                    photoId,
                    photoCreatedAt: Date.now(),
                    photoMode: mode,
                    photoCaption: caption,
                    photoDesc: desc,
                    photoPrompt: prompt || desc,
                    photoAspect: state.config.aspectRatio || '3:4',
                    photoStatus: willUseApi ? 'developing' : 'virtual',
                    photoImgUrl: '',
                    photoError: '',
                    text: `[发了一张${modeMeta.textTag}照片 · ${caption}] ${desc}`
                };
            },

            async onDeliver(arg1, arg2) {
                const burst = (arg1 && typeof arg1 === 'object' && arg1.photoId)
                    ? arg1
                    : (arg1?.burst || arg1?.msg || (arg2 && typeof arg2 === 'object' && arg2.photoId ? arg2 : null));
                const resolvedCharId = (typeof arg2 === 'string' && arg2)
                    ? arg2
                    : (arg2?.charId || arg1?.charId || (typeof arg1 === 'string' ? arg1 : '') || (typeof currentChatCharId === 'string' ? currentChatCharId : ''));

                if (!burst || !burst.photoId) return;
                if (burst.photoStatus === 'developing' && hasConfiguredImageApi() && !autoTriggeredIds.has(burst.photoId)) {
                    autoTriggeredIds.add(burst.photoId);
                    setTimeout(() => {
                        developPhotoMessageInBackground(burst.photoId, resolvedCharId, true);
                    }, 700);
                }
            }
        });

        // 9.3 注册自定义卡片渲染、名录摘要、弹条摘要、长按引用
        window.DossierBus.registerMessageType('photo_card', {
            renderCard(msg) {
                return buildPolaroidCardHtml(msg);
            },
            previewText(msg) {
                return `[照片] ${msg.photoCaption || (msg.photoDesc || '').slice(0, 18)}`;
            },
            toastText(msg) {
                return `发来一张拍立得 · ${msg.photoCaption || (msg.photoDesc || '').slice(0, 18)}`;
            },
            quoteText(msg) {
                return `[照片：${msg.photoCaption || (msg.photoDesc || '').slice(0, 24)}]`;
            }
        });

        // 9.4 角色删除时自动清理其形象提示词、参考图、拍照偏好与名下所有拍立得底片
        window.DossierBus.registerCharCleanup(async (charId) => {
            let changedVis = false;
            let changedPref = false;
            let changedIdx = false;

            if (state.charVisuals[charId]) {
                delete state.charVisuals[charId];
                changedVis = true;
            }
            if (state.charPrefs[charId]) {
                delete state.charPrefs[charId];
                changedPref = true;
            }
            await DossierDB.delete(`photo_ref_${charId}`);

            // 收集该角色名下全部拍立得 photoId（索引 + 尚未清除的聊天数组双重兜底）
            const doomedPhotoIds = new Set();
            for (const [pid, ownerCid] of Object.entries(state.photoImgIndex || {})) {
                if (ownerCid === charId) doomedPhotoIds.add(pid);
            }
            if (typeof chatHistories === 'object' && chatHistories && Array.isArray(chatHistories[charId])) {
                for (const m of chatHistories[charId]) {
                    if (m && m.photoId) doomedPhotoIds.add(m.photoId);
                }
            }
            for (const pid of doomedPhotoIds) {
                await deletePhotoAsset(pid);
                changedIdx = true;
            }

            if (changedVis) await saveCharVisuals();
            if (changedPref) await saveCharPrefs();
            if (changedIdx) await savePhotoImgIndex();
            scheduleOrphanPhotoSweep();
        });
    }

    // ================= 10. 暴露给按钮的公共交互接口 =================
    window.DossierPhotoGen = {
        setApiModeUI,
        syncProtocolHint,
        refreshApiStatusPill,
        openViewer: openPolaroidViewer,
        closeViewer,
        pruneOrphanPhotos,

        toggleChatPhotoSwitchUI() {
            document.getElementById('pg-cfg-photo-switch')?.classList.toggle('active');
            refreshChatPhotoTipUI();
        },

        jumpToCharVisualEditor() {
            const cid = currentChatCharId;
            if (!cid) return;
            if (typeof closeChatSettings === 'function') closeChatSettings();
            if (typeof openCharacterEditor === 'function') {
                openCharacterEditor(cid);
                setTimeout(() => {
                    document.getElementById('pg-char-visual-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 140);
            }
        },

        onCharRefUrlInput(val) {
            const v = String(val || '').trim();
            if (v === LOCAL_REF_TOKEN) return;
            state.pendingRefData = '';
            updateCharRefThumbUI(v);
        },

        async handleCharRefUpload(e) {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try {
                const dataUrl = typeof compressImageToJpeg === 'function'
                    ? await compressImageToJpeg(file, 960, 0.86)
                    : await new Promise((res, rej) => {
                        const fr = new FileReader();
                        fr.onload = ev => res(ev.target.result);
                        fr.onerror = rej;
                        fr.readAsDataURL(file);
                    });
                state.pendingRefData = dataUrl;
                const urlInp = document.getElementById('pg-char-ref-url');
                if (urlInp) urlInp.value = LOCAL_REF_TOKEN;
                updateCharRefThumbUI(dataUrl);
            } catch (err) {
                alert('参考图载入受阻：' + err.message);
            }
        },

        clearCharRefInput() {
            state.pendingRefData = '';
            const urlInp = document.getElementById('pg-char-ref-url');
            if (urlInp) urlInp.value = '';
            updateCharRefThumbUI('');
        },

        onPersonaRefUrlInput(val) {
            const v = String(val || '').trim();
            if (v === LOCAL_REF_TOKEN) return;
            state.pendingPersonaRefData = '';
            updatePersonaRefThumbUI(v);
        },

        async handlePersonaRefUpload(e) {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try {
                const dataUrl = typeof compressImageToJpeg === 'function'
                    ? await compressImageToJpeg(file, 960, 0.86)
                    : await new Promise((res, rej) => {
                        const fr = new FileReader();
                        fr.onload = ev => res(ev.target.result);
                        fr.onerror = rej;
                        fr.readAsDataURL(file);
                    });
                state.pendingPersonaRefData = dataUrl;
                const urlInp = document.getElementById('pg-persona-ref-url');
                if (urlInp) urlInp.value = LOCAL_REF_TOKEN;
                updatePersonaRefThumbUI(dataUrl);
            } catch (err) {
                alert('参考图载入受阻：' + err.message);
            }
        },

        clearPersonaRefInput() {
            state.pendingPersonaRefData = '';
            const urlInp = document.getElementById('pg-persona-ref-url');
            if (urlInp) urlInp.value = '';
            updatePersonaRefThumbUI('');
        },

        toggleViewerPrompt() {
            const box = document.getElementById('pg-vw-prompt-box');
            if (!box) return;
            box.style.display = box.style.display === 'none' ? 'block' : 'none';
        },

        async downloadCurrentViewerImg() {
            if (!state.viewingMsgRef) return;
            const { charId, msgId } = state.viewingMsgRef;
            const msg = (chatHistories[charId] || []).find(m => m && m.id === msgId);
            if (!msg) return;
            const src = await resolvePhotoImageSrc(msg);
            if (!src) return;
            const a = document.createElement('a');
            a.href = src;
            a.download = `Dossier_Polaroid_${Date.now()}.jpg`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        },

        async retryDevelopViewingPhoto() {
            if (!state.viewingMsgRef) return;
            const { charId, photoId } = state.viewingMsgRef;
            if (!hasConfiguredImageApi()) {
                alert('请先在「个人中心 → 接口枢纽 → 映象」中填写生图 API，并切换到自动模式。');
                return;
            }
            await developPhotoMessageInBackground(photoId, charId);
        },

        openImagingApiConfig() {
            closeViewer();
            if (typeof openApiSubpage === 'function') {
                openApiSubpage();
                setTimeout(() => {
                    const btn = document.getElementById('api-tab-btn-img');
                    if (btn && typeof switchApiTab === 'function') switchApiTab('img', btn);
                }, 80);
            }
        },

        async testImageGeneration() {
            syncFormToPhotoConfig();
            if (!hasConfiguredImageApi()) {
                alert('请先填写生图接口地址与密钥，并确保未处于「始终自拟拍立得」模式。');
                return;
            }
            const btn = document.getElementById('btn-pg-test-gen');
            const oldText = btn ? btn.innerText : '';
            if (btn) { btn.disabled = true; btn.innerText = '正在测试显影...'; }
            try {
                const pos = state.config.positivePrompt ? `, ${state.config.positivePrompt}` : '';
                const imgUrl = await requestImageFromApi({
                    prompt: `a cup of iced coffee on a minimal white desk by a sunlit window, clean aesthetic photography${pos}`,
                    negativePrompt: state.config.negativePrompt || '',
                    refImage: ''
                });
                const readyUrl = await convertImageUrlToCompressedDataUrl(imgUrl);
                if (typeof window.openDossierImageLightboxByUrl === 'function') {
                    window.openDossierImageLightboxByUrl(readyUrl);
                } else {
                    alert('生图测试成功！接口连通无误。');
                }
            } catch (err) {
                alert(`「测试显影受阻」\n${err.message}`);
            } finally {
                if (btn) { btn.disabled = false; btn.innerText = oldText; }
            }
        }
    };

    // ================= 11. 启动初始化 =================
    (async function bootPhotoGenModule() {
        mountPhotoGenStyles();
        await hydratePhotoGenStorage();
        injectApiHubImagingTab();
        injectCharacterEditorVisualBlock();
        injectPersonaEditorVisualBlock();
        injectChatSettingsPhotoBlock();
        mountPolaroidViewerModal();
        registerWithDossierBus();
        hookChatPersistenceForGC();
    })();
})();
