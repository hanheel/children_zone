import type { PostHog } from 'posthog-js';

// 홍보 효과 측정용 기록. PostHog(개인 조직 children_zone)로 보낸다
// 쿠키를 쓰지 않고 방문자를 하루 단위로 익명 집계한다. 화면 녹화·자동 클릭 수집은 끈다
const KEY = 'phc_BYDxU9esEEMmQEQeX7H2QQMpkquRRemZqBvLP4k3Y7nY';
const HOST = 'https://us.i.posthog.com';
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

// 만든 사람 기기는 집계에서 뺀다: 한 번 children-zone.me/?internal=1 로 열면 그 브라우저에 표시가 남는다
// 다시 집계에 넣으려면 ?internal=0 으로 연다
const FLAG = 'cz_internal';
const params = new URLSearchParams(location.search);
if (params.has('internal')) {
  try { params.get('internal') === '0' ? localStorage.removeItem(FLAG) : localStorage.setItem(FLAG, '1'); } catch { /* 저장이 막힌 브라우저 */ }
  params.delete('internal');
  history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : '') + location.hash);
}
let internal = false;
try { internal = localStorage.getItem(FLAG) === '1'; } catch { /* 저장이 막힌 브라우저 */ }

type Props = Record<string, unknown>;
let ph: PostHog | null = null;
const queue: [string, Props][] = [];

// 채널별 링크 꼬리표(?from=insta)를 유입 경로로 남긴다. utm_source 를 쓰면 PostHog가 알아서 읽는다
const from = params.get('from');

if (!local && !internal) {
  import('posthog-js').then(({ default: posthog }) => {
    posthog.init(KEY, {
      api_host: HOST,
      cookieless_mode: 'always',
      person_profiles: 'never',
      autocapture: false,
      capture_pageview: true,
      capture_pageleave: true,
      disable_session_recording: true,
      enable_heatmaps: false,
      capture_dead_clicks: false,
    });
    if (from) posthog.register({ from });
    ph = posthog;
    queue.splice(0).forEach(([e, p]) => posthog.capture(e, p));
  }).catch(() => { /* 기록 실패는 사이트 동작에 영향을 주지 않는다 */ });
}

/** 이벤트 기록. 로컬 개발 중에는 콘솔에만 찍는다 */
export function track(event: string, props: Props = {}): void {
  if (local || internal) { console.debug('[track]', event, props); return; }
  if (ph) ph.capture(event, props); else queue.push([event, props]);
}
