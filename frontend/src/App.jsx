import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import client from './api/client';

// Componentes
import Sidebar from './components/Sidebar';
import PrivateRoute from './components/privateRoute';

// Páginas públicas
import Login from './pages/Login';

// Páginas privadas
import AdminDashboard from './pages/AdminDashboard';
import Caja from './pages/Caja';
import Cajas from './pages/Cajas';
import Productos from './pages/Productos';
import Inventario from './pages/Inventario';
import InventarioBodega from './pages/InventarioBodega';
import Reportes from './pages/Reportes';
import Usuarios from './pages/Usuarios';

function ProtectedRoute({ children, requiredRoles = [] }) {
  const token = useAuthStore((state) => state.token);
  const rol = useAuthStore((state) => state.rol);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRoles.length > 0 && !requiredRoles.includes(rol)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default function App() {
  const token = useAuthStore((state) => state.token);
  const setAuth = useAuthStore((state) => state.setAuth);
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    // Verificar token al cargar la aplicación
    const verificarToken = async () => {
      if (token) {
        try {
          const response = await client.get('/auth/verificar');
          if (response.data.exito && response.data.usuario) {
            setAuth(
              response.data.usuario.usuario,
              token,
              response.data.usuario.nombre_rol
            );
          }
        } catch (error) {
          console.log('Token inválido, redirigiendo al login');
          logout();
        }
      }
    };

    verificarToken();
  }, [token, setAuth, logout]);

  if (!token) {
    return (
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    );
  }

  return (
    <Router>
      <div className="flex h-screen bg-gray-100">
        {/* Sidebar */}
        <Sidebar />

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <Routes>
            {/* Admin Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute requiredRoles={['administrador']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventario"
              element={
                <ProtectedRoute requiredRoles={['administrador']}>
                  <Inventario />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cajas"
              element={
                <ProtectedRoute requiredRoles={['administrador']}>
                  <Cajas />
                </ProtectedRoute>
              }
            />
            <Route
              path="/usuarios"
              element={
                <ProtectedRoute requiredRoles={['administrador']}>
                  <Usuarios />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reportes"
              element={
                <ProtectedRoute requiredRoles={['administrador']}>
                  <Reportes />
                </ProtectedRoute>
              }
            />

            {/* Cajero Routes */}
            <Route
              path="/caja"
              element={
                <ProtectedRoute requiredRoles={['cajero', 'administrador']}>
                  <Caja />
                </ProtectedRoute>
              }
            />

            {/* Bodeguero Routes */}
            <Route
              path="/inventario-bodega"
              element={
                <ProtectedRoute requiredRoles={['bodeguero']}>
                  <InventarioBodega />
                </ProtectedRoute>
              }
            />

            {/* Productos (visible para todos los roles autenticados) */}
            <Route
              path="/productos"
              element={
                <ProtectedRoute requiredRoles={['administrador', 'cajero', 'bodeguero']}>
                  <Productos />
                </ProtectedRoute>
              }
            />

            {/* Redirect */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}