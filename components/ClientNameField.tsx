import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from './Typography';
import { Field, Icon, colors } from './native';
import { ClienteGuardado, buscarClientes, getSugerencias, normalizar, olvidarCliente } from '../services/clientHistory';

// Campo "Nombre y apellido" con sugerencias del historial local del usuario.
// Al elegir una sugerencia se completan también el domicilio y el teléfono. Si se escribe completo el nombre
// de un cliente conocido, se completan solos el domicilio y el teléfono que estén vacíos.

type Props = {
  uid?: string;
  value: string;
  onChangeText: (value: string) => void;
  label?: string;
  error?: string;
  /** soloVacios: completar únicamente los campos que todavía no tienen nada. */
  onPick: (cliente: ClienteGuardado, soloVacios: boolean) => void;
};

const ClientNameField = ({ uid, value, onChangeText, onPick, label = 'Nombre y apellido', error }: Props) => {
  const [clientes, setClientes] = useState<ClienteGuardado[]>([]);
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Con mouse o dedo, el campo pierde el foco apenas se aprieta la sugerencia, antes de soltarla.
  // Mientras se está apretando una sugerencia, la lista no se oculta (si no, el toque se perdía).
  const pressing = useRef(false);
  const inputFocused = useRef(false);
  const hideSoon = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    blurTimer.current = setTimeout(() => {
      if (!pressing.current && !inputFocused.current) setFocused(false);
    }, 150);
  };
  const pressProps = {
    onPressIn: () => { pressing.current = true; },
    onPressOut: () => { pressing.current = false; hideSoon(); },
  };

  // Se vuelve a leer al enfocar: las encomiendas guardadas en el teléfono pueden haber cambiado desde que se abrió la app.
  const reload = () => { if (uid) void getSugerencias(uid).then(setClientes); };
  useEffect(reload, [uid]);
  useEffect(() => () => { if (blurTimer.current) clearTimeout(blurTimer.current); }, []);

  const sugerencias = useMemo(() => (focused ? buscarClientes(clientes, value) : []), [clientes, value, focused]);

  // Nombre escrito completo de un cliente conocido: se completan sus datos sin tener que elegirlo.
  const lastAuto = useRef('');
  useEffect(() => {
    const key = normalizar(value);
    if (!key || key === lastAuto.current) return;
    const exacto = clientes.find(cliente => normalizar(cliente.nombre) === key);
    if (exacto) {
      lastAuto.current = key;
      onPick(exacto, true);
    }
  }, [value, clientes, onPick]);

  const pick = (cliente: ClienteGuardado) => {
    lastAuto.current = normalizar(cliente.nombre);
    onPick(cliente, false);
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
        label={label}
        error={error}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        onFocus={() => {
          if (blurTimer.current) clearTimeout(blurTimer.current);
          inputFocused.current = true;
          setFocused(true);
          reload();
        }}
        onBlur={() => {
          inputFocused.current = false;
          hideSoon();
        }}
      />
      {sugerencias.length > 0 && (
        <View style={{ marginTop: 6, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, backgroundColor: '#fff', overflow: 'hidden' }}>
          {sugerencias.map((cliente, index) => (
            <View key={cliente.nombre} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: index ? 1 : 0, borderTopColor: '#f1f5f9' }}>
              <Pressable
                {...pressProps}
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
              <Pressable {...pressProps} onPress={() => void forget(cliente)} hitSlop={8} accessibilityLabel={`Quitar ${cliente.nombre} del historial`} style={{ padding: 12 }}>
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
