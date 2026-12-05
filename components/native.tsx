import React, { ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';

export const colors = {
  primary: '#f59e0b',
  primaryDark: '#b45309',
  onPrimary: '#422006',
  primaryLight: '#fef3c7',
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
  content: { padding: 16, paddingBottom: 110, gap: 16 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#e5e7eb' },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  label: { color: '#4b5563', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  field: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 11, color: colors.text, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muted: { color: colors.muted, fontSize: 14 },
});

export const Button = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  compact = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'outline';
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: object;
}) => {
  const backgroundColor = {
    primary: colors.primary,
    secondary: '#e5e7eb',
    danger: '#fee2e2',
    success: '#dcfce7',
    outline: colors.surface,
  }[variant];
  const textColor = {
    primary: colors.onPrimary,
    secondary: colors.text,
    danger: '#991b1b',
    success: '#166534',
    outline: colors.primaryDark,
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        buttonStyles.button,
        { backgroundColor, borderColor: variant === 'outline' ? colors.border : backgroundColor },
        compact && buttonStyles.compact,
        (pressed || disabled) && buttonStyles.dimmed,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={textColor} /> : <Text style={[buttonStyles.text, { color: textColor }]}>{title}</Text>}
    </Pressable>
  );
};

const buttonStyles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  compact: { minHeight: 48, paddingVertical: 8, paddingHorizontal: 12 },
  text: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  dimmed: { opacity: 0.65 },
});

export const Field = ({
  label,
  multiline = false,
  ...props
}: TextInputProps & { label: string }) => (
  <FieldControl label={label} multiline={multiline} props={props} />
);

const FieldControl = ({
  label,
  multiline,
  props,
}: {
  label: string;
  multiline: boolean;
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
        style={[styles.field, focused && { borderColor: colors.primaryDark }, multiline && { minHeight: 110 }, props.style]}
      />
    </View>
  );
};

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
}) => (
  <View>
    <Text style={styles.label}>{label}</Text>
    <View style={[selectStyles.container, !enabled && { opacity: 0.6 }]}>
      <Picker selectedValue={value} onValueChange={onChange} enabled={enabled} style={selectStyles.picker}>
        {options.map(option => <Picker.Item key={option.value} label={option.label} value={option.value} />)}
      </Picker>
    </View>
  </View>
);

const selectStyles = StyleSheet.create({
  container: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.surface },
  picker: { height: 48 },
});

export const AppModal = ({
  visible,
  title,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) => (
  <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
    <View style={modalStyles.container}>
      <View style={modalStyles.header}>
        <Text style={modalStyles.title}>{title}</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar" style={modalStyles.closeButton}>
          <Text style={modalStyles.close}>Cerrar</Text>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={modalStyles.body}>
        {children}
      </ScrollView>
      {footer && <View style={modalStyles.footer}>{footer}</View>}
    </View>
  </Modal>
);

const modalStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 64, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: colors.surface, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { flex: 1, marginRight: 12, color: colors.text, fontSize: 19, fontWeight: '800' },
  close: { color: colors.primaryDark, fontSize: 15, fontWeight: '700' },
  closeButton: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'flex-end' },
  body: { padding: 16, paddingBottom: 28, gap: 14 },
  footer: { padding: 14, borderTopWidth: 1, borderTopColor: '#e5e7eb', backgroundColor: colors.surface },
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
