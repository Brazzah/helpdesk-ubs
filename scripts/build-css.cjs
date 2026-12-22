// #BAGIAN_FILE - Build CSS Tailwind untuk halaman aplikasi.
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');

const project = resolve(__dirname, '..');
const cli = require.resolve('tailwindcss/lib/cli.js');

for (const profile of ['civitas', 'login', 'dashboard', 'admin']) {
  const build = spawnSync(process.execPath, [
    cli,
    '--config', 'tailwind.config.cjs',
    '--input', 'css/tailwind.input.css',
    '--output', `css/tailwind-${profile}.css`,
    '--minify',
  ], {
    cwd: project,
    env: { ...process.env, UBS_CSS_PROFILE: profile },
    stdio: 'inherit',
  });

  if (build.error) throw build.error;
  if (build.status !== 0) process.exit(build.status ?? 1);
}
