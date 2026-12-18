/**
 * EasyLearn — Competition Module (Profile, XP Queue Sync, Leaderboard & Daily Challenge)
 * Backed by Cloudflare Worker + Cloudflare D1 (Free tier). Streak-free by design.
 */
(function (global) {
    'use strict';

    const PROFILE_KEY = 'easylearn_profile_v1';
    const QUEUE_KEY = 'easylearn_xp_queue_v1';
    const SEEN_KEY = 'easylearn_xp_seen_v1';
    const DRAFT_KEY = 'easylearn_challenge_draft_v1';
    const FALLBACK_API_BASE = 'https://easylearn.yokubov.workers.dev';
    const UZT_OFFSET_MS = 5 * 60 * 60 * 1000;

    const AVATAR_COLORS = [
        { id: 'blue', label: "Ko'k" },
        { id: 'teal', label: 'Feruza' },
        { id: 'green', label: 'Yashil' },
        { id: 'amber', label: 'Oltin' },
        { id: 'rose', label: 'Pushti' },
        { id: 'indigo', label: 'Binafsha' },
        { id: 'sky', label: 'Moviy' },
        { id: 'violet', label: 'Siren' }
    ];

    const MODE_XP = {
        quiz: 3,
        fill: 4,
        writing: 5,
        match: 10,
        goal: 20
    };

    const SPEAKER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

    function getUztDateKey(nowMs = Date.now()) {
        const d = new Date(nowMs + UZT_OFFSET_MS);
        return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }

    function formatUzDay(dayKey) {
        const parts = String(dayKey || '').split('-');
        if (parts.length !== 3) return dayKey || 'Bugun';
        const months = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'];
        const m = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
        const d = parseInt(parts[2], 10);
        return `${d}-${months[m]}`;
    }

    function formatDuration(ms) {
        const safe = Math.max(0, Number(ms) || 0);
        const totalSec = safe / 1000;
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        if (mins > 0) {
            return `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
        }
        return `${secs.toFixed(1)} s`;
    }

    function formatClock(ms) {
        const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function formatCountdown(ms) {
        const totalMin = Math.max(1, Math.ceil((Number(ms) || 0) / 60000));
        const h = Math.floor(totalMin / 60);
        const m = totalMin % 60;
        if (h > 0) return `${h} soat ${m} daq`;
        return `${m} daqiqa`;
    }

    function getInitials(name) {
        const clean = String(name || '').trim();
        if (!clean) return '?';
        const parts = clean.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            return (Array.from(parts[0])[0] + Array.from(parts[1])[0]).toUpperCase();
        }
        return Array.from(clean)[0].toUpperCase();
    }

    function randomBatchId() {
        if (global.crypto && typeof global.crypto.randomUUID === 'function') {
            return global.crypto.randomUUID();
        }
        return 'b-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeAvatarColor(color) {
        return AVATAR_COLORS.some(c => c.id === color) ? color : 'blue';
    }

    function renderAvatar(name, color, sizeClass) {
        const cls = `comp-avatar av-${safeAvatarColor(color)}${sizeClass ? ' ' + sizeClass : ''}`;
        return `<span class="${cls}" aria-hidden="true">${esc(getInitials(name))}</span>`;
    }

    function formatHighlightedExample(text) {
        return esc(text || '').replace(/\{([^}]+)\}/g, '<mark>$1</mark>');
    }

    class CompetitionManager {
        constructor(app) {
            this.app = app;
            this.profile = this.loadProfile();
            this.queue = this.loadQueue();
            this.seen = this.loadSeen();

            this.activeTab = 'leaderboard'; // 'leaderboard' | 'challenge'
            this.period = 'day'; // 'day' | 'week' | 'all'
            this.summary = { dayXp: 0, dayWords: 0, dayRank: null, weekXp: 0, allXp: 0, challengeDone: false };

            this.leaderboardData = null;
            this.leaderboardLoading = false;
            this.leaderboardError = '';

            this.challengeData = null;
            this.challengeLoading = false;
            this.challengeError = '';
            this.challengeIdx = 0;
            this.challengeAnswers = [];
            this.challengeClockOffsetMs = 0;
            this.challengeStarting = false;
            this.challengeSubmitting = false;
            this.challengeShowReview = false;
            this.challengeTimer = null;

            this.flushTimer = null;
            this.flushing = false;
            this.welcomeSelectedColor = this.profile.avatarColor || 'blue';
            this.settingsSelectedColor = this.profile.avatarColor || 'blue';
            this.afterProfileCallback = null;

            this.cacheDOM();
            this.bindEvents();
            this.updateHeaderPill();
            this.syncSettingsBlock();
        }

        getApiBase() {
            if (typeof global.EASYLEARN_API_BASE === 'string') {
                return global.EASYLEARN_API_BASE.replace(/\/+$/, '');
            }
            const loc = global.location;
            if (loc && (loc.protocol === 'https:' || loc.protocol === 'http:')) {
                return '';
            }
            return FALLBACK_API_BASE;
        }

        // =====================================================================
        // STORAGE
        // =====================================================================
        loadProfile() {
            const def = { id: '', token: '', name: '', avatarColor: 'blue', dismissed: false, pendingSync: false };
            try {
                const raw = localStorage.getItem(PROFILE_KEY);
                if (!raw) return def;
                const p = JSON.parse(raw);
                return {
                    id: typeof p.id === 'string' ? p.id : '',
                    token: typeof p.token === 'string' ? p.token : '',
                    name: typeof p.name === 'string' ? p.name.trim() : '',
                    avatarColor: safeAvatarColor(p.avatarColor),
                    dismissed: Boolean(p.dismissed),
                    pendingSync: Boolean(p.pendingSync)
                };
            } catch (_) {
                return def;
            }
        }

        saveProfileLocal() {
            try { localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile)); } catch (_) { }
        }

        loadQueue() {
            const def = { batchId: '', events: [] };
            try {
                const raw = localStorage.getItem(QUEUE_KEY);
                if (!raw) return def;
                const p = JSON.parse(raw);
                if (!Array.isArray(p.events)) return def;
                return { batchId: typeof p.batchId === 'string' ? p.batchId : '', events: p.events };
            } catch (_) {
                return def;
            }
        }

        saveQueueLocal() {
            try { localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue)); } catch (_) { }
        }

        loadSeen() {
            const today = getUztDateKey();
            try {
                const raw = localStorage.getItem(SEEN_KEY);
                if (!raw) return { dayKey: today, keys: [] };
                const p = JSON.parse(raw);
                if (p.dayKey !== today || !Array.isArray(p.keys)) return { dayKey: today, keys: [] };
                return { dayKey: today, keys: p.keys.slice(-2000) };
            } catch (_) {
                return { dayKey: today, keys: [] };
            }
        }

        saveSeenLocal() {
            try { localStorage.setItem(SEEN_KEY, JSON.stringify(this.seen)); } catch (_) { }
        }

        loadChallengeDraft(dayKey, total) {
            try {
                const raw = localStorage.getItem(DRAFT_KEY);
                if (!raw) return Array(total).fill(-1);
                const p = JSON.parse(raw);
                if (p.dayKey !== dayKey || !Array.isArray(p.answers) || p.answers.length !== total) {
                    return Array(total).fill(-1);
                }
                return p.answers.map(v => (Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1));
            } catch (_) {
                return Array(total).fill(-1);
            }
        }

        saveChallengeDraft(dayKey) {
            try {
                localStorage.setItem(DRAFT_KEY, JSON.stringify({ dayKey, answers: this.challengeAnswers }));
            } catch (_) { }
        }

        clearChallengeDraft() {
            try { localStorage.removeItem(DRAFT_KEY); } catch (_) { }
        }

        // =====================================================================
        // DOM & EVENTS
        // =====================================================================
        cacheDOM() {
            this.rankPillBtn = document.getElementById('rankPillBtn');
            this.rankPillText = document.getElementById('rankPillText');
            this.homeCompBanner = document.getElementById('homeCompBanner');
            this.compProfileStrip = document.getElementById('compProfileStrip');
            this.compTabGroup = document.getElementById('compTabGroup');
            this.compBody = document.getElementById('compBody');

            this.welcomeModal = document.getElementById('profileWelcomeModal');
            this.welcomeForm = document.getElementById('profileWelcomeForm');
            this.welcomeInput = document.getElementById('welcomeNameInput');
            this.welcomeAvatarPreview = document.getElementById('welcomeAvatarPreview');
            this.welcomeColorPicker = document.getElementById('welcomeColorPicker');
            this.welcomeError = document.getElementById('welcomeNameError');
            this.welcomeSubmitBtn = document.getElementById('btnSaveWelcomeProfile');
            this.welcomeSkipBtn = document.getElementById('btnSkipWelcomeProfile');

            this.settingsProfileForm = document.getElementById('settingsProfileForm');
            this.settingsNameInput = document.getElementById('settingProfileName');
            this.settingsColorPicker = document.getElementById('settingsColorPicker');
            this.settingsAvatarPreview = document.getElementById('settingsAvatarPreview');
            this.settingsProfileStatus = document.getElementById('settingsProfileStatus');
            this.settingsSaveBtn = document.getElementById('btnSaveSettingsProfile');
        }

        bindEvents() {
            if (this.rankPillBtn) {
                this.rankPillBtn.addEventListener('click', () => {
                    this.app.haptic(8);
                    this.app.switchView('competition');
                });
            }

            if (this.homeCompBanner) {
                this.homeCompBanner.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-home-comp]');
                    if (!btn) return;
                    this.app.haptic(8);
                    const act = btn.dataset.homeComp;
                    if (act === 'join') {
                        this.openWelcomeModal(() => {
                            this.activeTab = 'leaderboard';
                            this.app.switchView('competition');
                        });
                    } else if (act === 'challenge') {
                        this.activeTab = 'challenge';
                        this.app.switchView('competition');
                    } else if (act === 'leaderboard') {
                        this.activeTab = 'leaderboard';
                        this.app.switchView('competition');
                    }
                });
            }

            if (this.compTabGroup) {
                this.compTabGroup.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-comp-tab]');
                    if (!btn) return;
                    const tab = btn.dataset.compTab;
                    if (tab === this.activeTab) return;
                    this.setTab(tab);
                });
            }

            if (this.compProfileStrip) {
                this.compProfileStrip.addEventListener('click', (e) => {
                    if (e.target.closest('#btnCompJoin')) {
                        this.openWelcomeModal();
                    } else if (e.target.closest('#btnCompEditProfile')) {
                        this.app.openGoalModal();
                    }
                });
            }

            if (this.compBody) {
                this.compBody.addEventListener('click', (e) => this.handleBodyClick(e));
            }

            // Welcome modal
            this.renderColorPicker(this.welcomeColorPicker, this.welcomeSelectedColor);
            this.renderColorPicker(this.settingsColorPicker, this.settingsSelectedColor);

            if (this.welcomeInput) {
                this.welcomeInput.addEventListener('input', () => {
                    this.updateWelcomePreview();
                    if (this.welcomeError) this.welcomeError.textContent = '';
                });
            }
            if (this.welcomeColorPicker) {
                this.welcomeColorPicker.addEventListener('click', (e) => {
                    const sw = e.target.closest('[data-av-color]');
                    if (!sw) return;
                    this.welcomeSelectedColor = safeAvatarColor(sw.dataset.avColor);
                    this.renderColorPicker(this.welcomeColorPicker, this.welcomeSelectedColor);
                    this.updateWelcomePreview();
                });
            }
            if (this.welcomeForm) {
                this.welcomeForm.addEventListener('submit', (e) => this.handleWelcomeSubmit(e));
            }
            if (this.welcomeSkipBtn) {
                this.welcomeSkipBtn.addEventListener('click', () => this.dismissWelcomeModal());
            }

            // Settings profile block
            if (this.settingsNameInput) {
                this.settingsNameInput.addEventListener('input', () => this.updateSettingsPreview());
            }
            if (this.settingsColorPicker) {
                this.settingsColorPicker.addEventListener('click', (e) => {
                    const sw = e.target.closest('[data-av-color]');
                    if (!sw) return;
                    this.settingsSelectedColor = safeAvatarColor(sw.dataset.avColor);
                    this.renderColorPicker(this.settingsColorPicker, this.settingsSelectedColor);
                    this.updateSettingsPreview();
                });
            }
            if (this.settingsProfileForm) {
                this.settingsProfileForm.addEventListener('submit', (e) => this.handleSettingsProfileSubmit(e));
            }

            // Online & lifecycle sync
            global.addEventListener('online', () => {
                this.syncPendingProfile().then(() => this.flushQueue(true));
            });
            global.addEventListener('pagehide', () => {
                this.flushQueue(true, true);
            });
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') {
                    this.flushQueue(true, true);
                }
            });
        }

        renderColorPicker(container, selected) {
            if (!container) return;
            container.innerHTML = AVATAR_COLORS.map(c => `
                <button type="button" class="av-swatch av-${c.id}${c.id === selected ? ' active' : ''}"
                    data-av-color="${c.id}" aria-label="${esc(c.label)}" aria-pressed="${c.id === selected}"></button>
            `).join('');
        }

        updateWelcomePreview() {
            if (!this.welcomeAvatarPreview) return;
            const name = (this.welcomeInput && this.welcomeInput.value.trim()) || '?';
            this.welcomeAvatarPreview.className = `comp-avatar av-${safeAvatarColor(this.welcomeSelectedColor)} lg`;
            this.welcomeAvatarPreview.textContent = getInitials(name);
        }

        updateSettingsPreview() {
            if (!this.settingsAvatarPreview) return;
            const name = (this.settingsNameInput && this.settingsNameInput.value.trim()) || this.profile.name || '?';
            this.settingsAvatarPreview.className = `comp-avatar av-${safeAvatarColor(this.settingsSelectedColor)} md`;
            this.settingsAvatarPreview.textContent = getInitials(name);
        }

        syncSettingsBlock() {
            if (this.settingsNameInput) this.settingsNameInput.value = this.profile.name || '';
            this.settingsSelectedColor = this.profile.avatarColor || 'blue';
            this.renderColorPicker(this.settingsColorPicker, this.settingsSelectedColor);
            this.updateSettingsPreview();
            if (this.settingsProfileStatus) {
                if (this.profile.name && this.profile.pendingSync) {
                    this.settingsProfileStatus.textContent = "Oflayn saqlangan — internet ulanganda reytingga qo'shiladi.";
                } else if (this.profile.name) {
                    const rankTxt = this.summary.dayRank ? `Bugungi o'rningiz: #${this.summary.dayRank}` : "Musobaqa profili faol";
                    this.settingsProfileStatus.textContent = rankTxt;
                } else {
                    this.settingsProfileStatus.textContent = "Ismingizni kiriting va kunlik reytingda qatnashing.";
                }
            }
        }

        // =====================================================================
        // STARTUP & WELCOME MODAL
        // =====================================================================
        start() {
            if (!this.profile.name && !this.profile.dismissed) {
                setTimeout(() => {
                    if (!this.profile.name && !this.profile.dismissed && !document.querySelector('.modal-backdrop:not(.hidden)')) {
                        this.openWelcomeModal();
                    }
                }, 280);
            } else if (this.profile.pendingSync && this.profile.name) {
                this.syncPendingProfile().then(() => this.flushQueue(true));
            } else if (this.profile.token) {
                this.refreshProfileSummary();
                if (this.queue.events.length) {
                    this.scheduleFlush(1000);
                }
            }
        }

        openWelcomeModal(onComplete) {
            this.afterProfileCallback = typeof onComplete === 'function' ? onComplete : null;
            if (!this.welcomeModal) return;
            this.welcomeSelectedColor = this.profile.avatarColor || 'blue';
            if (this.welcomeInput) this.welcomeInput.value = this.profile.name || '';
            if (this.welcomeError) this.welcomeError.textContent = '';
            this.renderColorPicker(this.welcomeColorPicker, this.welcomeSelectedColor);
            this.updateWelcomePreview();
            this.welcomeModal.classList.remove('hidden');
            if (this.welcomeInput && global.innerWidth > 768) {
                setTimeout(() => this.welcomeInput.focus(), 60);
            }
        }

        dismissWelcomeModal() {
            this.afterProfileCallback = null;
            if (!this.profile.name) {
                this.profile.dismissed = true;
                this.saveProfileLocal();
            }
            if (this.welcomeModal) this.welcomeModal.classList.add('hidden');
        }

        isWelcomeOpen() {
            return Boolean(this.welcomeModal && !this.welcomeModal.classList.contains('hidden'));
        }

        validateName(raw) {
            const clean = String(raw || '').replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
            const len = Array.from(clean).length;
            if (len < 2 || len > 24) {
                return { error: "Ism 2 dan 24 tagacha belgidan iborat bo'lishi kerak." };
            }
            return { name: clean };
        }

        async handleWelcomeSubmit(e) {
            e.preventDefault();
            const checked = this.validateName(this.welcomeInput ? this.welcomeInput.value : '');
            if (checked.error) {
                if (this.welcomeError) this.welcomeError.textContent = checked.error;
                return;
            }
            if (this.welcomeSubmitBtn) this.welcomeSubmitBtn.disabled = true;
            const res = await this.saveProfile(checked.name, this.welcomeSelectedColor);
            if (this.welcomeSubmitBtn) this.welcomeSubmitBtn.disabled = false;

            if (res.validationError) {
                if (this.welcomeError) this.welcomeError.textContent = res.validationError;
                return;
            }

            if (this.welcomeModal) this.welcomeModal.classList.add('hidden');
            this.app.audio.sfx('correct');
            if (res.offline) {
                this.app.showToast("Ism saqlandi! Server ulanganda reytingga qo'shiladi.");
            } else {
                this.app.showToast(`Xush kelibsiz, ${this.profile.name}!`);
            }

            const cb = this.afterProfileCallback;
            this.afterProfileCallback = null;
            if (typeof cb === 'function') cb(res);
            else if (this.app.currentView === 'competition') this.refreshActiveTab(true);
        }

        async handleSettingsProfileSubmit(e) {
            e.preventDefault();
            const checked = this.validateName(this.settingsNameInput ? this.settingsNameInput.value : '');
            if (checked.error) {
                this.app.showToast(checked.error);
                return;
            }
            if (this.settingsSaveBtn) this.settingsSaveBtn.disabled = true;
            const res = await this.saveProfile(checked.name, this.settingsSelectedColor);
            if (this.settingsSaveBtn) this.settingsSaveBtn.disabled = false;

            if (res.validationError) {
                this.app.showToast(res.validationError);
                return;
            }
            this.app.audio.sfx('correct');
            this.app.showToast(res.offline ? "Profil lokal saqlandi, onlaynda sinxronlanadi." : "Profil yangilandi!");
            this.syncSettingsBlock();
            if (this.app.currentView === 'competition') this.refreshActiveTab(true);
        }

        // =====================================================================
        // API CALLS
        // =====================================================================
        async apiFetch(path, options = {}) {
            const url = this.getApiBase() + path;
            const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
            if (this.profile.token && options.auth !== false) {
                headers['Authorization'] = `Bearer ${this.profile.token}`;
            }
            const res = await fetch(url, {
                method: options.method || 'GET',
                headers,
                body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
                keepalive: Boolean(options.keepalive)
            });
            const data = await res.json().catch(() => null);
            return { ok: res.ok, status: res.status, data };
        }

        async saveProfile(name, avatarColor) {
            const color = safeAvatarColor(avatarColor);
            this.profile.name = name;
            this.profile.avatarColor = color;
            this.profile.dismissed = false;
            this.profile.pendingSync = true;
            this.saveProfileLocal();
            this.updateHeaderPill();
            this.renderProfileStrip();

            return this.syncPendingProfile(true);
        }

        async syncPendingProfile(surfaceValidation) {
            if (!this.profile.name || !this.profile.pendingSync) return { ok: true };
            try {
                let res;
                if (this.profile.token) {
                    res = await this.apiFetch('/api/profile/update', {
                        method: 'POST',
                        body: { name: this.profile.name, avatarColor: this.profile.avatarColor }
                    });
                    if (res.status === 401) {
                        // Stale token — recreate profile seamlessly
                        this.profile.token = '';
                        this.profile.id = '';
                        res = await this.apiFetch('/api/profile', {
                            method: 'POST',
                            auth: false,
                            body: { name: this.profile.name, avatarColor: this.profile.avatarColor }
                        });
                    }
                } else {
                    res = await this.apiFetch('/api/profile', {
                        method: 'POST',
                        auth: false,
                        body: { name: this.profile.name, avatarColor: this.profile.avatarColor }
                    });
                }

                if (res.ok && res.data && res.data.profile) {
                    this.profile.id = res.data.profile.id || this.profile.id;
                    if (res.data.token) this.profile.token = res.data.token;
                    this.profile.name = res.data.profile.name || this.profile.name;
                    this.profile.avatarColor = safeAvatarColor(res.data.profile.avatarColor);
                    this.profile.pendingSync = false;
                    this.saveProfileLocal();
                    this.updateHeaderPill();
                    this.renderProfileStrip();
                    this.syncSettingsBlock();
                    if (this.queue.events.length) this.scheduleFlush(500);
                    return { ok: true };
                }

                if (res.status === 400 && surfaceValidation) {
                    const msg = (res.data && res.data.error && res.data.error.message) || "Ma'lumot noto'g'ri.";
                    return { ok: false, validationError: msg };
                }
                return { ok: false, offline: true, status: res.status };
            } catch (_) {
                return { ok: false, offline: true };
            }
        }

        async refreshProfileSummary() {
            if (!this.profile.token) return;
            try {
                const res = await this.apiFetch('/api/profile');
                if (res.ok && res.data && res.data.profile) {
                    this.profile.id = res.data.profile.id;
                    this.profile.name = res.data.profile.name;
                    this.profile.avatarColor = safeAvatarColor(res.data.profile.avatarColor);
                    this.profile.pendingSync = false;
                    this.saveProfileLocal();
                    this.summary = {
                        dayXp: Number(res.data.dayXp || 0),
                        dayWords: Number(res.data.dayWords || 0),
                        dayRank: res.data.dayRank ? Number(res.data.dayRank) : null,
                        weekXp: Number(res.data.weekXp || 0),
                        allXp: Number(res.data.allXp || 0),
                        challengeDone: Boolean(res.data.challengeDone)
                    };
                    this.updateHeaderPill();
                    this.syncSettingsBlock();
                    if (this.app.currentView === 'competition') this.renderProfileStrip();
                } else if (res.status === 401) {
                    this.profile.token = '';
                    this.profile.pendingSync = Boolean(this.profile.name);
                    this.saveProfileLocal();
                }
            } catch (_) { }
        }

        // =====================================================================
        // XP TRACKING (NO STREAKS, STRICTLY CORRECT EXERCISES)
        // =====================================================================
        ensureSeenToday() {
            const today = getUztDateKey();
            if (this.seen.dayKey !== today) {
                this.seen = { dayKey: today, keys: [] };
                this.saveSeenLocal();
            }
        }

        recordExercise(mode, wordId, options = {}) {
            if (!MODE_XP[mode]) return { queued: false, xp: 0 };
            this.ensureSeenToday();

            let wordsCount = 0;
            if (mode === 'quiz' || mode === 'fill' || mode === 'writing') {
                const idKey = wordId ? `${mode}:${String(wordId).trim().toLowerCase()}` : '';
                if (idKey && this.seen.keys.includes(idKey)) {
                    return { queued: false, xp: 0 };
                }
                if (idKey) {
                    this.seen.keys.push(idKey);
                    this.saveSeenLocal();
                }
                wordsCount = 1;
            } else if (mode === 'match') {
                const ids = Array.isArray(options.wordIds) ? options.wordIds : [];
                let fresh = 0;
                for (const id of ids) {
                    const k = `match:${String(id).trim().toLowerCase()}`;
                    if (!this.seen.keys.includes(k)) {
                        this.seen.keys.push(k);
                        fresh++;
                    }
                }
                if (ids.length > 0 && fresh === 0) {
                    return { queued: false, xp: 0 };
                }
                if (fresh > 0) this.saveSeenLocal();
                wordsCount = Math.min(6, fresh || Number(options.wordsCount) || 0);
            } else if (mode === 'goal') {
                if (this.seen.keys.includes('goal:daily')) {
                    return { queued: false, xp: 0 };
                }
                this.seen.keys.push('goal:daily');
                this.saveSeenLocal();
                wordsCount = 0;
            }

            const existing = this.queue.events.find(e => e.mode === mode);
            if (existing) {
                if (mode === 'goal') return { queued: false, xp: 0 };
                existing.count += 1;
                existing.wordsCount += wordsCount;
            } else {
                this.queue.events.push({ mode, count: 1, wordsCount });
            }
            if (!this.queue.batchId) this.queue.batchId = randomBatchId();
            this.saveQueueLocal();

            const earned = MODE_XP[mode];
            this.pulseRankPill(`+${earned} XP`);
            this.renderHomeBanner();
            this.scheduleFlush(options.immediate ? 450 : 4500);
            return { queued: true, xp: earned };
        }

        scheduleFlush(delayMs) {
            clearTimeout(this.flushTimer);
            this.flushTimer = setTimeout(() => this.flushQueue(false), delayMs);
        }

        async flushQueue(force, useKeepalive) {
            if (this.flushing) return this.flushPromise;
            if (!this.queue.events.length) return;
            if (this.profile.pendingSync && this.profile.name && !useKeepalive) {
                await this.syncPendingProfile(false);
            }
            if (!this.profile.token) return;

            const MAX_COUNT = { quiz: 30, fill: 30, writing: 30, match: 10, goal: 1 };
            const MAX_WORDS_PER = { quiz: 1, fill: 1, writing: 1, match: 6, goal: 0 };
            const batchEvents = [];
            let truncated = false;
            for (const e of this.queue.events) {
                const cap = MAX_COUNT[e.mode] || 1;
                const takeCount = Math.min(cap, e.count);
                if (takeCount < e.count) truncated = true;
                const maxW = takeCount * (MAX_WORDS_PER[e.mode] || 0);
                const takeWords = Math.min(maxW, Math.max(0, e.wordsCount || 0));
                batchEvents.push({ mode: e.mode, count: takeCount, wordsCount: takeWords });
            }

            this.flushing = true;
            const snapshot = {
                batchId: this.queue.batchId || randomBatchId(),
                events: batchEvents
            };
            this.flushPromise = (async () => {
                try {
                    const res = await this.apiFetch('/api/score', {
                        method: 'POST',
                        body: snapshot,
                        keepalive: Boolean(useKeepalive)
                    });
                    if (res.ok && res.data) {
                        for (const sent of snapshot.events) {
                            const cur = this.queue.events.find(e => e.mode === sent.mode);
                            if (!cur) continue;
                            cur.count -= sent.count;
                            cur.wordsCount = Math.max(0, cur.wordsCount - sent.wordsCount);
                        }
                        this.queue.events = this.queue.events.filter(e => e.count > 0);
                        this.queue.batchId = this.queue.events.length ? randomBatchId() : '';
                        this.saveQueueLocal();

                        if (typeof res.data.dayXp === 'number') this.summary.dayXp = res.data.dayXp;
                        if (typeof res.data.dayWords === 'number') this.summary.dayWords = res.data.dayWords;
                        if (res.data.dayRank !== undefined) this.summary.dayRank = res.data.dayRank;
                        this.updateHeaderPill();
                        if (this.app.currentView === 'competition' && this.activeTab === 'leaderboard') {
                            this.renderProfileStrip();
                        }
                        if (this.queue.events.length || truncated) this.scheduleFlush(1800);
                    } else if (res.status === 401) {
                        this.profile.token = '';
                        this.profile.pendingSync = Boolean(this.profile.name);
                        this.saveProfileLocal();
                    } else if (res.status === 429) {
                        this.scheduleFlush(2500);
                    }
                } catch (_) {
                    // Keep queue in localStorage for next retry
                } finally {
                    this.flushing = false;
                    this.flushPromise = null;
                }
            })();
            return this.flushPromise;
        }

        // =====================================================================
        // HEADER PILL
        // =====================================================================
        updateHeaderPill() {
            if (!this.rankPillBtn || !this.rankPillText) return;
            if (this.summary.dayRank) {
                this.rankPillText.textContent = `#${this.summary.dayRank}`;
                this.rankPillBtn.classList.add('has-rank');
                this.rankPillBtn.title = `Bugungi o'rningiz: #${this.summary.dayRank} (${this.summary.dayXp} XP)`;
            } else {
                this.rankPillText.textContent = 'Reyting';
                this.rankPillBtn.classList.remove('has-rank');
                this.rankPillBtn.title = 'Musobaqa va kunlik reyting';
            }
            this.renderHomeBanner();
        }

        renderHomeBanner() {
            if (!this.homeCompBanner) return;
            const pendingXp = this.queue.events.reduce((s, e) => s + e.count * (MODE_XP[e.mode] || 0), 0);
            const displayXp = this.summary.dayXp + pendingXp;

            if (!this.profile.name) {
                this.homeCompBanner.className = 'home-comp-banner is-guest';
                this.homeCompBanner.innerHTML = `
                    <div class="hcb-main">
                        <span class="hcb-ico" aria-hidden="true"><i class="fa-solid fa-trophy"></i></span>
                        <div class="hcb-copy">
                            <strong>Kunlik musobaqa</strong>
                            <span>Mashqlar va 10 savollik Challenge bilan reytingda o'rningizni ko'ring</span>
                        </div>
                    </div>
                    <div class="hcb-actions">
                        <button type="button" class="hcb-link" data-home-comp="leaderboard">Reyting</button>
                        <button type="button" class="hcb-cta" data-home-comp="join">Qo'shilish</button>
                    </div>
                `;
                return;
            }

            if (this.summary.challengeDone) {
                const title = this.summary.dayRank
                    ? `Bugungi o'rningiz: #${this.summary.dayRank}`
                    : `Bugun: ${displayXp} XP`;
                const sub = this.summary.dayRank
                    ? `${displayXp} XP · Kunlik Challenge yakunlandi`
                    : 'Kunlik Challenge yakunlandi · Mashqlar bilan XP oshiring';
                this.homeCompBanner.className = 'home-comp-banner is-done';
                this.homeCompBanner.innerHTML = `
                    <div class="hcb-main">
                        <span class="hcb-ico done" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                        <div class="hcb-copy">
                            <strong>${esc(title)}</strong>
                            <span>${esc(sub)}</span>
                        </div>
                    </div>
                    <div class="hcb-actions single">
                        <button type="button" class="hcb-link" data-home-comp="leaderboard">Reytingni ko'rish <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>
                    </div>
                `;
                return;
            }

            const parts = [];
            if (this.profile.pendingSync) {
                parts.push('Oflayn saqlandi');
            } else if (displayXp > 0) {
                parts.push(`Bugun: ${displayXp} XP`);
                if (this.summary.dayRank) parts.push(`O'rin: #${this.summary.dayRank}`);
            } else {
                parts.push("Bugun hali ball yo'q");
            }
            parts.push('10 ta umumiy savol');

            this.homeCompBanner.className = 'home-comp-banner is-ready';
            this.homeCompBanner.innerHTML = `
                <div class="hcb-main">
                    <span class="hcb-ico" aria-hidden="true">
                        <i class="fa-solid fa-trophy"></i>
                        <i class="hcb-dot"></i>
                    </span>
                    <div class="hcb-copy">
                        <strong>Kunlik Challenge tayyor</strong>
                        <span>${esc(parts.join(' · '))}</span>
                    </div>
                </div>
                <div class="hcb-actions">
                    <button type="button" class="hcb-link" data-home-comp="leaderboard">Reyting</button>
                    <button type="button" class="hcb-cta" data-home-comp="challenge">Boshlash</button>
                </div>
            `;
        }

        pulseRankPill(label) {
            if (!this.rankPillBtn) return;
            this.rankPillBtn.classList.remove('xp-pop');
            void this.rankPillBtn.offsetWidth;
            this.rankPillBtn.classList.add('xp-pop');
            const badge = document.getElementById('rankXpFloat');
            if (badge) {
                badge.textContent = label;
                badge.classList.remove('show');
                void badge.offsetWidth;
                badge.classList.add('show');
            }
        }

        // =====================================================================
        // VIEW LIFECYCLE
        // =====================================================================
        async openView() {
            this.renderProfileStrip();
            this.updateTabButtons();
            if (this.profile.pendingSync && this.profile.name) {
                await this.syncPendingProfile(false);
            }
            if (this.queue.events.length) {
                await this.flushQueue(true);
            }
            await this.refreshActiveTab(true);
        }

        leaveView() {
            this.stopChallengeTimer();
        }

        setTab(tab) {
            this.activeTab = tab === 'challenge' ? 'challenge' : 'leaderboard';
            if (this.activeTab !== 'challenge') this.stopChallengeTimer();
            this.updateTabButtons();
            this.refreshActiveTab(false);
        }

        updateTabButtons() {
            if (!this.compTabGroup) return;
            this.compTabGroup.querySelectorAll('[data-comp-tab]').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.compTab === this.activeTab);
            });
        }

        async refreshActiveTab(fresh) {
            if (this.activeTab === 'leaderboard') {
                await this.loadLeaderboard(fresh);
            } else {
                await this.loadChallenge(fresh);
            }
        }

        renderProfileStrip() {
            if (!this.compProfileStrip) return;
            if (!this.profile.name) {
                this.compProfileStrip.innerHTML = `
                    <div class="comp-join-card">
                        <div class="comp-join-copy">
                            <span class="comp-join-ico"><i class="fa-solid fa-trophy"></i></span>
                            <div>
                                <strong>Musobaqaga qo'shiling</strong>
                                <p>Ismingizni kiriting va kunlik mashqlardan XP yig'ib o'rningizni ko'ring.</p>
                            </div>
                        </div>
                        <button type="button" class="btn btn-primary btn-sm" id="btnCompJoin">Ism kiritish</button>
                    </div>
                `;
                return;
            }

            const rankText = this.summary.dayRank ? `#${this.summary.dayRank}` : '—';
            const syncBadge = this.profile.pendingSync
                ? '<span class="comp-sync-pill">Oflayn saqlandi</span>'
                : '';
            const pendingXp = this.queue.events.reduce((s, e) => s + e.count * (MODE_XP[e.mode] || 0), 0);
            const displayXp = this.summary.dayXp + pendingXp;

            this.compProfileStrip.innerHTML = `
                <div class="comp-me-strip">
                    <div class="comp-me-left">
                        ${renderAvatar(this.profile.name, this.profile.avatarColor, 'md')}
                        <div class="comp-me-meta">
                            <div class="comp-me-name-row">
                                <strong>${esc(this.profile.name)}</strong>
                                ${syncBadge}
                            </div>
                            <span>Bugun: <b>${displayXp} XP</b> · O'rin: <b>${rankText}</b></span>
                        </div>
                    </div>
                    <button type="button" class="btn btn-soft btn-sm" id="btnCompEditProfile">
                        <i class="fa-solid fa-pen"></i>
                        <span>Tahrirlash</span>
                    </button>
                </div>
            `;
        }

        // =====================================================================
        // LEADERBOARD TAB
        // =====================================================================
        async loadLeaderboard(fresh) {
            this.leaderboardLoading = true;
            this.leaderboardError = '';
            this.renderLeaderboard();
            try {
                const res = await this.apiFetch(`/api/leaderboard?period=${encodeURIComponent(this.period)}${fresh ? '&fresh=1' : ''}`);
                if (res.ok && res.data) {
                    this.leaderboardData = res.data;
                    if (this.period === 'day' && res.data.me) {
                        this.summary.dayXp = Number(res.data.me.xp || 0);
                        this.summary.dayWords = Number(res.data.me.wordsCount || 0);
                        this.summary.dayRank = res.data.me.rank ? Number(res.data.me.rank) : null;
                        this.updateHeaderPill();
                        this.renderProfileStrip();
                    }
                } else {
                    this.leaderboardError = (res.data && res.data.error && res.data.error.message) || "Reytingni yuklab bo'lmadi.";
                }
            } catch (_) {
                this.leaderboardError = "Internet aloqasi yo'q yoki serverga ulanib bo'lmadi.";
            } finally {
                this.leaderboardLoading = false;
                if (this.activeTab === 'leaderboard') this.renderLeaderboard();
            }
        }

        renderLeaderboard() {
            if (!this.compBody) return;
            const total = this.leaderboardData ? this.leaderboardData.totalParticipants : 0;
            const resetNote = this.period === 'day' && this.leaderboardData && this.leaderboardData.msUntilReset
                ? `Yangilanish: ${formatCountdown(this.leaderboardData.msUntilReset)}`
                : this.period === 'week'
                    ? 'Haftalik (Du–Ya)'
                    : 'Barcha vaqt';

            let content = '';
            if (this.leaderboardLoading && !this.leaderboardData) {
                content = `
                    <div class="study-card comp-state-card">
                        <div class="apple-spinner"></div>
                        <p>Reyting yuklanmoqda...</p>
                    </div>
                `;
            } else if (this.leaderboardError) {
                content = `
                    <div class="study-card comp-state-card">
                        <div class="empty-orb"><i class="fa-solid fa-wifi"></i></div>
                        <h3>Yuklab bo'lmadi</h3>
                        <p>${esc(this.leaderboardError)}</p>
                        <button type="button" class="btn btn-primary btn-sm" data-comp-act="refresh-lb">Qayta urinish</button>
                    </div>
                `;
            } else if (!this.leaderboardData || !this.leaderboardData.top.length) {
                content = `
                    <div class="study-card comp-state-card">
                        <div class="empty-orb"><i class="fa-solid fa-trophy"></i></div>
                        <h3>Hali ball yig'ilmagan</h3>
                        <p>Birinchi bo'lib mashq bajaring yoki Kunlik Challenge'ni yeching va jadvalga kiring!</p>
                        <div class="quick-launch-row" style="justify-content:center;">
                            <button type="button" class="btn btn-primary btn-sm" data-comp-go="quiz">Test yechish</button>
                            <button type="button" class="btn btn-soft btn-sm" data-comp-go="writing">Yozish mashqi</button>
                            <button type="button" class="btn btn-soft btn-sm" data-comp-act="open-challenge">Kunlik Challenge</button>
                        </div>
                    </div>
                `;
            } else {
                const top = this.leaderboardData.top;
                const me = this.leaderboardData.me;
                const hasPodium = top.length >= 3;
                const podium = hasPodium ? this.renderPodium(top.slice(0, 3)) : '';
                const listRows = hasPodium ? top.slice(3) : top;
                const rowsHtml = listRows.map(row => this.renderLeaderboardRow(row, this.profile.id && row.userId === this.profile.id)).join('');
                const meInTop = me && top.some(r => r.userId === me.userId);
                const pinnedMe = (me && !meInTop) ? `
                    <div class="comp-me-divider"><span>Sizning o'rningiz</span></div>
                    ${this.renderLeaderboardRow({
                        rank: me.rank || '—',
                        userId: me.userId,
                        name: me.name,
                        avatarColor: me.avatarColor,
                        xp: me.xp,
                        wordsCount: me.wordsCount
                    }, true)}
                ` : '';

                const listCard = (rowsHtml || pinnedMe) ? `
                    <div class="study-card comp-list-card">
                        <div class="comp-list">${rowsHtml}${pinnedMe}</div>
                    </div>
                ` : '';

                content = `${podium}${listCard}`;
            }

            this.compBody.innerHTML = `
                <div class="comp-subbar">
                    <div class="seg-group" id="compPeriodGroup">
                        <button type="button" class="seg-btn${this.period === 'day' ? ' active' : ''}" data-comp-period="day">Bugun</button>
                        <button type="button" class="seg-btn${this.period === 'week' ? ' active' : ''}" data-comp-period="week">Bu hafta</button>
                        <button type="button" class="seg-btn${this.period === 'all' ? ' active' : ''}" data-comp-period="all">Umumiy</button>
                    </div>
                    <div class="comp-subbar-meta">
                        <span class="metric-pill">${esc(resetNote)}</span>
                        <span class="metric-pill score">Jami: ${total}</span>
                        <button type="button" class="mini-btn" data-comp-act="refresh-lb" title="Yangilash" aria-label="Yangilash">
                            <i class="fa-solid fa-rotate-right${this.leaderboardLoading ? ' fa-spin' : ''}"></i>
                        </button>
                    </div>
                </div>
                ${content}
                <div class="comp-rules-note">
                    <span><strong>XP qoidalari:</strong></span>
                    <span>Test <b>+3</b></span>
                    <span>Gap <b>+4</b></span>
                    <span>Yozish <b>+5</b></span>
                    <span>Moslashtirish <b>+10</b></span>
                    <span>Kunlik maqsad <b>+20</b></span>
                    <span>Challenge <b>+5</b> (+15 bonus)</span>
                </div>
            `;
        }

        renderPodium(top3) {
            // Order: 2nd (left), 1st (center), 3rd (right)
            const order = [top3[1], top3[0], top3[2]];
            const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };
            return `
                <div class="comp-podium">
                    ${order.map(r => {
                        const isMe = this.profile.id && r.userId === this.profile.id;
                        return `
                            <div class="podium-slot place-${r.rank}${isMe ? ' is-me' : ''}">
                                <div class="podium-medal">${medals[r.rank]}</div>
                                ${renderAvatar(r.name, r.avatarColor, r.rank === 1 ? 'lg' : 'md')}
                                <div class="podium-name" title="${esc(r.name)}">${esc(r.name)}</div>
                                <div class="podium-xp">${r.xp} XP</div>
                                <div class="podium-sub">${r.wordsCount} so'z</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }

        renderLeaderboardRow(row, isMe) {
            const medal = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : row.rank;
            return `
                <div class="comp-row${isMe ? ' is-me' : ''}">
                    <span class="comp-rank${row.rank <= 3 ? ' top' : ''}">${medal}</span>
                    ${renderAvatar(row.name, row.avatarColor, 'sm')}
                    <div class="comp-row-info">
                        <strong class="comp-row-name">${esc(row.name)}${isMe ? ' <span class="comp-you-tag">Siz</span>' : ''}</strong>
                        <span class="comp-row-sub">${Number(row.wordsCount || 0)} ta so'z</span>
                    </div>
                    <span class="comp-row-xp">${Number(row.xp || 0)} XP</span>
                </div>
            `;
        }

        // =====================================================================
        // DAILY CHALLENGE TAB
        // =====================================================================
        async loadChallenge(fresh) {
            this.challengeLoading = true;
            this.challengeError = '';
            this.stopChallengeTimer();
            this.renderChallenge();
            try {
                const res = await this.apiFetch(`/api/challenge/today${fresh ? '?fresh=1' : ''}`);
                if (res.ok && res.data) {
                    this.challengeData = res.data;
                    this.challengeClockOffsetMs = Number(res.data.serverNow || Date.now()) - Date.now();
                    if (res.data.attempt && res.data.attempt.status === 'started') {
                        const total = Number(res.data.total || 10);
                        this.challengeAnswers = this.loadChallengeDraft(res.data.dayKey, total);
                        const firstUnanswered = this.challengeAnswers.findIndex(v => v === -1);
                        this.challengeIdx = firstUnanswered === -1 ? total - 1 : firstUnanswered;
                        this.startChallengeTimer();
                    } else if (res.data.attempt && res.data.attempt.status === 'completed') {
                        this.summary.challengeDone = true;
                        this.clearChallengeDraft();
                        this.renderHomeBanner();
                    }
                } else {
                    this.challengeError = (res.data && res.data.error && res.data.error.message) || "Challenge yuklab bo'lmadi.";
                }
            } catch (_) {
                this.challengeError = "Internet aloqasi yo'q yoki serverga ulanib bo'lmadi.";
            } finally {
                this.challengeLoading = false;
                if (this.activeTab === 'challenge') this.renderChallenge();
            }
        }

        async startChallenge() {
            if (!this.profile.name) {
                this.openWelcomeModal((r) => {
                    if (r && r.ok) this.startChallenge();
                });
                return;
            }
            if (this.profile.pendingSync || !this.profile.token) {
                const sync = await this.syncPendingProfile(false);
                if (!sync.ok) {
                    this.app.showToast("Challenge uchun internetga ulaning.");
                    return;
                }
            }

            if (this.challengeStarting) return;
            this.challengeStarting = true;
            try {
                const res = await this.apiFetch('/api/challenge/start', { method: 'POST', body: {} });
                if (res.ok && res.data) {
                    this.challengeClockOffsetMs = Number(res.data.serverNow || Date.now()) - Date.now();
                    this.challengeData = Object.assign({}, this.challengeData || {}, {
                        dayKey: res.data.dayKey,
                        total: res.data.total,
                        questions: res.data.questions,
                        attempt: {
                            status: 'started',
                            startedAt: res.data.startedAt,
                            total: res.data.total
                        }
                    });
                    this.challengeAnswers = this.loadChallengeDraft(res.data.dayKey, res.data.total);
                    this.saveChallengeDraft(res.data.dayKey);
                    this.challengeIdx = 0;
                    this.challengeShowReview = false;
                    this.startChallengeTimer();
                    this.renderChallenge();
                } else {
                    const msg = (res.data && res.data.error && res.data.error.message) || "Boshlab bo'lmadi.";
                    this.app.showToast(msg);
                    if (res.status === 409) this.loadChallenge(true);
                }
            } catch (_) {
                this.app.showToast("Serverga ulanib bo'lmadi.");
            } finally {
                this.challengeStarting = false;
            }
        }

        pickChallengeOption(optIdx) {
            if (!this.challengeData || !this.challengeData.attempt || this.challengeData.attempt.status !== 'started') return;
            if (this.challengeSubmitting) return;
            this.challengeAnswers[this.challengeIdx] = optIdx;
            this.saveChallengeDraft(this.challengeData.dayKey);
            this.app.audio.sfx('tap');
            this.app.haptic(8);
            this.renderChallenge();
        }

        async submitChallenge() {
            if (this.challengeSubmitting || !this.challengeData) return;
            const unanswered = this.challengeAnswers.filter(v => v === -1).length;
            if (unanswered > 0) {
                const first = this.challengeAnswers.indexOf(-1);
                this.challengeIdx = first;
                this.renderChallenge();
                this.app.showToast(`Yana ${unanswered} ta savol javobsiz.`);
                return;
            }
            this.challengeSubmitting = true;
            this.renderChallenge();
            try {
                const res = await this.apiFetch('/api/challenge/submit', {
                    method: 'POST',
                    body: { answers: this.challengeAnswers }
                });
                if (res.ok && res.data) {
                    this.stopChallengeTimer();
                    this.clearChallengeDraft();
                    this.challengeData.attempt = {
                        status: 'completed',
                        score: res.data.score,
                        total: res.data.total,
                        durationMs: res.data.durationMs,
                        xpAwarded: res.data.xpAwarded
                    };
                    this.challengeData.questions = null;
                    this.challengeData.review = res.data.review;
                    this.challengeData.myRank = res.data.rank;
                    this.challengeData.top = res.data.top;
                    this.challengeData.totalParticipants = res.data.totalParticipants;
                    this.summary.challengeDone = true;
                    this.challengeShowReview = false;
                    this.renderHomeBanner();
                    this.app.audio.sfx('win');
                    this.app.fireConfetti();
                    this.refreshProfileSummary();
                    if (res.data.xpAwarded > 0) {
                        this.pulseRankPill(`+${res.data.xpAwarded} XP`);
                    }
                } else {
                    const msg = (res.data && res.data.error && res.data.error.message) || "Natijani yuborib bo'lmadi.";
                    this.app.showToast(msg);
                    if (res.status === 409) await this.loadChallenge(true);
                }
            } catch (_) {
                this.app.showToast("Internet aloqasi uzildi. Qayta yuboring.");
            } finally {
                this.challengeSubmitting = false;
                if (this.activeTab === 'challenge') this.renderChallenge();
            }
        }

        startChallengeTimer() {
            this.stopChallengeTimer();
            const tick = () => {
                const el = document.getElementById('challengeTimerText');
                if (!el || !this.challengeData || !this.challengeData.attempt) return;
                const elapsed = (Date.now() + this.challengeClockOffsetMs) - Number(this.challengeData.attempt.startedAt || 0);
                el.textContent = formatClock(Math.max(0, elapsed));
            };
            tick();
            this.challengeTimer = setInterval(tick, 500);
        }

        stopChallengeTimer() {
            if (this.challengeTimer) {
                clearInterval(this.challengeTimer);
                this.challengeTimer = null;
            }
        }

        renderChallenge() {
            if (!this.compBody) return;

            if (this.challengeLoading && !this.challengeData) {
                this.compBody.innerHTML = `
                    <div class="study-card comp-state-card">
                        <div class="apple-spinner"></div>
                        <p>Kunlik challenge yuklanmoqda...</p>
                    </div>
                `;
                return;
            }

            if (this.challengeError) {
                this.compBody.innerHTML = `
                    <div class="study-card comp-state-card">
                        <div class="empty-orb"><i class="fa-solid fa-wifi"></i></div>
                        <h3>Yuklab bo'lmadi</h3>
                        <p>${esc(this.challengeError)}</p>
                        <button type="button" class="btn btn-primary btn-sm" data-comp-act="refresh-ch">Qayta urinish</button>
                    </div>
                `;
                return;
            }

            const data = this.challengeData;
            if (!data) return;

            // Active quiz view
            if (data.attempt && data.attempt.status === 'started' && Array.isArray(data.questions)) {
                const qs = data.questions;
                const q = qs[this.challengeIdx] || qs[0];
                const answeredCount = this.challengeAnswers.filter(v => v !== -1).length;
                const pct = Math.round((answeredCount / qs.length) * 100);
                const picked = this.challengeAnswers[this.challengeIdx];
                const elapsed = (Date.now() + this.challengeClockOffsetMs) - Number(data.attempt.startedAt || 0);
                const label = q.direction === 'en-uz' ? "O'zbekcha tarjimasini toping" : "Inglizcha so'zni toping";
                const isLast = this.challengeIdx === qs.length - 1;

                this.compBody.innerHTML = `
                    <div class="session-meta">
                        <span>Savol ${this.challengeIdx + 1} / ${qs.length}</span>
                        <div class="badge-row">
                            <span class="metric-pill"><i class="fa-regular fa-clock"></i> <span id="challengeTimerText">${formatClock(elapsed)}</span></span>
                            <span class="metric-pill score">Javob: ${answeredCount}/${qs.length}</span>
                        </div>
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill-primary" style="width:${pct}%"></div>
                    </div>
                    <div class="study-card">
                        <div>
                            <div class="wc-top" style="margin-bottom:8px;">
                                <span class="prompt-label">${label}</span>
                                <span class="sec-tag">${esc(q.tag)}</span>
                            </div>
                            <div class="prompt-row">
                                <div class="prompt-word">${esc(q.prompt)}</div>
                                ${q.audioWord ? `<button type="button" class="speak-circle" id="chSpeakBtn" title="Talaffuzni tinglash">${SPEAKER_SVG}</button>` : ''}
                            </div>
                        </div>
                        <div class="options-grid">
                            ${q.options.map((opt, i) => `
                                <button type="button" class="opt-btn${picked === i ? ' selected' : ''}" data-ch-opt="${i}" ${this.challengeSubmitting ? 'disabled' : ''}>
                                    <span class="opt-key">${i + 1}</span>
                                    <span>${esc(opt)}</span>
                                </button>
                            `).join('')}
                        </div>
                        <div class="ch-dots" aria-label="Savollar">
                            ${qs.map((_, i) => `
                                <button type="button" class="ch-dot${i === this.challengeIdx ? ' current' : ''}${this.challengeAnswers[i] !== -1 ? ' done' : ''}"
                                    data-ch-jump="${i}" aria-label="Savol ${i + 1}">${i + 1}</button>
                            `).join('')}
                        </div>
                        <div class="ch-nav-row">
                            <button type="button" class="btn btn-soft" data-ch-nav="prev" ${this.challengeIdx === 0 || this.challengeSubmitting ? 'disabled' : ''}>← Oldingi</button>
                            ${isLast
                                ? `<button type="button" class="btn btn-primary" data-ch-nav="submit" ${this.challengeSubmitting ? 'disabled' : ''}>${this.challengeSubmitting ? 'Tekshirilmoqda...' : 'Natijani yuborish'}</button>`
                                : `<button type="button" class="btn btn-primary" data-ch-nav="next" ${this.challengeSubmitting ? 'disabled' : ''}>Keyingi →</button>`}
                        </div>
                    </div>
                `;
                return;
            }

            // Hero / Completed summary + Leaderboard
            let topCard = '';
            if (data.attempt && data.attempt.status === 'completed') {
                const a = data.attempt;
                const pct = a.total ? Math.round((a.score / a.total) * 100) : 0;
                const reviewHtml = (this.challengeShowReview && Array.isArray(data.review)) ? `
                    <div class="ch-review-list">
                        ${data.review.map(r => `
                            <div class="ch-review-item ${r.correct ? 'ok' : 'bad'}">
                                <div class="ch-review-head">
                                    <strong>${r.index + 1}. ${esc(r.word)} — ${esc(r.translation)}</strong>
                                    <span class="ch-review-badge">${r.correct ? "To'g'ri" : "Xato"}</span>
                                </div>
                                ${!r.correct && r.pickedIdx >= 0 ? `<div class="ch-review-pick">Sizning javobingiz: ${esc(r.options[r.pickedIdx] || '')}</div>` : ''}
                                ${r.example ? `<p class="ch-review-ex">${formatHighlightedExample(r.example)}</p>` : ''}
                            </div>
                        `).join('')}
                    </div>
                ` : '';

                topCard = `
                    <div class="study-card summary-card ch-summary-card">
                        <span class="sec-tag">Bugungi natija · ${esc(formatUzDay(data.dayKey))}</span>
                        <div class="summary-pct">${a.score} / ${a.total}</div>
                        <p class="summary-sub">${pct === 100 ? "Mukammal natija! +15 XP bonus qo'shildi!" : `Aniqlik: ${pct}%. Yangi challenge: ${formatCountdown(data.msUntilReset)}`}</p>
                        <div class="summary-stats">
                            <span class="metric-pill"><i class="fa-regular fa-clock"></i> ${formatDuration(a.durationMs)}</span>
                            <span class="metric-pill score">+${a.xpAwarded} XP</span>
                            ${data.myRank ? `<span class="metric-pill">O'rin: #${data.myRank}</span>` : ''}
                        </div>
                        <div class="quick-launch-row" style="justify-content:center;">
                            <button type="button" class="btn btn-soft btn-sm" data-comp-act="toggle-review">
                                ${this.challengeShowReview ? 'Javoblarni yashirish' : "Javoblarni ko'rish"}
                            </button>
                            <button type="button" class="btn btn-primary btn-sm" data-comp-act="open-lb">Umumiy reyting</button>
                        </div>
                    </div>
                    ${reviewHtml}
                `;
            } else {
                topCard = `
                    <div class="study-card ch-hero-card">
                        <div class="ch-hero-top">
                            <span class="sec-tag">${esc(formatUzDay(data.dayKey))}</span>
                            <span class="metric-pill">Yangilanish: ${formatCountdown(data.msUntilReset)}</span>
                        </div>
                        <h3>Kunlik Umumiy Challenge</h3>
                        <p>Hamma foydalanuvchilarga <strong>bir xil ${data.total} ta savol</strong> tushadi. Javoblar va ketgan vaqt serverda tekshiriladi — kuniga faqat 1 ta urinish!</p>
                        <div class="ch-hero-pills">
                            <span class="metric-pill">10 savol · EN ↔ UZ</span>
                            <span class="metric-pill score">+5 XP / to'g'ri</span>
                            <span class="metric-pill">10/10 → +15 XP bonus</span>
                        </div>
                        <button type="button" class="btn btn-primary" data-comp-act="start-ch">
                            <i class="fa-solid fa-play"></i>
                            <span>Challenge'ni boshlash</span>
                        </button>
                    </div>
                `;
            }

            const chRows = (data.top || []).map(r => {
                const isMe = this.profile.id && r.userId === this.profile.id;
                const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank;
                return `
                    <div class="comp-row${isMe ? ' is-me' : ''}">
                        <span class="comp-rank${r.rank <= 3 ? ' top' : ''}">${medal}</span>
                        ${renderAvatar(r.name, r.avatarColor, 'sm')}
                        <div class="comp-row-info">
                            <strong class="comp-row-name">${esc(r.name)}${isMe ? ' <span class="comp-you-tag">Siz</span>' : ''}</strong>
                            <span class="comp-row-sub">${formatDuration(r.durationMs)}</span>
                        </div>
                        <span class="comp-row-xp">${r.score}/${r.total}</span>
                    </div>
                `;
            }).join('');

            const boardCard = `
                <div class="study-card comp-list-card">
                    <div class="comp-list-head">
                        <h4>Bugungi Challenge jadvali</h4>
                        <div class="comp-subbar-meta">
                            <span class="metric-pill">Jami: ${Number(data.totalParticipants || 0)}</span>
                            <button type="button" class="mini-btn" data-comp-act="refresh-ch" title="Yangilash" aria-label="Yangilash">
                                <i class="fa-solid fa-rotate-right${this.challengeLoading ? ' fa-spin' : ''}"></i>
                            </button>
                        </div>
                    </div>
                    ${chRows
                        ? `<div class="comp-list">${chRows}</div>`
                        : `<p class="muted-note" style="margin:8px 0 4px;">Bugun hali hech kim yakunlamadi. Birinchi bo'ling!</p>`}
                </div>
            `;

            this.compBody.innerHTML = `${topCard}${boardCard}`;
        }

        handleBodyClick(e) {
            const periodBtn = e.target.closest('[data-comp-period]');
            if (periodBtn) {
                const next = periodBtn.dataset.compPeriod;
                if (next !== this.period) {
                    this.period = next;
                    this.leaderboardData = null;
                    this.loadLeaderboard(false);
                }
                return;
            }
            const goBtn = e.target.closest('[data-comp-go]');
            if (goBtn) {
                this.app.switchView(goBtn.dataset.compGo);
                return;
            }
            const actBtn = e.target.closest('[data-comp-act]');
            if (actBtn) {
                const act = actBtn.dataset.compAct;
                if (act === 'refresh-lb') this.loadLeaderboard(true);
                else if (act === 'refresh-ch') this.loadChallenge(true);
                else if (act === 'start-ch') this.startChallenge();
                else if (act === 'open-challenge') this.setTab('challenge');
                else if (act === 'open-lb') this.setTab('leaderboard');
                else if (act === 'toggle-review') {
                    this.challengeShowReview = !this.challengeShowReview;
                    this.renderChallenge();
                }
                return;
            }
            if (e.target.closest('#chSpeakBtn')) {
                const q = this.challengeData && this.challengeData.questions && this.challengeData.questions[this.challengeIdx];
                if (q && q.audioWord) this.app.audio.speak(q.audioWord, e.target.closest('#chSpeakBtn'));
                return;
            }
            const optBtn = e.target.closest('[data-ch-opt]');
            if (optBtn) {
                this.pickChallengeOption(Number(optBtn.dataset.chOpt));
                return;
            }
            const jumpBtn = e.target.closest('[data-ch-jump]');
            if (jumpBtn) {
                this.challengeIdx = Number(jumpBtn.dataset.chJump);
                this.renderChallenge();
                return;
            }
            const navBtn = e.target.closest('[data-ch-nav]');
            if (navBtn) {
                const dir = navBtn.dataset.chNav;
                if (dir === 'prev' && this.challengeIdx > 0) {
                    this.challengeIdx--;
                    this.renderChallenge();
                } else if (dir === 'next' && this.challengeData && this.challengeIdx < this.challengeData.questions.length - 1) {
                    this.challengeIdx++;
                    this.renderChallenge();
                } else if (dir === 'submit') {
                    this.submitChallenge();
                }
            }
        }

        handleKeydown(e) {
            if (this.activeTab !== 'challenge') return;
            if (!this.challengeData || !this.challengeData.attempt || this.challengeData.attempt.status !== 'started') return;
            if (['1', '2', '3', '4'].includes(e.key)) {
                this.pickChallengeOption(Number(e.key) - 1);
            } else if (e.key === 'Enter' && this.challengeAnswers[this.challengeIdx] !== -1) {
                if (this.challengeIdx < this.challengeData.questions.length - 1) {
                    this.challengeIdx++;
                    this.renderChallenge();
                } else {
                    this.submitChallenge();
                }
            }
        }
    }

    global.EasyLearnCompetition = {
        CompetitionManager,
        AVATAR_COLORS,
        MODE_XP,
        getUztDateKey
    };
})(window);
