/* ============================================================
   JIU — весь интерактив сайта. Чистый Vanilla JS, без зависимостей.
   Подключение в index.html: <script src="js/main.js" defer></script>
   ============================================================ */

/* ------------------------------------------------------------
   1. КОНФИГ — единственное место, где правятся ссылки и промо
   ------------------------------------------------------------ */
const CONFIG = {
  telegramChannel: 'https://t.me/Jiu_Anime',   // публичный Telegram-канал
  telegramManager: 'https://t.me/fawwero',   // личка менеджера
  promoCode: 'JIU-VHS5',              // промокод из VHS-пасхалки
  promoDiscount: '5%'                 // скидка на первый заказ
};

/* ------------------------------------------------------------
   2. УТИЛИТЫ
   ------------------------------------------------------------ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const prefersReduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const rand = (min, max) => Math.random() * (max - min) + min;

/* ------------------------------------------------------------
   3. ССЫЛКИ ИЗ КОНФИГА → все [data-tg-link] + год в футере
   ------------------------------------------------------------ */
function initTgLinks() {
  $$('[data-tg-link]').forEach((el) => {
    const url = el.dataset.tgLink === 'manager'
      ? CONFIG.telegramManager
      : CONFIG.telegramChannel;
    if (url) el.setAttribute('href', url);
  });
}

function initYear() {
  const box = $('#year');
  if (box) box.textContent = String(new Date().getFullYear());
}

function initReloadLinks() {
  $$('[data-reload-page]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.reload();
    });
  });
}

/* ------------------------------------------------------------
   3.1 ПЕРЕКЛЮЧАТЕЛЬ ТЕМЫ (Свет / Тьма)
   ------------------------------------------------------------ */
function initTheme() {
  const btn = $('#theme-toggle');
  const root = document.documentElement;
  const kanji = btn ? $('.theme-toggle__kanji', btn) : null;
  const label = btn ? $('.theme-toggle__text', btn) : null;

  const apply = (isDark) => {
    if (isDark) {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
    if (btn) btn.setAttribute('aria-pressed', String(isDark));
    if (kanji) kanji.textContent = isDark ? '夜' : '昼';
    if (label) label.textContent = isDark ? 'ТЬМА' : 'СВЕТ';
  };

  let isDark = root.getAttribute('data-theme') === 'dark';
  apply(isDark);

  if (!btn) return;
  btn.addEventListener('click', () => {
    isDark = root.getAttribute('data-theme') !== 'dark';
    apply(isDark);
    try {
      localStorage.setItem('jiu-theme', isDark ? 'dark' : 'light');
    } catch (_) { /* ignore storage errors */ }
  });
}

/* ------------------------------------------------------------
   4. ЗАСТАВКА «Разрез катаной»
   Таймлайн (~1.3с):
     0мс   — логотип въезжает
     350мс — бело-красный блик лезвия + микротряска экрана
     660мс — логотип гаснет
     780мс — оверлей рвётся на 2 треугольника и разъезжается
     1320мс— сценарий заканчивается, оверлей уходит из DOM
   Клик или Esc пропускают всё мгновенно.
   ------------------------------------------------------------ */
function initIntro(onDone) {
  const done = typeof onDone === 'function' ? onDone : () => {};
  const intro = $('#intro');
  if (!intro) { done(); return; }

  /* --- ПОКАЗ 1 РАЗ ЗА СЕССИЮ (включить при проде) ---
     раскомментировать блок ниже и закомментировать «всегда показываем»:
  if (sessionStorage.getItem('jiu-intro-seen')) {
    intro.remove();
    done();
    return;
  }
  sessionStorage.setItem('jiu-intro-seen', '1');
  ------------------------------------------------------ */

  if (prefersReduced()) {
    intro.remove();
    done();
    return;
  }

  const timers = [];
  const at = (ms, fn) => timers.push(window.setTimeout(fn, ms));
  let closed = false;

  const onClick = (e) => { e.preventDefault(); close(true); };
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      close(true);
    }
  };

  function close(byUser) {
    if (closed) return;
    closed = true;
    timers.forEach(window.clearTimeout);
    window.clearTimeout(failsafeTimer);
    intro.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey);
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';

    if (byUser) {
      // «сразу пропускаем»: короткое затухание вместо остатка сценария
      intro.classList.add('is-done');
      intro.style.pointerEvents = 'none';
      window.setTimeout(() => { intro.remove(); done(); }, 200);
    } else {
      intro.style.pointerEvents = 'none';
      intro.remove();
      done();
    }
  }

  // жёсткий страховочный таймер: гарантированно разблокирует экран через 1.8с
  const failsafeTimer = window.setTimeout(() => {
    if (closed) return;
    closed = true;
    timers.forEach(window.clearTimeout);
    intro.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey);
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    intro.style.pointerEvents = 'none';
    intro.style.display = 'none';
    intro.remove();
    done();
  }, 1800);

  intro.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);

  at(0,    () => intro.classList.add('is-armed'));
  at(350,  () => intro.classList.add('is-slash'));
  at(660,  () => intro.classList.add('is-cut'));
  at(780,  () => intro.classList.add('is-open'));
  at(1320, () => close(false));
}

