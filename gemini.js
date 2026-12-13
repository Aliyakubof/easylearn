/**
 * EasyLearn — Gemini AI (3.1 Flash-Lite) & Apple Harmonic Audio / Speech Engine
 */
(function (global) {
    'use strict';

    const DEFAULT_API_KEY = '';
    const DEFAULT_TEXT_MODEL = 'gemini-3.1-flash-lite';
    const INTERACTIONS_V1 = 'https://generativelanguage.googleapis.com/v1/interactions';
    const WORKER_PROXY_URL = 'https://easylearn.yokubov.workers.dev/api/gemini';

    // =========================================================================
    // Gemini API Service (Interactions API v1)
    // =========================================================================
    class GeminiService {
        constructor(getConfig) {
            this.getConfig = getConfig;
        }

        getApiKey() {
            const cfg = this.getConfig ? this.getConfig() : {};
            return (cfg.geminiApiKey !== undefined ? cfg.geminiApiKey : DEFAULT_API_KEY).trim();
        }

        getTextModel() {
            const cfg = this.getConfig ? this.getConfig() : {};
            return cfg.geminiModel || DEFAULT_TEXT_MODEL;
        }

        extractText(data) {
            if (!data) return '';
            if (typeof data.output_text === 'string') return data.output_text;
            const steps = Array.isArray(data.steps) ? data.steps : [];
            for (let i = steps.length - 1; i >= 0; i--) {
                const step = steps[i];
                if (!step || !Array.isArray(step.content)) continue;
                const texts = step.content
                    .filter(block => block && typeof block.text === 'string' && block.text.trim())
                    .map(block => block.text);
                if (texts.length) return texts.join('\n').trim();
            }
            if (Array.isArray(data.outputs)) {
                const texts = data.outputs
                    .filter(b => b && typeof b.text === 'string')
                    .map(b => b.text);
                if (texts.length) return texts.join('\n').trim();
            }
            return '';
        }

        parseJsonSafely(rawText) {
            const str = String(rawText || '').trim();
            if (!str) throw new Error("AI bo'sh javob qaytardi.");
            try { return JSON.parse(str); } catch (_) { }

            const fenced = str.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
            if (fenced && fenced[1]) {
                try { return JSON.parse(fenced[1].trim()); } catch (_) { }
            }

            const start = str.search(/[\{\[]/);
            if (start !== -1) {
                const openChar = str[start];
                const closeChar = openChar === '{' ? '}' : ']';
                const end = str.lastIndexOf(closeChar);
                if (end > start) {
                    try { return JSON.parse(str.slice(start, end + 1)); } catch (_) { }
                }
                const sub = str.slice(start);
                const lastObjEnd = sub.lastIndexOf('}');
                if (lastObjEnd > 0 && /"words"\s*:\s*\[/.test(sub)) {
                    try { return JSON.parse(sub.slice(0, lastObjEnd + 1) + ']}'); } catch (_) { }
                }
            }
            throw new Error("AI javobini o'qib bo'lmadi. Iltimos, qayta urinib ko'ring.");
        }

        getProxyEndpoint() {
            const loc = global.location;
            if (loc && (loc.protocol === 'https:' || loc.protocol === 'http:')) {
                if (loc.hostname === 'localhost' || loc.hostname === '127.0.0.1') {
                    return WORKER_PROXY_URL;
                }
                return '/api/gemini';
            }
            return WORKER_PROXY_URL;
        }

        async callInteractions(payload, signal) {
            const customApiKey = this.getApiKey();
            const useDirect = Boolean(customApiKey);
            const endpoint = useDirect ? INTERACTIONS_V1 : this.getProxyEndpoint();
            const headers = { 'Content-Type': 'application/json' };
            if (useDirect) {
                headers['x-goog-api-key'] = customApiKey;
            }
            const res = await fetch(endpoint, {
                method: 'POST',
                headers,
                body: JSON.stringify(payload),
                signal
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                const errObj = Array.isArray(data) ? (data[0] && data[0].error) : (data && data.error);
                const rawMsg = (errObj && errObj.message) || '';
                if (res.status === 503 && !useDirect) {
                    throw new Error(rawMsg || "Serverda GEMINI_API_KEY sozlanmagan.");
                }
                if (res.status === 401 || (res.status === 403 && /api key/i.test(rawMsg))) {
                    const err = new Error(
                        useDirect
                            ? "Shaxsiy Gemini API kaliti yaroqsiz (401). Uni bo'sh qoldiring yoki yangi kalit kiriting."
                            : "Serverdagi GEMINI_API_KEY yaroqsiz (401). Cloudflare sozlamalarida yangi kalit kiriting."
                    );
                    if (useDirect) err.code = 'AUTH_ERROR';
                    throw err;
                }
                throw new Error(rawMsg || `Gemini xatosi (${res.status})`);
            }
            return data;
        }

        async compressImageFile(file, maxDim = 1500, quality = 0.85) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi."));
                reader.onload = () => {
                    const img = new Image();
                    img.onerror = () => {
                        const raw = String(reader.result || '');
                        const parts = raw.split(',');
                        resolve({
                            base64: parts[1] || '',
                            mimeType: file.type || 'image/jpeg',
                            previewUrl: raw
                        });
                    };
                    img.onload = () => {
                        let w = img.naturalWidth || img.width;
                        let h = img.naturalHeight || img.height;
                        if (w > maxDim || h > maxDim) {
                            const scale = maxDim / Math.max(w, h);
                            w = Math.round(w * scale);
                            h = Math.round(h * scale);
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(img, 0, 0, w, h);
                        const dataUrl = canvas.toDataURL('image/jpeg', quality);
                        resolve({
                            base64: dataUrl.split(',')[1] || '',
                            mimeType: 'image/jpeg',
                            previewUrl: dataUrl
                        });
                    };
                    img.src = reader.result;
                };
                reader.readAsDataURL(file);
            });
        }

        async extractWordsFromImages(files, options = {}) {
            const list = Array.from(files || []).slice(0, 4);
            if (!list.length) throw new Error("Rasm tanlanmagan.");

            const compressed = await Promise.all(list.map(f => this.compressImageFile(f)));

            const promptText = [
                "You are an expert English–Uzbek vocabulary teacher preparing interactive flashcards and fill-in-the-blank exercises.",
                "Extract ALL necessary, useful, and important English vocabulary words, phrasal verbs, and expressions visible in the image(s) from top to bottom — DO NOT stop early and DO NOT impose an arbitrary limit on the count.",
                "- If the image is a vocabulary list, glossary, or notebook: extract EVERY vocabulary item shown.",
                "- If the image is a reading passage, textbook page, or article (such as an IELTS Reading text): scan every paragraph and sentence from start to finish and extract ALL meaningful content words (nouns, verbs, adjectives, adverbs, phrasal verbs, collocations) that a learner should study. Skip only trivial basic function words (articles, pronouns, basic prepositions/conjunctions like 'the', 'a', 'and', 'is', 'in', 'of', 'to', 'he', 'they').",
                "Rules for EVERY extracted item:",
                "1. word: Clean English base word or phrasal verb, capitalized nicely (e.g. 'Spend', 'Catch up with'). Avoid duplicates.",
                "2. translation: Accurate, natural Uzbek meaning in Latin script (e.g. \"sarflamoq\", \"qat'iyat, matonat\"). If Uzbek translation is already visible in the image, preserve or polish it.",
                "3. synonyms: 1 to 2 useful English synonyms separated by a comma (e.g. 'expend, consume').",
                "4. example: One clear, concise, natural English sentence (7–12 words) using the word in context. Wrap the EXACT target word (or its inflected form used in the sentence) inside curly braces {like this}, e.g. 'You should {spend} twenty minutes on this task.' ALWAYS include exactly one {...} pair.",
                "5. exampleTrans: Natural Uzbek translation of that exact example sentence in Latin script.",
                "6. sectionTitle: Short 1–3 word label describing the source image topic or page (e.g. 'Matn A', 'Unit 4', 'IELTS Reading')."
            ].join('\n');

            const inputBlocks = [{ type: 'text', text: promptText }];
            compressed.forEach(img => {
                inputBlocks.push({
                    type: 'image',
                    mime_type: img.mimeType,
                    data: img.base64
                });
            });

            const schema = {
                type: 'object',
                properties: {
                    sectionTitle: { type: 'string' },
                    words: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                word: { type: 'string' },
                                translation: { type: 'string' },
                                synonyms: { type: 'string' },
                                example: { type: 'string' },
                                exampleTrans: { type: 'string' }
                            },
                            required: ['word', 'translation', 'synonyms', 'example', 'exampleTrans']
                        }
                    }
                },
                required: ['words']
            };

            const data = await this.callInteractions({
                model: this.getTextModel(),
                store: false,
                input: inputBlocks,
                response_format: schema,
                generation_config: {
                    max_output_tokens: 16384
                }
            }, options.signal);

            const parsed = this.parseJsonSafely(this.extractText(data));
            const words = Array.isArray(parsed.words) ? parsed.words : [];
            return {
                sectionTitle: (parsed.sectionTitle || '').trim(),
                previews: compressed.map(c => c.previewUrl),
                usage: data.usage || null,
                words: words
                    .map(w => ({
                        word: String(w.word || '').trim(),
                        translation: String(w.translation || '').trim(),
                        synonyms: String(w.synonyms || '').trim(),
                        phonetic: String(w.phonetic || '').trim(),
                        example: String(w.example || '').trim(),
                        exampleTrans: String(w.exampleTrans || '').trim()
                    }))
                    .filter(w => w.word && w.translation)
            };
        }

        async enrichWord(word, translation = '') {
            const cleanWord = String(word || '').trim();
            if (!cleanWord) throw new Error("Avval inglizcha so'zni kiriting.");

            const prompt = [
                `Create rich English–Uzbek vocabulary study data for the English word/phrase: "${cleanWord}".`,
                translation ? `The learner provided Uzbek meaning: "${translation}" (keep or refine it concisely).` : "Provide an accurate, concise Uzbek translation in Latin script.",
                "Return JSON with:",
                "- translation: Uzbek meaning in Latin script",
                "- synonyms: 1–2 concise English synonyms separated by comma",
                "- example: Natural English sentence (7–14 words) wrapping the target word/form in {curly braces}, e.g. 'You should {spend} twenty minutes on this task.'",
                "- exampleTrans: Natural Uzbek translation of that exact example sentence"
            ].join('\n');

            const schema = {
                type: 'object',
                properties: {
                    translation: { type: 'string' },
                    synonyms: { type: 'string' },
                    example: { type: 'string' },
                    exampleTrans: { type: 'string' }
                },
                required: ['translation', 'synonyms', 'example', 'exampleTrans']
            };

            const data = await this.callInteractions({
                model: this.getTextModel(),
                store: false,
                input: prompt,
                response_format: schema
            });

            const parsed = this.parseJsonSafely(this.extractText(data));
            return {
                translation: String(parsed.translation || translation || '').trim(),
                synonyms: String(parsed.synonyms || '').trim(),
                phonetic: String(parsed.phonetic || '').trim(),
                example: String(parsed.example || '').trim(),
                exampleTrans: String(parsed.exampleTrans || '').trim()
            };
        }

        async enrichBatch(wordsList) {
            const slice = (wordsList || []).slice(0, 15);
            if (!slice.length) return [];

            const compactList = slice.map((w, i) => `${i + 1}. ${w.word} — ${w.translation}${w.synonyms ? ` (syn: ${w.synonyms})` : ''}`).join('\n');
            const prompt = [
                "For each numbered English–Uzbek vocabulary word below, generate a vivid, natural English example sentence (7–14 words) wrapping the target word/inflected form in {curly braces}, its natural Uzbek translation in Latin script, and 1–2 English synonyms if missing.",
                "Keep the exact word field matching the input.",
                compactList
            ].join('\n');

            const schema = {
                type: 'object',
                properties: {
                    items: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                word: { type: 'string' },
                                synonyms: { type: 'string' },
                                phonetic: { type: 'string' },
                                example: { type: 'string' },
                                exampleTrans: { type: 'string' }
                            },
                            required: ['word', 'synonyms', 'example', 'exampleTrans']
                        }
                    }
                },
                required: ['items']
            };

            const data = await this.callInteractions({
                model: this.getTextModel(),
                store: false,
                input: prompt,
                response_format: schema
            });

            const parsed = this.parseJsonSafely(this.extractText(data));
            return Array.isArray(parsed.items) ? parsed.items : [];
        }
    }

    // =========================================================================
    // Apple Harmonic Web Audio SFX + Fast Natural Browser Speech Engine
    // =========================================================================
    class SoundEngine {
        constructor(_geminiService, getSettings) {
            this.getSettings = getSettings;
            this.audioCtx = null;
            this.activeBtn = null;
            this.preferredVoice = null;
            this.initBrowserVoices();
        }

        initBrowserVoices() {
            const pick = () => {
                try {
                    if (!('speechSynthesis' in window)) return;
                    const voices = window.speechSynthesis.getVoices() || [];
                    this.preferredVoice =
                        voices.find(v => /en[-_]US/i.test(v.lang) && /Google|Natural|Samantha|Aria|Jenny/i.test(v.name)) ||
                        voices.find(v => /en[-_]GB/i.test(v.lang) && /Google|Natural|Daniel|Serena/i.test(v.name)) ||
                        voices.find(v => /en[-_]US/i.test(v.lang)) ||
                        voices.find(v => /^en/i.test(v.lang)) ||
                        null;
                } catch (err) { }
            };
            pick();
            try {
                if ('speechSynthesis' in window) {
                    window.speechSynthesis.onvoiceschanged = pick;
                }
            } catch (err) { }
        }

        getAudioCtx() {
            const cfg = this.getSettings ? this.getSettings() : {};
            if (cfg.soundEnabled === false) return null;
            try {
                if (!this.audioCtx) {
                    const Ctx = window.AudioContext || window.webkitAudioContext;
                    if (!Ctx) return null;
                    this.audioCtx = new Ctx();
                }
                if (this.audioCtx.state === 'suspended') {
                    this.audioCtx.resume().catch(() => { });
                }
                return this.audioCtx;
            } catch (err) {
                return null;
            }
        }

        playTone(freq, startOffset, dur, gainPeak, type = 'sine') {
            const ctx = this.getAudioCtx();
            if (!ctx) return;
            try {
                const start = ctx.currentTime + startOffset;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = type;
                osc.frequency.setValueAtTime(freq, start);
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(start);
                osc.stop(start + dur + 0.025);
            } catch (err) { }
        }

        sfx(kind) {
            const ctx = this.getAudioCtx();
            if (!ctx) return;
            if (kind === 'correct') {
                this.playTone(523.25, 0, 0.16, 0.072, 'sine');
                this.playTone(659.25, 0.06, 0.22, 0.072, 'triangle');
            } else if (kind === 'wrong') {
                this.playTone(235, 0, 0.13, 0.058, 'triangle');
                this.playTone(196, 0.075, 0.18, 0.052, 'sine');
            } else if (kind === 'flip') {
                this.playTone(540, 0, 0.05, 0.032, 'sine');
            } else if (kind === 'tap') {
                this.playTone(460, 0, 0.038, 0.028, 'sine');
            } else if (kind === 'fav') {
                this.playTone(783.99, 0, 0.09, 0.045, 'sine');
                this.playTone(1046.5, 0.055, 0.14, 0.045, 'sine');
            } else if (kind === 'ai') {
                [523.25, 659.25, 783.99].forEach((f, i) => {
                    this.playTone(f, i * 0.065, 0.22, 0.055, 'sine');
                });
            } else if (kind === 'win') {
                [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
                    this.playTone(f, i * 0.082, 0.28, 0.068, i === 3 ? 'triangle' : 'sine');
                });
            }
        }

        stopSpeech() {
            try {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            } catch (e) { }
            if (this.activeBtn) {
                this.activeBtn.classList.remove('is-speaking');
                this.activeBtn = null;
            }
        }

        speak(rawText, btnEl = null) {
            const text = String(rawText || '').replace(/\{([^}]+)\}/g, '$1').trim();
            if (!text || !('speechSynthesis' in window)) return;

            this.stopSpeech();
            const cfg = this.getSettings ? this.getSettings() : {};
            const rate = cfg.speechRate === 0.7 ? 0.72 : 1.0;

            try {
                const u = new SpeechSynthesisUtterance(text);
                u.lang = 'en-US';
                u.rate = rate;
                u.pitch = 1;
                if (this.preferredVoice) u.voice = this.preferredVoice;

                if (btnEl) {
                    this.activeBtn = btnEl;
                    btnEl.classList.add('is-speaking');
                    const clear = () => {
                        btnEl.classList.remove('is-speaking');
                        if (this.activeBtn === btnEl) this.activeBtn = null;
                    };
                    u.onend = clear;
                    u.onerror = clear;
                    setTimeout(clear, Math.max(2800, text.length * 115));
                }
                window.speechSynthesis.speak(u);
            } catch (err) {
                if (btnEl) btnEl.classList.remove('is-speaking');
            }
        }
    }

    global.EasyLearnAI = {
        DEFAULT_API_KEY,
        DEFAULT_TEXT_MODEL,
        GeminiService,
        SoundEngine
    };
})(window);
