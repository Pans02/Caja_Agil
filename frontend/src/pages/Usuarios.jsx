import React, { useEffect, useState } from "react";
import client from "../api/client";
import { Plus, Edit2, Trash2, X, User, Shield, Phone, MapPin, Mail, Lock } from "lucide-react";

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalTipo, setModalTipo] = useState(null); // 'crear' | 'editar'
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const [formUsuario, setFormUsuario] = useState({
    usuario: '',
    contrasena: '',
    nombre: '',
    id_rol: '',
    telefono: '',
    direccion: '',
    activo: 1
  });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    setError(null);
    try {
      const [usuariosRes, rolesRes] = await Promise.all([
        client.get("/usuarios"),
        client.get("/usuarios/roles/listar")
      ]);
      
      const listaUsuarios = Array.isArray(usuariosRes.data) ? usuariosRes.data : usuariosRes.data.usuarios || [];
      const listaRoles = Array.isArray(rolesRes.data) ? rolesRes.data : rolesRes.data.roles || [];
      
      setUsuarios(listaUsuarios);
      setRoles(listaRoles);
    } catch (err) {
      setError(err?.response?.data?.error || "Error al cargar datos");
    } finally {
      setLoading(false);
    }
  }

  function abrirModal(tipo, usuario = null) {
    setModalTipo(tipo);
    setUsuarioSeleccionado(usuario);
    
    if (tipo === 'crear') {
      setFormUsuario({
        usuario: '',
        contrasena: '',
        nombre: '',
        id_rol: roles.length > 0 ? roles[0].id_rol : '',
        telefono: '',
        direccion: '',
        activo: 1
      });
    } else if (tipo === 'editar' && usuario) {
      setFormUsuario({
        usuario: usuario.usuario,
        contrasena: '', // No mostrar contraseña actual
        nombre: usuario.nombre,
        id_rol: usuario.id_rol,
        telefono: usuario.telefono || '',
        direccion: usuario.direccion || '',
        activo: usuario.activo
      });
    }
    
    setModalAbierto(true);
  }

  async function handleGuardar() {
    if (!formUsuario.nombre || !formUsuario.id_rol) {
      alert('Complete los campos obligatorios (nombre y rol)');
      return;
    }

    if (modalTipo === 'crear' && !formUsuario.usuario) {
      alert('El nombre de usuario es obligatorio');
      return;
    }

    if (modalTipo === 'crear' && !formUsuario.contrasena) {
      alert('La contraseña es obligatoria para usuarios nuevos');
      return;
    }

    try {
      setProcesando(true);

      if (modalTipo === 'crear') {
        await client.post('/usuarios', {
          usuario: formUsuario.usuario,
          contrasena: formUsuario.contrasena,
          nombre: formUsuario.nombre,
          id_rol: parseInt(formUsuario.id_rol),
          telefono: formUsuario.telefono || null,
          direccion: formUsuario.direccion || null
        });
        alert('✅ Usuario creado exitosamente');
      } else if (modalTipo === 'editar' && usuarioSeleccionado) {
        const payload = {
          nombre: formUsuario.nombre,
          id_rol: parseInt(formUsuario.id_rol),
          telefono: formUsuario.telefono || null,
          direccion: formUsuario.direccion || null,
          activo: formUsuario.activo
        };
        
        // Solo incluir nueva contraseña si se proporcionó
        if (formUsuario.contrasena && formUsuario.contrasena.trim() !== '') {
          payload.nueva_contrasena = formUsuario.contrasena;
        }

        await client.put(`/usuarios/${usuarioSeleccionado.id_usuario}`, payload);
        alert('✅ Usuario actualizado exitosamente');
      }

      setModalAbierto(false);
      await fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || 'Error al guardar usuario');
    } finally {
      setProcesando(false);
    }
  }

  async function handleEliminar(usuario) {
    if (usuario.id_usuario === 1) {
      alert('⚠️ No se puede eliminar al administrador principal');
      return;
    }

    if (!window.confirm(`¿Desactivar el usuario "${usuario.nombre}"?`)) return;

    try {
      await client.delete(`/usuarios/${usuario.id_usuario}`);
      alert('✅ Usuario desactivado correctamente');
      await fetchData();
    } catch (err) {
      alert(err?.response?.data?.error || 'Error al eliminar usuario');
    }
  }

  function getRolColor(nombreRol) {
    switch (nombreRol?.toLowerCase()) {
      case 'administrador':
        return 'bg-red-100 text-red-700 border-red-300';
      case 'cajero':
        return 'bg-blue-100 text-blue-700 border-blue-300';
      case 'bodeguero':
        return 'bg-green-100 text-green-700 border-green-300';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  }

  function getRolIcon(nombreRol) {
    switch (nombreRol?.toLowerCase()) {
      case 'administrador':
        return '👑';
      case 'cajero':
        return '💰';
      case 'bodeguero':
        return '📦';
      default:
        return '👤';
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="text-amber-900 text-lg">⏳ Cargando usuarios...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="text-red-600 text-lg">❌ Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-4xl font-bold text-amber-900">👥 Gestión de Usuarios</h1>
          <button
            onClick={() => abrirModal('crear')}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold shadow-lg"
          >
            <Plus size={20} />
            Nuevo Usuario
          </button>
        </div>

        {/* Estadísticas rápidas */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-4 rounded-lg shadow-md border-2 border-blue-200">
            <p className="text-sm text-gray-600">Total Usuarios</p>
            <p className="text-3xl font-bold text-blue-600">{usuarios.length}</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-md border-2 border-green-200">
            <p className="text-sm text-gray-600">Activos</p>
            <p className="text-3xl font-bold text-green-600">
              {usuarios.filter(u => u.activo === 1).length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-md border-2 border-red-200">
            <p className="text-sm text-gray-600">Administradores</p>
            <p className="text-3xl font-bold text-red-600">
              {usuarios.filter(u => u.nombre_rol === 'administrador').length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow-md border-2 border-purple-200">
            <p className="text-sm text-gray-600">Cajeros</p>
            <p className="text-3xl font-bold text-purple-600">
              {usuarios.filter(u => u.nombre_rol === 'cajero').length}
            </p>
          </div>
        </div>

        {/* Lista de usuarios */}
        <div className="grid gap-4">
          {usuarios.map((usuario) => (
            <div 
              key={usuario.id_usuario} 
              className={`bg-white rounded-lg shadow-md border-2 ${
                usuario.activo ? 'border-amber-200' : 'border-gray-300 opacity-60'
              } p-6 hover:shadow-lg transition`}
            >
              <div className="flex justify-between items-start gap-4 flex-wrap">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-3xl">{getRolIcon(usuario.nombre_rol)}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-bold text-amber-900">{usuario.nombre}</h3>
                        {!usuario.activo && (
                          <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded font-bold">
                            INACTIVO
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">@{usuario.usuario}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="flex items-center gap-2">
                      <Shield size={16} className="text-purple-600" />
                      <div>
                        <p className="text-xs text-gray-600">Rol</p>
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border-2 ${getRolColor(usuario.nombre_rol)}`}>
                          {usuario.nombre_rol?.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    {usuario.telefono && (
                      <div className="flex items-center gap-2">
                        <Phone size={16} className="text-green-600" />
                        <div>
                          <p className="text-xs text-gray-600">Teléfono</p>
                          <p className="font-semibold text-sm">{usuario.telefono}</p>
                        </div>
                      </div>
                    )}

                    {usuario.direccion && (
                      <div className="flex items-center gap-2">
                        <MapPin size={16} className="text-red-600" />
                        <div>
                          <p className="text-xs text-gray-600">Dirección</p>
                          <p className="font-semibold text-sm">{usuario.direccion}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <User size={16} className="text-blue-600" />
                      <div>
                        <p className="text-xs text-gray-600">Registro</p>
                        <p className="font-semibold text-sm">
                          {new Date(usuario.fecha_creacion).toLocaleDateString('es-CL')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => abrirModal('editar', usuario)}
                    className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition font-semibold text-sm flex items-center gap-2"
                  >
                    <Edit2 size={16} />
                    Editar
                  </button>
                  {usuario.id_usuario !== 1 && (
                    <button
                      onClick={() => handleEliminar(usuario)}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold text-sm flex items-center gap-2"
                    >
                      <Trash2 size={16} />
                      Desactivar
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal */}
      {modalAbierto && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full p-6 border-2 border-amber-300 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-amber-900">
                {modalTipo === 'crear' ? '➕ Nuevo Usuario' : '✏️ Editar Usuario'}
              </h2>
              <button
                onClick={() => setModalAbierto(false)}
                className="text-gray-600 hover:text-gray-900 transition"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              {modalTipo === 'crear' && (
                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-2">
                    Nombre de Usuario * (para login)
                  </label>
                  <input
                    type="text"
                    value={formUsuario.usuario}
                    onChange={(e) => setFormUsuario({...formUsuario, usuario: e.target.value})}
                    placeholder="Ej: jperez"
                    className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                  />
                </div>
              )}

              {modalTipo === 'editar' && (
                <div className="bg-gray-100 p-4 rounded border border-gray-300">
                  <p className="text-sm text-gray-600">Usuario (no editable)</p>
                  <p className="font-bold text-amber-900">@{formUsuario.usuario}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-amber-900 mb-2">
                  Contraseña {modalTipo === 'crear' ? '*' : '(dejar vacío para no cambiar)'}
                </label>
                <input
                  type="password"
                  value={formUsuario.contrasena}
                  onChange={(e) => setFormUsuario({...formUsuario, contrasena: e.target.value})}
                  placeholder={modalTipo === 'crear' ? 'Ingrese contraseña' : 'Nueva contraseña (opcional)'}
                  className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-amber-900 mb-2">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  value={formUsuario.nombre}
                  onChange={(e) => setFormUsuario({...formUsuario, nombre: e.target.value})}
                  placeholder="Ej: Juan Pérez López"
                  className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-amber-900 mb-2">
                  Rol *
                </label>
                <select
                  value={formUsuario.id_rol}
                  onChange={(e) => setFormUsuario({...formUsuario, id_rol: e.target.value})}
                  className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                >
                  <option value="">Seleccione un rol</option>
                  {roles.map((rol) => (
                    <option key={rol.id_rol} value={rol.id_rol}>
                      {rol.nombre_rol.charAt(0).toUpperCase() + rol.nombre_rol.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-amber-900 mb-2">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={formUsuario.telefono}
                    onChange={(e) => setFormUsuario({...formUsuario, telefono: e.target.value})}
                    placeholder="+56 9 1234 5678"
                    className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                  />
                </div>

                {modalTipo === 'editar' && (
                  <div>
                    <label className="block text-sm font-semibold text-amber-900 mb-2">
                      Estado
                    </label>
                    <select
                      value={formUsuario.activo}
                      onChange={(e) => setFormUsuario({...formUsuario, activo: parseInt(e.target.value)})}
                      className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                    >
                      <option value={1}>Activo</option>
                      <option value={0}>Inactivo</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold text-amber-900 mb-2">
                  Dirección
                </label>
                <input
                  type="text"
                  value={formUsuario.direccion}
                  onChange={(e) => setFormUsuario({...formUsuario, direccion: e.target.value})}
                  placeholder="Ej: Av. Principal 123, Santiago"
                  className="w-full px-4 py-3 border-2 border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-white"
                />
              </div>

              {modalTipo === 'crear' && (
                <div className="bg-blue-50 border-l-4 border-blue-600 p-4 rounded">
                  <p className="text-blue-800 text-sm">
                    💡 <strong>Importante:</strong> Guarda la contraseña en un lugar seguro. El usuario podrá cambiarla después.
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-6 border-t border-gray-200 mt-6">
              <button
                onClick={() => setModalAbierto(false)}
                className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleGuardar}
                disabled={procesando}
                className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold transition disabled:opacity-50"
              >
                {procesando ? '⏳ Guardando...' : '✅ Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}