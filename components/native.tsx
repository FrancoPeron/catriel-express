import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  PanResponder,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInputProps,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text, TextInput, fonts } from './Typography';
import { Picker } from '@react-native-picker/picker';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

export const colors = {
  // Amarillo de la X del logo (#FFD600) y sus variantes: oscuro para texto e íconos, claro para fondos.
  primary: '#ffd600',
  primaryDark: '#a16207',
  onPrimary: '#3b2f00',
  primaryLight: '#fff7cc',
  background: '#f1f5f9',
  surface: '#ffffff',
  text: '#1f2937',
  muted: '#64748b',
  placeholder: '#667085',
  border: '#8793a3',
  green: '#15803d',
  red: '#dc2626',
  blue: '#1d4ed8',
};

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 130, gap: 16 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#e5e7eb' },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  label: { color: '#4b5563', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  field: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 11, color: colors.text, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muted: { color: colors.muted, fontSize: 14 },
});

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const Icon = ({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) => (
  <Ionicons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />
);

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'info' | 'outline' | 'ghost';

// Una sola paleta para todos los botones: fondo, borde, texto y fondo al pasar el mouse.
const buttonPalette: Record<ButtonVariant, { background: string; border: string; text: string; hover: string }> = {
  primary: { background: colors.primary, border: colors.primary, text: colors.onPrimary, hover: '#f2cb00' },
  secondary: { background: '#eef2f6', border: '#dbe1e8', text: colors.text, hover: '#e2e8f0' },
  danger: { background: '#fef2f2', border: '#fecaca', text: '#b91c1c', hover: '#fee2e2' },
  success: { background: '#22a55a', border: '#22a55a', text: '#ffffff', hover: '#1b8f4c' },
  info: { background: '#2563eb', border: '#2563eb', text: '#ffffff', hover: '#1d4ed8' },
  outline: { background: colors.surface, border: '#cbd5e1', text: colors.primaryDark, hover: '#fffbe6' },
  ghost: { background: 'transparent', border: 'transparent', text: colors.primaryDark, hover: colors.primaryLight },
};

export const Button = ({
  title,
  onPress,
  variant = 'primary',
  icon,
  iconOnly = false,
  iconRight = false,
  iconColor,
  textColor,
  disabled = false,
  loading = false,
  compact = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  /** Muestra solo el ícono; el título queda como etiqueta accesible. */
  iconOnly?: boolean;
  /** Muestra el ícono después del texto (por ejemplo, "Siguiente →"). */
  iconRight?: boolean;
  /** Color propio del ícono; si no se indica, usa el del texto del botón. */
  iconColor?: string;
  /** Color propio del texto (y del ícono, si no tiene uno propio); si no se indica, usa el de la variante. */
  textColor?: string;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: object;
}) => {
  const palette = buttonPalette[variant];
  const labelColor = textColor ?? palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={state => {
        const hovered = (state as { hovered?: boolean }).hovered;
        return [
          buttonStyles.button,
          { backgroundColor: hovered && !disabled ? palette.hover : palette.background, borderColor: palette.border },
          compact && buttonStyles.compact,
          iconOnly && buttonStyles.iconOnly,
          state.pressed && buttonStyles.pressed,
          disabled && buttonStyles.disabled,
          style,
        ];
      }}
    >
      {loading
        ? <ActivityIndicator color={palette.text} />
        : (
          <View style={buttonStyles.content}>
            {icon && !iconRight && <Icon name={icon} size={iconOnly ? 22 : 18} color={iconColor ?? labelColor} />}
            {!iconOnly && <Text style={[buttonStyles.text, { color: labelColor }]} numberOfLines={1}>{title}</Text>}
            {icon && iconRight && !iconOnly && <Icon name={icon} size={18} color={iconColor ?? labelColor} />}
          </View>
        )}
    </Pressable>
  );
};

const buttonStyles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  compact: { paddingVertical: 8, paddingHorizontal: 14 },
  iconOnly: { width: 48, paddingHorizontal: 0 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  text: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.45 },
});

