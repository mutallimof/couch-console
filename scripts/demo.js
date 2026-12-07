// `npm run demo`: starts the console and prints the demo link. In demo mode three virtual phones join by themselves and play like a
// distracted friend, so one person with a keyboard can try a whole game night in 60 seconds without any phone.
//   Open the link, press "No phone? Use mouse & keyboard", then Enter on the big Play card, Enter again to start the night.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = process.env.PORT || '3000';
const server = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
let told = false;
server.stdout.on('data', (d) => {
  process.stdout.write(d);
  if (!told && String(d).includes('running at')) {
    told = true;
    console.log(`\n  DEMO MODE: open  http://localhost:${port}/console.html?demo=3\n  1. Click "No phone? Use mouse & keyboard"   2. Enter = open Play   3. Enter = start the night\n  (Arrow keys move, Enter = A, Esc = B. Three virtual phones vote and play by themselves.)\n`);
  }
});
process.on('SIGINT', () => { server.kill(); process.exit(0); });
server.on('exit', (code) => process.exit(code ?? 0));
