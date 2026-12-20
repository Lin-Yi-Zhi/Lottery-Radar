// 01. 導覽、本機偏好與格式化
const $ = (s) => document.querySelector(s),
  page = document.body.dataset.page,
  result = $('#result');
const paths = {
  radar:
    'M22 12a10 10 0 1 1-5-8.66 M18 12a6 6 0 1 1-5-6 M12 12l9-9 M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  menu: 'M3 5h18M3 12h18M3 19h18',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  heart: 'M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z',
  star: 'M10 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9M19 2v6m-3-3h6',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
  moon: 'M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11Z',
  chart: 'M4 20V12h3v8zm7 0V4h3v16zm7 0V8h3v12z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  compare: 'M3 4h7v16H3zM14 4h7v16h-7z',
};
const icon = (k) =>
  `<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
function read(k, v) {
  try {
    return JSON.parse(localStorage.getItem('lr-' + k)) ?? v;
  } catch {
    return v;
  }
}
function save(k, v) {
  try {
    localStorage.setItem('lr-' + k, JSON.stringify(v));
  } catch {
    toast('瀏覽器無法保留設定');
  }
}
function theme(light) {
  document.documentElement.classList.toggle('light', light);
  $('#theme').innerHTML = icon(light ? 'moon' : 'sun');
}
theme(read('light', false));
$('#theme').onclick = () => {
  const light = !document.documentElement.classList.contains('light');
  theme(light);
  save('light', light);
};
function menu(open) {
  $('#more').hidden = !open;
  $('#menu').setAttribute('aria-expanded', open);
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menu(false);
});
let timeout;
function toast(t) {
  $('#toast').textContent = t;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($('#toast').textContent = ''), 2400);
}
const num = (n) => n.toLocaleString('zh-TW', { maximumFractionDigits: 2 }),
  money = (n) => '$' + num(n),
  amount = (n) => (n >= 10000 ? num(n / 10000) + ' 萬' : money(n));
const pct = (n) => (n == null ? '未提供' : (100 * n).toFixed(2) + '%');
const odds = (n) => '1 / ' + num(Math.round(1 / n));
const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const uniq = (a) => [...new Set(a)];
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }),
  month = today.slice(0, 7);
let games,
  active,
  asof,
  reportMonth,
  metric = 'chance',
  favorites = read('favorites', []),
  compare = read('compare', []);
const find = (id) => games.find((g) => g.id === id);
const metrics = {
  chance: '頭獎機率',
  win: '中獎率',
  back: '回本率',
  profit: '獲利率',
  rtp: '返還率',
  ev: '期望損益',
  top: '最高獎金',
  start: '最新上市',
  end: '即將下市',
};
const value = (g, key) =>
  g[key] == null
    ? '未提供'
    : key === 'chance'
      ? odds(g.chance)
      : key === 'top'
        ? amount(g.top)
        : key === 'ev'
          ? money(g.ev)
          : ['start', 'end'].includes(key)
            ? g[key]
            : pct(g[key]);
function sort(arr, key) {
  return [...arr].sort((a, b) =>
    a[key] == null
      ? b[key] == null
        ? 0
        : 1
      : b[key] == null
        ? -1
        : key === 'start'
          ? b.start.localeCompare(a.start)
          : key === 'end'
            ? a.end.localeCompare(b.end)
            : b[key] - a[key]
  );
}
// 02. 單張發行統計，未公開的獎金不可補值
function analyze(g) {
  const status =
    today < g.start
      ? '尚未上市'
      : today > g.deadline
        ? '兌獎截止'
        : today > g.end
          ? '已下市'
          : g.listed
            ? '公告在售'
            : '未列在售';
  const a = { ...g, status, chance: g.winners / g.issued, win: g.rate ? g.rate / 100 : null };
  if (g.prizes) {
    const count = (min) => g.prizes.reduce((n, [p, c]) => n + (p >= min ? c : 0), 0) / g.issued;
    const avg = g.prizes.reduce((n, [p, c]) => n + p * c, 0) / g.issued;
    Object.assign(a, {
      win: count(1),
      back: count(g.price),
      profit: count(g.price + 1),
      rtp: avg / g.price,
      ev: avg - g.price,
    });
  }
  return a;
}
const fav = (g) =>
  `<button class="save" data-fav="${g.id}" aria-label="收藏${esc(g.name)}" aria-pressed="${favorites.includes(g.id)}">${icon('heart')}</button>`;
const add = (g) =>
  `<button class="chip" data-add="${g.id}" aria-pressed="${compare.includes(g.id)}">${compare.includes(g.id) ? '移出比較' : '加入比較'}</button>`;
const url = (g) => 'detail.html?id=' + g.id;
const empty = '<p>沒有符合條件的彩券。</p>';
function cards(arr) {
  return (
    arr
      .map(
        (g) =>
          `<article class="panel"><div class="row"><a class="ticket" href="${url(g)}" style="--accent:${['#72c7c0', '#e2af62', '#9daeee', '#cc8796'][+g.id % 4]}"><span>${esc(g.name)}<small>第 ${g.id} 期 · ${money(g.price)}</small></span></a>${fav(g)}</div><p>頭獎 ${amount(g.top)}　·　${g.winners} 張</p><small>原始頭獎機率</small><div class="big">${odds(g.chance)}</div><div class="row">${add(g)}<a href="${url(g)}">看分析 →</a></div><p class="sub">${g.status} · ${g.start} 發行</p></article>`
      )
      .join('') || empty
  );
}
function rank(arr, key) {
  if (!arr.length) return empty;
  return (
    '<div class="rank head"><span>#</span><span>票款 / 面額</span><span>頭獎金額</span><span>' +
    metrics[key] +
    '</span></div>' +
    arr
      .map(
        (g, i) =>
          `<div class="rank"><strong>${arr.findIndex((x) => x[key] === g[key]) + 1}</strong><a href="${url(g)}">${esc(g.name)}<small>${money(g.price)} · 第 ${g.id} 期</small></a><span>${amount(g.top)}</span><b>${value(g, key)}</b>${fav(g)}</div>`
      )
      .join('')
  );
}
const prices = (arr) => uniq(arr.map((g) => g.price)).sort((a, b) => a - b);
const stat = (t, v) => `<div class="stat"><small>${t}</small><b>${v}</b></div>`;
const bar = (t, v, w) =>
  `<div class="barline"><div class="row"><span>${t}</span><b>${v}</b></div><em style="width:${Math.max(0.5, Math.min(100, w))}%"></em></div>`;
const options = (arr, fn = (x) => x) =>
  arr.map((t) => `<option value="${esc(t)}">${esc(fn(t))}</option>`).join('');
const field = (id, title, content) =>
  `<label>${title}<select id="${id}">${content}</select></label>`;
// 03. 首頁摘要、面額入口與排行
function home() {
  const fresh = games.filter((g) => g.start.startsWith(reportMonth));
  $('#stats').innerHTML =
    stat('公告在售', active.length + ' 款') +
    stat('當月新發行', fresh.length + ' 款') +
    stat('在售最高獎金', active.length ? amount(Math.max(...active.map((g) => g.top))) : '—') +
    stat('資料更新', asof.replaceAll('-', '.'));
  const tabs = () => {
    $('#tabs').innerHTML = ['chance', 'win', 'back', 'rtp']
      .map((k) => `<button data-sort="${k}" aria-pressed="${k === metric}">${metrics[k]}</button>`)
      .join('');
    result.innerHTML = rank(sort(active, metric).slice(0, 5), metric);
  };
  $('#tabs').onclick = (e) => {
    if (e.target.dataset.sort) {
      metric = e.target.dataset.sort;
      tabs();
    }
  };
  tabs();
  $('#prices').innerHTML = prices(active)
    .map((n) => `<a class="chip" href="lottery.html?price=${n}">${money(n)}</a>`)
    .join('');
  $('#latest').innerHTML = cards(active.slice(0, 3));
  $('#summary').innerHTML =
    '<p>' +
    reportMonth +
    ' 發行 ' +
    fresh.length +
    ' 款 · 在售面額分布</p>' +
    prices(active)
      .map((n) => {
        const k = active.filter((g) => g.price === n).length;
        return bar(money(n), k + ' 款', (100 * k) / active.length);
      })
      .join('');
}
// 04. 彩券圖鑑、歷史、條件查詢
function browse() {
  const ranking = page === 'ranking',
    hist = page === 'history';
  $('#controls').innerHTML =
    '<div class="filters"><label>名稱或期別<input id="query" type="search" placeholder="搜尋彩券"></label>' +
    field('price', '面額', '<option value="">全部面額</option>' + options(prices(games), money)) +
    field(
      'top',
      '最低頭獎',
      options([0, 100000, 1000000, 2000000, 5000000], (n) => (n ? amount(n) : '不限'))
    ) +
    field(
      'range',
      '發行期間',
      options([
        '不限',
        '本月',
        '近三個月',
        '近半年',
        ...uniq(games.map((g) => g.start.slice(0, 4))),
      ])
    ) +
    (ranking
      ? ''
      : field(
          'status',
          '狀態',
          options(
            hist
              ? ['歷年全部', '已下市', '兌獎截止']
              : ['公告在售', '歷年全部', '已下市', '兌獎截止']
          )
        )) +
    field(
      'order',
      '排序',
      options(Object.keys(metrics), (k) => metrics[k])
    ) +
    '</div><p id="found"></p>';
  $('#order').value = ranking ? 'chance' : 'start';
  $('#price').value = new URLSearchParams(location.search).get('price') || '';
  function filter() {
    const key = $('#order').value,
      r = $('#range').value;
    const since =
      r === '本月'
        ? month
        : r.includes('近')
          ? new Date(Date.parse(today) - (r === '近半年' ? 183 : 92) * 86400000)
              .toISOString()
              .slice(0, 10)
          : '';
    const rows = sort(
      (ranking ? active : games).filter(
        (g) =>
          (g.name + g.id).toLowerCase().includes($('#query').value.trim().toLowerCase()) &&
          (!+$('#price').value || g.price === +$('#price').value) &&
          g.top >= +$('#top').value &&
          g.start >= since &&
          (!/^\d/.test(r) || g.start.startsWith(r)) &&
          (ranking || $('#status').value === '歷年全部' || g.status === $('#status').value)
      ),
      key
    );
    $('#found').textContent = '共 ' + rows.length + ' 款 · 依發行資料計算，非即時庫存。';
    result.className = ranking ? 'panel' : hist ? '' : 'cards';
    result.innerHTML = ranking
      ? rank(rows, key)
      : hist
        ? summary(rows, 'year') + '<div class="cards">' + cards(rows) + '</div>'
        : cards(rows);
  }
  $('#controls').oninput = filter;
  filter();
}
function table(head, rows) {
  return (
    '<div class="scroll"><table><thead><tr>' +
    head.map((t) => '<th>' + t + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + row.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>'
  );
}
// 05. 按總發行張數加權，報告與歷史統計
function summary(arr, type) {
  if (!arr.length) return empty;
  const group = (g) => (type === 'year' ? g.start.slice(0, 4) : g.price);
  const rows = uniq(arr.map(group))
    .sort((a, b) => (type === 'year' ? b - a : a - b))
    .map((k) => {
      const set = arr.filter((g) => group(g) === k),
        count = set.reduce((n, g) => n + g.issued, 0);
      return [
        type === 'year' ? k : money(k),
        set.length,
        num(count),
        odds(set.reduce((n, g) => n + g.winners, 0) / count),
        set.every((g) => g.prizes)
          ? pct(
              set.reduce((n, g) => n + g.rtp * g.price * g.issued, 0) /
                set.reduce((n, g) => n + g.price * g.issued, 0)
            )
          : '未提供',
      ];
    });
  return (
    '<div class="panel"><h2>發行統計</h2>' +
    table(
      [type === 'year' ? '年份' : '面額', '款數', '發行張數', '頭獎張數 / 發行量', '總返還率'],
      rows
    ) +
    '<p>同組頭獎張數合計 ÷ 發行張數合計。總返還率依發行金額加權。</p></div><br>'
  );
}
function report() {
  $('#controls').innerHTML = field(
    'period',
    '選擇月份',
    options(uniq([reportMonth, ...games.map((g) => g.start.slice(0, 7))]))
  );
  function show() {
    const period = $('#period').value,
      rows = games.filter((g) => g.start.startsWith(period));
    result.innerHTML =
      '<p>' +
      period +
      ' 共發行 ' +
      rows.length +
      ' 款。只統計當月新發行票款。</p>' +
      summary(rows, 'price') +
      (rows.length
        ? '<section class="panel"><h2>各款返還率</h2>' +
          rows.map((g) => bar(esc(g.name), pct(g.rtp), 100 * (g.rtp || 0))).join('') +
          '</section><br><div class="cards">' +
          cards(rows) +
          '</div>'
        : '');
  }
  $('#period').onchange = show;
  show();
}
// 06. 各期明細與比較
function detail() {
  const g = find(new URLSearchParams(location.search).get('id'));
  if (!g) {
    result.innerHTML = '<a href="lottery.html">請從彩券圖鑑選擇期別 →</a>';
    return;
  }
  const news = 'https://www.taiwanlottery.com/news/news/' + encodeURIComponent(g.news) + '#' + g.id;
  result.innerHTML = /* HTML */ `
    <div class="dual">
      <section class="panel">
        <div class="row">
          <h2>${esc(g.name)} · 第 ${g.id} 期</h2>
          ${fav(g)}
        </div>
        <p>${g.status}　·　每張 ${money(g.price)}　·　發行 ${num(g.issued)} 張</p>
        <p>最高獎金 ${amount(g.top)}，共 ${num(g.winners)} 張</p>
        <div class="big">頭獎 ${odds(g.chance)}</div>
        ${['win', 'back', 'profit', 'rtp']
          .map((k) => bar(metrics[k], value(g, k), (g[k] || 0) * 100))
          .join('')}
        <p>單張稅前期望損益　${value(g, 'ev')}</p>
        <div class="actions">
          ${add(g)}
          <a href="compare.html">前往比較 →</a>
        </div>
        <p>
          發行日　${g.start}
          <br />
          下市日　${g.end}
          <br />
          兌獎截止　${g.deadline}
        </p>
        ${g.news ? '<a href="' + news + '">官方上市公告 ↗</a>' : ''}
      </section>
      <section class="panel">
        <h2>獎金結構</h2>
        ${g.id === '5049'
          ? '<p>本期 5 萬元獎另含 12 個必勝客大比薩，期望值與返還率僅計現金。</p>'
          : ''}${g.prizes
          ? table(
              ['獎金', '張數', '單張機率'],
              g.prizes.map(([p, n]) => [money(p), num(n), odds(n / g.issued)])
            )
          : '無可核對的完整獎項資料。'}
        <p>以上均為發行時數據。各獎級以約幾分之一顯示。</p>
        <a href="calculator.html?id=${g.id}">前往機率試算 →</a>
      </section>
    </div>
  `;
}
function compareView() {
  compare = compare.filter(find);
  $('#controls').innerHTML = field(
    'pick',
    '選擇 2 至 4 款彩券',
    '<option value="">新增比較項目</option>' +
      options(
        games.filter((g) => !compare.includes(g.id)).map((g) => g.id),
        (id) => find(id).name + ' · ' + id + ' · ' + money(find(id).price)
      )
  );
  $('#pick').onchange = (e) => {
    if (e.target.value) toggle(e.target.value);
  };
  const a = compare.map(find);
  result.innerHTML =
    (a.length
      ? '<div class="chips">' +
        a.map((g) => `<button data-add="${g.id}">${esc(g.name)} ×</button>`).join('') +
        '</div><br>'
      : '') +
    (a.length < 2
      ? '<p>再選擇 ' + (2 - a.length) + ' 款即可比較。</p>'
      : '<div class="panel">' +
        table(
          ['指標', ...a.map((g) => esc(g.name) + ' ' + g.id)],
          [
            ['面額', ...a.map((g) => money(g.price))],
            ...Object.keys(metrics).map((k) => [
              k === 'start' ? '發行日' : k === 'end' ? '下市日' : metrics[k],
              ...a.map((g) => value(g, k)),
            ]),
          ]
        ) +
        '</div><div class="panel"><h2>每百萬張的頭獎張數</h2>' +
        a
          .map((g) =>
            bar(
              esc(g.name),
              num(g.chance * 1e6),
              (100 * g.chance) / Math.max(...a.map((x) => x.chance))
            )
          )
          .join('') +
        '</div>');
}
function toggle(id) {
  if (!compare.includes(id) && compare.length >= 4) {
    toast('最多比較四款，請先移除一款');
    return;
  }
  compare = compare.includes(id) ? compare.filter((x) => x !== id) : [...compare, id];
  save('compare', compare);
  if (page === 'compare') return compareView();
  document.querySelectorAll('[data-add]').forEach((b) => (b.outerHTML = add(find(b.dataset.add))));
  toast('比較清單已有 ' + compare.length + ' 款');
}
function favoritesView() {
  result.className = 'cards';
  result.innerHTML = favorites.length
    ? cards(favorites.map(find).filter(Boolean))
    : '<p>在圖鑑點選愛心即可收藏。<a href="lottery.html">前往圖鑑 →</a></p>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  menu(b?.id === 'menu' && $('#more').hidden);
  if (!b) return;
  const { fav: id, add: chosen } = b.dataset;
  if (id) {
    favorites = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    save('favorites', favorites);
    document
      .querySelectorAll('[data-fav]')
      .forEach((el) => el.setAttribute('aria-pressed', favorites.includes(el.dataset.fav)));
    if (page === 'favorites') favoritesView();
    toast(favorites.includes(id) ? '已加入收藏' : '已取消收藏');
  }
  if (chosen) toggle(chosen);
});
// 07. 不放回抽樣，以對數累計未中頭獎的機率
function calculator() {
  $('#game').innerHTML = options(
    games.map((g) => g.id),
    (id) => find(id).name + ' · ' + id + ' · ' + money(find(id).price)
  );
  const id = new URLSearchParams(location.search).get('id');
  if (find(id)) $('#game').value = id;
  function run() {
    const g = find($('#game').value),
      n = Math.min(g.issued, Math.floor(+$('#budget').value / g.price));
    let log = 0;
    for (let i = 0; i < n; i++) log += Math.log1p(-g.winners / (g.issued - i));
    result.innerHTML =
      '<div class="panel"><h2>' +
      esc(g.name) +
      '　' +
      n +
      ' 張</h2><p>票面合計 ' +
      money(n * g.price) +
      ' · ' +
      g.status +
      '</p><small>至少一張中頭獎的理論機率</small><div class="big">' +
      (-Math.expm1(log) * 100).toFixed(6) +
      '%</div><p>稅前期望損益 ' +
      (g.ev == null ? '未提供' : money(n * g.ev)) +
      '</p></div>';
  }
  $('#calc').onsubmit = (e) => {
    e.preventDefault();
    run();
  };
  run();
}
// 08. 本機生日換算、每日娛樂配對及圖卡分享
function fortune() {
  const seq = (n) => Array.from({ length: n }, (_, i) => i + 1);
  const signs = '摩羯 水瓶 雙魚 牡羊 金牛 雙子 巨蟹 獅子 處女 天秤 天蠍 射手'
    .split(' ')
    .map((s) => s + '座');
  $('#sign').innerHTML = options(['不指定', ...signs]);
  $('#month').innerHTML = '<option value="">略過</option>' + options(seq(12));
  $('#animal').innerHTML = options(['不指定', ...'鼠牛虎兔龍蛇馬羊猴雞狗豬']);
  $('#color').innerHTML = options(['香檳金', '翡翠綠', '暮光紫', '海洋藍', '珊瑚紅']);
  $('#mood').innerHTML = options(['開心', '平靜', '期待', '放鬆']);
  function zodiac() {
    const m = +$('#month').value,
      d = +$('#day').value;
    $('#sign').value = m
      ? signs[(m - (d < [20, 19, 21, 20, 21, 22, 23, 23, 23, 24, 23, 22][m - 1] ? 1 : 0)) % 12]
      : '不指定';
  }
  $('#month').onchange = () => {
    const m = +$('#month').value;
    $('#day').innerHTML = m
      ? options(seq(new Date(2000, m, 0).getDate()))
      : '<option value="">略過</option>';
    zodiac();
  };
  $('#month').onchange();
  $('#day').onchange = zodiac;
  $('#match').onsubmit = (e) => {
    e.preventDefault();
    const pool = active.filter((g) => g.price <= +$('#budget').value);
    if (!pool.length) {
      result.innerHTML = '<p>預算內沒有符合的在售彩券。今天也可以不買。</p>';
      return;
    }
    let seed = 0;
    for (const c of today +
      Array.from(e.target.querySelectorAll('input,select'), (x) => x.value).join('|'))
      seed = (Math.imul(seed, 31) + c.codePointAt(0)) >>> 0;
    const pick = pool[seed % pool.length],
      sign = $('#sign').value,
      color = $('#color').value;
    const message = [
      '留一點時間，做讓自己開心的事。',
      '慢慢來，享受今天的節奏。',
      '從一件小事，開始新的嘗試。',
      '放下忙碌，給自己一段散步的時間。',
    ][seed % 4];
    const entry = (name, g) =>
      `<p>${name}　<a href="${url(g)}">${esc(g.name)}</a> · ${money(g.price)}<br>頭獎 ${amount(g.top)}　${odds(g.chance)}</p>`;
    result.innerHTML =
      '<canvas width="900" height="920" aria-label="每日幸運圖卡"></canvas><div class="actions"><a id="download" class="btn" download="radar-' +
      today +
      '.png">下載圖卡</a><button class="btn ghost" id="share">分享圖卡</button></div>' +
      entry('個性配對', pick) +
      entry('原始頭獎機率最高', sort(pool, 'chance')[0]) +
      entry('隨機選一款', pool[Math.floor(Math.random() * pool.length)]) +
      '<p>個性配對依日期與選項產生，並列機率只列一款。運勢不改變任何機率。</p>';
    const canvas = $('canvas'),
      ctx = canvas.getContext('2d'),
      accent = ['#ecca89', '#65dfbc', '#d1b7fc', '#8cd3ff', '#ff9387'][$('#color').selectedIndex];
    ctx.fillStyle = '#0b1828';
    ctx.fillRect(0, 0, 900, 920);
    ctx.strokeStyle = accent;
    ctx.strokeRect(28, 28, 844, 864);
    ctx.textAlign = 'center';
    function write(t, y, size, tint = accent) {
      ctx.fillStyle = tint;
      ctx.font = 'bold ' + size + 'px "Microsoft JhengHei", sans-serif';
      ctx.fillText(t, 450, y, 786);
    }
    write('LOTTERY RADAR     /     ' + today, 110, 28);
    write(sign === '不指定' ? '今日幸運卡' : sign + ' · 今日幸運卡', 206, 48, 'white');
    for (let n = 0; n < 16; n++) {
      ctx.beginPath();
      ctx.ellipse(450, 378, 150, 71, (n * Math.PI) / 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    write(String(Math.floor(seed / 137) % 100).padStart(2, '0'), 404, 72, 'white');
    write('幸運色  ·  ' + color, 595, 34);
    write(pick.name, 685, 58, 'white');
    write(message, 770, 32);
    write('僅供娛樂，運勢不影響中獎機率。限 18 歲以上。', 855, 24, '#cedbe4');
    $('#download').href = canvas.toDataURL();
    const file = (awaitBlob) => new File([awaitBlob], 'radar.png', { type: 'image/png' });
    canvas.toBlob((blob) => {
      const files = [file(blob)];
      $('#share').onclick = async () => {
        try {
          if (navigator.canShare?.({ files }))
            await navigator.share({ files, title: '每日幸運卡' });
          else $('#download').click();
        } catch (err) {
          if (err.name !== 'AbortError') $('#download').click();
        }
      };
    });
    result.scrollIntoView({ block: 'nearest' });
  };
}
// 09. 網頁優先讀取 GitHub 最新成功快照，離線使用隨附版本
function render(data) {
  asof = data.date;
  reportMonth = asof.slice(0, 7);
  games = data.games.map(analyze);
  active = games.filter((g) => g.status === '公告在售');
  $('#updated').textContent = '台彩資料更新 ' + asof + (asof < today ? ' · 非今日快照' : '');
  const routes = {
    index: home,
    ranking: browse,
    lottery: browse,
    history: browse,
    detail,
    report,
    compare: compareView,
    calculator,
    fortune,
    favorites: favoritesView,
  };
  routes[page]?.();
}
async function init() {
  let data = window.lottery;
  if (location.protocol.startsWith('http'))
    try {
      const response = await fetch(
        'https://raw.githubusercontent.com/Lin-Yi-Zhi/Lottery-Radar/main/data/lottery.json',
        { signal: AbortSignal.timeout(3500) }
      );
      const newer = await response.json();
      if (newer.date >= data.date && newer.games?.length >= data.games.length) data = newer;
    } catch {}
  render(data);
}
init();
