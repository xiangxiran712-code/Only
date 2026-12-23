/* ==========================================================================
 * 素笺 Dossier · 插件模块：连理 // LIANLI（纯白极简细线重制版 v2.0）
 * 挂载方式：<script src="./modules/lianli.js?v=2"></script>
 * 依赖：window.DossierBus (v1.0)
 * ========================================================================== */
(function installLianliSpaceModule() {
    if (window.__DossierLianliInstalled) return;
    if (!window.DossierBus) {
        console.warn('[连理] 未检测到 window.DossierBus，请确认该脚本位于 DossierBus 之后引入。');
        return;
    }
    window.__DossierLianliInstalled = true;

    const BUS = window.DossierBus;
    const CORE = BUS.core;
    const DB_KEY = 'dossier_lianli_v1';
    const OVERLAY_ID = 'lianli-space-overlay';

    // ----------------------------------------------------------------------
    // 1. 常量与数据结构
    // ----------------------------------------------------------------------
    const SYMPTOM_TAGS = ['微痛', '腰酸', '嗜睡', '怕冷', '情绪低落', '食欲波动', '偏头痛', '水肿'];

    const DRAW_WORDS = [
        { word: '猫咪', hint: '毛茸茸的小动物，爱踩奶' },
        { word: '雨伞', hint: '下雨天出门会带的东西' },
        { word: '热咖啡', hint: '冒着热气的提神饮品' },
        { word: '月亮', hint: '挂在夜空里，弯弯的或圆圆的' },
        { word: '自行车', hint: '两个轮子的代步工具' },
        { word: '仙人掌', hint: '浑身长刺的耐旱绿植' },
        { word: '饺子', hint: '白白胖胖，过节常吃' },
        { word: '折扇', hint: '能收拢展开，夏天摇风用' },
        { word: '纸飞机', hint: '折好后朝前扔出去能滑翔' },
        { word: '蛋糕', hint: '过生日时点蜡烛用的甜点' },
        { word: '蝴蝶', hint: '翅膀对称，停在花上' },
        { word: '茶壶', hint: '用来泡茶倒水的器皿' },
        { word: '灯塔', hint: '立在海边，夜里会亮光' },
        { word: '耳机', hint: '戴在头上或塞耳朵里听歌' },
        { word: '向日葵', hint: '花盘很大，总朝向太阳' }
    ];

    const STICKY_TONES = [
        { id: 'snow', label: '素白' },
        { id: 'mist', label: '浅灰' },
        { id: 'blush', label: '淡绯' },
        { id: 'ice', label: '微蓝' }
    ];

    // 不规则拼图路径（基准单元 68x68，中心咬合线在 x=82）
    // 左块：上凹、左凹、下凹、右凸（3凹1凸）
    const PUZZLE_LEFT_PATH =
        'M 14 14 L 41 14 C 41 17 37 18 38 22 C 39 26 43 28 48 28 C 53 28 57 26 58 22 C 59 18 55 17 55 14 L 82 14 ' +
        'L 82 41 C 85 41 86 37 90 38 C 94 39 96 43 96 48 C 96 53 94 57 90 58 C 86 59 85 55 82 55 L 82 82 ' +
        'L 55 82 C 55 79 59 78 58 74 C 57 70 53 68 48 68 C 43 68 39 70 38 74 C 37 78 41 79 41 82 L 14 82 ' +
        'L 14 55 C 17 55 18 59 22 58 C 26 57 28 53 28 48 C 28 43 26 39 22 38 C 18 37 17 41 14 41 Z';

    // 右块：上凸、右凸、下凸、左凹（3凸1凹，左侧与左块右凸完全咬合）
    const PUZZLE_RIGHT_PATH =
        'M 82 14 L 109 14 C 109 11 105 10 106 6 C 107 2 111 0 116 0 C 121 0 125 2 126 6 C 127 10 123 11 123 14 L 150 14 ' +
        'L 150 41 C 153 41 154 37 158 38 C 162 39 164 43 164 48 C 164 53 162 57 158 58 C 154 59 153 55 150 55 L 150 82 ' +
        'L 123 82 C 123 85 127 86 126 90 C 125 94 121 96 116 96 C 111 96 107 94 106 90 C 105 86 109 85 109 82 L 82 82 ' +
        'L 82 55 C 85 55 86 59 90 58 C 94 57 96 53 96 48 C 96 43 94 39 90 38 C 86 37 85 41 82 41 Z';

    function createBlankPage(author = 'self') {
        return {
            id: 'llp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            author,
            date: formatYMD(new Date()),
            title: '',
            text: '',
            doodle: '', // 透明 PNG DataURL
            notes: [],  // [{ id, author, text, x, y, tone, rot }]
            createdAt: Date.now()
        };
    }

    function createDefaultState() {
        return {
            partnerId: null,
            boundAt: null,
            startDate: '',
            wallCustomImage: '',
            coupleMotto: '岁岁常安',
            diaries: [], // 兼容活页本数组
            period: {
                cycleLength: 28,
                periodLength: 5,
                records: [],
                logs: {}
            },
            anniversaries: [],
            games: {
                gomokuWins: { user: 0, partner: 0 },
                drawHistory: [] // [{ id, mode, word, image, guess, reply, correct, date }]
            }
        };
    }

    let state = createDefaultState();

    // 运行期 UI 状态
    const BOARD_SIZE = 13;
    let ui = {
        activeView: 'home', // 'home' | 'diary' | 'period' | 'anniversary' | 'game'
        selectedInviteCharId: '',
        inviteFilterOpen: false,
        inviteSearch: '',
        inviteLoading: false,

        // 活页本状态
        pageIndex: 0,
        diaryTool: 'write', // 'write' | 'doodle'
        doodleColor: '#18181B',
        doodleWidth: 2.2,
        doodleEraser: false,
        diaryAiLoading: false,

        // 生理期日历
        calYear: new Date().getFullYear(),
        calMonth: new Date().getMonth(),
        selectedDay: formatYMD(new Date()),

        // 游戏状态
        gameMode: 'menu', // 'menu' | 'gomoku' | 'draw'
        gomokuBoard: Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0)), // 0空 1黑(用户) 2白(AI)
        gomokuTurn: 1,
        gomokuWinner: 0, // 0进行中 1用户胜 2伴侣胜 3平局
        gomokuMoves: [], // [{r,c,p}]
        gomokuBanter: '',
        gomokuThinking: false,

        // 你画我猜状态
        drawSubMode: 'userDraw', // 'userDraw' | 'aiDescribe'
        drawTarget: DRAW_WORDS[0],
        drawColor: '#18181B',
        drawWidth: 3,
        drawEraser: false,
        drawLoading: false,
        drawStrokes: 0,
        drawLastResult: null,
        aiRiddle: null, // { word, clue, revealed, userGuess, feedback }

        toastTimer: null
    };

    // ----------------------------------------------------------------------
    // 2. 工具与存储
    // ----------------------------------------------------------------------
    function escHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatYMD(d) {
        const dt = d instanceof Date ? d : new Date(d);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    function parseYMD(str) {
        if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
        const [y, m, d] = str.split('-').map(Number);
        return new Date(y, m - 1, d);
    }

    function diffDays(fromStr, toStr) {
        const a = parseYMD(fromStr);
        const b = parseYMD(toStr);
        if (!a || !b) return 0;
        return Math.round((b.getTime() - a.getTime()) / 86400000);
    }

    function addDaysYMD(ymd, delta) {
        const d = parseYMD(ymd);
        if (!d) return ymd;
        d.setDate(d.getDate() + delta);
        return formatYMD(d);
    }

    function getTogetherDays() {
        if (!state.startDate) return 1;
        return Math.max(1, diffDays(state.startDate, formatYMD(new Date())) + 1);
    }

    function showMiniToast(msg) {
        const el = document.getElementById('ll-mini-toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(ui.toastTimer);
        ui.toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
    }

    async function loadState() {
        try {
            if (CORE.db && typeof CORE.db.get === 'function') {
                const saved = await CORE.db.get(DB_KEY);
                if (saved && typeof saved === 'object') {
                    const def = createDefaultState();
                    state = {
                        ...def,
                        ...saved,
                        period: { ...def.period, ...(saved.period || {}) },
                        games: {
                            ...def.games,
                            ...(saved.games || {}),
                            gomokuWins: { ...def.games.gomokuWins, ...(saved.games?.gomokuWins || {}) }
                        }
                    };
                    if (!Array.isArray(state.diaries)) state.diaries = [];
                    // 迁移旧版日记结构为活页本结构
                    state.diaries = state.diaries.map(d => {
                        const page = {
                            id: d.id || ('llp_' + Date.now()),
                            author: d.author || 'self',
                            date: d.date || formatYMD(new Date()),
                            title: d.title || (d.mood ? `· ${d.mood}` : ''),
                            text: d.text || '',
                            doodle: d.doodle || '',
                            notes: Array.isArray(d.notes) ? d.notes : [],
                            createdAt: d.createdAt || Date.now()
                        };
                        if (d.comment && d.comment.text && page.notes.length === 0) {
                            page.notes.push({
                                id: 'lln_' + Date.now(),
                                author: d.comment.author || 'partner',
                                text: d.comment.text,
                                x: 56,
                                y: 62,
                                tone: 'blush',
                                rot: -1.5
                            });
                        }
                        return page;
                    });
                    if (!Array.isArray(state.anniversaries)) state.anniversaries = [];
                    if (!Array.isArray(state.period.records)) state.period.records = [];
                    if (!state.period.logs || typeof state.period.logs !== 'object') state.period.logs = {};
                    if (!Array.isArray(state.games.drawHistory)) state.games.drawHistory = [];
                }
            }
        } catch (e) {
            console.warn('[连理] 读取存储失败:', e);
        }
        if (state.diaries.length === 0) {
            state.diaries.push(createBlankPage('self'));
        }
        if (ui.pageIndex >= state.diaries.length) ui.pageIndex = 0;
    }

    async function saveState() {
        try {
            if (CORE.db && typeof CORE.db.save === 'function') {
                await CORE.db.save(DB_KEY, state);
            }
        } catch (e) {
            console.warn('[连理] 保存存储失败:', e);
        }
    }

    function getUserInfo() {
        const p = CORE.getPersona(state.partnerId || null) || {};
        return {
            name: (p.name && p.name.trim()) ? p.name.trim() : '我',
            avatar: p.avatar || ''
        };
    }

    function getPartnerInfo(overrideId) {
        const cid = overrideId || state.partnerId;
        if (!cid) return null;
        const c = CORE.getCharacter(cid);
        if (!c) return null;
        return {
            id: c.id,
            name: CORE.getCharName(c.id),
            avatar: c.avatar || '',
            persona: c.persona || c.description || ''
        };
    }

    function compressImageFile(file, maxW = 1080, quality = 0.84) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = reject;
            reader.onload = () => {
                const img = new Image();
                img.onerror = reject;
                img.onload = () => {
                    const ratio = Math.min(1, maxW / img.width);
                    const w = Math.round(img.width * ratio);
                    const h = Math.round(img.height * ratio);
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    // ----------------------------------------------------------------------
    // 3. 生理期与纪念日计算
    // ----------------------------------------------------------------------
    function computePeriodStatus(refYmd = formatYMD(new Date())) {
        const records = [...state.period.records]
            .filter(r => r && r.start)
            .sort((a, b) => a.start.localeCompare(b.start));
        const cycleLen = Math.max(20, Math.min(45, parseInt(state.period.cycleLength, 10) || 28));
        const periodLen = Math.max(2, Math.min(10, parseInt(state.period.periodLength, 10) || 5));

        const activeRec = records.find(r => {
            if (r.end) return refYmd >= r.start && refYmd <= r.end;
            const d = diffDays(r.start, refYmd);
            return d >= 0 && d < periodLen;
        });

        const lastRec = records[records.length - 1] || null;
        let nextPredictedStart = '';
        let daysUntilNext = null;
        let phaseLabel = '尚未记录';
        let phaseDetail = '记下最近一次来潮后自动推算节律';

        if (lastRec) {
            nextPredictedStart = addDaysYMD(lastRec.start, cycleLen);
            while (diffDays(refYmd, nextPredictedStart) < -periodLen) {
                nextPredictedStart = addDaysYMD(nextPredictedStart, cycleLen);
            }
            daysUntilNext = diffDays(refYmd, nextPredictedStart);
        }

        if (activeRec) {
            const dayIdx = diffDays(activeRec.start, refYmd) + 1;
            phaseLabel = `经期第 ${dayIdx} 天`;
            phaseDetail = '宜温饮静养，少受风寒';
        } else if (lastRec) {
            const ovu = addDaysYMD(nextPredictedStart, -14);
            const fStart = addDaysYMD(ovu, -4);
            const fEnd = addDaysYMD(ovu, 2);
            if (daysUntilNext <= 0) {
                phaseLabel = `预计晚 ${Math.abs(daysUntilNext)} 天`;
                phaseDetail = '作息与情绪波动均会影响节律';
            } else if (daysUntilNext <= 3) {
                phaseLabel = `距下次约 ${daysUntilNext} 天`;
                phaseDetail = '临近经期，注意保暖休息';
            } else if (refYmd >= fStart && refYmd <= fEnd) {
                phaseLabel = '易孕窗口期';
                phaseDetail = `预计下次来潮：${nextPredictedStart}`;
            } else {
                phaseLabel = '平稳安全期';
                phaseDetail = `距下次预计来潮 ${daysUntilNext} 天`;
            }
        }
        return { records, activeRec, lastRec, cycleLen, periodLen, nextPredictedStart, daysUntilNext, phaseLabel, phaseDetail };
    }

    function getDayPeriodClass(ymd, info) {
        for (const r of info.records) {
            const end = r.end || addDaysYMD(r.start, info.periodLen - 1);
            if (ymd >= r.start && ymd <= end) return 'is-actual';
        }
        if (info.nextPredictedStart) {
            const predEnd = addDaysYMD(info.nextPredictedStart, info.periodLen - 1);
            if (ymd >= info.nextPredictedStart && ymd <= predEnd) return 'is-predicted';
            const ovu = addDaysYMD(info.nextPredictedStart, -14);
            if (ymd >= addDaysYMD(ovu, -4) && ymd <= addDaysYMD(ovu, 2)) return 'is-fertile';
        }
        return '';
    }

    function computeAnniversaryMeta(item) {
        const today = formatYMD(new Date());
        const dObj = parseYMD(item.date);
        if (!dObj) return { tag: '', value: '--', unit: '', sub: '' };
        const rawDiff = diffDays(item.date, today);
        if (!item.repeatYearly) {
            return rawDiff >= 0
                ? { tag: '已过', value: `${rawDiff}`, unit: '天', sub: item.date }
                : { tag: '倒数', value: `${Math.abs(rawDiff)}`, unit: '天', sub: item.date };
        }
        const now = parseYMD(today);
        let next = new Date(now.getFullYear(), dObj.getMonth(), dObj.getDate());
        if (next.getTime() < now.getTime()) next = new Date(now.getFullYear() + 1, dObj.getMonth(), dObj.getDate());
        const left = Math.round((next.getTime() - now.getTime()) / 86400000);
        const passed = Math.max(0, rawDiff);
        if (left === 0) return { tag: '就在今日', value: '0', unit: '天', sub: `始于 ${item.date}` };
        return { tag: '还有', value: `${left}`, unit: '天', sub: `始于 ${item.date}${passed > 0 ? ` · 已过 ${passed} 天` : ''}` };
    }

    // ----------------------------------------------------------------------
    // 4. 纯白极简细线条 & 暗夜双主题样式
    // ----------------------------------------------------------------------
    const LIANLI_CSS = `
        #${OVERLAY_ID} {
            --ll-bg: #FFFFFF;
            --ll-surface: #FFFFFF;
            --ll-surface-2: #F7F7F8;
            --ll-ink: #18181B;
            --ll-muted: #71717A;
            --ll-soft: #A1A1AA;
            --ll-line: rgba(24, 24, 27, 0.11);
            --ll-line-strong: rgba(24, 24, 27, 0.28);
            --ll-accent: #18181B;
            --ll-accent-fg: #FFFFFF;
            --ll-rose: #C86D6B;
            --ll-rose-soft: rgba(200, 109, 107, 0.10);
            --ll-sage: #6E8A74;
            --ll-sage-soft: rgba(110, 138, 116, 0.11);
            --ll-paper-line: rgba(24, 24, 27, 0.08);
            --ll-ring: #D4D4D8;
            --ll-shadow: 0 6px 20px rgba(0, 0, 0, 0.04);
            position: fixed;
            inset: 0;
            z-index: 1058;
            display: none;
            flex-direction: column;
            background: var(--ll-bg);
            color: var(--ll-ink);
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
            overflow: hidden;
            -webkit-font-smoothing: antialiased;
        }
        html[data-ui-theme="night"] #${OVERLAY_ID} {
            --ll-bg: #0F1012;
            --ll-surface: #15161A;
            --ll-surface-2: #1D1F24;
            --ll-ink: #F4F4F5;
            --ll-muted: #8E8E93;
            --ll-soft: #5A5A60;
            --ll-line: rgba(244, 244, 245, 0.11);
            --ll-line-strong: rgba(244, 244, 245, 0.28);
            --ll-accent: #F4F4F5;
            --ll-accent-fg: #0F1012;
            --ll-rose: #D98583;
            --ll-rose-soft: rgba(217, 133, 131, 0.16);
            --ll-sage: #89A88F;
            --ll-sage-soft: rgba(137, 168, 143, 0.16);
            --ll-paper-line: rgba(244, 244, 245, 0.08);
            --ll-ring: #3F3F46;
            --ll-shadow: 0 10px 26px rgba(0, 0, 0, 0.35);
        }
        #${OVERLAY_ID}.active {
            display: flex;
            animation: llPageFade 0.2s ease;
        }
        @keyframes llPageFade {
            from { opacity: 0; transform: translateY(4px); }
            to { opacity: 1; transform: translateY(0); }
        }
        #${OVERLAY_ID} * { box-sizing: border-box; }

        /* 顶栏 */
        .ll-topbar {
            position: absolute;
            top: 0; left: 0; right: 0;
            z-index: 25;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: calc(env(safe-area-inset-top, 12px) + 10px) 16px 10px;
            pointer-events: none;
        }
        .ll-topbar.is-solid {
            position: relative;
            background: var(--ll-bg);
            border-bottom: 0.8px solid var(--ll-line);
            pointer-events: auto;
        }
        .ll-topbar-btn {
            pointer-events: auto;
            height: 29px;
            padding: 0 11px;
            border-radius: 999px;
            border: 0.8px solid var(--ll-line-strong);
            background: rgba(255, 255, 255, 0.84);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            color: var(--ll-ink);
            font-size: 11px;
            letter-spacing: 0.1em;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            cursor: pointer;
            transition: transform 0.14s ease, opacity 0.14s ease;
        }
        html[data-ui-theme="night"] .ll-topbar-btn {
            background: rgba(21, 22, 26, 0.82);
        }
        .ll-topbar-btn:active { transform: scale(0.95); }
        .ll-topbar-title {
            pointer-events: none;
            font-size: 12.5px;
            letter-spacing: 0.2em;
            font-weight: 500;
        }
        .ll-topbar-right { display: flex; gap: 6px; }

        .ll-scroll-shell {
            flex: 1;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            padding-bottom: calc(env(safe-area-inset-bottom, 16px) + 28px);
        }

        /* ================= 邀请页：纯白单屏双拼图 + 动态连理 ================= */
        .ll-invite-stage {
            position: relative;
            min-height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 76px 24px 96px;
        }
        /* 动态「连理」字样 */
        .ll-dyn-brand {
            display: flex;
            flex-direction: column;
            align-items: center;
            margin-bottom: 42px;
        }
        .ll-dyn-chars {
            display: inline-flex;
            align-items: center;
            gap: 18px;
            font-family: "Songti SC", "Noto Serif SC", "STSong", Georgia, serif;
            font-size: 32px;
            font-weight: 400;
            letter-spacing: 0.18em;
            color: var(--ll-ink);
        }
        .ll-dyn-char {
            display: inline-block;
            animation: llInkFloat 3.6s ease-in-out infinite;
        }
        .ll-dyn-char:last-child {
            animation-delay: -1.8s;
        }
        .ll-dyn-link-dot {
            width: 5px;
            height: 5px;
            border: 0.8px solid var(--ll-ink);
            transform: rotate(45deg);
            animation: llDiamondBreath 3.6s ease-in-out infinite;
        }
        .ll-dyn-hairline {
            margin-top: 10px;
            width: 66px;
            height: 0.8px;
            background: var(--ll-line-strong);
            position: relative;
            overflow: hidden;
        }
        .ll-dyn-hairline::after {
            content: '';
            position: absolute;
            top: 0; left: -40%;
            width: 40%;
            height: 100%;
            background: var(--ll-ink);
            animation: llHairlineGlide 2.8s ease-in-out infinite;
        }
        .ll-dyn-sub {
            margin-top: 8px;
            font-size: 9.5px;
            letter-spacing: 0.28em;
            color: var(--ll-muted);
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        @keyframes llInkFloat {
            0%, 100% { transform: translateY(0px); opacity: 0.94; }
            50% { transform: translateY(-4px); opacity: 1; }
        }
        @keyframes llDiamondBreath {
            0%, 100% { transform: rotate(45deg) scale(0.85); opacity: 0.45; }
            50% { transform: rotate(225deg) scale(1.1); opacity: 1; }
        }
        @keyframes llHairlineGlide {
            0% { left: -40%; }
            100% { left: 105%; }
        }

        /* 中间左右独立拼图槽 */
        .ll-invite-pair {
            display: flex;
            align-items: flex-start;
            justify-content: center;
            gap: 20px;
            width: 100%;
            max-width: 320px;
        }
        .ll-invite-slot {
            display: flex;
            flex-direction: column;
            align-items: center;
            width: 118px;
        }
        .ll-invite-svg-wrap {
            width: 104px;
            height: 104px;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 0.25s ease;
        }
        .ll-invite-svg-wrap.is-clickable { cursor: pointer; }
        .ll-invite-svg-wrap.is-clickable:active { transform: scale(0.95); }
        .ll-invite-name {
            margin-top: 12px;
            font-size: 12px;
            letter-spacing: 0.14em;
            color: var(--ll-ink);
            text-align: center;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .ll-invite-trigger-btn {
            margin-top: 10px;
            height: 27px;
            padding: 0 14px;
            border-radius: 999px;
            border: 0.8px solid var(--ll-line-strong);
            background: transparent;
            color: var(--ll-ink);
            font-size: 11px;
            letter-spacing: 0.14em;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease;
        }
        .ll-invite-trigger-btn.has-target {
            background: var(--ll-surface-2);
        }
        .ll-invite-confirm-corner {
            position: fixed;
            right: 20px;
            bottom: calc(env(safe-area-inset-bottom, 16px) + 22px);
            z-index: 24;
            height: 36px;
            padding: 0 18px;
            border-radius: 999px;
            border: 0.8px solid var(--ll-accent);
            background: var(--ll-accent);
            color: var(--ll-accent-fg);
            font-size: 12px;
            letter-spacing: 0.16em;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            box-shadow: var(--ll-shadow);
            transition: opacity 0.18s ease, transform 0.14s ease;
        }
        .ll-invite-confirm-corner:disabled {
            opacity: 0.28;
            cursor: not-allowed;
        }
        .ll-invite-confirm-corner:active:not(:disabled) { transform: scale(0.96); }

        /* 角色名字筛选弹窗 */
        .ll-modal-mask {
            position: fixed;
            inset: 0;
            z-index: 1068;
            background: rgba(0, 0, 0, 0.28);
            backdrop-filter: blur(3px);
            display: none;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        .ll-modal-mask.active { display: flex; }
        .ll-modal-card {
            width: 100%;
            max-width: 320px;
            background: var(--ll-surface);
            border: 0.8px solid var(--ll-line-strong);
            border-radius: 10px;
            padding: 16px;
            box-shadow: var(--ll-shadow);
        }
        .ll-filter-list {
            margin-top: 10px;
            max-height: 240px;
            overflow-y: auto;
            border-top: 0.6px solid var(--ll-line);
        }
        .ll-filter-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 10px 6px;
            border-bottom: 0.6px solid var(--ll-line);
            font-size: 12.5px;
            letter-spacing: 0.08em;
            cursor: pointer;
        }
        .ll-filter-row:hover { background: var(--ll-surface-2); }
        .ll-filter-row.is-picked { font-weight: 600; }
        .ll-filter-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            border: 0.8px solid var(--ll-line-strong);
        }
        .ll-filter-row.is-picked .ll-filter-dot {
            background: var(--ll-ink);
            border-color: var(--ll-ink);
        }

        /* ================= 主空间：背景墙 + 左下角探出双拼图 + 独立入口 ================= */
        .ll-home-hero-wrap {
            position: relative;
            width: 100%;
            margin-bottom: 54px;
        }
        .ll-home-wall {
            position: relative;
            width: 100%;
            height: 210px;
            background-color: var(--ll-surface-2);
            background-size: cover;
            background-position: center;
            border-bottom: 0.8px solid var(--ll-line);
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
        }
        .ll-home-wall-empty {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
            color: var(--ll-muted);
            font-size: 11px;
            letter-spacing: 0.16em;
            border: 0.8px dashed var(--ll-line-strong);
            padding: 12px 20px;
            border-radius: 6px;
            background: var(--ll-bg);
            opacity: 0.85;
        }
        /* 左下角探出背景墙底边的拼图锚点 */
        .ll-home-puzzle-anchor {
            position: absolute;
            left: 16px;
            bottom: -44px;
            z-index: 6;
            filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.12));
        }
        .ll-home-identity-bar {
            position: absolute;
            left: 174px;
            right: 16px;
            bottom: -42px;
            display: flex;
            flex-direction: column;
            justify-content: center;
            min-height: 40px;
        }
        .ll-home-names {
            font-size: 13px;
            font-weight: 500;
            letter-spacing: 0.1em;
            color: var(--ll-ink);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .ll-home-subline {
            margin-top: 3px;
            font-size: 10.5px;
            color: var(--ll-muted);
            letter-spacing: 0.08em;
            display: flex;
            align-items: center;
            gap: 6px;
        }

        /* 四个独立功能进入按钮 */
        .ll-home-entries {
            padding: 8px 16px 24px;
            max-width: 520px;
            margin: 0 auto;
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 11px;
        }
        .ll-entry-btn {
            position: relative;
            text-align: left;
            background: var(--ll-surface);
            border: 0.8px solid var(--ll-line);
            border-radius: 10px;
            padding: 16px 14px 14px;
            cursor: pointer;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            min-height: 118px;
            transition: border-color 0.16s ease, transform 0.14s ease;
        }
        .ll-entry-btn:hover { border-color: var(--ll-line-strong); }
        .ll-entry-btn:active { transform: scale(0.97); }
        .ll-entry-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
        }
        .ll-entry-icon {
            width: 22px;
            height: 22px;
            color: var(--ll-ink);
            stroke: currentColor;
            fill: none;
            stroke-width: 1.2;
        }
        .ll-entry-arrow {
            font-size: 11px;
            color: var(--ll-soft);
        }
        .ll-entry-title {
            margin-top: 14px;
            font-size: 14px;
            font-weight: 500;
            letter-spacing: 0.14em;
            color: var(--ll-ink);
        }
        .ll-entry-en {
            font-size: 8.5px;
            letter-spacing: 0.18em;
            color: var(--ll-soft);
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            margin-top: 2px;
        }
        .ll-entry-meta {
            margin-top: 8px;
            padding-top: 7px;
            border-top: 0.6px dashed var(--ll-line);
            font-size: 10.5px;
            color: var(--ll-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        /* 通用细线条组件 */
        .ll-sub-body {
            padding: 14px 16px 28px;
            max-width: 540px;
            margin: 0 auto;
            width: 100%;
        }
        .ll-card {
            background: var(--ll-surface);
            border: 0.8px solid var(--ll-line);
            border-radius: 10px;
            padding: 14px;
            margin-bottom: 12px;
        }
        .ll-section-head {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            padding-bottom: 8px;
            margin-bottom: 10px;
            border-bottom: 0.6px dashed var(--ll-line);
        }
        .ll-section-title {
            font-size: 12px;
            letter-spacing: 0.14em;
            font-weight: 600;
        }
        .ll-section-sub {
            font-size: 10px;
            color: var(--ll-muted);
            letter-spacing: 0.08em;
        }
        .ll-btn {
            height: 31px;
            padding: 0 12px;
            border-radius: 6px;
            border: 0.8px solid var(--ll-line-strong);
            background: transparent;
            color: var(--ll-ink);
            font-size: 11px;
            letter-spacing: 0.08em;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            transition: transform 0.12s ease, opacity 0.14s ease;
        }
        .ll-btn:active { transform: scale(0.96); }
        .ll-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .ll-btn-primary {
            background: var(--ll-accent);
            color: var(--ll-accent-fg);
            border-color: var(--ll-accent);
        }
        .ll-btn-rose {
            border-color: var(--ll-rose);
            color: var(--ll-rose);
            background: var(--ll-rose-soft);
        }
        .ll-btn-sm { height: 26px; padding: 0 9px; font-size: 10.5px; }
        .ll-input {
            width: 100%;
            background: var(--ll-bg);
            border: 0.8px solid var(--ll-line);
            border-radius: 6px;
            padding: 8px 10px;
            color: var(--ll-ink);
            font-size: 12.5px;
            outline: none;
            font-family: inherit;
        }
        .ll-input:focus { border-color: var(--ll-line-strong); }
        .ll-chip {
            padding: 3px 9px;
            border-radius: 999px;
            border: 0.7px solid var(--ll-line);
            font-size: 10.5px;
            color: var(--ll-muted);
            background: transparent;
            cursor: pointer;
        }
        .ll-chip.active {
            border-color: var(--ll-ink);
            color: var(--ll-ink);
            background: var(--ll-surface-2);
        }

        /* ================= 活页本日记 ================= */
        .ll-binder-toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            margin-bottom: 10px;
            flex-wrap: wrap;
        }
        .ll-binder-shell {
            position: relative;
            display: flex;
            background: var(--ll-surface);
            border: 0.8px solid var(--ll-line-strong);
            border-radius: 4px 10px 10px 4px;
            min-height: 450px;
            box-shadow: 4px 6px 0 var(--ll-surface-2), var(--ll-shadow);
            overflow: hidden;
        }
        /* 左侧活页装订环 */
        .ll-binder-spine {
            width: 28px;
            flex-shrink: 0;
            border-right: 0.8px solid var(--ll-line);
            background: var(--ll-surface-2);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-evenly;
            padding: 18px 0;
            user-select: none;
        }
        .ll-binder-ring {
            position: relative;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            border: 1px solid var(--ll-line-strong);
            background: var(--ll-bg);
        }
        .ll-binder-ring::before {
            content: '';
            position: absolute;
            left: -10px;
            top: 4px;
            width: 15px;
            height: 2px;
            border-radius: 2px;
            background: var(--ll-ring);
        }
        /* 纸面内容区 */
        .ll-binder-paper {
            position: relative;
            flex: 1;
            min-height: 450px;
            padding: 16px 16px 20px;
            background-image: repeating-linear-gradient(
                to bottom,
                transparent 0px,
                transparent 31px,
                var(--ll-paper-line) 31px,
                var(--ll-paper-line) 32px
            );
            background-position: 0 54px;
            overflow: hidden;
        }
        .ll-paper-head {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            padding-bottom: 8px;
            border-bottom: 0.8px solid var(--ll-line);
            margin-bottom: 8px;
            position: relative;
            z-index: 2;
        }
        .ll-paper-date {
            font-size: 11px;
            letter-spacing: 0.14em;
            color: var(--ll-muted);
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .ll-paper-author-tag {
            font-size: 10.5px;
            letter-spacing: 0.12em;
            color: var(--ll-ink);
            border: 0.7px solid var(--ll-line-strong);
            padding: 1px 7px;
            border-radius: 999px;
        }
        .ll-paper-title-input {
            position: relative;
            z-index: 2;
            width: 100%;
            border: none;
            background: transparent;
            color: var(--ll-ink);
            font-family: "Songti SC", "Noto Serif SC", "STSong", Georgia, serif;
            font-size: 16px;
            font-weight: 500;
            letter-spacing: 0.1em;
            padding: 4px 0;
            outline: none;
        }
        .ll-paper-textarea {
            position: relative;
            z-index: 2;
            width: 100%;
            min-height: 340px;
            border: none;
            background: transparent;
            color: var(--ll-ink);
            font-family: "Songti SC", "Noto Serif SC", "Kaiti SC", Georgia, serif;
            font-size: 14px;
            line-height: 32px;
            letter-spacing: 0.06em;
            resize: none;
            outline: none;
        }
        /* 涂鸦透明画布层 */
        .ll-doodle-canvas {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            z-index: 4;
            touch-action: none;
            pointer-events: none;
        }
        .ll-doodle-canvas.is-drawing {
            pointer-events: auto;
            cursor: crosshair;
        }
        /* 可拖拽便签 */
        .ll-sticky-note {
            position: absolute;
            z-index: 6;
            width: 126px;
            min-height: 68px;
            padding: 8px 9px 9px;
            border: 0.8px solid var(--ll-line-strong);
            border-radius: 2px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.07);
            cursor: grab;
            touch-action: none;
            user-select: none;
        }
        .ll-sticky-note:active { cursor: grabbing; }
        .ll-sticky-note.tone-snow { background: #FFFFFF; color: #18181B; }
        .ll-sticky-note.tone-mist { background: #F4F4F5; color: #18181B; }
        .ll-sticky-note.tone-blush { background: #FDF2F2; color: #3F2424; }
        .ll-sticky-note.tone-ice { background: #F2F6FA; color: #1F2D3D; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-snow { background: #22242A; color: #F4F4F5; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-mist { background: #1B1D22; color: #E4E4E7; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-blush { background: #2B1F21; color: #F5E6E6; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-ice { background: #1D252E; color: #E6EFF8; }
        .ll-sticky-note::before {
            content: '';
            position: absolute;
            top: -5px;
            left: 50%;
            transform: translateX(-50%);
            width: 28px;
            height: 8px;
            background: rgba(161, 161, 170, 0.28);
            border: 0.5px solid var(--ll-line);
        }
        .ll-sticky-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 9px;
            opacity: 0.65;
            margin-bottom: 4px;
            letter-spacing: 0.08em;
        }
        .ll-sticky-del {
            border: none;
            background: none;
            color: inherit;
            font-size: 12px;
            line-height: 1;
            cursor: pointer;
            padding: 0 2px;
        }
        .ll-sticky-body {
            font-size: 11px;
            line-height: 1.5;
            word-break: break-word;
            font-family: "Songti SC", "Noto Serif SC", serif;
        }

        .ll-doodle-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 8px 10px;
            margin-top: 10px;
            border: 0.8px solid var(--ll-line);
            border-radius: 8px;
            background: var(--ll-surface);
            flex-wrap: wrap;
        }
        .ll-color-dot {
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 1.2px solid var(--ll-line-strong);
            cursor: pointer;
            padding: 0;
        }
        .ll-color-dot.active { outline: 1.5px solid var(--ll-ink); outline-offset: 2px; }

        /* ================= 生理期日历 ================= */
        .ll-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; }
        .ll-cal-wk { font-size: 9.5px; color: var(--ll-muted); padding-bottom: 4px; }
        .ll-cal-day {
            position: relative;
            height: 31px;
            border-radius: 6px;
            border: 0.6px solid transparent;
            background: transparent;
            color: var(--ll-ink);
            font-size: 11px;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
        }
        .ll-cal-day.is-empty { pointer-events: none; }
        .ll-cal-day.is-actual { background: var(--ll-rose-soft); color: var(--ll-rose); border-color: rgba(200,109,107,0.35); font-weight: 600; }
        .ll-cal-day.is-predicted { border: 0.8px dashed var(--ll-rose); color: var(--ll-rose); }
        .ll-cal-day.is-fertile { background: var(--ll-sage-soft); color: var(--ll-sage); }
        .ll-cal-day.is-today { text-decoration: underline; text-underline-offset: 3px; }
        .ll-cal-day.is-selected { border: 1px solid var(--ll-ink) !important; }
        .ll-cal-day.has-log::after { content: ''; position: absolute; bottom: 3px; width: 3px; height: 3px; border-radius: 50%; background: var(--ll-ink); }

        /* ================= 纪念日 ================= */
        .ll-anni-card {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 13px;
            border: 0.8px solid var(--ll-line);
            border-radius: 9px;
            background: var(--ll-surface);
            margin-bottom: 9px;
        }
        .ll-anni-num-box {
            text-align: right;
            flex-shrink: 0;
            border-left: 0.6px solid var(--ll-line);
            padding-left: 12px;
        }

        /* ================= 游戏：五子棋 & 你画我猜 ================= */
        .ll-gomoku-wrap {
            width: 100%;
            max-width: 352px;
            margin: 0 auto;
            aspect-ratio: 1 / 1;
            border: 0.8px solid var(--ll-line-strong);
            border-radius: 8px;
            background: var(--ll-surface);
            padding: 6px;
        }
        #ll-gomoku-canvas {
            width: 100%;
            height: 100%;
            display: block;
            touch-action: manipulation;
            cursor: pointer;
        }
        .ll-draw-board-wrap {
            width: 100%;
            height: 290px;
            border: 0.8px solid var(--ll-line-strong);
            border-radius: 8px;
            background: #FFFFFF;
            overflow: hidden;
            position: relative;
        }
        html[data-ui-theme="night"] .ll-draw-board-wrap {
            background: #1B1D22;
        }
        #ll-draw-canvas {
            width: 100%;
            height: 100%;
            display: block;
            touch-action: none;
            cursor: crosshair;
        }

        /* 底部设置弹窗 & 轻提示 */
        .ll-sheet-backdrop {
            position: fixed;
            inset: 0;
            z-index: 1065;
            background: rgba(0, 0, 0, 0.34);
            display: none;
            align-items: flex-end;
            justify-content: center;
        }
        .ll-sheet-backdrop.active { display: flex; }
        .ll-sheet {
            width: 100%;
            max-width: 520px;
            background: var(--ll-surface);
            color: var(--ll-ink);
            border-top: 0.8px solid var(--ll-line-strong);
            border-radius: 14px 14px 0 0;
            padding: 16px 18px calc(env(safe-area-inset-bottom, 16px) + 18px);
        }
        #ll-mini-toast {
            position: fixed;
            left: 50%;
            bottom: 34px;
            transform: translateX(-50%) translateY(10px);
            z-index: 1075;
            padding: 7px 14px;
            border-radius: 999px;
            background: var(--ll-accent);
            color: var(--ll-accent-fg);
            font-size: 11px;
            letter-spacing: 0.1em;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s ease, transform 0.2s ease;
        }
        #ll-mini-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

        /* 单聊卡片（纯白/暗夜细线） */
        .ll-chat-card {
            width: 226px;
            background: #FFFFFF;
            color: #18181B;
            border: 0.8px solid rgba(24, 24, 27, 0.16);
            border-radius: 10px;
            padding: 11px 12px;
            cursor: pointer;
            box-shadow: 0 4px 14px rgba(0, 0, 0, 0.04);
        }
        html[data-ui-theme="night"] .ll-chat-card {
            background: #17181C;
            color: #F4F4F5;
            border-color: rgba(244, 244, 245, 0.16);
        }
        .ll-chat-card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 9.5px;
            letter-spacing: 0.14em;
            opacity: 0.65;
            padding-bottom: 6px;
            margin-bottom: 7px;
            border-bottom: 0.6px dashed rgba(128, 128, 128, 0.35);
        }
        .ll-chat-card-title { font-size: 12.5px; font-weight: 600; letter-spacing: 0.06em; margin-bottom: 4px; }
        .ll-chat-card-body { font-size: 11.5px; line-height: 1.55; opacity: 0.84; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .ll-chat-card-foot { margin-top: 8px; padding-top: 6px; border-top: 0.6px solid rgba(128, 128, 128, 0.16); font-size: 9.5px; opacity: 0.6; display: flex; justify-content: space-between; }
    `;

    BUS.mountStyle('dossier-lianli-style', LIANLI_CSS);

    // ----------------------------------------------------------------------
    // 5. 挂载根容器
    // ----------------------------------------------------------------------
    BUS.mountHtml(OVERLAY_ID, `
        <div id="${OVERLAY_ID}" aria-hidden="true">
            <div class="ll-topbar" id="ll-topbar"></div>
            <div class="ll-scroll-shell" id="ll-scroll-shell"></div>
            <input type="file" id="ll-wall-file-input" accept="image/*" style="display:none;" />
            <div class="ll-modal-mask" id="ll-char-filter-modal"></div>
            <div class="ll-sheet-backdrop" id="ll-settings-sheet"></div>
            <div id="ll-mini-toast"></div>
        </div>
    `);

    // ----------------------------------------------------------------------
    // 6. 不规则拼图渲染（3凹1凸 + 3凸1凹）
    // ----------------------------------------------------------------------
    function renderSinglePieceSvg(side, person, uidSuffix) {
        const isNight = CORE.getTheme() === 'night';
        const stroke = isNight ? 'rgba(244,244,245,0.68)' : 'rgba(24,24,27,0.48)';
        const fill = isNight ? '#1D1F24' : '#FAFAFA';
        const textFill = isNight ? '#F4F4F5' : '#18181B';
        const path = side === 'left' ? PUZZLE_LEFT_PATH : PUZZLE_RIGHT_PATH;
        const vb = side === 'left' ? '12 12 86 72' : '80 -2 86 100';
        const imgBox = side === 'left' ? { x: 14, y: 14, w: 84, h: 68, tx: 50, ty: 54 } : { x: 80, y: 0, w: 86, h: 96, tx: 120, ty: 55 };
        const clipId = `ll-clip-${side}-${uidSuffix}`;
        const initial = person ? escHtml((person.name || '?').slice(0, 1)) : '+';

        return `
            <svg width="94" height="94" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" style="overflow:visible;">
                <defs><clipPath id="${clipId}"><path d="${path}" /></clipPath></defs>
                <g clip-path="url(#${clipId})">
                    <rect x="${imgBox.x}" y="${imgBox.y}" width="${imgBox.w}" height="${imgBox.h}" fill="${fill}" />
                    ${person && person.avatar
                        ? `<image href="${escHtml(person.avatar)}" x="${imgBox.x}" y="${imgBox.y}" width="${imgBox.w}" height="${imgBox.h}" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="${imgBox.tx}" y="${imgBox.ty}" text-anchor="middle" font-size="${person ? 22 : 20}" fill="${textFill}" opacity="${person ? 0.85 : 0.38}" font-family="Songti SC, serif">${initial}</text>`
                    }
                </g>
                <path d="${path}" fill="none" stroke="${stroke}" stroke-width="1.35" stroke-linejoin="round" ${!person ? 'stroke-dasharray="3 2.5"' : ''} />
            </svg>
        `;
    }

    function renderInterlockedPuzzleSvg(user, partner) {
        const isNight = CORE.getTheme() === 'night';
        const seamStroke = isNight ? 'rgba(244,244,245,0.86)' : 'rgba(255,255,255,0.96)';
        const rimStroke = isNight ? 'rgba(244,244,245,0.38)' : 'rgba(24,24,27,0.34)';
        const fillL = isNight ? '#22242A' : '#F4F4F5';
        const fillR = isNight ? '#272930' : '#ECECEF';
        const textFill = isNight ? '#F4F4F5' : '#18181B';

        return `
            <svg width="148" height="90" viewBox="10 -3 158 102" xmlns="http://www.w3.org/2000/svg" aria-label="咬合拼图头像">
                <defs>
                    <clipPath id="ll-lock-left"><path d="${PUZZLE_LEFT_PATH}" /></clipPath>
                    <clipPath id="ll-lock-right"><path d="${PUZZLE_RIGHT_PATH}" /></clipPath>
                </defs>
                <!-- 左块（3凹1凸） -->
                <g clip-path="url(#ll-lock-left)">
                    <rect x="14" y="14" width="84" height="68" fill="${fillL}" />
                    ${user.avatar
                        ? `<image href="${escHtml(user.avatar)}" x="14" y="14" width="84" height="68" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="50" y="54" text-anchor="middle" font-size="22" fill="${textFill}" font-family="Songti SC, serif">${escHtml((user.name || '我').slice(0, 1))}</text>`
                    }
                </g>
                <!-- 右块（3凸1凹） -->
                <g clip-path="url(#ll-lock-right)">
                    <rect x="80" y="0" width="86" height="96" fill="${fillR}" />
                    ${partner.avatar
                        ? `<image href="${escHtml(partner.avatar)}" x="80" y="0" width="86" height="96" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="122" y="55" text-anchor="middle" font-size="22" fill="${textFill}" font-family="Songti SC, serif">${escHtml((partner.name || '伴').slice(0, 1))}</text>`
                    }
                </g>
                <!-- 清晰双层细线描边 -->
                <path d="${PUZZLE_LEFT_PATH}" fill="none" stroke="${seamStroke}" stroke-width="2" stroke-linejoin="round" />
                <path d="${PUZZLE_RIGHT_PATH}" fill="none" stroke="${seamStroke}" stroke-width="2" stroke-linejoin="round" />
                <path d="${PUZZLE_LEFT_PATH}" fill="none" stroke="${rimStroke}" stroke-width="0.9" stroke-linejoin="round" />
                <path d="${PUZZLE_RIGHT_PATH}" fill="none" stroke="${rimStroke}" stroke-width="0.9" stroke-linejoin="round" />
            </svg>
        `;
    }

    // ----------------------------------------------------------------------
    // 7. 顶栏与各独立页面渲染
    // ----------------------------------------------------------------------
    function renderAll() {
        const topbar = document.getElementById('ll-topbar');
        const shell = document.getElementById('ll-scroll-shell');
        if (!topbar || !shell) return;

        const partner = getPartnerInfo();
        if (!partner) {
            topbar.className = 'll-topbar';
            topbar.innerHTML = `<button class="ll-topbar-btn" id="ll-btn-close">← 返回</button><div></div>`;
            shell.innerHTML = renderInvitePage();
            renderCharFilterModal();
            return;
        }

        const user = getUserInfo();

        if (ui.activeView === 'home') {
            topbar.className = 'll-topbar';
            topbar.innerHTML = `
                <button class="ll-topbar-btn" id="ll-btn-close">← 返回</button>
                <div class="ll-topbar-right">
                    <button class="ll-topbar-btn" id="ll-btn-upload-wall">换背景</button>
                    <button class="ll-topbar-btn" id="ll-btn-chat">私语</button>
                    <button class="ll-topbar-btn" id="ll-btn-settings">设置</button>
                </div>
            `;
            shell.innerHTML = renderHomeView(user, partner);
            return;
        }

        const titleMap = { diary: '连理 · 活页日记', period: '连理 · 生理期', anniversary: '连理 · 纪念日', game: '连理 · 双人游戏' };
        topbar.className = 'll-topbar is-solid';
        topbar.innerHTML = `
            <button class="ll-topbar-btn" id="ll-btn-back-home">← 连理</button>
            <div class="ll-topbar-title">${titleMap[ui.activeView] || '连理'}</div>
            <div style="width:62px;"></div>
        `;

        if (ui.activeView === 'diary') {
            shell.innerHTML = renderDiaryPage(user, partner);
            initDiaryDoodleCanvas();
            bindStickyDragHandlers();
        } else if (ui.activeView === 'period') {
            shell.innerHTML = renderPeriodPage(partner);
        } else if (ui.activeView === 'anniversary') {
            shell.innerHTML = renderAnniversaryPage();
        } else if (ui.activeView === 'game') {
            shell.innerHTML = renderGamePage(user, partner);
            if (ui.gameMode === 'gomoku') drawGomokuBoard();
            if (ui.gameMode === 'draw' && ui.drawSubMode === 'userDraw') initDrawGameCanvas();
        }
    }

    // ---- 邀请页：动态连理 + 左我右邀两块拼图 + 右下角确认邀请 ----
    function renderInvitePage() {
        const user = getUserInfo();
        const picked = ui.selectedInviteCharId ? getPartnerInfo(ui.selectedInviteCharId) : null;
        return `
            <div class="ll-invite-stage">
                <div class="ll-dyn-brand">
                    <div class="ll-dyn-chars">
                        <span class="ll-dyn-char">连</span>
                        <span class="ll-dyn-link-dot"></span>
                        <span class="ll-dyn-char">理</span>
                    </div>
                    <div class="ll-dyn-hairline"></div>
                    <div class="ll-dyn-sub">ONLY ONE · SPACE</div>
                </div>

                <div class="ll-invite-pair">
                    <div class="ll-invite-slot">
                        <div class="ll-invite-svg-wrap">
                            ${renderSinglePieceSvg('left', user, 'invL')}
                        </div>
                        <div class="ll-invite-name">${escHtml(user.name)}</div>
                    </div>

                    <div class="ll-invite-slot">
                        <div class="ll-invite-svg-wrap is-clickable" id="ll-open-char-filter" title="选择邀请对象">
                            ${renderSinglePieceSvg('right', picked, 'invR')}
                        </div>
                        <button type="button" class="ll-invite-trigger-btn ${picked ? 'has-target' : ''}" id="ll-btn-open-filter">
                            ${picked ? escHtml(picked.name) : '邀请'}
                        </button>
                    </div>
                </div>

                <button type="button" class="ll-invite-confirm-corner" id="ll-btn-confirm-invite" ${!picked || ui.inviteLoading ? 'disabled' : ''}>
                    ${ui.inviteLoading ? '递笺中...' : '确认邀请 →'}
                </button>
            </div>
        `;
    }

    function renderCharFilterModal() {
        const modal = document.getElementById('ll-char-filter-modal');
        if (!modal) return;
        if (!ui.inviteFilterOpen) {
            modal.classList.remove('active');
            modal.innerHTML = '';
            return;
        }
        const chars = CORE.getCharacters();
        const kw = ui.inviteSearch.trim().toLowerCase();
        const filtered = chars.filter(c => {
            const name = CORE.getCharName(c.id).toLowerCase();
            return !kw || name.includes(kw);
        });
        modal.innerHTML = `
            <div class="ll-modal-card" onclick="event.stopPropagation()">
                <div class="ll-section-head">
                    <span class="ll-section-title">筛选角色名字</span>
                    <button class="ll-btn ll-btn-sm" id="ll-close-char-filter">关闭</button>
                </div>
                <input class="ll-input" id="ll-char-search-input" type="text" placeholder="输入名字筛选..." value="${escHtml(ui.inviteSearch)}" />
                <div class="ll-filter-list">
                    ${filtered.length === 0
                        ? `<div style="padding:18px 0;text-align:center;font-size:11.5px;color:var(--ll-muted);">暂无匹配角色</div>`
                        : filtered.map(c => {
                            const nm = CORE.getCharName(c.id);
                            const sel = ui.selectedInviteCharId === c.id ? 'is-picked' : '';
                            return `
                                <div class="ll-filter-row ${sel}" data-ll-select-char="${escHtml(c.id)}">
                                    <span>${escHtml(nm)}</span>
                                    <span class="ll-filter-dot"></span>
                                </div>
                            `;
                        }).join('')
                    }
                </div>
            </div>
        `;
        modal.classList.add('active');
        const inp = document.getElementById('ll-char-search-input');
        if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
        }
    }

    // ---- 主空间页：纯本地上传背景墙 + 左下角探出双拼图 + 四个独立进入按钮 ----
    function renderHomeView(user, partner) {
        const periodInfo = computePeriodStatus();
        const nextAnni = state.anniversaries[0]
            ? `${state.anniversaries[0].title} · ${computeAnniversaryMeta(state.anniversaries[0]).tag}${computeAnniversaryMeta(state.anniversaries[0]).value}天`
            : `缔结已第 ${getTogetherDays()} 天`;
        const diarySummary = state.diaries.length > 0
            ? `共 ${state.diaries.length} 页活页 · ${(state.diaries[0].text || '可书写 / 涂鸦 / 贴便签').slice(0, 12)}`
            : '空白活页本';

        return `
            <div class="ll-home-hero-wrap">
                <div class="ll-home-wall" id="ll-home-wall-box" style="${state.wallCustomImage ? `background-image:url('${state.wallCustomImage}')` : ''}">
                    ${state.wallCustomImage ? '' : `
                        <div class="ll-home-wall-empty">
                            <span>＋ 上传本地背景图</span>
                        </div>
                    `}
                </div>

                <!-- 左下角且偏下超出背景墙底边的双拼图头像 -->
                <div class="ll-home-puzzle-anchor">
                    ${renderInterlockedPuzzleSvg(user, partner)}
                </div>

                <div class="ll-home-identity-bar">
                    <div class="ll-home-names">${escHtml(user.name)} &amp; ${escHtml(partner.name)}</div>
                    <div class="ll-home-subline">
                        <span>相守 ${getTogetherDays()} 日</span>
                        <span>·</span>
                        <span>${escHtml(state.coupleMotto || '岁岁常安')}</span>
                    </div>
                </div>
            </div>

            <div class="ll-home-entries">
                <button type="button" class="ll-entry-btn" data-ll-enter="diary">
                    <div>
                        <div class="ll-entry-top">
                            <svg class="ll-entry-icon" viewBox="0 0 24 24"><path d="M5 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5V3zm-2 4h3m-3 5h3m-3 5h3M9 8h6M9 12h6M9 16h4"/></svg>
                            <span class="ll-entry-arrow">↗</span>
                        </div>
                        <div class="ll-entry-title">日记</div>
                        <div class="ll-entry-en">LOOSE-LEAF</div>
                    </div>
                    <div class="ll-entry-meta">${escHtml(diarySummary)}</div>
                </button>

                <button type="button" class="ll-entry-btn" data-ll-enter="period">
                    <div>
                        <div class="ll-entry-top">
                            <svg class="ll-entry-icon" viewBox="0 0 24 24"><path d="M12 3.5C12 3.5 6.5 10 6.5 14.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3.5 12 3.5z"/></svg>
                            <span class="ll-entry-arrow">↗</span>
                        </div>
                        <div class="ll-entry-title">生理期</div>
                        <div class="ll-entry-en">CYCLE</div>
                    </div>
                    <div class="ll-entry-meta">${escHtml(periodInfo.phaseLabel)}</div>
                </button>

                <button type="button" class="ll-entry-btn" data-ll-enter="anniversary">
                    <div>
                        <div class="ll-entry-top">
                            <svg class="ll-entry-icon" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="1.5"/><path d="M3.5 9.5h17M8 3v3M16 3v3M12 13v4M10 15h4"/></svg>
                            <span class="ll-entry-arrow">↗</span>
                        </div>
                        <div class="ll-entry-title">纪念日</div>
                        <div class="ll-entry-en">ANNIVERSARY</div>
                    </div>
                    <div class="ll-entry-meta">${escHtml(nextAnni)}</div>
                </button>

                <button type="button" class="ll-entry-btn" data-ll-enter="game">
                    <div>
                        <div class="ll-entry-top">
                            <svg class="ll-entry-icon" viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.2"/><circle cx="15.5" cy="15.5" r="3.2"/><path d="M4 19.5h16M4 4.5h16" stroke-dasharray="2 3"/></svg>
                            <span class="ll-entry-arrow">↗</span>
                        </div>
                        <div class="ll-entry-title">游戏</div>
                        <div class="ll-entry-en">GOMOKU · DRAW</div>
                    </div>
                    <div class="ll-entry-meta">五子棋 · 你画我猜</div>
                </button>
            </div>
        `;
    }

    // ---- 独立页 1：活页本日记（写字 + 涂鸦 + 可拖拽便签） ----
    function renderDiaryPage(user, partner) {
        if (state.diaries.length === 0) state.diaries.push(createBlankPage('self'));
        if (ui.pageIndex >= state.diaries.length) ui.pageIndex = state.diaries.length - 1;
        if (ui.pageIndex < 0) ui.pageIndex = 0;
        const page = state.diaries[ui.pageIndex];
        const authorName = page.author === 'partner' ? partner.name : user.name;
        const isDoodle = ui.diaryTool === 'doodle';

        return `
            <div class="ll-sub-body">
                <div class="ll-binder-toolbar">
                    <div style="display:flex;align-items:center;gap:6px;">
                        <button class="ll-btn ll-btn-sm" id="ll-page-prev" ${ui.pageIndex <= 0 ? 'disabled' : ''}>‹ 上一页</button>
                        <span style="font-size:11px;color:var(--ll-muted);letter-spacing:0.1em;font-family:monospace;">
                            ${String(ui.pageIndex + 1).padStart(2, '0')} / ${String(state.diaries.length).padStart(2, '0')}
                        </span>
                        <button class="ll-btn ll-btn-sm" id="ll-page-next" ${ui.pageIndex >= state.diaries.length - 1 ? 'disabled' : ''}>下一页 ›</button>
                    </div>
                    <div style="display:flex;gap:6px;">
                        <button class="ll-btn ll-btn-sm" id="ll-page-new">＋ 新页</button>
                        <button class="ll-btn ll-btn-sm" id="ll-page-ai-write" ${ui.diaryAiLoading ? 'disabled' : ''}>
                            ${ui.diaryAiLoading ? '执笔中...' : `请 ${escHtml(partner.name)} 写一页`}
                        </button>
                    </div>
                </div>

                <!-- 打开的活页纸 -->
                <div class="ll-binder-shell">
                    <div class="ll-binder-spine">
                        ${Array.from({ length: 7 }).map(() => `<span class="ll-binder-ring"></span>`).join('')}
                    </div>
                    <div class="ll-binder-paper" id="ll-binder-paper">
                        <div class="ll-paper-head">
                            <span class="ll-paper-date">${escHtml(page.date)}</span>
                            <span class="ll-paper-author-tag">${escHtml(authorName)} 记</span>
                        </div>
                        <input class="ll-paper-title-input" id="ll-paper-title" type="text" placeholder="写一行标题或今日小记..." value="${escHtml(page.title || '')}" />
                        <textarea class="ll-paper-textarea" id="ll-paper-text" placeholder="在这页纸上写下今天的事...">${escHtml(page.text || '')}</textarea>

                        <!-- 涂鸦透明图层 -->
                        <canvas class="ll-doodle-canvas ${isDoodle ? 'is-drawing' : ''}" id="ll-doodle-canvas"></canvas>

                        <!-- 纸面便签 -->
                        ${(page.notes || []).map(n => `
                            <div class="ll-sticky-note tone-${escHtml(n.tone || 'snow')}"
                                 data-ll-note-id="${escHtml(n.id)}"
                                 style="left:${Number(n.x || 52)}%;top:${Number(n.y || 54)}%;transform:rotate(${Number(n.rot || 0)}deg);">
                                <div class="ll-sticky-head">
                                    <span>${escHtml(n.author === 'partner' ? partner.name : user.name)}</span>
                                    <button type="button" class="ll-sticky-del" data-ll-del-note="${escHtml(n.id)}" title="撕掉">×</button>
                                </div>
                                <div class="ll-sticky-body">${escHtml(n.text)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- 底部工具栏：写字 / 涂鸦 / 贴便签 / 发至单聊 -->
                <div class="ll-doodle-bar">
                    <div style="display:flex;gap:5px;flex-wrap:wrap;">
                        <button class="ll-btn ll-btn-sm ${!isDoodle ? 'll-btn-primary' : ''}" id="ll-tool-write">写字</button>
                        <button class="ll-btn ll-btn-sm ${isDoodle ? 'll-btn-primary' : ''}" id="ll-tool-doodle">涂鸦</button>
                        <button class="ll-btn ll-btn-sm" id="ll-tool-add-note">贴便签</button>
                        <button class="ll-btn ll-btn-sm" id="ll-tool-ai-note" ${ui.diaryAiLoading ? 'disabled' : ''}>TA 贴便签</button>
                    </div>
                    <div style="display:flex;gap:5px;">
                        <button class="ll-btn ll-btn-sm" id="ll-page-share">发至单聊</button>
                        <button class="ll-btn ll-btn-sm" id="ll-page-del" style="opacity:0.65;">撕页</button>
                    </div>
                </div>

                ${isDoodle ? `
                    <div class="ll-doodle-bar" style="margin-top:8px;">
                        <div style="display:flex;align-items:center;gap:8px;">
                            ${['#18181B', '#71717A', '#C86D6B', '#4B6B8A'].map(col => `
                                <button type="button" class="ll-color-dot ${!ui.doodleEraser && ui.doodleColor === col ? 'active' : ''}" data-ll-doodle-col="${col}" style="background:${col};"></button>
                            `).join('')}
                            <button class="ll-btn ll-btn-sm ${ui.doodleEraser ? 'll-btn-primary' : ''}" id="ll-doodle-eraser">橡皮</button>
                        </div>
                        <button class="ll-btn ll-btn-sm" id="ll-doodle-clear">清空本页涂鸦</button>
                    </div>
                ` : ''}
            </div>
        `;
    }

    // ---- 独立页 2：生理期 ----
    function renderPeriodPage(partner) {
        const info = computePeriodStatus();
        const todayYmd = formatYMD(new Date());
        const year = ui.calYear;
        const month = ui.calMonth;
        const startWeekday = new Date(year, month, 1).getDay();
        const totalDays = new Date(year, month + 1, 0).getDate();
        const selLog = state.period.logs[ui.selectedDay] || { symptoms: [], note: '' };

        let cellsHtml = '';
        for (let i = 0; i < startWeekday; i++) cellsHtml += `<div class="ll-cal-day is-empty"></div>`;
        for (let day = 1; day <= totalDays; day++) {
            const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const cls = [
                'll-cal-day',
                getDayPeriodClass(ymd, info),
                ymd === todayYmd ? 'is-today' : '',
                ymd === ui.selectedDay ? 'is-selected' : '',
                (state.period.logs[ymd] && (state.period.logs[ymd].symptoms?.length || state.period.logs[ymd].note)) ? 'has-log' : ''
            ].filter(Boolean).join(' ');
            cellsHtml += `<button type="button" class="${cls}" data-ll-day="${ymd}">${day}</button>`;
        }

        return `
            <div class="ll-sub-body">
                <div class="ll-card">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                        <div>
                            <div style="font-size:15px;font-weight:600;color:var(--ll-rose);letter-spacing:0.08em;margin-bottom:3px;">${escHtml(info.phaseLabel)}</div>
                            <div style="font-size:11px;color:var(--ll-muted);">${escHtml(info.phaseDetail)}</div>
                        </div>
                        <button class="ll-btn ${info.activeRec ? '' : 'll-btn-rose'}" id="ll-btn-toggle-period">
                            ${info.activeRec ? '标记结束' : '今日来潮'}
                        </button>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:11px;padding-top:10px;border-top:0.6px dashed var(--ll-line);flex-wrap:wrap;">
                        <div style="display:flex;gap:12px;font-size:11px;color:var(--ll-muted);">
                            <span>周期 <input id="ll-cycle-len" type="number" min="20" max="45" value="${info.cycleLen}" style="width:42px;text-align:center;background:var(--ll-bg);border:0.7px solid var(--ll-line);border-radius:4px;color:var(--ll-ink);padding:2px;" /> 天</span>
                            <span>行经 <input id="ll-period-len" type="number" min="2" max="10" value="${info.periodLen}" style="width:38px;text-align:center;background:var(--ll-bg);border:0.7px solid var(--ll-line);border-radius:4px;color:var(--ll-ink);padding:2px;" /> 天</span>
                        </div>
                        <button class="ll-btn ll-btn-sm" id="ll-btn-period-ping">同步给 ${escHtml(partner.name)}</button>
                    </div>
                </div>

                <div class="ll-card">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:12px;letter-spacing:0.12em;">
                        <button class="ll-btn ll-btn-sm" id="ll-cal-prev">‹</button>
                        <span>${year} 年 ${month + 1} 月</span>
                        <button class="ll-btn ll-btn-sm" id="ll-cal-next">›</button>
                    </div>
                    <div class="ll-cal-grid">
                        ${['日', '一', '二', '三', '四', '五', '六'].map(w => `<div class="ll-cal-wk">${w}</div>`).join('')}
                        ${cellsHtml}
                    </div>
                </div>

                <div class="ll-card">
                    <div class="ll-section-head">
                        <span class="ll-section-title">${escHtml(ui.selectedDay)} 体感</span>
                        <button class="ll-btn ll-btn-sm" id="ll-btn-mark-selected-start">设为来潮日</button>
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
                        ${SYMPTOM_TAGS.map(tag => `<button type="button" class="ll-chip ${(selLog.symptoms || []).includes(tag) ? 'active' : ''}" data-ll-symptom="${tag}">${tag}</button>`).join('')}
                    </div>
                    <div style="display:flex;gap:8px;">
                        <input class="ll-input" id="ll-period-note-input" type="text" placeholder="写下今天的感觉..." value="${escHtml(selLog.note || '')}" />
                        <button class="ll-btn ll-btn-primary" id="ll-btn-save-period-log" style="flex-shrink:0;">保存</button>
                    </div>
                </div>
            </div>
        `;
    }

    // ---- 独立页 3：纪念日 ----
    function renderAnniversaryPage() {
        const primaryMeta = computeAnniversaryMeta({ title: '缔结连理日', date: state.startDate || formatYMD(new Date()), repeatYearly: true });
        return `
            <div class="ll-sub-body">
                <div class="ll-anni-card" style="border-color:var(--ll-line-strong);">
                    <div>
                        <div style="font-size:13.5px;font-weight:600;letter-spacing:0.1em;margin-bottom:3px;">缔结连理日</div>
                        <div style="font-size:10.5px;color:var(--ll-muted);">${escHtml(primaryMeta.sub)}</div>
                    </div>
                    <div class="ll-anni-num-box">
                        <div style="font-size:9.5px;color:var(--ll-muted);">相守总计</div>
                        <div style="font-size:21px;font-family:Georgia,serif;">${getTogetherDays()}<small style="font-size:10px;color:var(--ll-muted);margin-left:2px;">天</small></div>
                    </div>
                </div>

                <div class="ll-card">
                    <div class="ll-section-head">
                        <span class="ll-section-title">新增纪念日</span>
                        <span class="ll-section-sub">岁时记数</span>
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 126px;gap:8px;margin-bottom:8px;">
                        <input class="ll-input" id="ll-anni-title-in" type="text" maxlength="24" placeholder="如：第一次见面 / 生日" />
                        <input class="ll-input" id="ll-anni-date-in" type="date" value="${formatYMD(new Date())}" />
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;">
                        <label style="font-size:11px;color:var(--ll-muted);display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                            <input type="checkbox" id="ll-anni-repeat-in" checked /> 按年循环倒数
                        </label>
                        <button class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-add-anni">记入</button>
                    </div>
                </div>

                ${state.anniversaries.map(item => {
                    const m = computeAnniversaryMeta(item);
                    return `
                        <div class="ll-anni-card">
                            <div style="min-width:0;flex:1;">
                                <div style="font-size:13px;font-weight:600;letter-spacing:0.08em;margin-bottom:3px;">${escHtml(item.title)}</div>
                                <div style="font-size:10.5px;color:var(--ll-muted);">${escHtml(m.sub)}</div>
                                <div style="display:flex;gap:6px;margin-top:6px;">
                                    <button class="ll-btn ll-btn-sm" data-ll-share-anni="${escHtml(item.id)}">发至单聊</button>
                                    <button class="ll-btn ll-btn-sm" data-ll-del-anni="${escHtml(item.id)}" style="opacity:0.6;">删</button>
                                </div>
                            </div>
                            <div class="ll-anni-num-box">
                                <div style="font-size:9.5px;color:var(--ll-muted);">${escHtml(m.tag)}</div>
                                <div style="font-size:20px;font-family:Georgia,serif;">${escHtml(m.value)}<small style="font-size:10px;color:var(--ll-muted);margin-left:2px;">${escHtml(m.unit)}</small></div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    // ---- 独立页 4：双人游戏（仅五子棋 + 你画我猜） ----
    function renderGamePage(user, partner) {
        if (ui.gameMode === 'menu') {
            return `
                <div class="ll-sub-body">
                    <div style="display:grid;grid-template-columns:1fr;gap:12px;">
                        <button type="button" class="ll-entry-btn" style="min-height:104px;" data-ll-game-open="gomoku">
                            <div class="ll-entry-top">
                                <div>
                                    <div class="ll-entry-title" style="margin-top:0;">五子棋</div>
                                    <div class="ll-entry-en">FIVE IN A ROW · 13×13</div>
                                </div>
                                <span class="ll-entry-arrow">进入 →</span>
                            </div>
                            <div class="ll-entry-meta">
                                你执黑先手 · 与 ${escHtml(partner.name)} 对弈（战绩 ${state.games.gomokuWins.user} : ${state.games.gomokuWins.partner}）
                            </div>
                        </button>

                        <button type="button" class="ll-entry-btn" style="min-height:104px;" data-ll-game-open="draw">
                            <div class="ll-entry-top">
                                <div>
                                    <div class="ll-entry-title" style="margin-top:0;">你画我猜</div>
                                    <div class="ll-entry-en">DRAW &amp; GUESS</div>
                                </div>
                                <span class="ll-entry-arrow">进入 →</span>
                            </div>
                            <div class="ll-entry-meta">
                                执笔作画请 ${escHtml(partner.name)} 猜，或换 ${escHtml(partner.name)} 出题描绘
                            </div>
                        </button>
                    </div>
                </div>
            `;
        }

        if (ui.gameMode === 'gomoku') {
            const statusText = ui.gomokuWinner === 1
                ? `${user.name} 胜出`
                : ui.gomokuWinner === 2
                    ? `${partner.name} 胜出`
                    : ui.gomokuWinner === 3
                        ? '和棋'
                        : ui.gomokuThinking
                            ? `${partner.name} 正在思索落子...`
                            : (ui.gomokuTurn === 1 ? '轮到你落黑子' : `轮到 ${partner.name} 落白子`);

            return `
                <div class="ll-sub-body">
                    <div class="ll-card" style="padding:10px 12px;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                            <button class="ll-btn ll-btn-sm" id="ll-game-back-menu">‹ 选游戏</button>
                            <span style="font-size:12px;letter-spacing:0.1em;font-weight:500;">${escHtml(statusText)}</span>
                            <div style="display:flex;gap:5px;">
                                <button class="ll-btn ll-btn-sm" id="ll-gomoku-undo" ${ui.gomokuMoves.length < 2 || ui.gomokuWinner ? 'disabled' : ''}>悔棋</button>
                                <button class="ll-btn ll-btn-sm ll-btn-primary" id="ll-gomoku-reset">重开</button>
                            </div>
                        </div>
                    </div>

                    <div class="ll-gomoku-wrap">
                        <canvas id="ll-gomoku-canvas"></canvas>
                    </div>

                    <div class="ll-card" style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
                        <div style="font-size:11.5px;color:var(--ll-muted);line-height:1.55;">
                            ${ui.gomokuBanter
                                ? `<strong style="color:var(--ll-ink);font-weight:500;">${escHtml(partner.name)}：</strong>${escHtml(ui.gomokuBanter)}`
                                : `战绩 ${escHtml(user.name)} ${state.games.gomokuWins.user} : ${state.games.gomokuWins.partner} ${escHtml(partner.name)}`}
                        </div>
                        <button class="ll-btn ll-btn-sm" id="ll-gomoku-share" style="flex-shrink:0;">发战绩</button>
                    </div>
                </div>
            `;
        }

        // 你画我猜
        return `
            <div class="ll-sub-body">
                <div class="ll-card" style="padding:10px 12px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                        <button class="ll-btn ll-btn-sm" id="ll-game-back-menu">‹ 选游戏</button>
                        <div style="display:flex;gap:6px;">
                            <button class="ll-btn ll-btn-sm ${ui.drawSubMode === 'userDraw' ? 'll-btn-primary' : ''}" data-ll-draw-sub="userDraw">我画 TA 猜</button>
                            <button class="ll-btn ll-btn-sm ${ui.drawSubMode === 'aiDescribe' ? 'll-btn-primary' : ''}" data-ll-draw-sub="aiDescribe">TA 描述我猜</button>
                        </div>
                    </div>
                </div>

                ${ui.drawSubMode === 'userDraw' ? `
                    <div class="ll-card">
                        <div class="ll-section-head">
                            <span class="ll-section-title">本轮题目：${escHtml(ui.drawTarget.word)}</span>
                            <div style="display:flex;gap:6px;">
                                <button class="ll-btn ll-btn-sm" id="ll-draw-custom-word">自定词</button>
                                <button class="ll-btn ll-btn-sm" id="ll-draw-next-word">换题</button>
                            </div>
                        </div>

                        <div class="ll-draw-board-wrap">
                            <canvas id="ll-draw-canvas"></canvas>
                        </div>

                        <div class="ll-doodle-bar" style="margin-top:9px;">
                            <div style="display:flex;align-items:center;gap:7px;">
                                ${['#18181B', '#71717A', '#C86D6B', '#4B6B8A', '#6E8A74'].map(c => `
                                    <button type="button" class="ll-color-dot ${!ui.drawEraser && ui.drawColor === c ? 'active' : ''}" data-ll-draw-col="${c}" style="background:${c};"></button>
                                `).join('')}
                                <button class="ll-btn ll-btn-sm ${ui.drawEraser ? 'll-btn-primary' : ''}" id="ll-draw-eraser">橡皮</button>
                                <button class="ll-btn ll-btn-sm" id="ll-draw-clear">清空</button>
                            </div>
                            <button class="ll-btn ll-btn-primary ll-btn-sm" id="ll-draw-submit" ${ui.drawLoading ? 'disabled' : ''}>
                                ${ui.drawLoading ? '正在端详画作...' : `请 ${escHtml(partner.name)} 猜`}
                            </button>
                        </div>

                        ${ui.drawLastResult ? `
                            <div style="margin-top:10px;padding:10px;border:0.7px dashed var(--ll-line-strong);border-radius:7px;font-size:12px;line-height:1.65;">
                                <div style="font-size:10.5px;color:var(--ll-muted);margin-bottom:4px;">${escHtml(partner.name)} 的猜测：</div>
                                <div>${escHtml(ui.drawLastResult.reply)}</div>
                            </div>
                        ` : ''}
                    </div>
                ` : `
                    <div class="ll-card">
                        <div class="ll-section-head">
                            <span class="ll-section-title">${escHtml(partner.name)} 来描绘，你来猜</span>
                            <button class="ll-btn ll-btn-sm ll-btn-primary" id="ll-riddle-start" ${ui.drawLoading ? 'disabled' : ''}>
                                ${ui.drawLoading ? '构思中...' : (ui.aiRiddle ? '换下一题' : '请 TA 出题')}
                            </button>
                        </div>
                        ${ui.aiRiddle ? `
                            <div style="padding:12px;background:var(--ll-surface-2);border-radius:8px;font-size:12.5px;line-height:1.7;margin-bottom:10px;">
                                ${escHtml(ui.aiRiddle.clue)}
                            </div>
                            <div style="display:flex;gap:8px;">
                                <input class="ll-input" id="ll-riddle-guess-input" type="text" placeholder="输入你猜的词..." value="${escHtml(ui.aiRiddle.userGuess || '')}" />
                                <button class="ll-btn ll-btn-primary" id="ll-riddle-check" style="flex-shrink:0;">猜这个</button>
                            </div>
                            ${ui.aiRiddle.feedback ? `
                                <div style="margin-top:9px;font-size:12px;color:var(--ll-ink);line-height:1.6;">${escHtml(ui.aiRiddle.feedback)}</div>
                            ` : ''}
                        ` : `<div style="padding:18px 0;text-align:center;font-size:11.5px;color:var(--ll-muted);">点右上角让 ${escHtml(partner.name)} 用白描给你出个画谜。</div>`}
                    </div>
                `}
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // 8. 活页本涂鸦画板 & 便签拖拽
    // ----------------------------------------------------------------------
    function initDiaryDoodleCanvas() {
        const canvas = document.getElementById('ll-doodle-canvas');
        const paper = document.getElementById('ll-binder-paper');
        if (!canvas || !paper) return;
        const page = state.diaries[ui.pageIndex];
        if (!page) return;

        const rect = paper.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (page.doodle) {
            const img = new Image();
            img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
            img.src = page.doodle;
        }

        let drawing = false;
        const getPt = (e) => {
            const r = canvas.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        };

        canvas.onpointerdown = (e) => {
            if (ui.diaryTool !== 'doodle') return;
            drawing = true;
            canvas.setPointerCapture(e.pointerId);
            const pt = getPt(e);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.globalCompositeOperation = ui.doodleEraser ? 'destination-out' : 'source-over';
            ctx.strokeStyle = ui.doodleColor;
            ctx.lineWidth = ui.doodleEraser ? 14 : ui.doodleWidth;
        };

        canvas.onpointermove = (e) => {
            if (!drawing) return;
            const pt = getPt(e);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
        };

        const endStroke = async () => {
            if (!drawing) return;
            drawing = false;
            page.doodle = canvas.toDataURL('image/png');
            await saveState();
        };
        canvas.onpointerup = endStroke;
        canvas.onpointercancel = endStroke;
    }

    function bindStickyDragHandlers() {
        const paper = document.getElementById('ll-binder-paper');
        if (!paper) return;
        const page = state.diaries[ui.pageIndex];
        if (!page) return;

        paper.querySelectorAll('.ll-sticky-note').forEach(noteEl => {
            let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
            const noteId = noteEl.getAttribute('data-ll-note-id');

            noteEl.onpointerdown = (e) => {
                if (e.target.closest('.ll-sticky-del')) return;
                dragging = true;
                noteEl.setPointerCapture(e.pointerId);
                startX = e.clientX;
                startY = e.clientY;
                origLeft = noteEl.offsetLeft;
                origTop = noteEl.offsetTop;
            };
            noteEl.onpointermove = (e) => {
                if (!dragging) return;
                const pw = paper.clientWidth || 1;
                const ph = paper.clientHeight || 1;
                const nx = Math.max(4, Math.min(pw - noteEl.offsetWidth - 4, origLeft + (e.clientX - startX)));
                const ny = Math.max(40, Math.min(ph - noteEl.offsetHeight - 4, origTop + (e.clientY - startY)));
                noteEl.style.left = `${(nx / pw) * 100}%`;
                noteEl.style.top = `${(ny / ph) * 100}%`;
            };
            noteEl.onpointerup = async () => {
                if (!dragging) return;
                dragging = false;
                const obj = (page.notes || []).find(n => n.id === noteId);
                if (obj) {
                    obj.x = parseFloat(noteEl.style.left) || obj.x;
                    obj.y = parseFloat(noteEl.style.top) || obj.y;
                    await saveState();
                }
            };
        });
    }

    // ----------------------------------------------------------------------
    // 9. 五子棋引擎（13x13 细线棋盘 + 智能启发式对弈）
    // ----------------------------------------------------------------------
    function resetGomoku() {
        ui.gomokuBoard = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
        ui.gomokuTurn = 1;
        ui.gomokuWinner = 0;
        ui.gomokuMoves = [];
        ui.gomokuBanter = '';
        ui.gomokuThinking = false;
    }

    function checkGomokuWin(board, r, c, player) {
        const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
        for (const [dr, dc] of dirs) {
            let cnt = 1;
            for (let k = 1; k < 5; k++) {
                const nr = r + dr * k, nc = c + dc * k;
                if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE || board[nr][nc] !== player) break;
                cnt++;
            }
            for (let k = 1; k < 5; k++) {
                const nr = r - dr * k, nc = c - dc * k;
                if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE || board[nr][nc] !== player) break;
                cnt++;
            }
            if (cnt >= 5) return true;
        }
        return false;
    }

    function evaluateGomokuCell(board, r, c, player) {
        const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
        let total = 0;
        for (const [dr, dc] of dirs) {
            let cnt = 1, openEnds = 0;
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === player) {
                cnt++; nr += dr; nc += dc;
            }
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === 0) openEnds++;

            nr = r - dr; nc = c - dc;
            while (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === player) {
                cnt++; nr -= dr; nc -= dc;
            }
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === 0) openEnds++;

            if (cnt >= 5) total += 100000;
            else if (cnt === 4 && openEnds === 2) total += 15000;
            else if (cnt === 4 && openEnds === 1) total += 2200;
            else if (cnt === 3 && openEnds === 2) total += 1800;
            else if (cnt === 3 && openEnds === 1) total += 220;
            else if (cnt === 2 && openEnds === 2) total += 140;
            else if (cnt === 2 && openEnds === 1) total += 25;
            else total += 4;
        }
        return total;
    }

    function chooseAiGomokuMove() {
        let best = null, bestScore = -1;
        const mid = Math.floor(BOARD_SIZE / 2);
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (ui.gomokuBoard[r][c] !== 0) continue;
                const atk = evaluateGomokuCell(ui.gomokuBoard, r, c, 2);
                const def = evaluateGomokuCell(ui.gomokuBoard, r, c, 1);
                const centerBias = (BOARD_SIZE - Math.abs(r - mid) - Math.abs(c - mid)) * 0.5;
                const score = atk * 1.08 + def + centerBias + Math.random() * 2;
                if (score > bestScore) {
                    bestScore = score;
                    best = { r, c };
                }
            }
        }
        return best;
    }

    function drawGomokuBoard() {
        const canvas = document.getElementById('ll-gomoku-canvas');
        if (!canvas) return;
        const size = canvas.parentElement.clientWidth - 12;
        if (size <= 0) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        const isNight = CORE.getTheme() === 'night';
        const pad = 16;
        const step = (size - pad * 2) / (BOARD_SIZE - 1);

        ctx.clearRect(0, 0, size, size);
        ctx.strokeStyle = isNight ? 'rgba(244,244,245,0.22)' : 'rgba(24,24,27,0.22)';
        ctx.lineWidth = 0.8;
        for (let i = 0; i < BOARD_SIZE; i++) {
            const p = pad + i * step;
            ctx.beginPath(); ctx.moveTo(pad, p); ctx.lineTo(size - pad, p); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(p, pad); ctx.lineTo(p, size - pad); ctx.stroke();
        }
        // 星位
        const stars = [3, 6, 9];
        ctx.fillStyle = isNight ? 'rgba(244,244,245,0.45)' : 'rgba(24,24,27,0.45)';
        for (const sr of stars) {
            for (const sc of stars) {
                ctx.beginPath();
                ctx.arc(pad + sc * step, pad + sr * step, 2.1, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // 棋子
        const last = ui.gomokuMoves[ui.gomokuMoves.length - 1];
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const v = ui.gomokuBoard[r][c];
                if (!v) continue;
                const cx = pad + c * step;
                const cy = pad + r * step;
                const rad = step * 0.42;
                ctx.beginPath();
                ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                if (v === 1) {
                    ctx.fillStyle = isNight ? '#0B0B0D' : '#18181B';
                    ctx.fill();
                    ctx.strokeStyle = isNight ? 'rgba(244,244,245,0.55)' : '#18181B';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                } else {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fill();
                    ctx.strokeStyle = '#18181B';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
                if (last && last.r === r && last.c === c) {
                    ctx.beginPath();
                    ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
                    ctx.fillStyle = '#C86D6B';
                    ctx.fill();
                }
            }
        }

        canvas.onclick = async (e) => {
            if (ui.gomokuWinner || ui.gomokuTurn !== 1 || ui.gomokuThinking) return;
            const rect = canvas.getBoundingClientRect();
            const c = Math.round((e.clientX - rect.left - pad) / step);
            const r = Math.round((e.clientY - rect.top - pad) / step);
            if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE || ui.gomokuBoard[r][c] !== 0) return;

            ui.gomokuBoard[r][c] = 1;
            ui.gomokuMoves.push({ r, c, p: 1 });
            if (checkGomokuWin(ui.gomokuBoard, r, c, 1)) {
                ui.gomokuWinner = 1;
                state.games.gomokuWins.user += 1;
                await saveState();
                renderAll();
                fetchGomokuReaction('user_win');
                return;
            }
            if (ui.gomokuMoves.length >= BOARD_SIZE * BOARD_SIZE) {
                ui.gomokuWinner = 3;
                renderAll();
                return;
            }

            ui.gomokuTurn = 2;
            ui.gomokuThinking = true;
            renderAll();

            setTimeout(async () => {
                const mv = chooseAiGomokuMove();
                ui.gomokuThinking = false;
                if (mv) {
                    ui.gomokuBoard[mv.r][mv.c] = 2;
                    ui.gomokuMoves.push({ r: mv.r, c: mv.c, p: 2 });
                    if (checkGomokuWin(ui.gomokuBoard, mv.r, mv.c, 2)) {
                        ui.gomokuWinner = 2;
                        state.games.gomokuWins.partner += 1;
                        await saveState();
                        renderAll();
                        fetchGomokuReaction('partner_win');
                        return;
                    }
                }
                ui.gomokuTurn = 1;
                renderAll();
            }, 340);
        };
    }

    async function fetchGomokuReaction(outcome) {
        const partner = getPartnerInfo();
        if (!partner) return;
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = outcome === 'user_win'
                ? '你们刚在连理空间下完一盘五子棋，对方赢了你。请以你的性格简短说一句棋桌上的自然反应（15~35字）。'
                : '你们刚在连理空间下完一盘五子棋，你赢了对方。请以你的性格简短说一句棋桌上的自然反应（15~35字）。';
            ui.gomokuBanter = (await CORE.callLLM(sys, usr, { minTokens: 160 })).trim();
            if (ui.activeView === 'game' && ui.gameMode === 'gomoku') renderAll();
        } catch (e) {}
    }

    // ----------------------------------------------------------------------
    // 10. 你画我猜画板与 AI 猜画/出题
    // ----------------------------------------------------------------------
    function initDrawGameCanvas() {
        const canvas = document.getElementById('ll-draw-canvas');
        if (!canvas) return;
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        let drawing = false;
        const getPt = (e) => {
            const r = canvas.getBoundingClientRect();
            return { x: e.clientX - r.left, y: e.clientY - r.top };
        };
        canvas.onpointerdown = (e) => {
            drawing = true;
            ui.drawStrokes += 1;
            canvas.setPointerCapture(e.pointerId);
            const pt = getPt(e);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.globalCompositeOperation = ui.drawEraser ? 'destination-out' : 'source-over';
            ctx.strokeStyle = ui.drawColor;
            ctx.lineWidth = ui.drawEraser ? 16 : ui.drawWidth;
        };
        canvas.onpointermove = (e) => {
            if (!drawing) return;
            const pt = getPt(e);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
        };
        canvas.onpointerup = () => { drawing = false; };
        canvas.onpointercancel = () => { drawing = false; };
    }

    async function handleSubmitDrawing() {
        const partner = getPartnerInfo();
        const canvas = document.getElementById('ll-draw-canvas');
        if (!partner || !canvas || ui.drawLoading) return;
        if (ui.drawStrokes === 0) {
            showMiniToast('先在画板上画几笔吧');
            return;
        }
        // 导出白底 PNG 方便视觉模型识别
        const tmp = document.createElement('canvas');
        tmp.width = canvas.width;
        tmp.height = canvas.height;
        const tctx = tmp.getContext('2d');
        tctx.fillStyle = '#FFFFFF';
        tctx.fillRect(0, 0, tmp.width, tmp.height);
        tctx.drawImage(canvas, 0, 0);
        const dataUrl = tmp.toDataURL('image/jpeg', 0.78);

        ui.drawLoading = true;
        renderAll();

        const sys = buildCharacterContextPrompt(partner);
        let reply = '';
        try {
            // 优先使用多模态识图接口让角色真正看画作来猜
            reply = (await CORE.callLLM(sys, '', {
                minTokens: 260,
                messages: [
                    { role: 'system', content: sys },
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: `你们在连理空间玩“你画我猜”。这是对方刚画的简笔画（不要假装看不见，认真观察线条形状并猜出它是什么，顺便以你的性格自然点评两句画技，30~70字）。` },
                            { type: 'image_url', image_url: { url: dataUrl } }
                        ]
                    }
                ]
            })).trim();
        } catch (visionErr) {
            // 若当前 API 模型不支持识图，平滑降级为提示词推理
            try {
                const usr = `你们在连理空间玩“你画我猜”，对方画了一幅关于「${ui.drawTarget.hint || '日常物件'}」的简笔画（共画了 ${ui.drawStrokes} 笔）。请以你的性格认真猜一个词，并对画作顺嘴点评一句（30~70字）。`;
                reply = (await CORE.callLLM(sys, usr, { minTokens: 240 })).trim();
            } catch (e2) {
                reply = e2.message || '当前接口未配置，请前往「接口枢纽」检查 API。';
            }
        } finally {
            ui.drawLoading = false;
        }

        ui.drawLastResult = { word: ui.drawTarget.word, reply };
        state.games.drawHistory.unshift({
            id: 'lldw_' + Date.now(),
            word: ui.drawTarget.word,
            reply,
            date: formatYMD(new Date())
        });
        await saveState();
        renderAll();
    }

    async function handleStartAiRiddle() {
        const partner = getPartnerInfo();
        if (!partner || ui.drawLoading) return;
        const target = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)];
        ui.drawLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = `你们在玩“你画我猜”的文字描摹版。你心里选定的词是「${target.word}」。请用 2～3 句生活化、带画面感的描摹来让对方猜这个词，绝对不要直接说出「${target.word}」里的任何字。`;
            const clue = (await CORE.callLLM(sys, usr, { minTokens: 240 })).trim();
            ui.aiRiddle = { word: target.word, clue, userGuess: '', feedback: '' };
        } catch (e) {
            showMiniToast(e.message || '请先配置接口枢纽 API');
        } finally {
            ui.drawLoading = false;
            renderAll();
        }
    }

    // ----------------------------------------------------------------------
    // 11. 公共角色上下文 & AI 联动
    // ----------------------------------------------------------------------
    function buildCharacterContextPrompt(partner) {
        const user = getUserInfo();
        const recent = CORE.getChatHistory(partner.id, 8)
            .map(m => `${m.role === 'self' ? user.name : partner.name}：${(m.text || '').slice(0, 100)}`)
            .join('\n');
        const mem = CORE.getMemories(partner.id, []);
        return [
            `你是角色「${partner.name}」，对方是「${user.name}」。`,
            partner.persona ? `人设：${String(partner.persona).slice(0, 550)}` : '',
            mem ? `记忆参考：${String(mem).slice(0, 450)}` : '',
            recent ? `近期对话：\n${recent}` : '',
            `保持角色原本的真实性格、口吻与分寸，简练自然，不播报设定。`
        ].filter(Boolean).join('\n');
    }

    async function handleConfirmInvite() {
        const charId = ui.selectedInviteCharId;
        if (!charId || ui.inviteLoading) return;
        const partnerObj = CORE.getCharacter(charId);
        if (!partnerObj) return;
        const charName = CORE.getCharName(charId);

        ui.inviteLoading = true;
        renderAll();

        // 向单聊递出连理邀约卡片
        CORE.pushToSingleChat(charId, {
            role: 'self',
            type: 'lianli_invite',
            text: `[连理邀约] 邀请你共同开启唯一连理空间`,
            lianliData: { title: '连理邀约', body: '已向你递出唯一连理空间邀请。', date: formatYMD(new Date()) }
        });

        try {
            const sys = buildCharacterContextPrompt({ id: charId, name: charName, persona: partnerObj.persona || partnerObj.description || '' });
            const reply = (await CORE.callLLM(sys, '对方刚向你发起了“连理”唯一情侣空间的邀请。请以你的性格简短回应 1～2 句，表示收下并开启空间。', { minTokens: 180 })).trim();
            if (reply) {
                CORE.pushToSingleChat(charId, { role: 'target', type: 'text', text: reply });
            }
        } catch (e) {
            // 无 API 时仍顺利缔结
        } finally {
            ui.inviteLoading = false;
        }

        state.partnerId = charId;
        state.boundAt = Date.now();
        state.startDate = formatYMD(new Date());
        ui.activeView = 'home';
        await saveState();
        renderAll();
        showMiniToast(`已与 ${charName} 缔结连理`);
    }

    async function handleAiWriteDiaryPage() {
        const partner = getPartnerInfo();
        if (!partner || ui.diaryAiLoading) return;
        ui.diaryAiLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const cur = state.diaries[ui.pageIndex];
            const usr = [
                `你们在连理活页本相守第 ${getTogetherDays()} 天。`,
                cur && cur.text ? `最近一页写着：“${cur.text.slice(0, 120)}”。` : '',
                `请以你的口吻新起一页日常活页日记（70~140字）。第一行写一个短标题（不超过8字），换行后写正文。`
            ].filter(Boolean).join('\n');
            const raw = (await CORE.callLLM(sys, usr, { minTokens: 360 })).trim();
            const lines = raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
            const title = lines.length >= 2 && lines[0].length <= 12 ? lines[0] : '日常小记';
            const body = lines.length >= 2 && lines[0].length <= 12 ? lines.slice(1).join('\n') : raw;
            const newPage = createBlankPage('partner');
            newPage.title = title;
            newPage.text = body;
            state.diaries.unshift(newPage);
            ui.pageIndex = 0;
            await saveState();
            showMiniToast(`${partner.name} 新写了一页活页`);
        } catch (e) {
            showMiniToast(e.message || '请先在接口枢纽配置 API');
        } finally {
            ui.diaryAiLoading = false;
            renderAll();
        }
    }

    async function handleAiAddStickyNote() {
        const partner = getPartnerInfo();
        const page = state.diaries[ui.pageIndex];
        if (!partner || !page || ui.diaryAiLoading) return;
        ui.diaryAiLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = page.text
                ? `你在连理活页本上看到这一页内容：“${page.text.slice(0, 160)}”。请写一张简短手写便签贴在这页纸上（15~40字），直接输出便签内容。`
                : `你在连理活页本的空白页上留一张简短便签给对方（15~35字），直接输出便签内容。`;
            const txt = (await CORE.callLLM(sys, usr, { minTokens: 180 })).trim();
            page.notes.push({
                id: 'lln_' + Date.now(),
                author: 'partner',
                text: txt,
                x: 42 + Math.floor(Math.random() * 18),
                y: 44 + Math.floor(Math.random() * 24),
                tone: 'blush',
                rot: (Math.random() * 4 - 2).toFixed(1)
            });
            await saveState();
            showMiniToast(`${partner.name} 贴了一张便签`);
        } catch (e) {
            showMiniToast(e.message || '请先配置接口枢纽 API');
        } finally {
            ui.diaryAiLoading = false;
            renderAll();
        }
    }

    function openSettingsSheet() {
        const sheet = document.getElementById('ll-settings-sheet');
        const partner = getPartnerInfo();
        if (!sheet) return;
        sheet.innerHTML = `
            <div class="ll-sheet" onclick="event.stopPropagation()">
                <div class="ll-section-head">
                    <span class="ll-section-title">连理设置</span>
                    <button class="ll-btn ll-btn-sm" id="ll-sheet-close">关闭</button>
                </div>
                <div style="display:grid;grid-template-columns:1fr 130px;gap:8px;margin-bottom:12px;">
                    <div>
                        <div style="font-size:10.5px;color:var(--ll-muted);margin-bottom:4px;">空间短语</div>
                        <input class="ll-input" id="ll-set-motto" type="text" maxlength="18" value="${escHtml(state.coupleMotto)}" />
                    </div>
                    <div>
                        <div style="font-size:10.5px;color:var(--ll-muted);margin-bottom:4px;">缔结日期</div>
                        <input class="ll-input" id="ll-set-start" type="date" value="${escHtml(state.startDate || formatYMD(new Date()))}" />
                    </div>
                </div>
                <div style="display:flex;gap:8px;margin-bottom:14px;">
                    <button class="ll-btn ll-btn-sm" id="ll-sheet-upload-wall">上传本地背景墙</button>
                    ${state.wallCustomImage ? `<button class="ll-btn ll-btn-sm" id="ll-sheet-clear-wall">移除背景图</button>` : ''}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:0.6px dashed var(--ll-line);">
                    <button class="ll-btn ll-btn-rose ll-btn-sm" id="ll-btn-unbind">与 ${escHtml(partner?.name || 'TA')} 解除连理</button>
                    <button class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-save-settings">保存</button>
                </div>
            </div>
        `;
        sheet.classList.add('active');
    }

    function closeSettingsSheet() {
        document.getElementById('ll-settings-sheet')?.classList.remove('active');
    }

    // ----------------------------------------------------------------------
    // 12. 统一事件委托
    // ----------------------------------------------------------------------
    const overlayEl = document.getElementById(OVERLAY_ID);

    overlayEl.addEventListener('click', async (e) => {
        const t = e.target;

        // 顶栏与通用关闭
        if (t.closest('#ll-btn-close')) { closeLianliSpace(); return; }
        if (t.closest('#ll-btn-back-home')) { ui.activeView = 'home'; ui.gameMode = 'menu'; renderAll(); return; }
        if (t.closest('#ll-btn-chat') && state.partnerId) { closeLianliSpace(); CORE.openSingleChat(state.partnerId); return; }
        if (t.closest('#ll-btn-settings')) { openSettingsSheet(); return; }
        if (t.id === 'll-settings-sheet' || t.closest('#ll-sheet-close')) { closeSettingsSheet(); return; }

        // 背景墙本地上传
        if (t.closest('#ll-btn-upload-wall') || t.closest('#ll-home-wall-box') || t.closest('#ll-sheet-upload-wall')) {
            document.getElementById('ll-wall-file-input')?.click();
            return;
        }
        if (t.closest('#ll-sheet-clear-wall')) {
            state.wallCustomImage = '';
            await saveState();
            closeSettingsSheet();
            renderAll();
            showMiniToast('已恢复纯白留白背景');
            return;
        }

        // 邀请页交互
        if (t.closest('#ll-btn-open-filter') || t.closest('#ll-open-char-filter')) {
            ui.inviteFilterOpen = true;
            ui.inviteSearch = '';
            renderCharFilterModal();
            return;
        }
        if (t.id === 'll-char-filter-modal' || t.closest('#ll-close-char-filter')) {
            ui.inviteFilterOpen = false;
            renderCharFilterModal();
            return;
        }
        const pickRow = t.closest('[data-ll-select-char]');
        if (pickRow) {
            ui.selectedInviteCharId = pickRow.getAttribute('data-ll-select-char');
            ui.inviteFilterOpen = false;
            renderAll();
            return;
        }
        if (t.closest('#ll-btn-confirm-invite')) {
            await handleConfirmInvite();
            return;
        }

        // 四个独立功能入口按钮
        const enterBtn = t.closest('[data-ll-enter]');
        if (enterBtn) {
            ui.activeView = enterBtn.getAttribute('data-ll-enter');
            ui.gameMode = 'menu';
            renderAll();
            return;
        }

        // 活页日记操作
        if (t.closest('#ll-page-prev') && ui.pageIndex > 0) { ui.pageIndex -= 1; renderAll(); return; }
        if (t.closest('#ll-page-next') && ui.pageIndex < state.diaries.length - 1) { ui.pageIndex += 1; renderAll(); return; }
        if (t.closest('#ll-page-new')) {
            state.diaries.unshift(createBlankPage('self'));
            ui.pageIndex = 0;
            ui.diaryTool = 'write';
            await saveState();
            renderAll();
            showMiniToast('已添一页新活页');
            return;
        }
        if (t.closest('#ll-page-ai-write')) { await handleAiWriteDiaryPage(); return; }
        if (t.closest('#ll-tool-write')) { ui.diaryTool = 'write'; renderAll(); return; }
        if (t.closest('#ll-tool-doodle')) { ui.diaryTool = 'doodle'; renderAll(); return; }
        if (t.closest('#ll-tool-add-note')) {
            const txt = window.prompt('写下便签内容（可自由拖拽到纸面任意位置）：', '');
            if (txt && txt.trim()) {
                const page = state.diaries[ui.pageIndex];
                const tone = STICKY_TONES[Math.floor(Math.random() * STICKY_TONES.length)].id;
                page.notes.push({
                    id: 'lln_' + Date.now(),
                    author: 'self',
                    text: txt.trim(),
                    x: 40 + Math.floor(Math.random() * 20),
                    y: 40 + Math.floor(Math.random() * 25),
                    tone,
                    rot: (Math.random() * 4 - 2).toFixed(1)
                });
                await saveState();
                renderAll();
            }
            return;
        }
        if (t.closest('#ll-tool-ai-note')) { await handleAiAddStickyNote(); return; }
        const delNoteBtn = t.closest('[data-ll-del-note]');
        if (delNoteBtn) {
            const nid = delNoteBtn.getAttribute('data-ll-del-note');
            const page = state.diaries[ui.pageIndex];
            if (page) {
                page.notes = (page.notes || []).filter(n => n.id !== nid);
                await saveState();
                renderAll();
            }
            return;
        }
        const doodleCol = t.closest('[data-ll-doodle-col]');
        if (doodleCol) {
            ui.doodleColor = doodleCol.getAttribute('data-ll-doodle-col');
            ui.doodleEraser = false;
            renderAll();
            return;
        }
        if (t.closest('#ll-doodle-eraser')) { ui.doodleEraser = !ui.doodleEraser; renderAll(); return; }
        if (t.closest('#ll-doodle-clear')) {
            const page = state.diaries[ui.pageIndex];
            if (page) { page.doodle = ''; await saveState(); renderAll(); }
            return;
        }
        if (t.closest('#ll-page-share') && state.partnerId) {
            const page = state.diaries[ui.pageIndex];
            if (page) {
                CORE.pushToSingleChat(state.partnerId, {
                    role: 'self',
                    type: 'lianli_diary',
                    text: `[连理活页] ${page.title ? page.title + '：' : ''}${page.text || '（手绘涂鸦页）'}`,
                    lianliData: { title: page.title || '连理活页记', body: page.text || '含手绘涂鸦或便签，点开查看', date: page.date }
                });
                showMiniToast('活页卡片已发至单聊');
            }
            return;
        }
        if (t.closest('#ll-page-del')) {
            if (state.diaries.length <= 1) {
                state.diaries[0] = createBlankPage('self');
            } else {
                state.diaries.splice(ui.pageIndex, 1);
                if (ui.pageIndex >= state.diaries.length) ui.pageIndex = state.diaries.length - 1;
            }
            await saveState();
            renderAll();
            return;
        }

        // 生理期交互
        if (t.closest('#ll-btn-toggle-period')) {
            const today = formatYMD(new Date());
            const info = computePeriodStatus(today);
            if (info.activeRec) { info.activeRec.end = today; showMiniToast('已标记本次结束'); }
            else { state.period.records.push({ start: today, end: '' }); showMiniToast('已记录今日来潮'); }
            await saveState(); renderAll(); return;
        }
        if (t.closest('#ll-btn-mark-selected-start')) {
            if (!state.period.records.find(r => r.start === ui.selectedDay)) {
                state.period.records.push({ start: ui.selectedDay, end: '' });
                await saveState(); renderAll(); showMiniToast(`已设 ${ui.selectedDay} 为来潮日`);
            }
            return;
        }
        if (t.closest('#ll-btn-period-ping') && state.partnerId) {
            const info = computePeriodStatus();
            CORE.pushToSingleChat(state.partnerId, {
                role: 'self',
                type: 'lianli_diary',
                text: `[生理期同步] ${info.phaseLabel}`,
                lianliData: { title: '生理期状态同步', body: `${info.phaseLabel} · ${info.phaseDetail}`, date: formatYMD(new Date()) }
            });
            showMiniToast('已同步给对方');
            return;
        }
        if (t.closest('#ll-cal-prev')) { ui.calMonth--; if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear--; } renderAll(); return; }
        if (t.closest('#ll-cal-next')) { ui.calMonth++; if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear++; } renderAll(); return; }
        const dayBtn = t.closest('[data-ll-day]');
        if (dayBtn) { ui.selectedDay = dayBtn.getAttribute('data-ll-day'); renderAll(); return; }
        const symBtn = t.closest('[data-ll-symptom]');
        if (symBtn) {
            const tag = symBtn.getAttribute('data-ll-symptom');
            if (!state.period.logs[ui.selectedDay]) state.period.logs[ui.selectedDay] = { symptoms: [], note: '' };
            const arr = state.period.logs[ui.selectedDay].symptoms;
            const i = arr.indexOf(tag);
            if (i >= 0) arr.splice(i, 1); else arr.push(tag);
            await saveState(); renderAll(); return;
        }
        if (t.closest('#ll-btn-save-period-log')) {
            const note = (document.getElementById('ll-period-note-input')?.value || '').trim();
            if (!state.period.logs[ui.selectedDay]) state.period.logs[ui.selectedDay] = { symptoms: [], note: '' };
            state.period.logs[ui.selectedDay].note = note;
            await saveState(); renderAll(); showMiniToast('体感已记录'); return;
        }

        // 纪念日交互
        if (t.closest('#ll-btn-add-anni')) {
            const title = (document.getElementById('ll-anni-title-in')?.value || '').trim();
            const date = document.getElementById('ll-anni-date-in')?.value || formatYMD(new Date());
            const repeatYearly = Boolean(document.getElementById('ll-anni-repeat-in')?.checked);
            if (!title) { showMiniToast('请填写纪念日名称'); return; }
            state.anniversaries.unshift({ id: 'lla_' + Date.now(), title, date, repeatYearly });
            await saveState(); renderAll(); showMiniToast('已记入纪念日'); return;
        }
        const shareAnni = t.closest('[data-ll-share-anni]');
        if (shareAnni && state.partnerId) {
            const item = state.anniversaries.find(a => a.id === shareAnni.getAttribute('data-ll-share-anni'));
            if (item) {
                const m = computeAnniversaryMeta(item);
                CORE.pushToSingleChat(state.partnerId, {
                    role: 'self',
                    type: 'lianli_anniversary',
                    text: `[纪念日] ${item.title}（${m.tag}${m.value}${m.unit}）`,
                    lianliData: { title: item.title, body: `${m.tag} ${m.value}${m.unit} · ${m.sub}`, date: item.date }
                });
                showMiniToast('已发至单聊');
            }
            return;
        }
        const delAnni = t.closest('[data-ll-del-anni]');
        if (delAnni) {
            state.anniversaries = state.anniversaries.filter(a => a.id !== delAnni.getAttribute('data-ll-del-anni'));
            await saveState(); renderAll(); return;
        }

        // 游戏导航与交互
        const gOpen = t.closest('[data-ll-game-open]');
        if (gOpen) {
            ui.gameMode = gOpen.getAttribute('data-ll-game-open');
            if (ui.gameMode === 'draw') { ui.drawStrokes = 0; ui.drawLastResult = null; }
            renderAll();
            return;
        }
        if (t.closest('#ll-game-back-menu')) { ui.gameMode = 'menu'; renderAll(); return; }
        if (t.closest('#ll-gomoku-reset')) { resetGomoku(); renderAll(); return; }
        if (t.closest('#ll-gomoku-undo') && ui.gomokuMoves.length >= 2 && !ui.gomokuWinner) {
            for (let i = 0; i < 2; i++) {
                const m = ui.gomokuMoves.pop();
                if (m) ui.gomokuBoard[m.r][m.c] = 0;
            }
            ui.gomokuTurn = 1;
            renderAll();
            return;
        }
        if (t.closest('#ll-gomoku-share') && state.partnerId) {
            const partner = getPartnerInfo();
            CORE.pushToSingleChat(state.partnerId, {
                role: 'self',
                type: 'lianli_diary',
                text: `[连理五子棋] 当前战绩 ${state.games.gomokuWins.user} : ${state.games.gomokuWins.partner}`,
                lianliData: { title: '五子棋对弈战绩', body: `你 ${state.games.gomokuWins.user} 胜 · ${partner.name} ${state.games.gomokuWins.partner} 胜`, date: formatYMD(new Date()) }
            });
            showMiniToast('战绩已发至单聊');
            return;
        }

        // 你画我猜交互
        const dSub = t.closest('[data-ll-draw-sub]');
        if (dSub) { ui.drawSubMode = dSub.getAttribute('data-ll-draw-sub'); ui.drawStrokes = 0; renderAll(); return; }
        if (t.closest('#ll-draw-next-word')) {
            const pool = DRAW_WORDS.filter(x => x.word !== ui.drawTarget.word);
            ui.drawTarget = pool[Math.floor(Math.random() * pool.length)] || DRAW_WORDS[0];
            ui.drawStrokes = 0;
            ui.drawLastResult = null;
            renderAll();
            return;
        }
        if (t.closest('#ll-draw-custom-word')) {
            const w = window.prompt('输入你想画的题目：', ui.drawTarget.word);
            if (w && w.trim()) {
                ui.drawTarget = { word: w.trim(), hint: '一个日常可见的事物' };
                ui.drawStrokes = 0;
                ui.drawLastResult = null;
                renderAll();
            }
            return;
        }
        const dCol = t.closest('[data-ll-draw-col]');
        if (dCol) { ui.drawColor = dCol.getAttribute('data-ll-draw-col'); ui.drawEraser = false; renderAll(); return; }
        if (t.closest('#ll-draw-eraser')) { ui.drawEraser = !ui.drawEraser; renderAll(); return; }
        if (t.closest('#ll-draw-clear')) { ui.drawStrokes = 0; ui.drawLastResult = null; renderAll(); return; }
        if (t.closest('#ll-draw-submit')) { await handleSubmitDrawing(); return; }
        if (t.closest('#ll-riddle-start')) { await handleStartAiRiddle(); return; }
        if (t.closest('#ll-riddle-check') && ui.aiRiddle) {
            const g = (document.getElementById('ll-riddle-guess-input')?.value || '').trim();
            if (!g) { showMiniToast('先输入你猜的词'); return; }
            ui.aiRiddle.userGuess = g;
            const hit = g.includes(ui.aiRiddle.word) || ui.aiRiddle.word.includes(g);
            ui.aiRiddle.feedback = hit
                ? `猜中了！谜底正是「${ui.aiRiddle.word}」。`
                : `差一点点，可以再猜一次；谜底共 ${ui.aiRiddle.word.length} 个字（点“换下一题”可揭晓：${ui.aiRiddle.word}）。`;
            renderAll();
            return;
        }

        // 设置保存与解绑
        if (t.closest('#ll-btn-save-settings')) {
            const motto = (document.getElementById('ll-set-motto')?.value || '').trim();
            const start = document.getElementById('ll-set-start')?.value || '';
            if (motto) state.coupleMotto = motto;
            if (start) state.startDate = start;
            await saveState(); closeSettingsSheet(); renderAll(); showMiniToast('设置已保存'); return;
        }
        if (t.closest('#ll-btn-unbind')) {
            if (window.confirm('确定解除当前连理绑定吗？解除后可重新邀请其他角色。')) {
                const keepPeriod = state.period;
                state = createDefaultState();
                state.period = keepPeriod;
                ui.activeView = 'home';
                ui.selectedInviteCharId = '';
                await saveState(); closeSettingsSheet(); renderAll(); showMiniToast('已解除连理');
            }
            return;
        }
    });

    // 实时保存活页文字 + 角色名搜索筛选 + 图片上传
    overlayEl.addEventListener('input', (e) => {
        if (e.target.id === 'll-char-search-input') {
            ui.inviteSearch = e.target.value;
            renderCharFilterModal();
            return;
        }
        if (e.target.id === 'll-paper-title' || e.target.id === 'll-paper-text') {
            const page = state.diaries[ui.pageIndex];
            if (page) {
                if (e.target.id === 'll-paper-title') page.title = e.target.value;
                if (e.target.id === 'll-paper-text') page.text = e.target.value;
                saveState();
            }
        }
    });

    overlayEl.addEventListener('change', async (e) => {
        if (e.target.id === 'll-cycle-len' || e.target.id === 'll-period-len') {
            const c = parseInt(document.getElementById('ll-cycle-len')?.value, 10);
            const p = parseInt(document.getElementById('ll-period-len')?.value, 10);
            if (!isNaN(c)) state.period.cycleLength = Math.max(20, Math.min(45, c));
            if (!isNaN(p)) state.period.periodLength = Math.max(2, Math.min(10, p));
            await saveState(); renderAll();
        }
        if (e.target.id === 'll-wall-file-input' && e.target.files?.[0]) {
            try {
                state.wallCustomImage = await compressImageFile(e.target.files[0]);
                await saveState();
                closeSettingsSheet();
                renderAll();
                showMiniToast('背景墙已更换');
            } catch (err) {
                showMiniToast('图片读取失败');
            }
            e.target.value = '';
        }
    });

    // ----------------------------------------------------------------------
    // 13. DossierBus 全员联动注册
    // ----------------------------------------------------------------------
    function renderLianliChatCard(badge, msg) {
        const d = msg.lianliData || {};
        return `
            <div class="ll-chat-card" onclick="window.openLianliSpace && window.openLianliSpace()">
                <div class="ll-chat-card-top"><span>连理 // ${escHtml(badge)}</span><span>${escHtml(d.date || '')}</span></div>
                <div class="ll-chat-card-title">${escHtml(d.title || badge)}</div>
                <div class="ll-chat-card-body">${escHtml(d.body || msg.text || '')}</div>
                <div class="ll-chat-card-foot"><span>进入连理空间</span><span>→</span></div>
            </div>
        `;
    }

    BUS.registerMessageType('lianli_invite', {
        renderCard: (msg) => renderLianliChatCard('邀约', msg),
        previewText: () => '[连理邀约]',
        toastText: () => '递来了一份连理邀约',
        quoteText: (msg) => `[连理邀约] ${(msg.lianliData?.body || msg.text || '').slice(0, 40)}`
    });
    BUS.registerMessageType('lianli_diary', {
        renderCard: (msg) => renderLianliChatCard('活页记', msg),
        previewText: (msg) => `[连理] ${msg.lianliData?.title || '活页日记'}`,
        toastText: (msg) => `分享了连理记录：${(msg.lianliData?.body || '').slice(0, 18)}`,
        quoteText: (msg) => `[连理活页] ${(msg.lianliData?.body || msg.text || '').slice(0, 45)}`
    });
    BUS.registerMessageType('lianli_anniversary', {
        renderCard: (msg) => renderLianliChatCard('纪念日', msg),
        previewText: (msg) => `[纪念日] ${msg.lianliData?.title || ''}`,
        toastText: (msg) => `提醒了纪念日：${msg.lianliData?.title || ''}`,
        quoteText: (msg) => `[纪念日] ${msg.lianliData?.title || ''}`
    });

    BUS.registerPromptHook(({ targetCharId, isGroup }) => {
        if (isGroup || !state.partnerId || targetCharId !== state.partnerId) return '';
        const lines = [`【连理空间同步】你与对方已缔结唯一情侣空间「连理」，已相守第 ${getTogetherDays()} 天。`];
        const latest = state.diaries[0];
        if (latest && latest.text) {
            lines.push(`- 最新活页（${latest.date}，${latest.author === 'self' ? '对方' : '你'}写）：${latest.text.slice(0, 90)}`);
        }
        const pInfo = computePeriodStatus();
        if (pInfo.activeRec || (pInfo.daysUntilNext !== null && pInfo.daysUntilNext <= 3)) {
            lines.push(`- 生理期留意：对方当前处于「${pInfo.phaseLabel}」，可自然关照。`);
        }
        lines.push(`- 若想主动往连理活页本写一页短日记，可在回复末尾附 [LIANLI_DIARY:正文]。`);
        return lines.join('\n');
    });

    BUS.registerReplyTag(['LIANLI_DIARY', '连理日记'], {
        onParse(inner) {
            if (!inner) return null;
            return {
                type: 'lianli_diary',
                text: `[连理活页] ${inner}`,
                lianliData: { title: '活页随笔', body: inner, date: formatYMD(new Date()) }
            };
        },
        async onDeliver(burst, charId) {
            if (!state.partnerId || charId !== state.partnerId) return;
            const body = burst.lianliData?.body || burst.text || '';
            if (!body) return;
            const np = createBlankPage('partner');
            np.title = '随笔一页';
            np.text = body;
            state.diaries.unshift(np);
            await saveState();
            if (overlayEl.classList.contains('active')) renderAll();
        }
    });

    BUS.registerCharCleanup(async (deletedCharId) => {
        if (state.partnerId && state.partnerId === deletedCharId) {
            const keepPeriod = state.period;
            state = createDefaultState();
            state.period = keepPeriod;
            await saveState();
        }
    });

    BUS.registerOverlay(OVERLAY_ID, () => closeLianliSpace());

    // ----------------------------------------------------------------------
    // 14. 开关与入口自动接管
    // ----------------------------------------------------------------------
    async function openLianliSpace() {
        await loadState();
        ui.activeView = 'home';
        ui.gameMode = 'menu';
        ui.inviteFilterOpen = false;
        renderAll();
        overlayEl.classList.add('active');
        overlayEl.setAttribute('aria-hidden', 'false');
        CORE.setDockVisible(false);
    }

    function closeLianliSpace() {
        overlayEl.classList.remove('active');
        overlayEl.setAttribute('aria-hidden', 'true');
        closeSettingsSheet();
        CORE.setDockVisible(true);
    }

    window.openLianliSpace = openLianliSpace;
    window.closeLianliSpace = closeLianliSpace;

    new MutationObserver(() => {
        if (overlayEl.classList.contains('active')) renderAll();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui-theme'] });

    document.addEventListener('click', (e) => {
        if (e.target.closest(`#${OVERLAY_ID}`)) return;
        if (e.target.closest('#view-chat-chamber, #view-group-chamber')) return;
        const trigger = e.target.closest('button, [onclick], .hub-card, .app-card, .chamber-nav-item, .room-action-btn, [data-lianli-open]');
        if (!trigger) return;
        const txt = (trigger.innerText || trigger.textContent || '').trim();
        if (trigger.hasAttribute('data-lianli-open') || (txt.length <= 28 && /连理/.test(txt))) {
            e.preventDefault();
            e.stopPropagation();
            openLianliSpace();
        }
    }, true);

    loadState();
})();
