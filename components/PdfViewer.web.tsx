import React, { useMemo } from 'react';
import { pdfViewerHtml } from './pdfViewerHtml';

// Web: el mismo visor con pdf.js dentro de un <iframe>, así se ve igual en la compu y en el navegador del celular.
const PdfViewer = ({ base64 }: { base64: string }) => {
  const html = useMemo(() => pdfViewerHtml(base64), [base64]);
  return (
    <iframe
      title="Comprobante"
      srcDoc={html}
      style={{ flex: 1, width: '100%', height: '100%', border: 0, display: 'block', background: '#e2e8f0' }}
    />
  );
};

export default PdfViewer;
