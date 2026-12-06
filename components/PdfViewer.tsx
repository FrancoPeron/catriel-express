import React from 'react';
import { WebView } from 'react-native-webview';
import { pdfViewerHtml } from './pdfViewerHtml';

// Teléfono: el comprobante se dibuja dentro de un WebView, sin salir de la app.
const PdfViewer = ({ base64 }: { base64: string }) => (
  <WebView
    originWhitelist={['*']}
    source={{ html: pdfViewerHtml(base64), baseUrl: 'https://localhost/' }}
    style={{ flex: 1, backgroundColor: '#e2e8f0' }}
    setBuiltInZoomControls
    setDisplayZoomControls={false}
  />
);

export default PdfViewer;
