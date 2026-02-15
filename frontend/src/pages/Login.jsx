import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import axios from 'axios';
import { LogIn, User, Lock } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);

    try {
      const response = await axios.post('http://localhost:3000/api/auth/login', {
        usuario,
        contrasena,
      });

      if (response.data.exito) {
        const { token, usuario: usuarioData } = response.data;
        setAuth(usuarioData.usuario, token, usuarioData.nombre_rol);
        navigate('/dashboard');
      } else {
        setError(response.data.error || 'Error en el login');
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'Error al conectarse con el servidor');
      console.error('Error login:', err);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="bg-white rounded-xl shadow-2xl border-2 border-amber-300 p-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="text-5xl mb-3">🛒</div>
            <h1 className="text-3xl font-bold text-amber-900">Caja Ágil</h1>
            <p className="text-sm text-gray-600 mt-1">Sistema de Punto de Venta</p>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-100 border-l-4 border-red-600 rounded text-red-800 text-sm">
                ❌ {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-amber-900 mb-2">
                Usuario
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3 text-gray-400" size={20} />
                <input
                  type="text"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  placeholder="admin"
                  className="w-full pl-10 pr-4 py-2 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                  required
                  disabled={cargando}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-amber-900 mb-2">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 text-gray-400" size={20} />
                <input
                  type="password"
                  value={contrasena}
                  onChange={(e) => setContrasena(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                  required
                  disabled={cargando}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="w-full bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 disabled:opacity-50 text-white font-bold py-3 rounded-lg transition flex items-center justify-center gap-2"
            >
              <LogIn size={20} />
              {cargando ? 'Autenticando...' : 'Ingresar'}
            </button>
          </form>

          {/* Footer Info */}
          <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-xs text-blue-800">
              <strong>💡 Credenciales de prueba:</strong>
              <br />
              <strong>Admin:</strong> admin / admin123
              <br />
              <strong>Cajero:</strong> cajero1 / cajero123
              <br />
              <strong>Bodeguero:</strong> bodeguero1 / bodeguero123
            </p>
          </div>
        </div>

        {/* Version Info */}
        <div className="text-center mt-6 text-sm text-gray-600">
          <p>Caja Ágil v1.0.0</p>
          <p>© 2026 Todos los derechos reservados</p>
        </div>
      </div>
    </div>
  );
}