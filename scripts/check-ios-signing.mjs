import { createPrivateKey } from 'node:crypto';

const checks = {
  APP_STORE_CONNECT_ISSUER_ID: value => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value),
  APP_STORE_CONNECT_KEY_IDENTIFIER: value => /^[A-Z0-9]{10}$/.test(value),
  APP_STORE_CONNECT_PRIVATE_KEY: value => {
    const key = createPrivateKey(value);
    return key.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1';
  },
  CERTIFICATE_PRIVATE_KEY: value => {
    const key = createPrivateKey(value);
    return key.asymmetricKeyType === 'rsa' && key.asymmetricKeyDetails?.modulusLength >= 2048;
  },
};
let failed = false;
for (const [name, validate] of Object.entries(checks)) {
  try {
    if (!validate((process.env[name] || '').trim())) throw Error();
  } catch {
    // Never print either a key value or crypto parsing error details.
    console.error(`Missing or invalid GitHub Actions secret: ${name}`);
    failed = true;
  }
}
if (failed) process.exit(1);
console.log('iOS signing secrets have valid formats. Apple access is checked during signing.');

