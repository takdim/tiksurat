import { chromium } from 'playwright';

let browserPromise = null;

async function getBrowser() {
  if (browserPromise) {
    try {
      const browser = await browserPromise;
      if (browser.isConnected()) return browser;
    } catch {
      browserPromise = null;
    }
  }
  browserPromise = chromium
    .launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    })
    .catch(() =>
      chromium.launch({
        channel: 'chrome',
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      })
    );
  return browserPromise;
}

/**
 * Renders /print/:docId via Headless Chromium using exact print.css & @page rules.
 */
export async function renderDocumentPdf(baseUrl, docId, internalToken) {
  const browser = await getBrowser();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const printUrl = `${baseUrl}/print/${encodeURIComponent(docId)}?internalToken=${encodeURIComponent(internalToken)}`;
    await page.goto(printUrl, { waitUntil: 'load', timeout: 15000 });
    // Wait briefly for web fonts if available, but never hang offline
    await Promise.race([
      page.evaluate(() => document.fonts?.ready),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);

    const pdfBuffer = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
    });
    return Buffer.from(pdfBuffer);
  } finally {
    await context.close();
  }
}

export async function closePdfBrowser() {
  if (!browserPromise) return;
  try {
    const browser = await browserPromise;
    await browser.close();
  } catch {
    // ignore
  } finally {
    browserPromise = null;
  }
}
