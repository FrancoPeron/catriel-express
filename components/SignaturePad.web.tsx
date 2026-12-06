import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Typography';
import { Button, colors } from './native';
import type { SignaturePadRef } from './SignaturePad';

// Versión web: un <canvas> con eventos de puntero (mouse, dedo o lápiz).
// La versión nativa usa react-native-view-shot y expo-file-system, que no existen en el navegador.
const HEIGHT = 440;

const SignaturePad = forwardRef<SignaturePadRef>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const hasStrokes = useRef(false);
  // Límites del trazo, para recortar la firma y que en el comprobante ocupe todo su espacio.
  const box = useRef({ minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
  const grow = (x: number, y: number) => {
    const b = box.current;
    b.minX = Math.min(b.minX, x); b.minY = Math.min(b.minY, y);
    b.maxX = Math.max(b.maxX, x); b.maxY = Math.max(b.maxY, y);
  };
  const [empty, setEmpty] = useState(true);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const { width } = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.round(HEIGHT * ratio);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Fondo transparente: en el comprobante la firma no tapa las líneas de la plantilla.
    context.clearRect(0, 0, width, HEIGHT);
    context.strokeStyle = '#111827';
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    hasStrokes.current = false;
    box.current = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    setEmpty(true);
  }, []);

  useEffect(() => {
    setupCanvas();
  }, [setupCanvas]);

  useImperativeHandle(ref, () => ({
    isEmpty: () => !hasStrokes.current,
    toDataURL: async () => {
      const canvas = canvasRef.current;
      if (!hasStrokes.current || !canvas) return null;
      const ratio = canvas.width / canvas.getBoundingClientRect().width || 1;
      const pad = 6;
      const b = box.current;
      const sx = Math.max(0, Math.floor((b.minX - pad) * ratio));
      const sy = Math.max(0, Math.floor((b.minY - pad) * ratio));
      const sw = Math.min(canvas.width - sx, Math.ceil((b.maxX - b.minX + pad * 2) * ratio));
      const sh = Math.min(canvas.height - sy, Math.ceil((b.maxY - b.minY + pad * 2) * ratio));
      const cropped = document.createElement('canvas');
      cropped.width = Math.max(1, sw);
      cropped.height = Math.max(1, sh);
      cropped.getContext('2d')?.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
      return cropped.toDataURL('image/png');
    },
    clear: setupCanvas,
  }), [setupCanvas]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 0.1, y + 0.1);
    context.stroke();
    grow(x, y);
    if (!hasStrokes.current) {
      hasStrokes.current = true;
      setEmpty(false);
    }
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    const { x, y } = point(event);
    context.lineTo(x, y);
    context.stroke();
    grow(x, y);
  };

  const end = () => {
    drawing.current = false;
  };

  return (
    <View style={signatureStyles.container}>
      <View style={signatureStyles.canvas}>
        <canvas
          ref={canvasRef}
          aria-label="Recuadro de firma"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
          style={{ display: 'block', width: '100%', height: HEIGHT, touchAction: 'none', cursor: 'crosshair' }}
        />
        {empty && <Text pointerEvents="none" style={signatureStyles.hint}>Firmá dentro del recuadro</Text>}
      </View>
      <Button title="Limpiar firma" icon="refresh" compact variant="secondary" onPress={setupCanvas} style={{ alignSelf: "flex-end" }} />
    </View>
  );
});

const signatureStyles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  canvas: { height: HEIGHT, backgroundColor: '#ffffff', borderColor: colors.border, borderWidth: 1, borderRadius: 10, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  hint: { position: 'absolute', color: colors.placeholder, fontSize: 15 },
});

export default SignaturePad;
