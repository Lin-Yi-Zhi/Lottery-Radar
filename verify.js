// 01. 驗證週更資料及本月快照，防止過期內容被誤認為更新成功
const fs = require('node:fs');
const assert = require('node:assert/strict');
const raw = fs.readFileSync('data/lottery.json', 'utf8');
const { date, games } = JSON.parse(raw);
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
const age = (Date.parse(today) - Date.parse(date)) / 86400000;
assert(age >= 0 && age <= 7, '資料日期異常或已過期，請在本機執行 node weekly.js');
if (process.env.GITHUB_EVENT_NAME === 'schedule')
  assert(age < 7, '本週尚未更新，請在本機執行 node weekly.js');
assert(
  fs.readFileSync('data/history/' + date.slice(0, 7) + '.json', 'utf8').trim() === raw.trim(),
  '月快照不同步'
);
assert(
  fs
    .readFileSync('data/local.js', 'utf8')
    .includes('window.lottery=' + raw.trim().replaceAll('<', '\\u003c') + ';'),
  '離線版不同步'
);
assert(games.length && new Set(games.map((g) => g.id)).size === games.length);
const listed = games.filter((g) => g.listed);
assert(listed.length > 0);
for (const g of games) {
  assert(g.issued >= g.winners && g.winners > 0 && g.start <= g.end && g.end <= g.deadline, g.id);
  if (!g.prizes && !g.listed) continue;
  assert(g.prizes?.[0]?.[0] === g.top && g.prizes[0][1] === g.winners, g.id);
  const count = g.prizes.reduce((sum, [p, n]) => {
    assert(p > 0 && n > 0, g.id);
    return sum + n;
  }, 0);
  assert(count <= g.issued, g.id);
  if (g.rate) assert(Math.abs((count / g.issued) * 100 - g.rate) < 0.011, g.id);
}
console.log(
  date,
  '總期數',
  games.length,
  '在售',
  listed.length,
  '獎金表',
  games.filter((g) => g.prizes).length
);
