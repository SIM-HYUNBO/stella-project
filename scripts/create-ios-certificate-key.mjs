import { generateKeyPairSync, createPrivateKey } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const directory = resolve(root, 'output/ios/signing');
const path = resolve(directory, 'certificate-key.pem');
mkdirSync(directory, { recursive: true });
if (existsSync(path)) {
  const key = createPrivateKey(readFileSync(path));
  if (key.asymmetricKeyType !== 'rsa') throw Error('Existing key is not RSA; it was not overwritten.');
  console.log('Existing certificate key retained.');
} else {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  writeFileSync(path, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  console.log('Created a certificate key locally. No Apple request was made.');
}
console.log(`Private file (do not commit or paste in chat): ${path}`);