/* ------------------------------------------------------------
   5. «ВПЕЧАТЫВАНИЕ» ФРЕЙМОВ ПРИ ПРОКРУТКЕ (IntersectionObserver)
   Классы ставим сразу, а наблюдение включается позже — через
   initIntro(done), чтобы первый «штамп» пришёлся на открытие сайта.
   ------------------------------------------------------------ */
const REVEAL_SEL = [
  '.frame--hero > .frame__panel',
  '.frame--eye > .frame__panel',
  '.frame--tbc > .frame__panel',
  '.cat > .frame__panel',
  '.step > .frame__panel',
  '.section-title',
  '.footer__inner'
].join(', ');

function initReveal() {
  const targets = $$(REVEAL_SEL);
  if (!targets.length) return () => {};

  if (prefersReduced() || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('reveal', 'is-in'));
    return () => {};
  }

  targets.forEach((el) => {
    el.classList.add('reveal');

    // каскад внутри ряда/сетки: у .cat и .step считаем индекс карточки
    const item = el.closest('.cat, .step') || el;
    const idx = Array.prototype.indexOf.call(item.parentElement.children, item);
    if (idx > 0) {
      el.style.setProperty('--reveal-delay', `${Math.min(idx, 4) * 70}ms`);
    }
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

  return () => targets.forEach((el) => io.observe(el));
}

/* ------------------------------------------------------------
   6. ОНОМАТОПЕЯ ПРИ КЛИКЕ — манга-звук ~0.6с возле курсора
   ------------------------------------------------------------ */
const SFX_TEXTS = ['シュッ!', 'БАМ!', 'ドドド!', 'КЛИК!'];

const SFX_SEL = [
  '.btn',
  '.cat__link',
  '.footer__nav a',
  '.qr',
  '.step__bubble',
  '.tbc__arrow',
  '.vhs-secret',
  '.modal__close'
].join(', ');

function spawnSfx(x, y) {
  const wrap = document.createElement('div');
  wrap.className = 'sfx' + (Math.random() < 0.4 ? ' sfx--red' : '');
  wrap.setAttribute('aria-hidden', 'true');

  const tag = document.createElement('span');
  tag.className = 'sfx__tag';
  tag.textContent = SFX_TEXTS[Math.floor(Math.random() * SFX_TEXTS.length)];
  tag.style.setProperty('--r', `${rand(-14, 14).toFixed(1)}deg`);
  wrap.appendChild(tag);

  // держим вспышку во вьюпорте и чуть выше курсора
  const padX = 96;
  const padY = 56;
  wrap.style.left = `${Math.min(Math.max(x + rand(-16, 16), padX), window.innerWidth - padX)}px`;
  wrap.style.top = `${Math.min(Math.max(y + rand(-36, -10), padY), window.innerHeight - padY)}px`;

  document.body.appendChild(wrap);
  window.setTimeout(() => wrap.remove(), 640);
}

function initSfx() {
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const hit = e.target.closest(SFX_SEL);
    if (!hit) return;

    let x = e.clientX;
    let y = e.clientY;
    if (!x && !y) {                       // активация с клавиатуры — центр элемента
      const r = hit.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    }
    spawnSfx(x, y);
  });
}

