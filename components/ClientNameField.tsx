import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Typography';
import { Field, Icon, colors } from './native';
import { ClienteGuardado, buscarClientes, getSugerencias, olvidarCliente } from '../services/clientHistory';

// Campo "Nombre y apellido" con sugerencias del historial local del usuario.
// Al elegir una sugerencia se completan también el domicilio y el teléfono.

type Props = {
  uid?: string;
  value: string;
  onChangeText: (value: string) => void;
  onPick: (cliente: ClienteGuardado) => void;
};

const ClientNameField = ({ uid, value, onChangeText, onPick }: Props) => {
  const [clientes, setClientes] = useState<ClienteGuardado[]>([]);
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (uid) void getSugerencias(uid).then(setClientes);
  }, [uid]);
  useEffect(() => () => { if (blurTimer.current) clearTimeout(blurTimer.current); }, []);

  const sugerencias = useMemo(() => (focused ? buscarClientes(clientes, value) : []), [clientes, value, focused]);

  const pick = (cliente: ClienteGuardado) => {
    onPick(cliente);
    setFocused(false);
  };
  const forget = async (cliente: ClienteGuardado) => {
    if (!uid) return;
    await olvidarCliente(uid, cliente.nombre);
    setClientes(await getSugerencias(uid));
  };

  return (
    <View>
      <Field
        label="Nombre y apellido"
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        onFocus={() => {
          if (blurTimer.current) clearTimeout(blurTimer.current);
          setFocused(true);
        }}
        // En la web el blur llega antes que el toque en la sugerencia: se espera un momento antes de ocultarlas.
        onBlur={() => { blurTimer.current = setTimeout(() => setFocused(false), 200); }}
      />
      {sugerencias.length > 0 && (
        <View style={{ marginTop: 6, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#fff', overflow: 'hidden' }}>
          {sugerencias.map((cliente, index) => (
            <View key={cliente.nombre} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: index ? 1 : 0, borderTopColor: '#f1f5f9' }}>
              <Pressable
                onPress={() => pick(cliente)}
                style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: pressed ? '#f8fafc' : 'transparent' })}
              >
                <Icon name="time-outline" size={16} color={colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }} numberOfLines={1}>{cliente.nombre}</Text>
                  {!!(cliente.domicilio || cliente.telefono) && (
                    <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                      {[cliente.domicilio, cliente.telefono].filter(Boolean).join(' · ')}
                    </Text>
                  )}
                </View>
              </Pressable>
              <Pressable onPress={() => void forget(cliente)} hitSlop={8} accessibilityLabel={`Quitar ${cliente.nombre} del historial`} style={{ padding: 12 }}>
                <Icon name="close" size={16} color={colors.muted} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

export default ClientNameField;
