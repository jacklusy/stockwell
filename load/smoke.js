/**
 * Optional k6 smoke (P-06). Run against a local or deployed API:
 *   k6 run load/smoke.js
 *
 * Expects BASE_URL (default http://localhost:3000) and a valid ACCESS_TOKEN.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const TOKEN = __ENV.ACCESS_TOKEN || '';

export default function (): void {
  const headers = TOKEN
    ? { Authorization: `Bearer ${TOKEN}` }
    : {};

  const live = http.get(`${BASE_URL}/api/v1/health/live`);
  check(live, { 'live is 200': (r) => r.status === 200 });

  const ready = http.get(`${BASE_URL}/api/v1/health/ready`);
  check(ready, { 'ready is 200': (r) => r.status === 200 });

  if (TOKEN) {
    const me = http.get(`${BASE_URL}/api/v1/auth/me`, { headers });
    check(me, { 'me is 200': (r) => r.status === 200 });
  }

  sleep(1);
}
