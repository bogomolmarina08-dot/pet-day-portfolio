(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  /* ---------- toast ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), 3200);
  }

  /* ---------- header: shadow, burger, active link ---------- */
  const header = $('.header');
  const nav = $('#nav');
  const burger = $('#burger');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 4);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  const sections = ['program', 'speakers', 'venue', 'register'].map(id => document.getElementById(id));
  const navLinks = $$('.nav a:not(.btn)');
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id && !a.dataset.format));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => s && spy.observe(s));

  /* "Трансляция" → registration with the online format preselected */
  $$('[data-format]').forEach(a => a.addEventListener('click', () => {
    const r = $(`#regForm input[name="format"][value="${a.dataset.format}"]`);
    if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
  }));

  /* ---------- countdown ---------- */
  const eventDate = new Date('2026-06-20T11:00:00+03:00');
  const cd = $('#countdown');
  function plural(n, forms) {
    const n10 = n % 10, n100 = n % 100;
    return forms[n10 === 1 && n100 !== 11 ? 0 : n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20) ? 1 : 2];
  }
  function tick() {
    const diff = eventDate - Date.now();
    if (diff <= 0) {
      // during the event day show a live badge, afterwards hide the line
      cd.innerHTML = diff > -8 * 3600e3 ? '<b>Идёт сейчас!</b> Подключайтесь к трансляции' : '';
      return;
    }
    const d = Math.floor(diff / 864e5), h = Math.floor(diff / 36e5) % 24, m = Math.floor(diff / 6e4) % 60;
    cd.innerHTML = d > 0
      ? `До начала <b>${d} ${plural(d, ['день', 'дня', 'дней'])} ${h} ч</b>`
      : `До начала <b>${h} ч ${m} мин</b>`;
  }
  tick();
  setInterval(tick, 30000);

  /* ---------- schedule: scroll-snapped list, centered item is active ---------- */
  const sched = $('#schedule');
  const slots = $$('.slot', sched);
  let activeIdx = -1;
  function markActive() {
    const box = sched.getBoundingClientRect();
    const mid = box.top + box.height / 2;
    let best = 0, bestDist = Infinity;
    slots.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    if (best !== activeIdx) {
      slots.forEach((s, i) => s.classList.toggle('is-active', i === best));
      activeIdx = best;
    }
  }
  function goTo(i, smooth = true) {
    i = Math.max(0, Math.min(slots.length - 1, i));
    const s = slots[i];
    sched.scrollTo({ top: s.offsetTop - sched.clientHeight / 2 + s.offsetHeight / 2, behavior: smooth ? 'smooth' : 'auto' });
  }
  let raf;
  sched.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(markActive); }, { passive: true });
  slots.forEach((s, i) => s.addEventListener('click', () => { stopAuto(); goTo(i); }));
  $('#schedPrev').addEventListener('click', () => { stopAuto(); goTo(activeIdx - 1); });
  $('#schedNext').addEventListener('click', () => { stopAuto(); goTo(activeIdx + 1); });
  sched.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); stopAuto(); goTo(activeIdx + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); stopAuto(); goTo(activeIdx - 1); }
  });
  // start on the 3rd slot like in the mockup
  requestAnimationFrame(() => { goTo(2, false); markActive(); });

  // gentle auto-advance while the block is visible, stops on interaction
  let autoTimer = null, autoStopped = false;
  function stopAuto() { autoStopped = true; clearInterval(autoTimer); }
  ['wheel', 'touchstart', 'pointerdown'].forEach(ev => sched.addEventListener(ev, stopAuto, { passive: true }));
  const board = $('.board');
  // orange line in the program block draws itself when it scrolls into view
  const line = $('.board__line');
  if (line && getComputedStyle($('.board__bg')).display !== 'none' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const len = Math.ceil(line.getTotalLength());
    line.style.strokeDasharray = len;
    line.style.strokeDashoffset = len;
  }
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting) {
      board.classList.add('is-visible');
      if (line) line.style.strokeDashoffset = 0;
      if (!autoStopped && !autoTimer) {
        autoTimer = setInterval(() => goTo(activeIdx + 1 >= slots.length ? 0 : activeIdx + 1), 3500);
      }
    } else if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  }, { threshold: 0.3 }).observe(board);

  /* ---------- form helpers ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function fieldError(input, msg) {
    const wrap = input.closest('.field');
    if (!wrap) return;
    wrap.classList.toggle('is-invalid', !!msg);
    const err = $('.field__error', wrap);
    if (err) err.textContent = msg || '';
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function validateInput(input) {
    const v = input.value.trim();
    let msg = '';
    if (input.required && !v) msg = 'Заполните это поле';
    else if (input.type === 'email' && v && !EMAIL_RE.test(v)) msg = 'Похоже, в адресе почты ошибка';
    else if (input.minLength > 0 && v.length < input.minLength) msg = `Минимум ${input.minLength} ${plural(input.minLength, ['символ', 'символа', 'символов'])}`;
    fieldError(input, msg);
    return !msg;
  }
  function wireLiveValidation(form) {
    $$('input[type=text], input[type=email], textarea', form).forEach(inp => {
      inp.addEventListener('blur', () => { if (inp.value) validateInput(inp); });
      inp.addEventListener('input', () => { if (inp.closest('.field')?.classList.contains('is-invalid')) validateInput(inp); });
    });
  }
  const fakeSend = () => new Promise(res => setTimeout(res, 700));

  /* ---------- registration ---------- */
  const regForm = $('#regForm');
  const regSuccess = $('#regSuccess');
  const petCheck = $('#petCheck');
  const formatError = $('#formatError');
  wireLiveValidation(regForm);

  regForm.addEventListener('change', e => {
    if (e.target.name === 'format') {
      formatError.textContent = '';
      petCheck.hidden = e.target.value !== 'offline';
    }
  });

  function showRegSuccess(data) {
    const offline = data.format === 'offline';
    $('#regSuccessTitle').textContent = `${data.name}, вы в списке!`;
    $('#regSuccessText').textContent = offline
      ? `Ждём вас 20 июня в 11:00 в «Академии» (Ленинградский проспект, 36).${data.pet ? ' Подготовим место для вашего питомца 🐾' : ''} Подтверждение отправили на ${data.email}.`
      : `Ссылку на трансляцию пришлём на ${data.email} за час до начала — 20 июня в 10:00.`;
    regForm.hidden = true;
    regSuccess.hidden = false;
  }

  regForm.addEventListener('submit', async e => {
    e.preventDefault();
    const inputs = $$('input[type=text], input[type=email]', regForm);
    let ok = inputs.map(validateInput).every(Boolean);
    const format = regForm.elements.format.value;
    if (!format) { formatError.textContent = 'Выберите формат участия'; ok = false; }
    if (!ok) { $('[aria-invalid="true"]', regForm)?.focus(); return; }

    const data = {
      name: regForm.elements.name.value.trim(),
      surname: regForm.elements.surname.value.trim(),
      email: regForm.elements.email.value.trim().toLowerCase(),
      format,
      pet: format === 'offline' && regForm.elements.pet.checked,
      at: new Date().toISOString(),
    };
    const list = store.get('petday-registrations', []);
    if (list.some(r => r.email === data.email)) {
      fieldError(regForm.elements.email, 'Этот email уже зарегистрирован');
      regForm.elements.email.focus();
      return;
    }
    const btn = $('button[type=submit]', regForm);
    btn.disabled = true; btn.textContent = 'Отправляем…';
    await fakeSend();
    list.push(data);
    store.set('petday-registrations', list);
    btn.disabled = false; btn.textContent = 'Зарегистрироваться';
    showRegSuccess(data);
    confetti(24);
  });

  $('#regAgain').addEventListener('click', () => {
    regForm.reset();
    petCheck.hidden = true;
    regSuccess.hidden = true;
    regForm.hidden = false;
    regForm.elements.name.focus();
  });

  /* ---------- "Остались вопросы?" form ---------- */
  const askToggle = $('#askToggle');
  const ask = $('#ask');
  const askForm = $('#askForm');
  const askSuccess = $('#askSuccess');
  const askCount = $('#askCount');
  const agreeError = $('#agreeError');
  wireLiveValidation(askForm);

  function openAsk(scroll = true) {
    ask.hidden = false;
    askToggle.setAttribute('aria-expanded', 'true');
    askToggle.textContent = 'Скрыть форму';
    if (scroll) setTimeout(() => ask.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    setTimeout(() => (askForm.hidden ? null : askForm.elements.name.focus({ preventScroll: true })), 400);
  }
  function closeAsk() {
    ask.hidden = true;
    askToggle.setAttribute('aria-expanded', 'false');
    askToggle.textContent = 'Остались вопросы?';
  }
  askToggle.addEventListener('click', () => (ask.hidden ? openAsk() : closeAsk()));
  $$('[data-ask]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openAsk(); }));

  askForm.elements.question.addEventListener('input', e => { askCount.textContent = e.target.value.length; });
  askForm.elements.agree.addEventListener('change', () => { agreeError.textContent = ''; });

  askForm.addEventListener('submit', async e => {
    e.preventDefault();
    let ok = $$('input[type=text], input[type=email], textarea', askForm).map(validateInput).every(Boolean);
    if (!askForm.elements.agree.checked) { agreeError.textContent = 'Нужно согласие с политикой конфиденциальности'; ok = false; }
    if (!ok) { $('[aria-invalid="true"]', askForm)?.focus(); return; }

    const data = {
      name: askForm.elements.name.value.trim(),
      email: askForm.elements.email.value.trim(),
      topic: askForm.elements.topic.value,
      question: askForm.elements.question.value.trim(),
      at: new Date().toISOString(),
    };
    const btn = $('button[type=submit]', askForm);
    btn.disabled = true; btn.textContent = 'Отправляем…';
    await fakeSend();
    const list = store.get('petday-questions', []);
    list.push(data);
    store.set('petday-questions', list);
    btn.disabled = false; btn.textContent = 'Отправить вопрос';
    $('#askSuccessText').textContent = `${data.name}, ответим на ${data.email} в течение одного рабочего дня.`;
    askForm.hidden = true;
    askSuccess.hidden = false;
  });

  $('#askAgain').addEventListener('click', () => {
    askForm.reset();
    askCount.textContent = '0';
    askSuccess.hidden = true;
    askForm.hidden = false;
    askForm.elements.name.focus();
  });

  /* ---------- privacy modal ---------- */
  const privacy = $('#privacy');
  $$('[data-open="privacy"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    if (typeof privacy.showModal === 'function') privacy.showModal();
    else toast('Мы используем ваши данные только для участия в конференции');
  }));
  privacy.addEventListener('click', e => { if (e.target === privacy) privacy.close(); });

  /* ---------- placeholder socials ---------- */
  $$('.social').forEach(a => a.addEventListener('click', e => {
    if (a.getAttribute('href') === '#') { e.preventDefault(); toast('Ссылки на соцсети появятся ближе к конференции'); }
  }));

  /* ---------- sparkle: paw confetti ---------- */
  function confetti(n = 30) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('img');
      p.src = 'assets/paw.svg';
      p.alt = '';
      p.className = 'confetti';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      p.style.animationDuration = 2 + Math.random() * 2 + 's';
      p.style.animationDelay = Math.random() * .6 + 's';
      const s = .6 + Math.random() * .9;
      p.style.width = 26 * s + 'px'; p.style.height = 28 * s + 'px';
      p.addEventListener('animationend', () => p.remove());
      document.body.appendChild(p);
    }
  }
  $('#sparkle').addEventListener('click', () => { confetti(); toast('Гав! Увидимся на Pet Day 🐾'); });
})();