/* ------------------------------------------------------------
   7. СЕКРЕТНАЯ VHS-ПАСХАЛКА → глитч «зажёванной плёнки» → модалка
   ------------------------------------------------------------ */
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* пробуем запасной способ */ }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

function initVhsEgg() {
  const trigger = $('.vhs-secret');
  const chew = $('#vhs-chew');
  const modal = $('#promo-modal');
  if (!trigger || !chew || !modal) return;

  // промо подставляем из CONFIG — в разметке лежат только заглушки
  const codeBox = $('#promo-code');
  const discBox = $('#promo-discount');
  if (codeBox) codeBox.textContent = CONFIG.promoCode;
  if (discBox) discBox.textContent = CONFIG.promoDiscount;

  const card = $('.modal__card', modal);
  const copyBtn = $('#copy-promo');
  const copyLabel = copyBtn ? $('.btn__text', copyBtn) : null;

  let busy = false;
  let lastFocus = null;
  let copyTimer = 0;

  const openModal = () => {
    lastFocus = document.activeElement;
    modal.hidden = false;

    // блокируем скролл страницы без «прыжка» из-за исчезнувшего скроллбара
    const sw = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (sw > 0) document.body.style.paddingRight = `${sw}px`;

    if (card) card.focus();
  };

  const closeModal = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  };

  trigger.addEventListener('click', () => {
    if (busy || !modal.hidden) return;

    if (prefersReduced()) {
      openModal();
      return;
    }

    busy = true;
    chew.classList.add('is-on');
    document.body.classList.add('is-vhs-chew');

    window.setTimeout(() => {
      chew.classList.remove('is-on');
      document.body.classList.remove('is-vhs-chew');
      busy = false;
      openModal();
    }, 500);
  });

  // закрытие: по фону, по крестику, по Esc
  modal.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-modal-close]')) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  // простая фокус-ловушка внутри диалога
  modal.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || modal.hidden) return;
    const items = $$('button, a[href]', modal).filter(
      (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  // копирование промокода: текст меняется мгновенно
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      copyBtn.classList.add('is-done');
      if (copyLabel) copyLabel.textContent = 'Скопировано!';
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-done');
        if (copyLabel) copyLabel.textContent = 'Скопировать промокод';
      }, 1600);

      copyText(CONFIG.promoCode);
    });
  }
}

/* ------------------------------------------------------------
   8. ИНТЕРАКТИВНЫЙ СКРИНТОН НА ФОНЕ (#bg-dots)
   ------------------------------------------------------------ */
