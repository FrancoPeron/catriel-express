import NetInfo from '@react-native-community/netinfo';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import BrandLogo from './public/logo.svg';
import { AuthProvider, useAuth } from './hooks/useAuth';
import DashboardPage from './pages/DashboardPage';
import EstadisticasPage from './pages/EstadisticasPage';
import LoginPage from './pages/LoginPage';
import { syncOfflineChanges } from './services/encomiendaService';
import { LoadingView, colors, confirmAction, showAlert } from './components/native';

type Page = 'dashboard' | 'statistics';

const AppContent = () => {
  const { user, userProfile, loading, isAdmin, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [hasOpenedStatistics, setHasOpenedStatistics] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const isSyncingRef = useRef(false);
  const { width } = useWindowDimensions();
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
    <SafeAreaView style={appStyles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      {isOffline && (
        <View style={appStyles.offlineBanner}>
          <Text style={appStyles.offlineText}>Sin conexión. Los cambios se guardarán y sincronizarán al reconectar.</Text>
        </View>
      )}
      <View style={appStyles.header}>
        <Pressable onPress={() => setCurrentPage('dashboard')} accessibilityRole="button" accessibilityLabel="Ir a encomiendas" style={appStyles.brand}>
          <BrandLogo width={132} height={48} />
        </Pressable>
        {!compactHeader && (
          <View style={appStyles.navigation}>
            <Pressable onPress={() => setCurrentPage('dashboard')} style={[appStyles.tab, currentPage === 'dashboard' && appStyles.activeTab]}>
              <Text style={[appStyles.tabText, currentPage === 'dashboard' && appStyles.activeTabText]}>Encomiendas</Text>
            </Pressable>
            {isAdmin && (
              <Pressable onPress={openStatistics} style={[appStyles.tab, currentPage === 'statistics' && appStyles.activeTab]}>
                <Text style={[appStyles.tabText, currentPage === 'statistics' && appStyles.activeTabText]}>Estadísticas</Text>
              </Pressable>
            )}
          </View>
        )}
        <Pressable onPress={() => setProfileOpen(true)} style={appStyles.profileButton} accessibilityRole="button" accessibilityLabel="Abrir perfil de usuario">
          {userProfile.photoURL
            ? <Image source={{ uri: userProfile.photoURL }} style={appStyles.avatar} />
            : <View style={appStyles.avatarFallback}><Text style={appStyles.avatarInitial}>{userProfile.displayName.slice(0, 1).toUpperCase()}</Text></View>}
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
              {userProfile.photoURL
                ? <Image source={{ uri: userProfile.photoURL }} style={appStyles.profileAvatar} />
                : <View style={[appStyles.avatarFallback, appStyles.profileAvatar]}><Text style={appStyles.avatarInitial}>{userProfile.displayName.slice(0, 1).toUpperCase()}</Text></View>}
              <Text style={appStyles.profileDialogName}>{userProfile.displayName}</Text>
              <Text style={appStyles.profileDialogEmail}>{userProfile.email || user?.email}</Text>
              <Text style={appStyles.profileDialogRole}>{userProfile.role}</Text>
            </View>
            {isAdmin && (
              <Pressable
                onPress={() => { openStatistics(); setProfileOpen(false); }}
                style={appStyles.profileAction}
              >
                <Text style={appStyles.profileActionText}>Abrir estadísticas y administración</Text>
              </Pressable>
            )}
            <Pressable onPress={() => void handleLogout()} style={appStyles.profileAction}>
              <Text style={[appStyles.profileActionText, { color: colors.red }]}>Cerrar sesión</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const App = () => (
  <SafeAreaProvider>
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  </SafeAreaProvider>
);

const appStyles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 68, paddingHorizontal: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', gap: 20 },
  brand: { width: 148, height: 60, alignItems: 'center', justifyContent: 'center' },
  navigation: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tab: { paddingHorizontal: 14, paddingVertical: 11, borderRadius: 7 },
  activeTab: { backgroundColor: colors.primaryLight },
  tabText: { color: colors.muted, fontWeight: '600', fontSize: 14 },
  activeTabText: { color: colors.primaryDark },
  profileButton: { maxWidth: 220, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 10, paddingLeft: 4, borderRadius: 24, backgroundColor: '#f1f5f9' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryLight },
  avatarFallback: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: colors.primaryDark, fontWeight: '800', fontSize: 16 },
  profileCopy: { maxWidth: 150 },
  profileName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  profileRole: { color: colors.muted, fontSize: 12 },
  profileOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(15, 23, 42, 0.35)' },
  profileDialog: { width: '100%', maxWidth: 360, borderRadius: 18, padding: 20, backgroundColor: colors.surface, gap: 6, elevation: 8, shadowColor: '#0f172a', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  profileDetails: { alignItems: 'center', paddingVertical: 12, gap: 6 },
  profileAvatar: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  profileDialogName: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  profileDialogEmail: { color: colors.muted, fontSize: 14 },
  profileDialogRole: { color: colors.primaryDark, backgroundColor: colors.primaryLight, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden', fontSize: 12, fontWeight: '700', marginTop: 2 },
  profileAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  profileActionText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  offlineBanner: { backgroundColor: '#dc2626', padding: 8 },
  offlineText: { color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center' },
});

export default App;
