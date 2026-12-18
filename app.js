/**
 * EasyLearn — Apple-Style Interactive Vocabulary, AI Image Extraction & Study Trainer
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'easylearn_words_v2';
    const SETTINGS_KEY = 'easylearn_settings_v2';
    const STREAK_KEY = 'easylearn_streak_data';
    const PAGE_SIZE = 30;
    const RING_CIRC = 2 * Math.PI * 9;

    const SVG = {
        speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
        volOn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
        volOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>',
        starOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        starOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
        trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>'
    };

    function createDefaultSeedWords(dateStr) {
        const now = Date.now();
        return [
            {
                id: 'seed-1',
                section: 'Kirish',
                word: 'Spend',
                translation: 'sarflamoq',
                phonetic: '/spend/',
                synonyms: 'expend',
                example: 'You should {spend} twenty minutes on this task.',
                exampleTrans: 'Ushbu topshiriqqa yigirma daqiqa sarflashingiz kerak.',
                favorite: false,
                mastery: 0,
                reviewCount: 0,
                dateStr,
                createdAt: now - 1000
            },
            {
                id: 'seed-2',
                section: 'Kirish',
                word: 'Perseverance',
                translation: "qat'iyat, matonat",
                phonetic: '/ˌpɜː.sɪˈvɪə.rəns/',
                synonyms: 'persistence, endurance',
                example: 'Success requires {perseverance} and daily practice.',
                exampleTrans: "Muvaffaqiyat qat'iyat va kunlik mashqni talab qiladi.",
                favorite: true,
                mastery: 2,
                reviewCount: 3,
                dateStr,
                createdAt: now - 2000
            },
            {
                id: 'seed-3',
                section: 'Kirish',
                word: 'Opportunity',
                translation: 'imkoniyat, qulay fursat',
                phonetic: '/ˌɒp.əˈtjuː.nə.ti/',
                synonyms: 'chance, prospect',
                example: 'Every morning brings a new {opportunity} to learn.',
                exampleTrans: "Har tong o'rganish uchun yangi imkoniyat olib keladi.",
                favorite: false,
                mastery: 1,
                reviewCount: 1,
                dateStr,
                createdAt: now - 3000
            },
            {
                id: 'seed-4',
                section: 'Kirish',
                word: 'Accurate',
                translation: "aniq, to'g'ri",
                phonetic: '/ˈæk.jə.rət/',
                synonyms: 'precise, exact',
                example: 'Please provide an {accurate} translation of the sentence.',
                exampleTrans: "Iltimos, gapning aniq tarjimasini bering.",
                favorite: false,
                mastery: 0,
                reviewCount: 0,
                dateStr,
                createdAt: now - 4000
            },
            {
                id: 'seed-5',
                section: 'Kirish',
                word: 'Consistent',
                translation: 'muntazam, barqaror',
                phonetic: '/kənˈsɪs.tənt/',
                synonyms: 'steady, reliable',
                example: '{Consistent} effort leads to genuine fluency.',
                exampleTrans: 'Muntazam harakat haqiqiy ravon nutqqa olib keladi.',
                favorite: false,
                mastery: 2,
                reviewCount: 2,
                dateStr,
                createdAt: now - 5000
            },
            {
                id: 'seed-6',
                section: 'Kirish',
                word: 'Comprehend',
                translation: 'tushunmoq, anglamoq',
                phonetic: '/ˌkɒm.prɪˈhend/',
                synonyms: 'understand, grasp',
                example: 'It takes patience to {comprehend} complex ideas.',
                exampleTrans: "Murakkab g'oyalarni tushunish uchun sabr kerak.",
                favorite: false,
                mastery: 1,
                reviewCount: 1,
                dateStr,
                createdAt: now - 6000
            }
        ];
    }

    class EasyLearnApp {
        constructor() {
            this.settings = this.loadSettings();
            this.words = this.loadWords();

            this.gemini = new window.EasyLearnAI.GeminiService(() => this.settings);
            this.audio = new window.EasyLearnAI.SoundEngine(this.gemini, () => this.settings);

            this.currentView = 'vocabulary';
            this.selectedDateFilter = 'all';
            this.activeStudyDate = 'all';
            this.dictFilter = 'all';
            this.dictLimit = PAGE_SIZE;

            this.aiExtractMode = 'smart';
            this.aiAbortController = null;
            this.aiReviewDraft = [];
            this.aiReviewPreviews = [];
            this.pendingConfirmCallback = null;
            this.lastDeletedWord = null;
            this.lastSwipeTs = 0;
            this.confettiFrame = null;

            // Study mode states
            this.fcState = { filter: 'all', dir: 'en-uz', deck: [], idx: 0, flipped: false, hint: false, done: false };
            this.quizState = { mode: 'en-uz', count: 10, items: [], idx: 0, score: 0, streak: 0, bestRun: 0, answered: false, picked: -1, misses: [] };
            this.fillState = { mode: 'choice', count: 10, items: [], idx: 0, score: 0, answered: false, correct: false, userVal: '', hintLevel: 0, misses: [] };
            this.writingState = { items: [], idx: 0, hintCount: 0, answered: false, correct: false, userVal: '' };
            this.matchState = { mode: 'uz', left: [], right: [], selLeft: null, selRight: null, matched: new Set(), moves: 0, seconds: 0, locked: false, timer: null };

            this.initDOM();
            this.bindEvents();
            this.applyHeaderControls();
            this.populateAllDateSelectors();
            this.renderVocabulary();

            if (window.EasyLearnCompetition && window.EasyLearnCompetition.CompetitionManager) {
                this.competition = new window.EasyLearnCompetition.CompetitionManager(this);
                this.competition.start();
            } else {
                this.competition = null;
            }
        }

        // =====================================================================
        // STORAGE & SETTINGS
        // =====================================================================
        getLocalDateStr(dateOrTs) {
            let d = !dateOrTs ? new Date() : new Date(dateOrTs);
            if (isNaN(d.getTime())) d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }

        defaultSettings() {
            return {
                soundEnabled: true,
                autoSpeakFlashcards: false,
                speechRate: 0.9,
                voiceName: '',
                voicePrefsV2: true,
                geminiModel: window.EasyLearnAI.DEFAULT_TEXT_MODEL,
                geminiApiKey: '',
                proxyMigrated: true,
                dailyGoal: 20,
                dailyDate: this.getLocalDateStr(),
                dailyDone: [],
                bestStreak: 0,
                bestMatchSec: null,
                showUzSent: true
            };
        }

        loadSettings() {
            const def = this.defaultSettings();
            try {
                const raw = localStorage.getItem(SETTINGS_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    const merged = Object.assign(def, parsed || {});
                    let shouldPersist = false;
                    // One-time upgrade to new 0.9x natural default speed + voice selector
                    if (!parsed || !parsed.voicePrefsV2) {
                        const oldRate = Number(merged.speechRate);
                        merged.speechRate = (oldRate && oldRate < 0.85) ? 0.7 : 0.9;
                        merged.voiceName = typeof merged.voiceName === 'string' ? merged.voiceName : '';
                        merged.voicePrefsV2 = true;
                        shouldPersist = true;
                    } else {
                        const rate = Number(merged.speechRate);
                        merged.speechRate = rate <= 0.78 ? 0.7 : rate < 0.95 ? 0.9 : 1;
                        if (typeof merged.voiceName !== 'string') merged.voiceName = '';
                    }
                    if (!Array.isArray(merged.dailyDone)) merged.dailyDone = [];
                    if (merged.dailyDate !== this.getLocalDateStr()) {
                        merged.dailyDate = this.getLocalDateStr();
                        merged.dailyDone = [];
                    }
                    if (![10, 20, 30, 50, 100].includes(Number(merged.dailyGoal))) merged.dailyGoal = 20;
                    if (!parsed || !parsed.proxyMigrated) {
                        merged.geminiApiKey = '';
                        merged.proxyMigrated = true;
                        shouldPersist = true;
                    }
                    if (shouldPersist) {
                        try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)); } catch (_) { }
                    }
                    if (!merged.geminiModel || /gemini-(1\.5|2\.0|2\.5)/i.test(merged.geminiModel)) {
                        merged.geminiModel = window.EasyLearnAI.DEFAULT_TEXT_MODEL;
                    }
                    return merged;
                }
            } catch (e) { }
            return def;
        }

        saveSettings() {
            try {
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
            } catch (e) { }
        }

        loadWords() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw !== null) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) {
                        const now = Date.now();
                        return parsed.map((item, idx) => {
                            const createdAt = item.createdAt || (now - (idx + 1) * 3600000);
                            return {
                                id: item.id || ('w-' + createdAt + '-' + idx),
                                word: String(item.word || '').trim(),
                                translation: String(item.translation || '').trim(),
                                phonetic: String(item.phonetic || '').trim(),
                                synonyms: String(item.synonyms || '').trim(),
                                example: String(item.example || '').trim(),
                                exampleTrans: String(item.exampleTrans || '').trim(),
                                section: String(item.section || '').trim(),
                                favorite: Boolean(item.favorite),
                                mastery: typeof item.mastery === 'number' ? item.mastery : 0,
                                reviewCount: item.reviewCount || 0,
                                dateStr: item.dateStr || this.getLocalDateStr(createdAt),
                                createdAt
                            };
                        }).filter(w => w.word && w.translation);
                    }
                }
            } catch (e) { }
            const seeded = createDefaultSeedWords(this.getLocalDateStr());
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded)); } catch (e) { }
            return seeded;
        }

        saveWords() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(this.words));
            } catch (e) { }
            this.updateGlobalStats();
            this.populateAllDateSelectors();
        }

        loadStreakData() {
            const today = this.getLocalDateStr();
            try {
                const raw = localStorage.getItem(STREAK_KEY);
                if (raw) {
                    const p = JSON.parse(raw);
                    if (p.lastDate !== today) {
                        const yest = this.getLocalDateStr(Date.now() - 86400000);
                        return { streak: p.lastDate === yest ? (p.streak || 1) : 1, lastDate: p.lastDate, todayLearnedCount: 0 };
                    }
                    return p;
                }
            } catch (e) { }
            return { streak: 1, lastDate: today, todayLearnedCount: 0 };
        }

        recordPractice(item) {
            const today = this.getLocalDateStr();
            if (this.settings.dailyDate !== today) {
                this.settings.dailyDate = today;
                this.settings.dailyDone = [];
            }
            const key = item ? item.id : ('act-' + Date.now());
            if (!this.settings.dailyDone.includes(key)) {
                const wasMet = this.settings.dailyDone.length >= this.settings.dailyGoal;
                this.settings.dailyDone.push(key);
                if (!wasMet && this.settings.dailyDone.length >= this.settings.dailyGoal) {
                    this.showToast("Tabriklaymiz! Kunlik maqsad bajarildi!");
                    this.audio.sfx('win');
                    this.fireConfetti();
                }
            }
            this.saveSettings();

            // Update day streak
            const streakData = this.loadStreakData();
            const yest = this.getLocalDateStr(Date.now() - 86400000);
            if (streakData.lastDate === today) {
                streakData.todayLearnedCount = this.settings.dailyDone.length;
            } else if (streakData.lastDate === yest) {
                streakData.streak = (streakData.streak || 1) + 1;
                streakData.lastDate = today;
                streakData.todayLearnedCount = this.settings.dailyDone.length;
            } else {
                streakData.streak = 1;
                streakData.lastDate = today;
                streakData.todayLearnedCount = this.settings.dailyDone.length;
            }
            try { localStorage.setItem(STREAK_KEY, JSON.stringify(streakData)); } catch (e) { }
            this.updateGlobalStats();
        }

        maybeAwardGoalXp() {
            if (!this.competition) return;
            const goal = Number(this.settings.dailyGoal || 20);
            if (goal > 0 && this.settings.dailyDone.length >= goal) {
                this.competition.recordExercise('goal', null, { immediate: true });
            }
        }

        // =====================================================================
        // TEXT, HIGHLIGHT & SENTENCE HELPERS
        // =====================================================================
        esc(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        plainEn(sentence) {
            return String(sentence || '').replace(/\{([^}]+)\}/g, '$1').trim();
        }

        normText(s) {
            return String(s || '')
                .toLowerCase()
                .replace(/[’`]/g, "'")
                .replace(/[^a-z0-9'\-\s]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
        }

        getPrimarySynonym(item) {
            if (!item || !item.synonyms) return '';
            const first = item.synonyms.split(',')[0];
            return first ? first.trim() : '';
        }

        getStatusKey(item) {
            if (!item) return 'new';
            if (item.mastery === 2) return 'mastered';
            if (item.mastery === 1) return 'learning';
            return 'new';
        }

        statusLabel(key) {
            return key === 'mastered' ? 'Yodlangan' : key === 'learning' ? "O'rganilmoqda" : 'Yangi';
        }

        /**
         * Ensures a sentence has {target} markup (either explicit or auto-detected from item.word).
         */
        ensureBracedSentence(sentence, word) {
            const s = String(sentence || '').trim();
            if (!s) return '';
            if (/\{[^}]+\}/.test(s)) return s;
            const w = String(word || '').trim();
            if (!w) return s;

            const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            // Exact or simple inflected form
            const exactRe = new RegExp(`\\b(${escaped}(?:s|es|ed|ing|d|er|est)?)\\b`, 'i');
            if (exactRe.test(s)) return s.replace(exactRe, '{$1}');

            // Stem match for words ending in e or y (e.g. hurry -> hurried, make -> making)
            if (w.length >= 4 && !w.includes(' ')) {
                const stem = w.replace(/(e|y)$/i, '');
                const escStem = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const stemRe = new RegExp(`\\b(${escStem}[a-z]{0,5})\\b`, 'i');
                if (stemRe.test(s)) return s.replace(stemRe, '{$1}');
            }
            return s;
        }

        extractTarget(item) {
            const braced = this.ensureBracedSentence(item.example, item.word);
            const m = braced.match(/\{([^}]+)\}/);
            return m ? m[1] : item.word;
        }

        formatHighlightedSentence(item) {
            const braced = this.ensureBracedSentence(item.example, item.word);
            return this.esc(braced).replace(/\{([^}]+)\}/g, '<mark class="hl">$1</mark>');
        }

        canUseForFill(item) {
            if (!item || !item.example || !item.example.trim()) return false;
            const braced = this.ensureBracedSentence(item.example, item.word);
            return /\{[^}]+\}/.test(braced);
        }

        shuffle(arr) {
            const a = arr.slice();
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }

        formatSecs(s) {
            const m = Math.floor(s / 60);
            const r = s % 60;
            return `${m}:${String(r).padStart(2, '0')}`;
        }

        getDateInfo(dateStr) {
            const today = this.getLocalDateStr();
            const yest = this.getLocalDateStr(Date.now() - 86400000);
            if (dateStr === today) return { label: 'Bugun', short: 'Bugun' };
            if (dateStr === yest) return { label: 'Kecha', short: 'Kecha' };
            const parts = String(dateStr || '').split('-');
            if (parts.length === 3) {
                const months = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'];
                const shortM = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
                const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
                const d = parseInt(parts[2], 10);
                return { label: `${d}-${months[mIdx]}`, short: `${d}-${shortM[mIdx]}` };
            }
            return { label: dateStr || 'Boshqa', short: dateStr || 'Lug\'at' };
        }

        // =====================================================================
        // DOM REFERENCES
        // =====================================================================
        initDOM() {
            this.navTabs = document.querySelectorAll('.nav-tab');
            this.bottomNavItems = document.querySelectorAll('.bottom-nav-item');
            this.viewSections = document.querySelectorAll('.view-section');

            // Topbar
            this.rateBtn = document.getElementById('rateBtn');
            this.muteBtn = document.getElementById('muteBtn');
            this.goalBtn = document.getElementById('goalBtn');
            this.goalText = document.getElementById('goalText');
            this.goalRingFill = document.getElementById('goalRingFill');

            // Upload Studio
            this.imageDropzone = document.getElementById('imageDropzone');
            this.uploadDropArea = document.getElementById('uploadDropArea');
            this.aiImageInput = document.getElementById('aiImageInput');
            this.aiCameraInput = document.getElementById('aiCameraInput');
            this.btnPickImage = document.getElementById('btnPickImage');
            this.btnCameraCapture = document.getElementById('btnCameraCapture');
            this.btnHomeBulkImport = document.getElementById('btnHomeBulkImport');
            this.uploadLoadingOverlay = document.getElementById('uploadLoadingOverlay');
            this.uploadPreviewStrip = document.getElementById('uploadPreviewStrip');
            this.uploadLoadingTitle = document.getElementById('uploadLoadingTitle');
            this.uploadLoadingSub = document.getElementById('uploadLoadingSub');
            this.btnCancelImageAI = document.getElementById('btnCancelImageAI');

            // Toolbar
            this.searchInput = document.getElementById('searchInput');
            this.clearSearchBtn = document.getElementById('clearSearchBtn');
            this.dateFilter = document.getElementById('dateFilter');
            this.customDateFilterInput = document.getElementById('customDateFilterInput');
            this.sortOrder = document.getElementById('sortOrder');
            this.copyListBtn = document.getElementById('copyListBtn');
            this.toggleUzSent = document.getElementById('toggleUzSent');
            this.btnBatchFillExamples = document.getElementById('btnBatchFillExamples');
            this.batchFillLabel = document.getElementById('batchFillLabel');

            this.wordsGrid = document.getElementById('wordsGrid');
            this.loadMoreWrap = document.getElementById('loadMoreWrap');
            this.emptyVocabState = document.getElementById('emptyVocabState');

            // Study day selects
            this.studyDaySelects = [
                document.getElementById('flashcardDaySelect'),
                document.getElementById('quizDaySelect'),
                document.getElementById('fillDaySelect'),
                document.getElementById('writingDaySelect'),
                document.getElementById('matchingDaySelect')
            ];

            // Modals
            this.aiReviewModal = document.getElementById('aiReviewModal');
            this.wordModal = document.getElementById('wordModal');
            this.goalModal = document.getElementById('goalModal');
            this.packsModal = document.getElementById('packsModal');
            this.bulkModal = document.getElementById('bulkModal');
            this.exportImportModal = document.getElementById('exportImportModal');
            this.confirmModal = document.getElementById('confirmModal');
            this.mobileMoreModal = document.getElementById('mobileMoreModal');

            this.toggleUzSent.checked = this.settings.showUzSent !== false;
        }

        // =====================================================================
        // EVENTS
        // =====================================================================
        bindEvents() {
            this.navTabs.forEach(tab => {
                tab.addEventListener('click', () => this.switchView(tab.dataset.view));
            });
            this.bottomNavItems.forEach(item => {
                item.addEventListener('click', () => {
                    this.haptic(8);
                    if (item.dataset.view === 'more') {
                        this.audio.sfx('tap');
                        this.mobileMoreModal.classList.remove('hidden');
                    } else {
                        this.switchView(item.dataset.view);
                    }
                });
            });

            document.getElementById('btnCloseMobileMore').addEventListener('click', () => {
                this.mobileMoreModal.classList.add('hidden');
            });
            this.mobileMoreModal.addEventListener('click', (e) => {
                const viewTile = e.target.closest('[data-more-view]');
                if (viewTile) {
                    this.haptic(8);
                    this.mobileMoreModal.classList.add('hidden');
                    this.switchView(viewTile.dataset.moreView);
                    return;
                }
                const actTile = e.target.closest('[data-more-act]');
                if (actTile) {
                    this.haptic(8);
                    this.mobileMoreModal.classList.add('hidden');
                    const act = actTile.dataset.moreAct;
                    if (act === 'add') this.openWordModal();
                    else if (act === 'packs') this.openPacksModal();
                    else if (act === 'bulk') this.openBulkModal();
                    else if (act === 'backup') this.exportImportModal.classList.remove('hidden');
                }
            });

            // Header audio/voice controls
            this.rateBtn.addEventListener('click', () => {
                const next = this.settings.speechRate === 0.9 ? 0.7 : this.settings.speechRate === 0.7 ? 1 : 0.9;
                this.setSpeechRate(next, true);
                this.audio.sfx('tap');
            });

            this.muteBtn.addEventListener('click', () => {
                this.settings.soundEnabled = !this.settings.soundEnabled;
                this.saveSettings();
                this.applyHeaderControls();
                if (this.settings.soundEnabled) this.audio.sfx('flip');
                this.showToast(this.settings.soundEnabled ? 'Ovoz effektlari yoqildi' : "Ovoz effektlari o'chirildi");
            });

            this.goalBtn.addEventListener('click', () => this.openGoalModal());

            // Upload Studio events
            this.btnPickImage.addEventListener('click', (e) => {
                e.stopPropagation();
                this.aiImageInput.click();
            });
            this.btnCameraCapture.addEventListener('click', (e) => {
                e.stopPropagation();
                this.aiCameraInput.click();
            });
            if (this.btnHomeBulkImport) {
                this.btnHomeBulkImport.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.openBulkModal();
                });
            }
            this.uploadDropArea.addEventListener('click', () => this.aiImageInput.click());

            this.aiImageInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length) this.handleImageFiles(e.target.files);
                e.target.value = '';
            });
            this.aiCameraInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length) this.handleImageFiles(e.target.files);
                e.target.value = '';
            });

            ['dragenter', 'dragover'].forEach(evt => {
                this.imageDropzone.addEventListener(evt, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.imageDropzone.classList.add('drag-over');
                });
            });
            ['dragleave', 'drop'].forEach(evt => {
                this.imageDropzone.addEventListener(evt, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.imageDropzone.classList.remove('drag-over');
                });
            });
            this.imageDropzone.addEventListener('drop', (e) => {
                const files = Array.from(e.dataTransfer.files || []).filter(f => f.type.startsWith('image/'));
                if (files.length) this.handleImageFiles(files);
                else this.showToast("Iltimos, faqat rasm faylini tashlang.");
            });

            // Clipboard image paste (Ctrl+V) anywhere on home page
            document.addEventListener('paste', (e) => {
                if (this.currentView !== 'vocabulary') return;
                if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
                const items = (e.clipboardData && e.clipboardData.items) || [];
                const imgFiles = [];
                for (const it of items) {
                    if (it.type && it.type.startsWith('image/')) {
                        const file = it.getAsFile();
                        if (file) imgFiles.push(file);
                    }
                }
                if (imgFiles.length) {
                    e.preventDefault();
                    this.handleImageFiles(imgFiles);
                }
            });

            this.btnCancelImageAI.addEventListener('click', () => {
                if (this.aiAbortController) this.aiAbortController.abort();
                this.setUploadLoading(false);
                this.showToast("Rasm tahlili bekor qilindi.");
            });

            // Tools inside settings modal
            document.getElementById('btnOpenPacksToolbar').addEventListener('click', () => {
                this.goalModal.classList.add('hidden');
                this.openPacksModal();
            });
            document.getElementById('btnOpenBulkModal').addEventListener('click', () => {
                this.goalModal.classList.add('hidden');
                this.openBulkModal();
            });
            document.getElementById('btnOpenAddModal').addEventListener('click', () => {
                this.goalModal.classList.add('hidden');
                this.openWordModal();
            });
            document.getElementById('btnExportImportModal').addEventListener('click', () => {
                this.goalModal.classList.add('hidden');
                this.exportImportModal.classList.remove('hidden');
            });

            // Empty state buttons
            document.getElementById('emptyUploadBtn').addEventListener('click', () => this.aiImageInput.click());
            document.getElementById('emptyPacksBtn').addEventListener('click', () => this.openPacksModal());
            document.getElementById('clearFiltersBtn').addEventListener('click', () => this.resetDictFilters());

            // Toolbar events
            this.searchInput.addEventListener('input', () => {
                this.dictLimit = PAGE_SIZE;
                this.clearSearchBtn.classList.toggle('visible', this.searchInput.value.length > 0);
                this.renderVocabulary();
            });
            this.clearSearchBtn.addEventListener('click', () => {
                this.searchInput.value = '';
                this.clearSearchBtn.classList.remove('visible');
                this.dictLimit = PAGE_SIZE;
                this.renderVocabulary();
                this.searchInput.focus();
            });
            this.dateFilter.addEventListener('change', (e) => {
                const val = e.target.value;
                if (val === 'custom') {
                    this.customDateFilterInput.classList.remove('hidden');
                    this.customDateFilterInput.value = this.getLocalDateStr();
                    this.selectedDateFilter = this.customDateFilterInput.value;
                } else {
                    this.customDateFilterInput.classList.add('hidden');
                    this.selectedDateFilter = val;
                }
                this.dictLimit = PAGE_SIZE;
                this.renderVocabulary();
            });
            this.customDateFilterInput.addEventListener('change', (e) => {
                this.selectedDateFilter = e.target.value || 'all';
                this.dictLimit = PAGE_SIZE;
                this.renderVocabulary();
            });
            this.sortOrder.addEventListener('change', () => {
                this.dictLimit = PAGE_SIZE;
                this.renderVocabulary();
            });
            this.copyListBtn.addEventListener('click', () => this.copyFilteredList());

            this.toggleUzSent.addEventListener('change', (e) => {
                this.settings.showUzSent = e.target.checked;
                this.saveSettings();
                this.renderVocabulary();
            });

            this.btnBatchFillExamples.addEventListener('click', () => this.handleBatchEnrichExamples());

            // Delegated Word Grid events
            this.wordsGrid.addEventListener('click', (e) => {
                const studyBtn = e.target.closest('[data-study-date]');
                if (studyBtn) {
                    const d = studyBtn.dataset.studyDate;
                    this.activeStudyDate = d;
                    this.syncStudyDaySelectors(d);
                    this.switchView('flashcards');
                    this.showToast(`"${this.getDateInfo(d).label}" so'zlari yuklandi.`);
                    return;
                }
                const actBtn = e.target.closest('[data-act]');
                if (!actBtn) return;
                const id = actBtn.dataset.id;
                const item = this.words.find(w => w.id === id);
                if (!item) return;
                const act = actBtn.dataset.act;
                if (act === 'speak-word') this.audio.speak(item.word, actBtn);
                else if (act === 'speak-sent') this.audio.speak(this.plainEn(item.example), actBtn);
                else if (act === 'fav') this.toggleFavorite(item);
                else if (act === 'status') this.cycleStatus(item);
                else if (act === 'edit') this.openWordModal(item);
                else if (act === 'delete') this.confirmDeleteWord(item);
                else if (act === 'gen-example') this.generateSingleExample(item, actBtn);
            });

            this.loadMoreWrap.addEventListener('click', (e) => {
                if (e.target.closest('#showMoreBtn')) {
                    this.dictLimit += PAGE_SIZE;
                    this.renderVocabulary();
                } else if (e.target.closest('#showAllBtn')) {
                    this.dictLimit = this.words.length;
                    this.renderVocabulary();
                }
            });

            // Sync Study Day selectors
            this.studyDaySelects.forEach(sel => {
                if (!sel) return;
                sel.addEventListener('change', (e) => {
                    this.activeStudyDate = e.target.value;
                    this.syncStudyDaySelectors(this.activeStudyDate);
                    if (this.currentView === 'flashcards') this.initFlashcards(false);
                    else if (this.currentView === 'quiz') this.initQuiz();
                    else if (this.currentView === 'fill') this.initFill();
                    else if (this.currentView === 'writing') this.initWriting();
                    else if (this.currentView === 'matching') this.initMatch();
                });
            });

            // Flashcard controls
            document.getElementById('fcDirGroup').addEventListener('click', (e) => {
                const b = e.target.closest('.seg-btn');
                if (!b) return;
                this.fcState.dir = b.dataset.dir;
                this.fcState.flipped = false;
                document.querySelectorAll('#fcDirGroup .seg-btn').forEach(x => x.classList.toggle('active', x === b));
                this.audio.sfx('tap');
                this.renderFlashcard();
            });
            document.getElementById('btnAutoSpeakFlashcards').addEventListener('click', () => {
                this.settings.autoSpeakFlashcards = !this.settings.autoSpeakFlashcards;
                this.saveSettings();
                this.applyHeaderControls();
                this.audio.sfx('tap');
                this.showToast(this.settings.autoSpeakFlashcards ? 'Avto-talaffuz yoqildi' : "Avto-talaffuz o'chirildi");
            });
            document.getElementById('fcShuffleBtn').addEventListener('click', () => {
                this.initFlashcards(true);
                this.audio.sfx('flip');
                this.showToast('Kartochkalar aralashtirildi.');
            });

            document.getElementById('fcBody').addEventListener('click', (e) => {
                if (e.target.closest('#fcResetAllBtn')) {
                    this.activeStudyDate = 'all';
                    this.syncStudyDaySelectors('all');
                    this.initFlashcards(false);
                    return;
                }
                if (e.target.closest('#fcAgainBtn')) { this.initFlashcards(false); return; }
                if (e.target.closest('#fcAgainShuffleBtn')) { this.initFlashcards(true); return; }
                if (e.target.closest('#fcPrevBtn')) { this.stepFlashcard(-1); return; }
                if (e.target.closest('#fcNextBtn')) { this.stepFlashcard(1); return; }

                const actBtn = e.target.closest('[data-fc-act]');
                if (actBtn) {
                    const item = this.fcState.deck[this.fcState.idx];
                    if (!item) return;
                    const act = actBtn.dataset.fcAct;
                    if (act === 'speak-word') this.audio.speak(item.word, actBtn);
                    else if (act === 'speak-sent') this.audio.speak(this.plainEn(item.example), actBtn);
                    else if (act === 'fav') { this.toggleFavorite(item); this.renderFlashcard(); }
                    else if (act === 'hint') { this.fcState.hint = true; this.audio.sfx('flip'); this.renderFlashcard(); }
                    else if (act === 'status') { this.cycleStatus(item); this.renderFlashcard(); }
                    return;
                }

                if (e.target.closest('#fcCard')) {
                    this.toggleFlipFlashcard();
                }
            });

            // Quiz controls
            document.getElementById('quizModeGroup').addEventListener('click', (e) => {
                const b = e.target.closest('.seg-btn');
                if (!b) return;
                this.quizState.mode = b.dataset.mode;
                document.querySelectorAll('#quizModeGroup .seg-btn').forEach(x => x.classList.toggle('active', x === b));
                this.audio.sfx('tap');
                this.initQuiz();
            });
            document.getElementById('quizCount').addEventListener('change', (e) => {
                this.quizState.count = Number(e.target.value);
                this.initQuiz();
            });
            document.getElementById('quizRestartBtn').addEventListener('click', () => this.initQuiz());
            document.getElementById('quizBody').addEventListener('click', (e) => {
                const opt = e.target.closest('[data-quiz-opt]');
                if (opt) { this.answerQuiz(Number(opt.dataset.quizOpt)); return; }
                if (e.target.closest('#quizNextBtn')) { this.nextQuiz(); return; }
                if (e.target.closest('#quizSpeakBtn')) {
                    const q = this.quizState.items[this.quizState.idx];
                    if (q) this.audio.speak(q.wordObj.word, e.target.closest('#quizSpeakBtn'));
                    return;
                }
                if (e.target.closest('#quizSpeakSentBtn')) {
                    const q = this.quizState.items[this.quizState.idx];
                    if (q) this.audio.speak(this.plainEn(q.wordObj.example), e.target.closest('#quizSpeakSentBtn'));
                    return;
                }
                if (e.target.closest('#quizRetryMissBtn')) { this.initQuiz(this.quizState.misses); return; }
                if (e.target.closest('#quizNewRoundBtn')) { this.initQuiz(); return; }
                const sp = e.target.closest('[data-speak-word]');
                if (sp) this.audio.speak(sp.dataset.speakWord, sp);
            });

            // Fill-in-the-Blank controls
            document.getElementById('fillModeGroup').addEventListener('click', (e) => {
                const b = e.target.closest('.seg-btn');
                if (!b) return;
                this.fillState.mode = b.dataset.mode;
                document.querySelectorAll('#fillModeGroup .seg-btn').forEach(x => x.classList.toggle('active', x === b));
                this.audio.sfx('tap');
                this.initFill();
            });
            document.getElementById('fillCount').addEventListener('change', (e) => {
                this.fillState.count = Number(e.target.value);
                this.initFill();
            });
            document.getElementById('fillRestartBtn').addEventListener('click', () => this.initFill());
            document.getElementById('fillBody').addEventListener('click', (e) => {
                const opt = e.target.closest('[data-fill-opt]');
                if (opt) {
                    const item = this.fillState.items[this.fillState.idx];
                    if (item) this.submitFill(item.options[Number(opt.dataset.fillOpt)]);
                    return;
                }
                if (e.target.closest('#fillHintBtn')) {
                    this.fillState.hintLevel++;
                    this.audio.sfx('flip');
                    this.renderFill();
                    return;
                }
                if (e.target.closest('#fillSpeakBtn')) {
                    const item = this.fillState.items[this.fillState.idx];
                    if (item) this.audio.speak(this.plainEn(item.wordObj.example), e.target.closest('#fillSpeakBtn'));
                    return;
                }
                if (e.target.closest('#fillNextBtn')) { this.nextFill(); return; }
                if (e.target.closest('#fillRetryMissBtn')) { this.initFill(this.fillState.misses); return; }
                if (e.target.closest('#fillNewRoundBtn')) { this.initFill(); return; }
                if (e.target.closest('#fillAiGenerateBtn')) {
                    this.handleBatchEnrichExamples().then(() => this.initFill());
                    return;
                }
                if (e.target.closest('#fillLoadPacksBtn')) { this.openPacksModal(); return; }
                const sp = e.target.closest('[data-speak-word]');
                if (sp) this.audio.speak(sp.dataset.speakWord, sp);
            });
            document.getElementById('fillBody').addEventListener('submit', (e) => {
                if (e.target.id === 'fillTypeForm') {
                    e.preventDefault();
                    const inp = document.getElementById('fillInput');
                    this.submitFill(inp ? inp.value : '');
                }
            });

            // Writing controls
            document.getElementById('writingRestartBtn').addEventListener('click', () => this.initWriting());
            document.getElementById('writingBody').addEventListener('click', (e) => {
                if (e.target.closest('#wrHintBtn')) {
                    const w = this.writingState.items[this.writingState.idx];
                    if (w && this.writingState.hintCount < w.word.length) {
                        this.writingState.hintCount++;
                        this.audio.sfx('tap');
                        this.renderWriting();
                    }
                    return;
                }
                if (e.target.closest('#wrSpeakBtn')) {
                    const w = this.writingState.items[this.writingState.idx];
                    if (w) this.audio.speak(w.word, e.target.closest('#wrSpeakBtn'));
                    return;
                }
                if (e.target.closest('#wrSkipBtn')) {
                    const w = this.writingState.items[this.writingState.idx];
                    if (w) this.showToast(`Javob: "${w.word}"`);
                    this.writingState.idx++;
                    this.writingState.hintCount = 0;
                    this.writingState.answered = false;
                    this.writingState.userVal = '';
                    this.renderWriting();
                    return;
                }
                if (e.target.closest('#wrNextBtn')) {
                    this.writingState.idx++;
                    this.writingState.hintCount = 0;
                    this.writingState.answered = false;
                    this.writingState.userVal = '';
                    this.renderWriting();
                    return;
                }
                if (e.target.closest('#wrAgainBtn')) { this.initWriting(); }
            });
            document.getElementById('writingBody').addEventListener('submit', (e) => {
                if (e.target.id === 'wrForm') {
                    e.preventDefault();
                    const inp = document.getElementById('wrInput');
                    this.submitWriting(inp ? inp.value : '');
                }
            });

            // Matching controls
            document.getElementById('matchModeGroup').addEventListener('click', (e) => {
                const b = e.target.closest('.seg-btn');
                if (!b) return;
                this.matchState.mode = b.dataset.mode;
                document.querySelectorAll('#matchModeGroup .seg-btn').forEach(x => x.classList.toggle('active', x === b));
                this.audio.sfx('tap');
                this.initMatch();
            });
            document.getElementById('matchNewBtn').addEventListener('click', () => this.initMatch());
            document.getElementById('matchBody').addEventListener('click', (e) => {
                if (e.target.closest('#matchNextSetBtn')) { this.initMatch(); return; }
                const tile = e.target.closest('[data-match-side]');
                if (tile) this.pickMatch(tile.dataset.matchSide, tile.dataset.matchId);
            });

            // Stats quick launch
            document.getElementById('btnStatsGoFlashcards').addEventListener('click', () => this.switchView('flashcards'));
            document.getElementById('btnStatsGoFill').addEventListener('click', () => this.switchView('fill'));
            document.getElementById('btnStatsGoQuiz').addEventListener('click', () => this.switchView('quiz'));

            // Modal Backdrop click-to-close
            [this.aiReviewModal, this.wordModal, this.goalModal, this.packsModal, this.bulkModal, this.exportImportModal, this.confirmModal, this.mobileMoreModal].forEach(modal => {
                if (!modal) return;
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) modal.classList.add('hidden');
                });
            });

            // AI Review Modal events
            document.getElementById('btnCloseAiReview').addEventListener('click', () => this.aiReviewModal.classList.add('hidden'));
            document.getElementById('btnCancelAiReview').addEventListener('click', () => this.aiReviewModal.classList.add('hidden'));
            document.getElementById('btnAiToggleAll').addEventListener('click', () => {
                const allChecked = this.aiReviewDraft.every(d => d.selected);
                this.aiReviewDraft.forEach(d => { d.selected = !allChecked; });
                this.renderAiReviewList();
            });
            document.getElementById('btnSaveAiReview').addEventListener('click', () => this.saveAiReviewWords());
            document.getElementById('aiReviewList').addEventListener('input', (e) => {
                const inp = e.target.closest('[data-ai-idx]');
                if (!inp) return;
                const idx = Number(inp.dataset.aiIdx);
                const field = inp.dataset.aiField;
                if (this.aiReviewDraft[idx] && field) {
                    this.aiReviewDraft[idx][field] = inp.value;
                }
            });
            document.getElementById('aiReviewList').addEventListener('change', (e) => {
                const chk = e.target.closest('[data-ai-check]');
                if (!chk) return;
                const idx = Number(chk.dataset.aiCheck);
                if (this.aiReviewDraft[idx]) {
                    this.aiReviewDraft[idx].selected = chk.checked;
                    chk.closest('.ai-item-card').classList.toggle('unchecked', !chk.checked);
                    this.updateAiReviewSaveCount();
                }
            });
            document.getElementById('aiReviewList').addEventListener('click', (e) => {
                const sp = e.target.closest('[data-ai-speak]');
                if (sp) {
                    const item = this.aiReviewDraft[Number(sp.dataset.aiSpeak)];
                    if (item) this.audio.speak(item.word, sp);
                }
            });

            // Word Modal events
            document.getElementById('btnCloseWordModal').addEventListener('click', () => this.wordModal.classList.add('hidden'));
            document.getElementById('btnCancelWordModal').addEventListener('click', () => this.wordModal.classList.add('hidden'));
            document.getElementById('btnPreviewInputAudio').addEventListener('click', (e) => {
                const w = document.getElementById('inputWord').value.trim();
                if (w) this.audio.speak(w, e.currentTarget);
            });
            document.getElementById('btnModalAiFill').addEventListener('click', () => this.handleModalAiFill());
            document.getElementById('btnDateToday').addEventListener('click', () => {
                document.getElementById('inputStudyDate').value = this.getLocalDateStr();
            });
            document.getElementById('btnDateYesterday').addEventListener('click', () => {
                document.getElementById('inputStudyDate').value = this.getLocalDateStr(Date.now() - 86400000);
            });
            document.getElementById('wordForm').addEventListener('submit', (e) => this.handleSaveWordModal(e));

            // Goal & Settings Modal events
            document.getElementById('goalCloseBtn').addEventListener('click', () => this.goalModal.classList.add('hidden'));
            document.getElementById('goalChoices').addEventListener('click', (e) => {
                const chip = e.target.closest('.chip');
                if (!chip) return;
                this.settings.dailyGoal = Number(chip.dataset.goal);
                this.saveSettings();
                this.updateGlobalStats();
                this.openGoalModal();
                this.audio.sfx('tap');
                this.showToast(`Kunlik maqsad: ${this.settings.dailyGoal} so'z`);
            });
            document.getElementById('settingVoice').addEventListener('change', (e) => {
                this.settings.voiceName = e.target.value || '';
                this.saveSettings();
                this.updateVoiceStatusNote();
                const active = this.audio.getActiveVoiceInfo();
                this.showToast(active ? `Ovoz tanlandi: ${active.label}` : 'Avtomatik ovoz tanlandi');
                this.audio.speak('Every morning brings a new opportunity to learn.', document.getElementById('btnTestVoice'));
            });
            document.getElementById('btnTestVoice').addEventListener('click', (e) => {
                this.audio.speak('Every morning brings a new opportunity to learn.', e.currentTarget);
            });
            document.getElementById('speedChoices').addEventListener('click', (e) => {
                const chip = e.target.closest('.chip');
                if (!chip) return;
                this.setSpeechRate(Number(chip.dataset.rate), true);
                this.audio.sfx('tap');
            });
            this.audio.onVoicesUpdated(() => {
                if (this.goalModal && !this.goalModal.classList.contains('hidden')) {
                    this.populateVoiceSettings();
                }
            });
            document.getElementById('settingGeminiModel').addEventListener('change', (e) => {
                this.settings.geminiModel = e.target.value;
                this.saveSettings();
                this.showToast(`Model tanlandi: ${this.settings.geminiModel}`);
            });
            const settingApiKeyEl = document.getElementById('settingApiKey');
            settingApiKeyEl.addEventListener('input', (e) => {
                this.settings.geminiApiKey = e.target.value.trim();
                this.saveSettings();
            });
            settingApiKeyEl.addEventListener('change', (e) => {
                this.settings.geminiApiKey = e.target.value.trim();
                this.saveSettings();
                this.showToast(this.settings.geminiApiKey ? 'API kalit saqlandi.' : 'API kalit tozalandi.');
            });
            document.getElementById('resetProgressBtn').addEventListener('click', () => {
                document.getElementById('resetConfirmRow').classList.remove('hidden');
            });
            document.getElementById('resetCancelBtn').addEventListener('click', () => {
                document.getElementById('resetConfirmRow').classList.add('hidden');
            });
            document.getElementById('resetConfirmBtn').addEventListener('click', () => {
                this.words.forEach(w => { w.mastery = 0; w.reviewCount = 0; });
                this.settings.dailyDone = [];
                this.settings.bestStreak = 0;
                this.settings.bestMatchSec = null;
                this.saveSettings();
                this.saveWords();
                this.renderVocabulary();
                this.goalModal.classList.add('hidden');
                this.showToast('Barcha o\'rganish natijalari tozalandi.');
            });

            // Packs Modal events
            document.getElementById('btnClosePacksModal').addEventListener('click', () => this.packsModal.classList.add('hidden'));
            document.getElementById('btnClosePacksModalBtn').addEventListener('click', () => this.packsModal.classList.add('hidden'));

            // Bulk Import Modal events
            document.getElementById('btnCloseBulkModal').addEventListener('click', () => this.bulkModal.classList.add('hidden'));
            document.getElementById('btnCancelBulkModal').addEventListener('click', () => this.bulkModal.classList.add('hidden'));
            document.getElementById('bulkTextArea').addEventListener('input', () => {
                document.getElementById('bulkParsedCount').textContent = this.parseBulkLines(document.getElementById('bulkTextArea').value).length;
            });
            document.getElementById('btnSaveBulkWords').addEventListener('click', () => this.handleSaveBulkWords());

            // Backup Modal events
            document.getElementById('btnCloseExportImportModal').addEventListener('click', () => this.exportImportModal.classList.add('hidden'));
            document.getElementById('btnExportJSON').addEventListener('click', () => this.exportJSON());
            document.getElementById('btnExportCSV').addEventListener('click', () => this.exportCSV());
            document.getElementById('btnTriggerFileSelect').addEventListener('click', () => document.getElementById('importFileInput').click());
            document.getElementById('importFileInput').addEventListener('change', (e) => this.handleImportJSON(e));

            // Confirm Modal events
            document.getElementById('btnCloseConfirmModal').addEventListener('click', () => this.confirmModal.classList.add('hidden'));
            document.getElementById('btnConfirmCancel').addEventListener('click', () => this.confirmModal.classList.add('hidden'));
            document.getElementById('btnConfirmOk').addEventListener('click', () => {
                const cb = this.pendingConfirmCallback;
                this.pendingConfirmCallback = null;
                this.confirmModal.classList.add('hidden');
                if (typeof cb === 'function') cb();
            });

            // Global Keyboard Shortcuts
            document.addEventListener('keydown', (e) => this.handleKeydown(e));
        }

        setSpeechRate(nextRate, announce = true) {
            const r = Number(nextRate);
            this.settings.speechRate = r <= 0.78 ? 0.7 : r < 0.95 ? 0.9 : 1;
            this.saveSettings();
            this.applyHeaderControls();
            document.querySelectorAll('#speedChoices .chip').forEach(c => {
                c.classList.toggle('active', Number(c.dataset.rate) === this.settings.speechRate);
            });
            if (announce) {
                const labels = { 0.7: '0.7x (sekin)', 0.9: '0.9x (tabiiy)', 1: '1x (tez)' };
                this.showToast(`Talaffuz tezligi: ${labels[this.settings.speechRate]}`);
            }
        }

        applyHeaderControls() {
            this.rateBtn.textContent = this.settings.speechRate + 'x';
            this.rateBtn.title = `Talaffuz tezligi: ${this.settings.speechRate}x (0.7x / 0.9x / 1x)`;
            this.rateBtn.classList.toggle('active-tint', this.settings.speechRate === 0.7);

            this.muteBtn.innerHTML = this.settings.soundEnabled ? SVG.volOn : SVG.volOff;
            this.muteBtn.classList.toggle('active-tint', this.settings.soundEnabled);

            const autoBtn = document.getElementById('btnAutoSpeakFlashcards');
            if (autoBtn) autoBtn.classList.toggle('active-tint', !!this.settings.autoSpeakFlashcards);
        }

        // =====================================================================
        // NAVIGATION & GLOBAL STATS
        // =====================================================================
        switchView(view) {
            if (view !== 'matching') this.stopMatchTimer();
            if (this.currentView === 'competition' && view !== 'competition' && this.competition) {
                this.competition.leaveView();
            }
            this.audio.stopSpeech();

            this.currentView = view;
            this.navTabs.forEach(btn => {
                const on = btn.dataset.view === view;
                btn.classList.toggle('active', on);
                btn.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            this.bottomNavItems.forEach(item => {
                const isMoreActive = item.dataset.view === 'more' && (view === 'writing' || view === 'stats' || view === 'competition');
                item.classList.toggle('active', item.dataset.view === view || isMoreActive);
            });
            this.viewSections.forEach(sec => {
                sec.classList.toggle('active', sec.id === view + 'View');
            });

            if (view === 'vocabulary') this.renderVocabulary();
            else if (view === 'flashcards') this.initFlashcards(false);
            else if (view === 'quiz') this.initQuiz();
            else if (view === 'fill') this.initFill();
            else if (view === 'writing') this.initWriting();
            else if (view === 'matching') this.initMatch();
            else if (view === 'stats') this.renderStatsView();
            else if (view === 'competition' && this.competition) this.competition.openView();

            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        updateGlobalStats() {
            let missingEx = 0;
            for (const w of this.words) {
                if (!this.canUseForFill(w)) missingEx++;
            }

            // Missing examples batch AI button
            if (missingEx > 0) {
                this.btnBatchFillExamples.classList.remove('hidden');
                this.batchFillLabel.textContent = `Bo'sh gaplarni to'ldirish (${missingEx})`;
            } else {
                this.btnBatchFillExamples.classList.add('hidden');
            }

            // Daily Goal Ring
            const done = this.settings.dailyDone.length;
            const goal = this.settings.dailyGoal;
            const ratio = Math.min(1, goal ? done / goal : 0);
            this.goalText.textContent = `${done}/${goal}`;
            this.goalRingFill.style.strokeDashoffset = (RING_CIRC * (1 - ratio)).toFixed(2);
        }

        populateAllDateSelectors() {
            const today = this.getLocalDateStr();
            const yest = this.getLocalDateStr(Date.now() - 86400000);
            const map = new Map();
            this.words.forEach(w => {
                const d = w.dateStr || this.getLocalDateStr(w.createdAt);
                map.set(d, (map.get(d) || 0) + 1);
            });
            const dates = Array.from(map.keys()).sort().reverse();
            const total = this.words.length;
            const todayCnt = map.get(today) || 0;
            const yestCnt = map.get(yest) || 0;

            let dictHtml = `<option value="all">Barcha kunlar (${total})</option>`;
            dictHtml += `<option value="today">Bugun (${todayCnt})</option>`;
            if (yestCnt > 0) dictHtml += `<option value="yesterday">Kecha (${yestCnt})</option>`;
            dates.forEach(d => {
                if (d !== today && d !== yest) {
                    dictHtml += `<option value="${d}">${this.esc(this.getDateInfo(d).label)} (${map.get(d)})</option>`;
                }
            });
            dictHtml += `<option value="custom">Sana tanlash...</option>`;
            this.dateFilter.innerHTML = dictHtml;
            this.dateFilter.value = this.selectedDateFilter || 'all';

            let studyHtml = `<option value="all">Barcha so'zlar (${total})</option>`;
            studyHtml += `<option value="today">Bugun (${todayCnt})</option>`;
            if (yestCnt > 0) studyHtml += `<option value="yesterday">Kecha (${yestCnt})</option>`;
            dates.forEach(d => {
                if (d !== today && d !== yest) {
                    studyHtml += `<option value="${d}">${this.esc(this.getDateInfo(d).label)} (${map.get(d)})</option>`;
                }
            });
            this.studyDaySelects.forEach(sel => {
                if (!sel) return;
                sel.innerHTML = studyHtml;
                sel.value = this.activeStudyDate || 'all';
            });
        }

        syncStudyDaySelectors(val) {
            this.studyDaySelects.forEach(sel => { if (sel) sel.value = val; });
        }

        getWordsByDate(choice) {
            if (!choice || choice === 'all' || choice === 'custom') return this.words.slice();
            const today = this.getLocalDateStr();
            const yest = this.getLocalDateStr(Date.now() - 86400000);
            const target = choice === 'today' ? today : choice === 'yesterday' ? yest : choice;
            return this.words.filter(w => (w.dateStr || this.getLocalDateStr(w.createdAt)) === target);
        }

        // =====================================================================
        // AI IMAGE UPLOAD & ENRICHMENT FLOWS
        // =====================================================================
        setUploadLoading(show, previews = [], title = 'Rasm tahlil qilinmoqda...', sub = "So'zlar, sinonimlar va misol gaplar tayyorlanmoqda") {
            if (show) {
                this.uploadPreviewStrip.innerHTML = previews.map(url => `<img src="${url}" alt="Yuklangan rasm">`).join('');
                this.uploadLoadingTitle.textContent = title;
                this.uploadLoadingSub.textContent = sub;
                this.uploadLoadingOverlay.classList.remove('hidden');
            } else {
                this.uploadLoadingOverlay.classList.add('hidden');
                this.uploadPreviewStrip.innerHTML = '';
            }
        }

        async handleImageFiles(fileList) {
            const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/')).slice(0, 4);
            if (!files.length) return;

            const previews = files.map(f => URL.createObjectURL(f));
            this.setUploadLoading(
                true,
                previews,
                `${files.length} ta rasm tahlil qilinmoqda...`,
                `${this.settings.geminiModel} so'zlar va misol gaplarni ajratmoqda`
            );

            if (this.aiAbortController) this.aiAbortController.abort();
            this.aiAbortController = new AbortController();

            try {
                const result = await this.gemini.extractWordsFromImages(files, {
                    mode: this.aiExtractMode,
                    signal: this.aiAbortController.signal
                });
                this.setUploadLoading(false);
                previews.forEach(u => URL.revokeObjectURL(u));

                if (!result.words || !result.words.length) {
                    this.showToast("Rasmdan inglizcha so'z topilmadi. Aniqroq rasm yuklab ko'ring.");
                    return;
                }

                const existingSet = new Set(this.words.map(w => w.word.toLowerCase()));
                this.aiReviewPreviews = result.previews || [];
                this.aiReviewDraft = result.words.map(w => ({
                    ...w,
                    isDup: existingSet.has(w.word.toLowerCase()),
                    selected: !existingSet.has(w.word.toLowerCase())
                }));
                if (this.aiReviewDraft.every(d => !d.selected)) {
                    this.aiReviewDraft.forEach(d => { d.selected = true; });
                }

                document.getElementById('aiReviewSectionInput').value = result.sectionTitle || 'Rasmdan';
                document.getElementById('aiReviewDateInput').value = this.getLocalDateStr();
                document.getElementById('aiReviewThumbs').innerHTML = this.aiReviewPreviews
                    .map(src => `<img src="${src}" alt="Rasm">`)
                    .join('');
                document.getElementById('aiReviewSubtitle').textContent =
                    `${result.words.length} ta so'z va misol gap tayyorlandi (${this.settings.geminiModel})`;

                this.renderAiReviewList();
                this.aiReviewModal.classList.remove('hidden');
                this.audio.sfx('ai');
            } catch (err) {
                this.setUploadLoading(false);
                previews.forEach(u => URL.revokeObjectURL(u));
                this.handleAiError(err);
            } finally {
                this.aiAbortController = null;
            }
        }

        handleAiError(err) {
            if (err && err.name === 'AbortError') return;
            this.showToast(`AI xatosi: ${(err && err.message) || "Tahlil qilib bo'lmadi"}`);
            if (err && err.code === 'AUTH_ERROR') {
                this.openGoalModal();
                setTimeout(() => {
                    const inp = document.getElementById('settingApiKey');
                    if (inp) {
                        inp.focus();
                        inp.select();
                    }
                }, 80);
            }
        }

        renderAiReviewList() {
            const listEl = document.getElementById('aiReviewList');
            listEl.innerHTML = this.aiReviewDraft.map((item, idx) => `
                <div class="ai-item-card ${item.selected ? '' : 'unchecked'}">
                    <input type="checkbox" class="ai-item-check" data-ai-check="${idx}" ${item.selected ? 'checked' : ''} aria-label="${this.esc(item.word)}">
                    <div class="ai-item-fields">
                        <div class="ai-item-row">
                            <input type="text" class="ai-mini-input bold" data-ai-idx="${idx}" data-ai-field="word" value="${this.esc(item.word)}" placeholder="Inglizcha so'z">
                            <input type="text" class="ai-mini-input" data-ai-idx="${idx}" data-ai-field="translation" value="${this.esc(item.translation)}" placeholder="O'zbekcha tarjima">
                            <input type="text" class="ai-mini-input" data-ai-idx="${idx}" data-ai-field="synonyms" value="${this.esc(item.synonyms)}" placeholder="Sinonim">
                            <button type="button" class="mini-btn speak-btn" data-ai-speak="${idx}" title="Talaffuzni tinglash">${SVG.speaker}</button>
                        </div>
                        <div class="ai-item-sent-row">
                            <input type="text" class="ai-mini-input" data-ai-idx="${idx}" data-ai-field="example" value="${this.esc(item.example)}" placeholder="Misol gap ({so'z})">
                            <input type="text" class="ai-mini-input" data-ai-idx="${idx}" data-ai-field="exampleTrans" value="${this.esc(item.exampleTrans)}" placeholder="Gapning o'zbekcha tarjimasi">
                        </div>
                    </div>
                </div>
            `).join('');
            this.updateAiReviewSaveCount();
        }

        updateAiReviewSaveCount() {
            const count = this.aiReviewDraft.filter(d => d.selected && d.word.trim() && d.translation.trim()).length;
            const btn = document.getElementById('btnSaveAiReview');
            const label = document.getElementById('btnSaveAiReviewText');
            label.textContent = count > 0 ? `Lug'atga qo'shish (${count} ta)` : "So'z tanlanmagan";
            btn.disabled = count === 0;
        }

        saveAiReviewWords() {
            const chosen = this.aiReviewDraft.filter(d => d.selected && d.word.trim() && d.translation.trim());
            if (!chosen.length) return;
            const sec = document.getElementById('aiReviewSectionInput').value.trim() || 'Rasmdan';
            const dateStr = document.getElementById('aiReviewDateInput').value || this.getLocalDateStr();
            const now = Date.now();

            chosen.slice().reverse().forEach((item, idx) => {
                this.words.unshift({
                    id: 'w-' + (now + idx) + '-' + Math.random().toString(36).slice(2, 7),
                    word: item.word.trim(),
                    translation: item.translation.trim(),
                    phonetic: (item.phonetic || '').trim(),
                    synonyms: (item.synonyms || '').trim(),
                    example: (item.example || '').trim(),
                    exampleTrans: (item.exampleTrans || '').trim(),
                    section: sec,
                    favorite: false,
                    mastery: 0,
                    reviewCount: 0,
                    dateStr,
                    createdAt: now + idx
                });
            });

            this.saveWords();
            this.renderVocabulary();
            this.aiReviewModal.classList.add('hidden');
            this.audio.sfx('win');
            this.fireConfetti();
            this.showToast(`${chosen.length} ta so'z va misol gap lug'atga qo'shildi!`);
        }

        async handleModalAiFill() {
            const word = document.getElementById('inputWord').value.trim();
            if (!word) {
                this.showToast("Avval inglizcha so'zni kiriting.");
                return;
            }
            const btn = document.getElementById('btnModalAiFill');
            const orig = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = '<span class="apple-spinner" style="width:14px;height:14px;border-width:2px;"></span>';
            try {
                const res = await this.gemini.enrichWord(word, document.getElementById('inputTranslation').value.trim());
                if (res.translation) document.getElementById('inputTranslation').value = res.translation;
                if (res.synonyms) document.getElementById('inputSynonyms').value = res.synonyms;
                if (res.example) document.getElementById('inputExample').value = res.example;
                if (res.exampleTrans) document.getElementById('inputExampleTrans').value = res.exampleTrans;
                this.audio.sfx('ai');
                this.showToast('AI maydonlarni to\'ldirdi!');
            } catch (err) {
                this.handleAiError(err);
            } finally {
                btn.disabled = false;
                btn.innerHTML = orig;
            }
        }

        async generateSingleExample(item, btnEl) {
            const orig = btnEl.innerHTML;
            btnEl.disabled = true;
            btnEl.innerHTML = '<span class="apple-spinner" style="width:12px;height:12px;border-width:2px;"></span>';
            try {
                const res = await this.gemini.enrichWord(item.word, item.translation);
                if (res.example) item.example = res.example;
                if (res.exampleTrans) item.exampleTrans = res.exampleTrans;
                if (!item.synonyms && res.synonyms) item.synonyms = res.synonyms;
                if (!item.phonetic && res.phonetic) item.phonetic = res.phonetic;
                this.saveWords();
                this.renderVocabulary();
                this.audio.sfx('ai');
                this.showToast(`"${item.word}" uchun misol gap yaratildi!`);
            } catch (err) {
                btnEl.disabled = false;
                btnEl.innerHTML = orig;
                this.handleAiError(err);
            }
        }

        async handleBatchEnrichExamples() {
            const missing = this.words.filter(w => !this.canUseForFill(w));
            if (!missing.length) {
                this.showToast("Barcha so'zlarda misol gap mavjud.");
                return;
            }
            const batch = missing.slice(0, 15);
            const btn = this.btnBatchFillExamples;
            const orig = this.batchFillLabel.textContent;
            btn.disabled = true;
            this.batchFillLabel.textContent = `${batch.length} ta gap yaratilmoqda...`;

            try {
                const generated = await this.gemini.enrichBatch(batch);
                const map = new Map(generated.map(g => [String(g.word || '').toLowerCase().trim(), g]));
                let updated = 0;
                batch.forEach(w => {
                    const hit = map.get(w.word.toLowerCase().trim());
                    if (hit && hit.example) {
                        w.example = hit.example.trim();
                        w.exampleTrans = (hit.exampleTrans || '').trim();
                        if (!w.synonyms && hit.synonyms) w.synonyms = hit.synonyms.trim();
                        if (!w.phonetic && hit.phonetic) w.phonetic = hit.phonetic.trim();
                        updated++;
                    }
                });
                this.saveWords();
                this.renderVocabulary();
                this.audio.sfx('ai');
                this.showToast(`${updated} ta so'zga misol gap yaratildi!`);
            } catch (err) {
                this.handleAiError(err);
            } finally {
                btn.disabled = false;
                this.batchFillLabel.textContent = orig;
                this.updateGlobalStats();
            }
        }

        // =====================================================================
        // VOCABULARY VIEW (SCREENSHOT 1)
        // =====================================================================
        getFilteredWords() {
            const q = this.searchInput.value.trim().toLowerCase();
            const sort = this.sortOrder.value;
            let list = this.getWordsByDate(this.selectedDateFilter).filter(w => {
                if (this.dictFilter === 'fav' && !w.favorite) return false;
                if (this.dictFilter === 'new' && w.mastery !== 0) return false;
                if (this.dictFilter === 'learning' && w.mastery !== 1) return false;
                if (this.dictFilter === 'mastered' && w.mastery !== 2) return false;
                if (!q) return true;
                return (
                    w.word.toLowerCase().includes(q) ||
                    w.translation.toLowerCase().includes(q) ||
                    (w.synonyms && w.synonyms.toLowerCase().includes(q)) ||
                    this.plainEn(w.example).toLowerCase().includes(q) ||
                    (w.exampleTrans && w.exampleTrans.toLowerCase().includes(q)) ||
                    (w.section && w.section.toLowerCase().includes(q))
                );
            });

            list.sort((a, b) => {
                if (sort === 'oldest') return (a.createdAt || 0) - (b.createdAt || 0);
                if (sort === 'alpha-asc') return a.word.localeCompare(b.word);
                if (sort === 'alpha-desc') return b.word.localeCompare(a.word);
                return (b.createdAt || 0) - (a.createdAt || 0);
            });
            return list;
        }

        resetDictFilters() {
            this.searchInput.value = '';
            this.clearSearchBtn.classList.remove('visible');
            this.selectedDateFilter = 'all';
            this.dateFilter.value = 'all';
            this.customDateFilterInput.classList.add('hidden');
            this.dictFilter = 'all';
            this.dictLimit = PAGE_SIZE;
            this.renderVocabulary();
        }

        renderWordCard(item) {
            const st = this.getStatusKey(item);
            const tag = item.section || this.getDateInfo(item.dateStr).short;
            const synList = item.synonyms
                ? item.synonyms.split(',').map(s => s.trim()).filter(Boolean).slice(0, 2)
                : [];
            const hasExample = Boolean(item.example && item.example.trim());
            const showUz = this.settings.showUzSent !== false;

            const exampleHtml = hasExample
                ? `<div class="wc-example">
                        <div class="wc-en-row">
                            <p class="wc-en">${this.formatHighlightedSentence(item)}</p>
                            <button type="button" class="mini-btn speak-btn" style="width:26px;height:26px;flex-shrink:0;" data-act="speak-sent" data-id="${this.esc(item.id)}" title="Gapni tinglash" aria-label="Gapni tinglash">${SVG.speaker}</button>
                        </div>
                        ${showUz && item.exampleTrans ? `<p class="wc-uz-sent">${this.esc(item.exampleTrans)}</p>` : ''}
                   </div>`
                : `<div class="wc-example-empty">
                        <span>Misol gap hali yo'q</span>
                        <button type="button" class="btn-gen-one" data-act="gen-example" data-id="${this.esc(item.id)}">
                            <i class="fa-solid fa-wand-magic-sparkles"></i> AI gap
                        </button>
                   </div>`;

            return `
                <article class="word-card" data-id="${this.esc(item.id)}" data-status="${st}">
                    <div class="wc-top">
                        <span class="sec-tag">${this.esc(tag)}</span>
                        <div class="wc-actions">
                            <div class="wc-edit-actions">
                                <button type="button" class="mini-btn" data-act="edit" data-id="${this.esc(item.id)}" title="Tahrirlash" aria-label="Tahrirlash">${SVG.edit}</button>
                                <button type="button" class="mini-btn del-btn" data-act="delete" data-id="${this.esc(item.id)}" title="O'chirish" aria-label="O'chirish">${SVG.trash}</button>
                            </div>
                            <button type="button" class="mini-btn speak-btn" data-act="speak-word" data-id="${this.esc(item.id)}" title="So'zni tinglash" aria-label="So'zni tinglash">${SVG.speaker}</button>
                            <button type="button" class="mini-btn ${item.favorite ? 'fav-on' : ''}" data-act="fav" data-id="${this.esc(item.id)}" title="Sevimli" aria-label="Sevimli">${item.favorite ? SVG.starOn : SVG.starOff}</button>
                        </div>
                    </div>

                    <div class="wc-head">
                        <div class="wc-word" data-act="speak-word" data-id="${this.esc(item.id)}" title="Talaffuzni tinglash">${this.esc(item.word)}</div>
                        <div class="wc-meanings">
                            <span class="wc-uz">${this.esc(item.translation)}</span>
                            ${synList.map(s => `<span class="syn-badge">${this.esc(s)}</span>`).join('')}
                        </div>
                    </div>

                    ${exampleHtml}

                    <div class="wc-foot">
                        <button type="button" class="status-pill ${st}" data-act="status" data-id="${this.esc(item.id)}" title="Holatni almashtirish">${this.statusLabel(st)}</button>
                    </div>
                </article>
            `;
        }

        renderVocabulary() {
            this.updateGlobalStats();
            const list = this.getFilteredWords();

            if (!list.length) {
                this.wordsGrid.innerHTML = '';
                this.loadMoreWrap.innerHTML = '';
                this.emptyVocabState.classList.remove('hidden');
                return;
            }

            this.emptyVocabState.classList.add('hidden');
            const slice = list.slice(0, this.dictLimit);
            const sort = this.sortOrder.value;
            const useDateGroups = (sort === 'newest' || sort === 'oldest') && !this.searchInput.value.trim();

            if (useDateGroups) {
                const groups = [];
                const map = new Map();
                slice.forEach(w => {
                    const d = w.dateStr || this.getLocalDateStr(w.createdAt);
                    if (!map.has(d)) {
                        const g = { dateStr: d, label: this.getDateInfo(d).label, items: [] };
                        map.set(d, g);
                        groups.push(g);
                    }
                    map.get(d).items.push(w);
                });

                this.wordsGrid.innerHTML = groups.map(g => `
                    <div class="date-group-section">
                        <div class="date-group-header">
                            <div class="date-group-title">
                                <span>${this.esc(g.label)}</span>
                                <span class="date-group-count">· ${g.items.length} ta</span>
                            </div>
                            <div class="date-group-line"></div>
                            <button type="button" class="btn-study-day" data-study-date="${this.esc(g.dateStr)}">
                                <i class="fa-solid fa-play"></i> Yodlash
                            </button>
                        </div>
                        <div class="word-grid">
                            ${g.items.map(item => this.renderWordCard(item)).join('')}
                        </div>
                    </div>
                `).join('');
            } else {
                this.wordsGrid.innerHTML = `<div class="word-grid">${slice.map(item => this.renderWordCard(item)).join('')}</div>`;
            }

            if (list.length > this.dictLimit) {
                const rem = list.length - this.dictLimit;
                this.loadMoreWrap.innerHTML = `
                    <button type="button" class="btn btn-soft btn-sm" id="showMoreBtn">Yana ${Math.min(PAGE_SIZE, rem)} ta ko'rsatish</button>
                    <button type="button" class="btn btn-soft btn-sm" id="showAllBtn">Barchasini ko'rsatish (${list.length})</button>
                `;
            } else {
                this.loadMoreWrap.innerHTML = `<span class="muted-note">${list.length} ta so'z ko'rsatildi</span>`;
            }
        }

        toggleFavorite(item) {
            item.favorite = !item.favorite;
            this.saveWords();
            this.audio.sfx(item.favorite ? 'fav' : 'tap');
            this.haptic(10);
            if (this.currentView === 'vocabulary') this.renderVocabulary();
        }

        cycleStatus(item) {
            item.mastery = ((item.mastery || 0) + 1) % 3;
            this.recordPractice(item);
            this.saveWords();
            this.audio.sfx(item.mastery === 2 ? 'correct' : 'flip');
            this.haptic(10);
            if (this.currentView === 'vocabulary') this.renderVocabulary();
        }

        openWordModal(item = null) {
            document.getElementById('wordModalTitle').textContent = item ? "So'zni tahrirlash" : "Yangi so'z";
            document.getElementById('editWordId').value = item ? item.id : '';
            document.getElementById('inputWord').value = item ? item.word : '';
            document.getElementById('inputTranslation').value = item ? item.translation : '';
            document.getElementById('inputSynonyms').value = item ? (item.synonyms || '') : '';
            document.getElementById('inputExample').value = item ? (item.example || '') : '';
            document.getElementById('inputExampleTrans').value = item ? (item.exampleTrans || '') : '';
            document.getElementById('inputSection').value = item ? (item.section || '') : '';
            document.getElementById('inputStudyDate').value = item ? (item.dateStr || this.getLocalDateStr(item.createdAt)) : this.getLocalDateStr();
            this.wordModal.classList.remove('hidden');
            setTimeout(() => document.getElementById('inputWord').focus(), 40);
        }

        handleSaveWordModal(e) {
            e.preventDefault();
            const id = document.getElementById('editWordId').value;
            const word = document.getElementById('inputWord').value.trim();
            const translation = document.getElementById('inputTranslation').value.trim();
            if (!word || !translation) return;

            const payload = {
                word,
                translation,
                synonyms: document.getElementById('inputSynonyms').value.trim(),
                example: document.getElementById('inputExample').value.trim(),
                exampleTrans: document.getElementById('inputExampleTrans').value.trim(),
                section: document.getElementById('inputSection').value.trim(),
                dateStr: document.getElementById('inputStudyDate').value || this.getLocalDateStr()
            };

            if (id) {
                const idx = this.words.findIndex(w => w.id === id);
                if (idx >= 0) Object.assign(this.words[idx], payload);
                this.showToast("So'z yangilandi.");
            } else {
                this.words.unshift({
                    id: 'w-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
                    ...payload,
                    favorite: false,
                    mastery: 0,
                    reviewCount: 0,
                    createdAt: Date.now()
                });
                this.showToast(`"${word}" qo'shildi!`);
            }

            this.saveWords();
            this.renderVocabulary();
            this.wordModal.classList.add('hidden');
            this.audio.sfx('correct');
        }

        confirmDeleteWord(item) {
            document.getElementById('confirmMessage').textContent = `"${item.word}" so'zini lug'atdan o'chirmoqchimisiz?`;
            this.pendingConfirmCallback = () => {
                const idx = this.words.findIndex(w => w.id === item.id);
                if (idx < 0) return;
                this.lastDeletedWord = { item: this.words[idx], idx };
                this.words.splice(idx, 1);
                this.saveWords();
                this.renderVocabulary();
                this.showToast(`"${item.word}" o'chirildi`, () => {
                    if (!this.lastDeletedWord) return;
                    const { item: restored, idx: oldIdx } = this.lastDeletedWord;
                    this.words.splice(Math.min(oldIdx, this.words.length), 0, restored);
                    this.lastDeletedWord = null;
                    this.saveWords();
                    this.renderVocabulary();
                    this.showToast(`"${restored.word}" qayta tiklandi.`);
                });
            };
            this.confirmModal.classList.remove('hidden');
        }

        copyFilteredList() {
            const list = this.getFilteredWords();
            if (!list.length) {
                this.showToast("Nusxalash uchun so'z yo'q.");
                return;
            }
            const text = list.map(w => [w.word, w.translation, w.synonyms].filter(Boolean).join(' - ')).join('\n');
            const done = () => this.showToast(`${list.length} ta so'z nusxalandi.`);
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopy(text, done));
            } else {
                this.fallbackCopy(text, done);
            }
        }

        fallbackCopy(text, cb) {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                cb();
            } catch (e) { }
        }

        // =====================================================================
        // FLASHCARDS (SCREENSHOT 2)
        // =====================================================================
        initFlashcards(doShuffle) {
            let pool = this.getWordsByDate(this.activeStudyDate);
            if (doShuffle) pool = this.shuffle(pool);
            this.fcState.deck = pool;
            this.fcState.idx = 0;
            this.fcState.flipped = false;
            this.fcState.hint = false;
            this.fcState.done = false;
            this.renderFlashcard();
        }

        toggleFlipFlashcard() {
            if (Date.now() - this.lastSwipeTs < 360) return;
            this.fcState.flipped = !this.fcState.flipped;
            this.audio.sfx('flip');
            this.haptic(8);
            const card = document.getElementById('fcCard');
            if (card) card.classList.toggle('flipped', this.fcState.flipped);
        }

        renderFlashcard() {
            const box = document.getElementById('fcBody');
            const total = this.fcState.deck.length;

            if (!total) {
                box.innerHTML = `<div class="empty-box">
                    <h3>Bu to'plamda kartochka yo'q</h3>
                    <p>Boshqa kun yoki holat filtrini tanlang.</p>
                    <button type="button" class="btn btn-primary btn-sm" id="fcResetAllBtn">Barcha so'zlarni ochish</button>
                </div>`;
                return;
            }

            if (this.fcState.done) {
                box.innerHTML = `<div class="summary-card">
                    <div class="summary-pct">100%</div>
                    <div style="font-size:20px; font-weight:700;">Barcha kartochkalar ko'rib chiqildi!</div>
                    <div class="muted-note">${total} ta so'z bilan muvaffaqiyatli mashq qildingiz.</div>
                    <div class="control-group" style="justify-content:center;">
                        <button type="button" class="btn btn-primary" id="fcAgainBtn">Yana takrorlash</button>
                        <button type="button" class="btn btn-soft" id="fcAgainShuffleBtn">Aralashtirib boshlash</button>
                    </div>
                </div>`;
                return;
            }

            const item = this.fcState.deck[this.fcState.idx];
            const st = this.getStatusKey(item);
            const tag = item.section || this.getDateInfo(item.dateStr).short;
            const pct = Math.round(((this.fcState.idx + 1) / total) * 100);
            const enFirst = this.fcState.dir === 'en-uz';
            const syn = item.synonyms || '';

            box.innerHTML = `
                <div class="fc-stage">
                    <div>
                        <div class="session-meta">
                            <span>Kartochka ${this.fcState.idx + 1} / ${total}</span>
                            <button type="button" class="status-pill ${st}" data-fc-act="status" title="Holatni almashtirish">${this.statusLabel(st)}</button>
                        </div>
                        <div class="progress-track">
                            <div class="progress-fill-primary" style="width:${pct}%"></div>
                        </div>
                    </div>

                    <div class="fc-scene">
                        <div class="fc-card ${this.fcState.flipped ? 'flipped' : ''}" id="fcCard">
                            <div class="fc-face">
                                <div class="wc-top">
                                    <span></span>
                                    <div class="wc-actions">
                                        ${enFirst ? `<button type="button" class="mini-btn speak-btn" data-fc-act="speak-word" title="Tinglash">${SVG.speaker}</button>` : ''}
                                        <button type="button" class="mini-btn ${item.favorite ? 'fav-on' : ''}" data-fc-act="fav" title="Sevimli">${item.favorite ? SVG.starOn : SVG.starOff}</button>
                                    </div>
                                </div>
                                <div class="fc-center">
                                    <div class="fc-sub-word">${enFirst ? "Inglizcha so'z" : "O'zbekcha tarjima"}</div>
                                    <div class="fc-main-word">${this.esc(enFirst ? item.word : item.translation)}</div>
                                    <div class="fc-hint-text">${this.fcState.hint && syn ? `Sinonim: ${this.esc(syn)}` : ''}</div>
                                    ${!this.fcState.hint && syn ? `<button type="button" class="btn btn-soft btn-sm" data-fc-act="hint">Sinonimni ko'rsatish</button>` : ''}
                                </div>
                                <div class="fc-tap-note">Javobni ko'rish uchun kartochkani bosing</div>
                            </div>

                            <div class="fc-face fc-back">
                                <div class="wc-top">
                                    <span></span>
                                    <div class="wc-actions">
                                        <button type="button" class="mini-btn speak-btn" data-fc-act="speak-word" title="So'zni tinglash">${SVG.speaker}</button>
                                        <button type="button" class="mini-btn ${item.favorite ? 'fav-on' : ''}" data-fc-act="fav" title="Sevimli">${item.favorite ? SVG.starOn : SVG.starOff}</button>
                                    </div>
                                </div>
                                <div class="fc-center">
                                    <div class="fc-sub-word">${this.esc(enFirst ? item.word : item.translation)}</div>
                                    <div class="fc-answer">${this.esc(enFirst ? item.translation : item.word)}</div>
                                    ${syn ? `<span class="syn-badge">Sinonim: ${this.esc(syn)}</span>` : ''}
                                    ${item.example ? `
                                        <div class="fc-example-box">
                                            <div class="wc-en-row">
                                                <p class="wc-en">${this.formatHighlightedSentence(item)}</p>
                                                <button type="button" class="mini-btn speak-btn" style="width:26px;height:26px;flex-shrink:0;" data-fc-act="speak-sent" title="Gapni tinglash">${SVG.speaker}</button>
                                            </div>
                                            ${item.exampleTrans ? `<p class="wc-uz-sent" style="margin-top:4px;">${this.esc(item.exampleTrans)}</p>` : ''}
                                        </div>
                                    ` : ''}
                                </div>
                                <div class="fc-tap-note">Oldingi tomonga qaytish uchun kartochkani bosing</div>
                            </div>
                        </div>
                    </div>

                    <div class="fc-nav-row">
                        <button type="button" class="btn btn-soft btn-sm" id="fcPrevBtn" ${this.fcState.idx === 0 ? 'disabled' : ''}>← Oldingi</button>
                        <span class="kbd-hint">Space: aylantirish · S: talaffuz · ←/→: o'tish</span>
                        <button type="button" class="btn btn-soft btn-sm" id="fcNextBtn">${this.fcState.idx === total - 1 ? 'Tugatish' : 'Keyingi →'}</button>
                    </div>
                    <div class="mobile-swipe-hint">Chapga yoki o'ngga surib o'ting · Bosib aylantiring</div>
                </div>
            `;

            this.attachFlashcardSwipe();

            if (this.settings.autoSpeakFlashcards && this.currentView === 'flashcards') {
                this.audio.speak(item.word);
            }
        }

        attachFlashcardSwipe() {
            const card = document.getElementById('fcCard');
            if (!card) return;
            let startX = 0, startY = 0, curX = 0;
            let dragging = false, horiz = false;

            card.addEventListener('touchstart', (e) => {
                if (e.target.closest('button')) return;
                const t = e.touches[0];
                startX = t.clientX;
                startY = t.clientY;
                curX = startX;
                dragging = true;
                horiz = false;
            }, { passive: true });

            card.addEventListener('touchmove', (e) => {
                if (!dragging) return;
                const t = e.touches[0];
                curX = t.clientX;
                const dx = curX - startX;
                const dy = t.clientY - startY;
                if (!horiz && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
                    horiz = true;
                    card.classList.add('is-dragging');
                }
                if (horiz) {
                    const rot = (dx / 30).toFixed(2);
                    const flipPrefix = this.fcState.flipped ? 'rotateY(180deg) ' : '';
                    const dirSign = this.fcState.flipped ? -1 : 1;
                    card.style.transform = `${flipPrefix}translateX(${(dx * 0.48 * dirSign).toFixed(1)}px) rotate(${(rot * dirSign).toFixed(2)}deg)`;
                    card.classList.toggle('swipe-next', dx < -36);
                    card.classList.toggle('swipe-prev', dx > 36);
                }
            }, { passive: true });

            const finish = () => {
                if (!dragging) return;
                dragging = false;
                const dx = curX - startX;
                card.classList.remove('is-dragging', 'swipe-next', 'swipe-prev');
                card.style.transform = '';
                if (horiz) {
                    this.lastSwipeTs = Date.now();
                    if (dx < -58) {
                        this.haptic(12);
                        this.stepFlashcard(1);
                    } else if (dx > 58 && this.fcState.idx > 0) {
                        this.haptic(12);
                        this.stepFlashcard(-1);
                    }
                }
            };

            card.addEventListener('touchend', finish, { passive: true });
            card.addEventListener('touchcancel', finish, { passive: true });
        }

        stepFlashcard(delta) {
            const current = this.fcState.deck[this.fcState.idx];
            if (delta > 0 && current) {
                this.recordPractice(current);
            }
            const next = this.fcState.idx + delta;
            if (next < 0) return;
            if (next >= this.fcState.deck.length) {
                this.fcState.done = true;
                this.audio.sfx('win');
                this.fireConfetti();
            } else {
                this.fcState.idx = next;
                this.fcState.flipped = false;
                this.fcState.hint = false;
                this.audio.sfx('tap');
            }
            this.renderFlashcard();
        }

        // =====================================================================
        // QUIZ (EN->UZ, UZ->EN, SINONIM, ARALASH)
        // =====================================================================
        buildQuizItem(w, mode) {
            const hasSyn = Boolean(this.getPrimarySynonym(w));
            let actual = mode;
            if (mode === 'mix') {
                const modes = hasSyn ? ['en-uz', 'uz-en', 'syn'] : ['en-uz', 'uz-en'];
                actual = modes[Math.floor(Math.random() * modes.length)];
            }
            const getVal = (v) => actual === 'en-uz' ? v.translation : actual === 'uz-en' ? v.word : this.getPrimarySynonym(v);
            const correctVal = getVal(w);
            const distractors = [];
            const seen = new Set([correctVal.toLowerCase()]);

            for (const cand of this.shuffle(this.words)) {
                if (cand.id === w.id) continue;
                const val = getVal(cand);
                if (val && !seen.has(val.toLowerCase())) {
                    seen.add(val.toLowerCase());
                    distractors.push(val);
                    if (distractors.length === 3) break;
                }
            }
            if (actual === 'syn' && distractors.length < 3) {
                for (const cand of this.shuffle(this.words)) {
                    if (cand.id === w.id) continue;
                    if (!seen.has(cand.word.toLowerCase())) {
                        seen.add(cand.word.toLowerCase());
                        distractors.push(cand.word);
                        if (distractors.length === 3) break;
                    }
                }
            }
            const options = this.shuffle([correctVal, ...distractors]);
            return { wordObj: w, mode: actual, options, answerIdx: options.indexOf(correctVal) };
        }

        initQuiz(customWords) {
            let pool = customWords && customWords.length ? customWords.slice() : this.getWordsByDate(this.activeStudyDate);
            if (this.quizState.mode === 'syn') {
                pool = pool.filter(w => Boolean(this.getPrimarySynonym(w)));
            }
            const picked = this.shuffle(pool).slice(0, this.quizState.count);
            this.quizState.items = picked.map(w => this.buildQuizItem(w, this.quizState.mode));
            this.quizState.idx = 0;
            this.quizState.score = 0;
            this.quizState.streak = 0;
            this.quizState.bestRun = 0;
            this.quizState.answered = false;
            this.quizState.picked = -1;
            this.quizState.misses = [];
            this.renderQuiz();
        }

        renderQuiz() {
            const box = document.getElementById('quizBody');
            const total = this.quizState.items.length;
            if (!total) {
                box.innerHTML = `<div class="empty-box">
                    <h3>Savollar tuzish uchun so'z topilmadi</h3>
                    <p>${this.quizState.mode === 'syn' ? "Sinonim testi uchun so'zlarga sinonim qo'shing yoki boshqa rejim tanlang." : "Avval lug'atga so'z qo'shing yoki boshqa kunni tanlang."}</p>
                </div>`;
                return;
            }

            if (this.quizState.idx >= total) {
                const pct = Math.round((this.quizState.score / total) * 100);
                const msg = pct >= 85 ? 'Ajoyib natija!' : pct >= 60 ? 'Yaxshi harakat!' : 'Yana bir bor mashq qiling!';
                box.innerHTML = `<div class="summary-card">
                    <div class="summary-pct">${pct}%</div>
                    <div style="font-size:20px; font-weight:700;">${msg}</div>
                    <div class="summary-stats">
                        <span class="metric-pill score">To'g'ri: ${this.quizState.score} / ${total}</span>
                        <span class="metric-pill streak">Eng uzun seriya: ${this.quizState.bestRun}</span>
                        <span class="metric-pill">Xatolar: ${this.quizState.misses.length}</span>
                    </div>
                    <div class="control-group" style="justify-content:center;">
                        ${this.quizState.misses.length ? `<button type="button" class="btn btn-amber-soft" id="quizRetryMissBtn">Xatolarni qayta ishlash (${this.quizState.misses.length})</button>` : ''}
                        <button type="button" class="btn btn-primary" id="quizNewRoundBtn">Yangi test boshlash</button>
                    </div>
                    ${this.quizState.misses.length ? `
                        <div class="miss-list">
                            ${this.quizState.misses.map(m => `
                                <div class="miss-item">
                                    <div>
                                        <strong>${this.esc(m.word)}</strong> — ${this.esc(m.translation)}
                                        ${m.synonyms ? `<span class="syn-badge" style="margin-left:6px;">${this.esc(this.getPrimarySynonym(m))}</span>` : ''}
                                    </div>
                                    <button type="button" class="mini-btn speak-btn" data-speak-word="${this.esc(m.word)}" title="Tinglash">${SVG.speaker}</button>
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>`;
                return;
            }

            const q = this.quizState.items[this.quizState.idx];
            const w = q.wordObj;
            const pct = Math.round((this.quizState.idx / total) * 100);
            const tag = w.section || this.getDateInfo(w.dateStr).short;
            const label = q.mode === 'en-uz' ? "O'zbekcha tarjimasini toping" : q.mode === 'uz-en' ? "Inglizcha so'zni toping" : 'Inglizcha sinonimini toping';
            const prompt = q.mode === 'uz-en' ? w.translation : w.word;
            const hasAudio = q.mode !== 'uz-en';
            const isRight = this.quizState.answered && this.quizState.picked === q.answerIdx;

            box.innerHTML = `
                <div class="session-meta">
                    <span>Savol ${this.quizState.idx + 1} / ${total}</span>
                    <div class="badge-row">
                        <span class="metric-pill streak">Seriya: ${this.quizState.streak}</span>
                        <span class="metric-pill score">Ball: ${this.quizState.score}</span>
                    </div>
                </div>
                <div class="progress-track">
                    <div class="progress-fill-primary" style="width:${pct}%"></div>
                </div>
                <div class="study-card">
                    <div>
                        <div class="wc-top" style="margin-bottom:8px;">
                            <span class="prompt-label">${label}</span>
                            <span class="sec-tag">${this.esc(tag)}</span>
                        </div>
                        <div class="prompt-row">
                            <div class="prompt-word">${this.esc(prompt)}</div>
                            ${hasAudio ? `<button type="button" class="speak-circle" id="quizSpeakBtn" title="Talaffuzni tinglash">${SVG.speaker}</button>` : ''}
                        </div>
                    </div>
                    <div class="options-grid">
                        ${q.options.map((opt, i) => {
                            let cls = 'opt-btn';
                            if (this.quizState.answered) {
                                if (i === q.answerIdx) cls += ' correct';
                                else if (i === this.quizState.picked) cls += ' wrong';
                                else cls += ' dim';
                            }
                            return `<button type="button" class="${cls}" data-quiz-opt="${i}" ${this.quizState.answered ? 'disabled' : ''}>
                                <span class="opt-key">${i + 1}</span>
                                <span>${this.esc(opt)}</span>
                            </button>`;
                        }).join('')}
                    </div>
                    ${this.quizState.answered ? `
                        <div class="feedback-box ${isRight ? 'ok' : 'bad'}">
                            <div class="feedback-title">
                                <span>${isRight ? "To'g'ri!" : `To'g'ri javob: ${this.esc(q.options[q.answerIdx])}`}</span>
                                ${w.synonyms ? `<span class="syn-badge">${this.esc(w.word)} ≈ ${this.esc(this.getPrimarySynonym(w))}</span>` : ''}
                            </div>
                            ${w.example ? `
                                <div class="wc-en-row">
                                    <p class="wc-en">${this.formatHighlightedSentence(w)}</p>
                                    <button type="button" class="mini-btn speak-btn" style="width:26px;height:26px;flex-shrink:0;" id="quizSpeakSentBtn" title="Gapni tinglash">${SVG.speaker}</button>
                                </div>
                                ${w.exampleTrans ? `<p class="wc-uz-sent">${this.esc(w.exampleTrans)}</p>` : ''}
                            ` : ''}
                        </div>
                        <div style="display:flex; justify-content:flex-end;">
                            <button type="button" class="btn btn-primary" id="quizNextBtn">${this.quizState.idx === total - 1 ? "Natijani ko'rish" : 'Keyingi savol →'}</button>
                        </div>
                    ` : `<div class="kbd-hint">Tez javob uchun 1–4 tugmalaridan foydalaning</div>`}
                </div>
            `;
        }

        answerQuiz(optIdx) {
            if (this.quizState.answered) return;
            const q = this.quizState.items[this.quizState.idx];
            if (!q || optIdx < 0 || optIdx >= q.options.length) return;
            this.quizState.answered = true;
            this.quizState.picked = optIdx;
            const w = q.wordObj;
            this.recordPractice(w);

            const isLastQuiz = this.quizState.idx === this.quizState.items.length - 1;
            if (optIdx === q.answerIdx) {
                this.quizState.score++;
                this.quizState.streak++;
                if (this.quizState.streak > this.quizState.bestRun) this.quizState.bestRun = this.quizState.streak;
                if (this.quizState.streak > this.settings.bestStreak) {
                    this.settings.bestStreak = this.quizState.streak;
                    this.saveSettings();
                }
                if (w.mastery === 0) w.mastery = 1;
                if (this.competition) {
                    this.competition.recordExercise('quiz', w.id || w.word, { immediate: isLastQuiz });
                    this.maybeAwardGoalXp();
                }
                this.audio.sfx('correct');
                this.haptic(12);
            } else {
                this.quizState.streak = 0;
                this.quizState.misses.push(w);
                if (isLastQuiz && this.competition) this.competition.flushQueue(false);
                w.mastery = 1;
                this.audio.sfx('wrong');
                this.haptic([18, 35, 18]);
            }
            this.saveWords();
            this.renderQuiz();
        }

        nextQuiz() {
            this.quizState.idx++;
            this.quizState.answered = false;
            this.quizState.picked = -1;
            if (this.quizState.idx >= this.quizState.items.length) {
                const pct = this.quizState.items.length ? (this.quizState.score / this.quizState.items.length) * 100 : 0;
                if (pct >= 80) {
                    this.audio.sfx('win');
                    this.fireConfetti();
                }
            }
            this.renderQuiz();
        }

        // =====================================================================
        // FILL IN THE BLANK (SCREENSHOT 3)
        // =====================================================================
        buildFillItem(w) {
            const target = this.extractTarget(w);
            const distractors = [];
            const seen = new Set([target.toLowerCase(), w.word.toLowerCase()]);

            for (const cand of this.shuffle(this.words)) {
                if (cand.id === w.id) continue;
                const t = this.canUseForFill(cand) ? this.extractTarget(cand) : cand.word;
                if (t && !seen.has(t.toLowerCase())) {
                    seen.add(t.toLowerCase());
                    distractors.push(t);
                    if (distractors.length === 3) break;
                }
            }
            return { wordObj: w, target, options: this.shuffle([target, ...distractors]) };
        }

        initFill(customWords) {
            const rawPool = customWords && customWords.length ? customWords.slice() : this.getWordsByDate(this.activeStudyDate);
            const eligible = rawPool.filter(w => this.canUseForFill(w));
            const picked = this.shuffle(eligible).slice(0, this.fillState.count);
            this.fillState.items = picked.map(w => this.buildFillItem(w));
            this.fillState.idx = 0;
            this.fillState.score = 0;
            this.fillState.answered = false;
            this.fillState.correct = false;
            this.fillState.userVal = '';
            this.fillState.hintLevel = 0;
            this.fillState.misses = [];
            this.renderFill();
        }

        renderFill() {
            const box = document.getElementById('fillBody');
            const total = this.fillState.items.length;

            if (!total) {
                const hasWords = this.words.length > 0;
                box.innerHTML = `<div class="empty-box">
                    <div class="empty-orb"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
                    <h3>Misol gapli so'zlar topilmadi</h3>
                    <p>Gap to'ldirish mashqi uchun so'zlarda inglizcha misol gap bo'lishi kerak. AI bir bosishda gaplarni yaratib bera oladi.</p>
                    <div class="empty-actions">
                        ${hasWords ? `<button type="button" class="btn btn-primary btn-sm" id="fillAiGenerateBtn"><i class="fa-solid fa-wand-magic-sparkles"></i> AI bilan gaplar yaratish</button>` : ''}
                        <button type="button" class="btn btn-soft btn-sm" id="fillLoadPacksBtn"><i class="fa-solid fa-layer-group"></i> Tayyor to'plam yuklash</button>
                    </div>
                </div>`;
                return;
            }

            if (this.fillState.idx >= total) {
                const pct = Math.round((this.fillState.score / total) * 100);
                box.innerHTML = `<div class="summary-card">
                    <div class="summary-pct">${pct}%</div>
                    <div style="font-size:20px; font-weight:700;">Gap to'ldirish yakunlandi!</div>
                    <div class="summary-stats">
                        <span class="metric-pill score">To'g'ri: ${this.fillState.score} / ${total}</span>
                        <span class="metric-pill">Xatolar: ${this.fillState.misses.length}</span>
                    </div>
                    <div class="control-group" style="justify-content:center;">
                        ${this.fillState.misses.length ? `<button type="button" class="btn btn-amber-soft" id="fillRetryMissBtn">Xatolarni qayta ishlash (${this.fillState.misses.length})</button>` : ''}
                        <button type="button" class="btn btn-primary" id="fillNewRoundBtn">Yangi mashq boshlash</button>
                    </div>
                    ${this.fillState.misses.length ? `
                        <div class="miss-list">
                            ${this.fillState.misses.map(m => `
                                <div class="miss-item">
                                    <div><strong>${this.esc(m.word)}</strong> — ${this.esc(m.translation)}</div>
                                    <button type="button" class="mini-btn speak-btn" data-speak-word="${this.esc(m.word)}" title="Tinglash">${SVG.speaker}</button>
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                </div>`;
                return;
            }

            const item = this.fillState.items[this.fillState.idx];
            const w = item.wordObj;
            const tag = w.section || this.getDateInfo(w.dateStr).short;
            const pct = Math.round((this.fillState.idx / total) * 100);
            const braced = this.ensureBracedSentence(w.example, w.word);
            const slotCls = this.fillState.answered ? (this.fillState.correct ? 'blank-slot ok' : 'blank-slot bad') : 'blank-slot';
            const slotTxt = this.fillState.answered ? this.esc(item.target) : '_______';
            const blankHtml = this.esc(braced).replace(/\{([^}]+)\}/g, `<span class="${slotCls}">${slotTxt}</span>`);

            let hintTxt = '';
            if (this.fillState.hintLevel >= 1) {
                hintTxt = `${w.synonyms ? `Sinonim: ${w.synonyms} · ` : ''}Ma'nosi: ${w.translation}`;
            }
            if (this.fillState.hintLevel >= 2) {
                hintTxt += ` · Bosh harfi: "${item.target.slice(0, Math.min(2, item.target.length))}..."`;
            }

            box.innerHTML = `
                <div class="session-meta">
                    <span>Gap ${this.fillState.idx + 1} / ${total}</span>
                    <span class="metric-pill score">To'g'ri: ${this.fillState.score}</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill-primary" style="width:${pct}%"></div>
                </div>
                <div class="study-card">
                    <div class="wc-top">
                        <span class="prompt-label">Bo'sh joyga mos so'zni qo'ying</span>
                        <span class="sec-tag">${this.esc(tag)}</span>
                    </div>
                    <p class="blank-sentence">${blankHtml}</p>
                    ${w.exampleTrans ? `<p class="blank-uz">${this.esc(w.exampleTrans)}</p>` : ''}

                    ${!this.fillState.answered ? `
                        <div class="hint-row">
                            <span class="hint-text-teal">${this.esc(hintTxt)}</span>
                            ${this.fillState.hintLevel < 2 ? `<button type="button" class="btn btn-soft btn-sm" id="fillHintBtn">${this.fillState.hintLevel === 0 ? 'Yordam (sinonim)' : "Bosh harfini ko'rish"}</button>` : ''}
                        </div>
                    ` : ''}

                    ${this.fillState.mode === 'choice' ? `
                        <div class="options-grid">
                            ${item.options.map((opt, i) => {
                                let cls = 'opt-btn';
                                if (this.fillState.answered) {
                                    if (opt.toLowerCase() === item.target.toLowerCase()) cls += ' correct';
                                    else if (opt.toLowerCase() === this.fillState.userVal.toLowerCase()) cls += ' wrong';
                                    else cls += ' dim';
                                }
                                return `<button type="button" class="${cls}" data-fill-opt="${i}" ${this.fillState.answered ? 'disabled' : ''}>
                                    <span class="opt-key">${i + 1}</span>
                                    <span>${this.esc(opt)}</span>
                                </button>`;
                            }).join('')}
                        </div>
                    ` : `
                        <form class="type-form" id="fillTypeForm">
                            <input type="text" class="type-input" id="fillInput" value="${this.esc(this.fillState.userVal)}" placeholder="Inglizcha so'zni yozing..." autocomplete="off" autocorrect="off" autocapitalize="none" enterkeyhint="done" spellcheck="false" ${this.fillState.answered ? 'disabled' : ''} />
                            ${!this.fillState.answered ? `<button type="submit" class="btn btn-primary" style="height:48px; padding:0 22px;">Tekshirish</button>` : ''}
                        </form>
                    `}

                    ${this.fillState.answered ? `
                        <div class="feedback-box ${this.fillState.correct ? 'ok' : 'bad'}">
                            <div class="feedback-title">
                                <span>${this.fillState.correct ? "Ajoyib! To'g'ri topdingiz." : `To'g'ri so'z: ${this.esc(item.target)}`}</span>
                                <button type="button" class="mini-btn speak-btn" id="fillSpeakBtn" title="Gapni tinglash">${SVG.speaker}</button>
                            </div>
                            <div style="font-size:13.5px; color:var(--text-2);">
                                <strong>${this.esc(w.word)}</strong> — ${this.esc(w.translation)}${w.synonyms ? ` · Sinonim: <strong>${this.esc(w.synonyms)}</strong>` : ''}
                            </div>
                        </div>
                        <div style="display:flex; justify-content:flex-end;">
                            <button type="button" class="btn btn-primary" id="fillNextBtn">${this.fillState.idx === total - 1 ? "Natijani ko'rish" : 'Keyingi gap →'}</button>
                        </div>
                    ` : ''}
                </div>
            `;

            if (this.fillState.mode === 'type' && !this.fillState.answered && window.innerWidth > 768) {
                const inp = document.getElementById('fillInput');
                if (inp) inp.focus();
            }
        }

        submitFill(rawVal) {
            if (this.fillState.answered) return;
            const item = this.fillState.items[this.fillState.idx];
            if (!item) return;
            const val = String(rawVal || '').trim();
            if (!val) {
                this.showToast("Avval so'z kiriting.");
                return;
            }
            const nVal = this.normText(val);
            const ok = nVal === this.normText(item.target) || nVal === this.normText(item.wordObj.word);
            this.fillState.answered = true;
            this.fillState.correct = ok;
            this.fillState.userVal = val;
            this.recordPractice(item.wordObj);

            const isLastFill = this.fillState.idx === this.fillState.items.length - 1;
            if (ok) {
                this.fillState.score++;
                if (item.wordObj.mastery === 0) item.wordObj.mastery = 1;
                if (this.competition) {
                    this.competition.recordExercise('fill', item.wordObj.id || item.wordObj.word, { immediate: isLastFill });
                    this.maybeAwardGoalXp();
                }
                this.audio.sfx('correct');
                this.haptic(12);
            } else {
                this.fillState.misses.push(item.wordObj);
                item.wordObj.mastery = 1;
                if (isLastFill && this.competition) this.competition.flushQueue(false);
                this.audio.sfx('wrong');
                this.haptic([18, 35, 18]);
            }
            this.saveWords();
            this.renderFill();
        }

        nextFill() {
            this.fillState.idx++;
            this.fillState.answered = false;
            this.fillState.correct = false;
            this.fillState.userVal = '';
            this.fillState.hintLevel = 0;
            if (this.fillState.idx >= this.fillState.items.length) {
                const pct = this.fillState.items.length ? (this.fillState.score / this.fillState.items.length) * 100 : 0;
                if (pct >= 80) {
                    this.audio.sfx('win');
                    this.fireConfetti();
                }
            }
            this.renderFill();
        }

        // =====================================================================
        // WRITING PRACTICE (SPELLING)
        // =====================================================================
        initWriting() {
            this.writingState.items = this.shuffle(this.getWordsByDate(this.activeStudyDate));
            this.writingState.idx = 0;
            this.writingState.hintCount = 0;
            this.writingState.answered = false;
            this.writingState.correct = false;
            this.writingState.userVal = '';
            this.renderWriting();
        }

        renderWriting() {
            const box = document.getElementById('writingBody');
            const total = this.writingState.items.length;
            if (!total) {
                box.innerHTML = `<div class="empty-box"><h3>Yozish mashqi uchun so'z topilmadi</h3><p>Boshqa kunni tanlang yoki yangi so'z qo'shing.</p></div>`;
                return;
            }
            if (this.writingState.idx >= total) {
                box.innerHTML = `<div class="summary-card">
                    <div class="summary-pct">100%</div>
                    <div style="font-size:20px; font-weight:700;">Yozish mashqi yakunlandi!</div>
                    <button type="button" class="btn btn-primary" id="wrAgainBtn">Yana mashq qilish</button>
                </div>`;
                return;
            }

            const w = this.writingState.items[this.writingState.idx];
            const pct = Math.round(((this.writingState.idx + 1) / total) * 100);
            const slots = Array.from(w.word).map((ch, i) => {
                if (ch === ' ' || ch === '-' || ch === "'") return `<span class="letter-box sep">${this.esc(ch)}</span>`;
                if (i < this.writingState.hintCount || this.writingState.answered) {
                    return `<span class="letter-box revealed">${this.esc(ch)}</span>`;
                }
                return `<span class="letter-box">_</span>`;
            }).join('');

            box.innerHTML = `
                <div class="session-meta">
                    <span>So'z ${this.writingState.idx + 1} / ${total}</span>
                    <span class="sec-tag">${this.esc(w.section || this.getDateInfo(w.dateStr).short)}</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill-primary" style="width:${pct}%"></div>
                </div>
                <div class="study-card" style="text-align:center;">
                    <span class="prompt-label">Tarjimasiga mos inglizcha so'zni yozing</span>
                    <div class="prompt-word" style="text-align:center;">${this.esc(w.translation)}</div>
                    ${w.synonyms ? `<div><span class="syn-badge">Sinonim: ${this.esc(w.synonyms)}</span></div>` : ''}
                    <div class="letter-slots">${slots}</div>
                    <form class="type-form" id="wrForm">
                        <input type="text" class="type-input" id="wrInput" value="${this.esc(this.writingState.userVal)}" placeholder="Inglizcha so'zni kiriting..." autocomplete="off" autocorrect="off" autocapitalize="none" enterkeyhint="done" spellcheck="false" ${this.writingState.answered ? 'disabled' : ''}>
                        ${!this.writingState.answered ? `<button type="submit" class="btn btn-primary" style="height:48px; padding:0 22px;">Tekshirish</button>` : ''}
                    </form>
                    <div class="control-group" style="justify-content:center;">
                        <button type="button" class="btn btn-soft btn-sm" id="wrHintBtn"><i class="fa-solid fa-lightbulb"></i> Harf ochish</button>
                        <button type="button" class="btn btn-soft btn-sm" id="wrSpeakBtn"><i class="fa-solid fa-volume-high"></i> Tinglash</button>
                        ${!this.writingState.answered ? `<button type="button" class="btn btn-soft btn-sm" id="wrSkipBtn">O'tkazish →</button>` : ''}
                    </div>
                    ${this.writingState.answered ? `
                        <div class="feedback-box ${this.writingState.correct ? 'ok' : 'bad'}" style="text-align:left;">
                            <div class="feedback-title"><span>${this.writingState.correct ? "Barakalla! To'g'ri yozdingiz." : `To'g'ri imlo: ${this.esc(w.word)}`}</span></div>
                            ${w.example ? `<p class="wc-en">${this.formatHighlightedSentence(w)}</p>` : ''}
                        </div>
                        <div style="display:flex; justify-content:flex-end;">
                            <button type="button" class="btn btn-primary" id="wrNextBtn">Keyingi so'z →</button>
                        </div>
                    ` : ''}
                </div>
            `;

            if (!this.writingState.answered && window.innerWidth > 768) {
                const inp = document.getElementById('wrInput');
                if (inp) inp.focus();
            }
        }

        submitWriting(raw) {
            const w = this.writingState.items[this.writingState.idx];
            if (!w || this.writingState.answered) return;
            const val = String(raw || '').trim();
            if (!val) return;
            const ok = this.normText(val) === this.normText(w.word);
            this.writingState.userVal = val;
            if (ok) {
                this.writingState.answered = true;
                this.writingState.correct = true;
                w.mastery = 2;
                this.recordPractice(w);
                if (this.competition) {
                    const isLastW = this.writingState.idx === this.writingState.items.length - 1;
                    this.competition.recordExercise('writing', w.id || w.word, { immediate: isLastW });
                    this.maybeAwardGoalXp();
                }
                this.saveWords();
                this.audio.sfx('correct');
                if (this.writingState.idx === this.writingState.items.length - 1) this.fireConfetti();
                this.renderWriting();
            } else {
                this.audio.sfx('wrong');
                this.showToast("Imlo xato, qayta urinib ko'ring yoki harf oching.");
            }
        }

        // =====================================================================
        // MATCHING GAME (APPLE 2-COLUMN BOARD)
        // =====================================================================
        stopMatchTimer() {
            if (this.matchState.timer) {
                clearInterval(this.matchState.timer);
                this.matchState.timer = null;
            }
        }

        initMatch() {
            this.stopMatchTimer();
            let pool = this.shuffle(this.getWordsByDate(this.activeStudyDate));
            if (this.matchState.mode === 'syn') {
                pool = pool.filter(w => Boolean(this.getPrimarySynonym(w)));
            }
            const picked = [];
            const seenRight = new Set();
            for (const w of pool) {
                const rv = (this.matchState.mode === 'uz' ? w.translation : this.getPrimarySynonym(w)).toLowerCase();
                if (rv && !seenRight.has(rv)) {
                    seenRight.add(rv);
                    picked.push(w);
                    if (picked.length === 6) break;
                }
            }
            this.matchState.left = this.shuffle(picked);
            this.matchState.right = this.shuffle(picked);
            this.matchState.selLeft = null;
            this.matchState.selRight = null;
            this.matchState.matched = new Set();
            this.matchState.moves = 0;
            this.matchState.seconds = 0;
            this.matchState.locked = false;

            if (this.currentView === 'matching' && picked.length >= 2) {
                this.matchState.timer = setInterval(() => {
                    this.matchState.seconds++;
                    const el = document.getElementById('matchTimeVal');
                    if (el) el.textContent = this.formatSecs(this.matchState.seconds);
                }, 1000);
            }
            this.renderMatch();
        }

        renderMatch(shakePair) {
            const box = document.getElementById('matchBody');
            const total = this.matchState.left.length;
            if (total < 2) {
                box.innerHTML = `<div class="empty-box"><h3>Moslashtirish uchun kamida 2 ta so'z kerak</h3><p>Boshqa kunni tanlang yoki yangi so'z qo'shing.</p></div>`;
                return;
            }

            const finished = this.matchState.matched.size === total;
            const pct = Math.round((this.matchState.matched.size / total) * 100);
            const bestTxt = this.settings.bestMatchSec !== null ? this.formatSecs(this.settings.bestMatchSec) : '—';

            if (finished) {
                const acc = this.matchState.moves ? Math.round((total / this.matchState.moves) * 100) : 100;
                box.innerHTML = `<div class="summary-card">
                    <div class="summary-pct">${this.formatSecs(this.matchState.seconds)}</div>
                    <div style="font-size:20px; font-weight:700;">Barcha juftliklar topildi!</div>
                    <div class="summary-stats">
                        <span class="metric-pill score">Aniqlik: ${acc}%</span>
                        <span class="metric-pill">Urinishlar: ${this.matchState.moves}</span>
                        <span class="metric-pill streak">Rekord: ${bestTxt}</span>
                    </div>
                    <button type="button" class="btn btn-primary" id="matchNextSetBtn">Keyingi juftliklar →</button>
                </div>`;
                return;
            }

            box.innerHTML = `
                <div class="session-meta">
                    <span>Topildi: ${this.matchState.matched.size} / ${total}</span>
                    <div class="badge-row">
                        <span class="metric-pill">Urinish: ${this.matchState.moves}</span>
                        <span class="metric-pill streak">Vaqt: <span id="matchTimeVal">${this.formatSecs(this.matchState.seconds)}</span></span>
                        <span class="metric-pill">Rekord: ${bestTxt}</span>
                    </div>
                </div>
                <div class="progress-track">
                    <div class="progress-fill-primary" style="width:${pct}%"></div>
                </div>
                <div class="match-board">
                    <div class="match-col">
                        ${this.matchState.left.map(v => {
                            const isM = this.matchState.matched.has(v.id);
                            const isS = this.matchState.selLeft === v.id;
                            const isSh = shakePair && shakePair[0] === v.id;
                            return `<button type="button" class="match-tile ${isM ? 'matched' : ''} ${isS ? 'selected' : ''} ${isSh ? 'shake' : ''}" data-match-side="left" data-match-id="${this.esc(v.id)}" ${isM ? 'disabled' : ''}>${this.esc(v.word)}</button>`;
                        }).join('')}
                    </div>
                    <div class="match-col">
                        ${this.matchState.right.map(v => {
                            const isM = this.matchState.matched.has(v.id);
                            const isS = this.matchState.selRight === v.id;
                            const isSh = shakePair && shakePair[1] === v.id;
                            const lbl = this.matchState.mode === 'uz' ? v.translation : this.getPrimarySynonym(v);
                            return `<button type="button" class="match-tile ${isM ? 'matched' : ''} ${isS ? 'selected' : ''} ${isSh ? 'shake' : ''}" data-match-side="right" data-match-id="${this.esc(v.id)}" ${isM ? 'disabled' : ''}>${this.esc(lbl)}</button>`;
                        }).join('')}
                    </div>
                </div>
            `;
        }

        pickMatch(side, id) {
            if (this.matchState.locked || this.matchState.matched.has(id)) return;
            if (side === 'left') {
                this.matchState.selLeft = this.matchState.selLeft === id ? null : id;
                if (this.matchState.selLeft) {
                    const obj = this.words.find(w => w.id === id);
                    if (obj) this.audio.speak(obj.word);
                }
            } else {
                this.matchState.selRight = this.matchState.selRight === id ? null : id;
                this.audio.sfx('tap');
            }

            if (this.matchState.selLeft && this.matchState.selRight) {
                this.matchState.moves++;
                const l = this.matchState.selLeft;
                const r = this.matchState.selRight;
                if (l === r) {
                    this.matchState.matched.add(l);
                    this.matchState.selLeft = null;
                    this.matchState.selRight = null;
                    const obj = this.words.find(w => w.id === l);
                    if (obj) {
                        if (obj.mastery === 0) obj.mastery = 1;
                        this.recordPractice(obj);
                    }
                    if (this.matchState.matched.size === this.matchState.left.length) {
                        this.stopMatchTimer();
                        if (this.settings.bestMatchSec === null || this.matchState.seconds < this.settings.bestMatchSec) {
                            this.settings.bestMatchSec = this.matchState.seconds;
                            this.saveSettings();
                        }
                        if (this.competition) {
                            this.competition.recordExercise('match', null, {
                                wordIds: this.matchState.left.map(x => x.id || x.word),
                                wordsCount: this.matchState.left.length,
                                immediate: true
                            });
                            this.maybeAwardGoalXp();
                        }
                        this.audio.sfx('win');
                        this.haptic([14, 30, 18]);
                        this.fireConfetti();
                    } else {
                        this.audio.sfx('correct');
                        this.haptic(10);
                    }
                    this.saveWords();
                    this.renderMatch();
                } else {
                    this.matchState.locked = true;
                    this.audio.sfx('wrong');
                    this.haptic([18, 35, 18]);
                    this.renderMatch([l, r]);
                    setTimeout(() => {
                        this.matchState.selLeft = null;
                        this.matchState.selRight = null;
                        this.matchState.locked = false;
                        this.renderMatch();
                    }, 420);
                }
            } else {
                this.renderMatch();
            }
        }

        // =====================================================================
        // STATS & MODALS (GOAL, PACKS, BULK, BACKUP)
        // =====================================================================
        renderStatsView() {
            const total = this.words.length;
            const mastered = this.words.filter(w => w.mastery === 2).length;
            const learning = this.words.filter(w => w.mastery === 1).length;
            const fresh = total - mastered - learning;
            const favs = this.words.filter(w => w.favorite).length;
            const pct = total ? Math.round((mastered / total) * 100) : 0;

            document.getElementById('statsTotalWords').textContent = total;
            document.getElementById('statsMasteredWords').textContent = mastered;
            document.getElementById('statsLearningWords').textContent = learning;
            document.getElementById('statsFavWords').textContent = favs;
            document.getElementById('statsMasteryRateBadge').textContent = pct + '%';
            document.getElementById('segMastered').style.width = (total ? (mastered / total) * 100 : 0) + '%';
            document.getElementById('segLearning').style.width = (total ? (learning / total) * 100 : 0) + '%';
            document.getElementById('legendMasteredCount').textContent = mastered;
            document.getElementById('legendLearningCount').textContent = learning;
            document.getElementById('legendNewCount').textContent = fresh;
            document.getElementById('statsBestStreak').textContent = this.settings.bestStreak || 0;
            document.getElementById('statsBestMatch').textContent = this.settings.bestMatchSec !== null ? this.formatSecs(this.settings.bestMatchSec) : '—';

            const streak = this.loadStreakData().streak || 1;
            const done = this.settings.dailyDone.length;
            const goal = this.settings.dailyGoal;
            const goalPct = Math.min(100, goal ? Math.round((done / goal) * 100) : 0);
            document.getElementById('statsStreakDays').textContent = streak;
            document.getElementById('statsDailyLearnedCount').textContent = done;
            document.getElementById('statsDailyGoalTarget').textContent = goal;
            document.getElementById('statsDailyPercent').textContent = goalPct + '%';
            document.getElementById('statsDailyGoalFill').style.width = goalPct + '%';
            document.getElementById('statsGoalTip').textContent =
                done >= goal
                    ? "Barakalla! Bugungi maqsadga erishdingiz!"
                    : `Bugungi maqsadgacha yana ${goal - done} ta so'z qoldi.`;
        }

        populateVoiceSettings() {
            const sel = document.getElementById('settingVoice');
            if (!sel) return;
            const voices = this.audio.getAvailableVoices();
            const topLabel = voices[0] ? ` (${this.audio.formatVoiceLabel(voices[0])})` : '';
            const opts = [`<option value="">Avtomatik — Eng tabiiy${this.esc(topLabel)}</option>`];
            const seen = new Set();
            voices.forEach(v => {
                const id = this.audio.getVoiceId(v);
                if (!id || seen.has(id)) return;
                seen.add(id);
                opts.push(`<option value="${this.esc(id)}">${this.esc(this.audio.formatVoiceLabel(v))}</option>`);
            });
            sel.innerHTML = opts.join('');
            const saved = this.settings.voiceName || '';
            sel.value = (saved && seen.has(saved)) ? saved : '';

            document.querySelectorAll('#speedChoices .chip').forEach(c => {
                c.classList.toggle('active', Number(c.dataset.rate) === this.settings.speechRate);
            });
            this.updateVoiceStatusNote();
        }

        updateVoiceStatusNote() {
            const note = document.getElementById('voiceStatusNote');
            if (!note) return;
            const active = this.audio.getActiveVoiceInfo();
            if (!active) {
                note.textContent = "Qurilmada inglizcha brauzer ovozi yuklanmoqda yoki topilmadi.";
                return;
            }
            const count = this.audio.getAvailableVoices().length;
            const extra = !active.isNatural && count > 1
                ? " · Ro'yxatdan boshqa ovozlarni ham sinab ko'ring."
                : '';
            note.textContent = `Faol ovoz: ${active.label}${extra}`;
        }

        openGoalModal() {
            document.getElementById('goalSummaryText').textContent =
                `Bugun ${this.settings.dailyDone.length} ta so'z mashq qilindi. Kunlik maqsad: ${this.settings.dailyGoal} ta.`;
            const bestM = this.settings.bestMatchSec !== null ? ` · Moslashtirish: ${this.formatSecs(this.settings.bestMatchSec)}` : '';
            document.getElementById('bestStatsText').textContent = `Eng yaxshi seriya: ${this.settings.bestStreak || 0}${bestM}`;
            document.querySelectorAll('#goalChoices .chip').forEach(c => {
                c.classList.toggle('active', Number(c.dataset.goal) === this.settings.dailyGoal);
            });
            this.populateVoiceSettings();
            if (this.competition) this.competition.syncSettingsBlock();
            document.getElementById('settingGeminiModel').value = this.settings.geminiModel || window.EasyLearnAI.DEFAULT_TEXT_MODEL;
            document.getElementById('settingApiKey').value = this.settings.geminiApiKey || '';
            document.getElementById('resetConfirmRow').classList.add('hidden');
            this.goalModal.classList.remove('hidden');
        }

        openPacksModal() {
            const packs = window.STARTER_PACKS || [];
            const grid = document.getElementById('packsGrid');
            grid.innerHTML = packs.map(p => {
                const samples = p.words.slice(0, 4).map(w => `${w.word} (${w.translation})`).join(', ');
                const featured = p.id === 'pack_iceman';
                return `
                    <div class="pack-card ${featured ? 'featured' : ''}">
                        <div class="pack-top">
                            <div class="pack-icon ${p.accent || 'blue'}"><i class="${p.icon}"></i></div>
                            <div class="pack-info">
                                <h4>${this.esc(p.title)}</h4>
                                <p>${this.esc(p.description)}</p>
                            </div>
                        </div>
                        <div class="pack-samples">${this.esc(samples)}...</div>
                        <button type="button" class="btn ${featured ? 'btn-primary' : 'btn-soft'} btn-sm" data-load-pack="${this.esc(p.id)}">
                            <i class="fa-solid fa-plus"></i> ${p.words.length} ta so'zni yuklash
                        </button>
                    </div>
                `;
            }).join('');

            grid.querySelectorAll('[data-load-pack]').forEach(btn => {
                btn.addEventListener('click', () => this.importStarterPack(btn.dataset.loadPack));
            });
            this.packsModal.classList.remove('hidden');
        }

        importStarterPack(packId) {
            const pack = (window.STARTER_PACKS || []).find(p => p.id === packId);
            if (!pack) return;
            const existing = new Set(this.words.map(w => w.word.toLowerCase()));
            const today = this.getLocalDateStr();
            const now = Date.now();
            let added = 0;

            pack.words.slice().reverse().forEach((item, idx) => {
                if (!existing.has(item.word.toLowerCase())) {
                    this.words.unshift({
                        id: 'w-' + (now + idx) + '-' + Math.random().toString(36).slice(2, 7),
                        word: item.word,
                        translation: item.translation,
                        synonyms: item.synonyms || '',
                        example: item.example || '',
                        exampleTrans: item.exampleTrans || '',
                        phonetic: item.phonetic || '',
                        section: item.section || pack.title.split(' ')[0],
                        favorite: false,
                        mastery: 0,
                        reviewCount: 0,
                        dateStr: today,
                        createdAt: now + idx
                    });
                    existing.add(item.word.toLowerCase());
                    added++;
                }
            });

            this.saveWords();
            this.renderVocabulary();
            this.packsModal.classList.add('hidden');
            if (added > 0) {
                this.audio.sfx('win');
                this.fireConfetti();
                this.showToast(`"${pack.title}" to'plamidan ${added} ta so'z qo'shildi!`);
            } else {
                this.showToast("Bu to'plamdagi so'zlar allaqachon lug'atingizda bor.");
            }
        }

        openBulkModal() {
            document.getElementById('bulkTextArea').value = '';
            document.getElementById('bulkParsedCount').textContent = '0';
            document.getElementById('bulkStudyDate').value = this.getLocalDateStr();
            this.bulkModal.classList.remove('hidden');
            setTimeout(() => document.getElementById('bulkTextArea').focus(), 40);
        }

        parseBulkLines(text) {
            const parsed = [];
            for (let line of String(text || '').split('\n')) {
                line = line.trim();
                if (!line) continue;
                line = line.replace(/^(\d+[\.\)\-\:\/\]]|\*|\•|\-)\s+/, '').replace(/\*\*(.*?)\*\*/g, '$1').trim();
                let delim = null;
                for (const d of ['\t', ' | ', '|', ' - ', ' — ', ' – ', ' : ', ' = ', '—', '–', ':', '=', ';', '-']) {
                    if (line.includes(d)) { delim = d; break; }
                }
                if (!delim) continue;
                const parts = line.split(delim).map(p => p.trim().replace(/^["'`]|["'`]$/g, '')).filter(Boolean);
                if (parts.length >= 2) {
                    parsed.push({
                        word: parts[0],
                        translation: parts[1],
                        synonyms: parts[2] || '',
                        example: parts[3] || '',
                        exampleTrans: parts[4] || ''
                    });
                }
            }
            return parsed;
        }

        async handleSaveBulkWords() {
            const parsed = this.parseBulkLines(document.getElementById('bulkTextArea').value);
            if (!parsed.length) {
                this.showToast("To'g'ri qator topilmadi. Namuna: so'z - tarjima");
                return;
            }
            const dateStr = document.getElementById('bulkStudyDate').value || this.getLocalDateStr();
            const wantAI = document.getElementById('bulkAutoAiExamples').checked;
            const now = Date.now();
            const created = [];

            parsed.slice().reverse().forEach((item, idx) => {
                const obj = {
                    id: 'w-' + (now + idx) + '-' + Math.random().toString(36).slice(2, 7),
                    word: item.word,
                    translation: item.translation,
                    synonyms: item.synonyms,
                    example: item.example,
                    exampleTrans: item.exampleTrans,
                    phonetic: '',
                    section: '',
                    favorite: false,
                    mastery: 0,
                    reviewCount: 0,
                    dateStr,
                    createdAt: now + idx
                };
                this.words.unshift(obj);
                created.push(obj);
            });

            this.saveWords();
            this.renderVocabulary();
            this.bulkModal.classList.add('hidden');
            this.audio.sfx('win');
            this.showToast(`${created.length} ta so'z kiritildi!`);

            if (wantAI && created.some(w => !this.canUseForFill(w))) {
                this.handleBatchEnrichExamples();
            }
        }

        exportJSON() {
            const blob = new Blob([JSON.stringify(this.words, null, 2)], { type: 'application/json' });
            this.downloadBlob(blob, `EasyLearn_Lugat_${this.getLocalDateStr()}.json`);
            this.showToast('JSON zaxira yuklab olindi.');
        }

        exportCSV() {
            let csv = 'Word,Translation,Synonyms,Example,ExampleTranslation,Section,StudyDate,Favorite,Mastery\n';
            this.words.forEach(w => {
                const cols = [w.word, w.translation, w.synonyms, w.example, w.exampleTrans, w.section, w.dateStr, w.favorite ? 1 : 0, w.mastery || 0];
                csv += cols.map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',') + '\n';
            });
            this.downloadBlob(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }), `EasyLearn_Lugat_${this.getLocalDateStr()}.csv`);
            this.showToast('CSV fayl yuklab olindi.');
        }

        downloadBlob(blob, filename) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

        handleImportJSON(e) {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const arr = JSON.parse(ev.target.result);
                    if (!Array.isArray(arr)) throw new Error();
                    const existing = new Set(this.words.map(w => w.word.toLowerCase()));
                    let added = 0;
                    arr.forEach((item, idx) => {
                        if (item.word && item.translation && !existing.has(item.word.toLowerCase())) {
                            this.words.push({
                                id: item.id || ('w-' + Date.now() + '-' + idx),
                                word: item.word,
                                translation: item.translation,
                                phonetic: item.phonetic || '',
                                synonyms: item.synonyms || '',
                                example: item.example || '',
                                exampleTrans: item.exampleTrans || '',
                                section: item.section || '',
                                favorite: Boolean(item.favorite),
                                mastery: typeof item.mastery === 'number' ? item.mastery : 0,
                                reviewCount: item.reviewCount || 0,
                                dateStr: item.dateStr || this.getLocalDateStr(item.createdAt),
                                createdAt: item.createdAt || Date.now()
                            });
                            existing.add(item.word.toLowerCase());
                            added++;
                        }
                    });
                    this.saveWords();
                    this.renderVocabulary();
                    this.exportImportModal.classList.add('hidden');
                    this.showToast(`${added} ta so'z tiklandi!`);
                } catch (err) {
                    this.showToast("JSON fayl formati noto'g'ri.");
                }
                e.target.value = '';
            };
            reader.readAsText(file);
        }

        // =====================================================================
        // KEYBOARD SHORTCUTS, TOAST & CONFETTI
        // =====================================================================
        haptic(ms = 10) {
            try {
                if (this.settings.soundEnabled && navigator && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(ms);
                }
            } catch (e) { }
        }

        handleKeydown(e) {
            if (e.key === 'Escape') {
                if (this.competition && this.competition.isWelcomeOpen()) {
                    this.competition.dismissWelcomeModal();
                }
                [this.aiReviewModal, this.wordModal, this.goalModal, this.packsModal, this.bulkModal, this.exportImportModal, this.confirmModal, this.mobileMoreModal]
                    .forEach(m => m && m.classList.add('hidden'));
                return;
            }
            const tag = (document.activeElement && document.activeElement.tagName) || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (document.querySelector('.modal-backdrop:not(.hidden)')) return;

            if (this.currentView === 'flashcards' && this.fcState.deck.length && !this.fcState.done) {
                if (e.code === 'Space') { e.preventDefault(); this.toggleFlipFlashcard(); }
                else if (e.key === 'ArrowRight') this.stepFlashcard(1);
                else if (e.key === 'ArrowLeft') this.stepFlashcard(-1);
                else if (e.key.toLowerCase() === 's') {
                    const item = this.fcState.deck[this.fcState.idx];
                    if (item) this.audio.speak(item.word);
                }
            } else if (this.currentView === 'quiz' && this.quizState.idx < this.quizState.items.length) {
                if (!this.quizState.answered && ['1', '2', '3', '4'].includes(e.key)) {
                    this.answerQuiz(Number(e.key) - 1);
                } else if (this.quizState.answered && e.key === 'Enter') {
                    this.nextQuiz();
                }
            } else if (this.currentView === 'fill' && this.fillState.idx < this.fillState.items.length) {
                if (!this.fillState.answered && this.fillState.mode === 'choice' && ['1', '2', '3', '4'].includes(e.key)) {
                    const item = this.fillState.items[this.fillState.idx];
                    if (item && item.options[Number(e.key) - 1]) this.submitFill(item.options[Number(e.key) - 1]);
                } else if (this.fillState.answered && e.key === 'Enter') {
                    this.nextFill();
                }
            } else if (this.currentView === 'competition' && this.competition) {
                this.competition.handleKeydown(e);
            }
        }

        showToast(msg, undoCallback = null) {
            const dock = document.getElementById('toastContainer');
            if (!dock) return;
            const el = document.createElement('div');
            el.className = 'toast';
            const span = document.createElement('span');
            span.textContent = msg;
            el.appendChild(span);
            if (typeof undoCallback === 'function') {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'toast-undo-btn';
                btn.textContent = 'Bekor qilish';
                btn.addEventListener('click', () => { undoCallback(); el.remove(); });
                el.appendChild(btn);
            }
            dock.innerHTML = '';
            dock.appendChild(el);
            setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, undoCallback ? 4500 : 2400);
        }

        fireConfetti() {
            const canvas = document.getElementById('confettiCanvas');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            const colors = ['#0a84ff', '#38bdf8', '#14b8a6', '#30c964', '#f59e0b', '#fb7185'];
            const parts = Array.from({ length: 64 }, () => ({
                x: canvas.width * (0.25 + Math.random() * 0.5),
                y: canvas.height * 0.28,
                vx: (Math.random() - 0.5) * 10,
                vy: -4 - Math.random() * 8,
                size: 5 + Math.random() * 5,
                rot: Math.random() * Math.PI * 2,
                vr: (Math.random() - 0.5) * 0.25,
                color: colors[Math.floor(Math.random() * colors.length)],
                life: 1
            }));
            cancelAnimationFrame(this.confettiFrame);
            const step = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                let alive = 0;
                for (const p of parts) {
                    if (p.life <= 0) continue;
                    alive++;
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.26;
                    p.rot += p.vr;
                    p.life -= 0.013;
                    ctx.save();
                    ctx.globalAlpha = Math.max(0, p.life);
                    ctx.translate(p.x, p.y);
                    ctx.rotate(p.rot);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
                    ctx.restore();
                }
                if (alive > 0) this.confettiFrame = requestAnimationFrame(step);
                else ctx.clearRect(0, 0, canvas.width, canvas.height);
            };
            step();
        }
    }

    window.addEventListener('DOMContentLoaded', () => {
        window.app = new EasyLearnApp();
    });
})();
