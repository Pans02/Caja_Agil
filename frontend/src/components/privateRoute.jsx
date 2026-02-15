import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import useAuth from "../store/authStore";

export default function PrivateRoute({ redirectTo = "/login" }) {
  const token = useAuth((s) => s.token);
  if (!token) return <Navigate to={redirectTo} replace />;
  return <Outlet />;
}