import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { Dashboard } from './pages/Dashboard';
import { POSBilling } from './pages/POSBilling';
import { ProductsPage } from './pages/Products';
import { CategoriesPage } from './pages/Categories';
import { InventoryPage } from './pages/Inventory';
import { StockMovementsPage } from './pages/StockMovements';
import { PurchasesPage } from './pages/Purchases';
import { SuppliersPage } from './pages/Suppliers';
import { CustomersPage } from './pages/Customers';
import { SalesHistoryPage } from './pages/SalesHistory';
import { ExpensesPage } from './pages/Expenses';
import { CashManagementPage } from './pages/CashManagement';
import { ReportsPage } from './pages/Reports';
import { AuditLogsPage } from './pages/AuditLogs';
import { NotificationsPage } from './pages/Notifications';
import {
  SalesReturnsPage,
  PurchaseReturnsPage,
  ExpiryManagementPage,
  WastageManagementPage,
  EmployeesPage,
  AttendancePage,
  AccountsLedgerPage,
  StoreSettingsPage,
  UserManagementPage,
  BackupSyncPage,
} from './pages/SystemModules';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10000,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="pos" element={<POSBilling />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="stock-movements" element={<StockMovementsPage />} />
              <Route path="purchases" element={<PurchasesPage />} />
              <Route path="suppliers" element={<SuppliersPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="sales" element={<SalesHistoryPage />} />
              <Route path="sales-returns" element={<SalesReturnsPage />} />
              <Route path="purchase-returns" element={<PurchaseReturnsPage />} />
              <Route path="expiry" element={<ExpiryManagementPage />} />
              <Route path="wastage" element={<WastageManagementPage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="cash" element={<CashManagementPage />} />
              <Route path="employees" element={<EmployeesPage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="ledger" element={<AccountsLedgerPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<StoreSettingsPage />} />
              <Route path="users" element={<UserManagementPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="backup" element={<BackupSyncPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
