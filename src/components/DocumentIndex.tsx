import type { DocumentStatus, DocumentSummary } from '../types';
import { formatDate, STATUS_LABELS } from '../editor-utils';
import { AsyncState } from './AsyncState';

interface DocumentIndexProps {
  documents: DocumentSummary[];
  selectedId: string;
  loading: boolean;
  error: string;
  filter: string;
  onFilter: (status: string) => void;
  onSelect: (documentId: string) => void;
  onNew: () => void;
  onRetry: () => void;
}

export function DocumentIndex(props: DocumentIndexProps) {
  const visible = props.filter
    ? props.documents.filter((document) => document.status === props.filter)
    : props.documents;

  return (
    <aside className="document-index" aria-label="Índice de documentos">
      <div className="index-heading">
        <h2>Documentos</h2>
        <button className="button button--quiet" type="button" onClick={props.onNew}>
          Nuevo documento
        </button>
      </div>
      <div className="field field--compact">
        <label htmlFor="status-filter">Filtrar por estado</label>
        <select
          id="status-filter"
          name="status"
          value={props.filter}
          onChange={(event) => props.onFilter(event.target.value)}
        >
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>
      {props.loading ? (
        <AsyncState kind="loading" title="Cargando documentos" description="" />
      ) : props.error ? (
        <AsyncState
          kind="error"
          title="No se pudo abrir el índice"
          description={props.error}
          actionLabel="Reintentar"
          onAction={props.onRetry}
        />
      ) : visible.length === 0 ? (
        <AsyncState
          kind="empty"
          title="No hay documentos en este estado"
          description="Cambia el filtro o crea un documento para comenzar el lienzo."
          actionLabel="Crear documento"
          onAction={props.onNew}
        />
      ) : (
        <div className="document-rows">
          {visible.map((document) => (
            <button
              className="document-row"
              type="button"
              key={document.document_id}
              aria-current={props.selectedId === document.document_id ? 'true' : undefined}
              onClick={() => props.onSelect(document.document_id)}
            >
              <span className="document-row__title">{document.title}</span>
              <span className="document-row__meta">
                <span>{STATUS_LABELS[document.status as DocumentStatus]}</span>
                <time dateTime={document.updated_at}>{formatDate(document.updated_at)}</time>
              </span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
