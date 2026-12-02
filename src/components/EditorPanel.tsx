import type { BlockType, EditorBlock, EditorDocument, Template } from '../types';
import { BLOCK_LABELS, createBlock, editableDocument, formatListItem, METADATA_LABELS, metadataContract, normalizeOrder, parseListItems, slugify } from '../editor-utils';
import { FlowControls } from './FlowControls';

interface EditorPanelProps {
  document: EditorDocument;
  templates: Template[];
  busy: boolean;
  notice: string;
  error: string;
  dirty: boolean;
  onChange: (document: EditorDocument) => void;
  onSave: () => void;
  onSubmitReview: () => void;
  onPublish: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onDuplicate: (title: string, slug: string) => void;
}

function payloadText(block: EditorBlock, key: string): string {
  return typeof block.content_payload[key] === 'string' ? String(block.content_payload[key]) : '';
}

export function EditorPanel(props: EditorPanelProps) {
  const { document } = props;
  const isNew = !document.document_id;
  const editable = editableDocument(document);
  const contract = metadataContract(document, props.templates);
  const compatibleTemplates = props.templates.filter((template) => template.target_type === document.content_type);

  const patch = (values: Partial<EditorDocument>) => props.onChange({ ...document, ...values });
  const patchBlock = (index: number, block: EditorBlock) => {
    const blocks = [...document.canvas_blocks];
    blocks[index] = block;
    patch({ canvas_blocks: blocks });
  };
  const patchPayload = (index: number, values: Record<string, unknown>) => {
    const block = document.canvas_blocks[index];
    patchBlock(index, { ...block, content_payload: { ...block.content_payload, ...values } });
  };
  const moveBlock = (index: number, destination: number) => {
    const blocks = [...document.canvas_blocks];
    const [block] = blocks.splice(index, 1);
    blocks.splice(destination, 0, block);
    patch({ canvas_blocks: normalizeOrder(blocks) });
  };

  return (
    <section className="editor-panel" aria-labelledby="editor-title">
      <div className="editor-heading">
        <h2 id="editor-title">{isNew ? 'Nuevo lienzo' : 'Lienzo del documento'}</h2>
        <span className={props.error ? 'save-state save-state--error' : 'save-state'} role="status">
          {props.error || props.notice || (props.busy ? 'Guardando…' : props.dirty ? 'Cambios sin guardar' : editable ? 'Documento sincronizado' : 'Solo lectura')}
        </span>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); props.onSave(); }}>
        <div className="save-row">
          <button className="button button--primary" type="submit" disabled={props.busy || !editable} aria-busy={props.busy}>
            {props.busy ? 'Guardando…' : isNew ? 'Crear borrador' : 'Guardar cambios'}
          </button>
          {!editable && <small>El estado o la plantilla congelada impide nuevos cambios.</small>}
        </div>
        <fieldset className="metadata-fields" disabled={!editable}>
          <legend>Metadatos del documento</legend>
          <div className="field">
            <label htmlFor="document-title">Título <span>obligatorio</span></label>
            <input
              id="document-title"
              name="title"
              autoComplete="off"
              required
              minLength={5}
              value={document.title}
              aria-describedby="title-help"
              onChange={(event) => {
                const previousSlug = slugify(document.title);
                patch({
                  title: event.target.value,
                  slug: isNew && (!document.slug || document.slug === previousSlug)
                    ? slugify(event.target.value)
                    : document.slug,
                });
              }}
            />
            <small id="title-help">Entre 5 y 200 caracteres.</small>
          </div>
          <div className="field">
            <label htmlFor="document-slug">Slug <span>obligatorio</span></label>
            <input
              id="document-slug"
              name="slug"
              autoComplete="off"
              required
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              value={document.slug}
              aria-describedby="slug-help"
              onChange={(event) => patch({ slug: event.target.value })}
            />
            <small id="slug-help">Minúsculas, números y guiones medios.</small>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="content-type">Tipo de contenido</label>
              <select
                id="content-type"
                name="content_type"
                value={document.content_type}
                disabled={!isNew}
                onChange={(event) => {
                  const template = props.templates.find((item) => item.target_type === event.target.value);
                  if (template) props.onChange({ ...props.document, content_type: template.target_type, template_id: template.template_id, metadata_values: {} });
                }}
              >
                <option value="DEV_BLOG">Bitácora técnica</option>
                <option value="LANDING_CV">Perfil profesional</option>
                <option value="LANDING_PRODUCT">Página de producto</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="template">Plantilla</label>
              <select
                id="template"
                name="template_id"
                value={document.template_id}
                onChange={(event) => patch({ template_id: event.target.value, metadata_values: {} })}
              >
                {compatibleTemplates.map((template) => <option key={template.template_id} value={template.template_id}>{template.name}</option>)}
              </select>
            </div>
          </div>
          {contract.map((field) => {
            const id = `metadata-${field.field_key}`;
            const value = document.metadata_values[field.field_key];
            return (
              <div className="field" key={field.field_key}>
                <label htmlFor={id}>{METADATA_LABELS[field.field_key] || field.field_key.replaceAll('_', ' ')} {field.is_required && <span>obligatorio</span>}</label>
                {field.expected_type === 'BOOLEAN' ? (
                  <select
                    id={id}
                    name={field.field_key}
                    value={value === null || value === undefined ? '' : String(value)}
                    onChange={(event) => patch({ metadata_values: { ...document.metadata_values, [field.field_key]: event.target.value === '' ? null : event.target.value === 'true' } })}
                  >
                    <option value="">Sin definir</option>
                    <option value="true">Sí</option>
                    <option value="false">No</option>
                  </select>
                ) : (
                  <input
                    id={id}
                    name={field.field_key}
                    type={field.expected_type === 'INT' ? 'number' : 'text'}
                    inputMode={field.expected_type === 'INT' ? 'numeric' : undefined}
                    autoComplete="off"
                    required={field.is_required && document.status === 'PUBLICADO'}
                    value={value === null || value === undefined ? '' : String(value)}
                    onChange={(event) => patch({ metadata_values: { ...document.metadata_values, [field.field_key]: field.expected_type === 'INT' ? (event.target.value === '' ? null : Number(event.target.value)) : event.target.value } })}
                  />
                )}
                <small>{field.expected_type === 'INT' ? 'Número entero.' : field.expected_type === 'STRING' ? 'Texto.' : 'Valor booleano.'}</small>
              </div>
            );
          })}
        </fieldset>

        <fieldset className="canvas-editor" disabled={!editable}>
          <legend>Bloques del lienzo</legend>
          {document.canvas_blocks.map((block, index) => (
            <fieldset className="block-editor" key={block._key}>
              <legend>Bloque {index + 1}: {BLOCK_LABELS[block.block_type]}</legend>
              <div className="block-tools">
                <label>
                  <span>Tipo</span>
                  <select
                    value={block.block_type}
                    aria-label={`Tipo del bloque ${index + 1}`}
                    onChange={(event) => {
                      const replacement = createBlock(event.target.value as BlockType, index + 1);
                      patchBlock(index, { ...replacement, _key: block._key });
                    }}
                  >
                    {Object.entries(BLOCK_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
                  </select>
                </label>
                <div className="block-order" aria-label={`Orden del bloque ${index + 1}`}>
                  <button className="button button--text" type="button" disabled={index === 0} onClick={() => moveBlock(index, index - 1)}>Subir</button>
                  <button className="button button--text" type="button" disabled={index === document.canvas_blocks.length - 1} onClick={() => moveBlock(index, index + 1)}>Bajar</button>
                  <button
                    className="button button--text"
                    type="button"
                    disabled={document.canvas_blocks.length === 1}
                    title={document.canvas_blocks.length === 1 ? 'El documento necesita al menos un bloque' : undefined}
                    onClick={() => patch({ canvas_blocks: normalizeOrder(document.canvas_blocks.filter((_, blockIndex) => blockIndex !== index)) })}
                  >Eliminar</button>
                </div>
              </div>

              {['HEADING', 'H2', 'H3', 'PARAGRAPH', 'QUOTE', 'CALLOUT'].includes(block.block_type) && (
                <div className="field">
                  <label htmlFor={`${block._key}-text`}>Texto</label>
                  <textarea id={`${block._key}-text`} name={`${block._key}-text`} rows={block.block_type === 'PARAGRAPH' ? 5 : 3} value={payloadText(block, 'text')} onChange={(event) => patchPayload(index, { text: event.target.value })} />
                </div>
              )}
              {block.block_type === 'CALLOUT' && (
                <div className="field">
                  <label htmlFor={`${block._key}-title`}>Título del aviso</label>
                  <input id={`${block._key}-title`} value={payloadText(block, 'title')} onChange={(event) => patchPayload(index, { title: event.target.value })} />
                </div>
              )}
              {block.block_type === 'QUOTE' && (
                <div className="field">
                  <label htmlFor={`${block._key}-cite`}>Fuente de la cita</label>
                  <input id={`${block._key}-cite`} value={payloadText(block, 'cite')} onChange={(event) => patchPayload(index, { cite: event.target.value })} />
                </div>
              )}
              {block.block_type === 'CODE' && (
                <>
                  <div className="field">
                    <label htmlFor={`${block._key}-language`}>Lenguaje</label>
                    <input id={`${block._key}-language`} autoComplete="off" value={payloadText(block, 'language')} onChange={(event) => patchPayload(index, { language: event.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor={`${block._key}-code`}>Código</label>
                    <textarea className="code-input" id={`${block._key}-code`} rows={8} spellCheck={false} value={payloadText(block, 'code')} onChange={(event) => patchPayload(index, { code: event.target.value })} />
                  </div>
                </>
              )}
              {block.block_type === 'LIST' && (
                <>
                  <div className="field">
                    <label htmlFor={`${block._key}-title`}>Título de la lista <span>opcional</span></label>
                    <input id={`${block._key}-title`} value={payloadText(block, 'title')} onChange={(event) => patchPayload(index, { title: event.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor={`${block._key}-items`}>Elementos, uno por línea</label>
                    <textarea id={`${block._key}-items`} rows={8} value={(Array.isArray(block.content_payload.items) ? block.content_payload.items : []).map(formatListItem).join('\n')} onChange={(event) => patchPayload(index, { items: parseListItems(event.target.value) })} />
                    <small>Para elementos con varios campos, escribe un objeto JSON por línea; por ejemplo, {JSON.stringify({ name: 'Nuevo lenguaje', image: 'logo.png', alt: 'Logo' })}.</small>
                  </div>
                </>
              )}
              {block.block_type === 'IMAGE' && (['url', 'alt', 'caption'] as const).map((key) => (
                <div className="field" key={key}>
                  <label htmlFor={`${block._key}-${key}`}>{key === 'url' ? 'URL de la imagen' : key === 'alt' ? 'Texto alternativo' : 'Pie de imagen'}</label>
                  <input id={`${block._key}-${key}`} type={key === 'url' ? 'url' : 'text'} value={payloadText(block, key)} onChange={(event) => patchPayload(index, { [key]: event.target.value })} />
                </div>
              ))}
              {document.content_type === 'LANDING_CV' && (
                <div className="field">
                  <label htmlFor={`${block._key}-region`}>Región de la portada</label>
                  <select id={`${block._key}-region`} value={String(block.style_config?.region || '')} onChange={(event) => patchBlock(index, { ...block, style_config: { ...block.style_config, region: event.target.value } })}>
                    <option value="">Sin región asignada</option>
                    <option value="bio">Sobre mí</option>
                    <option value="languages">Lenguajes</option>
                    <option value="projects">Proyectos</option>
                    <option value="events">Eventos</option>
                    <option value="certifications">Certificaciones</option>
                    <option value="contact">Contacto</option>
                  </select>
                  <small>La región determina qué parte del portafolio usa este bloque; las listas de una misma región se combinan.</small>
                </div>
              )}
              {block.block_type !== 'DIVIDER' && (
                <div className="field">
                  <label htmlFor={`${block._key}-alignment`}>Alineación</label>
                  <select id={`${block._key}-alignment`} value={String(block.style_config?.alignment || 'left')} onChange={(event) => patchBlock(index, { ...block, style_config: { ...block.style_config, alignment: event.target.value } })}>
                    <option value="left">Izquierda</option>
                    <option value="center">Centrada</option>
                    <option value="right">Derecha</option>
                  </select>
                </div>
              )}
            </fieldset>
          ))}
          <div className="add-block">
            <label htmlFor="new-block-type">Añadir al final</label>
            <div>
              <select id="new-block-type" defaultValue="PARAGRAPH">
                {Object.entries(BLOCK_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
              </select>
              <button
                className="button button--quiet"
                type="button"
                onClick={(event) => {
                  const select = event.currentTarget.parentElement?.querySelector('select');
                  if (select) patch({ canvas_blocks: [...document.canvas_blocks, createBlock(select.value as BlockType, document.canvas_blocks.length + 1)] });
                }}
              >Añadir bloque</button>
            </div>
          </div>
        </fieldset>

        <FlowControls {...props} />
      </form>
    </section>
  );
}
