import type { AppRoute, ChoiceOption, EventResponse, ScheduleEvent } from './types';

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;

export function formatDateLabel(date: Date): string {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const w = WEEKDAYS[date.getDay()];
  return `${m}/${d}(${w})`;
}

export function formatDateFromIso(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return formatDateLabel(new Date(y, m - 1, d));
}

export function getWeekdayTone(label: string): 'sat' | 'sun' | 'normal' {
  if (label.includes('(土)') || label.includes('（土）')) return 'sat';
  if (label.includes('(日)') || label.includes('（日）')) return 'sun';
  return 'normal';
}

export function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}:${ss}`;
}

export function formatShortDate(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd}`;
}

export function parseHash(rawHash: string): AppRoute {
  const cleaned = rawHash.replace(/^#\/?/, '').trim();
  if (!cleaned) {
    return { page: 'home' };
  }

  const [pathPart, queryPart] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  const params = new URLSearchParams(queryPart || '');

  if (segments.length === 0) {
    return { page: 'home' };
  }

  const first = segments[0];
  if (first === 'admin') {
    return { page: 'admin' };
  }
  if (first === 'new') {
    return { page: 'new', copyFrom: params.get('copy') || undefined };
  }

  const eventId = first;
  const sub = segments[1];
  if (sub === 'c' || sub === 'count' || sub === 'counts') {
    return { page: 'counts', eventId };
  }
  if (sub === 'r' || sub === 'answers' || sub === 'responses') {
    return { page: 'responses', eventId };
  }
  if (sub === 'edit') {
    return { page: 'edit', eventId };
  }
  return { page: 'respond', eventId };
}

export function routeToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '';
    case 'admin':
      return '#admin';
    case 'new':
      return route.copyFrom ? `#new?copy=${encodeURIComponent(route.copyFrom)}` : '#new';
    case 'respond':
      return `#${encodeURIComponent(route.eventId)}`;
    case 'counts':
      return `#${encodeURIComponent(route.eventId)}/c`;
    case 'responses':
      return `#${encodeURIComponent(route.eventId)}/r`;
    case 'edit':
      return `#${encodeURIComponent(route.eventId)}/edit`;
  }
}

export function navigate(route: AppRoute): void {
  const target = routeToHash(route);
  if (target === '') {
    window.history.pushState(null, '', window.location.pathname + window.location.search);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function getBaseUrl(): string {
  return window.location.origin + window.location.pathname;
}

export function buildFullUrl(route: AppRoute): string {
  const base = getBaseUrl();
  const hash = routeToHash(route);
  return hash ? `${base}${hash}` : base;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      return true;
    } catch {
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const bom = '\uFEFF';
  const csv = bom + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCountsCsv(event: ScheduleEvent, responses: EventResponse[]): void {
  const header = ['人数', ...event.dates.map((d) => `日程 [${d.label}]`)];
  const choiceRows = event.choices.map((choice) => {
    const counts = event.dates.map((slot) =>
      responses.filter((r) => r.answers[slot.id] === choice.key).length
    );
    return [choice.symbol, ...counts];
  });
  const rows: (string | number)[][] = [
    header,
    ...choiceRows,
    [],
    ['投票総数'],
    [responses.length],
  ];
  downloadCsv(`${event.title}_人数集計.csv`, rows);
}

export function exportResponsesCsv(event: ScheduleEvent, responses: EventResponse[]): void {
  const symbolMap: Record<string, string> = {};
  event.choices.forEach((c: ChoiceOption) => {
    symbolMap[c.key] = c.symbol;
  });

  const header = [
    'タイムスタンプ',
    '氏名',
    ...event.dates.map((d) => `日程 [${d.label}]`),
    ...(event.allowComment ? ['備考'] : []),
  ];

  const sorted = [...responses].sort((a, b) => a.createdAt - b.createdAt);
  const body = sorted.map((r) => [
    formatTimestamp(r.createdAt),
    r.name,
    ...event.dates.map((slot) => symbolMap[r.answers[slot.id]] ?? ''),
    ...(event.allowComment ? [r.comment ?? ''] : []),
  ]);

  downloadCsv(`${event.title}_回答状況.csv`, [header, ...body]);
}

export function suggestNextEventId(existingIds: string[]): string {
  const numericIds = existingIds
    .map((id) => (/^\d+$/.test(id) ? Number(id) : 0))
    .filter((n) => n > 0);
  let next = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1;
  while (existingIds.includes(String(next))) {
    next += 1;
  }
  return String(next);
}

export function sanitizeEventId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

const RESERVED_IDS = new Set(['admin', 'new', 'edit', 'c', 'r', 'count', 'counts', 'answers', 'responses']);

export function validateEventId(id: string): string | null {
  if (!id) return 'URL用のIDを入力してください。';
  if (!/^[a-z0-9_-]{1,24}$/.test(id)) {
    return '半角英数字・ハイフン・アンダースコア（1〜24文字）で入力してください。';
  }
  if (RESERVED_IDS.has(id)) {
    return `「${id}」はシステム予約語のため使用できません。別のIDにしてください。`;
  }
  return null;
}

export function createSlotId(index: number): string {
  return `d_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 6)}`;
}
