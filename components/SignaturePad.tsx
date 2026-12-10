// Recuadro para firmar con el dedo. El trazo se dibuja con SVG y al guardar se saca una foto (PNG)
// recortada a la firma. En la web se usa SignaturePad.web.tsx.
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Typography';
import Svg, { Path } from 'react-native-svg';
import ViewShot, { ViewShotRef } from 'react-native-view-shot';
import * as FileSystem from 'expo-file-system/legacy';
import { Button, colors } from './native';

export interface SignaturePadRef {
  isEmpty: () => boolean;
  toDataURL: () => Promise<string | null>;
  clear: () => void;
}

const PAD = 6;

const SignaturePad = forwardRef<SignaturePadRef>((_, ref) => {
  const [paths, setPaths] = useState<string[]>([]);
  // Límites del trazo: la captura se hace sobre una copia recortada, así la firma ocupa todo su lugar en el comprobante.
  const [box, setBox] = useState<{ minX: number; minY: number; maxX: number; maxY: number } | null>(null);
  const clear = () => { setPaths([]); setBox(null); };
  const viewShotRef = useRef<ViewShotRef>(null);
  // En pantallas bajas el recuadro se achica para que el paso entre sin tener que desplazar.
  const { height } = useWindowDimensions();
  const canvasHeight = Math.max(220, Math.min(440, Math.round(height * 0.45)));

  useImperativeHandle(ref, () => ({
    isEmpty: () => paths.length === 0,
    toDataURL: async () => {
      const uri = await viewShotRef.current?.capture?.();
      if (!uri) return null;
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      return `data:image/png;base64,${base64}`;
    },
    clear,
  }), [paths]);

  const appendPoint = (x: number, y: number, start = false) => {
    setBox(current => current
      ? { minX: Math.min(current.minX, x), minY: Math.min(current.minY, y), maxX: Math.max(current.maxX, x), maxY: Math.max(current.maxY, y) }
      : { minX: x, minY: y, maxX: x, maxY: y });
    setPaths(current => {
      if (start) return [...current, `M ${x} ${y}`];
      if (!current.length) return [`M ${x} ${y}`];
      const next = [...current];
      next[next.length - 1] += ` L ${x} ${y}`;
      return next;
    });
  };

  // El recuadro toma el gesto y no lo suelta: en Android eso le pide al ScrollView del formulario que no se quede
  // con el dedo. Antes, si el paso no entraba en la pantalla, al firmar se desplazaba el formulario y solo se dibujaba
  // un puntito.
  const appendRef = useRef(appendPoint);
  appendRef.current = appendPoint;
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onStartShouldSetPanResponderCapture: () => true,
    onMoveShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: event => appendRef.current(event.nativeEvent.locationX, event.nativeEvent.locationY, true),
    onPanResponderMove: event => appendRef.current(event.nativeEvent.locationX, event.nativeEvent.locationY),
  }), []);

  return (
    <View style={signatureStyles.container}>
      <View style={[signatureStyles.canvas, { height: canvasHeight }]} {...pan.panHandlers}>
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
          {paths.map((path, index) => <Path key={index} d={path} stroke="#111827" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        </Svg>
        {!paths.length && <Text pointerEvents="none" style={signatureStyles.hint}>Firmá dentro del recuadro</Text>}
      </View>
      {/* Copia fuera de pantalla, sin recuadro ni fondo y recortada al trazo: es la que se guarda en el comprobante. */}
      {box && (
        <View pointerEvents="none" style={signatureStyles.offscreen}>
          <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>
            <Svg
              width={box.maxX - box.minX + PAD * 2}
              height={box.maxY - box.minY + PAD * 2}
              viewBox={`${box.minX - PAD} ${box.minY - PAD} ${box.maxX - box.minX + PAD * 2} ${box.maxY - box.minY + PAD * 2}`}
            >
              {paths.map((path, index) => <Path key={index} d={path} stroke="#111827" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
            </Svg>
          </ViewShot>
        </View>
      )}
      <Button title="Limpiar firma" icon="refresh" compact variant="secondary" onPress={clear} style={{ alignSelf: "flex-end" }} />
    </View>
  );
});

const signatureStyles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  canvas: { backgroundColor: '#ffffff', borderColor: colors.border, borderWidth: 1, borderRadius: 10, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
  hint: { color: colors.placeholder, fontSize: 15 },
});

export default SignaturePad;
