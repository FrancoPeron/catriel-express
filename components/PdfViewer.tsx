import React from 'react';
import { View } from 'react-native';
import { Text } from './Typography';
import { pdfViewerHtml } from './pdfViewerHtml';

// El visor usa react-native-webview, que es un módulo nativo: si la app instalada en el teléfono se compiló
// antes de agregarlo, importarlo de entrada rompía toda la app. Se carga recién al abrir el visor y,
// si no está, se muestra un aviso en lugar de fallar.
let WebView: React.ComponentType<Record<string, unknown>> | null | undefined;
const loadWebView = () => {
  if (WebView !== undefined) return WebView;
  try {
    WebView = require('react-native-webview').WebView;
  } catch (error) {
    console.warn('El visor de PDF no está disponible en esta versión de la app:', error);
    WebView = null;
  }
  return WebView;
};

// Teléfono: el comprobante se dibuja dentro de un WebView, sin salir de la app.
const PdfViewer = ({ base64 }: { base64: string }) => {
  const Viewer = loadWebView();
  if (!Viewer) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ textAlign: 'center', color: '#475569', fontSize: 15 }}>
          Esta versión de la app no puede mostrar el comprobante. Usá "Compartir" o actualizá la app.
        </Text>
      </View>
    );
  }
  return (
    <Viewer
      originWhitelist={['*']}
      source={{ html: pdfViewerHtml(base64), baseUrl: 'https://localhost/' }}
      style={{ flex: 1, backgroundColor: '#e2e8f0' }}
      setBuiltInZoomControls
      setDisplayZoomControls={false}
    />
  );
};

export default PdfViewer;
