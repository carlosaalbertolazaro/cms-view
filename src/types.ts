export type ContentType = 'DEV_BLOG' | 'LANDING_CV' | 'LANDING_PRODUCT';
export type DocumentStatus = 'BORRADOR' | 'EN_REVISION' | 'PUBLICADO' | 'ARCHIVADO';
export type BlockType =
  | 'HEADING'
  | 'PARAGRAPH'
  | 'CODE'
  | 'IMAGE'
  | 'QUOTE'
  | 'LIST'
  | 'CALLOUT'
  | 'DIVIDER'
  | 'H2'
  | 'H3';

export interface MetadataField {
  field_key: string;
  expected_type: 'INT' | 'STRING' | 'BOOLEAN';
  is_required: boolean;
}

export interface Template {
  template_id: string;
  name: string;
  target_type: ContentType;
  is_default: boolean;
  allow_published_edit: boolean;
  metadata_contract: MetadataField[];
  layout_structure: Record<string, unknown>;
  created_at?: string;
}

export interface CanvasBlock {
  block_id?: string;
  block_type: BlockType;
  order_index: number;
  content_payload: Record<string, unknown>;
  style_config?: Record<string, unknown> | null;
}

export interface EditorBlock extends CanvasBlock {
  _key: string;
}

export interface ReviewFinding {
  line?: number | null;
  issue: string;
}

export interface ReviewReport {
  report_id: string;
  findings: ReviewFinding[];
  audited_at: string;
}

export interface CmsDocument {
  document_id: string;
  title: string;
  slug: string;
  content_type: ContentType;
  status: DocumentStatus;
  template_id: string;
  frozen_template?: {
    allow_published_edit: boolean;
    metadata_contract: MetadataField[];
    layout_structure: Record<string, unknown>;
  } | null;
  metadata_values: Record<string, string | number | boolean | null>;
  canvas_blocks: CanvasBlock[];
  latest_review?: ReviewReport | null;
  updated_at: string;
  published_at?: string | null;
}

export interface EditorDocument extends Omit<CmsDocument, 'canvas_blocks'> {
  canvas_blocks: EditorBlock[];
}

export interface DocumentSummary {
  document_id: string;
  title: string;
  slug: string;
  content_type: ContentType;
  status: DocumentStatus;
  template_id: string;
  updated_at: string;
  published_at?: string | null;
}

export interface Metrics {
  document_id: string;
  metric_reference_id: string;
  views_total: number;
  unique_visitors: number;
  avg_dwell_time_sec: number;
  bounce_rate_bp: number;
  conversion_rate_bp: number;
  ad_impressions: number;
  post_lifecycle_stage: string;
}

export type LoadState = 'loading' | 'ready' | 'error';
