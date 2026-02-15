import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import {
  Menu,
  X,
  Home,
  ShoppingCart,
  Box,
  Warehouse,
  Users,
  DollarSign,
  LogOut,
} from "lucide-react";

export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const { usuario, rol, logout } = useAuthStore((s) => ({
    usuario: s.usuario || "",
    rol: s.rol || "",
    logout: s.logout,
  }));
  const navigate = useNavigate();

  const handleLogout = () => {
    if (window.confirm("¿Estás seguro de que deseas cerrar sesión?")) {
      logout();
      navigate("/login");
    }
  };

  // Menús por rol
  const menus = {
    administrador: [
      { to: "/dashboard", label: "Dashboard", icon: Home },
      { to: "/caja", label: "Punto de Venta", icon: ShoppingCart },
      { to: "/cajas", label: "Cajas", icon: DollarSign },
      { to: "/productos", label: "Productos", icon: Box },
      { to: "/inventario", label: "Inventario", icon: Warehouse },
      { to: "/usuarios", label: "Usuarios", icon: Users },
    ],
    cajero: [
      { to: "/caja", label: "Punto de Venta", icon: ShoppingCart },
      { to: "/productos", label: "Productos", icon: Box },
    ],
    bodeguero: [
      { to: "/inventario-bodega", label: "Inventario", icon: Warehouse },
      { to: "/productos", label: "Productos", icon: Box },
    ],
  };

  const menu = menus[rol] || [];

  const getRolBadgeColor = (userRol) => {
    if (!userRol) return "bg-gray-100 text-gray-800";
    
    switch (userRol.toLowerCase()) {
      case "administrador":
        return "bg-red-100 text-red-800";
      case "cajero":
        return "bg-blue-100 text-blue-800";
      case "bodeguero":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getRolIcon = (userRol) => {
    if (!userRol) return "👤";
    
    switch (userRol.toLowerCase()) {
      case "administrador":
        return "👑";
      case "cajero":
        return "💰";
      case "bodeguero":
        return "📦";
      default:
        return "👤";
    }
  };

  const handleNavigate = (to) => {
    navigate(to);
    setIsOpen(false);
  };

  return (
    <>
      {/* Botón hamburguesa móvil */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed top-4 left-4 z-50 md:hidden bg-amber-600 text-white p-2 rounded-lg hover:bg-amber-700 transition"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Sidebar */}
      <div
        className={`fixed md:relative w-64 h-screen bg-gradient-to-b from-amber-900 to-amber-800 text-white transition-transform duration-300 transform z-40 ${
          isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Header */}
        <div className="p-6 border-b border-amber-700">
          <div className="flex items-center gap-2 mb-4">
            <div className="text-3xl">🛒</div>
            <div>
              <h1 className="text-xl font-bold">Caja Ágil</h1>
              <p className="text-xs text-amber-100">Sistema de ventas</p>
            </div>
          </div>
        </div>

        {/* User Info */}
        {usuario && rol ? (
          <div className="p-4 bg-amber-700 border-b border-amber-600 m-4 rounded-lg">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-2xl">{getRolIcon(rol)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{usuario}</p>
                <p className="text-xs text-amber-100 truncate">{rol}</p>
              </div>
            </div>
            <span className={`inline-block px-2 py-1 text-xs font-bold rounded ${getRolBadgeColor(rol)}`}>
              {rol ? rol.toUpperCase() : "SIN ROL"}
            </span>
          </div>
        ) : null}

        {/* Menu */}
        <nav className="flex-1 px-4 py-6">
          <div className="space-y-2">
            {menu.map((item) => (
              <button
                key={item.to}
                onClick={() => handleNavigate(item.to)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-amber-700 transition text-sm font-semibold text-left hover:text-white"
              >
                <item.icon size={20} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-amber-700">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-red-600 hover:bg-red-700 transition text-sm font-bold text-white"
          >
            <LogOut size={20} />
            <span>Cerrar Sesión</span>
          </button>
          <p className="text-xs text-amber-100 mt-4 text-center">
            © 2026 Caja Ágil
          </p>
        </div>
      </div>

      {/* Overlay móvil */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}