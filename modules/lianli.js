/* ==========================================================================
 * 素笺 Dossier · 插件模块：连理 // LIANLI（v3.0 精修版）
 * 挂载方式：<script src="./modules/lianli.js?v=3"></script>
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
    const BOARD_SIZE = 13;
    const COL_LABELS = 'ABCDEFGHIJKLM';
    const ROUND_TARGET_WINS = 2; // 三局两胜：先赢 2 局为一轮，新一轮自动清零重算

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

    const STICKY_TONES = ['snow', 'mist', 'blush', 'ice'];

    // 内置极简细线条贴纸（纯 SVG，无廉价配色）
    const BUILTIN_STICKERS = [
        { id: 'st_moon', name: '新月', svg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M31 12a13 13 0 1 0 5 22 10.5 10.5 0 0 1-5-22z"/><circle cx="34" cy="14" r="1.2" fill="currentColor"/></svg>` },
        { id: 'st_star', name: '星芒', svg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M24 7l3.2 13.8L41 24l-13.8 3.2L24 41l-3.2-13.8L7 24l13.8-3.2z"/></svg>` },
        { id: 'st_heart', name: '素心', svg: `<svg viewBox="0 0 48 48" fill="none" stroke="#C86D6B" stroke-width="1.5" stroke-linejoin="round"><path d="M24 37S10 28.5 10 18.5A7.2 7.2 0 0 1 24 15a7.2 7.2 0 0 1 14 3.5C38 28.5 24 37 24 37z"/></svg>` },
        { id: 'st_leaf', name: '折枝', svg: `<svg viewBox="0 0 48 48" fill="none" stroke="#6E8A74" stroke-width="1.4" stroke-linecap="round"><path d="M12 37C16 25 24 17 36 12c-1 12-9 20-21 23M12 37l12-12"/></svg>` },
        { id: 'st_tea', name: '茶盏', svg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M12 22h20v8a9 9 0 0 1-9 9h-2a9 9 0 0 1-9-9v-8zm20 2h4a3.5 3.5 0 0 1 0 7h-4M18 14c0 2 1.5 2.5 1.5 4.5M25 13c0 2 1.5 2.5 1.5 4.5"/></svg>` }
    ];

    // 不规则拼图路径：左块 3凹1凸，右块 3凸1凹，接缝 x=82 精准咬合
    const PUZZLE_LEFT_PATH =
        'M 14 14 L 41 14 C 41 17 37 18 38 22 C 39 26 43 28 48 28 C 53 28 57 26 58 22 C 59 18 55 17 55 14 L 82 14 ' +
        'L 82 41 C 85 41 86 37 90 38 C 94 39 96 43 96 48 C 96 53 94 57 90 58 C 86 59 85 55 82 55 L 82 82 ' +
        'L 55 82 C 55 79 59 78 58 74 C 57 70 53 68 48 68 C 43 68 39 70 38 74 C 37 78 41 79 41 82 L 14 82 ' +
        'L 14 55 C 17 55 18 59 22 58 C 26 57 28 53 28 48 C 28 43 26 39 22 38 C 18 37 17 41 14 41 Z';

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
            doodle: '',
            notes: [],
            stickers: [], // [{ id, author, kind:'builtin'|'image', builtinId?, src?, label, x, y, rot }]
            voices: [],   // [{ id, author, text, audioUrl?, duration, date }]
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
            customStickers: [], // 用户本地上传的专属贴纸库 [{ id, name, src }]
            diaries: [],
            period: {
                cycleLength: 28,
                periodLength: 5,
                records: [],
                logs: {}
            },
            anniversaries: [],
            games: {
                gomokuRound: { user: 0, partner: 0 }, // 本轮三局两胜计数（满 2 胜自动结轮清零）
                gomokuTotal: { user: 0, partner: 0 }, // 历史总胜场
                drawHistory: []
            }
        };
    }

    let state = createDefaultState();

    let ui = {
        activeView: 'home', // 'home' | 'diary' | 'period' | 'anniversary' | 'game'
        selectedInviteCharId: '',
        inviteFilterOpen: false,
        inviteSearch: '',
        inviteLoading: false,

        // 活页本
        pageIndex: 0,
        diaryTool: 'write',
        doodleColor: '#18181B',
        doodleWidth: 2.2,
        doodleEraser: false,
        diaryAiLoading: false,
        activeStickerId: '',
        expandedVoiceId: '',
        playingVoiceId: '',

        // 生理期日历
        calYear: new Date().getFullYear(),
        calMonth: new Date().getMonth(),
        selectedDay: formatYMD(new Date()),

        // 游戏
        gameMode: 'menu', // 'menu' | 'gomoku' | 'draw'
        gomokuBoard: Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0)),
        gomokuTurn: 1,
        gomokuWinner: 0, // 0进行中 1用户胜 2角色胜 3平局
        gomokuMoves: [],
        gomokuBanter: '',
        gomokuThinking: false,
        gomokuSessionId: 0,
        gomokuResultOpen: false,
        gomokuRoundFinished: false,
        gomokuEndComment: '',

        // 你画我猜
        drawSubMode: 'userDraw',
        drawTarget: DRAW_WORDS[0],
        drawColor: '#18181B',
        drawWidth: 3,
        drawEraser: false,
        drawLoading: false,
        drawStrokes: 0,
        drawSnapshot: '',
        drawLastResult: null,
        aiRiddle: null,

        toastTimer: null
    };

    // ----------------------------------------------------------------------
    // 2. 工具函数与持久化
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
                    const legacyWins = saved.games?.gomokuWins || { user: 0, partner: 0 };
                    state = {
                        ...def,
                        ...saved,
                        period: { ...def.period, ...(saved.period || {}) },
                        games: {
                            ...def.games,
                            ...(saved.games || {}),
                            gomokuRound: saved.games?.gomokuRound
                                ? { ...def.games.gomokuRound, ...saved.games.gomokuRound }
                                : { user: 0, partner: 0 },
                            gomokuTotal: saved.games?.gomokuTotal
                                ? { ...def.games.gomokuTotal, ...saved.games.gomokuTotal }
                                : { ...legacyWins }
                        }
                    };
                    if (!Array.isArray(state.customStickers)) state.customStickers = [];
                    if (!Array.isArray(state.diaries)) state.diaries = [];
                    state.diaries = state.diaries.map(d => {
                        const page = {
                            id: d.id || ('llp_' + Date.now()),
                            author: d.author || 'self',
                            date: d.date || formatYMD(new Date()),
                            title: d.title || (d.mood ? `· ${d.mood}` : ''),
                            text: d.text || '',
                            doodle: d.doodle || '',
                            notes: Array.isArray(d.notes) ? d.notes : [],
                            stickers: Array.isArray(d.stickers) ? d.stickers : [],
                            voices: Array.isArray(d.voices) ? d.voices : [],
                            createdAt: d.createdAt || Date.now()
                        };
                        if (d.comment && d.comment.text && page.notes.length === 0) {
                            page.notes.push({
                                id: 'lln_' + Date.now(),
                                author: d.comment.author || 'partner',
                                text: d.comment.text,
                                x: 56, y: 62, tone: 'blush', rot: -1.5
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
        if (state.diaries.length === 0) state.diaries.push(createBlankPage('self'));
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

    function extractFullPersonaText(obj) {
        if (!obj || typeof obj !== 'object') return '';
        const fields = [
            ['设定', obj.persona],
            ['简介', obj.description],
            ['人设', obj.desc],
            ['性格', obj.personality],
            ['背景', obj.background],
            ['场景', obj.scenario],
            ['补充设定', obj.setting],
            ['系统提示', obj.systemPrompt],
            ['内容', obj.content],
            ['个人资料', obj.bio],
            ['备注', obj.note],
            ['提示词', obj.prompt]
        ];
        const seen = new Set();
        const parts = [];
        for (const [label, val] of fields) {
            if (typeof val === 'string' && val.trim() && !seen.has(val.trim())) {
                seen.add(val.trim());
                parts.push(`${label}：${val.trim()}`);
            }
        }
        return parts.join('\n');
    }

    function getUserInfo() {
        const p = CORE.getPersona(state.partnerId || null) || {};
        return {
            name: (p.name && p.name.trim()) ? p.name.trim() : '我',
            avatar: p.avatar || '',
            fullPersona: extractFullPersonaText(p)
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
            persona: extractFullPersonaText(c)
        };
    }

    function compressImageFile(file, maxW = 1080, quality = 0.84, keepAlpha = false) {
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
                    resolve(keepAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality));
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    // ----------------------------------------------------------------------
    // 3. 生理期与纪念日计算（含当月记忆摘要构造）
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

    // 构造自动植入角色记忆的完整连理记忆块（含当月生理期 + 全部纪念日 + 最新活页）
    function buildLianliMemoryInjection() {
        const today = formatYMD(new Date());
        const ymPrefix = today.slice(0, 7); // 当月 YYYY-MM
        const lines = [
            `【连理空间 · 角色固有记忆（无需对方提醒，你本来就记得）】`,
            `- 你们已缔结唯一情侣空间「连理」，缔结日为 ${state.startDate || today}，今天是相守第 ${getTogetherDays()} 天。`
        ];

        // 1. 当月完整生理期情况
        const pInfo = computePeriodStatus(today);
        const monthRecs = pInfo.records.filter(r =>
            (r.start && r.start.startsWith(ymPrefix)) || (r.end && r.end.startsWith(ymPrefix))
        );
        const monthLogs = Object.entries(state.period.logs || {})
            .filter(([d, v]) => d.startsWith(ymPrefix) && v && ((v.symptoms && v.symptoms.length) || v.note))
            .sort((a, b) => a[0].localeCompare(b[0]));

        if (pInfo.lastRec || monthLogs.length > 0) {
            const pParts = [`当前状态：${pInfo.phaseLabel}`];
            if (pInfo.nextPredictedStart) pParts.push(`预计下次来潮：${pInfo.nextPredictedStart}`);
            if (monthRecs.length > 0) {
                pParts.push(`${ymPrefix} 来潮记录：${monthRecs.map(r => r.end ? `${r.start}至${r.end}` : `${r.start}起`).join('、')}`);
            }
            lines.push(`- 对方当月（${ymPrefix}）生理期情况：${pParts.join('；')}。`);
            if (monthLogs.length > 0) {
                const logStr = monthLogs.slice(-8).map(([d, v]) => {
                    const s = (v.symptoms || []).join('/');
                    const n = v.note ? `「${v.note}」` : '';
                    return `${d.slice(5)} ${[s, n].filter(Boolean).join(' ')}`;
                }).join('；');
                lines.push(`- 当月体感与备注：${logStr}。`);
            }
        }

        // 2. 所有纪念日完整植入
        const allAnnis = [
            { title: '缔结连理日', date: state.startDate || today, repeatYearly: true },
            ...(state.anniversaries || [])
        ];
        const anniLines = allAnnis.map(a => {
            const m = computeAnniversaryMeta(a);
            const dist = m.tag === '就在今日' ? '就在今天！' : `${m.tag}${m.value}${m.unit}`;
            return `「${a.title}」(${a.date}，${dist})`;
        });
        lines.push(`- 你们共同的所有纪念日（均牢记于心）：${anniLines.join('；')}。`);

        // 3. 最近 5 页完整活页日记（含全文、便签、语音与涂鸦提示）
        const user = getUserInfo();
        const partner = getPartnerInfo();
        const recentPages = (state.diaries || [])
            .filter(p => p && (p.title || p.text || p.doodle || (p.notes && p.notes.length) || (p.voices && p.voices.length)))
            .slice(0, 5);
        if (recentPages.length > 0) {
            const diaryBlocks = recentPages.map((p, idx) => {
                const who = p.author === 'partner' ? (partner?.name || '你') : user.name;
                const doodleHint = p.doodle ? '（该页附有手绘涂鸦）' : '';
                const noteStr = (p.notes || []).length
                    ? '；页上便签：' + p.notes.map(n => `${n.author === 'partner' ? (partner?.name || '你') : user.name}「${n.text}」`).join('、')
                    : '';
                const voiceStr = (p.voices || []).length
                    ? '；页上语音：' + p.voices.map(v => `${v.author === 'partner' ? (partner?.name || '你') : user.name}「${v.text}」`).join('、')
                    : '';
                return `  ${idx + 1}. [${p.date} · ${who}写] ${p.title ? `《${p.title}》` : ''}${p.text || '（手绘/语音页）'}${doodleHint}${noteStr}${voiceStr}`;
            });
            lines.push(`- 连理活页本近期记录（最近 ${recentPages.length} 页完整内容）：\n${diaryBlocks.join('\n')}`);
        }

        lines.push(`- 以上信息已自然存入你的记忆，在合适情境下自然惦记与体贴，不必生硬播报条目。若想在活页本新写一页日记，可在回复末尾附 [LIANLI_DIARY:正文]；若想在对方最新一页贴便签，可附 [LIANLI_NOTE:便签内容]；若想留一条活页语音，可附 [LIANLI_VOICE:语音口白]（均按需自然使用，不必每次都附）。`);
        return lines.join('\n');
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
        #${OVERLAY_ID}.active { display: flex; animation: llPageFade 0.2s ease; }
        @keyframes llPageFade {
            from { opacity: 0; transform: translateY(4px); }
            to { opacity: 1; transform: translateY(0); }
        }
        #${OVERLAY_ID} * { box-sizing: border-box; }

        .ll-topbar {
            position: absolute;
            top: 0; left: 0; right: 0;
            z-index: 30;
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
            background: rgba(255, 255, 255, 0.86);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            color: var(--ll-ink);
            font-size: 11px;
            letter-spacing: 0.1em;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            cursor: pointer;
            transition: transform 0.14s ease;
        }
        html[data-ui-theme="night"] .ll-topbar-btn { background: rgba(21, 22, 26, 0.84); }
        .ll-topbar-btn:active { transform: scale(0.95); }
        .ll-topbar-title { pointer-events: none; font-size: 12.5px; letter-spacing: 0.2em; font-weight: 500; }
        .ll-topbar-right { display: flex; gap: 6px; pointer-events: auto; }

        .ll-scroll-shell {
            flex: 1;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            padding-bottom: calc(env(safe-area-inset-bottom, 16px) + 28px);
        }

        /* 邀请页：动态连理 + 左我右邀拼图 + 右下角确认 */
        .ll-invite-stage {
            position: relative;
            min-height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 76px 24px 96px;
        }
        .ll-dyn-brand { display: flex; flex-direction: column; align-items: center; margin-bottom: 42px; }
        .ll-dyn-chars {
            display: inline-flex; align-items: center; gap: 18px;
            font-family: "Songti SC", "Noto Serif SC", "STSong", Georgia, serif;
            font-size: 32px; font-weight: 400; letter-spacing: 0.18em; color: var(--ll-ink);
        }
        .ll-dyn-char { display: inline-block; animation: llInkFloat 3.6s ease-in-out infinite; }
        .ll-dyn-char:last-child { animation-delay: -1.8s; }
        .ll-dyn-link-dot { width: 5px; height: 5px; border: 0.8px solid var(--ll-ink); transform: rotate(45deg); animation: llDiamondBreath 3.6s ease-in-out infinite; }
        .ll-dyn-hairline { margin-top: 10px; width: 66px; height: 0.8px; background: var(--ll-line-strong); position: relative; overflow: hidden; }
        .ll-dyn-hairline::after { content: ''; position: absolute; top: 0; left: -40%; width: 40%; height: 100%; background: var(--ll-ink); animation: llHairlineGlide 2.8s ease-in-out infinite; }
        .ll-dyn-sub { margin-top: 8px; font-size: 9.5px; letter-spacing: 0.28em; color: var(--ll-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
        @keyframes llInkFloat { 0%, 100% { transform: translateY(0px); opacity: 0.92; } 50% { transform: translateY(-4px); opacity: 1; } }
        @keyframes llDiamondBreath { 0%, 100% { transform: rotate(45deg) scale(0.85); opacity: 0.45; } 50% { transform: rotate(225deg) scale(1.1); opacity: 1; } }
        @keyframes llHairlineGlide { 0% { left: -40%; } 100% { left: 105%; } }

        .ll-invite-pair { display: flex; align-items: flex-start; justify-content: center; gap: 20px; width: 100%; max-width: 320px; }
        .ll-invite-slot { display: flex; flex-direction: column; align-items: center; width: 118px; }
        .ll-invite-svg-wrap { width: 104px; height: 104px; display: flex; align-items: center; justify-content: center; transition: transform 0.22s ease; }
        .ll-invite-svg-wrap.is-clickable { cursor: pointer; }
        .ll-invite-svg-wrap.is-clickable:active { transform: scale(0.95); }
        .ll-invite-name { margin-top: 12px; font-size: 12px; letter-spacing: 0.14em; color: var(--ll-ink); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ll-invite-trigger-btn {
            margin-top: 10px; height: 27px; padding: 0 14px; border-radius: 999px;
            border: 0.8px solid var(--ll-line-strong); background: transparent; color: var(--ll-ink);
            font-size: 11px; letter-spacing: 0.14em; cursor: pointer;
        }
        .ll-invite-trigger-btn.has-target { background: var(--ll-surface-2); }
        .ll-invite-confirm-corner {
            position: fixed; right: 20px; bottom: calc(env(safe-area-inset-bottom, 16px) + 22px); z-index: 24;
            height: 36px; padding: 0 18px; border-radius: 999px;
            border: 0.8px solid var(--ll-accent); background: var(--ll-accent); color: var(--ll-accent-fg);
            font-size: 12px; letter-spacing: 0.16em; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
            box-shadow: var(--ll-shadow);
        }
        .ll-invite-confirm-corner:disabled { opacity: 0.28; cursor: not-allowed; }

        /* 通用弹窗（角色筛选 & 五子棋结算） */
        .ll-modal-mask {
            position: fixed; inset: 0; z-index: 1095;
            background: rgba(0, 0, 0, 0.30); backdrop-filter: blur(3px);
            display: none; align-items: center; justify-content: center; padding: 20px;
        }
        .ll-modal-mask.active { display: flex; }
        .ll-modal-card {
            width: 100%; max-width: 326px; background: var(--ll-surface);
            border: 0.8px solid var(--ll-line-strong); border-radius: 10px; padding: 16px; box-shadow: var(--ll-shadow);
        }
        .ll-filter-list { margin-top: 10px; max-height: 240px; overflow-y: auto; border-top: 0.6px solid var(--ll-line); }
        .ll-filter-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 6px; border-bottom: 0.6px solid var(--ll-line); font-size: 12.5px; letter-spacing: 0.08em; cursor: pointer; }
        .ll-filter-row:hover { background: var(--ll-surface-2); }
        .ll-filter-row.is-picked { font-weight: 600; }
        .ll-filter-dot { width: 6px; height: 6px; border-radius: 50%; border: 0.8px solid var(--ll-line-strong); }
        .ll-filter-row.is-picked .ll-filter-dot { background: var(--ll-ink); border-color: var(--ll-ink); }

        /* 主页：背景墙 + 左下角探出双拼图 + 四大独立入口 */
        .ll-home-hero-wrap { position: relative; width: 100%; margin-bottom: 54px; }
        .ll-home-wall {
            position: relative; width: 100%; height: 212px;
            background-color: var(--ll-surface-2); background-size: cover; background-position: center;
            border-bottom: 0.8px solid var(--ll-line); overflow: hidden;
            display: flex; align-items: center; justify-content: center; cursor: pointer;
        }
        .ll-home-wall-empty {
            color: var(--ll-muted); font-size: 11px; letter-spacing: 0.16em;
            border: 0.8px dashed var(--ll-line-strong); padding: 11px 18px; border-radius: 6px; background: var(--ll-bg); opacity: 0.88;
        }
        .ll-home-puzzle-anchor { position: absolute; left: 16px; bottom: -44px; z-index: 6; filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.12)); }
        .ll-home-identity-bar { position: absolute; left: 174px; right: 16px; bottom: -42px; display: flex; flex-direction: column; justify-content: center; min-height: 40px; }
        .ll-home-names { font-size: 13px; font-weight: 500; letter-spacing: 0.1em; color: var(--ll-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ll-home-subline { margin-top: 3px; font-size: 10.5px; color: var(--ll-muted); letter-spacing: 0.08em; display: flex; align-items: center; gap: 6px; }

        .ll-home-entries { padding: 8px 16px 24px; max-width: 520px; margin: 0 auto; display: grid; grid-template-columns: repeat(2, 1fr); gap: 11px; }
        .ll-entry-btn {
            position: relative; text-align: left; background: var(--ll-surface);
            border: 0.8px solid var(--ll-line); border-radius: 10px; padding: 16px 14px 14px;
            cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; min-height: 118px;
            transition: border-color 0.16s ease, transform 0.14s ease;
        }
        .ll-entry-btn:hover { border-color: var(--ll-line-strong); }
        .ll-entry-btn:active { transform: scale(0.97); }
        .ll-entry-top { display: flex; align-items: flex-start; justify-content: space-between; }
        .ll-entry-icon { width: 22px; height: 22px; color: var(--ll-ink); stroke: currentColor; fill: none; stroke-width: 1.2; }
        .ll-entry-arrow { font-size: 11px; color: var(--ll-soft); }
        .ll-entry-title { margin-top: 14px; font-size: 14px; font-weight: 500; letter-spacing: 0.14em; color: var(--ll-ink); }
        .ll-entry-en { font-size: 8.5px; letter-spacing: 0.18em; color: var(--ll-soft); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin-top: 2px; }
        .ll-entry-meta { margin-top: 8px; padding-top: 7px; border-top: 0.6px dashed var(--ll-line); font-size: 10.5px; color: var(--ll-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        /* 通用子页组件 */
        .ll-sub-body { padding: 14px 16px 28px; max-width: 540px; margin: 0 auto; width: 100%; }
        .ll-card { background: var(--ll-surface); border: 0.8px solid var(--ll-line); border-radius: 10px; padding: 14px; margin-bottom: 12px; }
        .ll-section-head { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 8px; margin-bottom: 10px; border-bottom: 0.6px dashed var(--ll-line); }
        .ll-section-title { font-size: 12px; letter-spacing: 0.14em; font-weight: 600; }
        .ll-section-sub { font-size: 10px; color: var(--ll-muted); letter-spacing: 0.08em; }
        .ll-sync-pill {
            display: inline-flex; align-items: center; gap: 5px;
            font-size: 10px; color: var(--ll-muted); letter-spacing: 0.08em;
            padding: 3px 9px; border-radius: 999px; border: 0.7px solid var(--ll-line); background: var(--ll-surface-2);
        }
        .ll-sync-pill::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: var(--ll-sage); }
        .ll-btn {
            height: 31px; padding: 0 12px; border-radius: 6px; border: 0.8px solid var(--ll-line-strong);
            background: transparent; color: var(--ll-ink); font-size: 11px; letter-spacing: 0.08em;
            cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        }
        .ll-btn:active { transform: scale(0.96); }
        .ll-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .ll-btn-primary { background: var(--ll-accent); color: var(--ll-accent-fg); border-color: var(--ll-accent); }
        .ll-btn-rose { border-color: var(--ll-rose); color: var(--ll-rose); background: var(--ll-rose-soft); }
        .ll-btn-sm { height: 26px; padding: 0 9px; font-size: 10.5px; }
        .ll-input { width: 100%; background: var(--ll-bg); border: 0.8px solid var(--ll-line); border-radius: 6px; padding: 8px 10px; color: var(--ll-ink); font-size: 12.5px; outline: none; font-family: inherit; }
        .ll-input:focus { border-color: var(--ll-line-strong); }
        .ll-chip { padding: 3px 9px; border-radius: 999px; border: 0.7px solid var(--ll-line); font-size: 10.5px; color: var(--ll-muted); background: transparent; cursor: pointer; }
        .ll-chip.active { border-color: var(--ll-ink); color: var(--ll-ink); background: var(--ll-surface-2); }

        /* 活页本日记 */
        .ll-binder-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
        .ll-binder-shell {
            position: relative; display: flex; background: var(--ll-surface);
            border: 0.8px solid var(--ll-line-strong); border-radius: 4px 10px 10px 4px;
            min-height: 450px; box-shadow: 4px 6px 0 var(--ll-surface-2), var(--ll-shadow); overflow: hidden;
        }
        .ll-binder-spine { width: 28px; flex-shrink: 0; border-right: 0.8px solid var(--ll-line); background: var(--ll-surface-2); display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; padding: 18px 0; user-select: none; }
        .ll-binder-ring { position: relative; width: 11px; height: 11px; border-radius: 50%; border: 1px solid var(--ll-line-strong); background: var(--ll-bg); }
        .ll-binder-ring::before { content: ''; position: absolute; left: -10px; top: 4px; width: 15px; height: 2px; border-radius: 2px; background: var(--ll-ring); }
        .ll-binder-paper {
            position: relative; flex: 1; min-height: 450px; padding: 16px 16px 20px;
            background: var(--ll-surface); overflow: hidden;
        }
        .ll-paper-head { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 8px; border-bottom: 0.8px solid var(--ll-line); margin-bottom: 4px; position: relative; z-index: 2; }
        .ll-paper-date { font-size: 11px; letter-spacing: 0.14em; color: var(--ll-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
        .ll-paper-author-tag { font-size: 10.5px; letter-spacing: 0.12em; color: var(--ll-ink); border: 0.7px solid var(--ll-line-strong); padding: 1px 7px; border-radius: 999px; }
        .ll-paper-title-input {
            position: relative; z-index: 2; width: 100%; height: 34px; line-height: 34px;
            border: none; border-bottom: 0.8px solid var(--ll-paper-line); margin-bottom: 2px;
            background: transparent; color: var(--ll-ink);
            font-family: "Songti SC", "Noto Serif SC", "STSong", Georgia, serif;
            font-size: 15.5px; font-weight: 500; letter-spacing: 0.1em; padding: 0; outline: none;
        }
        .ll-paper-textarea {
            position: relative; z-index: 2; width: 100%; min-height: 352px;
            border: none; padding: 0; margin: 0; display: block;
            background-color: transparent;
            background-image: repeating-linear-gradient(
                to bottom,
                transparent 0px,
                transparent 31px,
                var(--ll-paper-line) 31px,
                var(--ll-paper-line) 32px
            );
            background-size: 100% 32px;
            background-position: 0 0;
            background-attachment: local;
            color: var(--ll-ink);
            font-family: "Songti SC", "Noto Serif SC", "Kaiti SC", Georgia, serif;
            font-size: 14px; line-height: 32px; letter-spacing: 0.06em; resize: none; outline: none;
        }
        .ll-doodle-canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 4; touch-action: none; pointer-events: none; }
        .ll-doodle-canvas.is-drawing { pointer-events: auto; cursor: crosshair; }
        .ll-sticky-note {
            position: absolute; z-index: 6; width: 126px; min-height: 68px; padding: 8px 9px 9px;
            border: 0.8px solid var(--ll-line-strong); border-radius: 2px; box-shadow: 0 4px 12px rgba(0,0,0,0.07);
            cursor: grab; touch-action: none; user-select: none;
        }
        .ll-sticky-note.tone-snow { background: #FFFFFF; color: #18181B; }
        .ll-sticky-note.tone-mist { background: #F4F4F5; color: #18181B; }
        .ll-sticky-note.tone-blush { background: #FDF2F2; color: #3F2424; }
        .ll-sticky-note.tone-ice { background: #F2F6FA; color: #1F2D3D; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-snow { background: #22242A; color: #F4F4F5; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-mist { background: #1B1D22; color: #E4E4E7; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-blush { background: #2B1F21; color: #F5E6E6; }
        html[data-ui-theme="night"] .ll-sticky-note.tone-ice { background: #1D252E; color: #E6EFF8; }
        .ll-sticky-note::before { content: ''; position: absolute; top: -5px; left: 50%; transform: translateX(-50%); width: 28px; height: 8px; background: rgba(161,161,170,0.28); border: 0.5px solid var(--ll-line); }
        .ll-sticky-head { display: flex; align-items: center; justify-content: space-between; font-size: 9px; opacity: 0.65; margin-bottom: 4px; letter-spacing: 0.08em; }
        .ll-sticky-del { border: none; background: none; color: inherit; font-size: 12px; line-height: 1; cursor: pointer; padding: 0 2px; }
        .ll-sticky-body { font-size: 11px; line-height: 1.5; word-break: break-word; font-family: "Songti SC", "Noto Serif SC", serif; }
        .ll-doodle-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; margin-top: 10px; border: 0.8px solid var(--ll-line); border-radius: 8px; background: var(--ll-surface); flex-wrap: wrap; }
        .ll-color-dot { width: 18px; height: 18px; border-radius: 50%; border: 1.2px solid var(--ll-line-strong); cursor: pointer; padding: 0; }
        .ll-color-dot.active { outline: 1.5px solid var(--ll-ink); outline-offset: 2px; }

        /* 生理期日历 */
        .ll-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; }
        .ll-cal-wk { font-size: 9.5px; color: var(--ll-muted); padding-bottom: 4px; }
        .ll-cal-day { position: relative; height: 31px; border-radius: 6px; border: 0.6px solid transparent; background: transparent; color: var(--ll-ink); font-size: 11px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
        .ll-cal-day.is-empty { pointer-events: none; }
        .ll-cal-day.is-actual { background: var(--ll-rose-soft); color: var(--ll-rose); border-color: rgba(200,109,107,0.35); font-weight: 600; }
        .ll-cal-day.is-predicted { border: 0.8px dashed var(--ll-rose); color: var(--ll-rose); }
        .ll-cal-day.is-fertile { background: var(--ll-sage-soft); color: var(--ll-sage); }
        .ll-cal-day.is-today { text-decoration: underline; text-underline-offset: 3px; }
        .ll-cal-day.is-selected { border: 1px solid var(--ll-ink) !important; }
        .ll-cal-day.has-log::after { content: ''; position: absolute; bottom: 3px; width: 3px; height: 3px; border-radius: 50%; background: var(--ll-ink); }

        /* 纪念日 */
        .ll-anni-card { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 13px; border: 0.8px solid var(--ll-line); border-radius: 9px; background: var(--ll-surface); margin-bottom: 9px; }
        .ll-anni-num-box { text-align: right; flex-shrink: 0; border-left: 0.6px solid var(--ll-line); padding-left: 12px; }

        /* 游戏：五子棋 & 你画我猜 */
        .ll-gomoku-wrap { width: 100%; max-width: 352px; margin: 0 auto; aspect-ratio: 1 / 1; border: 0.8px solid var(--ll-line-strong); border-radius: 8px; background: var(--ll-surface); padding: 6px; }
        #ll-gomoku-canvas { width: 100%; height: 100%; display: block; touch-action: manipulation; cursor: pointer; }
        .ll-draw-board-wrap { width: 100%; height: 290px; border: 0.8px solid var(--ll-line-strong); border-radius: 8px; background: #FFFFFF; overflow: hidden; position: relative; }
        html[data-ui-theme="night"] .ll-draw-board-wrap { background: #FFFFFF; }
        #ll-draw-canvas { width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair; }

        /* 底部设置弹窗 & 轻提示 */
        .ll-sheet-backdrop {
            position: fixed; inset: 0; z-index: 1090;
            background: rgba(0, 0, 0, 0.34);
            display: none; align-items: flex-end; justify-content: center;
        }
        .ll-sheet-backdrop.active { display: flex; }
        .ll-sheet {
            width: 100%; max-width: 520px; background: var(--ll-surface); color: var(--ll-ink);
            border-top: 0.8px solid var(--ll-line-strong); border-radius: 14px 14px 0 0;
            padding: 16px 18px calc(env(safe-area-inset-bottom, 16px) + 18px);
        }
        #ll-mini-toast {
            position: fixed; left: 50%; bottom: 34px; transform: translateX(-50%) translateY(10px); z-index: 1100;
            padding: 7px 14px; border-radius: 999px; background: var(--ll-accent); color: var(--ll-accent-fg);
            font-size: 11px; letter-spacing: 0.1em; opacity: 0; pointer-events: none; transition: opacity 0.2s ease, transform 0.2s ease;
        }
        #ll-mini-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

        /* 单聊卡片 */
        .ll-chat-card { width: 226px; background: #FFFFFF; color: #18181B; border: 0.8px solid rgba(24,24,27,0.16); border-radius: 10px; padding: 11px 12px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,0.04); }
        html[data-ui-theme="night"] .ll-chat-card { background: #17181C; color: #F4F4F5; border-color: rgba(244,244,245,0.16); }
        .ll-chat-card-top { display: flex; align-items: center; justify-content: space-between; font-size: 9.5px; letter-spacing: 0.14em; opacity: 0.65; padding-bottom: 6px; margin-bottom: 7px; border-bottom: 0.6px dashed rgba(128,128,128,0.35); }
        .ll-chat-card-title { font-size: 12.5px; font-weight: 600; letter-spacing: 0.06em; margin-bottom: 4px; }
        .ll-chat-card-body { font-size: 11.5px; line-height: 1.55; opacity: 0.84; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .ll-chat-card-foot { margin-top: 8px; padding-top: 6px; border-top: 0.6px solid rgba(128,128,128,0.16); font-size: 9.5px; opacity: 0.6; display: flex; justify-content: space-between; }
        .ll-chat-board-img { width: 100%; aspect-ratio: 1 / 1; display: block; border-radius: 6px; border: 0.6px solid rgba(128,128,128,0.22); margin: 6px 0; object-fit: contain; background: #FFFFFF; }
        html[data-ui-theme="night"] .ll-chat-board-img { background: #15161A; }

        /* 活页纸面贴纸：平时纯洁无框，点击进入编辑态可移动/缩放/旋转，确认后锁定 */
        .ll-sticker-item {
            position: absolute; z-index: 5; width: 68px; height: 68px;
            display: flex; align-items: center; justify-content: center;
            cursor: pointer; touch-action: none; user-select: none;
            border: 0.8px solid transparent; border-radius: 6px;
            transition: border-color 0.14s ease;
        }
        .ll-sticker-item.is-editing {
            z-index: 9;
            border: 0.8px dashed var(--ll-line-strong);
            background: rgba(161, 161, 170, 0.06);
            cursor: grab;
        }
        .ll-sticker-item.is-editing:active { cursor: grabbing; }
        .ll-sticker-item img {
            width: 100%; height: 100%; object-fit: contain; border-radius: 5px;
            pointer-events: none; filter: drop-shadow(0 3px 8px rgba(0,0,0,0.08));
        }
        .ll-sticker-item svg { width: 84%; height: 84%; pointer-events: none; color: var(--ll-ink); }
        .ll-sticker-del,
        .ll-sticker-transform {
            display: none;
            position: absolute; width: 20px; height: 20px; border-radius: 50%;
            border: 0.8px solid var(--ll-line-strong);
            background: var(--ll-surface); color: var(--ll-ink);
            font-size: 11px; line-height: 18px; text-align: center; padding: 0;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.10);
        }
        .ll-sticker-item.is-editing .ll-sticker-del,
        .ll-sticker-item.is-editing .ll-sticker-transform {
            display: block;
        }
        .ll-sticker-del { top: -9px; right: -9px; cursor: pointer; }
        .ll-sticker-transform { bottom: -9px; right: -9px; cursor: grab; touch-action: none; font-size: 11.5px; }

        /* 精致小巧可拖拽悬浮语音胶囊（点开展开，再点收回） */
        .ll-voice-pill {
            position: absolute; z-index: 6;
            width: fit-content; min-width: 108px; max-width: 184px;
            border: 0.8px solid var(--ll-line-strong); border-radius: 14px;
            background: var(--ll-surface); padding: 5px 9px;
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.06);
            cursor: grab; touch-action: none; user-select: none;
        }
        .ll-voice-pill:active { cursor: grabbing; }
        .ll-voice-pill.from-partner { border-left: 2.2px solid var(--ll-rose); }
        .ll-voice-pill.is-expanded { width: 176px; border-radius: 10px; z-index: 8; }
        .ll-voice-main {
            display: flex; align-items: center; justify-content: space-between; gap: 6px;
        }
        .ll-voice-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
        .ll-voice-waves { display: inline-flex; align-items: center; gap: 2px; height: 12px; flex-shrink: 0; }
        .ll-voice-waves i {
            display: block; width: 1.4px; background: var(--ll-ink); border-radius: 2px;
            height: 5px; transition: height 0.2s ease;
        }
        .ll-voice-waves i:nth-child(2) { height: 10px; }
        .ll-voice-waves i:nth-child(3) { height: 6.5px; }
        .ll-voice-waves i:nth-child(4) { height: 11px; }
        .ll-voice-pill.is-playing .ll-voice-waves i { animation: llWavePulse 0.72s ease-in-out infinite alternate; }
        .ll-voice-pill.is-playing .ll-voice-waves i:nth-child(2) { animation-delay: 0.14s; }
        .ll-voice-pill.is-playing .ll-voice-waves i:nth-child(3) { animation-delay: 0.28s; }
        .ll-voice-pill.is-playing .ll-voice-waves i:nth-child(4) { animation-delay: 0.42s; }
        @keyframes llWavePulse { from { height: 3.5px; } to { height: 12px; } }
        .ll-voice-meta {
            font-size: 10.5px; letter-spacing: 0.06em; color: var(--ll-ink);
            white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 64px;
        }
        .ll-voice-dur { font-size: 10px; color: var(--ll-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
        .ll-voice-caret { font-size: 9px; color: var(--ll-soft); line-height: 1; }
        .ll-voice-transcript {
            margin-top: 5px; padding-top: 5px; border-top: 0.6px dashed var(--ll-line);
            font-size: 11px; line-height: 1.5; color: var(--ll-muted);
            font-family: "Songti SC", "Noto Serif SC", serif;
            word-break: break-word;
        }

        /* 贴纸库弹窗网格 */
        .ll-sticker-grid {
            display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;
            max-height: 230px; overflow-y: auto; margin: 10px 0;
        }
        .ll-sticker-cell {
            position: relative; aspect-ratio: 1 / 1; border: 0.8px solid var(--ll-line);
            border-radius: 8px; background: var(--ll-surface-2);
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            padding: 6px; cursor: pointer; overflow: hidden;
        }
        .ll-sticker-cell:hover { border-color: var(--ll-line-strong); }
        .ll-sticker-cell img { width: 100%; height: 100%; object-fit: contain; }
        .ll-sticker-cell svg { width: 32px; height: 32px; color: var(--ll-ink); }
        .ll-sticker-cell span { font-size: 9px; color: var(--ll-muted); margin-top: 2px; }
        .ll-lib-del-btn {
            position: absolute; top: 3px; right: 3px; z-index: 3;
            width: 18px; height: 18px; border-radius: 50%;
            border: 0.7px solid var(--ll-line-strong);
            background: var(--ll-surface); color: var(--ll-ink);
            font-size: 11px; line-height: 16px; text-align: center; padding: 0;
            cursor: pointer; display: flex; align-items: center; justify-content: center;
            box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
        }
        .ll-lib-del-btn:active { transform: scale(0.9); }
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
            <input type="file" id="ll-sticker-file-input" accept="image/*" style="display:none;" />
            <div class="ll-modal-mask" id="ll-char-filter-modal"></div>
            <div class="ll-modal-mask" id="ll-gomoku-result-modal"></div>
            <div class="ll-modal-mask" id="ll-sticker-modal"></div>
            <div class="ll-modal-mask" id="ll-voice-modal"></div>
            <div class="ll-modal-mask" id="ll-confirm-modal"></div>
            <div class="ll-sheet-backdrop" id="ll-settings-sheet"></div>
            <div id="ll-mini-toast"></div>
        </div>
    `);

    // ----------------------------------------------------------------------
    // 6. 不规则拼图渲染（左3凹1凸，右3凸1凹）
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
                <g clip-path="url(#ll-lock-left)">
                    <rect x="14" y="14" width="84" height="68" fill="${fillL}" />
                    ${user.avatar
                        ? `<image href="${escHtml(user.avatar)}" x="14" y="14" width="84" height="68" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="50" y="54" text-anchor="middle" font-size="22" fill="${textFill}" font-family="Songti SC, serif">${escHtml((user.name || '我').slice(0, 1))}</text>`
                    }
                </g>
                <g clip-path="url(#ll-lock-right)">
                    <rect x="80" y="0" width="86" height="96" fill="${fillR}" />
                    ${partner.avatar
                        ? `<image href="${escHtml(partner.avatar)}" x="80" y="0" width="86" height="96" preserveAspectRatio="xMidYMid slice" />`
                        : `<text x="122" y="55" text-anchor="middle" font-size="22" fill="${textFill}" font-family="Songti SC, serif">${escHtml((partner.name || '伴').slice(0, 1))}</text>`
                    }
                </g>
                <path d="${PUZZLE_LEFT_PATH}" fill="none" stroke="${seamStroke}" stroke-width="2" stroke-linejoin="round" />
                <path d="${PUZZLE_RIGHT_PATH}" fill="none" stroke="${seamStroke}" stroke-width="2" stroke-linejoin="round" />
                <path d="${PUZZLE_LEFT_PATH}" fill="none" stroke="${rimStroke}" stroke-width="0.9" stroke-linejoin="round" />
                <path d="${PUZZLE_RIGHT_PATH}" fill="none" stroke="${rimStroke}" stroke-width="0.9" stroke-linejoin="round" />
            </svg>
        `;
    }

    // ----------------------------------------------------------------------
    // 7. 页面渲染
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
            // 仅保留返回、私语、设置，去除多余换背景按钮
            topbar.innerHTML = `
                <button class="ll-topbar-btn" id="ll-btn-close">← 返回</button>
                <div class="ll-topbar-right">
                    <button class="ll-topbar-btn" id="ll-btn-chat">私语</button>
                    <button class="ll-topbar-btn" id="ll-btn-settings">设置</button>
                </div>
            `;
            shell.innerHTML = renderHomeView(user, partner);
            renderGomokuResultModal(user, partner);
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
            shell.innerHTML = renderAnniversaryPage(partner);
        } else if (ui.activeView === 'game') {
            shell.innerHTML = renderGamePage(user, partner);
            if (ui.gameMode === 'gomoku') drawGomokuBoard();
            if (ui.gameMode === 'draw' && ui.drawSubMode === 'userDraw') initDrawGameCanvas();
            renderGomokuResultModal(user, partner);
        }
    }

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
                        <div class="ll-invite-svg-wrap">${renderSinglePieceSvg('left', user, 'invL')}</div>
                        <div class="ll-invite-name">${escHtml(user.name)}</div>
                    </div>
                    <div class="ll-invite-slot">
                        <div class="ll-invite-svg-wrap is-clickable" id="ll-open-char-filter">${renderSinglePieceSvg('right', picked, 'invR')}</div>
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
        const filtered = chars.filter(c => !kw || CORE.getCharName(c.id).toLowerCase().includes(kw));
        modal.innerHTML = `
            <div class="ll-modal-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">筛选角色名字</span>
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-close-char-filter">关闭</button>
                </div>
                <input class="ll-input" id="ll-char-search-input" type="text" placeholder="输入名字筛选..." value="${escHtml(ui.inviteSearch)}" />
                <div class="ll-filter-list">
                    ${filtered.length === 0
                        ? `<div style="padding:18px 0;text-align:center;font-size:11.5px;color:var(--ll-muted);">暂无匹配角色</div>`
                        : filtered.map(c => `
                            <div class="ll-filter-row ${ui.selectedInviteCharId === c.id ? 'is-picked' : ''}" data-ll-select-char="${escHtml(c.id)}">
                                <span>${escHtml(CORE.getCharName(c.id))}</span>
                                <span class="ll-filter-dot"></span>
                            </div>
                        `).join('')
                    }
                </div>
            </div>
        `;
        modal.classList.add('active');
        const inp = document.getElementById('ll-char-search-input');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }

    function renderHomeView(user, partner) {
        const periodInfo = computePeriodStatus();
        const nextAnni = state.anniversaries[0]
            ? `${state.anniversaries[0].title} · ${computeAnniversaryMeta(state.anniversaries[0]).tag}${computeAnniversaryMeta(state.anniversaries[0]).value}天`
            : `缔结已第 ${getTogetherDays()} 天`;
        const diarySummary = state.diaries.length > 0
            ? `共 ${state.diaries.length} 页 · ${(state.diaries[0].text || '书写 / 涂鸦 / 贴便签').slice(0, 12)}`
            : '空白活页本';

        return `
            <div class="ll-home-hero-wrap">
                <div class="ll-home-wall" id="ll-home-wall-box" title="点按上传本地背景图" style="${state.wallCustomImage ? `background-image:url('${state.wallCustomImage}')` : ''}">
                    ${state.wallCustomImage ? '' : `<div class="ll-home-wall-empty">＋ 点按上传本地背景图</div>`}
                </div>
                <div class="ll-home-puzzle-anchor">${renderInterlockedPuzzleSvg(user, partner)}</div>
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
                            <svg class="ll-entry-icon" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M6.5 8.5h11a4.5 4.5 0 0 1 4.4 5.3l-.6 3a2.6 2.6 0 0 1-4.5 1.2l-1.9-2H9.1l-1.9 2a2.6 2.6 0 0 1-4.5-1.2l-.6-3A4.5 4.5 0 0 1 6.5 8.5z"/>
                                <path d="M7.5 12v3M6 13.5h3"/>
                                <circle cx="15.4" cy="12.5" r="0.7" fill="currentColor"/>
                                <circle cx="17.6" cy="14.5" r="0.7" fill="currentColor"/>
                            </svg>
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

    function renderDiaryPage(user, partner) {
        if (state.diaries.length === 0) state.diaries.push(createBlankPage('self'));
        ui.pageIndex = Math.max(0, Math.min(ui.pageIndex, state.diaries.length - 1));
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

                        <canvas class="ll-doodle-canvas ${isDoodle ? 'is-drawing' : ''}" id="ll-doodle-canvas"></canvas>

                        <!-- 纸面贴纸：仅选中态显示边框与缩放/旋转手柄，确认后纯净固定 -->
                        ${(page.stickers || []).map(st => {
                            const bItem = st.kind === 'builtin' ? BUILTIN_STICKERS.find(x => x.id === st.builtinId) : null;
                            const sz = Math.max(32, Math.min(200, Number(st.size || 68)));
                            const editing = ui.activeStickerId === st.id;
                            return `
                                <div class="ll-sticker-item ${editing ? 'is-editing' : ''}"
                                     data-ll-sticker-id="${escHtml(st.id)}"
                                     style="left:${Number(st.x || 62)}%;top:${Number(st.y || 22)}%;width:${sz}px;height:${sz}px;transform:rotate(${Number(st.rot || 0)}deg);">
                                    ${st.kind === 'image' && st.src
                                        ? `<img src="${escHtml(st.src)}" alt="${escHtml(st.label || '贴纸')}" />`
                                        : (bItem ? bItem.svg : '')}
                                    <button type="button" class="ll-sticker-del" data-ll-del-sticker="${escHtml(st.id)}" title="撕掉贴纸">×</button>
                                    <button type="button" class="ll-sticker-transform" data-ll-transform-sticker="${escHtml(st.id)}" title="拖动放大缩小并旋转">↻</button>
                                </div>
                            `;
                        }).join('')}

                        <!-- 精致小巧可拖拽悬浮语音胶囊 -->
                        ${(page.voices || []).map((v, idx) => {
                            const vName = v.author === 'partner' ? partner.name : user.name;
                            const isOpen = ui.expandedVoiceId === v.id;
                            const isPlay = ui.playingVoiceId === v.id;
                            const vx = typeof v.x === 'number' ? v.x : (8 + (idx % 2) * 34);
                            const vy = typeof v.y === 'number' ? v.y : Math.min(82, 66 + Math.floor(idx / 2) * 12);
                            return `
                                <div class="ll-voice-pill ${v.author === 'partner' ? 'from-partner' : ''} ${isOpen ? 'is-expanded' : ''} ${isPlay ? 'is-playing' : ''}"
                                     data-ll-voice-id="${escHtml(v.id)}"
                                     style="left:${vx}%;top:${vy}%;">
                                    <div class="ll-voice-main">
                                        <div class="ll-voice-left">
                                            <span class="ll-voice-waves"><i></i><i></i><i></i><i></i></span>
                                            <span class="ll-voice-meta">${escHtml(vName)}</span>
                                            <span class="ll-voice-dur">${Number(v.duration || 5)}"</span>
                                        </div>
                                        <div style="display:flex;align-items:center;gap:4px;">
                                            <span class="ll-voice-caret">${isOpen ? '▴' : '▾'}</span>
                                            <button type="button" class="ll-sticky-del" data-ll-del-voice="${escHtml(v.id)}" title="删除语音">×</button>
                                        </div>
                                    </div>
                                    ${isOpen && v.text ? `<div class="ll-voice-transcript">“${escHtml(v.text)}”</div>` : ''}
                                </div>
                            `;
                        }).join('')}

                        ${(page.notes || []).map(n => `
                            <div class="ll-sticky-note tone-${escHtml(n.tone || 'snow')}"
                                 data-ll-note-id="${escHtml(n.id)}"
                                 style="left:${Number(n.x || 52)}%;top:${Number(n.y || 54)}%;transform:rotate(${Number(n.rot || 0)}deg);">
                                <div class="ll-sticky-head">
                                    <span>${escHtml(n.author === 'partner' ? partner.name : user.name)}</span>
                                    <button type="button" class="ll-sticky-del" data-ll-del-note="${escHtml(n.id)}">×</button>
                                </div>
                                <div class="ll-sticky-body">${escHtml(n.text)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- 贴纸专属编辑条：点贴纸进入，拖动可移动/右下角可缩放旋转，点确认固定 -->
                ${ui.activeStickerId && (page.stickers || []).some(s => s.id === ui.activeStickerId) ? `
                    <div class="ll-doodle-bar" style="margin-top:10px;border-color:var(--ll-line-strong);">
                        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                            <span style="font-size:10.5px;color:var(--ll-muted);letter-spacing:0.08em;margin-right:2px;">贴纸编辑</span>
                            <button type="button" class="ll-btn ll-btn-sm" id="ll-st-rot-l">↺ 左转</button>
                            <button type="button" class="ll-btn ll-btn-sm" id="ll-st-rot-r">↻ 右转</button>
                            <button type="button" class="ll-btn ll-btn-sm" id="ll-st-size-down">－</button>
                            <button type="button" class="ll-btn ll-btn-sm" id="ll-st-size-up">＋</button>
                        </div>
                        <button type="button" class="ll-btn ll-btn-primary ll-btn-sm" id="ll-st-confirm">确认固定</button>
                    </div>
                ` : ''}

                <div class="ll-doodle-bar">
                    <div style="display:flex;gap:5px;flex-wrap:wrap;">
                        <button class="ll-btn ll-btn-sm ${!isDoodle ? 'll-btn-primary' : ''}" id="ll-tool-write">写字</button>
                        <button class="ll-btn ll-btn-sm ${isDoodle ? 'll-btn-primary' : ''}" id="ll-tool-doodle">涂鸦</button>
                        <button class="ll-btn ll-btn-sm" id="ll-tool-sticker">贴纸</button>
                        <button class="ll-btn ll-btn-sm" id="ll-tool-voice">语音</button>
                        <button class="ll-btn ll-btn-sm" id="ll-tool-add-note">便签</button>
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

    function renderPeriodPage(partner) {
        const info = computePeriodStatus();
        const todayYmd = formatYMD(new Date());
        const year = ui.calYear, month = ui.calMonth;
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
                        <span class="ll-sync-pill">当月记录已自动写入 ${escHtml(partner.name)} 记忆</span>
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

    function renderAnniversaryPage(partner) {
        const primaryMeta = computeAnniversaryMeta({ title: '缔结连理日', date: state.startDate || formatYMD(new Date()), repeatYearly: true });
        return `
            <div class="ll-sub-body">
                <div style="margin-bottom:10px;display:flex;justify-content:flex-end;">
                    <span class="ll-sync-pill">所有纪念日已自动写入 ${escHtml(partner.name)} 记忆</span>
                </div>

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
                        <span class="ll-section-sub">自动同步角色记忆</span>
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
                                <div style="margin-top:6px;">
                                    <button class="ll-btn ll-btn-sm" data-ll-del-anni="${escHtml(item.id)}" style="opacity:0.6;">删除</button>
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

    function renderGamePage(user, partner) {
        const rd = state.games.gomokuRound;
        if (ui.gameMode === 'menu') {
            return `
                <div class="ll-sub-body">
                    <div style="display:grid;grid-template-columns:1fr;gap:12px;">
                        <button type="button" class="ll-entry-btn" style="min-height:106px;" data-ll-game-open="gomoku">
                            <div class="ll-entry-top">
                                <div>
                                    <div class="ll-entry-title" style="margin-top:0;">五子棋</div>
                                    <div class="ll-entry-en">FIVE IN A ROW · 三局两胜</div>
                                </div>
                                <span class="ll-entry-arrow">进入 →</span>
                            </div>
                            <div class="ll-entry-meta">
                                由 ${escHtml(partner.name)} 亲自落子 · 本轮比分 ${rd.user} : ${rd.partner}（满 ${ROUND_TARGET_WINS} 胜清零开新轮）
                            </div>
                        </button>

                        <button type="button" class="ll-entry-btn" style="min-height:106px;" data-ll-game-open="draw">
                            <div class="ll-entry-top">
                                <div>
                                    <div class="ll-entry-title" style="margin-top:0;">你画我猜</div>
                                    <div class="ll-entry-en">DRAW &amp; GUESS</div>
                                </div>
                                <span class="ll-entry-arrow">进入 →</span>
                            </div>
                            <div class="ll-entry-meta">
                                执笔作画请 ${escHtml(partner.name)} 猜，或由 ${escHtml(partner.name)} 描摹出题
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
                        ? '本局和棋'
                        : ui.gomokuThinking
                            ? `${partner.name} 正在看盘思索...`
                            : '轮到你落黑子';

            return `
                <div class="ll-sub-body">
                    <div class="ll-card" style="padding:10px 12px;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                            <button class="ll-btn ll-btn-sm" id="ll-game-back-menu">‹ 选游戏</button>
                            <span style="font-size:12px;letter-spacing:0.08em;font-weight:500;">${escHtml(statusText)}</span>
                            <div style="display:flex;gap:5px;">
                                <button class="ll-btn ll-btn-sm" id="ll-gomoku-undo" ${ui.gomokuMoves.length < 2 || ui.gomokuWinner || ui.gomokuThinking ? 'disabled' : ''}>悔棋</button>
                                <button class="ll-btn ll-btn-sm ll-btn-primary" id="ll-gomoku-reset">重开</button>
                            </div>
                        </div>
                        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;padding-top:8px;border-top:0.6px dashed var(--ll-line);font-size:10.5px;color:var(--ll-muted);">
                            <span>本轮（三局两胜）：<strong style="color:var(--ll-ink);">${escHtml(user.name)} ${rd.user} : ${rd.partner} ${escHtml(partner.name)}</strong></span>
                            <span>先赢 ${ROUND_TARGET_WINS} 局自动清零</span>
                        </div>
                    </div>

                    <div class="ll-gomoku-wrap">
                        <canvas id="ll-gomoku-canvas"></canvas>
                    </div>

                    <div class="ll-card" style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
                        <div style="font-size:12px;line-height:1.62;color:var(--ll-muted);flex:1;">
                            ${ui.gomokuThinking
                                ? `<span>${escHtml(partner.name)} 垂眼盯着棋盘，正在决定下一手落子……</span>`
                                : ui.gomokuBanter
                                    ? `<strong style="color:var(--ll-ink);font-weight:500;">${escHtml(partner.name)}：</strong>${escHtml(ui.gomokuBanter)}`
                                    : `你执黑先行，每手结束后由 ${escHtml(partner.name)} 亲自落白子回应。`
                            }
                        </div>
                        <button type="button" class="ll-btn ll-btn-sm" data-ll-share-board style="flex-shrink:0;">分享棋盘</button>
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
                        <div class="ll-draw-board-wrap"><canvas id="ll-draw-canvas"></canvas></div>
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
                            <span class="ll-section-title">${escHtml(partner.name)} 描摹，你来猜</span>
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
                            ${ui.aiRiddle.feedback ? `<div style="margin-top:9px;font-size:12px;line-height:1.6;">${escHtml(ui.aiRiddle.feedback)}</div>` : ''}
                        ` : `<div style="padding:18px 0;text-align:center;font-size:11.5px;color:var(--ll-muted);">点右上角请 ${escHtml(partner.name)} 出个画谜。</div>`}
                    </div>
                `}
            </div>
        `;
    }

    // ---- 五子棋输赢结算弹窗 ----
    function renderGomokuResultModal(user, partner) {
        const modal = document.getElementById('ll-gomoku-result-modal');
        if (!modal) return;
        if (!ui.gomokuResultOpen || !ui.gomokuWinner) {
            modal.classList.remove('active');
            modal.innerHTML = '';
            return;
        }
        const rd = state.games.gomokuRound;
        const tot = state.games.gomokuTotal;
        const headline = ui.gomokuWinner === 1
            ? `${user.name} 胜出`
            : ui.gomokuWinner === 2
                ? `${partner.name} 胜出`
                : '本局和棋';

        const roundBanner = ui.gomokuRoundFinished
            ? (rd.user >= ROUND_TARGET_WINS
                ? `本轮三局两胜已决出：${user.name} 拿下本轮！下局将自动清零重新计分。`
                : `本轮三局两胜已决出：${partner.name} 拿下本轮！下局将自动清零重新计分。`)
            : `三局两胜进行中（先赢 ${ROUND_TARGET_WINS} 局结轮并自动清零）`;

        modal.innerHTML = `
            <div class="ll-modal-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">终局结算</span>
                    <span class="ll-section-sub">共 ${ui.gomokuMoves.length} 手</span>
                </div>
                <div style="text-align:center;padding:8px 0 12px;">
                    <div style="font-size:20px;font-family:'Songti SC',Georgia,serif;letter-spacing:0.16em;margin-bottom:6px;">${escHtml(headline)}</div>
                    <div style="font-size:12px;letter-spacing:0.1em;color:var(--ll-ink);">
                        本轮比分：${escHtml(user.name)} <strong>${rd.user}</strong> : <strong>${rd.partner}</strong> ${escHtml(partner.name)}
                    </div>
                    <div style="font-size:10.5px;color:var(--ll-muted);margin-top:5px;">${escHtml(roundBanner)}</div>
                    <div style="font-size:10px;color:var(--ll-soft);margin-top:3px;">累计总胜场 ${tot.user} : ${tot.partner}</div>
                </div>
                <div style="padding:10px;border:0.7px dashed var(--ll-line-strong);border-radius:7px;font-size:12px;line-height:1.62;margin-bottom:14px;background:var(--ll-surface-2);">
                    <strong style="font-weight:500;">${escHtml(partner.name)}：</strong>
                    ${escHtml(ui.gomokuEndComment || '正在收拾棋子……')}
                </div>
                <div style="display:flex;gap:6px;justify-content:space-between;flex-wrap:wrap;">
                    <div style="display:flex;gap:6px;">
                        <button type="button" class="ll-btn ll-btn-sm" id="ll-gomoku-clear-score">清零</button>
                        <button type="button" class="ll-btn ll-btn-sm" data-ll-share-board>分享棋盘</button>
                    </div>
                    <div style="display:flex;gap:6px;">
                        <button type="button" class="ll-btn ll-btn-sm" id="ll-gomoku-modal-close">看棋盘</button>
                        <button type="button" class="ll-btn ll-btn-primary ll-btn-sm" id="ll-gomoku-next-game">
                            ${ui.gomokuRoundFinished ? '清零开新一轮' : '再来一局'}
                        </button>
                    </div>
                </div>
            </div>
        `;
        modal.classList.add('active');
    }

    // ----------------------------------------------------------------------
    // 8. 活页涂鸦 & 便签拖拽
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
        const getPt = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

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
        canvas.onpointermove = (e) => { if (!drawing) return; const pt = getPt(e); ctx.lineTo(pt.x, pt.y); ctx.stroke(); };
        const endStroke = async () => { if (!drawing) return; drawing = false; page.doodle = canvas.toDataURL('image/png'); await saveState(); };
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
                startX = e.clientX; startY = e.clientY;
                origLeft = noteEl.offsetLeft; origTop = noteEl.offsetTop;
            };
            noteEl.onpointermove = (e) => {
                if (!dragging) return;
                const pw = paper.clientWidth || 1, ph = paper.clientHeight || 1;
                const nx = Math.max(4, Math.min(pw - noteEl.offsetWidth - 4, origLeft + (e.clientX - startX)));
                const ny = Math.max(40, Math.min(ph - noteEl.offsetHeight - 4, origTop + (e.clientY - startY)));
                noteEl.style.left = `${(nx / pw) * 100}%`;
                noteEl.style.top = `${(ny / ph) * 100}%`;
            };
            noteEl.onpointerup = async () => {
                if (!dragging) return;
                dragging = false;
                const obj = (page.notes || []).find(n => n.id === noteId);
                if (obj) { obj.x = parseFloat(noteEl.style.left) || obj.x; obj.y = parseFloat(noteEl.style.top) || obj.y; await saveState(); }
            };
        });

        // 贴纸：点谁编辑谁，编辑态下可移动、右下角同步缩放+旋转，确认后固定
        paper.querySelectorAll('.ll-sticker-item').forEach(stEl => {
            const stId = stEl.getAttribute('data-ll-sticker-id');
            const isEditing = ui.activeStickerId === stId;
            let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

            stEl.onpointerdown = (e) => {
                if (e.target.closest('.ll-sticker-del, .ll-sticker-transform')) return;
                if (!isEditing) {
                    // 未在编辑态：点击立刻切入该贴纸的专属编辑模式
                    ui.activeStickerId = stId;
                    ui.diaryTool = 'write';
                    renderAll();
                    return;
                }
                dragging = true;
                moved = false;
                stEl.setPointerCapture(e.pointerId);
                startX = e.clientX; startY = e.clientY;
                origLeft = stEl.offsetLeft; origTop = stEl.offsetTop;
            };
            stEl.onpointermove = (e) => {
                if (!dragging) return;
                if (Math.hypot(e.clientX - startX, e.clientY - startY) > 3) moved = true;
                const pw = paper.clientWidth || 1, ph = paper.clientHeight || 1;
                const nx = Math.max(0, Math.min(pw - stEl.offsetWidth, origLeft + (e.clientX - startX)));
                const ny = Math.max(24, Math.min(ph - stEl.offsetHeight, origTop + (e.clientY - startY)));
                stEl.style.left = `${(nx / pw) * 100}%`;
                stEl.style.top = `${(ny / ph) * 100}%`;
            };
            const finishDrag = async () => {
                if (!dragging) return;
                dragging = false;
                if (moved) {
                    const obj = (page.stickers || []).find(s => s.id === stId);
                    if (obj) {
                        obj.x = parseFloat(stEl.style.left) || obj.x;
                        obj.y = parseFloat(stEl.style.top) || obj.y;
                        await saveState();
                    }
                }
            };
            stEl.onpointerup = finishDrag;
            stEl.onpointercancel = finishDrag;

            // 右下角手柄：围绕贴纸中心同时缩放与 360° 自由旋转
            const tfBtn = stEl.querySelector('.ll-sticker-transform');
            if (tfBtn && isEditing) {
                let transforming = false;
                let cx = 0, cy = 0, startDist = 1, startAngle = 0;
                let origSize = 68, origRot = 0, origCenterX = 0, origCenterY = 0;

                tfBtn.onpointerdown = (e) => {
                    e.stopPropagation();
                    const obj = (page.stickers || []).find(s => s.id === stId);
                    const rect = stEl.getBoundingClientRect();
                    cx = rect.left + rect.width / 2;
                    cy = rect.top + rect.height / 2;
                    startDist = Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy));
                    startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
                    origSize = stEl.offsetWidth || Number(obj?.size || 68);
                    origRot = Number(obj?.rot || 0);
                    origCenterX = stEl.offsetLeft + origSize / 2;
                    origCenterY = stEl.offsetTop + origSize / 2;
                    transforming = true;
                    tfBtn.setPointerCapture(e.pointerId);
                };
                tfBtn.onpointermove = (e) => {
                    if (!transforming) return;
                    const pw = paper.clientWidth || 1, ph = paper.clientHeight || 1;
                    const curDist = Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy));
                    const curAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
                    const nextSize = Math.round(Math.max(32, Math.min(200, origSize * (curDist / startDist))));
                    const nextRot = Math.round(origRot + (curAngle - startAngle) * (180 / Math.PI));
                    const newLeft = origCenterX - nextSize / 2;
                    const newTop = origCenterY - nextSize / 2;
                    stEl.style.width = `${nextSize}px`;
                    stEl.style.height = `${nextSize}px`;
                    stEl.style.left = `${(newLeft / pw) * 100}%`;
                    stEl.style.top = `${(newTop / ph) * 100}%`;
                    stEl.style.transform = `rotate(${nextRot}deg)`;
                    stEl.dataset.liveRot = String(nextRot);
                };
                const finishTf = async () => {
                    if (!transforming) return;
                    transforming = false;
                    const obj = (page.stickers || []).find(s => s.id === stId);
                    if (obj) {
                        obj.size = Math.round(stEl.offsetWidth || 68);
                        obj.rot = Number(stEl.dataset.liveRot ?? obj.rot ?? 0);
                        obj.x = parseFloat(stEl.style.left) || obj.x;
                        obj.y = parseFloat(stEl.style.top) || obj.y;
                        await saveState();
                    }
                };
                tfBtn.onpointerup = finishTf;
                tfBtn.onpointercancel = finishTf;
            }
        });

        // 悬浮语音胶囊：支持自由拖拽 + 轻点展开播放 / 再点立刻收起停播
        paper.querySelectorAll('.ll-voice-pill').forEach(vEl => {
            const vId = vEl.getAttribute('data-ll-voice-id');
            let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

            vEl.onpointerdown = (e) => {
                if (e.target.closest('[data-ll-del-voice]')) return;
                dragging = true;
                moved = false;
                vEl.setPointerCapture(e.pointerId);
                startX = e.clientX; startY = e.clientY;
                origLeft = vEl.offsetLeft; origTop = vEl.offsetTop;
            };
            vEl.onpointermove = (e) => {
                if (!dragging) return;
                if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) moved = true;
                if (!moved) return;
                const pw = paper.clientWidth || 1, ph = paper.clientHeight || 1;
                const nx = Math.max(4, Math.min(pw - vEl.offsetWidth - 4, origLeft + (e.clientX - startX)));
                const ny = Math.max(36, Math.min(ph - vEl.offsetHeight - 4, origTop + (e.clientY - startY)));
                vEl.style.left = `${(nx / pw) * 100}%`;
                vEl.style.top = `${(ny / ph) * 100}%`;
            };
            const finishVoicePtr = async () => {
                if (!dragging) return;
                dragging = false;
                if (moved) {
                    const obj = (page.voices || []).find(v => v.id === vId);
                    if (obj) {
                        obj.x = parseFloat(vEl.style.left) || obj.x;
                        obj.y = parseFloat(vEl.style.top) || obj.y;
                        await saveState();
                    }
                } else {
                    playOrToggleVoiceStrip(vId);
                }
            };
            vEl.onpointerup = finishVoicePtr;
            vEl.onpointercancel = () => { dragging = false; };
        });
    }

    // ----------------------------------------------------------------------
    // 9. 五子棋：角色大模型真实思考落子 + 结算逻辑
    // ----------------------------------------------------------------------
    function resetGomoku(resetRoundIfFinished = false) {
        const roundDone = ui.gomokuRoundFinished ||
            state.games.gomokuRound.user >= ROUND_TARGET_WINS ||
            state.games.gomokuRound.partner >= ROUND_TARGET_WINS;
        if (resetRoundIfFinished && roundDone) {
            state.games.gomokuRound = { user: 0, partner: 0 };
            saveState();
        }
        ui.gomokuSessionId += 1;
        ui.gomokuBoard = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
        ui.gomokuTurn = 1;
        ui.gomokuWinner = 0;
        ui.gomokuMoves = [];
        ui.gomokuBanter = '';
        ui.gomokuThinking = false;
        ui.gomokuResultOpen = false;
        ui.gomokuRoundFinished = false;
        ui.gomokuEndComment = '';
    }

    function coordToCode(r, c) {
        return `${COL_LABELS[c]}${r + 1}`;
    }

    function codeToCoord(str) {
        if (!str) return null;
        const m = String(str).toUpperCase().match(/([A-M])\s*([1-9]|1[0-3])\b/);
        if (!m) return null;
        const c = COL_LABELS.indexOf(m[1]);
        const r = parseInt(m[2], 10) - 1;
        if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) return { r, c };
        return null;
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
            while (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === player) { cnt++; nr += dr; nc += dc; }
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === 0) openEnds++;
            nr = r - dr; nc = c - dc;
            while (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === player) { cnt++; nr -= dr; nc -= dc; }
            if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === 0) openEnds++;

            if (cnt >= 5) total += 100000;
            else if (cnt === 4 && openEnds === 2) total += 16000;
            else if (cnt === 4 && openEnds === 1) total += 2400;
            else if (cnt === 3 && openEnds === 2) total += 1900;
            else if (cnt === 3 && openEnds === 1) total += 240;
            else if (cnt === 2 && openEnds === 2) total += 140;
            else if (cnt === 2 && openEnds === 1) total += 25;
            else total += 4;
        }
        return total;
    }

    function getTopGomokuCandidates(limit = 6) {
        const scored = [];
        const mid = Math.floor(BOARD_SIZE / 2);
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (ui.gomokuBoard[r][c] !== 0) continue;
                const atk = evaluateGomokuCell(ui.gomokuBoard, r, c, 2);
                const def = evaluateGomokuCell(ui.gomokuBoard, r, c, 1);
                const centerBias = (BOARD_SIZE - Math.abs(r - mid) - Math.abs(c - mid)) * 0.6;
                scored.push({ r, c, code: coordToCode(r, c), score: atk * 1.08 + def + centerBias });
            }
        }
        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, limit);
    }

    async function requestCharacterGomokuMove(partner, userLastMove) {
        const candidates = getTopGomokuCandidates(6);
        if (candidates.length === 0) return null;

        const blackList = ui.gomokuMoves.filter(m => m.p === 1).map(m => coordToCode(m.r, m.c)).join('、');
        const whiteList = ui.gomokuMoves.filter(m => m.p === 2).map(m => coordToCode(m.r, m.c)).join('、') || '暂无';
        const candCodes = candidates.map(x => x.code).join('、');

        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = [
                `你正在连理空间和对方下 13×13 五子棋（列为 A-M，行为 1-13）。对方执黑，你执白。`,
                `黑子已有位置：${blackList}`,
                `白子已有位置：${whiteList}`,
                `对方刚落在：${coordToCode(userLastMove.r, userLastMove.c)}`,
                `棋盘当前最关键的几个空位参考（优先从中抉择以保持棋力）：${candCodes}`,
                `请你结合性格亲自决定这一步落白子在哪个空位，并顺口说一句简短自然的棋桌台词（10~28字）。`,
                `严格按下面两行回复：`,
                `落子：如 G7`,
                `台词：你落子时说的话`
            ].join('\n');

            const raw = (await CORE.callLLM(sys, usr, { minTokens: 160 })).trim();
            const moveLine = raw.match(/落子[：:]\s*([^\n]+)/)?.[1] || raw;
            const banterLine = raw.match(/台词[：:]\s*([\s\S]+)$/)?.[1]?.trim() || '';
            const parsed = codeToCoord(moveLine);

            if (parsed && ui.gomokuBoard[parsed.r][parsed.c] === 0) {
                return { r: parsed.r, c: parsed.c, banter: banterLine || `落子 ${coordToCode(parsed.r, parsed.c)}。` };
            }
            // 若模型给出了已占格或未按格式，采用第一候选位但保留角色原台词
            const fb = candidates[0];
            return { r: fb.r, c: fb.c, banter: banterLine || raw.replace(/落子[：:].*/g, '').trim().slice(0, 45) };
        } catch (e) {
            // 未配置 API 时提示并安全回退，避免卡死
            const fb = candidates[0];
            return { r: fb.r, c: fb.c, banter: '（接口未响应，已代为落子，请检查接口枢纽设置）' };
        }
    }

    async function finishGomokuGame(winner, partner) {
        ui.gomokuWinner = winner;
        if (winner === 1) {
            state.games.gomokuRound.user += 1;
            state.games.gomokuTotal.user += 1;
        } else if (winner === 2) {
            state.games.gomokuRound.partner += 1;
            state.games.gomokuTotal.partner += 1;
        }
        ui.gomokuRoundFinished =
            state.games.gomokuRound.user >= ROUND_TARGET_WINS ||
            state.games.gomokuRound.partner >= ROUND_TARGET_WINS;
        ui.gomokuResultOpen = true;
        ui.gomokuEndComment = '';
        await saveState();
        renderAll();

        // 异步获取角色终局结语
        try {
            const sys = buildCharacterContextPrompt(partner);
            const desc = winner === 1 ? '对方赢下了这盘五子棋' : winner === 2 ? '你赢下了这盘五子棋' : '这盘五子棋下成了和棋';
            const usr = `${desc}（本轮三局两胜当前比分：对方 ${state.games.gomokuRound.user} 比 你 ${state.games.gomokuRound.partner}）。请以你的性格说一句终局后的自然反应（15~40字）。`;
            ui.gomokuEndComment = (await CORE.callLLM(sys, usr, { minTokens: 160 })).trim();
            ui.gomokuBanter = ui.gomokuEndComment;
            if (ui.activeView === 'game' && ui.gameMode === 'gomoku') {
                renderGomokuResultModal(getUserInfo(), partner);
            }
        } catch (e) {
            ui.gomokuEndComment = winner === 1 ? '这盘算你赢，下一局再看。' : '承让了。';
            renderGomokuResultModal(getUserInfo(), partner);
        }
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
        ctx.fillStyle = isNight ? 'rgba(244,244,245,0.45)' : 'rgba(24,24,27,0.45)';
        for (const sr of [3, 6, 9]) {
            for (const sc of [3, 6, 9]) {
                ctx.beginPath(); ctx.arc(pad + sc * step, pad + sr * step, 2.1, 0, Math.PI * 2); ctx.fill();
            }
        }
        const last = ui.gomokuMoves[ui.gomokuMoves.length - 1];
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const v = ui.gomokuBoard[r][c];
                if (!v) continue;
                const cx = pad + c * step, cy = pad + r * step, rad = step * 0.42;
                ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                if (v === 1) {
                    ctx.fillStyle = isNight ? '#0B0B0D' : '#18181B';
                    ctx.fill();
                    ctx.strokeStyle = isNight ? 'rgba(244,244,245,0.55)' : '#18181B';
                    ctx.lineWidth = 1; ctx.stroke();
                } else {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fill();
                    ctx.strokeStyle = '#18181B';
                    ctx.lineWidth = 1; ctx.stroke();
                }
                if (last && last.r === r && last.c === c) {
                    ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, Math.PI * 2); ctx.fillStyle = '#C86D6B'; ctx.fill();
                }
            }
        }

        canvas.onclick = async (e) => {
            if (ui.gomokuWinner || ui.gomokuTurn !== 1 || ui.gomokuThinking) return;
            const rect = canvas.getBoundingClientRect();
            const c = Math.round((e.clientX - rect.left - pad) / step);
            const r = Math.round((e.clientY - rect.top - pad) / step);
            if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE || ui.gomokuBoard[r][c] !== 0) return;

            const partner = getPartnerInfo();
            if (!partner) return;

            ui.gomokuBoard[r][c] = 1;
            ui.gomokuMoves.push({ r, c, p: 1 });

            if (checkGomokuWin(ui.gomokuBoard, r, c, 1)) {
                await finishGomokuGame(1, partner);
                return;
            }
            if (ui.gomokuMoves.length >= BOARD_SIZE * BOARD_SIZE) {
                await finishGomokuGame(3, partner);
                return;
            }

            // 轮到角色亲自思考并落子
            const curSession = ui.gomokuSessionId;
            ui.gomokuTurn = 2;
            ui.gomokuThinking = true;
            renderAll();

            const move = await requestCharacterGomokuMove(partner, { r, c });
            if (curSession !== ui.gomokuSessionId) return;
            ui.gomokuThinking = false;

            if (move && ui.gomokuBoard[move.r][move.c] === 0) {
                ui.gomokuBoard[move.r][move.c] = 2;
                ui.gomokuMoves.push({ r: move.r, c: move.c, p: 2 });
                ui.gomokuBanter = move.banter || '';

                if (checkGomokuWin(ui.gomokuBoard, move.r, move.c, 2)) {
                    await finishGomokuGame(2, partner);
                    return;
                }
                if (ui.gomokuMoves.length >= BOARD_SIZE * BOARD_SIZE) {
                    await finishGomokuGame(3, partner);
                    return;
                }
            }
            ui.gomokuTurn = 1;
            renderAll();
        };
    }

    // ----------------------------------------------------------------------
    // 10. 你画我猜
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

        // 恢复已保存的画作，防止重绘或猜画后画布变白
        if (ui.drawSnapshot) {
            const img = new Image();
            img.onload = () => {
                ctx.save();
                ctx.globalCompositeOperation = 'source-over';
                ctx.drawImage(img, 0, 0, rect.width, rect.height);
                ctx.restore();
            };
            img.src = ui.drawSnapshot;
        }

        let drawing = false;
        const getPt = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
        canvas.onpointerdown = (e) => {
            drawing = true;
            ui.drawStrokes += 1;
            canvas.setPointerCapture(e.pointerId);
            const pt = getPt(e);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
            ctx.globalCompositeOperation = ui.drawEraser ? 'destination-out' : 'source-over';
            ctx.strokeStyle = ui.drawColor;
            ctx.lineWidth = ui.drawEraser ? 16 : ui.drawWidth;
            ctx.stroke();
        };
        canvas.onpointermove = (e) => { if (!drawing) return; const pt = getPt(e); ctx.lineTo(pt.x, pt.y); ctx.stroke(); };
        const endDrawStroke = () => {
            if (!drawing) return;
            drawing = false;
            ui.drawSnapshot = canvas.toDataURL('image/png');
        };
        canvas.onpointerup = endDrawStroke;
        canvas.onpointercancel = endDrawStroke;
    }

    async function handleSubmitDrawing() {
        const partner = getPartnerInfo();
        const canvas = document.getElementById('ll-draw-canvas');
        if (!partner || !canvas || ui.drawLoading) return;
        if (ui.drawStrokes === 0 && !ui.drawSnapshot) { showMiniToast('先在画板上画几笔吧'); return; }
        ui.drawSnapshot = canvas.toDataURL('image/png');
        const tmp = document.createElement('canvas');
        tmp.width = canvas.width; tmp.height = canvas.height;
        const tctx = tmp.getContext('2d');
        tctx.fillStyle = '#FFFFFF'; tctx.fillRect(0, 0, tmp.width, tmp.height);
        tctx.drawImage(canvas, 0, 0);
        const dataUrl = tmp.toDataURL('image/jpeg', 0.78);

        ui.drawLoading = true;
        renderAll();
        const sys = buildCharacterContextPrompt(partner);
        let reply = '';
        try {
            reply = (await CORE.callLLM(sys, '', {
                minTokens: 260,
                messages: [
                    { role: 'system', content: sys },
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: `你们在连理空间玩“你画我猜”。这是对方刚画的简笔画，请认真看线条猜出它是什么，并按你的性格自然说两句（30~70字）。` },
                            { type: 'image_url', image_url: { url: dataUrl } }
                        ]
                    }
                ]
            })).trim();
        } catch (visionErr) {
            try {
                const usr = `你们在连理空间玩“你画我猜”，对方画了一幅关于「${ui.drawTarget.hint || '日常物件'}」的简笔画（共 ${ui.drawStrokes} 笔）。请以你的性格认真猜一个词并自然点评一句（30~70字）。`;
                reply = (await CORE.callLLM(sys, usr, { minTokens: 240 })).trim();
            } catch (e2) {
                reply = e2.message || '当前接口未配置，请检查「接口枢纽」。';
            }
        } finally {
            ui.drawLoading = false;
        }
        ui.drawLastResult = { word: ui.drawTarget.word, reply };
        state.games.drawHistory.unshift({ id: 'lldw_' + Date.now(), word: ui.drawTarget.word, reply, date: formatYMD(new Date()) });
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
            const usr = `你们在玩“你画我猜”文字描摹版。你心里选定的词是「${target.word}」。请用 2～3 句带画面感的描摹让对方猜这个词，不要出现「${target.word}」中的任何字。`;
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
    // 11. 角色上下文、邀请、日记 AI 与设置弹窗
    // ----------------------------------------------------------------------
    function buildCharacterContextPrompt(partner) {
        const user = getUserInfo();
        const fullPartner = getPartnerInfo(partner.id) || partner;
        const recentList = CORE.getChatHistory(fullPartner.id, 20);
        const recent = recentList
            .map(m => `${m.role === 'self' ? user.name : fullPartner.name}：${String(m.text || '').trim()}`)
            .filter(line => !line.endsWith('：'))
            .join('\n');
        const mem = CORE.getMemories(fullPartner.id, recentList);
        return [
            `你是角色「${fullPartner.name}」，对方是「${user.name}」。`,
            fullPartner.persona ? `【你的完整人设】\n${fullPartner.persona}` : '',
            user.fullPersona ? `【对方（${user.name}）的完整人设】\n${user.fullPersona}` : '',
            mem ? `【双方记忆库】\n${String(mem)}` : '',
            recent ? `【最近 20 条完整单聊上下文】\n${recent}` : '',
            `严格贴合双方完整人设与近期相处状态作答，保持角色原本的性格、口吻与分寸。`
        ].filter(Boolean).join('\n\n');
    }

    async function handleConfirmInvite() {
        const charId = ui.selectedInviteCharId;
        if (!charId || ui.inviteLoading) return;
        const partnerObj = CORE.getCharacter(charId);
        if (!partnerObj) return;
        const charName = CORE.getCharName(charId);

        ui.inviteLoading = true;
        renderAll();

        CORE.pushToSingleChat(charId, {
            role: 'self',
            type: 'lianli_invite',
            text: `[连理邀约] 邀请你共同开启唯一连理空间`,
            lianliData: { title: '连理邀约', body: '已向你递出唯一连理空间邀请。', date: formatYMD(new Date()) }
        });

        try {
            const sys = buildCharacterContextPrompt({ id: charId, name: charName, persona: partnerObj.persona || partnerObj.description || '' });
            const reply = (await CORE.callLLM(sys, '对方刚向你发起了“连理”唯一情侣空间的邀请。请以你的性格简短回应 1～2 句，表示收下并开启空间。', { minTokens: 180 })).trim();
            if (reply) CORE.pushToSingleChat(charId, { role: 'target', type: 'text', text: reply });
        } catch (e) {} finally {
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

    function formatRecentDiariesForPrompt(limit = 5) {
        const user = getUserInfo();
        const partner = getPartnerInfo();
        const list = (state.diaries || [])
            .filter(p => p && (p.title || p.text || p.doodle || (p.notes && p.notes.length) || (p.voices && p.voices.length)))
            .slice(0, limit);
        if (list.length === 0) return '';
        return list.map((p, idx) => {
            const who = p.author === 'partner' ? (partner?.name || '你') : user.name;
            const noteStr = (p.notes || []).length
                ? '\n  便签：' + p.notes.map(n => `${n.author === 'partner' ? (partner?.name || '你') : user.name}「${n.text}」`).join('；')
                : '';
            const voiceStr = (p.voices || []).length
                ? '\n  语音：' + p.voices.map(v => `${v.author === 'partner' ? (partner?.name || '你') : user.name}「${v.text}」`).join('；')
                : '';
            return `[第${idx + 1}近页 · ${p.date} · ${who}写] ${p.title ? `《${p.title}》` : ''}${p.text || '（手绘/语音页）'}${noteStr}${voiceStr}`;
        }).join('\n');
    }

    function shareGomokuBoardToChat() {
        const partner = getPartnerInfo();
        const user = getUserInfo();
        const canvas = document.getElementById('ll-gomoku-canvas');
        if (!partner || !canvas) return;
        if (ui.gomokuMoves.length === 0) {
            showMiniToast('棋盘还是空的，先落子再分享吧');
            return;
        }
        const tmp = document.createElement('canvas');
        tmp.width = canvas.width;
        tmp.height = canvas.height;
        const tctx = tmp.getContext('2d');
        tctx.fillStyle = CORE.getTheme() === 'night' ? '#15161A' : '#FFFFFF';
        tctx.fillRect(0, 0, tmp.width, tmp.height);
        tctx.drawImage(canvas, 0, 0);
        const boardImg = tmp.toDataURL('image/png');

        const rd = state.games.gomokuRound;
        const resultLabel = ui.gomokuWinner === 1
            ? `${user.name}（黑子）胜出`
            : ui.gomokuWinner === 2
                ? `${partner.name}（白子）胜出`
                : ui.gomokuWinner === 3
                    ? '本局和棋'
                    : '对弈进行中';
        const last = ui.gomokuMoves[ui.gomokuMoves.length - 1];
        const lastStr = last ? `${last.p === 1 ? '黑子' : '白子'}落于 ${coordToCode(last.r, last.c)}` : '';
        const summary = `${resultLabel} · 共 ${ui.gomokuMoves.length} 手 · 本轮比分 ${rd.user}:${rd.partner}${lastStr ? ` · 末手${lastStr}` : ''}`;

        CORE.pushToSingleChat(partner.id, {
            role: 'self',
            type: 'lianli_gomoku',
            text: `[连理五子棋棋盘] ${summary}`,
            lianliData: {
                title: `五子棋 · ${resultLabel}`,
                body: `共 ${ui.gomokuMoves.length} 手 · 本轮比分 ${user.name} ${rd.user} : ${rd.partner} ${partner.name}`,
                boardImg,
                date: formatYMD(new Date())
            }
        });
        showMiniToast('棋盘与战果已分享至单聊');
    }

    function flattenDoodleForVision(doodleDataUrl) {
        return new Promise((resolve) => {
            if (!doodleDataUrl) { resolve(''); return; }
            const img = new Image();
            img.onerror = () => resolve('');
            img.onload = () => {
                const maxW = 720;
                const ratio = Math.min(1, maxW / (img.width || maxW));
                const w = Math.max(1, Math.round((img.width || 400) * ratio));
                const h = Math.max(1, Math.round((img.height || 500) * ratio));
                const c = document.createElement('canvas');
                c.width = w; c.height = h;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                resolve(c.toDataURL('image/jpeg', 0.8));
            };
            img.src = doodleDataUrl;
        });
    }

    async function callLlmWithOptionalImage(sys, textPrompt, imageDataUrl, minTokens = 320) {
        if (imageDataUrl) {
            try {
                return (await CORE.callLLM(sys, '', {
                    minTokens,
                    messages: [
                        { role: 'system', content: sys },
                        {
                            role: 'user',
                            content: [
                                { type: 'text', text: textPrompt },
                                { type: 'image_url', image_url: { url: imageDataUrl } }
                            ]
                        }
                    ]
                })).trim();
            } catch (visionErr) {
                // 非多模态模型自动回退纯文字
            }
        }
        return (await CORE.callLLM(sys, textPrompt, { minTokens })).trim();
    }

    async function handleAiWriteDiaryPage() {
        const partner = getPartnerInfo();
        if (!partner || ui.diaryAiLoading) return;
        ui.diaryAiLoading = true;
        renderAll();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const recentDiaries = formatRecentDiariesForPrompt(5);
            const curPage = state.diaries[ui.pageIndex];
            const doodleImg = curPage?.doodle ? await flattenDoodleForVision(curPage.doodle) : '';
            const usr = [
                `你们在连理活页本相守第 ${getTogetherDays()} 天。`,
                recentDiaries ? `【活页本近期记录】\n${recentDiaries}` : '',
                doodleImg ? `附图是对方在活页纸上随手画的涂鸦，你可以自然留意到里面画的内容。` : '',
                `请结合最近单聊与上面活页本的内容，以你的口吻新起一页日常活页日记（80~160字）。第一行写短标题（不超过8字），换行后写正文。`
            ].filter(Boolean).join('\n\n');
            const raw = await callLlmWithOptionalImage(sys, usr, doodleImg, 400);
            const lines = raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
            const title = lines.length >= 2 && lines[0].length <= 12 ? lines[0] : '日常小记';
            const body = lines.length >= 2 && lines[0].length <= 12 ? lines.slice(1).join('\n') : raw;
            const np = createBlankPage('partner');
            np.title = title; np.text = body;
            state.diaries.unshift(np);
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
            const curNotes = (page.notes || []).map(n => n.text).join('；');
            const doodleImg = page.doodle ? await flattenDoodleForVision(page.doodle) : '';
            const usr = (page.text || doodleImg)
                ? `你在连理活页本上看到当前这一页（${page.date}）：${page.title ? `《${page.title}》` : ''}${page.text || '（这页以手绘涂鸦为主）'}${curNotes ? `\n页上已有便签：${curNotes}` : ''}${doodleImg ? `\n附图是纸面上的手绘涂鸦，请结合画面与文字一起看。` : ''}\n请写一张简短手写便签贴在这页纸上（15~45字），直接输出便签内容。`
                : `你在连理活页本的空白页上留一张简短便签给对方（15~40字），直接输出便签内容。`;
            const txt = await callLlmWithOptionalImage(sys, usr, doodleImg, 200);
            page.notes.push({
                id: 'lln_' + Date.now(), author: 'partner', text: txt,
                x: 42 + Math.floor(Math.random() * 18), y: 44 + Math.floor(Math.random() * 24),
                tone: 'blush', rot: (Math.random() * 4 - 2).toFixed(1)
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

    // ---- 活页贴纸库 & AI 选贴纸 ----
    function openStickerModal() {
        const modal = document.getElementById('ll-sticker-modal');
        const partner = getPartnerInfo();
        if (!modal) return;
        const customList = state.customStickers || [];
        modal.innerHTML = `
            <div class="ll-modal-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">活页贴纸</span>
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-close-sticker-modal">关闭</button>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-upload-sticker">＋ 上传自定义贴纸/图片</button>
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-btn-ai-sticker" ${ui.diaryAiLoading ? 'disabled' : ''}>
                        请 ${escHtml(partner?.name || 'TA')} 贴一枚
                    </button>
                </div>
                <div class="ll-sticker-grid">
                    ${BUILTIN_STICKERS.map(b => `
                        <div class="ll-sticker-cell" data-ll-pick-builtin="${escHtml(b.id)}">
                            ${b.svg}<span>${escHtml(b.name)}</span>
                        </div>
                    `).join('')}
                    ${customList.map(c => `
                        <div class="ll-sticker-cell" data-ll-pick-custom="${escHtml(c.id)}">
                            <img src="${escHtml(c.src)}" alt="" />
                            <button type="button" class="ll-lib-del-btn" data-ll-remove-custom-sticker="${escHtml(c.id)}" title="从贴纸库移除">×</button>
                        </div>
                    `).join('')}
                </div>
                <div style="font-size:10px;color:var(--ll-muted);">点选贴纸直接贴上当前活页，贴上后可自由拖动摆放位置。</div>
            </div>
        `;
        modal.classList.add('active');
    }

    function closeStickerModal() {
        const modal = document.getElementById('ll-sticker-modal');
        if (modal) { modal.classList.remove('active'); modal.innerHTML = ''; }
    }

    async function handleAiPlaceSticker() {
        const partner = getPartnerInfo();
        const page = state.diaries[ui.pageIndex];
        if (!partner || !page) return;
        const pool = [
            ...BUILTIN_STICKERS.map(b => ({ kind: 'builtin', builtinId: b.id, label: b.name })),
            ...(state.customStickers || []).map((c, idx) => ({ kind: 'image', src: c.src, label: c.name || `自定义图${idx + 1}` }))
        ];
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        if (!chosen) return;
        if (!Array.isArray(page.stickers)) page.stickers = [];
        page.stickers.push({
            id: 'llst_' + Date.now(),
            author: 'partner',
            ...chosen,
            x: 56 + Math.floor(Math.random() * 22),
            y: 14 + Math.floor(Math.random() * 44),
            rot: (Math.random() * 14 - 7).toFixed(1)
        });
        await saveState();
        closeStickerModal();
        renderAll();
        showMiniToast(`${partner.name} 往纸面上贴了一枚「${chosen.label}」`);
    }

    // ---- 活页语音条（真实录音 / 文字语音条 / AI 录语音） ----
    let mediaRecState = { recorder: null, stream: null, chunks: [], startTs: 0, recording: false, audioUrl: '', duration: 0 };
    let activeAudioPlayer = null;
    let activeVoiceTimer = null;

    function openVoiceModal() {
        const modal = document.getElementById('ll-voice-modal');
        const partner = getPartnerInfo();
        if (!modal) return;
        const draftVal = document.getElementById('ll-voice-text-input')?.value || '';
        modal.innerHTML = `
            <div class="ll-modal-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">添加语音条</span>
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-close-voice-modal">关闭</button>
                </div>
                <div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;">
                    <button type="button" class="ll-btn ${mediaRecState.recording ? 'll-btn-rose' : ''} ll-btn-sm" id="ll-btn-toggle-rec">
                        ${mediaRecState.recording ? '■ 停止录音' : '● 麦克风录音'}
                    </button>
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-btn-ai-voice" ${ui.diaryAiLoading ? 'disabled' : ''}>
                        ${ui.diaryAiLoading ? '录制中...' : `请 ${escHtml(partner?.name || 'TA')} 录一条`}
                    </button>
                </div>
                ${mediaRecState.audioUrl ? `<div style="font-size:11px;color:var(--ll-sage);margin-bottom:8px;">已录制音频（${mediaRecState.duration}"），可顺手填一句转写文字</div>` : ''}
                <input class="ll-input" id="ll-voice-text-input" type="text" maxlength="100" value="${escHtml(draftVal)}" placeholder="输入语音内容（不录音也能直接生成语音条）..." />
                <div style="display:flex;justify-content:flex-end;margin-top:12px;">
                    <button type="button" class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-save-voice">贴进本页</button>
                </div>
            </div>
        `;
        modal.classList.add('active');
    }

    function closeVoiceModal() {
        if (mediaRecState.recorder) {
            mediaRecState.recorder.onstop = null;
            if (mediaRecState.recording) {
                try { mediaRecState.recorder.stop(); } catch (e) {}
            }
        }
        if (mediaRecState.stream) {
            try { mediaRecState.stream.getTracks().forEach(tr => tr.stop()); } catch (e) {}
        }
        mediaRecState = { recorder: null, stream: null, chunks: [], startTs: 0, recording: false, audioUrl: '', duration: 0 };
        const modal = document.getElementById('ll-voice-modal');
        if (modal) { modal.classList.remove('active'); modal.innerHTML = ''; }
    }

    async function toggleVoiceRecording() {
        if (mediaRecState.recording && mediaRecState.recorder) {
            mediaRecState.recorder.stop();
            return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
            showMiniToast('当前浏览器不支持麦克风，可直接输入文字生成语音条');
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const rec = new MediaRecorder(stream);
            mediaRecState.chunks = [];
            mediaRecState.startTs = Date.now();
            mediaRecState.recorder = rec;
            mediaRecState.stream = stream;
            mediaRecState.recording = true;
            rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) mediaRecState.chunks.push(ev.data); };
            rec.onstop = () => {
                stream.getTracks().forEach(tr => tr.stop());
                mediaRecState.stream = null;
                mediaRecState.recording = false;
                mediaRecState.duration = Math.max(1, Math.round((Date.now() - mediaRecState.startTs) / 1000));
                const blob = new Blob(mediaRecState.chunks, { type: rec.mimeType || 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = () => {
                    if (!document.getElementById('ll-voice-modal')?.classList.contains('active')) return;
                    mediaRecState.audioUrl = reader.result || '';
                    openVoiceModal();
                };
                reader.readAsDataURL(blob);
            };
            rec.start();
            openVoiceModal();
        } catch (err) {
            showMiniToast('未开启麦克风权限，可直接输入文字生成语音条');
        }
    }

    async function handleAiAddVoiceStrip() {
        const partner = getPartnerInfo();
        const page = state.diaries[ui.pageIndex];
        if (!partner || !page || ui.diaryAiLoading) return;
        ui.diaryAiLoading = true;
        openVoiceModal();
        try {
            const sys = buildCharacterContextPrompt(partner);
            const usr = page.text
                ? `你在连理活页本上看了当前这一页（${page.date}）：${page.title ? `《${page.title}》` : ''}${page.text}。请对着麦克风录一条留在这页日记上的自然语音（15~45字，带口语停顿感，直接输出语音口白正文）。`
                : `你在连理活页本这页上录一条简短语音留给对方（15~40字，自然口语，直接输出口白正文）。`;
            const txt = (await CORE.callLLM(sys, usr, { minTokens: 180 })).trim().replace(/^[“"「]|[”"」]$/g, '');
            const dur = Math.max(3, Math.min(28, Math.round(txt.length / 3.6)));
            if (!Array.isArray(page.voices)) page.voices = [];
            page.voices.push({
                id: 'llv_' + Date.now(),
                author: 'partner',
                text: txt,
                audioUrl: '',
                duration: dur,
                date: formatYMD(new Date())
            });
            await saveState();
            closeVoiceModal();
            showMiniToast(`${partner.name} 录了一条 ${dur}" 语音`);
        } catch (e) {
            showMiniToast(e.message || '请先配置接口枢纽 API');
        } finally {
            ui.diaryAiLoading = false;
            renderAll();
        }
    }

    function playOrToggleVoiceStrip(voiceId) {
        const page = state.diaries[ui.pageIndex];
        const v = (page?.voices || []).find(x => x.id === voiceId);
        if (!v) return;
        if (activeAudioPlayer) { try { activeAudioPlayer.pause(); } catch (e) {} activeAudioPlayer = null; }
        clearTimeout(activeVoiceTimer);

        // 已展开或正在播放时，再次点击立刻停播并收起胶囊
        if (ui.expandedVoiceId === voiceId || ui.playingVoiceId === voiceId) {
            ui.expandedVoiceId = '';
            ui.playingVoiceId = '';
            renderAll();
            return;
        }
        ui.expandedVoiceId = voiceId;
        ui.playingVoiceId = voiceId;
        renderAll();

        if (v.audioUrl) {
            try {
                activeAudioPlayer = new Audio(v.audioUrl);
                activeAudioPlayer.onended = () => { ui.playingVoiceId = ''; renderAll(); };
                activeAudioPlayer.onerror = () => { ui.playingVoiceId = ''; renderAll(); };
                activeAudioPlayer.play().catch(() => {});
                return;
            } catch (e) {}
        }
        activeVoiceTimer = setTimeout(() => {
            if (ui.playingVoiceId === voiceId) {
                ui.playingVoiceId = '';
                renderAll();
            }
        }, Math.min(6000, Math.max(2200, (v.duration || 4) * 600)));
    }

    function openSettingsSheet() {
        const sheet = document.getElementById('ll-settings-sheet');
        const partner = getPartnerInfo();
        if (!sheet) return;
        // 注意：不再写 onclick="event.stopPropagation()"，确保所有内部按钮正常冒泡到委托器
        sheet.innerHTML = `
            <div class="ll-sheet">
                <div class="ll-section-head">
                    <span class="ll-section-title">连理设置</span>
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-sheet-close">关闭</button>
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
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-sheet-upload-wall">上传本地背景墙</button>
                    ${state.wallCustomImage ? `<button type="button" class="ll-btn ll-btn-sm" id="ll-sheet-clear-wall">移除背景图</button>` : ''}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:0.6px dashed var(--ll-line);">
                    <button type="button" class="ll-btn ll-btn-rose ll-btn-sm" id="ll-btn-unbind">与 ${escHtml(partner?.name || 'TA')} 解除连理</button>
                    <button type="button" class="ll-btn ll-btn-primary ll-btn-sm" id="ll-btn-save-settings">保存</button>
                </div>
            </div>
        `;
        sheet.classList.add('active');
    }

    function closeSettingsSheet() {
        document.getElementById('ll-settings-sheet')?.classList.remove('active');
    }

    function openDeletePageModal() {
        const modal = document.getElementById('ll-confirm-modal');
        const page = state.diaries[ui.pageIndex];
        if (!modal || !page) return;
        const label = page.title ? `《${page.title}》` : `${page.date} 这一页`;
        const hint = state.diaries.length <= 1
            ? '当前仅剩这一页，确认后将清空本页文字、涂鸦、贴纸与语音，恢复为空白页。'
            : '撕掉后该页的文字、涂鸦、贴纸、便签与语音将无法找回。';
        modal.innerHTML = `
            <div class="ll-modal-card">
                <div class="ll-section-head">
                    <span class="ll-section-title">确认撕掉这一页？</span>
                    <span class="ll-section-sub">${escHtml(page.date)}</span>
                </div>
                <div style="font-size:12.5px;color:var(--ll-ink);margin-bottom:6px;">${escHtml(label)}</div>
                <div style="font-size:11.5px;color:var(--ll-muted);line-height:1.6;margin-bottom:14px;">${escHtml(hint)}</div>
                <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="button" class="ll-btn ll-btn-sm" id="ll-cancel-del-page">再留着</button>
                    <button type="button" class="ll-btn ll-btn-rose ll-btn-sm" id="ll-confirm-del-page">确认撕页</button>
                </div>
            </div>
        `;
        modal.classList.add('active');
    }

    function closeDeletePageModal() {
        const modal = document.getElementById('ll-confirm-modal');
        if (modal) { modal.classList.remove('active'); modal.innerHTML = ''; }
    }

    // ----------------------------------------------------------------------
    // 12. 统一事件委托
    // ----------------------------------------------------------------------
    const overlayEl = document.getElementById(OVERLAY_ID);

    overlayEl.addEventListener('click', async (e) => {
        const t = e.target;

        if (t.closest('#ll-btn-close')) { closeLianliSpace(); return; }
        if (t.closest('#ll-btn-back-home')) { ui.activeView = 'home'; ui.gameMode = 'menu'; ui.gomokuResultOpen = false; renderAll(); return; }
        if (t.closest('#ll-btn-chat') && state.partnerId) { closeLianliSpace(); CORE.openSingleChat(state.partnerId); return; }
        if (t.closest('#ll-btn-settings')) { openSettingsSheet(); return; }
        if (t.id === 'll-settings-sheet' || t.closest('#ll-sheet-close')) { closeSettingsSheet(); return; }

        // 背景墙本地上传（点击背景墙或设置抽屉内按钮）
        if (t.closest('#ll-home-wall-box') || t.closest('#ll-sheet-upload-wall')) {
            document.getElementById('ll-wall-file-input')?.click();
            return;
        }
        if (t.closest('#ll-sheet-clear-wall')) {
            state.wallCustomImage = '';
            await saveState(); closeSettingsSheet(); renderAll(); showMiniToast('已恢复纯白背景'); return;
        }

        // 邀请页
        if (t.closest('#ll-btn-open-filter') || t.closest('#ll-open-char-filter')) {
            ui.inviteFilterOpen = true; ui.inviteSearch = ''; renderCharFilterModal(); return;
        }
        if (t.id === 'll-char-filter-modal' || t.closest('#ll-close-char-filter')) {
            ui.inviteFilterOpen = false; renderCharFilterModal(); return;
        }
        const pickRow = t.closest('[data-ll-select-char]');
        if (pickRow) {
            ui.selectedInviteCharId = pickRow.getAttribute('data-ll-select-char');
            ui.inviteFilterOpen = false; renderAll(); return;
        }
        if (t.closest('#ll-btn-confirm-invite')) { await handleConfirmInvite(); return; }

        // 四大独立入口
        const enterBtn = t.closest('[data-ll-enter]');
        if (enterBtn) { ui.activeView = enterBtn.getAttribute('data-ll-enter'); ui.gameMode = 'menu'; renderAll(); return; }

        // 活页日记
        if (t.closest('#ll-page-prev') && ui.pageIndex > 0) { ui.pageIndex -= 1; ui.activeStickerId = ''; renderAll(); return; }
        if (t.closest('#ll-page-next') && ui.pageIndex < state.diaries.length - 1) { ui.pageIndex += 1; ui.activeStickerId = ''; renderAll(); return; }
        if (t.closest('#ll-page-new')) {
            state.diaries.unshift(createBlankPage('self'));
            ui.pageIndex = 0; ui.diaryTool = 'write'; ui.activeStickerId = '';
            await saveState(); renderAll(); showMiniToast('已添一页新活页'); return;
        }
        if (t.closest('#ll-page-ai-write')) { await handleAiWriteDiaryPage(); return; }
        if (t.closest('#ll-tool-write')) { ui.diaryTool = 'write'; renderAll(); return; }
        if (t.closest('#ll-tool-doodle')) { ui.diaryTool = 'doodle'; renderAll(); return; }
        if (t.closest('#ll-tool-add-note')) {
            const txt = window.prompt('写下便签内容（可自由拖拽到纸面任意位置）：', '');
            if (txt && txt.trim()) {
                const page = state.diaries[ui.pageIndex];
                const tone = STICKY_TONES[Math.floor(Math.random() * STICKY_TONES.length)];
                page.notes.push({
                    id: 'lln_' + Date.now(), author: 'self', text: txt.trim(),
                    x: 40 + Math.floor(Math.random() * 20), y: 40 + Math.floor(Math.random() * 25),
                    tone, rot: (Math.random() * 4 - 2).toFixed(1)
                });
                await saveState(); renderAll();
            }
            return;
        }
        if (t.closest('#ll-tool-ai-note')) { await handleAiAddStickyNote(); return; }

        // 贴纸交互 & 专属编辑条控制
        if (t.closest('#ll-tool-sticker')) { openStickerModal(); return; }
        if (t.id === 'll-sticker-modal' || t.closest('#ll-close-sticker-modal')) { closeStickerModal(); return; }
        if (t.closest('#ll-btn-upload-sticker')) { document.getElementById('ll-sticker-file-input')?.click(); return; }
        if (t.closest('#ll-btn-ai-sticker')) { await handleAiPlaceSticker(); return; }
        if (t.closest('#ll-st-confirm')) {
            ui.activeStickerId = '';
            await saveState();
            renderAll();
            showMiniToast('贴纸已固定');
            return;
        }
        if (t.closest('#ll-st-rot-l, #ll-st-rot-r, #ll-st-size-down, #ll-st-size-up')) {
            const page = state.diaries[ui.pageIndex];
            const st = (page?.stickers || []).find(s => s.id === ui.activeStickerId);
            if (st) {
                if (t.closest('#ll-st-rot-l')) st.rot = Math.round(Number(st.rot || 0) - 15);
                if (t.closest('#ll-st-rot-r')) st.rot = Math.round(Number(st.rot || 0) + 15);
                if (t.closest('#ll-st-size-down')) st.size = Math.max(32, Math.round(Number(st.size || 68) - 12));
                if (t.closest('#ll-st-size-up')) st.size = Math.min(200, Math.round(Number(st.size || 68) + 12));
                await saveState();
                renderAll();
            }
            return;
        }
        const rmCustomSt = t.closest('[data-ll-remove-custom-sticker]');
        if (rmCustomSt) {
            const cid = rmCustomSt.getAttribute('data-ll-remove-custom-sticker');
            state.customStickers = (state.customStickers || []).filter(c => c.id !== cid);
            await saveState(); openStickerModal(); showMiniToast('已从贴纸库移除'); return;
        }
        const pickBuilt = t.closest('[data-ll-pick-builtin]');
        if (pickBuilt) {
            const bid = pickBuilt.getAttribute('data-ll-pick-builtin');
            const b = BUILTIN_STICKERS.find(x => x.id === bid);
            const page = state.diaries[ui.pageIndex];
            if (b && page) {
                if (!Array.isArray(page.stickers)) page.stickers = [];
                const newId = 'llst_' + Date.now();
                page.stickers.push({ id: newId, author: 'self', kind: 'builtin', builtinId: b.id, label: b.name, x: 52, y: 26, size: 68, rot: 0 });
                ui.activeStickerId = newId; // 贴上后自动进入编辑态，调好点确认固定
                ui.diaryTool = 'write';
                await saveState(); closeStickerModal(); renderAll();
            }
            return;
        }
        const pickCust = t.closest('[data-ll-pick-custom]');
        if (pickCust) {
            const cid = pickCust.getAttribute('data-ll-pick-custom');
            const c = (state.customStickers || []).find(x => x.id === cid);
            const page = state.diaries[ui.pageIndex];
            if (c && page) {
                if (!Array.isArray(page.stickers)) page.stickers = [];
                const newId = 'llst_' + Date.now();
                page.stickers.push({ id: newId, author: 'self', kind: 'image', src: c.src, label: c.name || '贴纸', x: 48, y: 26, size: 78, rot: 0 });
                ui.activeStickerId = newId;
                ui.diaryTool = 'write';
                await saveState(); closeStickerModal(); renderAll();
            }
            return;
        }
        const delStBtn = t.closest('[data-ll-del-sticker]');
        if (delStBtn) {
            const sid = delStBtn.getAttribute('data-ll-del-sticker');
            if (ui.activeStickerId === sid) ui.activeStickerId = '';
            const page = state.diaries[ui.pageIndex];
            if (page) { page.stickers = (page.stickers || []).filter(s => s.id !== sid); await saveState(); renderAll(); }
            return;
        }

        // 语音条交互（拖拽与点击展开/收起已由胶囊指针事件精准区分，避免误触）
        if (t.closest('#ll-tool-voice')) { openVoiceModal(); return; }
        if (t.id === 'll-voice-modal' || t.closest('#ll-close-voice-modal')) { closeVoiceModal(); return; }
        if (t.closest('#ll-btn-toggle-rec')) { await toggleVoiceRecording(); return; }
        if (t.closest('#ll-btn-ai-voice')) { await handleAiAddVoiceStrip(); return; }
        if (t.closest('#ll-btn-save-voice')) {
            const txt = (document.getElementById('ll-voice-text-input')?.value || '').trim();
            if (!txt && !mediaRecState.audioUrl) { showMiniToast('请先录音或输入语音文字'); return; }
            const page = state.diaries[ui.pageIndex];
            if (page) {
                if (!Array.isArray(page.voices)) page.voices = [];
                const dur = mediaRecState.duration || Math.max(2, Math.min(30, Math.round(txt.length / 3.6)));
                const idx = page.voices.length;
                page.voices.push({
                    id: 'llv_' + Date.now(),
                    author: 'self',
                    text: txt || '（语音留言）',
                    audioUrl: mediaRecState.audioUrl || '',
                    duration: dur,
                    x: 10 + (idx % 2) * 32,
                    y: Math.min(82, 66 + Math.floor(idx / 2) * 12),
                    date: formatYMD(new Date())
                });
                await saveState();
                closeVoiceModal();
                renderAll();
                showMiniToast('语音条已贴入，可随意拖动摆放');
            }
            return;
        }
        const delVoiceBtn = t.closest('[data-ll-del-voice]');
        if (delVoiceBtn) {
            const vid = delVoiceBtn.getAttribute('data-ll-del-voice');
            if (ui.playingVoiceId === vid || ui.expandedVoiceId === vid) {
                if (activeAudioPlayer) { try { activeAudioPlayer.pause(); } catch (e) {} activeAudioPlayer = null; }
                clearTimeout(activeVoiceTimer);
                ui.playingVoiceId = '';
                ui.expandedVoiceId = '';
            }
            const page = state.diaries[ui.pageIndex];
            if (page) { page.voices = (page.voices || []).filter(v => v.id !== vid); await saveState(); renderAll(); }
            return;
        }

        const delNoteBtn = t.closest('[data-ll-del-note]');
        if (delNoteBtn) {
            const nid = delNoteBtn.getAttribute('data-ll-del-note');
            const page = state.diaries[ui.pageIndex];
            if (page) { page.notes = (page.notes || []).filter(n => n.id !== nid); await saveState(); renderAll(); }
            return;
        }
        const doodleCol = t.closest('[data-ll-doodle-col]');
        if (doodleCol) {
            ui.doodleColor = doodleCol.getAttribute('data-ll-doodle-col');
            ui.doodleEraser = false;
            overlayEl.querySelectorAll('[data-ll-doodle-col]').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-ll-doodle-col') === ui.doodleColor);
            });
            document.getElementById('ll-doodle-eraser')?.classList.remove('ll-btn-primary');
            return;
        }
        if (t.closest('#ll-doodle-eraser')) {
            ui.doodleEraser = !ui.doodleEraser;
            document.getElementById('ll-doodle-eraser')?.classList.toggle('ll-btn-primary', ui.doodleEraser);
            overlayEl.querySelectorAll('[data-ll-doodle-col]').forEach(btn => {
                btn.classList.toggle('active', !ui.doodleEraser && btn.getAttribute('data-ll-doodle-col') === ui.doodleColor);
            });
            return;
        }
        if (t.closest('#ll-doodle-clear')) {
            const page = state.diaries[ui.pageIndex];
            if (page) { page.doodle = ''; await saveState(); renderAll(); }
            return;
        }
        if (t.closest('#ll-page-share') && state.partnerId) {
            const page = state.diaries[ui.pageIndex];
            if (page) {
                const doodleImg = page.doodle ? await flattenDoodleForVision(page.doodle) : '';
                CORE.pushToSingleChat(state.partnerId, {
                    role: 'self', type: 'lianli_diary',
                    text: `[连理活页] ${page.title ? page.title + '：' : ''}${page.text || '（手绘涂鸦页）'}${doodleImg ? '（附手绘涂鸦）' : ''}`,
                    lianliData: { title: page.title || '连理活页记', body: page.text || '含手绘涂鸦或便签，点开查看', doodleImg, date: page.date }
                });
                showMiniToast('活页卡片已发至单聊');
            }
            return;
        }
        if (t.closest('#ll-page-del')) {
            openDeletePageModal();
            return;
        }
        if (t.id === 'll-confirm-modal' || t.closest('#ll-cancel-del-page')) {
            closeDeletePageModal();
            return;
        }
        if (t.closest('#ll-confirm-del-page')) {
            closeDeletePageModal();
            if (state.diaries.length <= 1) state.diaries[0] = createBlankPage('self');
            else { state.diaries.splice(ui.pageIndex, 1); ui.pageIndex = Math.min(ui.pageIndex, state.diaries.length - 1); }
            await saveState();
            renderAll();
            showMiniToast('已撕掉该页');
            return;
        }

        // 生理期（自动同步角色记忆）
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
            await saveState(); renderAll(); showMiniToast('当月体感已同步角色记忆'); return;
        }

        // 纪念日（自动同步角色记忆）
        if (t.closest('#ll-btn-add-anni')) {
            const title = (document.getElementById('ll-anni-title-in')?.value || '').trim();
            const date = document.getElementById('ll-anni-date-in')?.value || formatYMD(new Date());
            const repeatYearly = Boolean(document.getElementById('ll-anni-repeat-in')?.checked);
            if (!title) { showMiniToast('请填写纪念日名称'); return; }
            state.anniversaries.unshift({ id: 'lla_' + Date.now(), title, date, repeatYearly });
            await saveState(); renderAll(); showMiniToast('已记入并同步角色记忆'); return;
        }
        const delAnni = t.closest('[data-ll-del-anni]');
        if (delAnni) {
            state.anniversaries = state.anniversaries.filter(a => a.id !== delAnni.getAttribute('data-ll-del-anni'));
            await saveState(); renderAll(); return;
        }

        // 游戏与五子棋结算弹窗
        const gOpen = t.closest('[data-ll-game-open]');
        if (gOpen) {
            ui.gameMode = gOpen.getAttribute('data-ll-game-open');
            if (ui.gameMode === 'gomoku' && ui.gomokuMoves.length === 0) {
                resetGomoku(true);
            }
            if (ui.gameMode === 'draw') { ui.drawStrokes = 0; ui.drawSnapshot = ''; ui.drawLastResult = null; }
            renderAll(); return;
        }
        if (t.closest('#ll-game-back-menu')) { ui.gameMode = 'menu'; ui.gomokuResultOpen = false; renderAll(); return; }
        if (t.closest('#ll-gomoku-reset')) { resetGomoku(true); renderAll(); return; }
        if (t.closest('#ll-gomoku-undo') && ui.gomokuMoves.length >= 2 && !ui.gomokuWinner && !ui.gomokuThinking) {
            for (let i = 0; i < 2; i++) {
                const m = ui.gomokuMoves.pop();
                if (m) ui.gomokuBoard[m.r][m.c] = 0;
            }
            ui.gomokuTurn = 1; renderAll(); return;
        }
        if (t.id === 'll-gomoku-result-modal' || t.closest('#ll-gomoku-modal-close')) {
            ui.gomokuResultOpen = false;
            renderGomokuResultModal(getUserInfo(), getPartnerInfo());
            return;
        }
        if (t.closest('#ll-gomoku-next-game')) {
            resetGomoku(true);
            renderAll();
            return;
        }
        if (t.closest('#ll-gomoku-clear-score')) {
            state.games.gomokuRound = { user: 0, partner: 0 };
            await saveState();
            resetGomoku(false);
            renderAll();
            showMiniToast('本轮战绩已清零重算');
            return;
        }
        if (t.closest('[data-ll-share-board]')) {
            shareGomokuBoardToChat();
            return;
        }

        // 你画我猜
        const dSub = t.closest('[data-ll-draw-sub]');
        if (dSub) { ui.drawSubMode = dSub.getAttribute('data-ll-draw-sub'); ui.drawStrokes = 0; ui.drawSnapshot = ''; renderAll(); return; }
        if (t.closest('#ll-draw-next-word')) {
            const pool = DRAW_WORDS.filter(x => x.word !== ui.drawTarget.word);
            ui.drawTarget = pool[Math.floor(Math.random() * pool.length)] || DRAW_WORDS[0];
            ui.drawStrokes = 0; ui.drawSnapshot = ''; ui.drawLastResult = null; renderAll(); return;
        }
        if (t.closest('#ll-draw-custom-word')) {
            const w = window.prompt('输入你想画的题目：', ui.drawTarget.word);
            if (w && w.trim()) { ui.drawTarget = { word: w.trim(), hint: '一个日常可见的事物' }; ui.drawStrokes = 0; ui.drawSnapshot = ''; ui.drawLastResult = null; renderAll(); }
            return;
        }
        const dCol = t.closest('[data-ll-draw-col]');
        if (dCol) {
            ui.drawColor = dCol.getAttribute('data-ll-draw-col');
            ui.drawEraser = false;
            overlayEl.querySelectorAll('[data-ll-draw-col]').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-ll-draw-col') === ui.drawColor);
            });
            document.getElementById('ll-draw-eraser')?.classList.remove('ll-btn-primary');
            return;
        }
        if (t.closest('#ll-draw-eraser')) {
            ui.drawEraser = !ui.drawEraser;
            document.getElementById('ll-draw-eraser')?.classList.toggle('ll-btn-primary', ui.drawEraser);
            overlayEl.querySelectorAll('[data-ll-draw-col]').forEach(btn => {
                btn.classList.toggle('active', !ui.drawEraser && btn.getAttribute('data-ll-draw-col') === ui.drawColor);
            });
            return;
        }
        if (t.closest('#ll-draw-clear')) { ui.drawStrokes = 0; ui.drawSnapshot = ''; ui.drawLastResult = null; renderAll(); return; }
        if (t.closest('#ll-draw-submit')) { await handleSubmitDrawing(); return; }
        if (t.closest('#ll-riddle-start')) { await handleStartAiRiddle(); return; }
        if (t.closest('#ll-riddle-check') && ui.aiRiddle) {
            const g = (document.getElementById('ll-riddle-guess-input')?.value || '').trim();
            if (!g) { showMiniToast('先输入你猜的词'); return; }
            ui.aiRiddle.userGuess = g;
            const hit = g.includes(ui.aiRiddle.word) || ui.aiRiddle.word.includes(g);
            ui.aiRiddle.feedback = hit
                ? `猜中了！谜底正是「${ui.aiRiddle.word}」。`
                : `差一点点，谜底共 ${ui.aiRiddle.word.length} 个字（点“换下一题”可换新词，揭晓：${ui.aiRiddle.word}）。`;
            renderAll(); return;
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
                ui.activeView = 'home'; ui.selectedInviteCharId = '';
                await saveState(); closeSettingsSheet(); renderAll(); showMiniToast('已解除连理');
            }
            return;
        }
    });

    overlayEl.addEventListener('input', (e) => {
        if (e.target.id === 'll-char-search-input') { ui.inviteSearch = e.target.value; renderCharFilterModal(); return; }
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
                await saveState(); closeSettingsSheet(); renderAll(); showMiniToast('背景墙已更换');
            } catch (err) {
                showMiniToast('图片读取失败');
            }
            e.target.value = '';
        }
        if (e.target.id === 'll-sticker-file-input' && e.target.files?.[0]) {
            try {
                const file = e.target.files[0];
                const src = await compressImageFile(file, 320, 0.86, true);
                if (!Array.isArray(state.customStickers)) state.customStickers = [];
                state.customStickers.unshift({
                    id: 'llcs_' + Date.now(),
                    name: (file.name || '贴纸').replace(/\.[^.]+$/, '').slice(0, 8),
                    src
                });
                await saveState();
                openStickerModal();
                showMiniToast('已存入你的贴纸库，点选即可贴上');
            } catch (err) {
                showMiniToast('贴纸读取失败');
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
            <div class="ll-chat-card" onclick="if(document.getElementById('view-chat-chamber')?.classList.contains('batch-mode')) return; event.stopPropagation(); window.openLianliSpace && window.openLianliSpace()">
                <div class="ll-chat-card-top"><span>连理 // ${escHtml(badge)}</span><span>${escHtml(d.date || '')}</span></div>
                <div class="ll-chat-card-title">${escHtml(d.title || badge)}</div>
                ${d.doodleImg ? `<img class="ll-chat-board-img" src="${escHtml(d.doodleImg)}" alt="活页涂鸦" />` : ''}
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
    BUS.registerMessageType('lianli_gomoku', {
        renderCard: (msg) => {
            const d = msg.lianliData || {};
            return `
                <div class="ll-chat-card" onclick="window.openLianliSpace && window.openLianliSpace()">
                    <div class="ll-chat-card-top"><span>连理 // 五子棋</span><span>${escHtml(d.date || '')}</span></div>
                    <div class="ll-chat-card-title">${escHtml(d.title || '五子棋复盘')}</div>
                    ${d.boardImg ? `<img class="ll-chat-board-img" src="${escHtml(d.boardImg)}" alt="棋盘" />` : ''}
                    <div class="ll-chat-card-body">${escHtml(d.body || msg.text || '')}</div>
                    <div class="ll-chat-card-foot"><span>进入棋局</span><span>→</span></div>
                </div>
            `;
        },
        previewText: (msg) => `[五子棋] ${msg.lianliData?.title || '棋盘分享'}`,
        toastText: (msg) => `分享了一盘五子棋：${msg.lianliData?.title || ''}`,
        quoteText: (msg) => `[五子棋棋盘] ${(msg.lianliData?.title || '')} ${(msg.lianliData?.body || '')}`
    });

    // 当月生理期 + 所有纪念日 + 最新活页 自动植入绑定角色的记忆上下文（仅限正式角色对话，严禁串入总结等工具请求）
    BUS.registerPromptHook(({ targetCharId, isGroup, sysText }) => {
        if (isGroup || !state.partnerId || targetCharId !== state.partnerId) return '';
        const sys = String(sysText || '');
        if (!sys.includes('[你正在扮演角色:') && !sys.includes('[线下剧情扮演角色：')) return '';
        return buildLianliMemoryInjection();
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
            np.title = '随笔一页'; np.text = body;
            state.diaries.unshift(np);
            await saveState();
            if (overlayEl.classList.contains('active')) renderAll();
        }
    });

    BUS.registerReplyTag(['LIANLI_NOTE', '连理便签'], {
        onParse(inner) {
            if (!inner) return null;
            return {
                type: 'lianli_diary',
                text: `[连理便签] ${inner}`,
                lianliData: { title: '活页便签', body: inner, date: formatYMD(new Date()) }
            };
        },
        async onDeliver(burst, charId) {
            if (!state.partnerId || charId !== state.partnerId) return;
            const noteText = burst.lianliData?.body || burst.text || '';
            if (!noteText) return;
            if (!Array.isArray(state.diaries) || state.diaries.length === 0) {
                state.diaries = [createBlankPage('self')];
            }
            // 优先贴在您最新写的那一页，若暂无则贴在最新一页
            const targetPage = state.diaries.find(p => p && p.author === 'self') || state.diaries[0];
            if (!Array.isArray(targetPage.notes)) targetPage.notes = [];
            targetPage.notes.push({
                id: 'lln_' + Date.now(),
                author: 'partner',
                text: noteText,
                x: 42 + Math.floor(Math.random() * 18),
                y: 44 + Math.floor(Math.random() * 24),
                tone: 'blush',
                rot: (Math.random() * 4 - 2).toFixed(1)
            });
            await saveState();
            if (overlayEl.classList.contains('active')) renderAll();
        }
    });

    BUS.registerReplyTag(['LIANLI_VOICE', '连理语音'], {
        onParse(inner) {
            if (!inner) return null;
            return {
                type: 'lianli_diary',
                text: `[连理语音] ${inner}`,
                lianliData: { title: '活页语音留言', body: inner, date: formatYMD(new Date()) }
            };
        },
        async onDeliver(burst, charId) {
            if (!state.partnerId || charId !== state.partnerId) return;
            const txt = burst.lianliData?.body || burst.text || '';
            if (!txt) return;
            if (!Array.isArray(state.diaries) || state.diaries.length === 0) state.diaries = [createBlankPage('self')];
            const targetPage = state.diaries.find(p => p && p.author === 'self') || state.diaries[0];
            if (!Array.isArray(targetPage.voices)) targetPage.voices = [];
            targetPage.voices.push({
                id: 'llv_' + Date.now(),
                author: 'partner',
                text: txt,
                audioUrl: '',
                duration: Math.max(3, Math.min(28, Math.round(txt.length / 3.6))),
                date: formatYMD(new Date())
            });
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
        ui.gomokuResultOpen = false;
        renderAll();
        overlayEl.classList.add('active');
        overlayEl.setAttribute('aria-hidden', 'false');
        CORE.setDockVisible(false);
    }

    function closeLianliSpace() {
        if (activeAudioPlayer) { try { activeAudioPlayer.pause(); } catch (e) {} activeAudioPlayer = null; }
        clearTimeout(activeVoiceTimer);
        ui.playingVoiceId = '';
        overlayEl.classList.remove('active');
        overlayEl.setAttribute('aria-hidden', 'true');
        closeSettingsSheet();
        closeStickerModal();
        closeVoiceModal();
        closeDeletePageModal();

        // 若是从单聊/群聊等全屏页面进入，关闭连理时不把主底栏露出来挡住输入框
        const hasOtherFullView = Boolean(document.querySelector(
            '#view-chat-chamber.active, #view-group-chamber.active, #view-story-chamber.active, ' +
            '#view-acoustics.active, #view-reading.active, #yw-reader-view.active, ' +
            '#view-forum.active, #view-market.active, #view-worldbook.active, [id^="view-subpage-"].active'
        ));
        if (!hasOtherFullView) {
            CORE.setDockVisible(true);
        }
    }

    window.openLianliSpace = openLianliSpace;
    window.closeLianliSpace = closeLianliSpace;

    // 直接接管 2D 功能页的「连理」入口，不再弹出占位提示
    if (typeof window.open2DFeatureApp === 'function' && !window.open2DFeatureApp.__withLianli) {
        const _origOpen2DFeatureApp = window.open2DFeatureApp;
        window.open2DFeatureApp = function(type) {
            if (type === 'space') {
                openLianliSpace();
                return;
            }
            return _origOpen2DFeatureApp.apply(this, arguments);
        };
        window.open2DFeatureApp.__withLianli = true;
    }

    new MutationObserver(() => {
        if (overlayEl.classList.contains('active')) renderAll();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui-theme'] });

    // 仅响应明确标记的入口或功能页（#view-features）内入口，绝不误劫持日志、记忆库、世界书等按钮
    document.addEventListener('click', (e) => {
        if (e.target.closest(`#${OVERLAY_ID}`)) return;
        const explicitTrigger = e.target.closest('[data-lianli-open]');
        if (explicitTrigger) {
            e.preventDefault();
            e.stopPropagation();
            openLianliSpace();
            return;
        }
        const inFeaturesView = e.target.closest('#view-features');
        if (!inFeaturesView) return;
        const trigger = e.target.closest('.app-tile, .hub-card, .app-card, .chamber-nav-item, .room-action-btn, button, [onclick]');
        if (!trigger) return;
        const txt = (trigger.innerText || trigger.textContent || '').trim();
        if (txt.length <= 20 && /连理/.test(txt)) {
            e.preventDefault();
            e.stopPropagation();
            openLianliSpace();
        }
    }, true);

    loadState();
})();
