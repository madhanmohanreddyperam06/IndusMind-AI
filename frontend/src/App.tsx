import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RolePortalRedirect from './components/RolePortalRedirect';
import WelcomeSplash from './components/WelcomeSplash';
import Layout from './layouts/Layout';
import Landing from './pages/Landing';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import ForgotPassword from './pages/ForgotPassword';
import InfoPage from './pages/InfoPage';
import Documents from './pages/Documents';
import DocumentDetails from './pages/DocumentDetails';
import Profile from './pages/Profile';
import KnowledgeGraph from './pages/KnowledgeGraph';
import KnowledgeCuration from './pages/KnowledgeCuration';
import SearchWorkbench from './pages/SearchWorkbench';
import AICopilot from './pages/AICopilot';
import Maintenance from './pages/Maintenance';
import Compliance from './pages/Compliance';
import Settings from './pages/Settings';
import RoleEcosystem from './pages/RoleEcosystem';
import Forbidden from './pages/Forbidden';
import AdminUsers from './pages/admin/Users';
import AdminRoles from './pages/admin/Roles';
import AdminPermissions from './pages/admin/Permissions';
import AdminAuditLogs from './pages/admin/AuditLogs';
import SuperAdminPortal from './pages/portals/SuperAdminPortal';
import AdminPortal from './pages/portals/AdminPortal';
import KnowledgeManagerPortal from './pages/portals/KnowledgeManagerPortal';
import AnalystPortal from './pages/portals/AnalystPortal';
import ContributorPortal from './pages/portals/ContributorPortal';
import ViewerPortal from './pages/portals/ViewerPortal';

function App() {
  return (
    <AuthProvider>
      <WelcomeSplash />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ForgotPassword />} />
          <Route path="/about" element={<InfoPage kind="about" />} />
          <Route path="/terms" element={<InfoPage kind="terms" />} />
          <Route path="/privacy" element={<InfoPage kind="privacy" />} />
          <Route
            path="/anti-discrimination"
            element={<InfoPage kind="anti-discrimination" />}
          />

          <Route path="/" element={<Layout />}>
            <Route
              path="dashboard"
              element={
                <ProtectedRoute>
                  <RolePortalRedirect />
                </ProtectedRoute>
              }
            />
            <Route
              path="portals"
              element={
                <ProtectedRoute>
                  <RoleEcosystem />
                </ProtectedRoute>
              }
            />
            <Route
              path="portal/super-admin"
              element={
                <ProtectedRoute role="Super Administrator">
                  <SuperAdminPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="portal/admin"
              element={
                <ProtectedRoute anyRole={['Administrator', 'Super Administrator']}>
                  <AdminPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="portal/knowledge-manager"
              element={
                <ProtectedRoute anyRole={['Knowledge Manager', 'Super Administrator']}>
                  <KnowledgeManagerPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="portal/analyst"
              element={
                <ProtectedRoute anyRole={['Analyst', 'Super Administrator']}>
                  <AnalystPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="portal/contributor"
              element={
                <ProtectedRoute anyRole={['Contributor', 'Super Administrator']}>
                  <ContributorPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="portal/viewer"
              element={
                <ProtectedRoute anyRole={['Viewer', 'Super Administrator']}>
                  <ViewerPortal />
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
              path="knowledge-curation"
              element={
                <ProtectedRoute
                  anyPermission={[
                    'extraction.view',
                    'extraction.edit',
                    'extraction.approve',
                    'graph.edit',
                  ]}
                >
                  <KnowledgeCuration />
                </ProtectedRoute>
              }
            />
            <Route
              path="search-workbench"
              element={
                <ProtectedRoute permission="search.semantic">
                  <SearchWorkbench />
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
