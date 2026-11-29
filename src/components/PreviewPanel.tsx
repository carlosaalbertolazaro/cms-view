import { useEffect, useState } from 'react';
import type { EditorBlock, EditorDocument } from '../types';
import { formatDate } from '../editor-utils';

function text(payload: Record<string, unknown>, key: string): string {
  return typeof payload[key] === 'string' ? String(payload[key]) : '';
}

function ImagePreview({ block }: { block: EditorBlock }) {
  const [failed, setFailed] = useState(false);
  const url = text(block.content_payload, 'url');
  useEffect(() => setFailed(false), [url]);

  if (!url || failed) {
    return (
      <p className="missing-material">
        {failed ? 'La imagen no se pudo cargar. Revisa su URL.' : 'Añade la URL y el texto alternativo de la imagen.'}
      </p>
    );
  }
  return (
    <figure className="proof-image">
      <img
        src={url}
        alt={text(block.content_payload, 'alt')}
        width="1200"
        height="800"
        loading="lazy"
        onError={() => setFailed(true)}
      />
      {text(block.content_payload, 'caption') && (
        <figcaption>{text(block.content_payload, 'caption')}</figcaption>
      )}
    </figure>
  );
}

function PreviewBlock({ block }: { block: EditorBlock }) {
  const payload = block.content_payload;
  const alignment = ['left', 'center', 'right'].includes(String(block.style_config?.alignment))
    ? String(block.style_config?.alignment)
    : 'left';

  switch (block.block_type) {
    case 'HEADING':
    case 'H2':
      return <h3 className={`align-${alignment}`}>{text(payload, 'text') || 'Encabezado sin texto'}</h3>;
    case 'H3':
      return <h4 className={`align-${alignment}`}>{text(payload, 'text') || 'Subtítulo sin texto'}</h4>;
    case 'PARAGRAPH':
      return <p className={`proof-paragraph align-${alignment}`}>{text(payload, 'text') || 'Párrafo vacío'}</p>;
    case 'CODE':
      return (
        <figure className="code-proof">
          <figcaption>{text(payload, 'language') || 'Texto sin formato'}</figcaption>
          <pre><code>{text(payload, 'code') || 'Escribe el código en el editor.'}</code></pre>
        </figure>
      );
    case 'IMAGE':
      return <ImagePreview block={block} />;
    case 'QUOTE':
      return (
        <blockquote className={`align-${alignment}`}>
          <p>{text(payload, 'text') || 'Cita sin texto'}</p>
          {text(payload, 'cite') && <cite>{text(payload, 'cite')}</cite>}
        </blockquote>
      );
    case 'LIST': {
      const items = Array.isArray(payload.items) ? payload.items.filter((item) => typeof item === 'string') : [];
      return <ul>{items.map((item, index) => <li key={index}>{String(item)}</li>)}</ul>;
    }
    case 'CALLOUT':
      return (
        <aside className="proof-callout">
          {text(payload, 'title') && <h3>{text(payload, 'title')}</h3>}
          <p>{text(payload, 'text') || 'Aviso sin contenido'}</p>
        </aside>
      );
    case 'DIVIDER':
      return <hr />;
  }
}

interface PreviewPanelProps {
  document: EditorDocument;
  socketState: string;
}

export function PreviewPanel({ document, socketState }: PreviewPanelProps) {
  const readingTime = document.metadata_values.reading_time;
  return (
    <section className="preview-panel" aria-label="Previsualización del documento">
      <div className="preview-toolbar">
        <span>Vista de publicación</span>
        <span role="status">
          {socketState === 'connected' ? 'Sincronización en vivo' :
            socketState === 'offline' ? 'Vista local, sincronización detenida' : 'Conectando la vista en vivo'}
        </span>
      </div>
      <article className="proof-sheet crop-sheet">
        <header className="proof-header">
          <h2>{document.title || 'Documento sin título'}</h2>
          <p className="proof-byline">
            {typeof readingTime === 'number' && readingTime > 0 ? `${readingTime} min de lectura` : 'Tiempo de lectura sin definir'}
          </p>
          <time dateTime={document.published_at || undefined}>{formatDate(document.published_at)}</time>
        </header>
        <div className="proof-canvas">
          {document.canvas_blocks.map((block) => (
            <div className="proof-block" key={block._key}>
              <PreviewBlock block={block} />
            </div>
          ))}
        </div>
        <footer className="proof-footer">
          <span>{document.slug || 'slug-sin-definir'}</span>
          <span>{document.content_type.replaceAll('_', ' ').toLowerCase()}</span>
        </footer>
      </article>
    </section>
  );
}
