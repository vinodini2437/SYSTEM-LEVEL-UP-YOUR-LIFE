import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import NetworkBanner from './components/NetworkBanner';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { useNativeCapabilities } from './hooks/useNativeCapabilities';
import DungeonPage from './pages/DungeonPage';
import GuildPage from './pages/GuildPage';
import LoginPage from './pages/LoginPage';
import QuestsPage from './pages/QuestsPage';
import RegisterPage from './pages/RegisterPage';
import StatusPage from './pages/StatusPage';
import SystemPage from './pages/SystemPage';

function AppRoutes() {
  useNativeCapabilities();

  return (
    <>
      <NetworkBanner />
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/status" element={<StatusPage />} />
            <Route path="/quests" element={<QuestsPage />} />
            <Route path="/dungeon" element={<DungeonPage />} />
            <Route path="/guild" element={<GuildPage />} />
            <Route path="/system" element={<SystemPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/status" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
