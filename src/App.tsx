import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { blankDocument, deltaSignature, editableDocument, toDocumentInput, toEditorDocument } from './editor-utils';
import type { CmsDocument, DocumentSummary, EditorDocument, Template } from './types';
import { usePreviewSocket } from './usePreviewSocket';
import { AsyncState } from './components/AsyncState';
import { DocumentIndex } from './components/DocumentIndex';
import { EditorPanel } from './components/EditorPanel';
import { MetricsView } from './components/MetricsView';
import { PreviewPanel } from './components/PreviewPanel';

function currentQuery() {
  return new URLSearchParams(window.location.search);
}

export function App() {
  const [queryString, setQueryString] = useState(window.location.search);
  const query = new URLSearchParams(queryString);
  const view = query.get('view') === 'metrics' ? 'metrics' : 'editor';
  const selectedId = query.get('document') || '';
  const filter = query.get('status') || '';
  const editorialKind = query.get('kind') || '';
  const mobilePane = query.get('pane') || 'editor';

  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [draft, setDraft] = useState<EditorDocument | null>(null);
  const [indexLoading, setIndexLoading] = useState(true);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [indexError, setIndexError] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [documentReloadKey, setDocumentReloadKey] = useState(0);
  const lastDelta = useRef('');
  const deltaTimer = useRef(0);

  const navigate = useCallback((changes: Record<string, string | null>, replace = false) => {
    if ('document' in changes && (changes.document || '') !== (currentQuery().get('document') || '')) {
      setNotice('');
      setDocumentError('');
      setDirty(false);
    }
    const next = currentQuery();
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    const suffix = next.size ? `?${next}` : window.location.pathname;
    window.history[replace ? 'replaceState' : 'pushState']({}, '', suffix);
    setQueryString(window.location.search);
  }, []);

  useEffect(() => {
    const onPopState = () => setQueryString(window.location.search);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadIndex = useCallback(async () => {
    setIndexLoading(true);
    setIndexError('');
    try {
      const [documentItems, templateItems] = await Promise.all([api.listDocuments(), api.listTemplates()]);
      setDocuments(documentItems);
      setTemplates(templateItems);
      if (!currentQuery().get('document') && documentItems[0]) {
        const kind = currentQuery().get('kind');
        const matching = kind === 'landing'
          ? documentItems.find((item) => item.content_type === 'LANDING_CV')
          : kind === 'publicaciones'
            ? documentItems.find((item) => item.content_type === 'DEV_BLOG')
            : documentItems[0];
        if (matching) navigate({ document: matching.document_id }, true);
      }
    } catch (reason) {
      setIndexError((reason as Error).message);
    } finally {
      setIndexLoading(false);
    }
  }, [navigate]);

  useEffect(() => { void loadIndex(); }, [loadIndex, reloadKey]);

  useEffect(() => {
    let active = true;
    setDocumentError('');
    if (!selectedId) {
      if (templates.length) {
        const template = editorialKind === 'landing'
          ? templates.find((item) => item.target_type === 'LANDING_CV')
          : editorialKind === 'publicaciones'
            ? templates.find((item) => item.target_type === 'DEV_BLOG')
            : undefined;
        setDraft(blankDocument(template || templates.find((item) => item.is_default) || templates[0]));
      }
      else setDraft(null);
      lastDelta.current = '';
      return () => { active = false; };
    }
    setDocumentLoading(true);
    api.getDocument(selectedId)
      .then((document) => {
        if (!active) return;
        const editor = toEditorDocument(document);
        setDraft(editor);
        lastDelta.current = deltaSignature(editor);
      })
      .catch((reason: Error) => {
        if (active) {
          setDraft(null);
          setDocumentError(reason.message);
        }
      })
      .finally(() => {
        if (active) setDocumentLoading(false);
      });
    return () => { active = false; };
  }, [selectedId, templates, documentReloadKey, editorialKind]);

  const refreshDocument = useCallback(async (documentId: string) => {
    const [document, items] = await Promise.all([api.getDocument(documentId), api.listDocuments()]);
    setDocuments(items);
    setDraft((previous) => {
      const editor = toEditorDocument(document, previous);
      lastDelta.current = deltaSignature(editor);
      return editor;
    });
    return document;
  }, []);

  const changeDraft = (document: EditorDocument) => {
    setDraft(document);
    setDirty(true);
    setNotice('');
    setDocumentError('');
  };

  const handleSnapshot = useCallback((document: CmsDocument) => {
    setDraft((previous) => {
      if (!previous || previous.document_id !== document.document_id) return previous;
      const editor = toEditorDocument(document, previous);
      lastDelta.current = deltaSignature(editor);
      return editor;
    });
  }, []);

  const { state: socketState, sendDelta } = usePreviewSocket(selectedId, handleSnapshot);

  useEffect(() => {
    window.clearTimeout(deltaTimer.current);
    if (!draft?.document_id || socketState !== 'connected' || !editableDocument(draft)) return;
    const signature = deltaSignature(draft);
    if (!lastDelta.current || signature === lastDelta.current) return;
    deltaTimer.current = window.setTimeout(() => {
      if (sendDelta(toDocumentInput(draft))) lastDelta.current = signature;
    }, 700);
    return () => window.clearTimeout(deltaTimer.current);
  }, [draft, socketState, sendDelta]);

  const runMutation = async (operation: () => Promise<unknown>, success: string) => {
    if (!draft) return;
    setBusy(true);
    setDocumentError('');
    setNotice('');
    try {
      await operation();
      const documentId = draft.document_id;
      await refreshDocument(documentId);
      setDirty(false);
      setNotice(success);
    } catch (reason) {
      setDocumentError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveDocument = async () => {
    if (!draft) return;
    setBusy(true);
    setDocumentError('');
    setNotice('');
    try {
      const input = toDocumentInput(draft);
      if (draft.document_id) {
        await api.updateDocument(draft.document_id, input);
        await refreshDocument(draft.document_id);
        setDirty(false);
        setNotice('Cambios guardados en cms-core-api.');
      } else {
        const created = await api.createDocument(input);
        await refreshDocument(created.document_id);
        navigate({ document: created.document_id });
        setDirty(false);
        setNotice('Borrador creado en cms-core-api.');
      }
    } catch (reason) {
      setDocumentError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const deleteDocument = async () => {
    if (!draft?.document_id) return;
    if (!window.confirm(`Eliminar definitivamente “${draft.title}”? Esta acción no se puede deshacer.`)) return;
    setBusy(true);
    try {
      await api.deleteDocument(draft.document_id);
      setDraft(null);
      navigate({ document: null });
      await loadIndex();
    } catch (reason) {
      setDocumentError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const duplicateDocument = async (title: string, slug: string) => {
    if (!draft?.document_id) return;
    setBusy(true);
    setDocumentError('');
    setNotice('');
    try {
      const current = toDocumentInput(draft);
      const copy = await api.duplicateDocument(draft.document_id, {
        title,
        slug,
        template_id: current.template_id,
        metadata_values: current.metadata_values,
        canvas_blocks: current.canvas_blocks,
      });
      navigate({ document: copy.document_id, pane: 'editor' });
      await loadIndex();
      setDirty(false);
      setNotice('Copia publicada con identidad propia; el documento original no cambió.');
    } catch (reason) {
      setDocumentError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Saltar al contenido</a>
      <header className="top-bar proof-grid">
        <button className="wordmark" type="button" onClick={() => navigate({ view: null })} aria-label="Abrir la consola editorial">
          Web Dev Blog
        </button>
        <nav aria-label="Módulos de la consola">
          <button type="button" aria-current={view === 'editor' ? 'page' : undefined} onClick={() => navigate({ view: null })}>Editorial</button>
          <button type="button" aria-current={view === 'metrics' ? 'page' : undefined} onClick={() => navigate({ view: 'metrics' })}>Métricas</button>
        </nav>
        <span className="api-origin">cms-core-api</span>
      </header>

      <main id="main-content" className={view === 'editor' ? 'main-workspace' : 'main-metrics'}>
        {view === 'metrics' ? (
          <MetricsView documents={documents} selectedId={selectedId} onSelect={(documentId) => navigate({ document: documentId })} />
        ) : (
          <>
            <nav className="editorial-tabs" aria-label="Secciones del administrador">
              <button className="button button--quiet" type="button" aria-current={editorialKind === 'landing' ? 'page' : undefined} onClick={() => navigate({ kind: 'landing', document: null, status: null, view: null })}>Gestión de página principal</button>
              <button className="button button--quiet" type="button" aria-current={editorialKind === 'publicaciones' ? 'page' : undefined} onClick={() => navigate({ kind: 'publicaciones', document: null, status: null, view: null })}>Gestión de publicaciones</button>
            </nav>
            <nav className="mobile-tabs" aria-label="Zonas de la mesa editorial">
              {[['documents', 'Documentos'], ['editor', 'Editor'], ['preview', 'Vista previa']].map(([pane, label]) => (
                <button key={pane} type="button" aria-current={mobilePane === pane ? 'true' : undefined} onClick={() => navigate({ pane })}>{label}</button>
              ))}
            </nav>
            <div className="workspace" data-mobile-pane={mobilePane}>
              <DocumentIndex
                documents={documents}
                selectedId={selectedId}
                loading={indexLoading}
                error={indexError}
                filter={filter}
                kind={editorialKind}
                onFilter={(status) => navigate({ status: status || null })}
                onSelect={(documentId) => navigate({ document: documentId, pane: 'editor' })}
                onNew={() => navigate({ document: null, pane: 'editor' })}
                onRetry={() => setReloadKey((key) => key + 1)}
              />
              {documentLoading ? (
                <div className="editor-panel"><AsyncState kind="loading" title="Abriendo el lienzo" description="" /></div>
              ) : documentError && !draft ? (
                <div className="editor-panel"><AsyncState kind="error" title="No se pudo abrir el documento" description={documentError} actionLabel="Reintentar" onAction={() => setDocumentReloadKey((key) => key + 1)} /></div>
              ) : draft ? (
                <>
                  <EditorPanel
                    document={draft}
                    templates={templates}
                    busy={busy}
                    notice={notice}
                    error={documentError}
                    dirty={dirty}
                    onChange={changeDraft}
                    onSave={saveDocument}
                    onSubmitReview={() => void runMutation(() => api.submitReview(draft.document_id), 'Revisión solicitada; el documento está en revisión.')}
                    onPublish={() => void runMutation(() => api.publishDocument(draft.document_id), 'Documento publicado; el estado ya está confirmado por el API.')}
                    onArchive={() => void runMutation(() => api.archiveDocument(draft.document_id), 'Documento archivado; su contenido quedó en solo lectura.')}
                    onDelete={() => void deleteDocument()}
                    onDuplicate={(title, slug) => void duplicateDocument(title, slug)}
                  />
                  <PreviewPanel document={draft} socketState={draft.document_id ? socketState : 'offline'} />
                </>
              ) : (
                <div className="editor-panel"><AsyncState kind="empty" title="El lienzo está listo" description="Selecciona una plantilla y crea el primer documento." /></div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
