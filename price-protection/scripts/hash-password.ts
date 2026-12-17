import { randomBytes } from 'node:crypto';
import { hashPassword } from '../src/password.js';

const minLength = 12;

function askHidden(question: string) {
  return new Promise<string>((resolve) => {
    const { stdin, stdout } = process;
    let value = '';

    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();

    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\u0003') process.exit(1);
        if (char === '\r' || char === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          resolve(value);
          return;
        }
        value = char === '\u007f' || char === '\b' ? value.slice(0, -1) : value + char;
      }
    };
    stdin.on('data', onData);
  });
}

if (!process.stdin.isTTY) {
  console.error('Kör skriptet direkt i en terminal.');
  process.exit(1);
}

const password = await askHidden('Nytt adminlösenord: ');
if (password.length < minLength) {
  console.error(`Lösenordet måste ha minst ${minLength} tecken.`);
  process.exit(1);
}
if ((await askHidden('Skriv det igen: ')) !== password) {
  console.error('Lösenorden är inte lika.');
  process.exit(1);
}

console.log('\nLägg in raderna i .env och i Vercels miljövariabler:\n');
console.log(`ADMIN_PASSWORD_HASH=${await hashPassword(password)}`);
console.log(`SESSION_SECRET=${randomBytes(32).toString('base64url')}`);
