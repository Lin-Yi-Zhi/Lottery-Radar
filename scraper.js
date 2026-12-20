// 01. 讀取台彩公開的發行清單、商品目錄與各期上市公告
const fs = require('node:fs');
const api = 'https://api.taiwanlottery.com/TLCAPIWeB/';
const get = async (path) => {
  const res = await fetch(api + path, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error(path + ' ' + res.status);
  const body = await res.json();
  if (body.rtCode !== 0 || !body.content) throw Error(path + ' 回應格式錯誤');
  return body.content;
};
const file = 'data/lottery.json';
const prior = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
const old = new Map(prior?.games.map((g) => [g.id, g]));
const clean = (s) =>
  s
    .replace(/<[^>]+>|&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
// 02. 僅配對同一期公告內的獎金及張數，與發行總表交叉驗證
function parse(html, g) {
  const section = html.split(/遊戲期數[：:]\s*/).find((s) => s.startsWith(g.id + '<'));
  if (!section) return null;
  const prizes = [];
  for (const row of section.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []) {
    // 第 5049 期另有實物獎，只納入現金部分。
    const raw = clean(row.replaceAll(',', ''));
    const t = g.id === '5049' ? raw.replace(/\+\s*12個必勝客大比薩/, '') : raw;
    if (!/NT\s*\$/i.test(t)) continue;
    const nums = t.match(/\d+/g)?.map(Number) || [];
    const n = (t.match(/NT\s*\$/gi) || []).length;
    if (nums.length !== 2 * n) return null;
    for (let i = 0; i < n; i++) prizes.push([nums[i], nums[i + n]]);
  }
  const rate = Number(clean(section).match(/整體中獎率\s*([\d.]+)%/)?.[1]);
  const count = prizes.reduce((t, x) => t + x[1], 0);
  if (
    !rate ||
    Math.abs((100 * count) / g.issued - rate) > 0.011 ||
    !prizes.length ||
    prizes[0][0] !== g.top ||
    prizes[0][1] !== g.winners ||
    prizes.some(([m, n]) => m <= 0 || m > g.top || n <= 0)
  )
    return null;
  return prizes;
}
// 03. 保留歷史資料，只有完整通過檢核才取代前次快照
async function run() {
  const list = (await get('Instant/List?ScratchName&Money&PageNum&PageSize')).scratchListInfos;
  const items = [];
  for (let i = 1; i <= 20; i++) {
    const r = await get(
      'Instant/Result?ScratchName&Start_ListingDate&End_ListingDate&PageNum=' +
        i +
        '&PageSize=500&Type=1'
    );
    items.push(...r.resultList);
    if (items.length === r.totalSize) break;
    if (!r.resultList.length || i === 20) throw Error('資料不完整');
  }
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const games = items.map((x) => {
    const found = list.find((t) => t.scratchId === x.scratchId);
    const g = {
      id: String(x.gameVol),
      uid: x.scratchId,
      name: x.scratchName,
      price: x.money,
      issued: x.issuedCount,
      top: x.firstPrize,
      winners: x.total_prize,
      start: x.listingDate.slice(0, 10),
      end: x.downDate.slice(0, 10),
      deadline: x.exchangeLastDate.slice(0, 10),
      news: x.newsId,
      listed: !!found,
      rate: Number(found?.oddsOfWinning) || null,
    };
    if (
      !/^\d+$/.test(g.id) ||
      !g.name ||
      ![g.price, g.issued, g.top, g.winners].every((n) => Number.isInteger(n) && n > 0) ||
      g.winners > g.issued ||
      !Number.isFinite(Date.parse(g.start)) ||
      g.start > g.end ||
      g.end > g.deadline
    )
      throw Error(JSON.stringify(g));
    return g;
  });
  if (
    !list.length ||
    new Set(games.map((g) => g.id)).size !== games.length ||
    games.length < (prior?.games.length || 1) ||
    !games.some((g) => g.listed)
  )
    throw Error('清單有誤');
  const cache = new Map();
  for (const g of games) {
    const prev = old.get(g.id);
    if (
      prev?.prizes &&
      ['news', 'issued', 'price', 'top', 'winners'].every((k) => g[k] === prev[k])
    )
      g.prizes = prev.prizes;
    else if (g.news && /^[a-f0-9]{32}$/.test(g.news)) {
      if (!cache.has(g.news)) {
        await new Promise((r) => setTimeout(r, 350));
        cache.set(g.news, (await get('News/Detail/' + g.news)).content);
      }
      g.prizes = parse(cache.get(g.news), g);
    }
  }
  const text = JSON.stringify({ date: today, games });
  fs.mkdirSync('data/history', { recursive: true });
  fs.writeFileSync('data/history/' + today.slice(0, 7) + '.json', text);
  fs.writeFileSync(
    'data/local.js',
    '// 離線資料，由 scraper.js 自動產生\nwindow.lottery=' + text.replaceAll('<', '\\u003c') + ';\n'
  );
  fs.writeFileSync(file, text);
  console.log(
    today,
    games.length,
    games.filter((g) => g.listed).length,
    games.filter((g) => g.prizes).length,
    games.filter((g) => g.listed && !g.prizes).map((g) => g.name)
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
