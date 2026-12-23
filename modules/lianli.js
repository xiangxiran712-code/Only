/* ==========================================================================
 * 素笺 Dossier · 插件模块：连理 // LIANLI（情侣空间）
 * 挂载方式：<script src="./modules/lianli.js?v=1"></script>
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
    // 1. 数据模型与默认状态
    // ----------------------------------------------------------------------
    const WALL_PRESETS = [
        {
            id: 'mist',
            name: '素宣晨雾',
            day: 'linear-gradient(155deg, #F4F1EA 0%, #E9E4D8 52%, #DFD9CA 100%)',
            night: 'linear-gradient(155deg, #1E2024 0%, #17191D 55%, #121418 100%)'
        },
        {
            id: 'bamboo',
            name: '松烟微雨',
            day: 'linear-gradient(155deg, #EEF1EC 0%, #DFE5DC 55%, #D3DBD0 100%)',
            night: 'linear-gradient(155deg, #1A201E 0%, #151A19 55%, #101414 100%)'
        },
        {
            id: 'blush',
            name: '晚霞残笺',
            day: 'linear-gradient(155deg, #F5EFEA 0%, #ECE0D8 55%, #E3D3C9 100%)',
            night: 'linear-gradient(155deg, #231C1D 0%, #1B1618 55%, #141113 100%)'
        }
    ];

    const TACIT_QUESTIONS = [
        '如果今晚不用顾及任何事，最想和对方一起在哪座城市的街头散步？',
        '对方做过的哪一件微不足道的小事，其实被你悄悄记了很久？',
        '两个人闹别扭时，你更希望先给彼此十分钟安静，还是当场拉住手把话说开？',
        '如果要共同养一样东西，你会选一盆容易养死的绿植，还是一只粘人的猫？',
        '下雨天的傍晚，你脑海里最适合两个人一起吃的一顿饭是什么？',
        '对方身上最让你安心、或者最让你偶尔有点吃醋的一个习惯是什么？',
        '如果把我们相处的感觉比作一种气味，你会选什么？',
        '十年后的某个普通周末清晨，你觉得我们俩会在做什么？',
        '对方哪一个瞬间，曾让你觉得“原来你也有这样一面”？',
        '如果今天可以向对方提一个不过分的小要求，你会提什么？'
    ];

    const LOT_DECK = {
        truth: [
            '说出你最近一次想起对方，但当时没发消息说出口的瞬间。',
            '坦白一件你其实很在意、但平时假装无所谓的小事。',
            '如果对方此刻就坐在你对面，你最想先碰触哪里？',
            '在对方所有的称呼或表情里，哪一种最容易让你心软？',
            '说一个你悄悄为对方改变过、或妥协过的小习惯。'
        ],
        date: [
            '约定下次见面的第一个动作：不许说话，先安静牵手走完一条街。',
            '由抽签者点一道想吃的菜，另一方负责查路线或亲自下厨。',
            '今晚睡前互换一首最近单曲循环的歌，并附上一句听后感。',
            '一起选一部老电影，看到一半谁先困谁负责泡明早的茶。',
            '找一个晴朗的傍晚，去买两杯热饮，沿着河边或公园慢走半小时。'
        ],
        pledge: [
            '兑现券：向对方讨一个不限时间、随时可以叫停的拥抱。',
            '认真夸对方三句，不许敷衍，必须具体到近期的一个细节。',
            '下一轮对话里，乖乖听从对方一个小指令，不许嘴硬反驳。',
            '亲手给对方写一条不少于三行的连理日记，留作凭证。',
            '把对方今天的心情排在首位，说一句只讲给两个人听的悄悄话。'
        ]
    };

    const SYMPTOM_TAGS = ['微痛', '腰酸', '嗜睡', '怕冷', '情绪低落', '食欲波动', '偏头痛', '水肿'];

    function createDefaultState() {
        return {
            partnerId: null,
            boundAt: null,
            startDate: '', // YYYY-MM-DD
            wallPreset: 'mist',
            wallCustomImage: '',
            coupleMotto: '岁岁常安，朝夕与共',
            diaries: [], // { id, author: 'self'|'partner', date, mood, text, createdAt, comment?: { author, text, time } }
            period: {
                cycleLength: 28,
                periodLength: 5,
                records: [], // { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' | '' }
                logs: {}     // 'YYYY-MM-DD': { symptoms: [], note: '' }
            },
            anniversaries: [], // { id, title, date: 'YYYY-MM-DD', repeatYearly: true, note: '' }
            games: {
                tacitHistory: [], // { id, date, question, userAnswer, partnerAnswer, partnerComment }
                lotHistory: []    // { id, date, category, prompt, partnerReply }
            }
        };
    }

    let state = createDefaultState();
    let ui = {
        activeTab: 'diary', // 'diary' | 'period' | 'anniversary' | 'game'
        calYear: new Date().getFullYear(),
        calMonth: new Date().getMonth(),
        selectedDay: formatYMD(new Date()),
        selectedInviteCharId: '',
        inviteLoading: false,
        diaryAiLoading: false,
        gameSubTab: 'tacit', // 'tacit' | 'lot'
        activeQuestion: TACIT_QUESTIONS[0],
        gameLoading: false,
        toastTimer: null
    };

    // ----------------------------------------------------------------------
    // 2. 工具函数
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
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const day = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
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
        const diff = diffDays(state.startDate, formatYMD(new Date()));
        return Math.max(1, diff + 1);
    }

    function showMiniToast(msg) {
        const el = document.getElementById('ll-mini-toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(ui.toastTimer);
        ui.toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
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
                        games: { ...def.games, ...(saved.games || {}) }
                    };
                    if (!Array.isArray(state.diaries)) state.diaries = [];
                    if (!Array.isArray(state.anniversaries)) state.anniversaries = [];
                    if (!Array.isArray(state.period.records)) state.period.records = [];
                    if (!state.period.logs || typeof state.period.logs !== 'object') state.period.logs = {};
                    if (!Array.isArray(state.games.tacitHistory)) state.games.tacitHistory = [];
                    if (!Array.isArray(state.games.lotHistory)) state.games.lotHistory = [];
                }
            }
        } catch (e) {
            console.warn('[连理] 读取存储失败:', e);
        }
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

    function getPartnerInfo() {
        if (!state.partnerId) return null;
        const c = CORE.getCharacter(state.partnerId);
        if (!c) return null;
        return {
            id: c.id,
            name: CORE.getCharName(c.id),
            avatar: c.avatar || '',
            persona: c.persona || c.description || ''
        };
    }

    function compressImageFile(file, maxW = 960, quality = 0.8) {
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
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    // ----------------------------------------------------------------------
    // 3. 生理期推算引擎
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
        let phaseLabel = '未记录';
        let phaseDetail = '点下方记下最近一次来潮，便会自动推算周期';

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
            phaseDetail = '宜温饮缓行，少受凉，把节奏放慢一些';
        } else if (lastRec) {
            const ovulationDay = addDaysYMD(nextPredictedStart, -14);
            const fertileStart = addDaysYMD(ovulationDay, -4);
            const fertileEnd = addDaysYMD(ovulationDay, 2);
            if (daysUntilNext <= 0) {
                phaseLabel = `预计已晚 ${Math.abs(daysUntilNext)} 天`;
                phaseDetail = '近期作息或情绪波动也会影响节律，注意保暖休息';
            } else if (daysUntilNext <= 3) {
                phaseLabel = `距下次约 ${daysUntilNext} 天`;
                phaseDetail = '经期将近，提前备好热饮与暖贴';
            } else if (refYmd >= fertileStart && refYmd <= fertileEnd) {
                phaseLabel = '易孕窗口期';
                phaseDetail = `预计下次来潮：${nextPredictedStart}`;
            } else {
                phaseLabel = '平稳安全期';
                phaseDetail = `距下次预计来潮还有 ${daysUntilNext} 天`;
            }
        }

        return {
            records,
            activeRec,
            lastRec,
            cycleLen,
            periodLen,
            nextPredictedStart,
            daysUntilNext,
            phaseLabel,
            phaseDetail
        };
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
            const fStart = addDaysYMD(ovu, -4);
            const fEnd = addDaysYMD(ovu, 2);
            if (ymd >= fStart && ymd <= fEnd) return 'is-fertile';
        }
        return '';
    }

    // ----------------------------------------------------------------------
    // 4. 纪念日计算
    // ----------------------------------------------------------------------
    function computeAnniversaryMeta(item) {
        const today = formatYMD(new Date());
        const dObj = parseYMD(item.date);
        if (!dObj) return { tag: '', value: '--', sub: '' };
        const rawDiff = diffDays(item.date, today);
        if (!item.repeatYearly) {
            if (rawDiff >= 0) {
                return { tag: '已过', value: `${rawDiff}`, unit: '天', sub: item.date };
            }
            return { tag: '倒数', value: `${Math.abs(rawDiff)}`, unit: '天', sub: item.date };
        }
        // 按年循环：算下一次纪念日距离今天多少天
        const now = parseYMD(today);
        let next = new Date(now.getFullYear(), dObj.getMonth(), dObj.getDate());
        if (next.getTime() < now.getTime()) {
            next = new Date(now.getFullYear() + 1, dObj.getMonth(), dObj.getDate());
        }
        const left = Math.round((next.getTime() - now.getTime()) / 86400000);
        const passed = Math.max(0, rawDiff);
        if (left === 0) {
            return { tag: '就在今日', value: '0', unit: '天', sub: `始于 ${item.date} · 已相伴 ${passed} 天` };
        }
        return {
            tag: '还有',
            value: `${left}`,
            unit: '天',
            sub: `始于 ${item.date}${passed > 0 ? ` · 已过 ${passed} 天` : ''}`
        };
    }

    // ----------------------------------------------------------------------
    // 5. 精致新中式 + INS 细线条样式（完整白昼 / 暗夜双主题）
    // ----------------------------------------------------------------------
    const LIANLI_CSS = `
        #${OVERLAY_ID} {
            --ll-bg: #F6F4EE;
            --ll-surface: #FCFBF8;
            --ll-surface-2: #F0ECE3;
            --ll-ink: #272522;
            --ll-muted: #868075;
            --ll-soft: #B4AEA3;
            --ll-line: rgba(39, 37, 34, 0.11);
            --ll-line-strong: rgba(39, 37, 34, 0.24);
            --ll-accent: #272522;
            --ll-accent-fg: #FAF8F4;
            --ll-rose: #B97270;
            --ll-rose-soft: rgba(185, 114, 112, 0.12);
            --ll-sage: #7E9281;
            --ll-sage-soft: rgba(126, 146, 129, 0.14);
            --ll-shadow: 0 8px 24px rgba(32, 29, 24, 0.05);
            position: fixed;
            inset: 0;
            z-index: 1058;
            display: none;
            flex-direction: column;
            background: var(--ll-bg);
            color: var(--ll-ink);
            font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Serif SC", "Songti SC", sans-serif;
            overflow: hidden;
            -webkit-font-smoothing: antialiased;
        }
        html[data-ui-theme="night"] #${OVERLAY_ID} {
            --ll-bg: #121316;
            --ll-surface: #181A1E;
            --ll-surface-2: #202329;
            --ll-ink: #EAE6DF;
            --ll-muted: #8F8B83;
            --ll-soft: #5D5B57;
            --ll-line: rgba(234, 230, 223, 0.10);
            --ll-line-strong: rgba(234, 230, 223, 0.24);
            --ll-accent: #E6E1D7;
            --ll-accent-fg: #151619;
            --ll-rose: #CE8987;
            --ll-rose-soft: rgba(206, 137, 135, 0.16);
            --ll-sage: #8EA692;
            --ll-sage-soft: rgba(142, 166, 146, 0.16);
            --ll-shadow: 0 10px 28px rgba(0, 0, 0, 0.32);
        }
        #${OVERLAY_ID}.active {
            display: flex;
            animation: llFadeIn 0.22s ease;
        }
        @keyframes llFadeIn {
            from { opacity: 0; transform: translateY(6px); }
            to { opacity: 1; transform: translateY(0); }
        }
        #${OVERLAY_ID} * { box-sizing: border-box; }

        /* 顶部导航 */
        .ll-topbar {
            position: absolute;
            top: 0; left: 0; right: 0;
            z-index: 20;
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: calc(env(safe-area-inset-top, 12px) + 10px) 16px 10px;
            pointer-events: none;
        }
        .ll-topbar-btn {
            pointer-events: auto;
            height: 30px;
            min-width: 30px;
            padding: 0 10px;
            border-radius: 999px;
            border: 0.8px solid var(--ll-line-strong);
            background: rgba(252, 251, 248, 0.72);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            color: var(--ll-ink);
            font-size: 11px;
            letter-spacing: 0.08em;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            cursor: pointer;
            transition: transform 0.15s ease, opacity 0.15s ease;
        }
        html[data-ui-theme="night"] .ll-topbar-btn {
            background: rgba(24, 26, 30, 0.72);
        }
        .ll-topbar-btn:active { transform: scale(0.95); }
        .ll-topbar-right {
            display: flex;
            gap: 6px;
        }

        /* 滚动画布 */
        .ll-scroll-shell {
            flex: 1;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            padding-bottom: calc(env(safe-area-inset-bottom, 16px) + 28px);
        }

        /* 顶部背景墙 + 拼图头像 */
        .ll-hero {
            position: relative;
            width: 100%;
            height: 222px;
            background-size: cover;
            background-position: center;
            border-bottom: 0.8px solid var(--ll-line);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: flex-end;
            padding-bottom: 20px;
            overflow: hidden;
        }
        .ll-hero::after {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(180deg, rgba(0,0,0,0.03) 0%, rgba(0,0,0,0) 42%, var(--ll-bg) 100%);
            pointer-events: none;
        }
        /* 细线条框装饰 */
        .ll-hero-frame {
            position: absolute;
            inset: 12px 12px 10px;
            border: 0.6px solid var(--ll-line);
            pointer-events: none;
            z-index: 1;
        }
        .ll-hero-frame::before,
        .ll-hero-frame::after {
            content: '';
            position: absolute;
            width: 7px;
            height: 7px;
            border-color: var(--ll-line-strong);
            border-style: solid;
        }
        .ll-hero-frame::before {
            top: -1px; left: -1px;
            border-width: 1px 0 0 1px;
        }
        .ll-hero-frame::after {
            bottom: -1px; right: -1px;
            border-width: 0 1px 1px 0;
        }

        .ll-puzzle-stage {
            position: relative;
            z-index: 3;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
        }
        .ll-puzzle-svg {
            width: 148px;
            height: 82px;
            filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.12));
            overflow: visible;
        }
        .ll-couple-meta {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 12px;
            letter-spacing: 0.12em;
            color: var(--ll-ink);
            font-weight: 500;
        }
        .ll-couple-amp {
            font-size: 10px;
            color: var(--ll-rose);
            font-family: Georgia, serif;
        }
        .ll-couple-days {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 10.5px;
            letter-spacing: 0.14em;
            color: var(--ll-muted);
            padding: 3px 10px;
            border: 0.8px solid var(--ll-line);
            border-radius: 999px;
            background: var(--ll-surface);
        }
        .ll-couple-days strong {
            color: var(--ll-ink);
            font-weight: 600;
            font-family: Georgia, serif;
            font-size: 11.5px;
        }

        /* 细线条 Tab 栏 */
        .ll-tabs {
            position: sticky;
            top: 0;
            z-index: 12;
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            background: var(--ll-bg);
            border-bottom: 0.8px solid var(--ll-line);
            padding: 0 12px;
        }
        .ll-tab {
            position: relative;
            background: none;
            border: none;
            padding: 12px 4px 10px;
            color: var(--ll-muted);
            font-size: 12px;
            letter-spacing: 0.14em;
            cursor: pointer;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 2px;
            transition: color 0.18s ease;
        }
        .ll-tab span.ll-tab-en {
            font-size: 8.5px;
            letter-spacing: 0.16em;
            opacity: 0.62;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .ll-tab.active {
            color: var(--ll-ink);
            font-weight: 600;
        }
        .ll-tab.active::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 26%;
            right: 26%;
            height: 1.5px;
            background: var(--ll-ink);
        }

        /* 主内容容器 */
        .ll-body {
            padding: 16px 16px 24px;
            max-width: 540px;
            margin: 0 auto;
            width: 100%;
        }

        /* 通用细线条卡片 */
        .ll-card {
            background: var(--ll-surface);
            border: 0.8px solid var(--ll-line);
            border-radius: 10px;
            padding: 14px;
            margin-bottom: 12px;
            box-shadow: var(--ll-shadow);
        }
        .ll-section-head {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 0.6px dashed var(--ll-line);
        }
        .ll-section-title {
            font-size: 12.5px;
            letter-spacing: 0.14em;
            font-weight: 600;
            color: var(--ll-ink);
        }
        .ll-section-sub {
            font-size: 10px;
            letter-spacing: 0.08em;
            color: var(--ll-muted);
        }

        /* 细线条按钮 */
        .ll-btn {
            height: 32px;
            padding: 0 12px;
            border-radius: 6px;
            border: 0.8px solid var(--ll-line-strong);
            background: transparent;
            color: var(--ll-ink);
            font-size: 11.5px;
            letter-spacing: 0.08em;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 5px;
            transition: opacity 0.15s ease, transform 0.12s ease;
        }
        .ll-btn:active { transform: scale(0.97); }
        .ll-btn:disabled { opacity: 0.45; cursor: not-allowed; }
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
        .ll-btn-sm {
            height: 26px;
            padding: 0 9px;
            font-size: 10.5px;
        }

        .ll-input, .ll-textarea, .ll-select {
            width: 100%;
            background: var(--ll-bg);
            border: 0.8px solid var(--ll-line);
            border-radius: 7px;
            padding: 9px 11px;
            color: var(--ll-ink);
            font-size: 12.5px;
            line-height: 1.55;
            outline: none;
            font-family: inherit;
        }
        .ll-input:focus, .ll-textarea:focus, .ll-select:focus {
            border-color: var(--ll-line-strong);
        }
        .ll-textarea {
            resize: vertical;
            min-height: 76px;
        }

        /* 未绑定：唯一邀请页 */
        .ll-invite-wrap {
            padding: calc(env(safe-area-inset-top, 12px) + 56px) 18px 30px;
            max-width: 460px;
            margin: 0 auto;
            width: 100%;
        }
        .ll-invite-header {
            text-align: center;
            margin-bottom: 18px;
        }
        .ll-invite-seal {
            width: 40px;
            height: 40px;
            margin: 0 auto 10px;
            border: 0.8px solid var(--ll-line-strong);
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 14px;
            letter-spacing: 0.1em;
            color: var(--ll-rose);
        }
        .ll-invite-title {
            font-size: 17px;
            letter-spacing: 0.22em;
            font-weight: 500;
            margin-bottom: 6px;
        }
        .ll-invite-desc {
            font-size: 11.5px;
            color: var(--ll-muted);
            line-height: 1.65;
        }
        .ll-char-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin: 12px 0;
        }
        .ll-char-pick {
            border: 0.8px solid var(--ll-line);
            border-radius: 8px;
            padding: 10px 6px;
            background: var(--ll-bg);
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
            cursor: pointer;
            transition: border-color 0.16s ease, background 0.16s ease;
        }
        .ll-char-pick.selected {
            border-color: var(--ll-rose);
            background: var(--ll-rose-soft);
        }
        .ll-char-pick-av {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            object-fit: cover;
            border: 0.8px solid var(--ll-line-strong);
            background: var(--ll-surface-2);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 13px;
            color: var(--ll-muted);
            overflow: hidden;
        }
        .ll-char-pick-av img { width: 100%; height: 100%; object-fit: cover; }
        .ll-char-pick-name {
            font-size: 11px;
            color: var(--ll-ink);
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        /* 日记模块 */
        .ll-mood-row {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            margin-bottom: 8px;
        }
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
        .ll-diary-item {
            position: relative;
            padding: 12px 13px;
            border: 0.8px solid var(--ll-line);
            border-radius: 9px;
            background: var(--ll-surface);
            margin-bottom: 10px;
        }
        .ll-diary-item.from-partner {
            border-left: 2px solid var(--ll-rose);
        }
        .ll-diary-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 7px;
            font-size: 10.5px;
            color: var(--ll-muted);
        }
        .ll-diary-author {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            color: var(--ll-ink);
            font-weight: 500;
            letter-spacing: 0.06em;
        }
        .ll-diary-text {
            font-size: 12.5px;
            line-height: 1.72;
            color: var(--ll-ink);
            white-space: pre-wrap;
            word-break: break-word;
        }
        .ll-diary-comment {
            margin-top: 9px;
            padding: 7px 10px;
            border-top: 0.6px dashed var(--ll-line);
            font-size: 11.5px;
            line-height: 1.6;
            color: var(--ll-muted);
            background: var(--ll-bg);
            border-radius: 6px;
        }
        .ll-diary-actions {
            margin-top: 8px;
            display: flex;
            justify-content: flex-end;
            gap: 8px;
        }

        /* 生理期日历 */
        .ll-period-hero {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
        }
        .ll-period-badge {
            font-size: 15px;
            font-weight: 600;
            letter-spacing: 0.08em;
            color: var(--ll-rose);
            margin-bottom: 3px;
        }
        .ll-cal-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 8px;
            font-size: 12px;
            letter-spacing: 0.1em;
        }
        .ll-cal-grid {
            display: grid;
            grid-template-columns: repeat(7, 1fr);
            gap: 4px;
            text-align: center;
        }
        .ll-cal-wk {
            font-size: 9.5px;
            color: var(--ll-muted);
            padding-bottom: 4px;
        }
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
        .ll-cal-day.is-actual {
            background: var(--ll-rose-soft);
            color: var(--ll-rose);
            border-color: rgba(185, 114, 112, 0.34);
            font-weight: 600;
        }
        .ll-cal-day.is-predicted {
            border: 0.8px dashed var(--ll-rose);
            color: var(--ll-rose);
        }
        .ll-cal-day.is-fertile {
            background: var(--ll-sage-soft);
            color: var(--ll-sage);
        }
        .ll-cal-day.is-today {
            text-decoration: underline;
            text-underline-offset: 3px;
        }
        .ll-cal-day.is-selected {
            border: 1px solid var(--ll-ink) !important;
        }
        .ll-cal-day.has-log::after {
            content: '';
            position: absolute;
            bottom: 3px;
            width: 3px;
            height: 3px;
            border-radius: 50%;
            background: var(--ll-ink);
        }
        .ll-cal-legend {
            display: flex;
            gap: 12px;
            justify-content: center;
            margin-top: 10px;
            font-size: 10px;
            color: var(--ll-muted);
        }
        .ll-legend-dot {
            display: inline-block;
            width: 7px;
            height: 7px;
            border-radius: 2px;
            margin-right: 4px;
            vertical-align: middle;
        }

        /* 纪念日模块 */
        .ll-anni-card {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 12px 13px;
            border: 0.8px solid var(--ll-line);
            border-radius: 9px;
            background: var(--ll-surface);
            margin-bottom: 9px;
        }
        .ll-anni-title {
            font-size: 13px;
            font-weight: 600;
            letter-spacing: 0.08em;
            margin-bottom: 3px;
        }
        .ll-anni-sub {
            font-size: 10.5px;
            color: var(--ll-muted);
        }
        .ll-anni-num-box {
            text-align: right;
            flex-shrink: 0;
            border-left: 0.6px solid var(--ll-line);
            padding-left: 12px;
        }
        .ll-anni-tag {
            font-size: 9.5px;
            color: var(--ll-muted);
            letter-spacing: 0.1em;
        }
        .ll-anni-val {
            font-size: 20px;
            font-family: Georgia, serif;
            color: var(--ll-ink);
            line-height: 1.15;
        }
        .ll-anni-val small {
            font-size: 10px;
            margin-left: 2px;
            color: var(--ll-muted);
        }

        /* 游戏模块 */
        .ll-sub-switch {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            margin-bottom: 12px;
        }
        .ll-sub-btn {
            padding: 8px;
            border-radius: 7px;
            border: 0.8px solid var(--ll-line);
            background: var(--ll-surface);
            color: var(--ll-muted);
            font-size: 11.5px;
            letter-spacing: 0.1em;
            cursor: pointer;
        }
        .ll-sub-btn.active {
            border-color: var(--ll-ink);
            color: var(--ll-ink);
            font-weight: 600;
        }
        .ll-question-box {
            padding: 13px;
            border: 0.8px dashed var(--ll-line-strong);
            border-radius: 8px;
            background: var(--ll-bg);
            font-size: 13px;
            line-height: 1.65;
            margin-bottom: 10px;
        }
        .ll-lot-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin-bottom: 10px;
        }
        .ll-lot-card {
            border: 0.8px solid var(--ll-line);
            border-radius: 8px;
            padding: 14px 8px;
            background: var(--ll-bg);
            text-align: center;
            cursor: pointer;
            transition: border-color 0.16s ease, transform 0.12s ease;
        }
        .ll-lot-card:active { transform: scale(0.96); }
        .ll-lot-card:hover { border-color: var(--ll-rose); }
        .ll-lot-kanji {
            font-size: 14px;
            letter-spacing: 0.16em;
            font-weight: 600;
            margin-bottom: 4px;
        }
        .ll-lot-en {
            font-size: 9px;
            color: var(--ll-muted);
            letter-spacing: 0.12em;
        }
        .ll-pair-reveal {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            margin-top: 8px;
        }
        .ll-pair-col {
            padding: 9px;
            border: 0.7px solid var(--ll-line);
            border-radius: 7px;
            background: var(--ll-bg);
            font-size: 11.5px;
            line-height: 1.6;
        }
        .ll-pair-col-hd {
            font-size: 10px;
            color: var(--ll-muted);
            margin-bottom: 4px;
            letter-spacing: 0.08em;
        }

        /* 底部设置弹窗 */
        .ll-sheet-backdrop {
            position: fixed;
            inset: 0;
            z-index: 1065;
            background: rgba(0, 0, 0, 0.36);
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

        /* 轻提示 */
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
            font-size: 11.5px;
            letter-spacing: 0.08em;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s ease, transform 0.2s ease;
        }
        #ll-mini-toast.show {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }

        /* 单聊/群聊中的「连理」专属卡片 */
        .ll-chat-card {
            width: 228px;
            background: #FCFBF8;
            color: #272522;
            border: 0.8px solid rgba(39, 37, 34, 0.16);
            border-radius: 10px;
            padding: 11px 12px;
            cursor: pointer;
            box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
        }
        html[data-ui-theme="night"] .ll-chat-card {
            background: #1A1C20;
            color: #EAE6DF;
            border-color: rgba(234, 230, 223, 0.15);
        }
        .ll-chat-card-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-size: 9.5px;
            letter-spacing: 0.14em;
            color: #B97270;
            padding-bottom: 6px;
            margin-bottom: 7px;
            border-bottom: 0.6px dashed rgba(185, 114, 112, 0.35);
        }
        .ll-chat-card-title {
            font-size: 12.5px;
            font-weight: 600;
            letter-spacing: 0.06em;
            margin-bottom: 4px;
        }
        .ll-chat-card-body {
            font-size: 11.5px;
            line-height: 1.55;
            opacity: 0.84;
            display: -webkit-box;
            -webkit-line-clamp: 3;
            -webkit-box-orient: vertical;
            overflow: hidden;
        }
        .ll-chat-card-foot {
            margin-top: 8px;
            padding-top: 6px;
            border-top: 0.6px solid rgba(128, 128, 128, 0.16);
            font-size: 9.5px;
            opacity: 0.62;
            display: flex;
            justify-content: space-between;
        }
    `;

    BUS.mountStyle('dossier-lianli-style', LIANLI_CSS);

    // ----------------------------------------------------------------------
    // 6. 挂载根 DOM 容器
    // ----------------------------------------------------------------------
    BUS.mountHtml(OVERLAY_ID, `
        <div id="${OVERLAY_ID}" aria-hidden="true">
            <div class="ll-topbar">
                <button class="ll-topbar-btn" id="ll-btn-close" title="返回">← 返回</button>
                <div class="ll-topbar-right" id="ll-topbar-actions"></div>
            </div>
            <div class="ll-scroll-shell" id="ll-scroll-shell"></div>
            <input type="file" id="ll-wall-file-input" accept="image/*" style="display:none;" />
            <div class="ll-sheet-backdrop" id="ll-settings-sheet"></div>
            <div id="ll-mini-toast"></div>
        </div>
    `);

    // ----------------------------------------------------------------------
    // 7. 核心渲染：双拼图咬合头像 SVG
    // ----------------------------------------------------------------------
    function renderPuzzleAvatarSvg(user, partner) {
        const uInitial = escHtml((user.name || '我').slice(0, 1));
        const pInitial = escHtml((partner.name || '伴').slice(0, 1));
        const isNight = CORE.getTheme() === 'night';
        const strokeColor = isNight ? 'rgba(234,230,223,0.72)' : 'rgba(255,255,255,0.92)';
        const outerLine = isNight ? 'rgba(234,230,223,0.28)' : 'rgba(39,37,34,0.22)';
        const fillFallbackL = isNight ? '#252830' : '#EAE5DA';
        const fillFallbackR = isNight ? '#2B2528' : '#E6DFDA';
        const textFill = isNight ? '#EAE6DF' : '#3B3732';

        // 精准咬合两块拼图路径（viewBox 0 0 148 82，接缝在 x=74，右侧凸起伸入 x=88）
        const leftPath = 'M 14 4 L 74 4 L 74 28 C 74 31.5 77 31.5 79.5 30 C 83 27.5 89 31.5 89 41 C 89 50.5 83 54.5 79.5 52 C 77 50.5 74 50.5 74 54 L 74 78 L 14 78 Q 4 78 4 68 L 4 14 Q 4 4 14 4 Z';
        const rightPath = 'M 74 4 L 134 4 Q 144 4 144 14 L 144 68 Q 144 78 134 78 L 74 78 L 74 54 C 74 50.5 77 50.5 79.5 52 C 83 54.5 89 50.5 89 41 C 89 31.5 83 27.5 79.5 30 C 77 31.5 74 31.5 74 28 L 74 4 Z';

        return `
            <svg class="ll-puzzle-svg" viewBox="0 0 148 82" xmlns="http://www.w3.org/2000/svg" aria-label="双人拼图头像">
                <defs>
                    <clipPath id="ll-clip-left"><path d="${leftPath}" /></clipPath>
                    <clipPath id="ll-clip-right"><path d="${rightPath}" /></clipPath>
                </defs>
                <!-- 左块：主人 -->
                <g clip-path="url(#ll-clip-left)">
                    <rect x="4" y="4" width="88" height="74" fill="${fillFallbackL}" />
                    ${user.avatar
                        ? `<image href="${escHtml(user.avatar)}" x="4" y="4" width="86" height="74" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="39" y="47" text-anchor="middle" font-size="22" fill="${textFill}" font-family="Songti SC, serif">${uInitial}</text>`
                    }
                </g>
                <!-- 右块：绑定角色 -->
                <g clip-path="url(#ll-clip-right)">
                    <rect x="66" y="4" width="78" height="74" fill="${fillFallbackR}" />
                    ${partner.avatar
                        ? `<image href="${escHtml(partner.avatar)}" x="66" y="4" width="78" height="74" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="112" y="47" text-anchor="middle" font-size="22" fill="${textFill}" font-family="Songti SC, serif">${pInitial}</text>`
                    }
                </g>
                <!-- 细线条描边与咬合缝 -->
                <path d="${leftPath}" fill="none" stroke="${strokeColor}" stroke-width="1.6" stroke-linejoin="round" />
                <path d="${rightPath}" fill="none" stroke="${strokeColor}" stroke-width="1.6" stroke-linejoin="round" />
                <rect x="4" y="4" width="140" height="74" rx="10" fill="none" stroke="${outerLine}" stroke-width="0.7" />
            </svg>
        `;
    }

    function getHeroBackgroundStyle() {
        if (state.wallCustomImage) {
            return `background-image: url('${state.wallCustomImage}');`;
        }
        const preset = WALL_PRESETS.find(p => p.id === state.wallPreset) || WALL_PRESETS[0];
        const bg = CORE.getTheme() === 'night' ? preset.night : preset.day;
        return `background: ${bg};`;
    }

    // ----------------------------------------------------------------------
    // 8. 界面主渲染
    // ----------------------------------------------------------------------
    function renderAll() {
        const shell = document.getElementById('ll-scroll-shell');
        const actions = document.getElementById('ll-topbar-actions');
        if (!shell || !actions) return;

        const partner = getPartnerInfo();
        if (!partner) {
            actions.innerHTML = '';
            shell.innerHTML = renderInviteView();
            return;
        }

        const user = getUserInfo();
        actions.innerHTML = `
            <button class="ll-topbar-btn" id="ll-btn-chat" title="前往单聊">私语</button>
            <button class="ll-topbar-btn" id="ll-btn-settings" title="空间设置">设置</button>
        `;

        shell.innerHTML = `
            <div class="ll-hero" style="${getHeroBackgroundStyle()}">
                <div class="ll-hero-frame"></div>
                <div class="ll-puzzle-stage">
                    ${renderPuzzleAvatarSvg(user, partner)}
                    <div class="ll-couple-meta">
                        <span>${escHtml(user.name)}</span>
                        <span class="ll-couple-amp">&amp;</span>
                        <span>${escHtml(partner.name)}</span>
                    </div>
                    <div class="ll-couple-days">
                        <span>相守</span>
                        <strong>${getTogetherDays()}</strong>
                        <span>日 · ${escHtml(state.coupleMotto || '岁岁常安')}</span>
                    </div>
                </div>
            </div>

            <div class="ll-tabs">
                <button class="ll-tab ${ui.activeTab === 'diary' ? 'active' : ''}" data-ll-tab="diary">
                    <span>日记</span><span class="ll-tab-en">DIARY</span>
                </button>
                <button class="ll-tab ${ui.activeTab === 'period' ? 'active' : ''}" data-ll-tab="period">
                    <span>生理期</span><span class="ll-tab-en">CYCLE</span>
                </button>
                <button class="ll-tab ${ui.activeTab === 'anniversary' ? 'active' : ''}" data-ll-tab="anniversary">
                    <span>纪念日</span><span class="ll-tab-en">DAYS</span>
                </button>
                <button class="ll-tab ${ui.activeTab === 'game' ? 'active' : ''}" data-ll-tab="game">
                    <span>游戏</span><span class="ll-tab-en">PLAY</span>
                </button>
            </div>

            <div class="ll-body">
                ${ui.activeTab === 'diary' ? renderDiaryTab(user, partner) : ''}
                ${ui.activeTab === 'period' ? renderPeriodTab(partner) : ''}
                ${ui.activeTab === 'anniversary' ? renderAnniversaryTab() : ''}
                ${ui.activeTab === 'game' ? renderGameTab(user, partner) : ''}
            </div>
        `;
    }

    // ---- 未绑定：唯一邀请视图 ----
    function renderInviteView() {
        const chars = CORE.getCharacters();
        if (!ui.selectedInviteCharId && chars.length > 0) {
            ui.selectedInviteCharId = chars[0].id;
        }
        return `
            <div class="ll-invite-wrap">
                <div class="ll-invite-header">
                    <div class="ll-invite-seal">连理</div>
                    <div class="ll-invite-title">择一人 · 启连理</div>
                    <div class="ll-invite-desc">
                        连理空间仅限与一位角色缔结。<br/>
                        递出邀请笺后，此间素笺日记、月信照料、岁时纪念与双人小戏都将与 TA 深度互通。
                    </div>
                </div>

                <div class="ll-card">
                    <div class="ll-section-head">
                        <span class="ll-section-title">选择邀约对象</span>
                        <span class="ll-section-sub">仅可绑定 1 位</span>
                    </div>
                    ${chars.length === 0
                        ? `<div style="font-size:12px;color:var(--ll-muted);padding:16px 0;text-align:center;">名册中尚未创建角色，请先前往名册录入一位角色。</div>`
                        : `
                        <div class="ll-char-grid">
                            ${chars.map(c => {
                                const name = CORE.getCharName(c.id);
                                const sel = ui.selectedInviteCharId === c.id ? 'selected' : '';
                                return `
                                    <div class="ll-char-pick ${sel}" data-ll-pick-char="${escHtml(c.id)}">
                                        <div class="ll-char-pick-av">
                                            ${c.avatar ? `<img src="${escHtml(c.avatar)}" alt="" />` : escHtml(name.slice(0, 1))}
                                        </div>
                                        <div class="ll-char-pick-name">${escHtml(name)}</div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                        <div style="margin-top:10px;">
                            <div style="font-size:10.5px;color:var(--ll-muted);margin-bottom:5px;letter-spacing:0.08em;">附上一句邀约短笺</div>
                            <input class="ll-input" id="ll-invite-note" type="text" maxlength="60" value="想和你一起开一间只放我们琐事的小空间。" placeholder="写给 TA 的邀请语..." />
                        </div>
                        <div style="display:flex;gap:8px;margin-top:12px;">
                            <button class="ll-btn ll-btn-primary" style="flex:1;" id="ll-btn-send-invite" ${ui.inviteLoading ? 'disabled' : ''}>
                                ${ui.inviteLoading ? '正在静候回音...' : '递出连理笺（AI 应约）'}
                            </button>
                            <button class="ll-btn" id="ll-btn-direct-bind" ${ui.inviteLoading ? 'disabled' : ''}>直接缔结</button>
                        </div>
                        `
                    }
                </div>
            </div>
        `;
    }

    // ---- Tab 1：素笺双笔（日记） ----
    function renderDiaryTab(user, partner) {
        const moods = ['清平', '微甜', '想念', '小郁', '微醺', '懒散'];
        return `
            <div class="ll-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">落笔素笺</span>
                    <span class="ll-section-sub">双方皆可书写与眉批</span>
                </div>
                <div class="ll-mood-row" id="ll-diary-moods">
                    ${moods.map((m, idx) => `<button type="button" class="ll-chip ${idx === 0 ? 'active' : ''}" data-ll-mood="${m}">${m}</button>`).join('')}
                </div>
                <textarea class="ll-textarea" id="ll-diary-input" placeholder="记下今天的小事、念头，或只写给 ${escHtml(partner.name)} 看的一句话..."></textarea>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:9px;flex-wrap:wrap;">
                    <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--ll-muted);cursor:pointer;">
                        <input type="checkbox" id="ll-diary-sync-chat" /> 同步卡片至单聊
                    </label>
                    <div style="display:flex;gap:6px;">
                        <button class="ll-btn ll-btn-sm" id="ll-btn-ai-diary" ${ui.diaryAiLoading ? 'disabled' : ''}>
                            ${ui.diaryAiLoading ? '执笔中...' : `请 ${escHtml(partner.name)} 写一篇`}
                        </button>
                        <button class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-post-diary">留存</button>
                    </div>
                </div>
            </div>

            ${state.diaries.length === 0
                ? `<div class="ll-card" style="text-align:center;color:var(--ll-muted);font-size:11.5px;padding:24px 12px;">素笺尚空，写下你们的第一则日常吧。</div>`
                : state.diaries.map(d => {
                    const isPartner = d.author === 'partner';
                    const authorName = isPartner ? partner.name : user.name;
                    return `
                        <div class="ll-diary-item ${isPartner ? 'from-partner' : ''}">
                            <div class="ll-diary-head">
                                <span class="ll-diary-author">
                                    <span>${escHtml(authorName)}</span>
                                    ${d.mood ? `<span class="ll-chip" style="padding:1px 6px;font-size:9.5px;pointer-events:none;">${escHtml(d.mood)}</span>` : ''}
                                </span>
                                <span>${escHtml(d.date)}</span>
                            </div>
                            <div class="ll-diary-text">${escHtml(d.text)}</div>
                            ${d.comment ? `
                                <div class="ll-diary-comment">
                                    <strong style="color:var(--ll-ink);font-weight:500;">${escHtml(d.comment.author === 'partner' ? partner.name : user.name)} 眉批：</strong>
                                    ${escHtml(d.comment.text)}
                                </div>
                            ` : ''}
                            <div class="ll-diary-actions">
                                ${!isPartner && !d.comment ? `<button class="ll-btn ll-btn-sm" data-ll-ai-comment="${escHtml(d.id)}">请 TA 写眉批</button>` : ''}
                                ${isPartner && !d.comment ? `<button class="ll-btn ll-btn-sm" data-ll-user-comment="${escHtml(d.id)}">回写眉批</button>` : ''}
                                <button class="ll-btn ll-btn-sm" data-ll-share-diary="${escHtml(d.id)}">发至单聊</button>
                                <button class="ll-btn ll-btn-sm" data-ll-del-diary="${escHtml(d.id)}" style="opacity:0.6;">删</button>
                            </div>
                        </div>
                    `;
                }).join('')
            }
        `;
    }

    // ---- Tab 2：月信小记（生理期） ----
    function renderPeriodTab(partner) {
        const info = computePeriodStatus();
        const todayYmd = formatYMD(new Date());
        const year = ui.calYear;
        const month = ui.calMonth;
        const firstDay = new Date(year, month, 1);
        const startWeekday = firstDay.getDay();
        const totalDays = new Date(year, month + 1, 0).getDate();
        const selLog = state.period.logs[ui.selectedDay] || { symptoms: [], note: '' };

        let cellsHtml = '';
        for (let i = 0; i < startWeekday; i++) {
            cellsHtml += `<div class="ll-cal-day is-empty"></div>`;
        }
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

        const isActiveNow = Boolean(info.activeRec);

        return `
            <div class="ll-card">
                <div class="ll-period-hero">
                    <div>
                        <div class="ll-period-badge">${escHtml(info.phaseLabel)}</div>
                        <div style="font-size:11px;color:var(--ll-muted);line-height:1.5;">${escHtml(info.phaseDetail)}</div>
                    </div>
                    <button class="ll-btn ${isActiveNow ? '' : 'll-btn-rose'}" id="ll-btn-toggle-period">
                        ${isActiveNow ? '标记结束' : '今日来潮'}
                    </button>
                </div>
                <div style="display:flex;gap:10px;margin-top:11px;padding-top:10px;border-top:0.6px dashed var(--ll-line);align-items:center;justify-content:space-between;flex-wrap:wrap;">
                    <div style="display:flex;gap:12px;font-size:11px;color:var(--ll-muted);">
                        <span>周期 <input id="ll-cycle-len" type="number" min="20" max="45" value="${info.cycleLen}" style="width:42px;text-align:center;background:var(--ll-bg);border:0.7px solid var(--ll-line);border-radius:4px;color:var(--ll-ink);padding:2px;" /> 天</span>
                        <span>行经 <input id="ll-period-len" type="number" min="2" max="10" value="${info.periodLen}" style="width:38px;text-align:center;background:var(--ll-bg);border:0.7px solid var(--ll-line);border-radius:4px;color:var(--ll-ink);padding:2px;" /> 天</span>
                    </div>
                    <button class="ll-btn ll-btn-sm" id="ll-btn-period-ping">告知 ${escHtml(partner.name)}</button>
                </div>
            </div>

            <div class="ll-card">
                <div class="ll-cal-head">
                    <button class="ll-btn ll-btn-sm" id="ll-cal-prev">‹</button>
                    <span>${year} 年 ${month + 1} 月</span>
                    <button class="ll-btn ll-btn-sm" id="ll-cal-next">›</button>
                </div>
                <div class="ll-cal-grid">
                    ${['日', '一', '二', '三', '四', '五', '六'].map(w => `<div class="ll-cal-wk">${w}</div>`).join('')}
                    ${cellsHtml}
                </div>
                <div class="ll-cal-legend">
                    <span><i class="ll-legend-dot" style="background:var(--ll-rose-soft);border:0.8px solid var(--ll-rose);"></i>经期</span>
                    <span><i class="ll-legend-dot" style="border:0.8px dashed var(--ll-rose);"></i>预计</span>
                    <span><i class="ll-legend-dot" style="background:var(--ll-sage-soft);"></i>易孕窗</span>
                </div>
            </div>

            <div class="ll-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">${escHtml(ui.selectedDay)} 体感记录</span>
                    <button class="ll-btn ll-btn-sm" id="ll-btn-mark-selected-start">设为来潮日</button>
                </div>
                <div class="ll-mood-row">
                    ${SYMPTOM_TAGS.map(tag => {
                        const on = (selLog.symptoms || []).includes(tag);
                        return `<button type="button" class="ll-chip ${on ? 'active' : ''}" data-ll-symptom="${tag}">${tag}</button>`;
                    }).join('')}
                </div>
                <div style="display:flex;gap:8px;margin-top:8px;">
                    <input class="ll-input" id="ll-period-note-input" type="text" placeholder="记录当天身体感受或想喝什么热饮..." value="${escHtml(selLog.note || '')}" />
                    <button class="ll-btn ll-btn-primary" id="ll-btn-save-period-log" style="flex-shrink:0;">保存</button>
                </div>
            </div>
        `;
    }

    // ---- Tab 3：岁时记（纪念日） ----
    function renderAnniversaryTab() {
        const primaryItem = {
            id: '__primary__',
            title: '缔结连理日',
            date: state.startDate || formatYMD(new Date()),
            repeatYearly: true,
            note: state.coupleMotto || ''
        };
        const pMeta = computeAnniversaryMeta(primaryItem);

        return `
            <div class="ll-anni-card" style="border-color:var(--ll-line-strong);">
                <div>
                    <div class="ll-anni-title">${escHtml(primaryItem.title)}</div>
                    <div class="ll-anni-sub">${escHtml(pMeta.sub)}</div>
                </div>
                <div class="ll-anni-num-box">
                    <div class="ll-anni-tag">相守总计</div>
                    <div class="ll-anni-val">${getTogetherDays()}<small>天</small></div>
                </div>
            </div>

            <div class="ll-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">添一则纪念日</span>
                    <span class="ll-section-sub">自动记数与周年提醒</span>
                </div>
                <div style="display:grid;grid-template-columns:1fr 126px;gap:8px;margin-bottom:8px;">
                    <input class="ll-input" id="ll-anni-title-in" type="text" maxlength="24" placeholder="如：初次相见 / 生日" />
                    <input class="ll-input" id="ll-anni-date-in" type="date" value="${formatYMD(new Date())}" />
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <label style="font-size:11px;color:var(--ll-muted);display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
                        <input type="checkbox" id="ll-anni-repeat-in" checked /> 按年循环倒数
                    </label>
                    <button class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-add-anni">记入岁时</button>
                </div>
            </div>

            ${state.anniversaries.map(item => {
                const m = computeAnniversaryMeta(item);
                return `
                    <div class="ll-anni-card">
                        <div style="min-width:0;flex:1;">
                            <div class="ll-anni-title">${escHtml(item.title)}</div>
                            <div class="ll-anni-sub">${escHtml(m.sub)}</div>
                            <div style="display:flex;gap:6px;margin-top:6px;">
                                <button class="ll-btn ll-btn-sm" data-ll-share-anni="${escHtml(item.id)}">发至单聊</button>
                                <button class="ll-btn ll-btn-sm" data-ll-del-anni="${escHtml(item.id)}" style="opacity:0.6;">删</button>
                            </div>
                        </div>
                        <div class="ll-anni-num-box">
                            <div class="ll-anni-tag">${escHtml(m.tag)}</div>
                            <div class="ll-anni-val">${escHtml(m.value)}<small>${escHtml(m.unit || '')}</small></div>
                        </div>
                    </div>
                `;
            }).join('')}
        `;
    }

    // ---- Tab 4：双人小戏（游戏） ----
    function renderGameTab(user, partner) {
        return `
            <div class="ll-sub-switch">
                <button class="ll-sub-btn ${ui.gameSubTab === 'tacit' ? 'active' : ''}" data-ll-game-sub="tacit">默契盲盒 · 一问</button>
                <button class="ll-sub-btn ${ui.gameSubTab === 'lot' ? 'active' : ''}" data-ll-game-sub="lot">折枝抽签 · 小约</button>
            </div>

            ${ui.gameSubTab === 'tacit' ? `
                <div class="ll-card">
                    <div class="ll-section-head">
                        <span class="ll-section-title">今日默契题</span>
                        <button class="ll-btn ll-btn-sm" id="ll-btn-next-q">换一题</button>
                    </div>
                    <div class="ll-question-box">${escHtml(ui.activeQuestion)}</div>
                    <textarea class="ll-textarea" id="ll-tacit-input" style="min-height:62px;" placeholder="先封存你的答案，再揭晓 ${escHtml(partner.name)} 的回答..."></textarea>
                    <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                        <button class="ll-btn ll-btn-primary" id="ll-btn-submit-tacit" ${ui.gameLoading ? 'disabled' : ''}>
                            ${ui.gameLoading ? `正在等 ${escHtml(partner.name)} 落笔...` : '封存并揭晓双人答案'}
                        </button>
                    </div>
                </div>
                ${state.games.tacitHistory.slice(0, 6).map(g => `
                    <div class="ll-card">
                        <div style="font-size:11.5px;font-weight:600;margin-bottom:4px;">Q：${escHtml(g.question)}</div>
                        <div class="ll-pair-reveal">
                            <div class="ll-pair-col">
                                <div class="ll-pair-col-hd">${escHtml(user.name)}</div>
                                <div>${escHtml(g.userAnswer)}</div>
                            </div>
                            <div class="ll-pair-col">
                                <div class="ll-pair-col-hd">${escHtml(partner.name)}</div>
                                <div>${escHtml(g.partnerAnswer)}</div>
                            </div>
                        </div>
                        ${g.partnerComment ? `<div style="margin-top:8px;font-size:11px;color:var(--ll-muted);line-height:1.55;">${escHtml(partner.name)}：${escHtml(g.partnerComment)}</div>` : ''}
                    </div>
                `).join('')}
            ` : `
                <div class="ll-card">
                    <div class="ll-section-head">
                        <span class="ll-section-title">轻点折枝抽一签</span>
                        <span class="ll-section-sub">由 ${escHtml(partner.name)} 即时回应</span>
                    </div>
                    <div class="ll-lot-grid">
                        <div class="ll-lot-card" data-ll-draw-lot="truth">
                            <div class="ll-lot-kanji">真心话</div>
                            <div class="ll-lot-en">TRUTH</div>
                        </div>
                        <div class="ll-lot-card" data-ll-draw-lot="date">
                            <div class="ll-lot-kanji">轻约会</div>
                            <div class="ll-lot-en">DATE</div>
                        </div>
                        <div class="ll-lot-card" data-ll-draw-lot="pledge">
                            <div class="ll-lot-kanji">小约定</div>
                            <div class="ll-lot-en">PLEDGE</div>
                        </div>
                    </div>
                    ${ui.gameLoading ? `<div style="text-align:center;font-size:11.5px;color:var(--ll-muted);padding:8px 0;">正在摇签并等候 ${escHtml(partner.name)} 拆笺...</div>` : ''}
                </div>
                ${state.games.lotHistory.slice(0, 8).map(item => `
                    <div class="ll-card">
                        <div class="ll-diary-head">
                            <span class="ll-diary-author">${escHtml(item.category)}</span>
                            <span>${escHtml(item.date)}</span>
                        </div>
                        <div style="font-size:12px;color:var(--ll-muted);margin-bottom:7px;">签文：${escHtml(item.prompt)}</div>
                        <div style="font-size:12.5px;line-height:1.68;">${escHtml(item.partnerReply)}</div>
                    </div>
                `).join('')}
            `}
        `;
    }

    // ---- 空间设置底部抽屉 ----
    function openSettingsSheet() {
        const sheet = document.getElementById('ll-settings-sheet');
        if (!sheet) return;
        const partner = getPartnerInfo();
        sheet.innerHTML = `
            <div class="ll-sheet" onclick="event.stopPropagation()">
                <div class="ll-section-head">
                    <span class="ll-section-title">连理空间设置</span>
                    <button class="ll-btn ll-btn-sm" id="ll-sheet-close">关闭</button>
                </div>
                <div style="margin-bottom:12px;">
                    <div style="font-size:11px;color:var(--ll-muted);margin-bottom:6px;">背景墙样式</div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${WALL_PRESETS.map(p => `
                            <button class="ll-btn ll-btn-sm ${!state.wallCustomImage && state.wallPreset === p.id ? 'll-btn-primary' : ''}" data-ll-wall-preset="${p.id}">${p.name}</button>
                        `).join('')}
                        <button class="ll-btn ll-btn-sm" id="ll-btn-upload-wall">上传相片</button>
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 130px;gap:8px;margin-bottom:12px;">
                    <div>
                        <div style="font-size:11px;color:var(--ll-muted);margin-bottom:4px;">空间短语</div>
                        <input class="ll-input" id="ll-set-motto" type="text" maxlength="20" value="${escHtml(state.coupleMotto)}" />
                    </div>
                    <div>
                        <div style="font-size:11px;color:var(--ll-muted);margin-bottom:4px;">缔结日期</div>
                        <input class="ll-input" id="ll-set-start" type="date" value="${escHtml(state.startDate || formatYMD(new Date()))}" />
                    </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:0.6px dashed var(--ll-line);">
                    <button class="ll-btn ll-btn-rose ll-btn-sm" id="ll-btn-unbind">与 ${escHtml(partner?.name || 'TA')} 解除连理</button>
                    <button class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-save-settings">保存设置</button>
                </div>
            </div>
        `;
        sheet.classList.add('active');
    }

    function closeSettingsSheet() {
        document.getElementById('ll-settings-sheet')?.classList.remove('active');
    }

    // ----------------------------------------------------------------------
    // 9. 业务交互与 AI 联动
    // ----------------------------------------------------------------------
    function buildCharacterContextPrompt(partner) {
        const user = getUserInfo();
        const recent = CORE.getChatHistory(partner.id, 10)
            .map(m => `${m.role === 'self' ? user.name : partner.name}：${(m.text || '').slice(0, 120)}`)
            .join('\n');
        const mem = CORE.getMemories(partner.id, []);
        return [
            `你是角色「${partner.name}」，用户是「${user.name}」。`,
            partner.persona ? `角色人设摘要：${String(partner.persona).slice(0, 600)}` : '',
            mem ? `相关记忆参考：${String(mem).slice(0, 500)}` : '',
            recent ? `近期对话片段：\n${recent}` : '',
            `严格保持角色原本的口吻、脾气与分寸感，口语自然真实，不要播报设定或过度煽情。`
        ].filter(Boolean).join('\n');
    }

    async function handleInvite(useAi) {
        if (!ui.selectedInviteCharId) return;
        const charId = ui.selectedInviteCharId;
        const charName = CORE.getCharName(charId);
        const note = (document.getElementById('ll-invite-note')?.value || '').trim() || '想和你一起开通连理空间。';
        const partnerObj = CORE.getCharacter(charId);
        if (!partnerObj) return;

        // 先往单聊发送连理邀请笺卡片
        CORE.pushToSingleChat(charId, {
            role: 'self',
            type: 'lianli_invite',
            text: `[连理邀请笺] ${note}`,
            lianliData: {
                title: '连理邀约',
                body: note,
                status: '已递出'
            }
        });

        let acceptReply = '';
        if (useAi) {
            ui.inviteLoading = true;
            renderAll();
            try {
                const sys = buildCharacterContextPrompt({ id: charId, name: charName, persona: partnerObj.persona || partnerObj.description || '' });
                const usr = `对方刚向你递出了一份“连理情侣空间”的唯一绑定邀请，附言是：“${note}”。请以你本人的真实性格简短回应（1～3句），表明你接受了这份邀请。`;
                acceptReply = (await CORE.callLLM(sys, usr, { minTokens: 200 })).trim();
            } catch (e) {
                acceptReply = '好，我收下了。以后那些细碎的事，都记在里面吧。';
            } finally {
                ui.inviteLoading = false;
            }
            if (acceptReply) {
                CORE.pushToSingleChat(charId, {
                    role: 'target',
                    type: 'text',
                    text: acceptReply
                });
            }
        }

        state.partnerId = charId;
        state.boundAt = Date.now();
        state.startDate = formatYMD(new Date());
        await saveState();
        renderAll();
        showMiniToast(`已与 ${charName} 缔结连理`);
    }

    async function handleAiWriteDiary() {
        const partner = getPartnerInfo();
        if (!partner || ui.diaryAiLoading) return;
        ui.diaryAiLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const latestUserDiary = state.diaries.find(d => d.author === 'self');
            const usr = [
                `你们已经在「连理」情侣空间相守第 ${getTogetherDays()} 天。`,
                latestUserDiary ? `对方最近写的一篇日记是：“${latestUserDiary.text}”。` : '',
                `请以你的视角写一篇简短的日常情侣日记（70~140字），记录今天的生活片段或对对方的念头。第一行只写一个两字心情词（如：清平、微倦、念想），换行后写正文，不要多余解释。`
            ].filter(Boolean).join('\n');
            const raw = (await CORE.callLLM(sys, usr, { minTokens: 400 })).trim();
            const lines = raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
            let mood = '记事';
            let body = raw;
            if (lines.length >= 2 && lines[0].length <= 6) {
                mood = lines[0].replace(/[【】\[\]：:]/g, '');
                body = lines.slice(1).join('\n');
            }
            state.diaries.unshift({
                id: 'lld_' + Date.now(),
                author: 'partner',
                date: formatYMD(new Date()),
                mood,
                text: body,
                createdAt: Date.now()
            });
            await saveState();
            showMiniToast(`${partner.name} 写下了一篇新日记`);
        } catch (e) {
            showMiniToast(e.message || '请先在接口枢纽配置 API');
        } finally {
            ui.diaryAiLoading = false;
            renderAll();
        }
    }

    async function handleAiCommentDiary(diaryId) {
        const partner = getPartnerInfo();
        const entry = state.diaries.find(d => d.id === diaryId);
        if (!partner || !entry) return;
        showMiniToast(`正在请 ${partner.name} 写眉批...`);
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = `对方在连理空间写了一篇日记：“${entry.text}”。请给这篇日记写一句简短的眉批留言（15~45字），贴合你的人设，直接输出留言正文。`;
            const reply = (await CORE.callLLM(sys, usr, { minTokens: 200 })).trim();
            entry.comment = { author: 'partner', text: reply, time: Date.now() };
            await saveState();
            renderAll();
            showMiniToast('眉批已落款');
        } catch (e) {
            showMiniToast(e.message || '生成眉批失败');
        }
    }

    async function handleSubmitTacit() {
        const partner = getPartnerInfo();
        const ans = (document.getElementById('ll-tacit-input')?.value || '').trim();
        if (!partner || !ans || ui.gameLoading) {
            if (!ans) showMiniToast('请先写下你的答案');
            return;
        }
        ui.gameLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = [
                `你们在连理空间玩“默契盲盒”问答。`,
                `题目：「${ui.activeQuestion}」`,
                `对方的回答：「${ans}」`,
                `请按以下两行格式回复（不要输出其他多余说明）：`,
                `我的答案：（写下你的真实答案，15~45字）`,
                `评语：（看完对方答案后的一句自然反应，15~45字）`
            ].join('\n');
            const raw = (await CORE.callLLM(sys, usr, { minTokens: 320 })).trim();
            const m1 = raw.match(/我的答案[：:]\s*([\s\S]*?)(?=\n\s*评语[：:]|$)/);
            const m2 = raw.match(/评语[：:]\s*([\s\S]*)$/);
            const partnerAnswer = (m1 ? m1[1] : raw).trim();
            const partnerComment = (m2 ? m2[1] : '').trim();
            state.games.tacitHistory.unshift({
                id: 'llg_' + Date.now(),
                date: formatYMD(new Date()),
                question: ui.activeQuestion,
                userAnswer: ans,
                partnerAnswer,
                partnerComment
            });
            await saveState();
            ui.activeQuestion = TACIT_QUESTIONS[Math.floor(Math.random() * TACIT_QUESTIONS.length)];
        } catch (e) {
            showMiniToast(e.message || '请先配置接口枢纽 API');
        } finally {
            ui.gameLoading = false;
            renderAll();
        }
    }

    async function handleDrawLot(type) {
        const partner = getPartnerInfo();
        if (!partner || ui.gameLoading) return;
        const list = LOT_DECK[type] || LOT_DECK.truth;
        const promptText = list[Math.floor(Math.random() * list.length)];
        const catMap = { truth: '真心话', date: '轻约会', pledge: '小约定' };
        const category = catMap[type] || '折枝签';

        ui.gameLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = `你们在连理空间抽中了一支【${category}】签，签文是：“${promptText}”。请以你本人的性格与当前关系，认真接下这支签并回应（35~90字）。`;
            const reply = (await CORE.callLLM(sys, usr, { minTokens: 320 })).trim();
            state.games.lotHistory.unshift({
                id: 'lll_' + Date.now(),
                date: formatYMD(new Date()),
                category,
                prompt: promptText,
                partnerReply: reply
            });
            await saveState();
        } catch (e) {
            showMiniToast(e.message || '请先配置接口枢纽 API');
        } finally {
            ui.gameLoading = false;
            renderAll();
        }
    }

    // ----------------------------------------------------------------------
    // 10. 事件委托
    // ----------------------------------------------------------------------
    const overlayEl = document.getElementById(OVERLAY_ID);

    overlayEl.addEventListener('click', async (e) => {
        const t = e.target;

        if (t.closest('#ll-btn-close')) {
            closeLianliSpace();
            return;
        }
        if (t.closest('#ll-btn-chat') && state.partnerId) {
            closeLianliSpace();
            CORE.openSingleChat(state.partnerId);
            return;
        }
        if (t.closest('#ll-btn-settings')) {
            openSettingsSheet();
            return;
        }
        if (t.id === 'll-settings-sheet' || t.closest('#ll-sheet-close')) {
            closeSettingsSheet();
            return;
        }

        // 选择邀约对象
        const pickChar = t.closest('[data-ll-pick-char]');
        if (pickChar) {
            ui.selectedInviteCharId = pickChar.getAttribute('data-ll-pick-char');
            renderAll();
            return;
        }
        if (t.closest('#ll-btn-send-invite')) {
            await handleInvite(true);
            return;
        }
        if (t.closest('#ll-btn-direct-bind')) {
            await handleInvite(false);
            return;
        }

        // 切换主 Tab
        const tabBtn = t.closest('[data-ll-tab]');
        if (tabBtn) {
            ui.activeTab = tabBtn.getAttribute('data-ll-tab');
            renderAll();
            return;
        }

        // 日记心情选择
        const moodBtn = t.closest('[data-ll-mood]');
        if (moodBtn) {
            overlayEl.querySelectorAll('[data-ll-mood]').forEach(el => el.classList.remove('active'));
            moodBtn.classList.add('active');
            return;
        }

        // 发布用户日记
        if (t.closest('#ll-btn-post-diary')) {
            const input = document.getElementById('ll-diary-input');
            const text = (input?.value || '').trim();
            if (!text) { showMiniToast('先写点什么再留存吧'); return; }
            const mood = overlayEl.querySelector('[data-ll-mood].active')?.getAttribute('data-ll-mood') || '清平';
            const syncChat = Boolean(document.getElementById('ll-diary-sync-chat')?.checked);
            const item = {
                id: 'lld_' + Date.now(),
                author: 'self',
                date: formatYMD(new Date()),
                mood,
                text,
                createdAt: Date.now()
            };
            state.diaries.unshift(item);
            await saveState();
            if (syncChat && state.partnerId) {
                CORE.pushToSingleChat(state.partnerId, {
                    role: 'self',
                    type: 'lianli_diary',
                    text: `[连理日记] ${text}`,
                    lianliData: { title: `素笺日记 · ${mood}`, body: text, date: item.date }
                });
            }
            renderAll();
            showMiniToast(syncChat ? '日记已留存并送至单聊' : '日记已留存');
            return;
        }

        if (t.closest('#ll-btn-ai-diary')) {
            await handleAiWriteDiary();
            return;
        }

        const aiComBtn = t.closest('[data-ll-ai-comment]');
        if (aiComBtn) {
            await handleAiCommentDiary(aiComBtn.getAttribute('data-ll-ai-comment'));
            return;
        }

        const userComBtn = t.closest('[data-ll-user-comment]');
        if (userComBtn) {
            const id = userComBtn.getAttribute('data-ll-user-comment');
            const entry = state.diaries.find(d => d.id === id);
            if (!entry) return;
            const txt = window.prompt('写一句给 TA 的眉批留言：', '');
            if (txt && txt.trim()) {
                entry.comment = { author: 'self', text: txt.trim(), time: Date.now() };
                await saveState();
                renderAll();
                showMiniToast('眉批已保存');
            }
            return;
        }

        const shareDiaryBtn = t.closest('[data-ll-share-diary]');
        if (shareDiaryBtn && state.partnerId) {
            const entry = state.diaries.find(d => d.id === shareDiaryBtn.getAttribute('data-ll-share-diary'));
            if (entry) {
                CORE.pushToSingleChat(state.partnerId, {
                    role: 'self',
                    type: 'lianli_diary',
                    text: `[连理日记] ${entry.text}`,
                    lianliData: { title: `素笺日记 · ${entry.mood || '日常'}`, body: entry.text, date: entry.date }
                });
                showMiniToast('已分享至单聊');
            }
            return;
        }

        const delDiaryBtn = t.closest('[data-ll-del-diary]');
        if (delDiaryBtn) {
            const id = delDiaryBtn.getAttribute('data-ll-del-diary');
            state.diaries = state.diaries.filter(d => d.id !== id);
            await saveState();
            renderAll();
            return;
        }

        // 生理期操作
        if (t.closest('#ll-btn-toggle-period')) {
            const today = formatYMD(new Date());
            const info = computePeriodStatus(today);
            if (info.activeRec) {
                info.activeRec.end = today;
                showMiniToast('已标记本次经期结束');
            } else {
                state.period.records.push({ start: today, end: '' });
                showMiniToast('已记录今日来潮，注意保暖');
            }
            await saveState();
            renderAll();
            return;
        }
        if (t.closest('#ll-btn-mark-selected-start')) {
            const exists = state.period.records.find(r => r.start === ui.selectedDay);
            if (!exists) {
                state.period.records.push({ start: ui.selectedDay, end: '' });
                await saveState();
                renderAll();
                showMiniToast(`已将 ${ui.selectedDay} 设为来潮起始日`);
            }
            return;
        }
        if (t.closest('#ll-btn-period-ping') && state.partnerId) {
            const info = computePeriodStatus();
            const log = state.period.logs[formatYMD(new Date())];
            const sym = log?.symptoms?.length ? `（今日体感：${log.symptoms.join('、')}）` : '';
            CORE.pushToSingleChat(state.partnerId, {
                role: 'self',
                type: 'lianli_diary',
                text: `[月信小记] ${info.phaseLabel}${sym}`,
                lianliData: {
                    title: '月信小记 · 状态同步',
                    body: `${info.phaseLabel}。${sym || info.phaseDetail}`,
                    date: formatYMD(new Date())
                }
            });
            showMiniToast('已同步给对方');
            return;
        }
        if (t.closest('#ll-cal-prev')) {
            ui.calMonth -= 1;
            if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear -= 1; }
            renderAll();
            return;
        }
        if (t.closest('#ll-cal-next')) {
            ui.calMonth += 1;
            if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear += 1; }
            renderAll();
            return;
        }
        const dayBtn = t.closest('[data-ll-day]');
        if (dayBtn) {
            ui.selectedDay = dayBtn.getAttribute('data-ll-day');
            renderAll();
            return;
        }
        const symBtn = t.closest('[data-ll-symptom]');
        if (symBtn) {
            const tag = symBtn.getAttribute('data-ll-symptom');
            if (!state.period.logs[ui.selectedDay]) state.period.logs[ui.selectedDay] = { symptoms: [], note: '' };
            const arr = state.period.logs[ui.selectedDay].symptoms;
            const idx = arr.indexOf(tag);
            if (idx >= 0) arr.splice(idx, 1); else arr.push(tag);
            await saveState();
            renderAll();
            return;
        }
        if (t.closest('#ll-btn-save-period-log')) {
            const note = (document.getElementById('ll-period-note-input')?.value || '').trim();
            if (!state.period.logs[ui.selectedDay]) state.period.logs[ui.selectedDay] = { symptoms: [], note: '' };
            state.period.logs[ui.selectedDay].note = note;
            await saveState();
            renderAll();
            showMiniToast('当日体感已记录');
            return;
        }

        // 纪念日操作
        if (t.closest('#ll-btn-add-anni')) {
            const title = (document.getElementById('ll-anni-title-in')?.value || '').trim();
            const date = document.getElementById('ll-anni-date-in')?.value || formatYMD(new Date());
            const repeatYearly = Boolean(document.getElementById('ll-anni-repeat-in')?.checked);
            if (!title) { showMiniToast('请填写纪念日名称'); return; }
            state.anniversaries.unshift({
                id: 'lla_' + Date.now(),
                title,
                date,
                repeatYearly
            });
            await saveState();
            renderAll();
            showMiniToast('已记入岁时');
            return;
        }
        const shareAnniBtn = t.closest('[data-ll-share-anni]');
        if (shareAnniBtn && state.partnerId) {
            const item = state.anniversaries.find(a => a.id === shareAnniBtn.getAttribute('data-ll-share-anni'));
            if (item) {
                const m = computeAnniversaryMeta(item);
                CORE.pushToSingleChat(state.partnerId, {
                    role: 'self',
                    type: 'lianli_anniversary',
                    text: `[岁时纪念日] ${item.title}（${m.tag}${m.value}${m.unit || ''}）`,
                    lianliData: { title: item.title, body: `${m.tag} ${m.value}${m.unit || ''} · ${m.sub}`, date: item.date }
                });
                showMiniToast('纪念日卡片已发至单聊');
            }
            return;
        }
        const delAnniBtn = t.closest('[data-ll-del-anni]');
        if (delAnniBtn) {
            const id = delAnniBtn.getAttribute('data-ll-del-anni');
            state.anniversaries = state.anniversaries.filter(a => a.id !== id);
            await saveState();
            renderAll();
            return;
        }

        // 游戏操作
        const gSub = t.closest('[data-ll-game-sub]');
        if (gSub) {
            ui.gameSubTab = gSub.getAttribute('data-ll-game-sub');
            renderAll();
            return;
        }
        if (t.closest('#ll-btn-next-q')) {
            const pool = TACIT_QUESTIONS.filter(q => q !== ui.activeQuestion);
            ui.activeQuestion = pool[Math.floor(Math.random() * pool.length)] || TACIT_QUESTIONS[0];
            renderAll();
            return;
        }
        if (t.closest('#ll-btn-submit-tacit')) {
            await handleSubmitTacit();
            return;
        }
        const lotBtn = t.closest('[data-ll-draw-lot]');
        if (lotBtn) {
            await handleDrawLot(lotBtn.getAttribute('data-ll-draw-lot'));
            return;
        }

        // 设置弹窗交互
        const presetBtn = t.closest('[data-ll-wall-preset]');
        if (presetBtn) {
            state.wallPreset = presetBtn.getAttribute('data-ll-wall-preset');
            state.wallCustomImage = '';
            await saveState();
            renderAll();
            openSettingsSheet();
            return;
        }
        if (t.closest('#ll-btn-upload-wall')) {
            document.getElementById('ll-wall-file-input')?.click();
            return;
        }
        if (t.closest('#ll-btn-save-settings')) {
            const motto = (document.getElementById('ll-set-motto')?.value || '').trim();
            const start = document.getElementById('ll-set-start')?.value || '';
            if (motto) state.coupleMotto = motto;
            if (start) state.startDate = start;
            await saveState();
            closeSettingsSheet();
            renderAll();
            showMiniToast('空间设置已保存');
            return;
        }
        if (t.closest('#ll-btn-unbind')) {
            if (window.confirm('确定解除当前连理绑定吗？解除后可重新邀请其他角色，但当前双人日记与游戏记录将被清空。')) {
                const keepPeriod = state.period;
                state = createDefaultState();
                state.period = keepPeriod;
                await saveState();
                closeSettingsSheet();
                renderAll();
                showMiniToast('已解除连理关系');
            }
            return;
        }
    });

    // 周期数字变更与背景墙上传
    overlayEl.addEventListener('change', async (e) => {
        if (e.target.id === 'll-cycle-len' || e.target.id === 'll-period-len') {
            const c = parseInt(document.getElementById('ll-cycle-len')?.value, 10);
            const p = parseInt(document.getElementById('ll-period-len')?.value, 10);
            if (!isNaN(c)) state.period.cycleLength = Math.max(20, Math.min(45, c));
            if (!isNaN(p)) state.period.periodLength = Math.max(2, Math.min(10, p));
            await saveState();
            renderAll();
        }
        if (e.target.id === 'll-wall-file-input' && e.target.files?.[0]) {
            try {
                state.wallCustomImage = await compressImageFile(e.target.files[0]);
                await saveState();
                renderAll();
                closeSettingsSheet();
                showMiniToast('背景墙已更换');
            } catch (err) {
                showMiniToast('图片读取失败');
            }
            e.target.value = '';
        }
    });

    // ----------------------------------------------------------------------
    // 11. DossierBus 全员联动注册
    // ----------------------------------------------------------------------
    function renderLianliChatCard(badge, msg) {
        const d = msg.lianliData || {};
        return `
            <div class="ll-chat-card" onclick="window.openLianliSpace && window.openLianliSpace()">
                <div class="ll-chat-card-top">
                    <span>连理 // ${escHtml(badge)}</span>
                    <span>${escHtml(d.date || '')}</span>
                </div>
                <div class="ll-chat-card-title">${escHtml(d.title || badge)}</div>
                <div class="ll-chat-card-body">${escHtml(d.body || msg.text || '')}</div>
                <div class="ll-chat-card-foot">
                    <span>点击步入连理空间</span>
                    <span>→</span>
                </div>
            </div>
        `;
    }

    BUS.registerMessageType('lianli_invite', {
        renderCard: (msg) => renderLianliChatCard('邀约笺', msg),
        previewText: () => '[连理邀约笺]',
        toastText: () => '递来了一份连理邀约笺',
        quoteText: (msg) => `[连理邀约] ${(msg.lianliData?.body || msg.text || '').slice(0, 40)}`
    });

    BUS.registerMessageType('lianli_diary', {
        renderCard: (msg) => renderLianliChatCard('素笺记', msg),
        previewText: (msg) => `[连理] ${(msg.lianliData?.title || '素笺日记')}`,
        toastText: (msg) => `分享了一则连理记录：${(msg.lianliData?.body || '').slice(0, 18)}`,
        quoteText: (msg) => `[连理日记] ${(msg.lianliData?.body || msg.text || '').slice(0, 45)}`
    });

    BUS.registerMessageType('lianli_anniversary', {
        renderCard: (msg) => renderLianliChatCard('岁时记', msg),
        previewText: (msg) => `[纪念日] ${msg.lianliData?.title || '岁时记'}`,
        toastText: (msg) => `提醒了纪念日：${msg.lianliData?.title || ''}`,
        quoteText: (msg) => `[纪念日] ${msg.lianliData?.title || ''} ${(msg.lianliData?.body || '').slice(0, 35)}`
    });

    // 注入绑定角色的聊天上下文（仅对已绑定的那一位角色生效）
    BUS.registerPromptHook(({ targetCharId, isGroup }) => {
        if (isGroup || !state.partnerId || targetCharId !== state.partnerId) return '';
        const lines = [`【连理空间同步信息】你与对方已开通唯一情侣空间「连理」，已相守第 ${getTogetherDays()} 天（始于 ${state.startDate || '近日'}）。`];

        const latestDiary = state.diaries[0];
        if (latestDiary) {
            const who = latestDiary.author === 'self' ? '对方' : '你';
            lines.push(`- 最新日记（${latestDiary.date}，${who}写）：${latestDiary.text.slice(0, 90)}`);
        }

        const pInfo = computePeriodStatus();
        if (pInfo.activeRec || (pInfo.daysUntilNext !== null && pInfo.daysUntilNext <= 3)) {
            const todayLog = state.period.logs[formatYMD(new Date())];
            const sym = todayLog?.symptoms?.length ? `，记录体感：${todayLog.symptoms.join('、')}` : '';
            lines.push(`- 生理期贴心提示：对方当前处于「${pInfo.phaseLabel}」${sym}，可在合适时机自然关照，不必生硬播报。`);
        }

        const upcoming = state.anniversaries
            .map(a => ({ title: a.title, meta: computeAnniversaryMeta(a) }))
            .find(x => x.meta.tag === '就在今日' || (x.meta.tag === '还有' && Number(x.meta.value) <= 7));
        if (upcoming) {
            lines.push(`- 临近纪念日：「${upcoming.title}」（${upcoming.meta.tag}${upcoming.meta.value === '0' ? '' : upcoming.meta.value + '天'}）。`);
        }

        lines.push(`- 若你在对话中有感而发想顺手在连理空间留下一篇短日记，可在回复末尾附带 [LIANLI_DIARY:日记正文]（无需每次都用）。`);
        return lines.join('\n');
    });

    // 允许绑定角色在单聊里主动写连理日记
    BUS.registerReplyTag(['LIANLI_DIARY', '连理日记'], {
        onParse(inner) {
            if (!inner) return null;
            return {
                type: 'lianli_diary',
                text: `[连理日记] ${inner}`,
                lianliData: { title: '素笺日记 · 随笔', body: inner, date: formatYMD(new Date()) }
            };
        },
        async onDeliver(burst, charId) {
            if (!state.partnerId || charId !== state.partnerId) return;
            const body = burst.lianliData?.body || burst.text || '';
            if (!body) return;
            state.diaries.unshift({
                id: 'lld_' + Date.now(),
                author: 'partner',
                date: formatYMD(new Date()),
                mood: '随笔',
                text: body,
                createdAt: Date.now()
            });
            await saveState();
            if (overlayEl.classList.contains('active')) renderAll();
        }
    });

    // 绑定角色在名册被删除时自动解除连理
    BUS.registerCharCleanup(async (deletedCharId) => {
        if (state.partnerId && state.partnerId === deletedCharId) {
            const keepPeriod = state.period;
            state = createDefaultState();
            state.period = keepPeriod;
            await saveState();
        }
    });

    // 顶部弹条跳转单聊时自动收起连理全屏层
    BUS.registerOverlay(OVERLAY_ID, () => closeLianliSpace());

    // ----------------------------------------------------------------------
    // 12. 开关方法 & 自动接管旧界面里的「连理」入口按钮
    // ----------------------------------------------------------------------
    async function openLianliSpace(initialTab) {
        await loadState();
        if (initialTab && ['diary', 'period', 'anniversary', 'game'].includes(initialTab)) {
            ui.activeTab = initialTab;
        }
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

    // 监听全局白昼/暗夜切换，实时重绘背景墙与 SVG 拼图线条
    const themeObserver = new MutationObserver(() => {
        if (overlayEl.classList.contains('active')) renderAll();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui-theme'] });

    // 自动接管页面中已有的「连理 / SPACE」入口卡片或按钮（免改旧按钮代码）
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

    // 预加载一次状态，保证提示词挂钩与弹条开箱即用
    loadState();
})();
