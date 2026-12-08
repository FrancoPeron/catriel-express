// Pantalla de ingreso con Google (teléfono y web).
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from '../components/Typography';
import BrandLogo from '../public/logo.svg';
import { useAuth } from '../hooks/useAuth';
import { Button, colors, showAlert } from '../components/native';

const LoginPage = () => {
  const { login } = useAuth();
  const handleLogin = async () => {
    try {
      await login();
    } catch (error) {
      console.error('Error al iniciar sesión con Google:', error);
      showAlert(
        'Error de inicio de sesión',
        // En el teléfono el mensaje de Google ayuda (por ejemplo, falta Play Services); en la web no dice nada útil.
        Platform.OS !== 'web' && error instanceof Error ? error.message : 'No se pudo iniciar sesión. Verificá tu conexión e intentá nuevamente.',
      );
    }
  };

  return (
    <View style={loginStyles.page}>
      <View style={loginStyles.card}>
        <BrandLogo width={235} height={82} />
        <Text style={loginStyles.title}>Bienvenido a Catriel Express</Text>
        <Text style={loginStyles.subtitle}>Iniciá sesión para continuar</Text>
        <Button title="Ingresar con Google" icon="logo-google" textColor="#000000" variant="outline" onPress={() => void handleLogin()} />
      </View>
    </View>
  );
};

const loginStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: 22 },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: colors.surface, borderRadius: 22, padding: 28, alignItems: 'center', gap: 16, elevation: 4, shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  title: { textAlign: 'center', color: '#1f2937', fontSize: 27, fontWeight: '800' },
  subtitle: { marginBottom: 8, color: '#6b7280', fontSize: 16 },
});

export default LoginPage;
