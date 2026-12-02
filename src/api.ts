import type {
  CanvasBlock,
  CmsDocument,
  ContentType,
  DocumentStatus,
  DocumentSummary,
  Metrics,
  Template,
} from './types';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

function errorMessage(detail: unknown): string {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg || item.message || JSON.stringify(item)).join(' ');
  }
  if (detail && typeof detail === 'object') {
    const value = detail as Record<string, unknown>;
    if (typeof value.message === 'string') {
      const missing = Array.isArray(value.missing_required)
        ? ` Faltan: ${value.missing_required.join(', ')}.`
        : '';
      return `${value.message}.${missing}`;
    }
  }
  return 'El servicio rechazó la operación. Revisa los datos e inténtalo de nuevo.';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError('No se pudo contactar cms-core-api. Comprueba que esté activo en el puerto 8080.', 0);
  }

  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(errorMessage(body?.detail), response.status);
  }
  return body as T;
}

function mutationKey(): Record<string, string> {
  return { 'Idempotency-Key': crypto.randomUUID() };
}

function jsonBody(value: unknown): Pick<RequestInit, 'body'> {
  return { body: JSON.stringify(value) };
}

export interface MutationResult {
  document_id: string;
  status: DocumentStatus;
  updated_at: string;
  recompilation_triggered?: boolean;
}

export interface DocumentInput {
  title: string;
  slug: string;
  content_type: ContentType;
  template_id: string;
  metadata_values: CmsDocument['metadata_values'];
  canvas_blocks: CanvasBlock[];
}

export const api = {
  async listDocuments(): Promise<DocumentSummary[]> {
    const result = await request<{ items: DocumentSummary[] }>('/api/v1/documents?limit=100');
    return result.items;
  },

  async listTemplates(): Promise<Template[]> {
    const result = await request<{ items: Template[] }>('/api/v1/templates?limit=100');
    return result.items;
  },

  getDocument(documentId: string): Promise<CmsDocument> {
    return request<CmsDocument>(`/api/v1/documents/${documentId}`);
  },

  createDocument(input: DocumentInput): Promise<{ document_id: string }> {
    return request('/api/v1/documents', {
      method: 'POST',
      headers: mutationKey(),
      ...jsonBody(input),
    });
  },

  updateDocument(documentId: string, input: DocumentInput): Promise<MutationResult> {
    return request(`/api/v1/documents/${documentId}`, {
      method: 'PUT',
      ...jsonBody({
        title: input.title,
        slug: input.slug,
        template_id: input.template_id,
        metadata_values: input.metadata_values,
        canvas_blocks: input.canvas_blocks,
      }),
    });
  },

  deleteDocument(documentId: string): Promise<void> {
    return request(`/api/v1/documents/${documentId}`, { method: 'DELETE' });
  },

  submitReview(documentId: string): Promise<{ status: DocumentStatus }> {
    return request(`/api/v1/documents/${documentId}/submit-review`, {
      method: 'POST',
      headers: mutationKey(),
    });
  },

  publishDocument(documentId: string): Promise<MutationResult> {
    return request(`/api/v1/documents/${documentId}/publish`, {
      method: 'POST',
      headers: mutationKey(),
      ...jsonBody({ override_review_warnings: true }),
    });
  },

  duplicateDocument(documentId: string, input: {
    title: string;
    slug: string;
    template_id?: string;
    metadata_values?: CmsDocument['metadata_values'];
    canvas_blocks?: CanvasBlock[];
  }): Promise<{ document_id: string; status: DocumentStatus }> {
    return request(`/api/v1/documents/${documentId}/duplicate`, {
      method: 'POST',
      headers: mutationKey(),
      ...jsonBody(input),
    });
  },

  archiveDocument(documentId: string): Promise<MutationResult> {
    return request(`/api/v1/documents/${documentId}/archive`, {
      method: 'POST',
      headers: mutationKey(),
    });
  },

  getMetrics(documentId: string, dateFrom = '', dateTo = ''): Promise<Metrics> {
    const query = new URLSearchParams();
    if (dateFrom) query.set('date_from', dateFrom);
    if (dateTo) query.set('date_to', dateTo);
    const suffix = query.size ? `?${query}` : '';
    return request(`/api/v1/documents/${documentId}/metrics${suffix}`);
  },
};
