import type {
  BlockType,
  CmsDocument,
  DocumentStatus,
  EditorBlock,
  EditorDocument,
  Template,
} from './types';

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  BORRADOR: 'Borrador',
  EN_REVISION: 'En revisión',
  PUBLICADO: 'Publicado',
  ARCHIVADO: 'Archivado',
};

export const METADATA_LABELS: Record<string, string> = {
  reading_time: 'Tiempo de lectura',
  canonical_tag: 'Etiqueta canónica',
  site_role: 'Uso en el sitio',
  full_name: 'Nombre completo',
  greeting: 'Saludo',
  headline: 'Titular profesional',
  institution: 'Institución',
  program: 'Programa académico',
  profile_image: 'Archivo de foto',
  profile_alt: 'Texto alternativo de la foto',
  contact_intro: 'Introducción de contacto',
  footer: 'Pie de página',
};

export const LIFECYCLE_LABELS: Record<string, string> = {
  LANZAMIENTO: 'Lanzamiento',
  CRECIMIENTO: 'Crecimiento',
  MADUREZ: 'Madurez',
  DECLIVE: 'Declive',
};

export const BLOCK_LABELS: Record<BlockType, string> = {
  HEADING: 'Encabezado',
  PARAGRAPH: 'Párrafo',
  CODE: 'Código',
  IMAGE: 'Imagen',
  QUOTE: 'Cita',
  LIST: 'Lista',
  CALLOUT: 'Aviso',
  DIVIDER: 'Separador',
  H2: 'Encabezado H2',
  H3: 'Encabezado H3',
};

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function formatListItem(item: unknown): string {
  if (typeof item === 'string') return item;
  if (item === null || item === undefined) return '';
  if (typeof item === 'object') {
    try {
      return JSON.stringify(item) ?? '';
    } catch {
      return '';
    }
  }
  return String(item);
}

export function parseListItems(value: string): unknown[] {
  return value.split('\n').map((line) => {
    const candidate = line.trim();
    if (candidate.startsWith('{') && candidate.endsWith('}')) {
      try {
        const parsed = JSON.parse(candidate);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      } catch {
        // Mientras se edita un JSON incompleto se conserva el texto sin descartarlo.
      }
    }
    return line;
  });
}

export function createBlock(type: BlockType, orderIndex: number): EditorBlock {
  const contentByType: Record<BlockType, Record<string, unknown>> = {
    HEADING: { text: '' },
    PARAGRAPH: { text: '' },
    CODE: { language: 'python', code: '' },
    IMAGE: { url: '', alt: '', caption: '' },
    QUOTE: { text: '', cite: '' },
    LIST: { items: [''] },
    CALLOUT: { title: '', text: '' },
    DIVIDER: {},
    H2: { text: '' },
    H3: { text: '' },
  };
  return {
    _key: crypto.randomUUID(),
    block_type: type,
    order_index: orderIndex,
    content_payload: contentByType[type],
    style_config: { alignment: 'left' },
  };
}

export function toEditorDocument(document: CmsDocument, previous?: EditorDocument | null): EditorDocument {
  return {
    ...document,
    canvas_blocks: document.canvas_blocks.map((block, index) => ({
      ...block,
      _key: previous?.canvas_blocks[index]?._key || crypto.randomUUID(),
    })),
  };
}

export function toDocumentInput(document: EditorDocument) {
  return {
    title: document.title,
    slug: document.slug,
    content_type: document.content_type,
    template_id: document.template_id,
    metadata_values: document.metadata_values,
    canvas_blocks: document.canvas_blocks.map(({ _key: _ignored, ...block }) => block),
  };
}

export function blankDocument(template: Template): EditorDocument {
  return {
    document_id: '',
    title: '',
    slug: '',
    content_type: template.target_type,
    status: 'BORRADOR',
    template_id: template.template_id,
    metadata_values: {},
    canvas_blocks: [createBlock('PARAGRAPH', 1)],
    latest_review: null,
    updated_at: '',
    published_at: null,
  };
}

export function editableDocument(document: EditorDocument): boolean {
  if (document.status === 'ARCHIVADO') return false;
  if (document.status === 'PUBLICADO') {
    return document.frozen_template?.allow_published_edit === true;
  }
  return true;
}

export function metadataContract(document: EditorDocument, templates: Template[]) {
  if (document.status === 'PUBLICADO' || document.status === 'ARCHIVADO') {
    return document.frozen_template?.metadata_contract || [];
  }
  return templates.find((template) => template.template_id === document.template_id)?.metadata_contract || [];
}

export function normalizeOrder(blocks: EditorBlock[]): EditorBlock[] {
  return blocks.map((block, index) => ({ ...block, order_index: index + 1 }));
}

export function formatDate(value?: string | null): string {
  if (!value) return 'Sin publicar';
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function deltaSignature(document: EditorDocument): string {
  return JSON.stringify({
    canvas_blocks: toDocumentInput(document).canvas_blocks,
    metadata_values: document.metadata_values,
  });
}
