import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import ViewShot, { ViewShotRef } from 'react-native-view-shot';
import * as FileSystem from 'expo-file-system/legacy';
import { colors } from './native';

export interface SignaturePadRef {
  isEmpty: () => boolean;
  toDataURL: () => Promise<string | null>;
  clear: () => void;
}

const SignaturePad = forwardRef<SignaturePadRef>((_, ref) => {
  const [paths, setPaths] = useState<string[]>([]);
  const viewShotRef = useRef<ViewShotRef>(null);

  useImperativeHandle(ref, () => ({
    isEmpty: () => paths.length === 0,
    toDataURL: async () => {
      const uri = await viewShotRef.current?.capture?.();
      if (!uri) return null;
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      return `data:image/png;base64,${base64}`;
    },
    clear: () => setPaths([]),
  }), [paths]);

  const appendPoint = (x: number, y: number, start = false) => {
    setPaths(current => {
      if (start) return [...current, `M ${x} ${y}`];
      if (!current.length) return [`M ${x} ${y}`];
      const next = [...current];
      next[next.length - 1] += ` L ${x} ${y}`;
      return next;
    });
  };

  return (
    <View style={signatureStyles.container}>
      <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>
        <View
          style={signatureStyles.canvas}
          onTouchStart={event => appendPoint(event.nativeEvent.locationX, event.nativeEvent.locationY, true)}
          onTouchMove={event => appendPoint(event.nativeEvent.locationX, event.nativeEvent.locationY)}
        >
          <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
            {paths.map((path, index) => <Path key={index} d={path} stroke="#111827" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
          </Svg>
          {!paths.length && <Text pointerEvents="none" style={signatureStyles.hint}>Firmá dentro del recuadro</Text>}
        </View>
      </ViewShot>
      <Pressable onPress={() => setPaths([])} style={signatureStyles.clear}>
        <Text style={signatureStyles.clearText}>Limpiar firma</Text>
      </Pressable>
    </View>
  );
});

const signatureStyles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  canvas: { height: 230, backgroundColor: '#ffffff', borderColor: colors.border, borderWidth: 1, borderRadius: 10, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  hint: { color: colors.placeholder, fontSize: 15 },
  clear: { alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#e5e7eb', borderRadius: 8 },
  clearText: { color: colors.text, fontWeight: '600' },
});

export default SignaturePad;
