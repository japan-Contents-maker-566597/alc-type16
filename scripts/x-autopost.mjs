import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve(process.cwd(), 'scripts/x-posts-30days.json');
const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));

function percentEncode(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function buildOAuthHeader(method, url, { apiKey, apiSecret, accessToken, accessTokenSecret }) {
  const oauthParams = {
    oauth_consumer_key: apiKey,
    oauth_nonce: crypto.randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: '1.0',
  };

  const paramString = Object.keys(oauthParams)
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(oauthParams[k])}`)
    .join('&');

  const signatureBase = [method.toUpperCase(), percentEncode(url), percentEncode(paramString)].join('&');
  const signingKey = `${percentEncode(apiSecret)}&${percentEncode(accessTokenSecret)}`;
  const signature = crypto.createHmac('sha1', signingKey).update(signatureBase).digest('base64');

  const allParams = { ...oauthParams, oauth_signature: signature };
  const headerValue = Object.keys(allParams)
    .sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(allParams[k])}"`)
    .join(', ');

  return `OAuth ${headerValue}`;
}

function pickMode() {
  const inputMode = (process.env.INPUT_MODE || '').trim();
  if (inputMode) return inputMode;
  const cron = (process.env.EVENT_CRON || '').trim();
  if (cron === '15 17 * * 1,4') return 'midnight';
  return 'daily';
}

function pickPost(mode) {
  const startMs = Date.parse((data.startDate || '2027-01-01') + 'T00:00:00+09:00');
  const nowMs = Date.now();
  const elapsedDays = Math.max(0, Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24)));
  if (mode === 'midnight') {
    const list = data.midnight;
    // Twice a week progression (approx every 3-4 days)
    const slot = Math.floor(elapsedDays / 3);
    return list[slot % list.length];
  }
  const list = data.daily;
  return list[elapsedDays % list.length];
}

async function main() {
  const mode = pickMode();
  const isDryRun = mode === 'dryrun';
  const effectiveMode = isDryRun ? 'daily' : mode;
  const text = pickPost(effectiveMode);

  console.log(`[X AutoPost] mode=${mode} (effective=${effectiveMode})`);
  console.log('--- POST CONTENT ---');
  console.log(text);
  console.log('--------------------');

  if (isDryRun) {
    console.log('[DRYRUN] API call skipped. Setup looks good!');
    return;
  }

  const creds = {
    apiKey: process.env.X_API_KEY,
    apiSecret: process.env.X_API_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN,
    accessTokenSecret: process.env.X_ACCESS_TOKEN_SECRET,
  };

  if (!creds.apiKey || !creds.apiSecret || !creds.accessToken || !creds.accessTokenSecret) {
    throw new Error('Missing X API credentials in GitHub Secrets (X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_TOKEN_SECRET).');
  }

  const endpoint = 'https://api.x.com/2/tweets';
  const authHeader = buildOAuthHeader('POST', endpoint, creds);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  const body = await res.text();
  if (!res.ok) {
    throw new Error(`X API error (${res.status}): ${body}`);
  }
  console.log('[SUCCESS] Posted to X:', body);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
