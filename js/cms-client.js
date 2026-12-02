const DEFAULT_API_URL = import.meta.env.VITE_CMS_API_URL || 'http://localhost:8080/api/v1';

export class CmsClient {
  constructor(apiUrl = globalThis.CMS_API_URL || DEFAULT_API_URL) {
    this.apiUrl = apiUrl.replace(/\/$/, '');
  }

  async request(path, options = {}) {
    const response = await fetch(`${this.apiUrl}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
    if (!response.ok) throw new Error(`CMS ${response.status}: ${await response.text()}`);
    if (response.status === 204) return null;
    return response.json();
  }

  async documents({ status = 'PUBLICADO', limit = 100 } = {}) {
    const result = await this.request(`/documents?status=${encodeURIComponent(status)}&limit=${limit}`);
    return result.items || [];
  }

  async homepage() {
    const summaries = await this.documents();
    const candidates = summaries.filter((document) => document.content_type === 'LANDING_CV');
    const preferred = candidates.find((document) => document.slug === 'inicio') || candidates[0];
    if (preferred) return this.document(preferred.document_id);
    return null;
  }

  async document(documentId) {
    return this.request(`/documents/${encodeURIComponent(documentId)}`);
  }

  async publishedDocuments() {
    const summaries = await this.documents({ status: 'PUBLICADO', limit: 100 });
    const technical = summaries.filter((document) => document.content_type === 'DEV_BLOG');
    return Promise.all(technical.map((document) => this.document(document.document_id)));
  }

  async duplicateAsPublished(documentId, input) {
    return this.request(`/documents/${encodeURIComponent(documentId)}/duplicate`, {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify(input),
    });
  }
}

export const cms = new CmsClient();

export function safeHttpUrl(value, { allowMailto = false } = {}) {
  if (typeof value !== 'string' || !/^(https?:\/\/|mailto:)/i.test(value)) return '';
  try {
    const url = new URL(value, globalThis.location?.href || 'http://localhost/');
    if (url.protocol === 'http:' || url.protocol === 'https:' || (allowMailto && url.protocol === 'mailto:')) return url.href;
  } catch {
    return '';
  }
  return '';
}

export function safeImageUrl(value) {
  if (typeof value !== 'string' || !value) return '';
  if (/^https?:\/\//i.test(value) || value.startsWith('/')) return value;
  if (value.includes('..') || value.includes('\\')) return '';
  return `/Img/${value}`;
}

export function listItemText(item) {
  if (typeof item === 'string') return item;
  if (item == null) return '';
  if (typeof item === 'object') {
    for (const key of ['name', 'nombre', 'title', 'titulo', 'label', 'text']) {
      if (typeof item[key] === 'string') return item[key];
    }
    try { return JSON.stringify(item); } catch { return ''; }
  }
  return String(item);
}
