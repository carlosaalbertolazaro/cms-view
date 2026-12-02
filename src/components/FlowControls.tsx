import { useEffect, useState } from 'react';
import type { EditorDocument } from '../types';
import { STATUS_LABELS } from '../editor-utils';

interface FlowControlsProps {
  document: EditorDocument;
  busy: boolean;
  onSubmitReview: () => void;
  onPublish: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onDuplicate: (title: string, slug: string) => void;
}

export function FlowControls(props: FlowControlsProps) {
  const { document, busy } = props;
  const isNew = !document.document_id;
  const [copyTitle, setCopyTitle] = useState('');
  const [copySlug, setCopySlug] = useState('');

  useEffect(() => {
    setCopyTitle(`${document.title} (copia)`);
    setCopySlug(`${document.slug}-copia`);
  }, [document.document_id]);

  const validCopy = copyTitle.trim().length >= 5 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(copySlug);

  return (
    <section className="flow-controls" aria-labelledby="flow-title">
      <div className="flow-heading">
        <h3 id="flow-title">Flujo editorial</h3>
        <span className={`status-label status-label--${document.status.toLowerCase()}`} role="status">
          {STATUS_LABELS[document.status]}
        </span>
      </div>
      {document.latest_review ? (
        <div className="review-report">
          <h4>Dictamen recibido</h4>
          {document.latest_review.findings.length === 0 ? (
            <p>El agente no registró observaciones.</p>
          ) : (
            <ul>
              {document.latest_review.findings.map((finding, index) => (
                <li key={index}>{finding.line ? `Línea ${finding.line}: ` : ''}{finding.issue}</li>
              ))}
            </ul>
          )}
        </div>
      ) : document.status === 'EN_REVISION' ? (
        <p className="helper">Revisión solicitada. El dictamen del agente está pendiente.</p>
      ) : null}
      {document.status === 'PUBLICADO' && !document.frozen_template?.allow_published_edit && (
        <p className="helper">La plantilla congelada impide editar esta publicación.</p>
      )}
      {document.status === 'ARCHIVADO' && (
        <p className="helper">El archivo es terminal: el documento conserva su contenido y no admite cambios.</p>
      )}
      <div className="flow-actions">
        {!isNew && document.status === 'BORRADOR' && (
          <button className="button button--quiet" type="button" disabled={busy} aria-busy={busy} onClick={props.onSubmitReview}>
            Solicitar revisión
          </button>
        )}
        {!isNew && (document.status === 'BORRADOR' || document.status === 'EN_REVISION') && (
          <button className="button button--quiet" type="button" disabled={busy} aria-busy={busy} onClick={props.onPublish}>
            Publicar documento
          </button>
        )}
        {!isNew && document.status === 'PUBLICADO' && (
          <button className="button button--quiet" type="button" disabled={busy} aria-busy={busy} onClick={props.onArchive}>
            Archivar publicación
          </button>
        )}
        {!isNew && (document.status === 'BORRADOR' || document.status === 'EN_REVISION') && (
          <button className="button button--text" type="button" disabled={busy} onClick={props.onDelete}>
            Eliminar borrador
          </button>
        )}
        {isNew && <p className="helper">Guarda el documento para habilitar las transiciones editoriales.</p>}
      </div>
      {!isNew && (
        <details className="duplicate-controls">
          <summary>Publicar como nueva entrada</summary>
          <p className="helper">Copia el contenido actual del formulario, incluso si no se guardó y aunque el original esté archivado. El original no se modifica y conserva su estado.</p>
          <div className="field">
            <label htmlFor="duplicate-title">Título de la copia</label>
            <input id="duplicate-title" value={copyTitle} minLength={5} maxLength={200} disabled={busy} onChange={(event) => setCopyTitle(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="duplicate-slug">Slug nuevo</label>
            <input id="duplicate-slug" value={copySlug} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" disabled={busy} onChange={(event) => setCopySlug(event.target.value)} />
            <small>Debe ser único. La copia recibe UUID, bloques y fecha de publicación propios.</small>
          </div>
          <button className="button button--quiet" type="button" disabled={busy || !validCopy} aria-busy={busy} onClick={() => props.onDuplicate(copyTitle.trim(), copySlug)}>
            Publicar como nueva entrada
          </button>
        </details>
      )}
    </section>
  );
}
