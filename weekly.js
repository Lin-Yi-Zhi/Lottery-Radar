// 01. 僅在指定專案、乾淨且與遠端同步的主分支上更新
const { execFileSync } = require('node:child_process');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const run = (file) => execFileSync(process.execPath, [file], { stdio: 'inherit' });
if (
  git('branch', '--show-current') !== 'main' ||
  git('remote', 'get-url', '--push', 'origin') !==
    'https://github.com/Lin-Yi-Zhi/Lottery-Radar.git' ||
  git('status', '--porcelain')
)
  throw Error('請先確認分支、遠端或未提交修改');
git('fetch', 'origin', 'main');
if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main'))
  throw Error('遠端版本不同，請先檢查並同步');
// 02. 只提交程式產生的三份資料，不覆寫其他人的提交
run('scraper.js');
run('verify.js');
const month = JSON.parse(require('node:fs').readFileSync('data/lottery.json')).date.slice(0, 7);
const files = ['data/local.js', 'data/lottery.json', 'data/history/' + month + '.json'];
git('add', '--', ...files);
if (git('diff', '--cached', '--name-only', '--', ...files)) {
  git(
    '-c',
    'user.name=Lin-Yi-Zhi',
    '-c',
    'user.email=Lin-Yi-Zhi@users.noreply.github.com',
    'commit',
    '-m',
    '每週核對台彩發行紀錄與月快照',
    '--',
    ...files
  );
  git('push', 'origin', 'main');
}
if (!git('ls-remote', 'origin', 'refs/heads/main').startsWith(git('rev-parse', 'HEAD')))
  throw Error('遠端版本尚未確認');
console.log('已確認 GitHub main', git('rev-parse', '--short', 'HEAD'));
