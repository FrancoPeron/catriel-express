// Página HTML que dibuja el PDF con pdf.js, una hoja debajo de la otra, al ancho de la pantalla.
// La usan los dos visores: en la web va dentro de un <iframe> y en el teléfono dentro de un WebView.
// pdf.js se carga del CDN, así que para ver el comprobante hace falta conexión (descargarlo no la necesita).
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build';

export const pdfViewerHtml = (base64: string) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes" />
<style>
  html, body { margin: 0; background: #e2e8f0; font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; }
  #pages { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 12px; }
  canvas { width: 100%; max-width: 820px; height: auto; background: #fff; border-radius: 6px; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.15); }
  #status { padding: 40px 20px; text-align: center; color: #475569; font-size: 15px; }
</style>
</head>
<body>
<div id="status">Cargando comprobante...</div>
<div id="pages"></div>
<script type="module">
  const status = document.getElementById('status');
  try {
    const pdfjs = await import('${PDFJS}/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '${PDFJS}/pdf.worker.min.mjs';
    const raw = atob('${base64}');
    const data = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    const pdf = await pdfjs.getDocument({ data }).promise;
    const container = document.getElementById('pages');
    const width = Math.min(container.clientWidth - 24, 820);
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      // Se dibuja con más resolución que la pantalla para que se lea bien al hacer zoom.
      const viewport = page.getViewport({ scale: (width / base.width) * ratio * 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      container.appendChild(canvas);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    }
    status.remove();
  } catch (error) {
    console.error(error);
    status.textContent = 'No se pudo mostrar el comprobante. Verificá tu conexión o descargalo.';
  }
</script>
</body>
</html>`;