// error: mensaje que se muestra debajo del campo (borde rojo), por ejemplo cuando falta un dato obligatorio.
export const Field = ({
  label,
  multiline = false,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) => (
  <FieldControl label={label} multiline={multiline} error={error} props={props} />
);

const FieldControl = ({
  label,
  multiline,
  error,
  props,
}: {
  label: string;
  multiline: boolean;
  error?: string;
  props: TextInputProps;
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        onFocus={event => {
          setFocused(true);
          props.onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          props.onBlur?.(event);
        }}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        placeholderTextColor={colors.placeholder}
        style={[styles.field, focused && { borderColor: colors.primaryDark }, !!error && { borderColor: colors.red }, multiline && { minHeight: 110 }, props.style]}
      />
      {!!error && <Text style={{ color: colors.red, fontSize: 13, fontWeight: '600', marginTop: 4 }}>{error}</Text>}
    </View>
  );
};

export type ChipOption = { label: string; value: string; icon?: IconName };

/** Grupo de chips de selección única. Con `scroll` las opciones se deslizan de costado (útil para listas largas).
 *  Con `deselectable`, tocar el chip elegido lo desmarca (el valor vuelve a '') y no hace falta una opción "Todos". */
export const ChipGroup = ({
  label,
  value,
  options,
  onChange,
  scroll = false,
  deselectable = false,
}: {
  label: string;
  value: string;
  options: ChipOption[];
  onChange: (value: string) => void;
  scroll?: boolean;
  deselectable?: boolean;
}) => {
  const chips = options.map(option => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value || 'all'}
        onPress={() => onChange(deselectable && selected ? '' : option.value)}
        accessibilityRole={deselectable ? 'checkbox' : 'radio'}
        accessibilityState={deselectable ? { checked: selected } : { selected }}
        accessibilityLabel={`${label}: ${option.label}`}
        style={state => [
          chipStyles.chip,
          selected && chipStyles.selected,
          !selected && (state as { hovered?: boolean }).hovered && chipStyles.hovered,
          state.pressed && chipStyles.pressed,
        ]}
      >
        {selected
          ? <Icon name="checkmark" size={15} color={colors.onPrimary} />
          : option.icon && <Icon name={option.icon} size={15} color={colors.muted} />}
        <Text style={[chipStyles.text, selected && chipStyles.selectedText]} numberOfLines={1}>{option.label}</Text>
      </Pressable>
    );
  });
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 8 }}>
      <Text style={[styles.label, { marginBottom: 0 }]}>{label}</Text>
      {scroll
        ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={chipStyles.row}>{chips}</ScrollView>
        : <View style={[chipStyles.row, { flexWrap: 'wrap' }]}>{chips}</View>}
    </View>
  );
};

const chipStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, borderColor: '#dbe1e8', backgroundColor: colors.surface },
  hovered: { backgroundColor: '#f8fafc', borderColor: '#cbd5e1' },
  pressed: { transform: [{ scale: 0.97 }] },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { color: colors.text, fontSize: 14, fontWeight: '500' },
  selectedText: { color: colors.onPrimary, fontWeight: '600' },
});

