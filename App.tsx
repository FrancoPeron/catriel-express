import NetInfo from '@react-native-community/netinfo';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './components/Typography';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import Feather from '@expo/vector-icons/Feather';
import { fontAssets } from './components/Typography';
import BrandLogo from './public/logo.svg';
import { AuthProvider, useAuth } from './hooks/useAuth';
import DashboardPage, { DashboardHandle } from './pages/DashboardPage';
import EstadisticasPage from './pages/EstadisticasPage';
import EmpleadosPage from './pages/EmpleadosPage';
import LoginPage from './pages/LoginPage';
import { forgetEncomiendasByDateRange, syncOfflineChanges } from './services/encomiendaService';
import { emulatorHost } from './emulatorConfig';
import { Avatar, Icon, IconName, LoadingView, colors, confirmAction, showAlert } from './components/native';

type Page = 'dashboard' | 'statistics' | 'employees';

const PAGES: { key: Page; icon: IconName; label: string; adminOnly: boolean }[] = [
  { key: 'dashboard', icon: 'cube-outline', label: 'Encomiendas', adminOnly: false },
  { key: 'statistics', icon: 'stats-chart-outline', label: 'Estadísticas', adminOnly: true },
  { key: 'employees', icon: 'people-outline', label: 'Empleados', adminOnly: true },
];

const TabLabel = ({ icon, label, active }: { icon: IconName; label: string; active: boolean }) => (
  <View style={appStyles.tabContent}>
    <Icon name={icon} size={18} color={active ? colors.primaryDark : colors.muted} />
    <Text style={[appStyles.tabText, active && appStyles.activeTabText]}>{label}</Text>
  </View>
);

const BottomTab = ({ icon, iconSize = 22, label, active, onPress, children }: { icon?: IconName; iconSize?: number; label: string; active: boolean; onPress: () => void; children?: React.ReactNode }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="tab"
    accessibilityState={{ selected: active }}
    accessibilityLabel={label}
    style={appStyles.bottomTab}
  >
    {({ pressed }) => (
      <>
        <View style={[appStyles.bottomIndicator, active && appStyles.bottomIndicatorActive, pressed && appStyles.bottomIndicatorPressed]}>
          {children ?? <Icon name={icon!} size={iconSize} color={active ? colors.primaryDark : colors.muted} />}
        </View>
        <Text style={[appStyles.bottomTabText, active && appStyles.bottomTabTextActive]}>{label}</Text>
      </>
    )}
  </Pressable>
);

