import puppeteer from 'puppeteer-core';

const base = process.env.CMS_VIEW_URL || 'http://127.0.0.1:5173';
const apiBase = process.env.CMS_API_URL || 'http://127.0.0.1:8080';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});

async function clickButton(page, label) {
  await page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === text);
    if (!(button instanceof HTMLButtonElement)) throw new Error(`Botón no encontrado: ${text}`);
    button.click();
  }, label);
}

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(base, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#document-title');
  await clickButton(page, 'Nuevo documento');
  await page.waitForFunction(() => document.querySelector('#document-title')?.value === '');
  await page.type('#document-title', 'Documento temporal de smoke');
  await page.type('.block-editor textarea', 'Contenido temporal para verificar la sincronización bidireccional.');
  await clickButton(page, 'Crear borrador');
  await page.waitForFunction(() => new URLSearchParams(location.search).has('document'), { timeout: 15000 });
  const documentId = await page.evaluate(() => new URLSearchParams(location.search).get('document'));
  if (!documentId) throw new Error('El API no devolvió document_id');
  await page.waitForFunction(() => document.querySelector('.save-state')?.textContent?.includes('Borrador creado'), { timeout: 15000 });

  let synced = false;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(`${apiBase}/api/v1/documents/${documentId}`);
    const document = await response.json();
    if (document.canvas_blocks?.[0]?.content_payload?.text?.includes('sincronización bidireccional')) {
      synced = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!synced) throw new Error('El lienzo no se sincronizó con cms-core-api');

  await clickButton(page, 'Solicitar revisión');
  await page.waitForFunction(() => document.querySelector('.save-state')?.textContent?.includes('Revisión solicitada'), { timeout: 15000 });
  const review = await fetch(`${apiBase}/api/v1/documents/${documentId}`).then((response) => response.json());
  if (review.status !== 'EN_REVISION') throw new Error('La consola no ejecutó la transición a EN_REVISION');

  page.once('dialog', (dialog) => dialog.accept());
  await clickButton(page, 'Eliminar borrador');
  await page.waitForFunction((id) => !new URLSearchParams(location.search).has('document') || new URLSearchParams(location.search).get('document') !== id, { timeout: 15000 }, documentId);
  const deleted = await fetch(`${apiBase}/api/v1/documents/${documentId}`);
  if (deleted.status !== 404) throw new Error('El borrador temporal no fue eliminado');
  console.log(JSON.stringify({ create: true, websocket_delta: true, review: true, cleanup: true }));
} finally {
  await browser.close();
}
