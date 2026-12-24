export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'CapacityConnect');

  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include', // HTTP-only JWT session cookie — zero localStorage tokens!
  });

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? ((await res.json()) as Record<string, unknown>) : {};

  if (!res.ok) {
    const msg =
      typeof payload.error === 'string'
        ? payload.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status, payload);
  }

  return payload as T;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'TRAINEE':
      return 'Trainee';
    case 'COURSE_CREATOR':
      return 'Course Creator';
    case 'COURSE_MENTOR':
      return 'Course Mentor';
    case 'OPPORTUNITY_CURATOR':
      return 'Opportunity Curator';
    case 'ADMIN':
      return 'Administrator';
    default:
      return role;
  }
}

export function roleHomePath(role: string): string {
  switch (role) {
    case 'TRAINEE':
      return '/trainee';
    case 'COURSE_CREATOR':
      return '/creator';
    case 'COURSE_MENTOR':
      return '/mentor';
    case 'OPPORTUNITY_CURATOR':
      return '/curator';
    case 'ADMIN':
      return '/admin';
    default:
      return '/';
  }
}
