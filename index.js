/**
 * ============================================================
 *  index.js — Interactive Engine
 *  P. Jogendra · UI/UX Designer Portfolio
 *  Modules:
 *   01. Config & State
 *   02. Utils
 *   03. Canvas Background (Star-field + Orbs)
 *   04. Custom Cursor + Spotlight
 *   05. Page Progress Bar
 *   06. Navigation (Scroll-lock, Hamburger, Active Link)
 *   07. Typewriter
 *   08. Glitch Text
 *   09. Magnetic Elements
 *   10. Button Ripple
 *   11. 3D Card Parallax
 *   12. Project Card 3D Tilt
 *   13. Scroll Reveal (Intersection Observer)
 *   14. Animated Counters
 *   15. Floating Particles
 *   16. Skill Bar Trigger
 *   17. Contact Form (mailto handler)
 *   18. Sound Feedback (Web Audio — subtle, opt-in)
 *   19. Keyboard Accessibility & Focus Trap (Mobile Menu)
 *   20. Performance (Resize debounce, RAF manager, Visibility API)
 *   21. Init
 * ============================================================
 */

'use strict';

/* ============================================================
   01. CONFIG & STATE
   ============================================================ */
const CONFIG = {
    canvas: {
        starCount: window.innerWidth < 768 ? 50 : 90,
        orbCount: 3,
        orbs: [
            { x: 0.15, y: 0.30, r: 280, color: 'rgba(0,229,255,' },
            { x: 0.85, y: 0.70, r: 220, color: 'rgba(0,229,255,' },
            { x: 0.50, y: 0.05, r: 160, color: 'rgba(180,180,220,' },
        ],
    },
    cursor: {
        lerpSpeed: 0.10,
        spotlightLerp: 0.06,
    },
    card3d: {
        lerpSpeed: 0.06,
        maxRotateX: 14,
        maxRotateY: 16,
        baseRotateX: 8,
        baseRotateY: -18,
    },
    tilt: {
        max: 5,
    },
    magnetic: {
        strength: 0.18,
    },
    typewriter: {
        speed: 36,   // ms per character
        startDelay: 700,  // ms after page load
    },
    particles: {
        count: 16,
        minDuration: 9,
        maxDuration: 23,
        maxDelay: 10,
    },
    counter: {
        steps: 45,
        interval: 28,   // ms per tick
    },
    sound: {
        enabled: false, // user can toggle
        volume: 0.04,
    },
    reveal: {
        threshold: 0.10,
    },
};

const STATE = {
    mouse: { x: 0, y: 0 },
    cursor: { x: 0, y: 0 },
    spotlight: { x: 0, y: 0 },
    card3d: { rx: 0, ry: 0, tx: CONFIG.card3d.baseRotateX, ty: CONFIG.card3d.baseRotateY },
    isPointer: window.matchMedia('(pointer: fine)').matches,
    isVisible: true,
    raf: null,
    resizeTimer: null,
    audioCtx: null,
    t: 0, // animation clock
};

/* ============================================================
   02. UTILS
   ============================================================ */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const rand = (min, max) => Math.random() * (max - min) + min;
const debounce = (fn, ms) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };
const onReady = (fn) => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn();

/* ============================================================
   03. CANVAS BACKGROUND
   ============================================================ */
class CanvasBackground {
    constructor() {
        this.canvas = $('#bg');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.stars = [];
        this.resize();
        this._buildStars();
        window.addEventListener('resize', debounce(() => this.resize(), 200));
    }

