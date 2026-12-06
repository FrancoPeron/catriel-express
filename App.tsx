import NetInfo from '@react-native-community/netinfo';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './components/Typography';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { fontAssets } from './components/Typography';
import BrandLogo from './public/logo.svg';
import { AuthProvider, useAuth } from './hooks/useAuth';
import DashboardPage from './pages/DashboardPage';
import EstadisticasPage from './pages/EstadisticasPage';
import LoginPage from './pages/LoginPage';
import { syncOfflineChanges } from './services/encomiendaService';
import { Avatar, Icon, IconName, LoadingView, colors, confirmAction, showAlert } from './components/native';

type Page = 'dashboard' | 'statistics';

const TabLabel = ({ icon, label, active }: { icon: IconName; label: string; active: boolean }) => (
  <View style={appStyles.tabContent}>
    <Icon name={icon} size={18} color={active ? colors.primaryDark : colors.muted} />
    <Text style={[appStyles.tabText, active && appStyles.activeTabText]}>{label}</Text>
  </View>
);

const AppContent = () => {
  const { user, userProfile, loading, isAdmin, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [hasOpenedStatistics, setHasOpenedStatistics] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const isSyncingRef = useRef(false);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compactHeader = width < 720;

  const sync = useCallback(async () => {
    if (!userProfile || isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncing(true);
    try {
      await syncOfflineChanges();
    } catch (error) {
      console.error('Error al sincronizar cambios offline:', error);
      showAlert('Error de sincronización', 'Hay cambios que no se pudieron sincronizar. Volvé a intentarlo cuando tengas conexión estable.');
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [userProfile]);

  useEffect(() => NetInfo.addEventListener(state => {
    const offline = !state.isConnected || state.isInternetReachable === false;
    setIsOffline(offline);
    if (!offline) void sync();
  }), [sync]);

  useEffect(() => {
    if (!loading && userProfile) void sync();
  }, [loading, userProfile, sync]);

  useEffect(() => {
    if (Platform.OS !== 'web' || __DEV__ || typeof navigator === 'undefined') return;
    const manifest = document.createElement('link');
    manifest.rel = 'manifest';
    manifest.href = '/manifest.json';
    document.head.appendChild(manifest);
    const themeColor = document.createElement('meta');
    themeColor.name = 'theme-color';
    themeColor.content = colors.primary;
    document.head.appendChild(themeColor);
    if (!('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.register('/sw.js').catch(error => {
      console.error('No se pudo registrar el modo sin conexión web:', error);
    });
  }, []);

  const handleLogout = async () => {
    if (!await confirmAction('Cerrar sesión', '¿Querés salir de Catriel Express?')) return;
    try {
      await logout();
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
      showAlert('Error', 'No se pudo cerrar la sesión. Intentá nuevamente.');
    }
  };

  const openStatistics = () => {
    setHasOpenedStatistics(true);
    setCurrentPage('statistics');
  };

  if (loading) return <LoadingView message="Preparando Catriel Express..." />;
  if (!userProfile) return <LoginPage />;

  return (
    <SafeAreaView style={appStyles.safeArea} edges={['left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      {/* La franja del notch/barra de estado se pinta del mismo blanco que el encabezado. */}
      <View style={{ height: insets.top, backgroundColor: colors.surface }} />
      {isOffline && (
        <View style={appStyles.offlineBanner}>
          <Icon name="cloud-offline-outline" size={16} color="#fff" />
          <Text style={appStyles.offlineText}>Sin conexión. Los cambios se guardarán y sincronizarán al reconectar.</Text>
        </View>
      )}
      <View style={appStyles.header}>
        <Pressable onPress={() => setCurrentPage('dashboard')} accessibilityRole="button" accessibilityLabel="Ir a encomiendas" style={appStyles.brand}>
          <BrandLogo width={132} height={48} />
        </Pressable>
        {!compactHeader && (
          <View style={appStyles.navigation}>
            <Pressable onPress={() => setCurrentPage('dashboard')} accessibilityRole="tab" accessibilityState={{ selected: currentPage === 'dashboard' }} style={[appStyles.tab, currentPage === 'dashboard' && appStyles.activeTab]}>
              <TabLabel icon="cube-outline" label="Encomiendas" active={currentPage === 'dashboard'} />
            </Pressable>
            {isAdmin && (
              <Pressable onPress={openStatistics} accessibilityRole="tab" accessibilityState={{ selected: currentPage === 'statistics' }} style={[appStyles.tab, currentPage === 'statistics' && appStyles.activeTab]}>
                <TabLabel icon="stats-chart-outline" label="Estadísticas" active={currentPage === 'statistics'} />
              </Pressable>
            )}
          </View>
        )}
        <Pressable onPress={() => setProfileOpen(true)} style={[appStyles.profileButton, compactHeader && appStyles.profileButtonCompact]} accessibilityRole="button" accessibilityLabel="Abrir perfil de usuario">
          <Avatar name={userProfile.displayName} photoURL={userProfile.photoURL} size={36} />
          {!compactHeader && (
            <View style={appStyles.profileCopy}>
              <Text style={appStyles.profileName} numberOfLines={1}>{userProfile.displayName}</Text>
              <Text style={appStyles.profileRole}>{userProfile.role}</Text>
            </View>
          )}
        </Pressable>
      </View>
      <View style={{ flex: 1, display: currentPage === 'dashboard' ? 'flex' : 'none' }}>
        <DashboardPage isSyncing={isSyncing} />
      </View>
      {isAdmin && hasOpenedStatistics && (
        <View style={{ flex: 1, display: currentPage === 'statistics' ? 'flex' : 'none' }}>
          <EstadisticasPage />
        </View>
      )}
      <Modal visible={profileOpen} transparent animationType="fade" onRequestClose={() => setProfileOpen(false)}>
        <Pressable style={appStyles.profileOverlay} onPress={() => setProfileOpen(false)}>
          <Pressable style={appStyles.profileDialog} onPress={event => event.stopPropagation()}>
            <View style={appStyles.profileDetails}>
              <Avatar name={userProfile.displayName} photoURL={userProfile.photoURL} size={68} />
              <Text style={appStyles.profileDialogName}>{userProfile.displayName}</Text>
              <Text style={appStyles.profileDialogEmail}>{userProfile.email || user?.email}</Text>
              <Text style={appStyles.profileDialogRole}>{userProfile.role}</Text>
            </View>
            {/* En el celular no hay pestañas: desde acá se pasa de una sección a la otra. */}
            {isAdmin && (currentPage === 'statistics' ? (
              <Pressable
                onPress={() => { setCurrentPage('dashboard'); setProfileOpen(false); }}
                style={appStyles.profileAction}
              >
                <Icon name="cube-outline" size={20} color={colors.text} />
                <Text style={appStyles.profileActionText}>Encomiendas</Text>
                <Icon name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => { openStatistics(); setProfileOpen(false); }}
                style={appStyles.profileAction}
              >
                <Icon name="stats-chart-outline" size={20} color={colors.text} />
                <Text style={appStyles.profileActionText}>Estadísticas y administración</Text>
                <Icon name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            ))}
            <Pressable onPress={() => void handleLogout()} style={appStyles.profileAction}>
              <Icon name="log-out-outline" size={20} color={colors.red} />
              <Text style={[appStyles.profileActionText, { color: colors.red }]}>Cerrar sesión</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const App = () => {
  // Si la fuente no carga (por ejemplo, sin conexión la primera vez), la app sigue con la fuente del sistema.
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  if (!fontsLoaded && !fontError) return <LoadingView message="Cargando..." />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </SafeAreaProvider>
  );
};

const appStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 68, paddingHorizontal: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', gap: 20 },
  brand: { width: 148, height: 60, alignItems: 'center', justifyContent: 'center' },
  navigation: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tab: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  tabContent: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  activeTab: { backgroundColor: colors.primaryLight },
  tabText: { color: colors.muted, fontWeight: '600', fontSize: 14 },
  activeTabText: { color: colors.primaryDark },
  profileButton: { marginLeft: 'auto', maxWidth: 220, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 10, paddingLeft: 4, borderRadius: 24, backgroundColor: '#f1f5f9' },
  // En el celular solo se ve la foto: el botón es un círculo con la foto centrada.
  profileButtonCompact: { width: 48, height: 48, paddingLeft: 0, paddingRight: 0, justifyContent: 'center' },
  profileCopy: { maxWidth: 150 },
  profileName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  profileRole: { color: colors.muted, fontSize: 12 },
  profileOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(15, 23, 42, 0.35)' },
  profileDialog: { width: '100%', maxWidth: 360, borderRadius: 18, padding: 20, backgroundColor: colors.surface, gap: 6, elevation: 8, shadowColor: '#0f172a', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  profileDetails: { alignItems: 'center', paddingVertical: 12, gap: 6 },
  profileDialogName: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  profileDialogEmail: { color: colors.muted, fontSize: 14 },
  profileDialogRole: { color: colors.primaryDark, backgroundColor: colors.primaryLight, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden', fontSize: 12, fontWeight: '700', marginTop: 2 },
  profileAction: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  profileActionText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  offlineBanner: { backgroundColor: '#dc2626', padding: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  offlineText: { color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center' },
});

export default App;
