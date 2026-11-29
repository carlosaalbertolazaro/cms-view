import type { EditorDocument } from '../types';
import { STATUS_LABELS } from '../editor-utils';

interface FlowControlsProps {
  document: EditorDocument;
  busy: boolean;
  onSubmitReview: () => void;
  onPublish: () => void;
  onArchive: () => void;
  onDelete: () => void;
}

export function FlowControls(props: FlowControlsProps) {
  const { document, busy } = props;
  const isNew = !document.document_id;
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
    </section>
  );
}
