import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster, ToastProvider } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { DataProvider } from "@/context/DataContext";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Clientes from "@/pages/Clientes";
import ClienteDetalhe from "@/pages/ClienteDetalhe";
import Mensalidades from "@/pages/Mensalidades";
import Recebedores from "@/pages/Recebedores";
import Relatorios from "@/pages/Relatorios";
import Importacao from "@/pages/Importacao";
import Auditoria from "@/pages/Auditoria";
import Usuarios from "@/pages/Usuarios";

function Protected({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user === null) {
    return (
      <div className="min-h-screen bg-slate-950 grid place-items-center text-slate-400 font-medium">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Carregando painel…</p>
        </div>
      </div>
    );
  }
  if (user === false) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function MasterOnly({ children }: { children: React.ReactNode }) {
  const { isMaster } = useAuth();
  if (!isMaster) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/clientes" element={<Clientes />} />
        <Route path="/clientes/:id" element={<ClienteDetalhe />} />
        <Route path="/mensalidades" element={<Mensalidades />} />
        <Route path="/recebedores" element={<MasterOnly><Recebedores /></MasterOnly>} />
        <Route path="/relatorios" element={<Relatorios />} />
        <Route path="/importacao" element={<MasterOnly><Importacao /></MasterOnly>} />
        <Route path="/auditoria" element={<MasterOnly><Auditoria /></MasterOnly>} />
        <Route path="/usuarios" element={<MasterOnly><Usuarios /></MasterOnly>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <div className="App">
      <ToastProvider>
        <AuthProvider>
          <DataProvider>
            <BrowserRouter>
              <AppRoutes />
              <Toaster richColors position="top-right" />
            </BrowserRouter>
          </DataProvider>
        </AuthProvider>
      </ToastProvider>
    </div>
  );
}