export const SelectField = ({
  label,
  value,
  options,
  onChange,
  enabled = true,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
  enabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  // En la web se usa el <select> del navegador. En el teléfono el Picker nativo cortaba el texto
  // (en iOS es una rueda alta y en Android depende del tema), así que se muestra un campo propio con una lista.
  if (Platform.OS === 'web') {
    return (
      <View>
        <Text style={styles.label}>{label}</Text>
        <View style={[selectStyles.container, !enabled && { opacity: 0.6 }]}>
          <Picker selectedValue={value} onValueChange={onChange} enabled={enabled} style={selectStyles.picker}>
            {options.map(option => <Picker.Item key={option.value} label={option.label} value={option.value} />)}
          </Picker>
        </View>
      </View>
    );
  }
  const selected = options.find(option => option.value === value);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? 'sin elegir'}`}
        style={[selectStyles.container, selectStyles.field, !enabled && { opacity: 0.6 }]}
      >
        <Text style={[selectStyles.value, !selected && { color: colors.muted }]} numberOfLines={1}>{selected?.label ?? 'Elegir...'}</Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={selectStyles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={selectStyles.sheet} onPress={event => event.stopPropagation()}>
            <Text style={selectStyles.sheetTitle}>{label}</Text>
            {options.map(option => {
              const active = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => { onChange(option.value); setOpen(false); }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={state => [selectStyles.option, active && selectStyles.optionActive, state.pressed && { backgroundColor: '#f1f5f9' }]}
                >
                  <Text style={[selectStyles.optionText, active && { fontWeight: '700' }]}>{option.label}</Text>
                  {active && <Icon name="checkmark" size={20} color={colors.primaryDark} />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const selectStyles = StyleSheet.create({
  container: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface, justifyContent: 'center' },
  picker: Platform.select({
    // En la web el Picker es un <select>: se le quita el borde propio para que se vea igual que los campos de texto.
    web: { height: 46, paddingHorizontal: 14, fontSize: 16, fontFamily: fonts.regular, color: colors.text, borderWidth: 0, backgroundColor: 'transparent', outlineStyle: 'none' } as object,
    default: { height: 48 },
  }),
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 14 },
  value: { flex: 1, color: colors.text, fontSize: 16 },
  overlay: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(15, 23, 42, 0.48)' },
  sheet: { width: '100%', maxWidth: 420, alignSelf: 'center', padding: 8, borderRadius: 16, backgroundColor: colors.surface },
  sheetTitle: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8, color: colors.muted, fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  option: { minHeight: 50, paddingHorizontal: 12, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionActive: { backgroundColor: colors.primaryLight },
  optionText: { color: colors.text, fontSize: 16 },
});

export const CloseButton = ({ onPress, label = 'Cerrar' }: { onPress: () => void; label?: string }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    hitSlop={4}
    style={state => [
      closeStyles.button,
      (state as { hovered?: boolean }).hovered && closeStyles.hovered,
      state.pressed && closeStyles.pressed,
    ]}
  >
    <Icon name="close" size={24} color={colors.muted} />
  </Pressable>
);

const closeStyles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hovered: { backgroundColor: '#f1f5f9' },
  pressed: { backgroundColor: '#e2e8f0' },
});

export const Avatar = ({ name, photoURL, size = 36 }: { name: string; photoURL?: string; size?: number }) => {
  const [failed, setFailed] = useState(false);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (photoURL && !failed) {
    return <Image source={{ uri: photoURL }} onError={() => setFailed(true)} style={[shape, { backgroundColor: colors.primaryLight }]} />;
  }
  return (
    <View style={[shape, { backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: colors.primaryDark, fontWeight: '800', fontSize: Math.round(size * 0.42) }}>
        {(name || '?').trim().slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
};

export const AppModal = ({
  visible,
  title,
  onClose,
  children,
  footer,
  swipeToClose = false,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  // En el teléfono, deslizar hacia abajo (desde arriba de todo) cierra el modal.
  // No usar en modales con firma: el trazo hacia abajo lo cerraría.
  swipeToClose?: boolean;
}) => {
  const { width, height } = useWindowDimensions();
  const dialog = Platform.OS === 'web' && width >= 720;
  const nativeDriver = Platform.OS !== 'web';
  const translateY = useRef(new Animated.Value(0)).current;
  const scrollTop = useRef(0);
  const scrollRef = useRef<ScrollView>(null);
  // En el teléfono, el ScrollView nativo se queda con cualquier arrastre vertical antes de que JS lo vea,
  // así que el gesto de cerrar nunca llegaba. Mientras el contenido está arriba de todo, el scroll nativo
  // se apaga y el arrastre lo maneja el modal: hacia abajo mueve la hoja, hacia arriba desplaza el contenido.
  const handOff = swipeToClose && Platform.OS !== 'web';
  const [atTop, setAtTop] = useState(true);
  const atTopRef = useRef(true);
  const setTop = (value: boolean) => {
    if (atTopRef.current === value) return;
    atTopRef.current = value;
    setAtTop(value);
  };
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const heightRef = useRef(height);
  heightRef.current = height;
  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
      scrollTop.current = 0;
      atTopRef.current = true;
      setAtTop(true);
    }
  }, [visible, translateY]);
  const pan = useMemo(() => PanResponder.create({
    // Solo un gesto claramente hacia abajo y con el contenido arriba de todo; si no, es scroll normal.
    onMoveShouldSetPanResponderCapture: (_, g) => swipeToClose && scrollTop.current <= 0
      && (handOff ? Math.abs(g.dy) > 6 : g.dy > 10) && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => {
      translateY.setValue(Math.max(0, g.dy));
      // Arrastre hacia arriba con el scroll apagado: se desplaza el contenido a mano.
      if (handOff && g.dy < 0) scrollRef.current?.scrollTo({ y: -g.dy, animated: false });
    },
    onPanResponderRelease: (_, g) => {
      if (handOff && g.dy < 0) {
        // Se devuelve el scroll al ScrollView y se sigue con el impulso del dedo.
        setTop(false);
        scrollRef.current?.scrollTo({ y: Math.max(0, -g.dy - g.vy * 250), animated: true });
        return;
      }
      if (g.dy > 120 || g.vy > 0.8) {
        Animated.timing(translateY, { toValue: heightRef.current, duration: 180, useNativeDriver: nativeDriver }).start(() => closeRef.current());
      } else {
        Animated.spring(translateY, { toValue: 0, useNativeDriver: nativeDriver, bounciness: 0, speed: 20 }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(translateY, { toValue: 0, useNativeDriver: nativeDriver, bounciness: 0, speed: 20 }).start(),
  }), [swipeToClose, handOff, translateY, nativeDriver]);
  // También al terminar el scroll: el último evento de onScroll puede no llegar por el throttle.
  const trackScroll = (y: number) => {
    scrollTop.current = y;
    if (handOff) setTop(y <= 0);
  };
  const backdropOpacity = translateY.interpolate({ inputRange: [0, Math.max(height, 1)], outputRange: [1, 0], extrapolate: 'clamp' });
  const content = (
    <>
      {swipeToClose && !dialog && <View style={modalStyles.handleRow}><View style={modalStyles.handle} /></View>}
      <View style={[modalStyles.header, dialog && modalStyles.dialogHeader]}>
        <Text style={modalStyles.title}>{title}</Text>
        <CloseButton onPress={onClose} />
      </View>
      <ScrollView
        ref={scrollRef}
        scrollEnabled={!handOff || !atTop}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[modalStyles.body, dialog && modalStyles.dialogBody]}
        onScroll={event => trackScroll(event.nativeEvent.contentOffset.y)}
        onScrollEndDrag={event => trackScroll(event.nativeEvent.contentOffset.y)}
        onMomentumScrollEnd={event => trackScroll(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
      >
        {children}
      </ScrollView>
      {footer && <View style={[modalStyles.footer, dialog && modalStyles.dialogFooter]}>{footer}</View>}
    </>
  );

  // En pantallas anchas de la web el modal se muestra como ventana centrada, igual que el detalle de encomienda.
  if (dialog) {
    return (
      <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
        <Pressable style={modalStyles.overlay} onPress={onClose}>
          <Pressable style={modalStyles.dialog} onPress={event => event.stopPropagation()}>
            {content}
          </Pressable>
        </Pressable>
      </Modal>
    );
  }
  if (swipeToClose) {
    return (
      <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
        <Animated.View style={[StyleSheet.absoluteFill, modalStyles.sheetBackdrop, { opacity: backdropOpacity }]} pointerEvents="none" />
        <SafeAreaProvider>
          <Animated.View style={{ flex: 1, transform: [{ translateY }] }} {...pan.panHandlers}>
            <SafeAreaView style={modalStyles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
              <View style={modalStyles.container}>{content}</View>
            </SafeAreaView>
          </Animated.View>
        </SafeAreaProvider>
      </Modal>
    );
  }
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {/* El Modal se dibuja fuera del área segura de la app: se mide de nuevo para no quedar bajo el notch ni la barra de navegación. */}
      <SafeAreaProvider>
        <SafeAreaView style={modalStyles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
          <View style={modalStyles.container}>{content}</View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
};

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: 'rgba(15, 23, 42, 0.48)' },
  dialog: { width: '100%', maxWidth: 640, maxHeight: '88%', overflow: 'hidden', borderRadius: 16, backgroundColor: colors.background, boxShadow: '0px 16px 48px rgba(15, 23, 42, 0.22)' } as object,
  dialogHeader: { minHeight: 68, paddingHorizontal: 24 },
  dialogBody: { padding: 24 },
  dialogFooter: { padding: 18 },
  safeArea: { flex: 1, backgroundColor: colors.surface },
  container: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 64, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: colors.surface, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { flex: 1, marginRight: 12, color: colors.text, fontSize: 19, fontWeight: '800' },
  body: { padding: 16, paddingBottom: 28, gap: 14 },
  footer: { padding: 14, borderTopWidth: 1, borderTopColor: '#e5e7eb', backgroundColor: colors.surface },
  handleRow: { alignItems: 'center', paddingTop: 8, backgroundColor: colors.surface },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#cbd5e1' },
  sheetBackdrop: { backgroundColor: 'rgba(15, 23, 42, 0.35)' },
});

export const LoadingView = ({ message = 'Cargando...' }: { message?: string }) => (
  <View style={loadingStyles.wrap}>
    <ActivityIndicator size="large" color={colors.primary} />
    <Text style={styles.muted}>{message}</Text>
  </View>
);

const loadingStyles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, backgroundColor: colors.background },
});

export const Divider = () => <View style={{ height: 1, backgroundColor: '#e5e7eb', marginVertical: 4 }} />;

export const confirmAction = (title: string, message: string): Promise<boolean> =>
  new Promise(resolve => {
    if (Platform.OS === 'web') {
      resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
      return;
    }
    Alert.alert(title, message, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Confirmar', style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });

export const showAlert = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
};
