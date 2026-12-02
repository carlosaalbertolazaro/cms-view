import { cms, safeHttpUrl, listItemText } from './cms-client.js';

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function renderBlock(block) {
  const type = block.block_type?.toUpperCase();
  const payload = block.content_payload || {};
  if (type === 'HEADING' || type === 'H2') return node('h3', '', payload.text || '');
  if (type === 'H3') return node('h4', '', payload.text || '');
  if (type === 'PARAGRAPH') return node('p', '', payload.text || '');
  if (type === 'CODE') {
    const figure = node('figure');
    figure.append(node('figcaption', '', payload.language || 'Texto'), node('pre', '', payload.code || ''));
    return figure;
  }
  if (type === 'IMAGE') {
    const url = safeHttpUrl(payload.url);
    if (!url) return null;
    const figure = node('figure');
    const image = node('img');
    image.src = url;
    image.alt = payload.alt || '';
    image.loading = 'lazy';
    figure.append(image);
    if (payload.caption) figure.append(node('figcaption', '', payload.caption));
    return figure;
  }
  if (type === 'QUOTE') {
    const quote = node('blockquote');
    quote.append(node('p', '', payload.text || ''));
    if (payload.cite) quote.append(node('cite', '', payload.cite));
    return quote;
  }
  if (type === 'LIST') {
    const list = node('ul');
    const items = Array.isArray(payload.items) ? payload.items : [];
    list.replaceChildren(...items.map((item) => node('li', '', listItemText(item))));
    return list;
  }
  if (type === 'CALLOUT') {
    const callout = node('aside', 'proyecto-desc');
    if (payload.title) callout.append(node('h4', '', payload.title));
    callout.append(node('p', '', payload.text || ''));
    return callout;
  }
  if (type === 'DIVIDER') return node('hr');
  return null;
}

async function load() {
  const target = document.querySelector('#publicacion');
  const id = new URLSearchParams(globalThis.location.search).get('id');
  try {
    if (!id) throw new Error('Falta el id de la publicación');
    const publication = await cms.document(id);
    if (publication.status !== 'PUBLICADO' || publication.content_type !== 'DEV_BLOG') throw new Error('Publicación no disponible');
    const title = publication.title || publication.titulo || 'Publicación';
    document.title = `${title} | Carlos Alberto Lazaro Aguilar`;
    const article = node('article', 'proyecto-card');
    const info = node('div', 'proyecto-info');
    const dateValue = publication.published_at || publication.fecha;
    if (dateValue) {
      const time = node('time', 'publicacion-fecha', new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' }).format(new Date(dateValue)));
      time.dateTime = dateValue;
      info.append(time);
    }
    info.append(node('h1', 'proyecto-titulo', title));
    for (const block of publication.canvas_blocks || []) {
      const rendered = renderBlock(block);
      if (rendered) info.append(rendered);
    }
    const back = node('a', 'btn-cta', 'Volver a Publicaciones');
    back.href = 'mi_portafolio.html#publicaciones';
    info.append(back);
    article.append(info);
    target?.replaceChildren(article);
  } catch (error) {
    const back = node('a', 'btn-cta', 'Volver a Publicaciones');
    back.href = 'mi_portafolio.html#publicaciones';
    target?.replaceChildren(node('p', 'cms-empty', 'No se pudo cargar una publicación publicada.'), back);
    console.warn('No se pudo cargar la publicación.', error);
  }
}

void load();