const AppContent = () => {
  const { user, userProfile, loading, isAdmin, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  // Las secciones de administración se montan recién la primera vez que se abren.
  const [openedPages, setOpenedPages] = useState<Page[]>(['dashboard']);
  const [isOffline, setIsOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const isSyncingRef = useRef(false);
  const dashboardRef = useRef<DashboardHandle>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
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

  // Con el teclado abierto la barra inferior se oculta para no tapar el contenido.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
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

  // Tocar la sección en la que ya se está la recarga: se vuelve a montar y lee los datos de nuevo.
  const [reloads, setReloads] = useState<Record<Page, number>>({ dashboard: 0, statistics: 0, employees: 0 });
  const openPage = (page: Page) => {
    if (page === currentPage && page !== 'dashboard') {
      forgetEncomiendasByDateRange();
      setReloads(current => ({ ...current, [page]: current[page] + 1 }));
    }
    setOpenedPages(pages => (pages.includes(page) ? pages : [...pages, page]));
    setCurrentPage(page);
  };
  const visiblePages = PAGES.filter(page => isAdmin || !page.adminOnly);

  // Acciones de la barra inferior: si se está en otra sección, primero se vuelve a encomiendas.
  const goHome = () => {
    if (currentPage === 'dashboard') dashboardRef.current?.scrollToTop();
    else openPage('dashboard');
  };
  const runOnDashboard = (action: (dashboard: DashboardHandle) => void) => {
    openPage('dashboard');
    requestAnimationFrame(() => { if (dashboardRef.current) action(dashboardRef.current); });
  };

  if (loading) return <LoadingView message="Preparando Catriel Express..." />;
  if (!userProfile) return <LoginPage />;

  return (
    <SafeAreaView style={appStyles.safeArea} edges={compactHeader ? ['left', 'right'] : ['left', 'right', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      {/* La franja del notch/barra de estado se pinta del mismo blanco que el encabezado. */}
      <View style={{ height: insets.top, backgroundColor: colors.surface }} />
      {!!emulatorHost && (
        <View style={appStyles.emulatorBanner}>
          <Icon name="flask-outline" size={16} color="#141414" />
          <Text style={appStyles.emulatorText}>Datos de prueba (emulador). Nada de esto toca la base real.</Text>
        </View>
      )}
      {isOffline && (
        <View style={appStyles.offlineBanner}>
          <Icon name="cloud-offline-outline" size={16} color="#fff" />
          <Text style={appStyles.offlineText}>Sin conexión. Los cambios se guardarán y sincronizarán al reconectar.</Text>
        </View>
      )}
      <View style={[appStyles.header, compactHeader && appStyles.headerCompact]}>
        <Pressable onPress={() => openPage('dashboard')} accessibilityRole="button" accessibilityLabel="Ir a encomiendas" style={appStyles.brand}>
          <BrandLogo width={132} height={48} />
        </Pressable>
        {!compactHeader && (
          <View style={appStyles.navigation}>
            {visiblePages.map(page => (
              <Pressable key={page.key} onPress={() => openPage(page.key)} accessibilityRole="tab" accessibilityState={{ selected: currentPage === page.key }} style={[appStyles.tab, currentPage === page.key && appStyles.activeTab]}>
                <TabLabel icon={page.icon} label={page.label} active={currentPage === page.key} />
              </Pressable>
            ))}
          </View>
        )}
        {/* En el celular el perfil está en la barra inferior. */}
        {!compactHeader && (
          <Pressable onPress={() => setProfileOpen(true)} style={appStyles.profileButton} accessibilityRole="button" accessibilityLabel="Abrir perfil de usuario">
            <Avatar name={userProfile.displayName} photoURL={userProfile.photoURL} size={36} />
            <View style={appStyles.profileCopy}>
              <Text style={appStyles.profileName} numberOfLines={1}>{userProfile.displayName}</Text>
              <Text style={appStyles.profileRole}>{userProfile.role}</Text>
            </View>
          </Pressable>
        )}
      </View>
      <View style={{ flex: 1, display: currentPage === 'dashboard' ? 'flex' : 'none' }}>
        <DashboardPage ref={dashboardRef} isSyncing={isSyncing} hasBottomNav={compactHeader} />
      </View>
      {isAdmin && openedPages.includes('statistics') && (
        <View style={{ flex: 1, display: currentPage === 'statistics' ? 'flex' : 'none' }}>
          <EstadisticasPage key={reloads.statistics} />
        </View>
      )}
      {isAdmin && openedPages.includes('employees') && (
        <View style={{ flex: 1, display: currentPage === 'employees' ? 'flex' : 'none' }}>
          <EmpleadosPage key={reloads.employees} />
        </View>
      )}
      {compactHeader && !keyboardOpen && (
        <View style={[appStyles.bottomDock, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <View style={appStyles.bottomBar} accessibilityRole="tablist">
          {/* Casa de trazo fino (Feather), más minimalista que la de Ionicons. */}
          <BottomTab label="Inicio" active={currentPage === 'dashboard' && !profileOpen} onPress={goHome}>
            <Feather name="home" size={21} color={currentPage === 'dashboard' && !profileOpen ? colors.primaryDark : colors.muted} />
          </BottomTab>
          <BottomTab icon="search" label="Buscar" active={false} onPress={() => runOnDashboard(dashboard => dashboard.focusSearch())} />
          <BottomTab icon="add" iconSize={30} label="Nueva" active={false} onPress={() => runOnDashboard(dashboard => dashboard.openNew())} />
          <BottomTab label="Perfil" active={currentPage !== 'dashboard' || profileOpen} onPress={() => setProfileOpen(true)}>
            <View style={[appStyles.bottomAvatar, (currentPage !== 'dashboard' || profileOpen) && appStyles.bottomAvatarActive]}>
              <Avatar name={userProfile.displayName} photoURL={userProfile.photoURL} size={22} />
            </View>
          </BottomTab>
        </View>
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
            {/* En el celular no hay pestañas: desde acá se va a Estadísticas y Empleados (Encomiendas ya está en Inicio). */}
            {isAdmin && visiblePages.filter(page => page.key !== 'dashboard').map(page => (
              <Pressable
                key={page.key}
                onPress={() => { openPage(page.key); setProfileOpen(false); }}
                style={appStyles.profileAction}
              >
                <Icon name={page.icon} size={20} color={colors.text} />
                <Text style={appStyles.profileActionText}>{page.label}</Text>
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
  headerCompact: { minHeight: 60, justifyContent: 'center' },
  // Barra inferior flotante: una cápsula blanca con sombra, separada de los bordes.
  bottomDock: { paddingHorizontal: 14, paddingTop: 8, backgroundColor: colors.background },
  bottomBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 26, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#eef2f6', elevation: 10, shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  bottomTab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  bottomIndicator: { width: 58, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  bottomIndicatorActive: { backgroundColor: colors.primaryLight },
  bottomIndicatorPressed: { backgroundColor: '#f1f5f9', transform: [{ scale: 0.94 }] },
  bottomTabText: { color: colors.muted, fontSize: 11, fontWeight: '600', letterSpacing: 0.2 },
  bottomTabTextActive: { color: colors.primaryDark, fontWeight: '800' },
  bottomAvatar: { padding: 1.5, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  bottomAvatarActive: { borderColor: colors.primary },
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
  emulatorBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#fde68a' },
  emulatorText: { color: '#141414', fontSize: 13, fontWeight: '700' },
  offlineBanner: { backgroundColor: '#dc2626', padding: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  offlineText: { color: '#fff', fontSize: 12, fontWeight: '600', textAlign: 'center' },
});

export default App;
