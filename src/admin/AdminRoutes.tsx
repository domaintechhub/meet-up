import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { AdminRoute } from './components/AdminRoute';
import { AuditLogPage } from './pages/AuditLogPage';
import { MediaPage } from './pages/MediaPage';
import { NeighborsPage } from './pages/NeighborsPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { RequestsPage } from './pages/RequestsPage';
import { RsvpsPage } from './pages/RsvpsPage';
import { TablesPage } from './pages/TablesPage';
import { UsersPage } from './pages/UsersPage';

interface AdminRoutesProps {
  onNotify: (message: string, variant?: 'success' | 'info') => void;
}

export const AdminRoutes: React.FC<AdminRoutesProps> = ({ onNotify }) => {
  return (
    <AdminRoute onNotify={onNotify}>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="neighbors" element={<NeighborsPage />} />
          <Route path="tables" element={<TablesPage />} />
          <Route path="requests" element={<RequestsPage />} />
          <Route path="rsvps" element={<RsvpsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="audit-log" element={<AuditLogPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </AdminRoute>
  );
};

export default AdminRoutes;
