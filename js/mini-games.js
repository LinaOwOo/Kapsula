/* Две дополнительные игры: «Созвездия памяти» и «Лови звёзды».
   Астероидный патруль живёт в app.js. Выбор игры идёт через кнопки .gamepick.
   Рекорды этих двух игр хранятся отдельно, в localStorage под ключом orbita365-minigames. */
(() => {
  const $ = s => document.querySelector(s);
  const area = $('#extraArea'), astro = $('#astroArea');
  const picks = { ast: $('#selAst'), mem: $('#selMemory'), catch: $('#selCatch') };

  /* ---------- рекорды ---------- */
  const KEY = 'orbita365-minigames';
  const rec = { memory: 0, catch: 0 };
  try { Object.assign(rec, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const saveRec = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {} };

  let stop = null; // останавливает таймеры игры, которую покидаем

  function show(which) {
    if (stop) { stop(); stop = null; }
    for (const k in picks) picks[k].setAttribute('aria-pressed', String(k === which));
    astro.hidden = which !== 'ast';
    area.hidden = which === 'ast';
    if (which === 'mem') stop = memory();
    if (which === 'catch') stop = catcher();
  }
  picks.ast.onclick = () => show('ast');
  picks.mem.onclick = () => show('mem');
  picks.catch.onclick = () => show('catch');

  /* Общая обложка с результатом. */
  const coverHtml = (id, title, text, btn) =>
    `<div class="cover" id="${id}"><h3>${title}</h3><p class="small">${text}</p><button class="btn" data-go>${btn}</button></div>`;

  /* ---------- Созвездия памяти ---------- */
  const ICONS = [
    ['планета', '<circle cx="20" cy="20" r="9"/><ellipse cx="20" cy="20" rx="17" ry="5" transform="rotate(-20 20 20)"/>'],
    ['звезда', '<path d="M20 4l4.5 11 11.5 1-8.7 7.6 2.7 11.4L20 29l-10 6 2.7-11.4L4 16l11.5-1z"/>'],
    ['луна', '<path d="M26 5a15 15 0 1 0 9 22A12 12 0 0 1 26 5z"/>'],
    ['ракета', '<path d="M20 3c6 5 8 12 7 22H13C12 15 14 8 20 3zM13 25l-5 7 7-2zM27 25l5 7-7-2zM17 30h6l-3 6z"/>'],
    ['комета', '<circle cx="28" cy="12" r="6"/><path d="M23 17L5 35M26 19L12 35M19 14L3 28"/>'],
    ['тарелка', '<path d="M12 22a8 8 0 0 1 16 0z"/><ellipse cx="20" cy="25" rx="16" ry="5"/><path d="M12 32l-3 5M28 32l3 5"/>'],
  ];
  const svg = i => `<svg viewBox="0 0 40 40" aria-hidden="true">${ICONS[i][1]}</svg>`;

  function memory() {
    area.innerHTML =
      '<h3>Созвездия памяти</h3><p class="sub">Открой пары одинаковых символов. Чем меньше ходов, тем лучше.</p>' +
      '<div class="hud"><div class="stats"><span>Ходы: <b id="mMoves">0</b></span><span>Пары: <b id="mPairs">0/6</b></span><span>Рекорд: <b id="mBest">–</b></span></div><button class="btn ghost" id="mAgain">Новая игра</button></div>' +
      '<div class="gamebox"><div class="mgrid" id="mGrid"></div>' +
      coverHtml('mCover', 'Все пары найдены', '', 'Ещё раз') + '</div>';
    const grid = $('#mGrid'), cover = $('#mCover');
    let timer = 0;

    function start() {
      clearTimeout(timer);
      cover.hidden = true;
      grid.replaceChildren();
      let open = [], matched = 0, moves = 0, lock = false;
      const info = () => {
        $('#mMoves').textContent = moves;
        $('#mPairs').textContent = matched + '/6';
        $('#mBest').textContent = rec.memory || '–';
      };
      const order = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5];
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }

      order.forEach((k, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mcard';
        b.setAttribute('aria-label', 'Закрытая карточка ' + (i + 1));
        b.innerHTML = '<span class="in"><span class="f back">✦</span><span class="f front">' + svg(k) + '</span></span>';
        b.onclick = () => {
          if (lock || b.classList.contains('up')) return;
          b.classList.add('up');
          b.setAttribute('aria-label', 'Карточка ' + (i + 1) + ': ' + ICONS[k][0]);
          open.push([b, k, i]);
          if (open.length < 2) return;
          moves++;
          const [[a, ka], [c, kc]] = open;
          open = [];
          if (ka === kc) {
            a.classList.add('done'); c.classList.add('done');
            matched++;
            info();
            if (matched === 6) timer = setTimeout(win, 700);
          } else {
            lock = true;
            info();
            timer = setTimeout(() => {
              for (const [x, , n] of [[a, 0, +a.dataset.n], [c, 0, +c.dataset.n]]) {
                x.classList.remove('up');
                x.setAttribute('aria-label', 'Закрытая карточка ' + (n + 1));
              }
              lock = false;
            }, 800);
          }
        };
        b.dataset.n = i;
        grid.append(b);
      });
      info();

      function win() {
        const best = !rec.memory || moves < rec.memory;
        if (best) { rec.memory = moves; saveRec(); }
        cover.querySelector('h3').textContent = (best ? 'Новый рекорд! ' : '') + 'Ходов: ' + moves;
        cover.querySelector('p').textContent = best ? 'Это твой лучший результат.' : 'Рекорд: ' + rec.memory + ' ходов.';
        cover.hidden = false;
        cover.querySelector('[data-go]').focus();
        info();
      }
    }
    $('#mAgain').onclick = start;
    cover.querySelector('[data-go]').onclick = start;
    start();
    return () => clearTimeout(timer);
  }

  /* ---------- Лови звёзды ---------- */
  const STAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l5 12 13 1-10 9 3 13-11-7-11 7 3-13L2 15l13-1z"/></svg>';

  function catcher() {
    const TIME = 20;
    area.innerHTML =
      '<h3>Лови звёзды</h3><p class="sub">Касайся звёзд, пока они не погасли. Золотая даёт сразу три очка.</p>' +
      '<div class="hud"><div class="stats"><span>Очки: <b id="cScore">0</b></span><span>Время: <b id="cTime">' + TIME + '</b></span><span>Рекорд: <b id="cBest">' + (rec.catch || '–') + '</b></span></div></div>' +
      '<div class="gamebox"><div class="field" id="cField"><div class="timebar"><i id="cBar"></i></div></div>' +
      coverHtml('cCover', 'Готова?', 'Двадцать секунд, звёзды появляются по всему полю.', 'Начать') + '</div>';
    const field = $('#cField'), cover = $('#cCover');
    let tick = 0, spawn = 0, left = TIME, score = 0;
    const timers = new Set();

    const clear = () => { clearInterval(tick); clearInterval(spawn); timers.forEach(clearTimeout); timers.clear(); };
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

    function begin() {
      clear();
      field.querySelectorAll('.cstar,.plus').forEach(n => n.remove());
      score = 0; left = TIME;
      $('#cScore').textContent = 0; $('#cTime').textContent = TIME; $('#cBar').style.width = '100%';
      cover.hidden = true;
      let n = 0;
      tick = setInterval(() => {
        left = Math.max(0, left - 0.1);
        $('#cTime').textContent = Math.ceil(left);
        $('#cBar').style.width = (left / TIME * 100) + '%';
        if (left <= 0) end();
      }, 100);
      spawn = setInterval(() => {
        n++;
        const gold = n % 6 === 0, life = 1400;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cstar' + (gold ? ' gold' : '');
        b.setAttribute('aria-label', gold ? 'Золотая звезда' : 'Звезда');
        b.style.left = (10 + Math.random() * 80) + '%';
        b.style.top = (14 + Math.random() * 76) + '%';
        b.style.setProperty('--life', (life - 350) + 'ms');
        b.innerHTML = STAR;
        b.onpointerdown = e => {
          e.preventDefault();
          if (b.classList.contains('hit') || left <= 0) return;
          const pts = gold ? 3 : 1;
          score += pts;
          $('#cScore').textContent = score;
          b.classList.add('hit');
          const p = document.createElement('span');
          p.className = 'plus';
          p.textContent = '+' + pts;
          p.style.left = b.style.left; p.style.top = b.style.top;
          field.append(p);
          later(() => { b.remove(); p.remove(); }, 700);
        };
        b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.onpointerdown(e); } };
        field.append(b);
        later(() => b.remove(), life);
      }, 560);
    }

    function end() {
      clear();
      field.querySelectorAll('.cstar,.plus').forEach(n => n.remove());
      const best = score > rec.catch;
      if (best) { rec.catch = score; saveRec(); }
      $('#cBest').textContent = rec.catch || '–';
      cover.querySelector('h3').textContent = (best ? 'Новый рекорд! ' : '') + 'Поймано: ' + score;
      cover.querySelector('p').textContent = best ? 'Это твой лучший результат.' : 'Рекорд: ' + rec.catch + '.';
      cover.querySelector('[data-go]').textContent = 'Ещё раз';
      cover.hidden = false;
      cover.querySelector('[data-go]').focus();
    }

    cover.querySelector('[data-go]').onclick = begin;
    return clear;
  }
})();
