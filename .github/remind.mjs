// Rings the phone. PUSH_CODE comes from the app (docs/notify.js). Never print it: these logs are public.
import { createPrivateKey, sign } from 'node:crypto';

const { PUSH_CODE, CRON } = process.env;
// Two timers cover summer and winter time; only the one matching Toronto's clock today sends.
const winter = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', timeZoneName: 'shortOffset' }).format(new Date()).endsWith('GMT-5');
if (CRON && CRON.split(' ')[1] !== (winter ? '2' : '1')) console.log('Other timer handles today.');
else if (!PUSH_CODE) { console.log('No PUSH_CODE secret yet.'); process.exitCode = CRON ? 0 : 1; }
else {
  let code;
  try { code = JSON.parse(Buffer.from(PUSH_CODE.trim(), 'base64url')); } catch { throw new Error('PUSH_CODE is not a code from the app.'); }
  const part = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(code.sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://thissauce.github.io/year-in-pixels/' });
  const proof = sign('sha256', Buffer.from(body), { key: createPrivateKey({ key: code.key, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }).toString('base64url');
  // No message body: the app's service worker holds the words. TTL: a phone that is off for 3 hours skips the night.
  const res = await fetch(code.sub.endpoint, { method: 'POST', headers: { Authorization: `vapid t=${body}.${proof}, k=${code.pub}`, TTL: '10800', Urgency: 'high' } });
  console.log('Push service answered', res.status);
  if (!res.ok) { console.log(res.status === 404 || res.status === 410 ? 'The phone code expired: turn notifications on again in the app and update PUSH_CODE.' : 'Not delivered.'); process.exitCode = 1; }
}