    resize() {
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    _buildStars() {
        this.stars = Array.from({ length: CONFIG.canvas.starCount }, () => ({
            x: rand(0, this.canvas.width),
            y: rand(0, this.canvas.height),
            r: rand(0.1, 0.9),
            a: rand(0.04, 0.65),
            da: rand(-0.002, 0.002),
        }));
    }

    draw(t) {
        if (!this.canvas || !STATE.isVisible) return;
        const { ctx, canvas } = this;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        /* Ambient orbs */
        CONFIG.canvas.orbs.forEach((o, i) => {
            const ox = canvas.width * (o.x + Math.sin(t * (i * 0.3 + 0.4)) * 0.05);
            const oy = canvas.height * (o.y + Math.cos(t * (i * 0.4 + 0.3)) * 0.04);
            const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, o.r);
            g.addColorStop(0, o.color + '0.04)');
            g.addColorStop(1, o.color + '0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
            ctx.fill();
        });

        /* Stars */
        this.stars.forEach(s => {
            s.a = clamp(s.a + s.da, 0.04, 0.65);
            if (s.a <= 0.04 || s.a >= 0.65) s.da *= -1;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(240,240,238,${s.a})`;
            ctx.fill();
        });
    }
}

/* ============================================================
   04. CUSTOM CURSOR + SPOTLIGHT
   ============================================================ */
class Cursor {
    constructor() {
        this.dot = $('#cur');
        this.ring = $('#cur-ring');
        this.light = $('#spotlight');
        if (!STATE.isPointer || !this.dot) return;
        this._bind();
    }

    _bind() {
        document.addEventListener('mousemove', e => {
            STATE.mouse.x = e.clientX;
            STATE.mouse.y = e.clientY;
            this.dot.style.left = e.clientX + 'px';
            this.dot.style.top = e.clientY + 'px';
        });

        /* Cursor state: text / link / button */
        $$('a, button, [data-cursor]').forEach(el => {
            el.addEventListener('mouseenter', () => {
                this.dot.style.transform = 'translate(-50%,-50%) scale(1.8)';
                if (this.ring) this.ring.style.borderColor = 'rgba(0,229,255,.7)';
            });
            el.addEventListener('mouseleave', () => {
                this.dot.style.transform = 'translate(-50%,-50%) scale(1)';
                if (this.ring) this.ring.style.borderColor = 'rgba(0,229,255,.3)';
            });
        });
    }

    tick() {
        if (!STATE.isPointer) return;
        const { mouse, cursor, spotlight } = STATE;
        const c = CONFIG.cursor;

        cursor.x = lerp(cursor.x, mouse.x, c.lerpSpeed);
        cursor.y = lerp(cursor.y, mouse.y, c.lerpSpeed);
        if (this.ring) {
            this.ring.style.left = cursor.x + 'px';
            this.ring.style.top = cursor.y + 'px';
        }

        spotlight.x = lerp(spotlight.x, mouse.x, c.spotlightLerp);
        spotlight.y = lerp(spotlight.y, mouse.y, c.spotlightLerp);
        if (this.light) {
            this.light.style.left = spotlight.x + 'px';
            this.light.style.top = spotlight.y + 'px';
        }
    }
}

/* ============================================================
   05. PAGE PROGRESS BAR
   ============================================================ */
class ProgressBar {
    constructor() {
        this.bar = $('#page-progress');
        if (!this.bar) return;
        window.addEventListener('scroll', () => this._update(), { passive: true });
    }

    _update() {
        const pct = (window.scrollY / (document.body.scrollHeight - window.innerHeight)) * 100;
        this.bar.style.width = clamp(pct, 0, 100) + '%';
    }
}

/* ============================================================
   06. NAVIGATION
   ============================================================ */
class Navigation {
    constructor() {
        this.nav = $('nav#nav') || $('nav');
        this.ham = $('#ham');
        this.menu = $('#mobileMenu');
        this.links = $$('.nav-links a');
        this.mLinks = $$('.m-link');
        this.sections = $$('section[id]');
        this._menuOpen = false;
        this._bind();
        this._initActiveLink();
    }

    _bind() {
        /* Scroll: nav background */
        window.addEventListener('scroll', () => {
            if (this.nav) this.nav.classList.toggle('scrolled', window.scrollY > 50);
        }, { passive: true });

        /* Hamburger toggle */
        if (this.ham && this.menu) {
            this.ham.addEventListener('click', () => this._toggleMenu());
            this.mLinks.forEach(a => a.addEventListener('click', () => this._closeMenu()));

            /* Close on backdrop click */
            this.menu.addEventListener('click', e => {
                if (e.target === this.menu) this._closeMenu();
            });
        }
    }

    _toggleMenu() {
        this._menuOpen ? this._closeMenu() : this._openMenu();
    }

    _openMenu() {
        this._menuOpen = true;
        this.ham.classList.add('open');
        this.menu.classList.add('open');
        document.body.style.overflow = 'hidden';
        this.ham.setAttribute('aria-expanded', 'true');
        this.ham.setAttribute('aria-label', 'Close menu');
        /* Focus first link for a11y */
        setTimeout(() => this.mLinks[0]?.focus(), 350);
    }

    _closeMenu() {
        this._menuOpen = false;
        this.ham.classList.remove('open');
        this.menu.classList.remove('open');
        document.body.style.overflow = '';
        this.ham.setAttribute('aria-expanded', 'false');
        this.ham.setAttribute('aria-label', 'Open menu');
    }

    _initActiveLink() {
        if (!this.sections.length) return;
        const io = new IntersectionObserver(entries => {
            entries.forEach(e => {
                if (!e.isIntersecting) return;
                this.links.forEach(a => {
                    const active = a.getAttribute('href') === '#' + e.target.id;
                    a.classList.toggle('nav-active', active);
                    a.style.color = active ? 'var(--white)' : '';
                });
            });
        }, { threshold: 0.35 });
        this.sections.forEach(s => io.observe(s));
    }

    /* Keyboard trap inside mobile menu */
    trapFocus(e) {
        if (!this._menuOpen) return;
        const focusable = $$('a, button', this.menu).filter(el => !el.disabled);
        if (!focusable.length) return;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.key === 'Tab') {
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
        if (e.key === 'Escape') this._closeMenu();
    }
}

/* ============================================================
   07. TYPEWRITER
   ============================================================ */
class Typewriter {
    constructor(selector, options = {}) {
        this.el = $(selector);
        this.opts = { speed: CONFIG.typewriter.speed, delay: CONFIG.typewriter.startDelay, ...options };
        if (!this.el) return;
        this._init();
    }

    _init() {
        const full = this.el.textContent.trim();
        this.el.textContent = '';
        this.el.setAttribute('aria-label', full); // a11y

        /* Cursor element */
        const cur = document.createElement('span');
        cur.className = 'typewriter-cursor';
        cur.setAttribute('aria-hidden', 'true');
        this.el.parentElement?.appendChild(cur);

        let i = 0;
        setTimeout(() => {
            const iv = setInterval(() => {
                this.el.textContent = full.slice(0, ++i);
                if (i >= full.length) {
                    clearInterval(iv);
                    /* Blink for 3s then remove cursor */
                    setTimeout(() => cur.style.opacity = '0', 3000);
                }
            }, this.opts.speed);
        }, this.opts.delay);
    }
}

/* ============================================================
   08. GLITCH TEXT
   ============================================================ */
class GlitchText {
    constructor() {
        $$('.glitch').forEach(el => {
            if (!el.dataset.text) el.dataset.text = el.textContent;
        });
    }
}

/* ============================================================
   09. MAGNETIC ELEMENTS
   ============================================================ */
class MagneticElements {
    constructor() {
        if (!STATE.isPointer) return;
        $$('.btn-main, .btn-ghost, .nav-links .hire').forEach(el => this._attach(el));
    }

    _attach(el) {
        el.addEventListener('mousemove', e => {
            const r = el.getBoundingClientRect();
            const dx = (e.clientX - r.left - r.width / 2) * CONFIG.magnetic.strength;
            const dy = (e.clientY - r.top - r.height / 2) * CONFIG.magnetic.strength;
            el.style.transform = `translate(${dx}px, ${dy}px)`;
        });
        el.addEventListener('mouseleave', () => {
            el.style.transform = '';
        });
    }
}

/* ============================================================
   10. BUTTON RIPPLE
   ============================================================ */
class Ripple {
    constructor() {
        $$('.btn-main, .cf-btn').forEach(btn => {
            btn.addEventListener('click', e => this._spawn(e, btn));
        });
    }

    _spawn(e, btn) {
        const r = btn.getBoundingClientRect();
        const size = Math.max(r.width, r.height);
        const el = document.createElement('span');
        el.className = 'ripple';
        el.style.cssText = `
      width:${size}px; height:${size}px;
      left:${e.clientX - r.left - size / 2}px;
      top:${e.clientY - r.top - size / 2}px;
      position:absolute; border-radius:50%; pointer-events:none;
      background:rgba(0,229,255,0.22); transform:scale(0);
      animation:rippleOut .65s linear forwards;
    `;
        btn.style.position = 'relative';
        btn.appendChild(el);
        el.addEventListener('animationend', () => el.remove());
        SoundFX.play('click');
    }
}

/* ============================================================
   11. 3D CARD PARALLAX
   ============================================================ */
class Card3D {
    constructor() {
        this.el = $('#card3d');
        if (!this.el || !STATE.isPointer) return;
        document.addEventListener('mousemove', e => {
            const cfg = CONFIG.card3d;
            STATE.card3d.tx = cfg.baseRotateX - (e.clientY / window.innerHeight - 0.5) * cfg.maxRotateX;
            STATE.card3d.ty = cfg.baseRotateY + (e.clientX / window.innerWidth - 0.5) * cfg.maxRotateY;
        });
    }

    tick() {
        if (!this.el || !STATE.isPointer) return;
        const s = STATE.card3d;
        s.rx = lerp(s.rx, s.tx, CONFIG.card3d.lerpSpeed);
        s.ry = lerp(s.ry, s.ty, CONFIG.card3d.lerpSpeed);
        this.el.style.transform = `rotateX(${s.rx}deg) rotateY(${s.ry}deg)`;
    }
}

/* ============================================================
   12. PROJECT CARD 3D TILT
   ============================================================ */
class ProjectTilt {
    constructor() {
        if (!STATE.isPointer) return;
        $$('.proj-card').forEach(card => this._attach(card));
    }

    _attach(card) {
        const ease = 'transform 0.08s ease, box-shadow 0.5s ease, border-color 0.4s';
        const easeOut = 'transform 0.55s cubic-bezier(0.23,1,0.32,1), box-shadow 0.5s ease, border-color 0.4s';

        card.addEventListener('mousemove', e => {
            const r = card.getBoundingClientRect();
            const dx = (e.clientX - r.left) / r.width - 0.5;
            const dy = (e.clientY - r.top) / r.height - 0.5;
            card.style.transition = ease;
            card.style.transform = `translateY(-6px) scale(1.004) rotateX(${-dy * CONFIG.tilt.max}deg) rotateY(${dx * CONFIG.tilt.max}deg)`;
        });

        card.addEventListener('mouseleave', () => {
            card.style.transition = easeOut;
            card.style.transform = '';
        });
    }
}

/* ============================================================
   13. SCROLL REVEAL
   ============================================================ */
class ScrollReveal {
    constructor() {
        this._applyDirectional();
        this._observe();
    }

    _applyDirectional() {
        $('.about-left')?.classList.add('reveal-left');
        $('.about-right')?.classList.add('reveal-right');
        $('.profile-visual')?.classList.add('reveal-scale');
    }

    _observe() {
        const io = new IntersectionObserver(entries => {
            entries.forEach((e, i) => {
                if (!e.isIntersecting) return;
                /* Stagger children inside grids */
                const delay = e.target.dataset.delay || 0;
                setTimeout(() => {
                    e.target.classList.add('visible');
                    Counter.triggerInside(e.target);
                    SkillBars.triggerInside(e.target);
                }, delay);
                io.unobserve(e.target);
            });
        }, { threshold: CONFIG.reveal.threshold });

        $$('.reveal, .reveal-left, .reveal-right, .reveal-scale').forEach((el, i) => {
            /* Auto-stagger siblings inside a grid */
            el.dataset.delay = (i % 4) * 80;
            io.observe(el);
        });
    }
}

/* ============================================================
   14. ANIMATED COUNTERS
   ============================================================ */
const Counter = {
    triggerInside(parent) {
        $$('.astat-num', parent).forEach(el => {
            if (el.dataset.counted) return;
            el.dataset.counted = '1';
            this._animate(el);
        });
    },

    _animate(el) {
        const raw = el.textContent.trim();
        const numStr = raw.replace(/[^\d∞]/g, '');
        const suffix = raw.replace(/[\d∞]/g, '');

        if (numStr === '∞' || isNaN(parseInt(numStr))) return;

        const target = parseInt(numStr);
        const spanEl = el.querySelector('span');
        let current = 0;
        const step = Math.max(1, Math.ceil(target / CONFIG.counter.steps));

        el.classList.add('counting');

        const iv = setInterval(() => {
            current = Math.min(current + step, target);
            if (spanEl) {
                el.childNodes[0].textContent = current;
            } else {
                el.textContent = current + suffix;
            }
            if (current >= target) {
                clearInterval(iv);
                el.classList.remove('counting');
                if (spanEl) el.childNodes[0].textContent = target;
                SoundFX.play('count');
            }
        }, CONFIG.counter.interval);
    },
};

/* ============================================================
   15. FLOATING PARTICLES
   ============================================================ */
class FloatingParticles {
    constructor() {
        this.wrap = $('#particlesWrap');
        if (!this.wrap || window.innerWidth < 768) return;
        this._spawn();
    }

    _spawn() {
        const { count, minDuration, maxDuration, maxDelay } = CONFIG.particles;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('div');
            const size = rand(0.5, 2.2);
            p.className = 'particle';
            p.style.cssText = [
                `left: ${rand(0, 100)}%`,
                `width: ${size}px`,
                `height: ${size}px`,
                `--drift: ${rand(-80, 80)}px`,
                `animation-duration: ${rand(minDuration, maxDuration)}s`,
                `animation-delay: ${rand(0, maxDelay)}s`,
            ].join(';');
            this.wrap.appendChild(p);
        }
    }
}

/* ============================================================
   16. SKILL BAR TRIGGER
   ============================================================ */
const SkillBars = {
    triggerInside(parent) {
        $$('.pb-fill, .bar-fill', parent).forEach(bar => {
            if (bar.dataset.triggered) return;
            bar.dataset.triggered = '1';
            /* Force reflow so transition fires */
            bar.getBoundingClientRect();
            const w = bar.style.width || '100%';
            bar.style.transform = `scaleX(${parseFloat(w) / 100})`;
        });
    },
};

/* ============================================================
   17. CONTACT FORM
   ============================================================ */
class ContactForm {
    constructor() {
        this.btn = $('.cf-btn');
        if (!this.btn) return;
        /* Remove inline onclick — handle here */
        this.btn.removeAttribute('onclick');
        this.btn.addEventListener('click', () => this._send());
    }

    _send() {
        const inputs = $$('.cf-input');
        const textarea = $('.cf-textarea');
        const name = inputs[0]?.value.trim();
        const email = inputs[1]?.value.trim();
        const msg = textarea?.value.trim();

        /* Validation */
        if (!name || !email || !msg) {
            this._shake();
            this._showToast('Please fill all fields ✦');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            this._shake();
            this._showToast('Please enter a valid email ✦');
            return;
        }

        /* Open mailto */
        const subject = encodeURIComponent(`Portfolio Enquiry from ${name}`);
        const body = encodeURIComponent(`${msg}\n\nFrom: ${name}\nEmail: ${email}`);
        window.location.href = `mailto:pechettijogendra@gmail.com?subject=${subject}&body=${body}`;

        this._showToast('Opening your mail client… ✦');
        SoundFX.play('send');
    }

    _shake() {
        const form = $('.cf');
        if (!form) return;
        form.style.animation = 'none';
        form.getBoundingClientRect();
        form.style.animation = 'formShake 0.4s ease';
        form.addEventListener('animationend', () => form.style.animation = '', { once: true });
    }

    _showToast(msg) {
        let toast = $('#jg-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'jg-toast';
            toast.style.cssText = `
        position:fixed; bottom:32px; left:50%; transform:translateX(-50%) translateY(20px);
        background:rgba(12,12,18,0.95); border:1px solid rgba(0,229,255,.25);
        color:#F0F0EE; font-family:'Syne',sans-serif; font-size:11px;
        letter-spacing:.18em; text-transform:uppercase;
        padding:14px 28px; z-index:9000;
        backdrop-filter:blur(20px);
        box-shadow:0 0 24px rgba(0,229,255,.12);
        opacity:0; transition:opacity .3s, transform .3s;
      `;
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        requestAnimationFrame(() => {
            toast.style.opacity = '1';
            toast.style.transform = 'translateX(-50%) translateY(0)';
        });
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-50%) translateY(12px)';
        }, 3200);
    }
}

/* ============================================================
   18. SOUND FX (Web Audio — ultra subtle, opt-in)
   ============================================================ */
const SoundFX = {
    _ctx: null,

    _getCtx() {
        if (!CONFIG.sound.enabled) return null;
        if (!this._ctx) {
            try { this._ctx = new (window.AudioContext || window.webkitAudioContext)(); }
            catch (_) { return null; }
        }
        return this._ctx;
    },

    _tone(freq, type = 'sine', duration = 0.08, volume = CONFIG.sound.volume) {
        const ctx = this._getCtx();
        if (!ctx) return;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g);
        g.connect(ctx.destination);
        o.type = type;
        o.frequency.setValueAtTime(freq, ctx.currentTime);
        g.gain.setValueAtTime(volume, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        o.start(ctx.currentTime);
        o.stop(ctx.currentTime + duration);
    },

    play(event) {
        const map = { click: [440, 'sine', 0.06], count: [660, 'sine', 0.04], send: [880, 'sine', 0.1], hover: [320, 'sine', 0.03] };
        const args = map[event];
        if (args) this._tone(...args);
    },

    enable() { CONFIG.sound.enabled = true; console.log('[Sound] enabled'); },
    disable() { CONFIG.sound.enabled = false; console.log('[Sound] disabled'); },
};

/* ============================================================
   19. KEYBOARD ACCESSIBILITY
   ============================================================ */
class Accessibility {
    constructor(nav) {
        this.nav = nav;
        document.addEventListener('keydown', e => {
            this.nav?.trapFocus(e);
            /* Press / to focus first nav link */
            if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
                e.preventDefault();
                $$('.nav-links a')[0]?.focus();
            }
        });

        /* Skip-to-content link */
        const skip = document.createElement('a');
        skip.href = '#work';
        skip.textContent = 'Skip to content';
        skip.style.cssText = `
      position:fixed; top:-60px; left:16px; z-index:99999;
      background:var(--accent); color:var(--black);
      font-family:'Syne',sans-serif; font-size:11px; font-weight:700;
      letter-spacing:.15em; text-transform:uppercase;
      padding:10px 20px; text-decoration:none;
      transition:top .25s;
    `;
        skip.addEventListener('focus', () => { skip.style.top = '16px'; });
        skip.addEventListener('blur', () => { skip.style.top = '-60px'; });
        document.body.prepend(skip);
    }
}

/* ============================================================
   20. PERFORMANCE & VISIBILITY
   ============================================================ */
class Performance {
    constructor() {
        /* Pause RAF when tab is hidden */
        document.addEventListener('visibilitychange', () => {
            STATE.isVisible = !document.hidden;
        });

        /* Inject keyframe for form shake if not in CSS */
        if (!$('#jg-shake-kf')) {
            const style = document.createElement('style');
            style.id = 'jg-shake-kf';
            style.textContent = `
        @keyframes formShake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-6px)}
          40%{transform:translateX(6px)}
          60%{transform:translateX(-4px)}
          80%{transform:translateX(4px)}
        }
        @keyframes rippleOut {
          to { transform:scale(4); opacity:0; }
        }
      `;
            document.head.appendChild(style);
        }
    }
}

/* ============================================================
   21. MASTER ANIMATION LOOP
   ============================================================ */
class AnimationLoop {
    constructor(canvasBg, cursor, card3d) {
        this.bg = canvasBg;
        this.cursor = cursor;
        this.card = card3d;
        this._loop = this._loop.bind(this);
        this._loop();
    }

    _loop() {
        if (STATE.isVisible) {
            STATE.t += 0.003;
            this.bg?.draw(STATE.t);
            this.cursor?.tick();
            this.card?.tick();
        }
        requestAnimationFrame(this._loop);
    }
}

/* ============================================================
   INIT — Wire everything together on DOMContentLoaded
   ============================================================ */
onReady(() => {
    /* Core systems */
    const perf = new Performance();
    const bgCvs = new CanvasBackground();
    const cursor = new Cursor();
    const prog = new ProgressBar();
    const nav = new Navigation();
    const a11y = new Accessibility(nav);

    /* Visual effects */
    const typewriter = new Typewriter('.eyebrow span');
    const glitch = new GlitchText();
    const magnetic = new MagneticElements();
    const ripple = new Ripple();
    const card3d = new Card3D();
    const tilt = new ProjectTilt();
    const particles = new FloatingParticles();

    /* Scroll-driven */
    const reveal = new ScrollReveal();
    const contact = new ContactForm();

    /* Master RAF loop */
    new AnimationLoop(bgCvs, cursor, card3d);

    /* ── Glow border on skill blocks ── */
    $$('.skill-block').forEach(el => el.classList.add('glow-border'));

    /* ── Sound toggle via keyboard shortcut: Ctrl + M ── */
    document.addEventListener('keydown', e => {
        if (e.ctrlKey && e.key === 'm') {
            CONFIG.sound.enabled ? SoundFX.disable() : SoundFX.enable();
        }
    });

    /* ── Smooth scroll for all anchor links ── */
    $$('a[href^="#"]').forEach(a => {
        a.addEventListener('click', e => {
            const target = $(a.getAttribute('href'));
            if (!target) return;
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    /* ── Expose public API (debug / extension) ── */
    window.JG = { CONFIG, STATE, SoundFX };

    console.log(
        '%c P. JOGENDRA — Portfolio Engine Loaded ✦ ',
        'background:#07070A;color:#00E5FF;font-family:monospace;font-size:13px;padding:6px 12px;border:1px solid #00E5FF;'
    );
});