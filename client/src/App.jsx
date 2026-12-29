import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import QuestsPage from './pages/QuestsPage';
import RegisterPage from './pages/RegisterPage';
import StatusPage from './pages/StatusPage';
import SystemPage from './pages/SystemPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/status" element={<StatusPage />} />
              <Route path="/quests" element={<QuestsPage />} />
              <Route path="/system" element={<SystemPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/status" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
