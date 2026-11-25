import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './layouts/Layout';
import Landing from './pages/Landing';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import DocumentDetails from './pages/DocumentDetails';
import Profile from './pages/Profile';
import KnowledgeGraph from './pages/KnowledgeGraph';
import AICopilot from './pages/AICopilot';
import Maintenance from './pages/Maintenance';
import Compliance from './pages/Compliance';
import Settings from './pages/Settings';
import Forbidden from './pages/Forbidden';
import AdminUsers from './pages/admin/Users';
import AdminRoles from './pages/admin/Roles';
import AdminPermissions from './pages/admin/Permissions';
import AdminAuditLogs from './pages/admin/AuditLogs';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />

          <Route path="/" element={<Layout />}>
            <Route
              path="dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="documents"
              element={
                <ProtectedRoute permission="document.view">
                  <Documents />
                </ProtectedRoute>
              }
            />
            <Route
              path="documents/:documentId"
              element={
                <ProtectedRoute permission="document.view">
                  <DocumentDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="knowledge-graph"
              element={
                <ProtectedRoute permission="graph.view">
                  <KnowledgeGraph />
                </ProtectedRoute>
              }
            />
            <Route
              path="ai-copilot"
              element={
                <ProtectedRoute permission="ai.chat">
                  <AICopilot />
                </ProtectedRoute>
              }
            />
            <Route
              path="maintenance"
              element={
                <ProtectedRoute permission="analytics.view">
                  <Maintenance />
                </ProtectedRoute>
              }
            />
            <Route
              path="compliance"
              element={
                <ProtectedRoute permission="analytics.view">
                  <Compliance />
                </ProtectedRoute>
              }
            />
            <Route
              path="settings"
              element={
                <ProtectedRoute permission="settings.view">
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="profile"
              element={
                <ProtectedRoute permission="profile.view">
                  <Profile />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="admin/users"
              element={
                <ProtectedRoute permission="user.view">
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/roles"
              element={
                <ProtectedRoute permission="role.view">
                  <AdminRoles />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/permissions"
              element={
                <ProtectedRoute permission="permission.view">
                  <AdminPermissions />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/audit-logs"
              element={
                <ProtectedRoute permission="audit.view">
                  <AdminAuditLogs />
                </ProtectedRoute>
              }
            />

            <Route path="forbidden" element={<Forbidden />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
