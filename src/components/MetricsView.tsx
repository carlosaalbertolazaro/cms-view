import { useEffect, useState } from 'react';
import { api } from '../api';
import type { DocumentSummary, Metrics } from '../types';
import { LIFECYCLE_LABELS } from '../editor-utils';
import { AsyncState } from './AsyncState';

interface MetricsViewProps {
  documents: DocumentSummary[];
  selectedId: string;
  onSelect: (documentId: string) => void;
}

export function MetricsView({ documents, selectedId, onSelect }: MetricsViewProps) {
  const published = documents.filter((document) => document.status === 'PUBLICADO' || document.status === 'ARCHIVADO');
  const activeId = published.some((document) => document.document_id === selectedId)
    ? selectedId
    : published[0]?.document_id || '';
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [requestKey, setRequestKey] = useState(0);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeId) return;
    let current = true;
    setLoading(true);
    setError('');
    api.getMetrics(activeId, dateFrom, dateTo)
      .then((result) => {
        if (current) setMetrics(result);
      })
      .catch((reason: Error) => {
        if (current) {
          setMetrics(null);
          setError(reason.message);
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => { current = false; };
  }, [activeId, requestKey]);

  return (
    <section className="metrics-screen" aria-labelledby="metrics-title">
      <div className="metrics-heading">
        <h2 id="metrics-title">Métricas de publicación</h2>
        <p>Lecturas consultadas en metrics-navigation, sin una copia local ni cifras estimadas.</p>
      </div>
      <form className="metrics-query" onSubmit={(event) => { event.preventDefault(); setRequestKey((key) => key + 1); }}>
        <div className="field">
          <label htmlFor="metrics-document">Documento</label>
          <select id="metrics-document" name="document" value={activeId} onChange={(event) => onSelect(event.target.value)}>
            {published.map((document) => <option key={document.document_id} value={document.document_id}>{document.title}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="date-from">Desde</label>
          <input id="date-from" name="date_from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="date-to">Hasta</label>
          <input id="date-to" name="date_to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
        </div>
        <button className="button button--primary" type="submit" disabled={loading || !activeId} aria-busy={loading}>
          {loading ? 'Consultando…' : 'Consultar métricas'}
        </button>
      </form>

      {!activeId ? (
        <AsyncState kind="empty" title="Todavía no hay publicaciones" description="Publica un documento para consultar su rendimiento analítico." />
      ) : loading ? (
        <AsyncState kind="loading" title="Consultando métricas" description="" />
      ) : error ? (
        <AsyncState kind="error" title="No llegaron las métricas" description={error} actionLabel="Reintentar consulta" onAction={() => setRequestKey((key) => key + 1)} />
      ) : metrics ? (
        <div className="metrics-result">
          <dl className="metric-lead">
            <div>
              <dt>Vistas totales</dt>
              <dd className="figure">{new Intl.NumberFormat('es-MX').format(metrics.views_total)}</dd>
            </div>
            <div>
              <dt>Visitantes únicos</dt>
              <dd className="figure">{new Intl.NumberFormat('es-MX').format(metrics.unique_visitors)}</dd>
            </div>
            <div>
              <dt>Permanencia media</dt>
              <dd className="figure">{metrics.avg_dwell_time_sec} s</dd>
            </div>
          </dl>
          <table className="metrics-table">
            <caption>Lectura analítica del periodo seleccionado</caption>
            <tbody>
              <tr><th scope="row">Rebote</th><td className="num">{(metrics.bounce_rate_bp / 100).toFixed(2)} %</td></tr>
              <tr><th scope="row">Conversión</th><td className="num">{(metrics.conversion_rate_bp / 100).toFixed(2)} %</td></tr>
              <tr><th scope="row">Impresiones de anuncios</th><td className="num">{new Intl.NumberFormat('es-MX').format(metrics.ad_impressions)}</td></tr>
              <tr><th scope="row">Etapa del ciclo</th><td>{LIFECYCLE_LABELS[metrics.post_lifecycle_stage] || metrics.post_lifecycle_stage}</td></tr>
            </tbody>
          </table>
          <p className="metric-reference">Referencia de la fuente: {metrics.metric_reference_id}</p>
        </div>
      ) : null}
    </section>
  );
}