function initBgDots() {
  const canvas = $('#bg-dots');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const SPACING = 26;
  const BASE_R = 1.5;
  const RADIUS = 120;
  const RADIUS_SQ = RADIUS * RADIUS;
  const PUSH = 28;
  const SPRING = 0.12;
  const DAMPING = 0.78;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let dots = [];
  let dotColor = 'rgba(0, 0, 0, .12)';
  let accentColor = '#E61E2A';
  let rafId = 0;
  let resizeTimer = 0;

  const mouse = { x: -9999, y: -9999, active: false };

  const isStaticMode = () =>
    prefersReduced() ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.innerWidth < 768;

  const readColors = () => {
    const styles = getComputedStyle(document.documentElement);
    dotColor = styles.getPropertyValue('--canvas-dot').trim() || 'rgba(0, 0, 0, .12)';
    accentColor = styles.getPropertyValue('--canvas-dot-accent').trim() || '#E61E2A';
  };

  const buildGrid = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    dots = [];
    const offsetX = (width % SPACING) * 0.5;
    const offsetY = (height % SPACING) * 0.5;
    for (let y = offsetY; y <= height; y += SPACING) {
      for (let x = offsetX; x <= width; x += SPACING) {
        dots.push({ ox: x, oy: y, x, y, vx: 0, vy: 0 });
      }
    }
  };

  const drawStatic = () => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      ctx.moveTo(d.ox + BASE_R, d.oy);
      ctx.arc(d.ox, d.oy, BASE_R, 0, Math.PI * 2);
    }
    ctx.fill();
  };

  const tick = () => {
    rafId = 0;
    ctx.clearRect(0, 0, width, height);

    let moving = mouse.active;
    ctx.fillStyle = dotColor;
    ctx.beginPath();

    const accented = [];

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      let tx = d.ox;
      let ty = d.oy;
      let heat = 0;

      if (mouse.active) {
        const dx = d.ox - mouse.x;
        const dy = d.oy - mouse.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < RADIUS_SQ && distSq > 0.001) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / RADIUS;
          const force = falloff * falloff * PUSH;
          tx += (dx / dist) * force;
          ty += (dy / dist) * force;
          heat = falloff;
        }
      }

      d.vx = (d.vx + (tx - d.x) * SPRING) * DAMPING;
      d.vy = (d.vy + (ty - d.y) * SPRING) * DAMPING;
      d.x += d.vx;
      d.y += d.vy;

      if (
        !moving &&
        (Math.abs(d.x - d.ox) > 0.05 ||
          Math.abs(d.y - d.oy) > 0.05 ||
          Math.abs(d.vx) > 0.05 ||
          Math.abs(d.vy) > 0.05)
      ) {
        moving = true;
      }

      if (heat > 0.15) {
        accented.push({ x: d.x, y: d.y, r: BASE_R + heat * 1.3, alpha: Math.min(0.85, 0.25 + heat * 0.6) });
      } else {
        ctx.moveTo(d.x + BASE_R, d.y);
        ctx.arc(d.x, d.y, BASE_R, 0, Math.PI * 2);
      }
    }

    ctx.fill();

    if (accented.length) {
      ctx.save();
      ctx.fillStyle = accentColor;
      for (let i = 0; i < accented.length; i++) {
        const a = accented[i];
        ctx.globalAlpha = a.alpha;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (moving) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const kick = () => {
    if (isStaticMode()) {
      drawStatic();
      return;
    }
    if (!rafId) rafId = window.requestAnimationFrame(tick);
  };

  readColors();
  buildGrid();
  if (isStaticMode()) {
    drawStatic();
  } else {
    kick();
  }

  window.addEventListener('mousemove', (e) => {
    if (isStaticMode()) return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    kick();
  }, { passive: true });

  const deactivate = () => {
    mouse.active = false;
    mouse.x = -9999;
    mouse.y = -9999;
    if (!isStaticMode()) kick();
  };

  document.addEventListener('mouseleave', deactivate);
  window.addEventListener('blur', deactivate);

  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      buildGrid();
      if (isStaticMode()) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        drawStatic();
      } else {
        kick();
      }
    }, 120);
  });

  if ('MutationObserver' in window) {
    new MutationObserver(() => {
      readColors();
      if (isStaticMode()) drawStatic();
      else kick();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
}

/* ------------------------------------------------------------
   9. СТАРТ (запуск на DOMContentLoaded, не дожидаясь window.load)
   ------------------------------------------------------------ */
function boot() {
  initTgLinks();
  initYear();
  initReloadLinks();
  initTheme();
  initSfx();
  initVhsEgg();

  const startReveal = initReveal() || (() => {});
  let dotsStarted = false;
  const startDots = () => {
    if (dotsStarted) return;
    dotsStarted = true;
    window.setTimeout(initBgDots, 60);
  };

  initIntro(() => {
    startReveal();
    startDots();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
initSfx();
initVhsEgg();

const startReveal = initReveal() || (() => {});
initIntro(startReveal);
