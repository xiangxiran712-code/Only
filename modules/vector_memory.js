/* ================= 脉络 // VECTOR 向量化语义记忆独立模块 ================= */
(function installDossierVectorMemoryModule() {
    if (window.__dossierVectorMemoryInstalled) return;
    window.__dossierVectorMemoryInstalled = true;

    const VEC_API_DB_KEY = 'dossier_vector_api_config';
    const VEC_CHAR_DB_KEY = 'dossier_vector_char_configs';
    const LEGACY_VEC_CACHE_DB_KEY = 'dossier_vector_cache';
    const VEC_MANIFEST_DB_KEY = 'dossier_vector_cache_manifest';
    const VEC_CHAR_CACHE_PREFIX = 'dossier_vector_cache::';
    const VEC_API_LS_KEY = 'dossier_vector_api_config';
    const VEC_CHAR_LS_KEY = 'dossier_vector_char_configs';

    const DEFAULT_VEC_API = {
        provider: 'siliconflow',
        baseUrl: 'https://api.siliconflow.cn/v1/embeddings',
        apiKey: '',
        reuseKeySource: 'none', // 'none' | 'llm' | 'asr'
        model: 'BAAI/bge-m3'
    };

    const DEFAULT_CHAR_VEC_CFG = {
        enabled: false,
        topK: 5,
        quoteCount: 4,
        threshold: 0.38
    };

    const VEC_PROVIDER_PRESETS = {
        siliconflow: {
            baseUrl: 'https://api.siliconflow.cn/v1/embeddings',
            model: 'BAAI/bge-m3'
        },
        openai: {
            baseUrl: 'https://api.openai.com/v1/embeddings',
            model: 'text-embedding-3-small'
        },
        custom: {
            baseUrl: '',
            model: ''
        }
    };

    let vecApiCfg = { ...DEFAULT_VEC_API };
    let charVecCfgs = {};            // charId -> { enabled, topK, quoteCount, threshold }
    let vectorManifest = {};         // charId -> { count, bytes, updatedAt }
    const charCaches = new Map();    // charId -> { [memId]: { hash, model, q8: string[] } }
    const charLoadPromises = new Map();
    const charSaveQueues = new Map();
    const charSyncInFlight = new Map();
    const charSyncProgressHooks = new Map(); // charId -> Set<fn>
    const b64DecodeCache = new Map();        // b64 -> Int8Array（热解码缓存）
    let manifestSaveQueue = Promise.resolve();
    let panelExpanded = false;
    let testBoxOpen = false;
    let isSyncingIndex = false;

    // 捕获初始 fetch 供 /embeddings 直连，避免经过后续插件拦截链
    const directEmbeddingFetch = window.fetch.bind(window);
    // 10 秒同查询结果去重缓存，避免大模型 400/思考重试时重复调用向量接口
    const recentQueryResultCache = new Map();

    // 记录刚刚由 buildActiveMemoryPrompt 生成的文本，供 fetch 层毫秒级精准定位替换
    const recentMemBuildTrace = new Map(); // charId -> { text, ts }

    function escVecHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // ================= 1. 注入极简线条 / ins 磨砂样式（含深色壁纸与暗夜适配） =================
    function mountVectorStyles() {
        if (document.getElementById('dossier-vector-memory-style')) return;
        const style = document.createElement('style');
        style.id = 'dossier-vector-memory-style';
        style.textContent = `
            .vec-mem-panel {
                flex-shrink: 0;
                background: rgba(255, 255, 255, 0.36);
                backdrop-filter: blur(18px) saturate(145%);
                -webkit-backdrop-filter: blur(18px) saturate(145%);
                border: 1px solid rgba(255, 255, 255, 0.68);
                border-radius: 12px;
                padding: 9px 12px;
                display: flex;
                flex-direction: column;
                gap: 0;
                box-sizing: border-box;
                transition: background 0.22s ease, border-color 0.22s ease;
            }
            .vec-mem-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
            }
            .vec-mem-head-left {
                flex: 1;
                min-width: 0;
                display: flex;
                flex-direction: column;
                gap: 2px;
                cursor: pointer;
                user-select: none;
            }
            .vec-mem-title-row {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .vec-mem-title {
                font-family: var(--font-sans);
                font-size: 9px;
                font-weight: 700;
                letter-spacing: 0.8px;
                color: var(--ink);
            }
            .vec-mem-fold-tag {
                font-family: var(--font-typewriter);
                font-size: 7px;
                color: var(--ink-muted);
                opacity: 0.82;
            }
            .vec-mem-summary {
                font-family: var(--font-typewriter);
                font-size: 7px;
                color: var(--ink-muted);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .vec-mem-body {
                display: none;
                flex-direction: column;
                gap: 9px;
                margin-top: 9px;
                padding-top: 9px;
                border-top: 1px dashed rgba(0, 0, 0, 0.08);
            }
            .vec-mem-body.open {
                display: flex;
            }

            .vec-param-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 8px;
            }
            .vec-param-box {
                display: flex;
                flex-direction: column;
                gap: 4px;
                padding: 7px 9px;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.44);
                border: 1px solid rgba(255, 255, 255, 0.72);
            }
            .vec-param-label {
                font-family: var(--font-sans);
                font-size: 7.5px;
                font-weight: 600;
                letter-spacing: 0.4px;
                color: var(--ink-muted);
            }
            .vec-param-ctrl {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
            }
            .vec-num-input {
                width: 48px;
                font-family: var(--font-typewriter);
                font-size: 10.5px;
                font-weight: 700;
                text-align: center;
                padding: 3px 4px;
                border-radius: 5px;
                border: 1px solid rgba(0, 0, 0, 0.10);
                background: rgba(255, 255, 255, 0.72);
                color: var(--ink);
                outline: none;
            }
            .vec-step-btn {
                width: 22px;
                height: 22px;
                border-radius: 50%;
                border: 1px solid rgba(0, 0, 0, 0.12);
                background: rgba(255, 255, 255, 0.65);
                color: var(--ink);
                font-size: 11px;
                line-height: 1;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                padding: 0;
            }
            .vec-step-btn:hover {
                background: #ffffff;
                border-color: var(--ink);
            }

            .vec-thresh-box {
                display: flex;
                flex-direction: column;
                gap: 5px;
                padding: 7px 9px;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.44);
                border: 1px solid rgba(255, 255, 255, 0.72);
            }
            .vec-thresh-head {
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            .vec-thresh-val {
                font-family: var(--font-typewriter);
                font-size: 9.5px;
                font-weight: 700;
                color: var(--ink);
            }

            .vec-foot-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                flex-wrap: wrap;
            }
            .vec-index-stat {
                font-family: var(--font-typewriter);
                font-size: 7.2px;
                color: var(--ink-muted);
            }
            .vec-foot-btns {
                display: flex;
                align-items: center;
                gap: 5px;
            }
            .vec-mini-pill {
                padding: 3px 9px;
                border-radius: 12px;
                border: 1px solid rgba(26, 26, 26, 0.16);
                background: rgba(255, 255, 255, 0.62);
                color: var(--ink);
                font-family: var(--font-sans);
                font-size: 7.5px;
                font-weight: 600;
                letter-spacing: 0.4px;
                cursor: pointer;
                transition: background 0.18s ease, border-color 0.18s ease;
            }
            .vec-mini-pill:hover {
                background: #ffffff;
                border-color: var(--ink);
            }
            .vec-mini-pill:disabled {
                opacity: 0.48;
                cursor: not-allowed;
            }

            .vec-test-box {
                display: none;
                flex-direction: column;
                gap: 6px;
                padding-top: 7px;
                border-top: 1px dashed rgba(0, 0, 0, 0.08);
            }
            .vec-test-box.open {
                display: flex;
            }
            .vec-test-row {
                display: flex;
                gap: 6px;
            }
            .vec-test-input {
                flex: 1;
                min-width: 0;
                font-family: var(--font-typewriter);
                font-size: 8.5px;
                padding: 5px 9px;
                border-radius: 6px;
                border: 1px solid rgba(0, 0, 0, 0.10);
                background: rgba(255, 255, 255, 0.72);
                color: var(--ink);
                outline: none;
            }
            .vec-test-results {
                display: flex;
                flex-direction: column;
                gap: 4px;
                max-height: 112px;
                overflow-y: auto;
                scrollbar-width: none;
            }
            .vec-test-results::-webkit-scrollbar { display: none; }
            .vec-test-hit {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                padding: 4px 8px;
                border-radius: 6px;
                background: rgba(255, 255, 255, 0.56);
                border: 1px solid rgba(0, 0, 0, 0.06);
                font-family: var(--font-typewriter);
                font-size: 7.5px;
                color: var(--ink);
            }
            .vec-test-hit.is-below {
                opacity: 0.48;
                border-style: dashed;
            }
            .vec-score-tag {
                font-weight: 700;
                flex-shrink: 0;
            }

            /* 记忆卡片处于向量接管时的极简标识 */
            .vec-takeover-pill {
                font-family: var(--font-sans);
                font-size: 6.5px;
                font-weight: 600;
                letter-spacing: 0.4px;
                padding: 0.5px 5px;
                border-radius: 8px;
                border: 0.8px solid rgba(26, 26, 26, 0.22);
                color: var(--ink);
                opacity: 0.78;
                flex-shrink: 0;
            }

            /* 接口枢纽 · 4 页签排版微调 */
            #view-subpage-api .msg-subnav-btn {
                font-size: 7.5px;
                letter-spacing: 0.4px;
                padding: 5px 2px;
            }

            /* 深色全局壁纸自动适配（识海拾遗页） */
            body.is-dark-backdrop #view-memories .vec-mem-panel {
                background: rgba(20, 22, 28, 0.46);
                border-color: rgba(255, 255, 255, 0.20);
            }
            body.is-dark-backdrop #view-memories .vec-mem-body,
            body.is-dark-backdrop #view-memories .vec-test-box {
                border-top-color: rgba(255, 255, 255, 0.14);
            }
            body.is-dark-backdrop #view-memories .vec-param-box,
            body.is-dark-backdrop #view-memories .vec-thresh-box,
            body.is-dark-backdrop #view-memories .vec-test-hit {
                background: rgba(255, 255, 255, 0.07);
                border-color: rgba(255, 255, 255, 0.14);
            }
            body.is-dark-backdrop #view-memories .vec-num-input,
            body.is-dark-backdrop #view-memories .vec-test-input {
                background: rgba(255, 255, 255, 0.10);
                border-color: rgba(255, 255, 255, 0.22);
                color: var(--ink);
            }
            body.is-dark-backdrop #view-memories .vec-step-btn,
            body.is-dark-backdrop #view-memories .vec-mini-pill {
                background: rgba(255, 255, 255, 0.10);
                border-color: rgba(255, 255, 255, 0.24);
                color: var(--ink);
            }
            body.is-dark-backdrop #view-memories .vec-takeover-pill {
                border-color: rgba(243, 241, 236, 0.36);
            }
            body.is-dark-backdrop #view-memories .api-slider {
                background: rgba(255, 255, 255, 0.22);
            }
            body.is-dark-backdrop #view-memories .api-slider::-webkit-slider-thumb {
                background: #f3f1ec;
            }
        `;
        document.head.appendChild(style);
    }

    // ================= 2. 持久化读写（IndexedDB + localStorage 同步镜像，自动纳入溯影备份） =================
    function loadSyncMirror() {
        try {
            const rawApi = localStorage.getItem(VEC_API_LS_KEY);
            if (rawApi) vecApiCfg = { ...DEFAULT_VEC_API, ...JSON.parse(rawApi) };
        } catch (e) {}
        try {
            const rawChars = localStorage.getItem(VEC_CHAR_LS_KEY);
            if (rawChars) charVecCfgs = JSON.parse(rawChars) || {};
        } catch (e) {}
    }

    async function saveVecApiConfig() {
        try { localStorage.setItem(VEC_API_LS_KEY, JSON.stringify(vecApiCfg)); } catch (e) {}
        if (typeof DossierDB !== 'undefined' && DossierDB.save) {
            await DossierDB.save(VEC_API_DB_KEY, vecApiCfg);
        }
    }

    async function saveCharVecConfigs() {
        try { localStorage.setItem(VEC_CHAR_LS_KEY, JSON.stringify(charVecCfgs)); } catch (e) {}
        if (typeof DossierDB !== 'undefined' && DossierDB.save) {
            await DossierDB.save(VEC_CHAR_DB_KEY, charVecCfgs);
        }
    }

    function getCharCacheDbKey(charId) {
        return `${VEC_CHAR_CACHE_PREFIX}${charId}`;
    }

    function formatVecBytes(bytes) {
        const b = Math.max(0, Number(bytes) || 0);
        if (b < 1024) return `${b} B`;
        if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
        return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    }

    // Int8 峰值归一化量化 + Base64 紧凑编码（体积缩小约 93%，余弦精度误差 < 0.001）
    function quantizeVectorToBase64(vec) {
        if (!Array.isArray(vec) || vec.length === 0) return '';
        let maxAbs = 0;
        for (let i = 0; i < vec.length; i++) {
            const a = Math.abs(vec[i]);
            if (a > maxAbs) maxAbs = a;
        }
        const q = new Int8Array(vec.length);
        if (maxAbs > 1e-12) {
            const scale = 127 / maxAbs;
            for (let i = 0; i < vec.length; i++) {
                const v = Math.round(vec[i] * scale);
                q[i] = v > 127 ? 127 : (v < -127 ? -127 : v);
            }
        }
        const bytes = new Uint8Array(q.buffer);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) {
            bin += String.fromCharCode(bytes[i]);
        }
        return btoa(bin);
    }

    function decodeBase64ToInt8(b64) {
        if (typeof b64 !== 'string' || !b64) return null;
        if (b64DecodeCache.has(b64)) return b64DecodeCache.get(b64);
        try {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) {
                bytes[i] = bin.charCodeAt(i);
            }
            const arr = new Int8Array(bytes.buffer);
            if (b64DecodeCache.size > 4000) b64DecodeCache.clear();
            b64DecodeCache.set(b64, arr);
            return arr;
        } catch (e) {
            return null;
        }
    }

    // 兼容旧版未压缩数组，无损转为紧凑 q8 结构
    function compactCacheEntry(raw) {
        if (!raw || typeof raw !== 'object') return null;
        if (Array.isArray(raw.q8) && raw.q8.length > 0) {
            return { hash: raw.hash, model: raw.model, q8: raw.q8 };
        }
        const rawVecs = Array.isArray(raw.vecs)
            ? raw.vecs
            : (Array.isArray(raw.vec) ? [raw.vec] : []);
        const q8 = rawVecs
            .filter(v => Array.isArray(v) && v.length > 0)
            .map(quantizeVectorToBase64)
            .filter(Boolean);
        if (q8.length === 0) return null;
        return { hash: raw.hash, model: raw.model, q8 };
    }

    function getDecodedEntryVecs(entry) {
        if (!entry) return [];
        if (Array.isArray(entry.q8)) {
            return entry.q8.map(decodeBase64ToInt8).filter(v => v && v.length > 0);
        }
        if (Array.isArray(entry.vecs)) return entry.vecs;
        return [];
    }

    function getVectorStorageSummary() {
        let totalCount = 0;
        let totalBytes = 0;
        Object.values(vectorManifest || {}).forEach(info => {
            if (!info || typeof info !== 'object') return;
            totalCount += Number(info.count) || 0;
            totalBytes += Number(info.bytes) || 0;
        });
        return { totalCount, totalBytes };
    }

    function saveVectorManifest() {
        manifestSaveQueue = manifestSaveQueue.then(async () => {
            if (typeof DossierDB !== 'undefined' && DossierDB.save) {
                await DossierDB.save(VEC_MANIFEST_DB_KEY, vectorManifest);
            }
        }).catch(() => {});
        return manifestSaveQueue;
    }

    // 按角色独立懒加载（聊谁读谁，避免启动时一口气载入全站向量）
    async function loadCharVectorCache(charId) {
        if (!charId) return {};
        if (charCaches.has(charId)) return charCaches.get(charId);
        if (charLoadPromises.has(charId)) return charLoadPromises.get(charId);

        const p = (async () => {
            let bucket = {};
            let needUpgradeSave = false;
            if (typeof DossierDB !== 'undefined' && DossierDB.get) {
                try {
                    await DossierDB.init();
                    let raw = await DossierDB.get(getCharCacheDbKey(charId));
                    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) {} }
                    if (raw && typeof raw === 'object') {
                        Object.entries(raw).forEach(([memId, entry]) => {
                            const compacted = compactCacheEntry(entry);
                            if (compacted) {
                                bucket[memId] = compacted;
                                if (!Array.isArray(entry.q8)) needUpgradeSave = true;
                            }
                        });
                    }
                } catch (e) {}
            }
            charCaches.set(charId, bucket);
            charLoadPromises.delete(charId);
            if (needUpgradeSave) {
                saveCharVectorCache(charId);
            } else {
                const cnt = Object.keys(bucket).length;
                if (cnt > 0 && !vectorManifest[charId]) {
                    const bytes = new Blob([JSON.stringify(bucket)]).size;
                    vectorManifest[charId] = { count: cnt, bytes, updatedAt: Date.now() };
                    saveVectorManifest();
                }
            }
            return bucket;
        })();

        charLoadPromises.set(charId, p);
        return p;
    }

    // 按角色独立串行落盘，改 1 条只写当前角色那一小份
    function saveCharVectorCache(charId) {
        if (!charId) return Promise.resolve();
        const prev = charSaveQueues.get(charId) || Promise.resolve();
        const next = prev.then(async () => {
            const bucket = charCaches.get(charId) || {};
            const keys = Object.keys(bucket);
            if (typeof DossierDB !== 'undefined') {
                if (keys.length === 0) {
                    if (DossierDB.delete) await DossierDB.delete(getCharCacheDbKey(charId));
                    delete vectorManifest[charId];
                } else if (DossierDB.save) {
                    await DossierDB.save(getCharCacheDbKey(charId), bucket);
                    const bytes = new Blob([JSON.stringify(bucket)]).size;
                    vectorManifest[charId] = { count: keys.length, bytes, updatedAt: Date.now() };
                }
                await saveVectorManifest();
            }
        }).catch(() => {});
        charSaveQueues.set(charId, next);
        return next;
    }

    async function deleteCharVectorCache(charId) {
        if (!charId) return;
        charCaches.delete(charId);
        charLoadPromises.delete(charId);
        delete vectorManifest[charId];
        if (typeof DossierDB !== 'undefined' && DossierDB.delete) {
            await DossierDB.delete(getCharCacheDbKey(charId));
        }
        await saveVectorManifest();
    }

    // 无损迁徙旧版全站单键缓存 -> 压缩为 Int8 并按角色分键存放（零 API 消耗）
    async function migrateLegacyVectorCacheIfNeeded() {
        if (typeof DossierDB === 'undefined' || !DossierDB.get) return;
        try {
            let legacy = await DossierDB.get(LEGACY_VEC_CACHE_DB_KEY);
            if (typeof legacy === 'string') { try { legacy = JSON.parse(legacy); } catch (e) {} }
            if (!legacy || typeof legacy !== 'object') return;

            const grouped = {};
            Object.entries(legacy).forEach(([ck, entry]) => {
                const sep = ck.indexOf('::');
                if (sep <= 0) return;
                const cid = ck.slice(0, sep);
                const mid = ck.slice(sep + 2);
                const compacted = compactCacheEntry(entry);
                if (!compacted || !mid) return;
                if (!grouped[cid]) grouped[cid] = {};
                grouped[cid][mid] = compacted;
            });

            for (const [cid, newEntries] of Object.entries(grouped)) {
                const existing = await loadCharVectorCache(cid);
                const merged = { ...newEntries, ...existing };
                charCaches.set(cid, merged);
                await saveCharVectorCache(cid);
            }

            if (DossierDB.delete) {
                await DossierDB.delete(LEGACY_VEC_CACHE_DB_KEY);
            }
            // 释放非当前角色的常驻内存，恢复懒加载态
            const activeMemCid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
            Array.from(charCaches.keys()).forEach(cid => {
                if (cid !== activeMemCid) charCaches.delete(cid);
            });
        } catch (e) {}
    }

    async function hydrateVectorData() {
        loadSyncMirror();
        if (typeof DossierDB !== 'undefined' && DossierDB.init) {
            await DossierDB.init();
            try {
                let dbApi = await DossierDB.get(VEC_API_DB_KEY);
                if (typeof dbApi === 'string') { try { dbApi = JSON.parse(dbApi); } catch (e) {} }
                if (dbApi && typeof dbApi === 'object') {
                    vecApiCfg = { ...DEFAULT_VEC_API, ...dbApi };
                    try { localStorage.setItem(VEC_API_LS_KEY, JSON.stringify(vecApiCfg)); } catch (e) {}
                }

                let dbChars = await DossierDB.get(VEC_CHAR_DB_KEY);
                if (typeof dbChars === 'string') { try { dbChars = JSON.parse(dbChars); } catch (e) {} }
                if (dbChars && typeof dbChars === 'object') {
                    charVecCfgs = dbChars;
                    try { localStorage.setItem(VEC_CHAR_LS_KEY, JSON.stringify(charVecCfgs)); } catch (e) {}
                }

                let dbManifest = await DossierDB.get(VEC_MANIFEST_DB_KEY);
                if (typeof dbManifest === 'string') { try { dbManifest = JSON.parse(dbManifest); } catch (e) {} }
                if (dbManifest && typeof dbManifest === 'object') {
                    vectorManifest = dbManifest;
                }

                // 若存在旧版大键，静默压缩并拆分迁移
                await migrateLegacyVectorCacheIfNeeded();
            } catch (e) {}
        }
        populateVectorApiForm();
        refreshMemoryVectorPanelUI();
        decorateMemoryCardsForVectorState();
    }

    function getCharVecCfg(charId) {
        const raw = (charId && charVecCfgs[charId]) ? charVecCfgs[charId] : {};
        return {
            enabled: Boolean(raw.enabled),
            topK: Math.max(1, Math.min(30, parseInt(raw.topK, 10) || DEFAULT_CHAR_VEC_CFG.topK)),
            quoteCount: Math.max(1, Math.min(30, parseInt(raw.quoteCount, 10) || DEFAULT_CHAR_VEC_CFG.quoteCount)),
            threshold: Number.isFinite(Number(raw.threshold))
                ? Math.max(0, Math.min(0.95, Number(raw.threshold)))
                : DEFAULT_CHAR_VEC_CFG.threshold
        };
    }

    function updateCharVecCfg(charId, patch) {
        if (!charId) return;
        const cur = getCharVecCfg(charId);
        charVecCfgs[charId] = { ...cur, ...patch };
        saveCharVecConfigs();
    }

    // ================= 3. 向量化接口核心（OpenAI 兼容 /embeddings + 余弦相似度） =================
    function resolveEffectiveVectorApi() {
        const baseRaw = String(vecApiCfg.baseUrl || '').trim();
        let endpoint = baseRaw.replace(/\/+$/, '');
        if (endpoint && !/\/embeddings$/i.test(endpoint)) {
            endpoint = endpoint.replace(/\/(?:chat\/completions|models)$/i, '') + '/embeddings';
        }
        let key = String(vecApiCfg.apiKey || '').trim();
        if (!key && typeof appApiConfig !== 'undefined') {
            if (vecApiCfg.reuseKeySource === 'llm') {
                key = String(appApiConfig?.llm?.apiKey || '').trim();
            } else if (vecApiCfg.reuseKeySource === 'asr') {
                key = String(appApiConfig?.asr?.apiKey || '').trim();
            }
        }
        const model = String(vecApiCfg.model || '').trim();
        return { endpoint, apiKey: key, model };
    }

    async function requestEmbeddingsBatch(textList, timeoutMs = 25000) {
        const { endpoint, apiKey, model } = resolveEffectiveVectorApi();
        if (!endpoint || !apiKey || !model) {
            throw new Error('请先在「个人中心 → 接口枢纽 → 脉络 // VECTOR」填写完整端点、密钥与向量模型。');
        }
        const inputs = (textList || []).map(t => String(t || '').trim().slice(0, 6000) || ' ');
        if (inputs.length === 0) return [];

        const postOneBatch = async (batchArr) => {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timer = ctrl && timeoutMs > 0 ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
            try {
                const resp = await directEmbeddingFetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model: model,
                        input: batchArr.length === 1 ? batchArr[0] : batchArr
                    }),
                    signal: ctrl ? ctrl.signal : undefined
                });
                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => '');
                    throw new Error(`HTTP ${resp.status} ${errTxt.slice(0, 120)}`);
                }
                const data = await resp.json();
                if (data.error) {
                    throw new Error(data.error.message || JSON.stringify(data.error).slice(0, 120));
                }
                if (!Array.isArray(data.data) || data.data.length !== batchArr.length) {
                    throw new Error('接口未返回标准 embedding 数组');
                }
                const sorted = [...data.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
                return sorted.map(item => item.embedding);
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    throw new Error(`向量接口超时 (${Math.round(timeoutMs / 1000)}s)`);
                }
                throw err;
            } finally {
                if (timer) clearTimeout(timer);
            }
        };

        const allVectors = [];
        const CHUNK_SIZE = 16;
        for (let i = 0; i < inputs.length; i += CHUNK_SIZE) {
            const slice = inputs.slice(i, i + CHUNK_SIZE);
            try {
                const vecs = await postOneBatch(slice);
                allVectors.push(...vecs);
            } catch (batchErr) {
                // 兼容少数只接受单条字符串的中转端点，自动逐条降级重试
                if (slice.length > 1) {
                    for (const single of slice) {
                        const [v] = await postOneBatch([single]);
                        allVectors.push(v);
                    }
                } else {
                    throw batchErr;
                }
            }
        }
        return allVectors;
    }

    // 纯虚词/助词分隔表（仅拆语法虚词，绝不误拆实词与专有名词）
    const LEX_SPLIT_STOP_RE = /[的了是在我有你他她它咱您们吗呢吧啊呀哦嗯嘛啦呗哈嘿喂哇没不都就也还又很太真好最更才再只把被给让向往从到对跟和与及或而且但确若如这那哪谁啥么怎什个些着过地得\s\p{P}\p{S}]+/gu;

    // 兼容旧版浏览器不支持 \p{P} 的安全拆分器
    function splitLexicalSegments(rawStr) {
        const lower = String(rawStr || '').toLowerCase();
        try {
            return lower.split(LEX_SPLIT_STOP_RE).map(s => s.trim()).filter(Boolean);
        } catch (e) {
            return lower
                .replace(/[\s，。！？、；：“”‘’（）()【】\[\]{}<>《》\-—_.,!?;:'"~`|/\\]+/g, ' ')
                .split(/[的了是在我有你他她它咱您们吗呢吧啊呀哦嗯嘛啦呗哈嘿喂哇没不都就也还又很太真好最更才再只把被给让向往从到对跟和与及或而且但若如这那哪谁啥么怎什个些着过地得 ]+/)
                .map(s => s.trim())
                .filter(Boolean);
        }
    }

    // 提取干净的检索词项（保留精确短词、英文/数字词与中文双字切片）
    function extractSearchTerms(str) {
        const terms = new Set();
        const lower = String(str || '').toLowerCase();

        // 1. 英文与数字标识（长度 >= 2）
        const latinMatches = lower.match(/[a-z0-9]{2,}/g) || [];
        latinMatches.forEach(w => terms.add(w));

        // 2. 中文实词片段与二元切片
        const segs = splitLexicalSegments(lower);
        segs.forEach(seg => {
            const cjkRuns = seg.match(/[\u4e00-\u9fff]+/g) || [];
            cjkRuns.forEach(run => {
                if (run.length >= 2 && run.length <= 6) {
                    terms.add(run);
                }
                if (run.length >= 2) {
                    for (let i = 0; i < run.length - 1; i++) {
                        terms.add(run.slice(i, i + 2));
                    }
                }
            });
        });
        return Array.from(terms);
    }

    // 智能分片：短记忆保持精炼单段，长记忆按句切分为 ~150 字小段（附标题防丢语境，最高 8 片）
    function splitMemoryIntoChunks(mem) {
        const title = String(mem.title || '').trim();
        const kw = String(mem.keywords || '').trim();
        const content = String(mem.content || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
        const headPrefix = [title, kw ? `关键词：${kw}` : ''].filter(Boolean).join(' · ');

        if (!content) return [headPrefix || ' '];
        if (content.length <= 165) {
            return [headPrefix ? `${headPrefix}\n${content}` : content];
        }

        const sentences = content.match(/[^。！？!?\n；;]+[。！？!?\n；;]?/g) || [content];
        const rawChunks = [];
        let buf = '';

        for (let i = 0; i < sentences.length; i++) {
            const s = sentences[i].trim();
            if (!s) continue;
            if (buf && (buf.length + s.length) > 155) {
                rawChunks.push(buf);
                // 保留约 24 字尾部重叠，防止句子边界割裂上下文
                const tailOverlap = buf.length > 24 ? buf.slice(-24) : '';
                buf = tailOverlap + s;
            } else {
                buf += (buf ? ' ' : '') + s;
            }
            if (rawChunks.length >= 7) {
                const rest = sentences.slice(i + 1).join('').trim();
                if (rest) buf += ' ' + rest;
                break;
            }
        }
        if (buf.trim()) rawChunks.push(buf.trim());

        return rawChunks.slice(0, 8).map((chunk, idx) => {
            if (idx === 0 && headPrefix) return `${headPrefix}\n${chunk}`;
            return title ? `${title}\n${chunk}` : chunk;
        });
    }

    function computeMemoryHash(mem, modelName) {
        const raw = `v2||${modelName}||${mem.title || ''}||${mem.keywords || ''}||${mem.content || ''}`;
        let h = 5381;
        for (let i = 0; i < raw.length; i++) {
            h = ((h << 5) + h) ^ raw.charCodeAt(i);
        }
        return `${raw.length}_${(h >>> 0).toString(36)}`;
    }

    // 兼容 Array 与 Int8Array，零拷贝计算余弦相似度
    function cosineSimilarity(vecA, vecB) {
        if (!vecA || !vecB || !vecA.length || vecA.length !== vecB.length) {
            return -1;
        }
        let dot = 0, normA = 0, normB = 0;
        for (let i = 0; i < vecA.length; i++) {
            const a = vecA[i];
            const b = vecB[i];
            dot += a * b;
            normA += a * a;
            normB += b * b;
        }
        const denom = Math.sqrt(normA) * Math.sqrt(normB);
        return denom > 1e-10 ? (dot / denom) : 0;
    }

    function getEnabledMemoriesForChar(charId) {
        if (typeof loadMemoryVault === 'function') loadMemoryVault();
        const list = (typeof memoryVault === 'object' && Array.isArray(memoryVault[charId])) ? memoryVault[charId] : [];
        return list.filter(m => m && m.enabled !== false && (m.content || '').trim());
    }

    function isValidEntryForMemory(cached, mem, model) {
        if (!cached || cached.model !== model || cached.hash !== computeMemoryHash(mem, model)) return false;
        return (Array.isArray(cached.q8) && cached.q8.length > 0) || (Array.isArray(cached.vecs) && cached.vecs.length > 0);
    }

    function countIndexedForChar(charId) {
        const enabledList = getEnabledMemoriesForChar(charId);
        if (!charCaches.has(charId)) {
            const approx = Math.min(enabledList.length, Number(vectorManifest[charId]?.count) || 0);
            return { loaded: false, indexed: approx, total: enabledList.length };
        }
        const bucket = charCaches.get(charId) || {};
        const model = String(vecApiCfg.model || '').trim();
        let indexed = 0;
        enabledList.forEach(mem => {
            if (isValidEntryForMemory(bucket[mem.id], mem, model)) {
                indexed++;
            }
        });
        return { loaded: true, indexed, total: enabledList.length };
    }

    // 分批增量同步 + 断点续存（每算完 ≤16 片立刻量化落盘，断网不白算；支持同角色防并发重复请求）
    async function ensureCharMemoriesIndexed(charId, onProgress = null, timeoutMs = 25000, options = {}) {
        const enabledList = getEnabledMemoriesForChar(charId);
        const { model } = resolveEffectiveVectorApi();
        const charCache = await loadCharVectorCache(charId);

        // 清理已彻底删除的记忆（暂时关闭的记忆保留向量，重新开启免重算）
        const allCharMems = (typeof memoryVault === 'object' && Array.isArray(memoryVault[charId])) ? memoryVault[charId] : [];
        const validIds = new Set(allCharMems.filter(m => m && m.id).map(m => m.id));
        let cleanedDirty = false;
        Object.keys(charCache).forEach(mid => {
            if (!validIds.has(mid)) {
                delete charCache[mid];
                cleanedDirty = true;
            }
        });
        if (cleanedDirty) await saveCharVectorCache(charId);

        const missing = [];
        let alreadyIndexedCount = 0;
        enabledList.forEach(mem => {
            const hash = computeMemoryHash(mem, model);
            const cached = charCache[mem.id];
            if (isValidEntryForMemory(cached, mem, model)) {
                alreadyIndexedCount++;
            } else {
                missing.push({ mem, hash, chunks: splitMemoryIntoChunks(mem) });
            }
        });

        // 对话期防超时保护：未索引记忆过多时，后台静默分批补齐，绝不阻塞当前发消息
        const nonBlockingLimit = Number(options.nonBlockingThreshold) || 0;
        if (nonBlockingLimit > 0 && missing.length > nonBlockingLimit) {
            scheduleSilentAutoIndex(charId);
            return {
                enabledList,
                model,
                newlyIndexed: 0,
                indexedCount: alreadyIndexedCount,
                deferred: true
            };
        }

        if (missing.length === 0) {
            return { enabledList, model, newlyIndexed: 0, indexedCount: alreadyIndexedCount, deferred: false };
        }

        // 若同一角色正在同步，复用进行中的任务并挂载进度监听，杜绝重复扣费
        if (charSyncInFlight.has(charId)) {
            if (onProgress) {
                if (!charSyncProgressHooks.has(charId)) charSyncProgressHooks.set(charId, new Set());
                charSyncProgressHooks.get(charId).add(onProgress);
            }
            try {
                return await charSyncInFlight.get(charId);
            } finally {
                if (onProgress && charSyncProgressHooks.has(charId)) {
                    charSyncProgressHooks.get(charId).delete(onProgress);
                }
            }
        }

        const notifyProgress = (done, total) => {
            if (onProgress) { try { onProgress(done, total); } catch (e) {} }
            const hooks = charSyncProgressHooks.get(charId);
            if (hooks) hooks.forEach(fn => { try { fn(done, total); } catch (e) {} });
        };

        const runTask = (async () => {
            const MAX_CHUNKS_PER_COMMIT = 16;
            let doneMems = 0;
            let newlyIndexed = 0;
            let cursor = 0;

            notifyProgress(0, missing.length);

            while (cursor < missing.length) {
                const batchItems = [];
                const batchTexts = [];

                while (cursor < missing.length) {
                    const item = missing[cursor];
                    if (batchItems.length > 0 && (batchTexts.length + item.chunks.length) > MAX_CHUNKS_PER_COMMIT) {
                        break;
                    }
                    batchItems.push(item);
                    batchTexts.push(...item.chunks);
                    cursor++;
                    if (batchTexts.length >= MAX_CHUNKS_PER_COMMIT) break;
                }

                if (batchTexts.length === 0) break;
                const batchVecs = await requestEmbeddingsBatch(batchTexts, timeoutMs);

                let offset = 0;
                let batchDirty = false;
                batchItems.forEach(item => {
                    const slice = batchVecs
                        .slice(offset, offset + item.chunks.length)
                        .filter(v => Array.isArray(v) && v.length > 0);
                    offset += item.chunks.length;
                    if (slice.length > 0) {
                        const q8 = slice.map(quantizeVectorToBase64).filter(Boolean);
                        if (q8.length > 0) {
                            charCache[item.mem.id] = { hash: item.hash, model, q8 };
                            batchDirty = true;
                            newlyIndexed++;
                        }
                    }
                });

                doneMems += batchItems.length;
                // 每算完一小批立即落盘，断网/切后台绝不白算
                if (batchDirty) {
                    await saveCharVectorCache(charId);
                }
                notifyProgress(doneMems, missing.length);
            }

            return {
                enabledList,
                model,
                newlyIndexed,
                indexedCount: alreadyIndexedCount + newlyIndexed,
                deferred: false
            };
        })();

        charSyncInFlight.set(charId, runTask);
        try {
            return await runTask;
        } finally {
            charSyncInFlight.delete(charId);
            charSyncProgressHooks.delete(charId);
            populateVectorApiForm();
        }
    }

    // 计算字面精确匹配与 IDF 稀有词加权（最新一句高优 + 保底分母防闲聊误加分）
    function computeLexicalMatchForMemories(enabledList, cleanQuery, latestLine) {
        const N = enabledList.length;
        const stripPunct = (s) => String(s || '')
            .toLowerCase()
            .replace(/[\s，。！？、；：“”‘’（）()【】\[\]{}<>《》\-—_.,!?;:'"~`|/\\]+/g, '')
            .trim();

        const rawShort = stripPunct(latestLine || cleanQuery);
        const isShortExactQuery = rawShort.length >= 2 && rawShort.length <= 16;
        const isSingleCharQuery = rawShort.length === 1 && /[\u4e00-\u9fff]/.test(rawShort) && !/[的了是在我有你他她它这那吗呢吧啊]/.test(rawShort);

        const latestTermsList = extractSearchTerms(latestLine || cleanQuery);
        const latestTerms = new Set(latestTermsList);
        const allTerms = Array.from(new Set([...latestTermsList, ...extractSearchTerms(cleanQuery)]));

        const docs = enabledList.map(mem => ({
            head: `${mem.title || ''} ${mem.keywords || ''}`.toLowerCase(),
            body: String(mem.content || '').toLowerCase()
        }));

        const termWeights = allTerms.map(t => {
            let df = 0;
            for (let i = 0; i < N; i++) {
                if (docs[i].head.includes(t) || docs[i].body.includes(t)) df++;
            }
            if (df === 0) return { t, w: 0, isLatest: false };
            let idf = Math.log(1 + (N + 1) / (df + 0.5));
            if (N >= 4 && df / N > 0.65) idf *= 0.22; // 遍布全局的常见词降权，防乱加分
            const lenMul = t.length >= 3 ? 1.18 : 1.0;
            return { t, w: idf * lenMul, isLatest: latestTerms.has(t) };
        }).filter(x => x.w > 0);

        const matchedLatestW = termWeights.filter(x => x.isLatest).reduce((acc, x) => acc + x.w, 0);
        const matchedAllW = termWeights.reduce((acc, x) => acc + x.w, 0);

        // 用真实查询词数作保底分母，防止长闲聊中仅偶然撞中 1 个无关词就被拉成满分
        const latestDenom = Math.max(matchedLatestW, Math.min(Math.max(1, latestTermsList.length), 5) * 1.25);
        const allDenom = Math.max(matchedAllW, Math.min(Math.max(1, allTerms.length), 8) * 1.20);

        return docs.map(doc => {
            let exactHit = false;
            let lexScore = 0;

            if (isShortExactQuery) {
                if (doc.head.includes(rawShort)) {
                    exactHit = true;
                    lexScore = 1.0;
                } else if (doc.body.includes(rawShort)) {
                    exactHit = true;
                    lexScore = 0.90;
                }
            } else if (isSingleCharQuery) {
                if (doc.head.includes(rawShort)) { exactHit = true; lexScore = 0.65; }
                else if (doc.body.includes(rawShort)) { exactHit = true; lexScore = 0.50; }
            }

            if (termWeights.length > 0 && lexScore < 1.0) {
                let hitLatestW = 0;
                let hitAllW = 0;
                for (let i = 0; i < termWeights.length; i++) {
                    const { t, w, isLatest } = termWeights[i];
                    const mult = doc.head.includes(t) ? 1.25 : (doc.body.includes(t) ? 1.0 : 0);
                    if (mult > 0) {
                        hitAllW += w * mult;
                        if (isLatest) hitLatestW += w * mult;
                    }
                }
                const latestRatio = latestTermsList.length > 0 ? Math.min(1, hitLatestW / latestDenom) : 0;
                const allRatio = Math.min(1, hitAllW / allDenom);
                lexScore = Math.max(lexScore, latestRatio * 0.92, allRatio * 0.78);
            }

            return { lexScore, exactHit };
        });
    }

    // 核心混合检索：分片向量 MaxSim + 词面精确/IDF 加权 + 双路查询（自带 10 秒防重试缓存）
    async function queryVectorMemoriesForChar(charId, queryText, timeoutMs = 25000, skipMemoCache = false, options = {}) {
        const cfg = getCharVecCfg(charId);
        const { enabledList, model, indexedCount, deferred } = await ensureCharMemoriesIndexed(charId, null, timeoutMs, options);
        if (enabledList.length === 0) {
            return { recalled: [], allScored: [], cfg, indexedCount: 0, deferred: false };
        }

        const cleanQuery = String(queryText || '').trim();
        if (!cleanQuery) {
            const fallback = enabledList.slice(0, cfg.topK).map(mem => ({ mem, score: 1, semScore: 1, lexScore: 0, matchKind: '默认' }));
            return { recalled: fallback, allScored: fallback, cfg, indexedCount, deferred };
        }

        // 若该角色刚开启且尚未有任一记忆完成索引，直接返回让调用层安全过渡原规则，后台继续分批建索引
        if (deferred && indexedCount === 0) {
            return { recalled: [], allScored: [], cfg, indexedCount: 0, deferred: true };
        }

        const memoKey = `${charId}|${model}|${cfg.topK}|${cfg.threshold}|${enabledList.length}|${indexedCount}|${cleanQuery}`;
        if (!skipMemoCache && recentQueryResultCache.has(memoKey)) {
            const hit = recentQueryResultCache.get(memoKey);
            if (Date.now() - hit.ts < 10000) {
                return hit.result;
            }
            recentQueryResultCache.delete(memoKey);
        }

        // 多行对话时同时对「上下文窗口」与「最新一句」做单次批向量，防止前几句闲聊冲淡最新关键词
        const queryLines = cleanQuery.split('\n').map(l => l.trim()).filter(Boolean);
        const latestLine = queryLines[queryLines.length - 1] || cleanQuery;
        const queryInputs = (latestLine !== cleanQuery && latestLine.length >= 2)
            ? [cleanQuery, latestLine]
            : [cleanQuery];

        const qVecs = await requestEmbeddingsBatch(queryInputs, timeoutMs);
        const lexResults = computeLexicalMatchForMemories(enabledList, cleanQuery, latestLine);
        const charCache = await loadCharVectorCache(charId);

        const scored = enabledList.map((mem, idx) => {
            const cached = charCache[mem.id];
            let maxSem = -1;
            if (cached && cached.model === model) {
                const decodedVecs = getDecodedEntryVecs(cached);
                for (let qi = 0; qi < qVecs.length; qi++) {
                    const qv = qVecs[qi];
                    for (let ci = 0; ci < decodedVecs.length; ci++) {
                        const sim = cosineSimilarity(qv, decodedVecs[ci]);
                        if (sim > maxSem) maxSem = sim;
                    }
                }
            }
            const semClamped = Math.max(0, Math.min(1, maxSem));
            const { lexScore, exactHit } = lexResults[idx];

            // 混合打分：纯语义不受干扰；命中精确短词或稀有词时给予稳健提权
            const lexBoost = lexScore > 0
                ? Math.min(0.44, lexScore * 0.36 + (exactHit ? 0.08 : 0))
                : 0;
            const finalScore = Math.min(0.99, semClamped + lexBoost);

            let matchKind = '语义';
            if (lexScore >= 0.25 && semClamped >= cfg.threshold) matchKind = '词+义';
            else if (lexScore >= 0.25) matchKind = '词引';

            return { mem, score: finalScore, semScore: semClamped, lexScore, matchKind };
        }).sort((a, b) => b.score - a.score);

        const recalled = scored
            .filter(item => item.score >= cfg.threshold)
            .slice(0, cfg.topK);

        const result = { recalled, allScored: scored, cfg, indexedCount, deferred };
        if (recentQueryResultCache.size > 24) recentQueryResultCache.clear();
        recentQueryResultCache.set(memoKey, { ts: Date.now(), result });
        return result;
    }

    function formatRecalledMemoryLines(recalledList) {
        return (recalledList || [])
            .map(({ mem }) => `- [${mem.category || '记忆'} · ${mem.title}]: ${mem.content}`)
            .join('\n');
    }

    // ================= 4. 接口枢纽：注入第 4 页签「脉络 // VECTOR」 =================
    function mountVectorApiTabDOM() {
        const apiView = document.getElementById('view-subpage-api');
        if (!apiView || document.getElementById('api-panel-vector')) return;

        const navDock = apiView.querySelector('.msg-subnav-dock');
        if (navDock) {
            const vecTabBtn = document.createElement('button');
            vecTabBtn.type = 'button';
            vecTabBtn.className = 'msg-subnav-btn';
            vecTabBtn.id = 'api-tab-btn-vector';
            vecTabBtn.textContent = '脉络 // VECTOR';
            vecTabBtn.onclick = function() { switchApiTab('vector', this); };
            navDock.appendChild(vecTabBtn);
        }

        const asrPanel = document.getElementById('api-panel-asr');
        if (!asrPanel) return;

        const panel = document.createElement('div');
        panel.className = 'backdrop-setting-card';
        panel.id = 'api-panel-vector';
        panel.style.display = 'none';
        panel.innerHTML = `
            <div class="setting-section-title">VECTOR EMBEDDING // 向量化记忆模型 (OpenAI 兼容协议)</div>

            <div class="editor-field">
                <label class="editor-label">PROVIDER // 向量服务预设</label>
                <select class="api-select-box" id="cfg-vec-provider" onchange="onVectorProviderChange(this.value)">
                    <option value="siliconflow">SiliconFlow (硅基流动 · 免费 BAAI/bge-m3 推荐)</option>
                    <option value="openai">OpenAI (text-embedding-3-small)</option>
                    <option value="custom">自定义 OpenAI 兼容端点</option>
                </select>
            </div>

            <div class="editor-field">
                <label class="editor-label">EMBEDDING URL // 向量接口端点</label>
                <input type="text" class="editor-input" id="cfg-vec-url" placeholder="https://api.siliconflow.cn/v1/embeddings">
            </div>

            <div class="editor-field">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <label class="editor-label">API KEY // 向量通信密钥</label>
                    <select class="api-select-box" id="cfg-vec-reuse-key" style="padding:2px 6px; font-size:7.5px;" onchange="onVectorKeyReuseChange(this.value)">
                        <option value="none">独立填写密钥</option>
                        <option value="llm">留空时复用大模型密钥</option>
                        <option value="asr">留空时复用听觉密钥</option>
                    </select>
                </div>
                <input type="password" class="editor-input" id="cfg-vec-key" placeholder="sk-...（若右上已选复用，此处可留空）">
            </div>

            <div class="editor-field">
                <label class="editor-label">EMBEDDING MODEL // 向量模型标号</label>
                <input type="text" class="editor-input" id="cfg-vec-model" placeholder="BAAI/bge-m3 或 text-embedding-3-small">
                <div class="summary-quick-pills">
                    <button type="button" class="summary-pill-btn" onclick="applyQuickVectorModel('BAAI/bge-m3')">BAAI/bge-m3</button>
                    <button type="button" class="summary-pill-btn" onclick="applyQuickVectorModel('Qwen/Qwen3-Embedding-8B')">Qwen3-Embedding-8B</button>
                    <button type="button" class="summary-pill-btn" onclick="applyQuickVectorModel('text-embedding-3-small')">text-embedding-3-small</button>
                </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px; padding-top:8px; border-top:1px dashed rgba(0,0,0,0.08);">
                <span style="font-family:var(--font-typewriter); font-size:7.5px; color:var(--ink-muted);" id="cfg-vec-cache-hint">向量索引自动缓存于本地 15GB 数据库</span>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    <button type="button" class="setting-btn outline" onclick="clearAllVectorIndexCache()" style="color:#b54a3f;">清空索引缓存</button>
                    <button type="button" class="setting-btn outline" id="btn-test-vector-api" onclick="testVectorApiConnectivity()">⚡ 校验向量连通</button>
                </div>
            </div>
        `;
        asrPanel.parentNode.insertBefore(panel, asrPanel.nextSibling);
    }

    function populateVectorApiForm() {
        const pEl = document.getElementById('cfg-vec-provider');
        const uEl = document.getElementById('cfg-vec-url');
        const kEl = document.getElementById('cfg-vec-key');
        const rEl = document.getElementById('cfg-vec-reuse-key');
        const mEl = document.getElementById('cfg-vec-model');
        const hintEl = document.getElementById('cfg-vec-cache-hint');

        if (pEl) pEl.value = vecApiCfg.provider || 'siliconflow';
        if (uEl) uEl.value = vecApiCfg.baseUrl || '';
        if (kEl) kEl.value = vecApiCfg.apiKey || '';
        if (rEl) rEl.value = vecApiCfg.reuseKeySource || 'none';
        if (mEl) mEl.value = vecApiCfg.model || '';
        if (hintEl) {
            const { totalCount, totalBytes } = getVectorStorageSummary();
            hintEl.innerText = totalCount > 0
                ? `本地已缓存 ${totalCount} 条记忆向量 · 约 ${formatVecBytes(totalBytes)}`
                : '本地暂无向量索引缓存';
        }
    }

    function syncFormToVecApiConfig() {
        const pEl = document.getElementById('cfg-vec-provider');
        if (!pEl) return;
        vecApiCfg.provider = pEl.value || 'siliconflow';
        vecApiCfg.baseUrl = (document.getElementById('cfg-vec-url')?.value || '').trim();
        vecApiCfg.apiKey = (document.getElementById('cfg-vec-key')?.value || '').trim();
        vecApiCfg.reuseKeySource = document.getElementById('cfg-vec-reuse-key')?.value || 'none';
        vecApiCfg.model = (document.getElementById('cfg-vec-model')?.value || '').trim();
    }

    window.onVectorProviderChange = function(provider) {
        const preset = VEC_PROVIDER_PRESETS[provider];
        if (!preset) return;
        const uEl = document.getElementById('cfg-vec-url');
        const mEl = document.getElementById('cfg-vec-model');
        if (preset.baseUrl && uEl) uEl.value = preset.baseUrl;
        if (preset.model && mEl) mEl.value = preset.model;
    };

    window.onVectorKeyReuseChange = function(val) {
        vecApiCfg.reuseKeySource = val || 'none';
    };

    window.applyQuickVectorModel = function(modelName) {
        const mEl = document.getElementById('cfg-vec-model');
        if (mEl) mEl.value = modelName;
    };

    window.testVectorApiConnectivity = async function() {
        syncFormToVecApiConfig();
        if (typeof syncFormToAppApiConfig === 'function') syncFormToAppApiConfig();
        const btn = document.getElementById('btn-test-vector-api');
        const oldTxt = btn ? btn.innerText : '';
        if (btn) { btn.disabled = true; btn.innerText = '测算中...'; }
        const t0 = performance.now();
        try {
            const [vec] = await requestEmbeddingsBatch(['山色空蒙，清风正好。']);
            const ms = Math.round(performance.now() - t0);
            if (!Array.isArray(vec) || vec.length === 0) throw new Error('返回向量为空');
            alert(`【脉络向量校验通过】\n模型：${vecApiCfg.model}\n向量维度：${vec.length} 维\n响应耗时：${ms} ms`);
        } catch (err) {
            alert(`【向量接口校验受阻】\n${err.message}`);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = oldTxt || '⚡ 校验向量连通'; }
        }
    };

    window.clearAllVectorIndexCache = async function() {
        const { totalCount, totalBytes } = getVectorStorageSummary();
        if (totalCount === 0 && charCaches.size === 0) return alert('当前向量索引缓存已为空。');
        if (!confirm(`确认清空本地缓存的 ${totalCount} 条记忆向量（约 ${formatVecBytes(totalBytes)}）？（不会删除任何记忆正文，下次对话或同步时会自动重新计算）`)) return;

        const allCids = new Set([
            ...Object.keys(vectorManifest || {}),
            ...Array.from(charCaches.keys()),
            ...(Array.isArray(characterList) ? characterList.map(c => c.id) : [])
        ]);

        if (typeof DossierDB !== 'undefined' && DossierDB.delete) {
            for (const cid of allCids) {
                if (cid) await DossierDB.delete(getCharCacheDbKey(cid));
            }
            await DossierDB.delete(VEC_MANIFEST_DB_KEY);
            await DossierDB.delete(LEGACY_VEC_CACHE_DB_KEY);
        }

        vectorManifest = {};
        charCaches.clear();
        charLoadPromises.clear();
        b64DecodeCache.clear();
        recentQueryResultCache.clear();
        populateVectorApiForm();
        refreshMemoryVectorPanelUI();
    };

    // 挂钩接口枢纽的切换、读取、保存与预设拓片
    if (typeof switchApiTab === 'function' && !switchApiTab.__withVectorTab) {
        const _prevSwitchApi = switchApiTab;
        switchApiTab = function(tabKey, btnEl) {
            if (tabKey === 'vector') {
                document.querySelectorAll('#view-subpage-api .msg-subnav-btn').forEach(b => b.classList.remove('active'));
                if (btnEl) btnEl.classList.add('active');
                ['api-panel-llm', 'api-panel-tts', 'api-panel-asr'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) el.style.display = 'none';
                });
                const vp = document.getElementById('api-panel-vector');
                if (vp) vp.style.display = 'flex';
                populateVectorApiForm();
                return;
            }
            const vp = document.getElementById('api-panel-vector');
            if (vp) vp.style.display = 'none';
            return _prevSwitchApi.call(this, tabKey, btnEl);
        };
        switchApiTab.__withVectorTab = true;
    }

    if (typeof populateApiConfigToForm === 'function' && !populateApiConfigToForm.__withVectorTab) {
        const _prevPop = populateApiConfigToForm;
        populateApiConfigToForm = function() {
            const res = _prevPop.apply(this, arguments);
            populateVectorApiForm();
            return res;
        };
        populateApiConfigToForm.__withVectorTab = true;
    }

    if (typeof syncFormToAppApiConfig === 'function' && !syncFormToAppApiConfig.__withVectorTab) {
        const _prevSync = syncFormToAppApiConfig;
        syncFormToAppApiConfig = function() {
            const res = _prevSync.apply(this, arguments);
            syncFormToVecApiConfig();
            return res;
        };
        syncFormToAppApiConfig.__withVectorTab = true;
    }

    if (typeof commitApiSettings === 'function' && !commitApiSettings.__withVectorTab) {
        const _prevCommit = commitApiSettings;
        commitApiSettings = function() {
            syncFormToVecApiConfig();
            saveVecApiConfig();
            return _prevCommit.apply(this, arguments);
        };
        commitApiSettings.__withVectorTab = true;
    }

    if (typeof saveCurrentAsApiPreset === 'function' && !saveCurrentAsApiPreset.__withVectorTab) {
        saveCurrentAsApiPreset = function() {
            const name = prompt('为当前 API 配置命名方案 (例如: DeepSeek官方 / GPT主力)：');
            if (!name || !name.trim()) return;
            syncFormToAppApiConfig();
            syncFormToVecApiConfig();

            const cleanName = name.trim();
            const presets = getSavedApiPresets();
            presets[cleanName] = {
                llm: { ...appApiConfig.llm },
                tts: { ...appApiConfig.tts },
                asr: { ...appApiConfig.asr },
                vector: { ...vecApiCfg }
            };
            try { localStorage.setItem('dossier_api_presets', JSON.stringify(presets)); } catch (e) {}
            if (typeof refreshApiPresetDropdown === 'function') refreshApiPresetDropdown();
            alert(`「方案 ${cleanName}」已妥善封存（含脉络向量配置）。`);
        };
        saveCurrentAsApiPreset.__withVectorTab = true;
    }

    if (typeof applyApiPreset === 'function' && !applyApiPreset.__withVectorTab) {
        const _prevApplyPreset = applyApiPreset;
        applyApiPreset = function(presetName) {
            const res = _prevApplyPreset.call(this, presetName);
            const presets = getSavedApiPresets();
            if (presetName && presets[presetName] && presets[presetName].vector) {
                vecApiCfg = { ...DEFAULT_VEC_API, ...presets[presetName].vector };
                populateVectorApiForm();
                saveVecApiConfig();
            }
            return res;
        };
        applyApiPreset.__withVectorTab = true;
    }

    // ================= 5. 识海拾遗：挂载单角色向量总开关与独立参数面板 =================
    function mountMemoryVectorPanelDOM() {
        const memContainer = document.querySelector('#view-memories .memory-vault-container');
        const filterBar = document.querySelector('#view-memories .memory-filter-bar');
        if (!memContainer || !filterBar || document.getElementById('vec-mem-panel')) return;

        const panel = document.createElement('div');
        panel.className = 'vec-mem-panel';
        panel.id = 'vec-mem-panel';
        panel.innerHTML = `
            <div class="vec-mem-head">
                <div class="vec-mem-head-left" onclick="toggleMemoryVectorPanelFold()">
                    <div class="vec-mem-title-row">
                        <span class="vec-mem-title">脉络向量 // VECTOR MEMORY</span>
                        <span class="vec-mem-fold-tag" id="vec-mem-fold-arrow">参数 ▾</span>
                    </div>
                    <span class="vec-mem-summary" id="vec-mem-summary">未开启 · 沿用原常驻与词引规则</span>
                </div>
                <div class="minimal-switch" id="vec-mem-char-switch" onclick="toggleCurrentCharVectorEnabled(event)" title="开启或关闭当前角色的向量化记忆总开关"></div>
            </div>

            <div class="vec-mem-body" id="vec-mem-body">
                <div class="vec-param-grid">
                    <!-- 最大召回条数 -->
                    <div class="vec-param-box">
                        <span class="vec-param-label">最大召回条数 // TOP-K</span>
                        <div class="vec-param-ctrl">
                            <button type="button" class="vec-step-btn" onclick="stepCharVectorParam('topK', -1)">−</button>
                            <input type="number" class="vec-num-input" id="vec-inp-topk" min="1" max="30" value="5" onchange="onCharVectorNumberInput('topK', this.value)">
                            <button type="button" class="vec-step-btn" onclick="stepCharVectorParam('topK', 1)">+</button>
                        </div>
                    </div>

                    <!-- 引用对话条数 -->
                    <div class="vec-param-box">
                        <span class="vec-param-label">引用对话条数 // QUERIES</span>
                        <div class="vec-param-ctrl">
                            <button type="button" class="vec-step-btn" onclick="stepCharVectorParam('quoteCount', -1)">−</button>
                            <input type="number" class="vec-num-input" id="vec-inp-quote" min="1" max="30" value="4" onchange="onCharVectorNumberInput('quoteCount', this.value)">
                            <button type="button" class="vec-step-btn" onclick="stepCharVectorParam('quoteCount', 1)">+</button>
                        </div>
                    </div>
                </div>

                <!-- 相似度查询阈值 -->
                <div class="vec-thresh-box">
                    <div class="vec-thresh-head">
                        <span class="vec-param-label">相似度查询阈值 // THRESHOLD</span>
                        <span class="vec-thresh-val" id="vec-val-threshold">0.38</span>
                    </div>
                    <input type="range" class="api-slider" id="vec-inp-threshold" min="0" max="0.95" step="0.01" value="0.38" oninput="onCharVectorThresholdInput(this.value)">
                </div>

                <!-- 索引状态与快捷动作 -->
                <div class="vec-foot-bar">
                    <span class="vec-index-stat" id="vec-index-stat">已索引 0 / 0 条</span>
                    <div class="vec-foot-btns">
                        <button type="button" class="vec-mini-pill" id="btn-vec-sync-char" onclick="syncCurrentCharMemoryVectors()">同步索引</button>
                        <button type="button" class="vec-mini-pill" onclick="toggleVectorRecallTestBox()">试查</button>
                    </div>
                </div>

                <!-- 极简语义试查栏 -->
                <div class="vec-test-box" id="vec-test-box">
                    <div class="vec-test-row">
                        <input type="text" class="vec-test-input" id="vec-test-query-input" placeholder="输入一句模拟对话，测试召回与相似度..." onkeydown="if(event.key==='Enter'){event.preventDefault();runVectorRecallTest();}">
                        <button type="button" class="vec-mini-pill" id="btn-vec-run-test" onclick="runVectorRecallTest()">检索</button>
                    </div>
                    <div class="vec-test-results" id="vec-test-results"></div>
                </div>
            </div>
        `;
        memContainer.insertBefore(panel, filterBar);
    }

    let lastPanelCharId = null;

    function refreshMemoryVectorPanelUI() {
        const panel = document.getElementById('vec-mem-panel');
        if (!panel) return;
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) {
            panel.style.display = 'none';
            return;
        }
        if (lastPanelCharId !== cid) {
            lastPanelCharId = cid;
            const testRes = document.getElementById('vec-test-results');
            if (testRes) testRes.innerHTML = '';
        }
        panel.style.display = 'flex';

        const cfg = getCharVecCfg(cid);
        const { loaded, indexed, total } = countIndexedForChar(cid);
        if (!loaded) {
            loadCharVectorCache(cid).then(() => {
                if (typeof currentMemoryCharId !== 'undefined' && currentMemoryCharId === cid) {
                    refreshMemoryVectorPanelUI();
                }
            }).catch(() => {});
        }

        const sw = document.getElementById('vec-mem-char-switch');
        const summary = document.getElementById('vec-mem-summary');
        const body = document.getElementById('vec-mem-body');
        const arrow = document.getElementById('vec-mem-fold-arrow');
        const topKInp = document.getElementById('vec-inp-topk');
        const quoteInp = document.getElementById('vec-inp-quote');
        const threshInp = document.getElementById('vec-inp-threshold');
        const threshVal = document.getElementById('vec-val-threshold');
        const statEl = document.getElementById('vec-index-stat');
        const testBox = document.getElementById('vec-test-box');

        if (sw) sw.classList.toggle('active', cfg.enabled);
        if (summary) {
            summary.innerText = cfg.enabled
                ? `已接管全部已启用记忆 · 召回 ${cfg.topK} · 对话 ${cfg.quoteCount} · 阈值 ${cfg.threshold.toFixed(2)}`
                : '未开启 · 沿用各记忆原有的常驻 / 词引设置';
        }
        if (body) body.classList.toggle('open', panelExpanded);
        if (arrow) arrow.innerText = panelExpanded ? '收起 ▴' : '参数 ▾';
        if (topKInp) topKInp.value = cfg.topK;
        if (quoteInp) quoteInp.value = cfg.quoteCount;
        if (threshInp) threshInp.value = cfg.threshold.toFixed(2);
        if (threshVal) threshVal.innerText = cfg.threshold.toFixed(2);
        if (statEl && !isSyncingIndex) {
            const apiReady = Boolean(resolveEffectiveVectorApi().apiKey && resolveEffectiveVectorApi().model);
            statEl.innerText = apiReady
                ? `已索引 ${indexed} / ${total} 条已启用记忆`
                : '尚未在「接口枢纽 → 脉络」配置向量密钥';
        }
        if (testBox) testBox.classList.toggle('open', testBoxOpen && panelExpanded);
    }

    function decorateMemoryCardsForVectorState() {
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) return;
        const cfg = getCharVecCfg(cid);
        const host = document.getElementById('memory-stream-host');
        if (!host) return;

        host.querySelectorAll('.vec-takeover-pill').forEach(el => el.remove());
        if (!cfg.enabled) return;

        host.querySelectorAll('.memory-card:not(.is-disabled)').forEach(card => {
            const titleLine = card.querySelector('.mem-row-title-line');
            if (!titleLine) return;
            const badge = document.createElement('span');
            badge.className = 'vec-takeover-pill';
            badge.textContent = '向量';
            titleLine.appendChild(badge);
        });
    }

    window.toggleMemoryVectorPanelFold = function() {
        panelExpanded = !panelExpanded;
        refreshMemoryVectorPanelUI();
    };

    window.toggleCurrentCharVectorEnabled = async function(e) {
        if (e) e.stopPropagation();
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) return;

        const cur = getCharVecCfg(cid);
        const nextOn = !cur.enabled;
        updateCharVecCfg(cid, { enabled: nextOn });

        if (nextOn) {
            panelExpanded = true;
            refreshMemoryVectorPanelUI();
            decorateMemoryCardsForVectorState();

            // 开启时若向量接口已配妥，后台静默把该角色已启用记忆索引起来
            const { apiKey, model, endpoint } = resolveEffectiveVectorApi();
            if (apiKey && model && endpoint) {
                syncCurrentCharMemoryVectors(true);
            }
        } else {
            refreshMemoryVectorPanelUI();
            decorateMemoryCardsForVectorState();
        }
    };

    window.stepCharVectorParam = function(key, delta) {
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) return;
        const cur = getCharVecCfg(cid);
        const nextVal = Math.max(1, Math.min(30, (cur[key] || 1) + delta));
        updateCharVecCfg(cid, { [key]: nextVal });
        refreshMemoryVectorPanelUI();
    };

    window.onCharVectorNumberInput = function(key, rawVal) {
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) return;
        const num = Math.max(1, Math.min(30, parseInt(rawVal, 10) || DEFAULT_CHAR_VEC_CFG[key]));
        updateCharVecCfg(cid, { [key]: num });
        refreshMemoryVectorPanelUI();
    };

    window.onCharVectorThresholdInput = function(rawVal) {
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) return;
        const num = Math.max(0, Math.min(0.95, parseFloat(rawVal) || 0));
        const valEl = document.getElementById('vec-val-threshold');
        if (valEl) valEl.innerText = num.toFixed(2);
        updateCharVecCfg(cid, { threshold: num });
        const summary = document.getElementById('vec-mem-summary');
        const cfg = getCharVecCfg(cid);
        if (summary && cfg.enabled) {
            summary.innerText = `已接管全部已启用记忆 · 召回 ${cfg.topK} · 对话 ${cfg.quoteCount} · 阈值 ${cfg.threshold.toFixed(2)}`;
        }
    };

    window.syncCurrentCharMemoryVectors = async function(silent = false) {
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid || isSyncingIndex) return;
        const btn = document.getElementById('btn-vec-sync-char');
        const statEl = document.getElementById('vec-index-stat');

        isSyncingIndex = true;
        if (btn) { btn.disabled = true; btn.innerText = '同步中...'; }
        if (statEl) statEl.innerText = '正在为已启用记忆生成向量...';

        try {
            const { enabledList, newlyIndexed } = await ensureCharMemoriesIndexed(cid, (done, totalMiss) => {
                if (statEl && currentMemoryCharId === cid) {
                    statEl.innerText = `正在分批同步 ${done} / ${totalMiss} 条（已自动存盘）...`;
                }
            });
            if (statEl) statEl.innerText = `已索引 ${enabledList.length} / ${enabledList.length} 条已启用记忆`;
            if (!silent) {
                alert(newlyIndexed > 0
                    ? `已完成索引同步：本次新向量化 ${newlyIndexed} 条记忆（共 ${enabledList.length} 条就绪，已压缩存盘）。`
                    : `当前角色全部 ${enabledList.length} 条已启用记忆均已处于最新向量索引状态。`);
            }
        } catch (err) {
            const { indexed, total } = countIndexedForChar(cid);
            if (!silent) alert(`向量索引同步中断（已完成的部分已稳妥保存，当前 ${indexed}/${total} 条，下次将自动续传）：\n${err.message}`);
            if (statEl) statEl.innerText = `已暂存 ${indexed}/${total} 条 · 受阻：${err.message.slice(0, 18)}`;
        } finally {
            isSyncingIndex = false;
            if (btn) { btn.disabled = false; btn.innerText = '同步索引'; }
            refreshMemoryVectorPanelUI();
        }
    };

    window.toggleVectorRecallTestBox = function() {
        testBoxOpen = !testBoxOpen;
        refreshMemoryVectorPanelUI();
        if (testBoxOpen) {
            setTimeout(() => document.getElementById('vec-test-query-input')?.focus(), 60);
        }
    };

    window.runVectorRecallTest = async function() {
        const cid = typeof currentMemoryCharId !== 'undefined' ? currentMemoryCharId : null;
        if (!cid) return;
        const inp = document.getElementById('vec-test-query-input');
        const host = document.getElementById('vec-test-results');
        const btn = document.getElementById('btn-vec-run-test');
        const q = (inp?.value || '').trim();
        if (!q) return alert('请先输入一句模拟对话进行试查。');

        if (btn) { btn.disabled = true; btn.innerText = '检索中'; }
        if (host) host.innerHTML = `<div style="font-family:var(--font-typewriter); font-size:7.5px; color:var(--ink-muted); padding:4px 2px;">正在计算余弦相似度...</div>`;

        try {
            const { recalled, allScored, cfg } = await queryVectorMemoriesForChar(cid, q, 25000, true);
            if (!host) return;
            if (allScored.length === 0) {
                host.innerHTML = `<div style="font-family:var(--font-typewriter); font-size:7.5px; color:var(--ink-muted); padding:4px 2px;">当前角色暂无已启用的记忆</div>`;
                return;
            }
            const hitIds = new Set(recalled.map(x => x.mem.id));
            const previewList = allScored.slice(0, Math.max(cfg.topK + 3, 6));
            host.innerHTML = previewList.map(({ mem, score, semScore, matchKind }) => {
                const isHit = hitIds.has(mem.id);
                const semLabel = Number.isFinite(semScore) ? `语义 ${semScore.toFixed(2)}` : '';
                const hitLabel = isHit ? ` · ${matchKind || '命中'}` : '';
                return `
                    <div class="vec-test-hit ${isHit ? '' : 'is-below'}" title="${escVecHtml(semLabel)}">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${isHit ? '● ' : '○ '}${escVecHtml(mem.title || '无题')}</span>
                        <span class="vec-score-tag">${score.toFixed(2)}${hitLabel}</span>
                    </div>`;
            }).join('');
            refreshMemoryVectorPanelUI();
        } catch (err) {
            if (host) host.innerHTML = `<div style="font-family:var(--font-typewriter); font-size:7.5px; color:#b54a3f; padding:4px 2px;">试查受阻：${escVecHtml(err.message)}</div>`;
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '检索'; }
        }
    };

    // 挂钩识海拾遗的渲染、切换与增删改（后台自动增量保持向量最新）
    function scheduleSilentAutoIndex(charId) {
        if (!charId) return;
        const cfg = getCharVecCfg(charId);
        if (!cfg.enabled) return;
        const { apiKey, model, endpoint } = resolveEffectiveVectorApi();
        if (!apiKey || !model || !endpoint) return;
        ensureCharMemoriesIndexed(charId).then(() => {
            if (typeof currentMemoryCharId !== 'undefined' && currentMemoryCharId === charId) {
                refreshMemoryVectorPanelUI();
            }
        }).catch(() => {});
    }

    if (typeof renderMemoryStream === 'function' && !renderMemoryStream.__withVectorPanel) {
        const _prevRenderMem = renderMemoryStream;
        renderMemoryStream = function(...args) {
            const res = _prevRenderMem.apply(this, args);
            refreshMemoryVectorPanelUI();
            decorateMemoryCardsForVectorState();
            return res;
        };
        renderMemoryStream.__withVectorPanel = true;
    }

    if (typeof commitMemoryEntry === 'function' && !commitMemoryEntry.__withVectorSync) {
        const _prevCommitMem = commitMemoryEntry;
        commitMemoryEntry = function(...args) {
            const res = _prevCommitMem.apply(this, args);
            if (typeof currentMemoryCharId !== 'undefined') scheduleSilentAutoIndex(currentMemoryCharId);
            return res;
        };
        commitMemoryEntry.__withVectorSync = true;
    }

    if (typeof toggleMemoryEnabled === 'function' && !toggleMemoryEnabled.__withVectorSync) {
        const _prevToggleMem = toggleMemoryEnabled;
        toggleMemoryEnabled = function(...args) {
            const res = _prevToggleMem.apply(this, args);
            if (typeof currentMemoryCharId !== 'undefined') scheduleSilentAutoIndex(currentMemoryCharId);
            return res;
        };
        toggleMemoryEnabled.__withVectorSync = true;
    }

    async function pruneDeletedMemoryVectors(charId) {
        if (!charId) return;
        const charCache = await loadCharVectorCache(charId);
        const allCharMems = (typeof memoryVault === 'object' && Array.isArray(memoryVault[charId])) ? memoryVault[charId] : [];
        const validIds = new Set(allCharMems.filter(m => m && m.id).map(m => m.id));
        let dirty = false;
        Object.keys(charCache).forEach(mid => {
            if (!validIds.has(mid)) {
                delete charCache[mid];
                dirty = true;
            }
        });
        if (dirty) await saveCharVectorCache(charId);
        populateVectorApiForm();
        refreshMemoryVectorPanelUI();
    }

    if (typeof deleteEditingMemory === 'function' && !deleteEditingMemory.__withVectorClean) {
        const _prevDelEditMem = deleteEditingMemory;
        deleteEditingMemory = function(...args) {
            const res = _prevDelEditMem.apply(this, args);
            if (typeof currentMemoryCharId !== 'undefined') pruneDeletedMemoryVectors(currentMemoryCharId);
            return res;
        };
        deleteEditingMemory.__withVectorClean = true;
    }

    if (typeof destroyMemoryEntry === 'function' && !destroyMemoryEntry.__withVectorClean) {
        const _prevDestroyMem = destroyMemoryEntry;
        destroyMemoryEntry = function(...args) {
            const res = _prevDestroyMem.apply(this, args);
            if (typeof currentMemoryCharId !== 'undefined') pruneDeletedMemoryVectors(currentMemoryCharId);
            return res;
        };
        destroyMemoryEntry.__withVectorClean = true;
    }

    if (typeof archiveSummaryToMemoryVault === 'function' && !archiveSummaryToMemoryVault.__withVectorSync) {
        const _prevArchiveSum = archiveSummaryToMemoryVault;
        archiveSummaryToMemoryVault = function(...args) {
            const isGroupSum = window.__DossierSummaryMode === 'group';
            const grpMemberIds = isGroupSum
                ? (window.__DossierGroupBridge?.getCurrentGroupInfo?.()?.memberIds || [])
                : [];
            const res = _prevArchiveSum.apply(this, args);
            if (isGroupSum && grpMemberIds.length > 0) {
                grpMemberIds.forEach(cid => scheduleSilentAutoIndex(cid));
            } else if (typeof currentChatCharId !== 'undefined' && currentChatCharId) {
                scheduleSilentAutoIndex(currentChatCharId);
            }
            return res;
        };
        archiveSummaryToMemoryVault.__withVectorSync = true;
    }

    // 登记 buildActiveMemoryPrompt 输出的纯净记忆段（剥离跨室通鉴/临境互通，供 fetch 层毫秒级 100% 精准替换）
    if (typeof buildActiveMemoryPrompt === 'function' && !buildActiveMemoryPrompt.__withVectorTrace) {
        const _prevBuildMem = buildActiveMemoryPrompt;
        buildActiveMemoryPrompt = function(charId, historyList = []) {
            const out = _prevBuildMem.apply(this, arguments);
            if (charId) {
                let pureMemText = String(out || '');
                const bridgeCutIdx = pureMemText.search(/\n?【(?:跨室通鉴|临境互通)\s*·/);
                if (bridgeCutIdx !== -1) {
                    pureMemText = pureMemText.slice(0, bridgeCutIdx).trim();
                } else {
                    pureMemText = pureMemText.trim();
                }
                recentMemBuildTrace.set(charId, { text: pureMemText, ts: Date.now() });
            }
            return out;
        };
        buildActiveMemoryPrompt.__withVectorTrace = true;
    }

    // 删除角色时同步清理该角色的向量配置与独立缓存分键
    if (window.DossierBus && typeof window.DossierBus.registerCharCleanup === 'function') {
        window.DossierBus.registerCharCleanup(async (charId) => {
            if (!charId) return;
            if (charVecCfgs[charId]) {
                delete charVecCfgs[charId];
                await saveCharVecConfigs();
            }
            await deleteCharVectorCache(charId);
            populateVectorApiForm();
        });
    }

    // ================= 6. 全域对话拦截引擎：单聊 / 线下 / 通话 / 群聊 / 主动寻访 / 集物 / 清谈 / 插件 =================
    function stripNoiseFromMessageText(raw) {
        return String(raw || '')
            .replace(/\[系统发信硬性规制[\s\S]*$/g, '')
            .replace(/\[系统指令：[^\]]*\]/g, '')
            .replace(/\[(?:开篇指令|续写指令|法则补充|群室动态|时间轴衔接[^\]]*|时间轴插叙[^\]]*)\]/g, '')
            .replace(/\[20\d{2}年\d{1,2}月\d{1,2}日[^\]]*\]\s*/g, '')
            .replace(/\s*\|\|\|\s*/g, '\n')
            .trim();
    }

    function pullPureSingleChatQuery(charId, quoteCount) {
        if (!charId || typeof chatHistories !== 'object' || !Array.isArray(chatHistories[charId])) return '';
        const hist = chatHistories[charId]
            .filter(m => m && m.type !== 'typing' && !(typeof m.text === 'string' && m.text.startsWith('（对方信号空白')))
            .slice(-quoteCount)
            .map(m => {
                if (m.type === 'call' && Array.isArray(m.transcript) && m.transcript.length > 0) {
                    return m.transcript.slice(-2).map(t => t.text).join(' ');
                }
                return m.text || m.note || m.locationName || m.desc || '';
            })
            .filter(Boolean);
        return hist.join('\n').slice(-2400);
    }

    async function pullPureStoryQuery(charId, quoteCount) {
        if (!charId) return '';
        try {
            if (window.__DossierStoryBridge && typeof window.__DossierStoryBridge.getRecentStoryItems === 'function') {
                const items = window.__DossierStoryBridge.getRecentStoryItems(charId, quoteCount, '', '');
                if (Array.isArray(items) && items.length > 0) {
                    return items.map(it => it.text).filter(Boolean).join('\n').slice(-2400);
                }
            }
            if (typeof DossierDB !== 'undefined' && DossierDB.get) {
                let raw = await DossierDB.get('dossier_story_histories');
                if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) {} }
                const arr = (raw && Array.isArray(raw[charId])) ? raw[charId] : [];
                const clean = arr
                    .filter(m => m && m.type !== 'typing' && m.type !== 'streaming' && m.text)
                    .slice(-quoteCount)
                    .map(m => m.text);
                if (clean.length > 0) return clean.join('\n').slice(-2400);
            }
        } catch (e) {}
        return '';
    }

    async function extractRecentChatQueryFromPayload(messages, quoteCount, fallbackCharId = null, modeHint = 'single') {
        // 1. 临境线下剧情：优先直读纯净剧情楼层，彻底免疫酒馆预设 @D 深度指令污染
        if (modeHint === 'story' && fallbackCharId) {
            const pureStory = await pullPureStoryQuery(fallbackCharId, quoteCount);
            if (pureStory) return pureStory;
        }

        const nonSys = (messages || []).filter(m => m && m.role !== 'system');

        // 1.5 常规线上单聊（无跨室刚衔接段落时）：直读纯净单聊最近 N 条，严守条数且零 @D 世界书污染
        if (modeHint === 'online_single' && fallbackCharId) {
            const tailRaw = nonSys.slice(-2).map(m => typeof m.content === 'string' ? m.content : '').join('\n');
            if (!tailRaw.includes('[时间轴衔接')) {
                const pureSingle = pullPureSingleChatQuery(fallbackCharId, quoteCount);
                if (pureSingle) return pureSingle;
            }
        }

        // 2. 群聊模式：按换行拆解合并气泡，严格遵守引用对话条数
        if (modeHint === 'group') {
            const grpLines = [];
            for (let i = nonSys.length - 1; i >= 0 && grpLines.length < quoteCount; i--) {
                const m = nonSys[i];
                const rawStr = typeof m.content === 'string'
                    ? m.content
                    : (Array.isArray(m.content) ? m.content.filter(p => p && p.type === 'text' && p.text).map(p => p.text).join(' ') : '');
                if (!rawStr) continue;
                const sub = rawStr.split('\n').map(l => stripNoiseFromMessageText(l)).filter(Boolean);
                for (let j = sub.length - 1; j >= 0 && grpLines.length < quoteCount; j--) {
                    const cleanLine = sub[j].replace(/^[^:：\n]{1,22}:::\s*/, '').trim();
                    if (cleanLine && !/^\[群聊继续/.test(cleanLine)) {
                        grpLines.unshift(cleanLine);
                    }
                }
            }
            if (grpLines.length > 0) return grpLines.join('\n').slice(-2400);
        }

        // 3. 汇总+JSON 型任务（集物代付/挑礼、主动寻访、清谈发帖）：保留关键主题 + 纯净单聊，剔除 JSON 格式说明
        if (nonSys.length <= 2 && fallbackCharId) {
            const joinedRaw = nonSys.map(m => typeof m.content === 'string' ? m.content : '').join('\n');
            if (/(?:严格输出|自主决策任务|请严格依照上述|挑一件具体商品|决定此刻保持沉默)/.test(joinedRaw)) {
                const directChat = pullPureSingleChatQuery(fallbackCharId, quoteCount);
                const goodsM = joinedRaw.match(/- 商品清单[:：]\s*([^\n]+)/);
                const noteM = joinedRaw.match(/- 对方附言[:：]\s*([^\n]+)/);
                const extraTopic = [goodsM ? goodsM[1].trim() : '', (noteM && !noteM[1].includes('无附言')) ? noteM[1].trim() : '']
                    .filter(Boolean)
                    .join(' ');
                const combined = [directChat, extraTopic].filter(Boolean).join('\n').trim();
                if (combined) return combined.slice(-2400);
                return '';
            }
        }

        // 4. 常规单聊 / 通话 / 插件对话流
        const cleanedLines = [];
        for (let i = nonSys.length - 1; i >= 0 && cleanedLines.length < quoteCount; i--) {
            const m = nonSys[i];
            let txt = '';
            if (typeof m.content === 'string') {
                txt = stripNoiseFromMessageText(m.content);
            } else if (Array.isArray(m.content)) {
                txt = stripNoiseFromMessageText(
                    m.content.filter(p => p && p.type === 'text' && p.text).map(p => p.text).join(' ')
                );
            }
            if (!txt) continue;
            cleanedLines.unshift(txt);
        }

        if (cleanedLines.length > 0) {
            return cleanedLines.join('\n').slice(-2400);
        }
        return pullPureSingleChatQuery(fallbackCharId, quoteCount);
    }

    function findCharacterByDisplayName(rawName) {
        const clean = String(rawName || '').replace(/（本群群主）|\(本群群主\)/g, '').trim();
        if (!clean || !Array.isArray(characterList)) return null;
        return characterList.find(c => {
            const alias = (c.chatConfig && c.chatConfig.alias) ? c.chatConfig.alias.trim() : '';
            const shortN = (c.name || '').split('//')[0].trim();
            return c.name === clean || alias === clean || shortN === clean;
        }) || null;
    }

    function detectSingleTargetCharFromSystem(sysText) {
        if (!sysText || !Array.isArray(characterList)) return null;

        // 1. 线上单聊 / 主动寻访 / 通话 / 集物挑礼：[你正在扮演角色: XXX] 或 [你正在扮演角色：XXX]
        const m1 = sysText.match(/\[你正在扮演角色[:：]\s*([^\]，,\n]+)/);
        if (m1) {
            const ch = findCharacterByDisplayName(m1[1]);
            if (ch) return ch;
        }
        // 2. 临境线下剧情：[线下剧情扮演角色：XXX（称谓：YYY）]（兼容角色名自带括号）
        const m2 = sysText.match(/\[线下剧情扮演角色[:：]\s*(.+?)（称谓[:：]/) || sysText.match(/\[线下剧情扮演角色[:：]\s*([^（(\]\n]+)/);
        if (m2) {
            const ch = findCharacterByDisplayName(m2[1]);
            if (ch) return ch;
        }
        // 3. 清谈角色自主发帖：- 角色本名：XXX
        const m3 = sysText.match(/- 角色本名[:：]\s*([^\n]+)/);
        if (m3) {
            const ch = findCharacterByDisplayName(m3[1]);
            if (ch) return ch;
        }
        // 4. 插件或第三方调用：回查最近 6 秒内通过 buildActiveMemoryPrompt 登记的角色（必须命中记忆原文或角色名，杜绝空串误伤）
        const now = Date.now();
        for (const [cid, rec] of recentMemBuildTrace.entries()) {
            if (now - rec.ts <= 6000) {
                const ch = characterList.find(c => c.id === cid);
                if (!ch) continue;
                const alias = (ch.chatConfig && ch.chatConfig.alias) ? ch.chatConfig.alias.trim() : '';
                const matchedMem = Boolean(rec.text && sysText.includes(rec.text));
                const matchedName = Boolean(
                    (ch.name && sysText.includes(ch.name)) ||
                    (alias && sysText.includes(alias))
                );
                if (matchedMem || matchedName) return ch;
            }
        }
        return null;
    }

    function replaceOrInjectSingleMemoryInSystem(sysText, charId, newMemoryText) {
        let out = String(sysText || '');
        const cleanNew = String(newMemoryText || '').trim();
        const trace = recentMemBuildTrace.get(charId);

        // 策略 1（最高精度）：按 buildActiveMemoryPrompt 登记的纯记忆原文整体替换（优先从记忆标题行之后定位，杜绝短句撞车）
        if (trace && Date.now() - trace.ts <= 8000 && trace.text) {
            const headerHit = out.match(/【(?:识海拾遗\s*·[^】]*|你们的记忆)】[:：]?/);
            const searchFrom = headerHit ? headerHit.index : 0;
            let idx = out.indexOf(trace.text, searchFrom);
            if (idx === -1) idx = out.indexOf(trace.text);
            if (idx !== -1) {
                if (cleanNew) {
                    return out.slice(0, idx) + cleanNew + out.slice(idx + trace.text.length);
                }
                const before = out.slice(0, idx);
                const after = out.slice(idx + trace.text.length);
                const cleanedBefore = before.replace(/\n?【(?:识海拾遗\s*·[^】]*|你们的记忆)】[:：]?\s*\n$/, '');
                return cleanedBefore + after;
            }
        }

        // 策略 2（适配清谈自主发帖等直接读 memoryVault 的场景）：仅在已知系统段边界停止，不因正文空行截断
        const nextSectionBoundary = '(?=\\n\\n?【(?:当前对谈的主人|同行主视角身份|对方（主人）面具|现实世界时间感知|当前现实时间|重要状态感知|过往联络状态|跨室通鉴|临境互通|线上线下时间轴互通|自主寻访决策任务|当前联络状态|发信模式|线下模式|语音通话准则|视频通话准则|群内)|\\n严格只输出|$)';
        const blockPatterns = [
            new RegExp(`\\n?【识海拾遗\\s*·[^】]*】[:：]?\\n[\\s\\S]*?${nextSectionBoundary}`),
            new RegExp(`\\n?【你们的记忆】[:：]?\\n[\\s\\S]*?${nextSectionBoundary}`)
        ];

        for (const re of blockPatterns) {
            if (re.test(out)) {
                return out.replace(re, (matched) => {
                    if (!cleanNew) return '';
                    const headMatch = matched.match(/^(\n?【[^】]+】[:：]?)\n/);
                    const header = headMatch ? headMatch[1] : '\n【识海拾遗 · 向量语义召回记忆】：';
                    return `${header}\n${cleanNew}`;
                });
            }
        }

        // 策略 3：原模式未注入任何记忆（如全是未命中词引），向量命中了新记忆 -> 优雅注入
        if (cleanNew) {
            const injected = `\n【识海拾遗 · 向量语义召回记忆（请自然铭记并在对话中贴合运用）】:\n${cleanNew}`;
            if (out.includes('\n【当前对谈的主人')) {
                return out.replace('\n【当前对谈的主人', () => `${injected}\n\n【当前对谈的主人`);
            }
            if (out.includes('\n【同行主视角身份')) {
                return out.replace('\n【同行主视角身份', () => `${injected}\n\n【同行主视角身份`);
            }
            if (out.includes('\n【对方（主人）面具')) {
                return out.replace('\n【对方（主人）面具', () => `${injected}\n\n【对方（主人）面具`);
            }
            if (out.includes('\n【对方身份面具')) {
                return out.replace('\n【对方身份面具', () => `${injected}\n\n【对方身份面具`);
            }
            return out + '\n' + injected;
        }
        return out;
    }

    async function processGroupSystemPromptVectors(sysText, messages) {
        if (!sysText.includes('【候选成员：')) return sysText;

        const blockRe = /【候选成员：([^】]+)】\n[\s\S]*?(?=\n+【候选成员：|\n+【本群共同记忆|\n+【单群时间轴互通|\n+【跨室通鉴|\n+【刚刚发生的|\n+【严格人数|$)/g;
        const matches = [...sysText.matchAll(blockRe)];
        if (matches.length === 0) return sysText;

        const vectorHandledNames = new Set();
        const nonVectorNames = [];
        let updated = sysText;

        for (const m of matches) {
            const fullBlock = m[0];
            const rawName = m[1];
            const cleanName = rawName.replace(/（本群群主）|\(本群群主\)/g, '').trim();
            const ch = findCharacterByDisplayName(rawName);
            if (!ch) continue;

            const cfg = getCharVecCfg(ch.id);
            if (!cfg.enabled) {
                nonVectorNames.push(cleanName);
                continue;
            }

            const queryText = await extractRecentChatQueryFromPayload(messages, cfg.quoteCount, ch.id, 'group');
            const { recalled, indexedCount, deferred } = await queryVectorMemoriesForChar(ch.id, queryText, 12000, false, { nonBlockingThreshold: 12 });
            if (deferred && indexedCount === 0) {
                nonVectorNames.push(cleanName);
                continue;
            }
            const recalledLines = formatRecalledMemoryLines(recalled);

            let newBlock = fullBlock;
            if (/\n- 专属记忆：\n[\s\S]*$/.test(newBlock)) {
                newBlock = newBlock.replace(/\n- 专属记忆：\n[\s\S]*$/, () => (recalledLines ? `\n- 向量召回记忆：\n${recalledLines}` : ''));
            } else if (recalledLines) {
                newBlock += `\n- 向量召回记忆：\n${recalledLines}`;
            }

            updated = updated.replace(fullBlock, () => newBlock);
            vectorHandledNames.add(cleanName);
        }

        // 精细处理【本群共同记忆】：全员开向量则整块移除；部分开向量则剔除已开向量成员，杜绝旧常驻记忆泄露
        if (vectorHandledNames.size > 0) {
            const sharedRe = /\n+【本群共同记忆[^】]*】：\n([\s\S]*?)(?=\n+【|$)/;
            if (vectorHandledNames.size === matches.length) {
                updated = updated.replace(sharedRe, '');
            } else {
                updated = updated.replace(sharedRe, (fullShared, bodyStr) => {
                    const headerLine = fullShared.slice(0, fullShared.indexOf('：\n') + 2);
                    const lines = String(bodyStr || '').split(/\n(?=- \[)/);
                    const kept = [];
                    lines.forEach(line => {
                        if (!line.trim()) return;
                        if (line.includes('（全员知情）')) {
                            if (nonVectorNames.length > 0) {
                                kept.push(line.replace('（全员知情）', () => `（仅 ${nonVectorNames.join('、')} 知情）`));
                            }
                            return;
                        }
                        const scopeM = line.match(/（仅\s*([^）]+?)\s*知情）/);
                        if (scopeM) {
                            const owners = scopeM[1].split('、').map(s => s.trim()).filter(n => n && !vectorHandledNames.has(n));
                            if (owners.length > 0) {
                                kept.push(line.replace(scopeM[0], () => `（仅 ${owners.join('、')} 知情）`));
                            }
                            return;
                        }
                        kept.push(line);
                    });
                    return kept.length > 0 ? `${headerLine}${kept.join('\n')}` : '';
                });
            }
        }
        return updated;
    }

    // 统一异步拦截 /chat/completions（全场景零死角生效，出错自动无感回退）
    function installVectorFetchInterceptor() {
        if (window.__dossierVectorFetchInstalled) return;
        window.__dossierVectorFetchInstalled = true;
        const rawFetch = window.fetch.bind(window);

        window.fetch = async function(input, init) {
            try {
                const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
                const method = (init && init.method ? String(init.method) : 'GET').toUpperCase();

                // 跳过向量接口自身的 /embeddings 请求，以及非对话接口
                if (
                    method === 'POST' &&
                    urlStr.includes('/chat/completions') &&
                    !urlStr.includes('/embeddings') &&
                    init && typeof init.body === 'string' &&
                    init.body.trim().startsWith('{')
                ) {
                    const { endpoint, apiKey, model } = resolveEffectiveVectorApi();
                    const anyCharEnabled = Object.values(charVecCfgs || {}).some(c => c && c.enabled);

                    if (anyCharEnabled && endpoint && apiKey && model) {
                        const payload = JSON.parse(init.body);
                        if (payload && Array.isArray(payload.messages) && payload.messages[0]?.role === 'system' && typeof payload.messages[0].content === 'string') {
                            const sysText = payload.messages[0].content;

                            // 排除纯总结、纯书城写作、论坛陌生人私信/热搜、买手店选品等非角色记忆请求
                            const firstUserText = typeof payload.messages[1]?.content === 'string' ? payload.messages[1].content : '';
                            const isSummaryTask =
                                (payload.messages.length === 2 && /^以下为(?:【|群聊【)[\s\S]*(?:对话记录|线下剧情记录)/.test(firstUserText));
                            const isNonRoleTask =
                                isSummaryTask ||
                                sysText.includes('你是专业短篇网文策划') ||
                                sysText.includes('金牌作者') ||
                                sysText.includes('榜单编辑') ||
                                sysText.includes('内容生态生成器') ||
                                sysText.includes('评论区生成器') ||
                                sysText.includes('楼中楼评论互动生成器') ||
                                sysText.includes('陌生网友私信生态生成器') ||
                                sysText.includes('个人主页资料') ||
                                sysText.includes('私信窗口中扮演') ||
                                sysText.includes('买手店「集物」的选品编辑');

                            if (!isNonRoleTask) {
                                let modifiedSys = sysText;

                                if (sysText.includes('你正在导演一个名为「') && sysText.includes('【候选成员：')) {
                                    // 群聊多角色向量记忆接管
                                    modifiedSys = await processGroupSystemPromptVectors(sysText, payload.messages);
                                } else {
                                    // 单角色全场景（单聊 / 线下剧情 / 语音视频通话 / 主动寻访 / 集物 / 清谈自主发帖 / 插件）
                                    const targetChar = detectSingleTargetCharFromSystem(sysText);
                                    if (targetChar) {
                                        const cfg = getCharVecCfg(targetChar.id);
                                        if (cfg.enabled) {
                                            const modeHint = sysText.includes('[线下剧情扮演角色：')
                                                ? 'story'
                                                : (sysText.includes('【发信模式与特殊交互指令】') ? 'online_single' : 'single');
                                            const queryText = await extractRecentChatQueryFromPayload(payload.messages, cfg.quoteCount, targetChar.id, modeHint);
                                            const { recalled, indexedCount, deferred } = await queryVectorMemoriesForChar(targetChar.id, queryText, 12000, false, { nonBlockingThreshold: 12 });
                                            if (!(deferred && indexedCount === 0)) {
                                                const recalledLines = formatRecalledMemoryLines(recalled);
                                                modifiedSys = replaceOrInjectSingleMemoryInSystem(sysText, targetChar.id, recalledLines);
                                            }
                                        }
                                    }
                                }

                                if (modifiedSys !== sysText) {
                                    payload.messages[0] = { ...payload.messages[0], content: modifiedSys };
                                    return rawFetch(input, { ...init, body: JSON.stringify(payload) });
                                }
                            }
                        }
                    }
                }
            } catch (vecErr) {
                // 向量接口超时、限流或网络异常时，静默无感回退至原有记忆逻辑，绝不阻断正常对话
                console.warn('[脉络向量] 语义检索已安全回退原模式:', vecErr.message);
            }
            return rawFetch(input, init);
        };
    }

    // ================= 7. 启动挂载 =================
    mountVectorStyles();
    mountVectorApiTabDOM();
    mountMemoryVectorPanelDOM();
    installVectorFetchInterceptor();
    hydrateVectorData();
})();
