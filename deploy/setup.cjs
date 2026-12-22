const { writeFileSync, existsSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
if (existsSync('.env')) {
  console.log('Existing .env preserved');
  process.exit(0);
}
const tag = { x64: 'lab4-amd64', arm64: 'lab4' }[process.arch];
if (!tag) throw Error('Unsupported architecture: ' + process.arch);
const values = ['PG_PASS', 'CACHE_PASS', 'ACCESS_KEY', 'REFRESH_KEY'].map(
  (name) => name + '=' + randomBytes(32).toString('hex'),
);
writeFileSync('.env', ['LAB_TAG=' + tag, ...values, ''].join('\n'), {
  flag: 'wx',
  mode: 0o600,
});
console.log('Created .env for ' + tag);
