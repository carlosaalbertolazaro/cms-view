import { cms, safeHttpUrl, safeImageUrl, listItemText } from './cms-client.js';

const byOrder = (a, b) => Number(a.orden ?? a.order ?? Number.MAX_SAFE_INTEGER) - Number(b.orden ?? b.order ?? Number.MAX_SAFE_INTEGER);
const visible = (item) => item?.visible !== false;
const text = (value, fallback = '') => typeof value === 'string' ? value : fallback;

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function region(document, name) {
  return document.canvas_blocks?.find((block) => block.style_config?.region === name) || null;
}

function items(document, name) {
  const block = region(document, name);
  if (!block) return null;
  return Array.isArray(block.content_payload?.items) ? block.content_payload.items.filter(visible).sort(byOrder) : [];
}

function replaceChildren(target, children) {
  if (!target) return;
  target.replaceChildren(...children.filter(Boolean));
}

function renderContact(homepage) {
  const metadata = homepage.metadata_values || {};
  const intro = document.querySelector('.contacto-texto');
  if (intro && metadata.contact_intro) intro.textContent = metadata.contact_intro;
  const block = region(homepage, 'contact');
  if (!block) return;
  const source = Array.isArray(block.content_payload?.items)
    ? block.content_payload.items.filter(visible).sort(byOrder)
    : [];
  const target = document.querySelector('#lista-contacto');
  replaceChildren(target, source.map((item) => {
    const url = safeHttpUrl(item.url, { allowMailto: true });
    const label = text(item.label, text(item.nombre, ''));
    if (!url || !label) return null;
    const listItem = node('li');
    const link = node('a', '', label);
    link.href = url;
    if (/^https?:\/\//i.test(url)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    listItem.append(link);
    return listItem;
  }));
}

function renderProfile(homepage) {
  const metadata = homepage.metadata_values || {};
  const heroSub = document.querySelector('.hero-sub');
  const heroTitle = document.querySelector('.hero-titulo');
  const heroDescription = document.querySelector('.hero-descripcion');
  const profileImage = document.querySelector('.perfil-img');
  const greeting = text(metadata.greeting || metadata.subtitulo, heroSub?.textContent || '');
  const fullName = text(metadata.full_name || metadata.titulo, heroTitle?.textContent || '');
  const bioBlock = region(homepage, 'bio');
  const bio = text(bioBlock?.content_payload?.text || metadata.descripcion, heroDescription?.textContent || '');

  if (heroSub) heroSub.textContent = greeting;
  if (heroTitle) heroTitle.textContent = fullName;
  if (heroDescription) heroDescription.textContent = bio;
  if (fullName) document.title = `${fullName} | ${text(metadata.headline, 'Ingeniería en TI e Innovación Digital')}`;
  if (profileImage) {
    const imageUrl = safeImageUrl(metadata.profile_image || metadata.foto_url);
    if (imageUrl) profileImage.src = imageUrl;
    profileImage.alt = text(metadata.profile_alt, fullName);
  }
}

function renderLanguages(homepage) {
  const source = items(homepage, 'languages');
  if (source === null) return;
  const target = document.querySelector('#lista-lenguajes');
  replaceChildren(target, source.map((item) => {
    const card = node('article', 'skill-card');
    const name = text(item.name || item.nombre, listItemText(item));
    const imageUrl = safeImageUrl(item.image || item.icono_url);
    if (imageUrl) {
      const image = node('img');
      image.src = imageUrl;
      image.alt = text(item.alt, `Logo de ${name}`);
      const width = Number(item.ancho_px ?? item.width);
      image.width = Number.isFinite(width) && width > 0 ? width : 50;
      card.append(image);
    }
    card.append(node('p', '', name));
    return card;
  }));
}

function renderProjects(homepage) {
  const source = items(homepage, 'projects');
  if (source === null) return;
  const target = document.querySelector('#lista-proyectos');
  replaceChildren(target, source.map((item) => {
    const card = node('article', 'proyecto-card');
    const info = node('div', 'proyecto-info');
    info.append(node('h3', 'proyecto-titulo', text(item.name || item.titulo, listItemText(item))));
    info.append(node('p', 'proyecto-desc', text(item.description || item.descripcion)));
    const technologies = item.technologies || item.tecnologias || [];
    const list = node('ul', 'proyecto-tech');
    if (Array.isArray(technologies)) {
      list.replaceChildren(...technologies.map((technology) => node('li', '', listItemText(technology))));
    }
    info.append(list);
    card.append(info);
    return card;
  }));
}

function renderEvents(homepage) {
  const source = items(homepage, 'events');
  if (source === null) return;
  const target = document.querySelector('#lista-eventos');
  replaceChildren(target, source.map((item) => {
    const card = node('article', 'evento-card');
    const imageUrl = safeImageUrl(item.image || item.imagen_url);
    if (imageUrl) {
      const imageWrapper = node('div', 'evento-contenedor-img');
      const image = node('img', 'evento-img');
      image.src = imageUrl;
      image.alt = text(item.alt, text(item.name || item.titulo));
      image.loading = 'lazy';
      imageWrapper.append(image);
      card.append(imageWrapper);
    }
    const info = node('div', 'evento-info');
    const tag = text(item.tag || item.etiqueta, text(item.tipo, ''));
    const venue = text(item.venue || item.lugar, '');
    const combinedTag = [tag, venue].filter(Boolean).join(' · ');
    if (combinedTag) info.append(node('span', 'evento-tag', combinedTag));
    info.append(node('h3', 'evento-titulo', text(item.name || item.titulo, listItemText(item))));
    info.append(node('p', 'evento-desc', text(item.description || item.descripcion)));
    card.append(info);
    return card;
  }));
}

function renderCertifications(homepage) {
  const source = items(homepage, 'certifications');
  if (source === null) return;
  const target = document.querySelector('#lista-certificaciones');
  replaceChildren(target, source.map((item) => {
    const certification = node('article', 'cert-item');
    const info = node('div', 'cert-info');
    info.append(node('h3', '', text(item.name || item.nombre_cert, listItemText(item))));
    info.append(node('p', '', text(item.issuer || item.institucion)));
    const year = item.year ?? item.anio;
    certification.append(info, node('div', 'cert-fecha', year == null ? '' : String(year)));
    return certification;
  }));
}

function publicationSummary(publication) {
  if (publication.resumen) return publication.resumen;
  const paragraph = publication.canvas_blocks?.find((block) => block.block_type?.toUpperCase() === 'PARAGRAPH');
  return text(paragraph?.content_payload?.text, text(publication.summary, ''));
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' }).format(date);
}

function renderPublications(publications) {
  const target = document.querySelector('#lista-publicaciones');
  const published = publications
    .filter((publication) => (publication.status || publication.estado) === 'PUBLICADO' || publication.estado === 'publicado')
    .sort((a, b) => String(b.published_at || b.fecha || '').localeCompare(String(a.published_at || a.fecha || '')));
  const cards = published.map((publication) => {
    const card = node('article', 'proyecto-card');
    const info = node('div', 'proyecto-info');
    const dateValue = publication.published_at || publication.fecha;
    if (dateValue) {
      const time = node('time', 'publicacion-fecha', formatDate(dateValue));
      time.dateTime = dateValue;
      info.append(time);
    }
    info.append(node('h3', 'proyecto-titulo', text(publication.title || publication.titulo)));
    info.append(node('p', 'proyecto-desc', publicationSummary(publication)));
    const id = publication.document_id || publication.id;
    if (id) {
      const link = node('a', 'btn-cta', 'Leer más');
      link.href = `publicacion.html?id=${encodeURIComponent(id)}`;
      info.append(link);
    }
    card.append(info);
    return card;
  });
  if (!cards.length) cards.push(node('p', 'cms-empty', 'No hay publicaciones publicadas.'));
  replaceChildren(target, cards);
}

async function load() {
  try {
    const homepage = await cms.homepage();
    if (homepage) {
      renderProfile(homepage);
      renderLanguages(homepage);
      renderProjects(homepage);
      renderEvents(homepage);
      renderCertifications(homepage);
      renderContact(homepage);
    }
    const publications = await cms.publishedDocuments();
    renderPublications(publications);
  } catch (error) {
    // El contenido original y la URL de LinkedIn seguros permanecen como fallback sin API.
    renderPublications([]);
    console.warn('No se pudo sincronizar el portafolio con posts-api.', error);
  }
}

void load();
