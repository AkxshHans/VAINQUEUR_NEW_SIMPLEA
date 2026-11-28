/* =========================================================================
   VAINQUEUR: interactions + motion (no dependencies)
   ========================================================================= */

/* ---- SETTINGS: paste your old animated site's address here ---- */
const OLD_SITE_URL = 'https://vainqueur-website-2.vercel.app/';
const WHATSAPP_NUMBER = '916284265597';

(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------------- Colour theme switch ---------------- */
  const themeBtns = $$('[data-theme-set]');
  const metaTheme = $('meta[name="theme-color"]');
  const applyTheme = (name, save) => {
    if (name === 'crimson') root.dataset.theme = 'crimson'; else delete root.dataset.theme;
    themeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === name)));
    if (metaTheme) metaTheme.content = name === 'crimson' ? '#6B0F0A' : '#FDFCFC';
    if (save) { try { localStorage.setItem('vq-theme', name); } catch (e) { /* storage unavailable */ } }
  };
  applyTheme(root.dataset.theme === 'crimson' ? 'crimson' : 'light', false);
  themeBtns.forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeSet, true)));

  /* ---------------- Background music ----------------
     Browsers block sound until the visitor interacts with the page, so we
     try to play right away and otherwise start on the first tap/click/key. */
  const audio = $('#theme-music');
  const musicBtn = $('[data-music]');
  if (audio && musicBtn) {
    const label = $('.music__label', musicBtn);
    let wantsMusic = true;
    try { wantsMusic = localStorage.getItem('vq-music') !== 'off'; } catch (e) { /* ignore */ }
    audio.volume = 0;
    const setUI = (on) => {
      musicBtn.classList.toggle('is-playing', on);
      musicBtn.setAttribute('aria-pressed', String(on));
      musicBtn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
      label.textContent = on ? 'Sound on' : 'Sound off';
    };
    let fadeId = 0;
    const fadeTo = (target, ms, done) => {
      const id = ++fadeId; // a newer fade cancels older ones
      const start = audio.volume, t0 = performance.now();
      const step = (now) => {
        if (id !== fadeId) return;
        const p = Math.min(1, (now - t0) / ms);
        audio.volume = Math.min(1, Math.max(0, start + (target - start) * p));
        if (p < 1) requestAnimationFrame(step); else if (done) done();
      };
      requestAnimationFrame(step);
    };
    const play = () => {
      if (audio.dataset.ducked) return Promise.resolve(false); // a reel is playing with sound
      return audio.play().then(() => { setUI(true); fadeTo(0.55, 1500); return true; }).catch(() => false);
    };
    const pause = () => fadeTo(0, 400, () => { audio.pause(); });
    const unlockEvents = ['pointerdown', 'keydown', 'touchstart'];
    const onFirstInteraction = (e) => {
      if (e.target.closest && e.target.closest('[data-music]')) return; // the button handles itself
      unlockEvents.forEach((ev) => window.removeEventListener(ev, onFirstInteraction, true));
      if (wantsMusic && audio.paused) play();
    };
    if (wantsMusic) {
      play().then((ok) => { if (!ok) unlockEvents.forEach((ev) => window.addEventListener(ev, onFirstInteraction, true)); });
    }
    // Lets the reels pause the site music while a video plays with sound.
    window.vqMusic = {
      duck() {
        if (!wantsMusic) return;
        audio.dataset.ducked = '1';
        if (!audio.paused) fadeTo(0, 300, () => { if (audio.dataset.ducked) audio.pause(); });
      },
      restore() { if (audio.dataset.ducked === '1') { delete audio.dataset.ducked; if (wantsMusic) play(); } },
      isOn() { return wantsMusic; },
    };
    musicBtn.addEventListener('click', () => {
      if (audio.paused) {
        wantsMusic = true; play();
      } else {
        wantsMusic = false; setUI(false); pause();
      }
      try { localStorage.setItem('vq-music', wantsMusic ? 'on' : 'off'); } catch (e) { /* ignore */ }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !audio.paused) audio.pause();
      else if (!document.hidden && wantsMusic && musicBtn.classList.contains('is-playing') && !audio.dataset.ducked) audio.play().catch(() => {});
    });
  }

  /* ---------------- Reels: play with sound in view, pause site music ---------------- */
  const reels = $$('[data-reel]');
  if (reels.length) {
    let userInteracted = false;
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => { userInteracted = true; }, { once: true, capture: true }));
    let active = null;
    const wrapOf = (v) => v.closest('.reel');
    const setSoundUI = (v) => {
      const on = !v.muted;
      wrapOf(v).classList.toggle('is-sound', on);
      const b = $('[data-reel-sound]', wrapOf(v));
      b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
    };
    const start = (v) => {
      if (active && active !== v) stop(active, false);
      active = v;
      v.muted = false;
      const go = () => v.play().then(() => {
        wrapOf(v).classList.add('is-playing');
        if (!v.muted && window.vqMusic) window.vqMusic.duck();
        setSoundUI(v);
      });
      go().catch(() => { // sound blocked: play silently, visitor can tap for sound
        v.muted = true;
        go().catch(() => {});
      });
    };
    const stop = (v, resumeMusic = true) => {
      v.pause();
      wrapOf(v).classList.remove('is-playing');
      if (active === v) {
        active = null;
        if (resumeMusic && window.vqMusic) window.vqMusic.restore();
      }
    };
    const visible = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const v = en.target;
        const inView = en.isIntersecting && en.intersectionRatio >= 0.6;
        visible.set(v, inView);
        if (inView) { if (!active) start(v); }
        else if (active === v) {
          stop(v, false);
          const next = reels.find((r) => visible.get(r));
          if (next) start(next); else if (window.vqMusic) window.vqMusic.restore();
        } else if (!v.paused) stop(v, false);
      });
    }, { threshold: [0, 0.6, 1] });
    reels.forEach((v) => {
      io.observe(v);
      const wrap = wrapOf(v);
      $('[data-reel-sound]', wrap).addEventListener('click', () => {
        v.muted = !v.muted;
        if (v.paused) start(v); else if (!v.muted && window.vqMusic) window.vqMusic.duck();
        if (v.muted && window.vqMusic) window.vqMusic.restore();
        setSoundUI(v);
      });
      $('[data-reel-play]', wrap).addEventListener('click', () => start(v));
      v.addEventListener('click', () => { if (v.paused) start(v); else stop(v); });
    });
  }

  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  /* ---------------- Old site link ---------------- */
  $$('[data-old-site]').forEach((a) => {
    if (OLD_SITE_URL) {
      a.href = OLD_SITE_URL;
    } else {
      a.removeAttribute('href');
      a.classList.add('is-pending');
      a.setAttribute('aria-disabled', 'true');
      a.setAttribute('title', 'Link coming soon');
      const label = a.querySelector('.hero__old-label') || a.querySelector('span') || a;
      const note = document.createElement('small');
      note.className = 'old-site-note';
      note.textContent = 'Link coming soon';
      if (a.classList.contains('old-link')) { note.textContent = '· link coming soon'; a.querySelector('span').append(note); }
      else if (a.classList.contains('btn')) a.querySelector('span').textContent = 'Animated site: link coming soon';
      else a.textContent = 'Animated site (soon)';
    }
  });

  /* ---------------- Loader ---------------- */
  const loader = $('[data-loader]');
  const finishLoad = () => {
    if (root.classList.contains('is-loaded')) return;
    root.classList.add('is-loaded');
    // After the headline has risen in, stop clipping it so no letter can ever be cut.
    const ht = document.querySelector('.hero__title');
    if (ht) setTimeout(() => ht.classList.add('is-done'), 1700);
    if (loader) {
      loader.classList.add('is-done');
      setTimeout(() => loader.remove(), 1000);
    }
  };
  if (!root.classList.contains('motion')) finishLoad();
  else {
    const minShow = new Promise((r) => setTimeout(r, 1100));
    const heroImg = $('.hero__media img');
    const imgReady = new Promise((r) => {
      if (!heroImg || heroImg.complete) r();
      else { heroImg.addEventListener('load', r, { once: true }); heroImg.addEventListener('error', r, { once: true }); }
    });
    Promise.all([minShow, imgReady]).then(finishLoad);
    setTimeout(finishLoad, 3500); // never block the page
  }

  /* ---------------- Header ---------------- */
  const header = $('[data-header]');
  const hero = $('.hero');
  let lastY = window.scrollY;

  /* ---------------- Active nav link ---------------- */
  const navLinks = $$('[data-nav]');
  const sections = navLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${en.target.id}`));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => navIO.observe(s));

  /* ---------------- Mobile menu ---------------- */
  const menu = $('[data-menu]');
  const openBtn = $('[data-menu-open]');
  const closeBtn = $('[data-menu-close]');
  const openMenu = () => {
    menu.hidden = false;
    menu.classList.add('is-open');
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  };
  const closeMenu = (returnFocus = true) => {
    menu.hidden = true;
    menu.classList.remove('is-open');
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    if (returnFocus) openBtn.focus();
  };
  openBtn.addEventListener('click', openMenu);
  closeBtn.addEventListener('click', () => closeMenu());
  $$('a', menu).forEach((a) => a.addEventListener('click', () => closeMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') closeMenu();
    if (e.key === 'Tab') {
      const f = $$('a[href], button', menu);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.matchMedia('(min-width: 1001px)').addEventListener('change', (m) => { if (m.matches && !menu.hidden) closeMenu(false); });

  /* ---------------- Work filter ---------------- */
  const pills = $$('[data-filter] .pill');
  const cards = $$('[data-cards] .card-wrap');
  pills.forEach((p) => p.addEventListener('click', () => {
    const v = p.dataset.filterValue;
    pills.forEach((q) => q.setAttribute('aria-pressed', String(q === p)));
    let i = 0;
    cards.forEach((c) => {
      const show = v === 'all' || c.dataset.cat.split(' ').includes(v);
      c.hidden = !show;
      if (show && root.classList.contains('motion')) {
        c.classList.remove('is-in');
        c.style.setProperty('--i', String(i++));
        requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('is-in')));
      }
    });
  }));

  /* ---------------- FAQ ---------------- */
  $$('[data-accordion] .acc').forEach((item) => {
    const btn = $('.acc__q', item);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      item.classList.toggle('is-open', !open);
    });
  });

  /* =========================================================================
     COMMISSION FORM → WhatsApp
     The send control is a real <a href> that always holds the finished
     WhatsApp link, so it opens on every browser, phone and in-app viewer.
     ========================================================================= */
  const form = $('[data-letter]');
  const send = $('[data-send]');
  const msg = $('[data-letter-msg]');
  const typeSelect = $('#f-type');
  const REQUIRED = [['name', 'your name'], ['business', 'your business name'], ['type', 'the type of work'], ['phone', 'your WhatsApp number']];
  const val = (k) => String(form.elements[k].value || '').trim();
  const phoneOk = (p) => p.replace(/[^\d]/g, '').length >= 8 && /^[+\d\s\-()]+$/.test(p);

  const buildUrl = () => {
    const lines = ['To the House of Vainqueur,', '', `Name: ${val('name')}`, `Business: ${val('business')}`, `Type of work: ${val('type')}`];
    if (val('budget')) lines.push(`Project size: ${val('budget')}`);
    if (val('timeline')) lines.push(`Timeline: ${val('timeline')}`);
    lines.push(`WhatsApp: ${val('phone')}`);
    if (val('about')) lines.push('', `About my business: ${val('about')}`);
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
  };
  const setError = (key, text) => {
    const field = form.elements[key].closest('.field');
    let err = $('.err', field);
    field.classList.toggle('is-invalid', !!text);
    form.elements[key].setAttribute('aria-invalid', String(!!text));
    if (text) {
      if (!err) { err = document.createElement('span'); err.className = 'err'; err.id = `${form.elements[key].id}-err`; field.append(err); }
      err.textContent = text;
      form.elements[key].setAttribute('aria-describedby', err.id);
    } else if (err) { err.remove(); form.elements[key].removeAttribute('aria-describedby'); }
  };
  const validate = () => {
    const bad = [];
    REQUIRED.forEach(([k, label]) => {
      const v = val(k);
      let text = '';
      if (!v) text = `Please add ${label}.`;
      else if (k === 'phone' && !phoneOk(v)) text = 'Please enter a valid number with country code, e.g. +91 98765 43210.';
      setError(k, text);
      if (text) bad.push(k);
    });
    return bad;
  };
  const refresh = () => { send.href = buildUrl(); };
  $$('input, select, textarea', form).forEach((el) => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => { refresh(); if (el.closest('.field').classList.contains('is-invalid')) setError(el.name, ''); });
  });
  refresh();

  send.addEventListener('click', (e) => {
    refresh();
    const bad = validate();
    if (bad.length) {
      e.preventDefault();
      msg.className = 'letter__msg is-error';
      msg.textContent = 'A few details are missing. Please check the highlighted fields.';
      form.elements[bad[0]].focus();
      return;
    }
    // Valid: let the link open WhatsApp. Also offer a fallback link.
    send.classList.remove('is-stamping'); void send.offsetWidth; send.classList.add('is-stamping');
    msg.className = 'letter__msg is-ok';
    msg.textContent = 'Your letter is sealed and open in WhatsApp. Just press send. If it didn’t open, ';
    const a = document.createElement('a');
    a.href = send.href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'tap here';
    msg.append(a, '.');
  });
  // Enter key inside the form acts like pressing the send link.
  form.addEventListener('submit', (e) => { e.preventDefault(); send.click(); });

  // Service buttons preselect the type of work.
  $$('a[data-type]').forEach((a) => a.addEventListener('click', () => {
    typeSelect.value = a.dataset.type;
    setError('type', '');
    refresh();
  }));

  /* =========================================================================
     MOTION
     ========================================================================= */
  if (!root.classList.contains('motion')) {
    $$('[data-steps] .step').forEach((s) => s.classList.add('is-on'));
    return;
  }

  // Split headings into words; statements into words for scroll colouring.
  $$('[data-split]').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true" style="--i:${i}"><span>${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(' ');
  });
  $$('[data-words]').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span>`).join(' ');
  });
  const footWord = $('[data-word]');
  if (footWord) footWord.innerHTML = footWord.textContent.split('').map((c, i) => `<span class="ch" style="--i:${i}">${c}</span>`).join('');

  // Stagger indexes
  $$('[data-reveal-group]').forEach((g) => Array.from(g.children).forEach((c, i) => c.style.setProperty('--i', String(i))));
  cards.forEach((c, i) => c.style.setProperty('--i', String(i % 3)));
  $$('[data-steps] .step').forEach((s, i) => s.style.setProperty('--i', String(i)));

  // Reveal on enter. Clipped elements are observed through their parent.
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const target = en.target._revealTarget || en.target;
      target.classList.add('is-in');
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
  $$('[data-reveal], [data-reveal-group], [data-split], [data-steps], .footer__word').forEach((el) => io.observe(el));
  cards.forEach((el) => io.observe(el));
  $$('[data-clip]').forEach((el) => { const p = el.parentElement; p._revealTarget = el; io.observe(p); });

  /* ---------------- Scroll-linked effects (one rAF loop) ---------------- */
  const progressBar = $('[data-progress]');
  const heroTitle = $('.hero__title');
  const footStage = $('[data-footer-stage]');
  const moveLines = $$('[data-move]');
  const footSeal = $('[data-footer-seal]');
  const parallax = $$('[data-parallax]');
  const spin = $('[data-spin]');
  const wordBlocks = $$('[data-words]').map((el) => ({ el, words: $$('.w', el) }));
  const stepsWrap = $('[data-steps]');
  const stepsFill = $('[data-steps-fill]');
  const steps = $$('[data-steps] .step');
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  let ticking = false;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const docH = document.documentElement.scrollHeight - vh;

    // progress bar
    if (progressBar) progressBar.style.transform = `scaleX(${docH > 0 ? y / docH : 0})`;

    // header state
    const pastHero = y > 20;
    header.classList.toggle('is-solid', pastHero);
    if (menu.hidden) header.classList.toggle('is-hidden', y > 600 && y > lastY + 2);
    if (y < lastY - 2) header.classList.remove('is-hidden');
    lastY = y;

    // hero: image drifts, content lifts and fades
    if (hero && heroTitle && finePointer && y < hero.offsetHeight) {
      const p = y / hero.offsetHeight;
      heroTitle.style.transform = `translate3d(0, ${p * -60}px, 0)`;
      heroTitle.style.opacity = String(1 - p * 0.9);
    }

    // footer: "Vainqueur" / "Agency" move vertically, seal turns
    if (footStage) {
      const r = footStage.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        const p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); // 1 → -1 as it scrolls up
        const amp = Math.min(140, window.innerWidth * 0.1);
        moveLines.forEach((el) => { el.style.transform = `translate3d(0, ${p * Number(el.dataset.move) * amp}px, 0)`; });
        if (footSeal) footSeal.style.transform = `rotate(${p * -28}deg) scale(${1 - Math.abs(p) * 0.12})`;
      }
    }

    // parallax images inside boxes
    parallax.forEach((img) => {
      const box = img.parentElement.getBoundingClientRect();
      if (box.bottom < 0 || box.top > vh) return;
      const p = (box.top + box.height / 2 - vh / 2) / (vh / 2 + box.height / 2); // -1..1
      img.style.transform = `translate3d(0, ${p * -6}%, 0)`;
    });

    // seal rotates with scroll
    if (spin) {
      const r = spin.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) spin.style.transform = `rotate(${(vh - r.top) * 0.12}deg)`;
    }

    // statements light up word by word
    wordBlocks.forEach(({ el, words }) => {
      const r = el.getBoundingClientRect();
      const p = clamp01((vh * 0.85 - r.top) / (r.height + vh * 0.35));
      const lit = Math.round(p * words.length);
      words.forEach((w, i) => { w.style.opacity = i < lit ? '1' : ''; });
    });

    // process line fills and switches on each step
    if (stepsWrap && stepsFill) {
      const r = stepsWrap.getBoundingClientRect();
      const p = clamp01((vh * 0.75 - r.top) / (r.height * 0.9));
      stepsFill.style.transform = `scaleX(${p})`;
      steps.forEach((s, i) => s.classList.toggle('is-on', p >= i / steps.length + 0.02 || p >= 0.99));
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* ---------------- Cursor + magnetic buttons (desktop only) ---------------- */
  if (finePointer) {
    const cursor = $('[data-cursor]');
    const label = $('.cursor__label', cursor);
    let mx = -100, my = -100, cx = -100, cy = -100;
    window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; cursor.classList.add('is-visible'); }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-visible'));
    const loop = () => {
      cx += (mx - cx) * 0.2; cy += (my - cy) * 0.2;
      cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener('pointerover', (e) => {
      const card = e.target.closest('.card');
      const link = e.target.closest('a, button, select, input, textarea');
      cursor.classList.toggle('is-card', !!card);
      cursor.classList.toggle('is-link', !card && !!link);
      if (card) label.textContent = card.dataset.cursorLabel || 'View';
    });

    $$('[data-magnetic]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        el.style.transform = `translate(${dx * 10}px, ${dy * 8}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }
})();
