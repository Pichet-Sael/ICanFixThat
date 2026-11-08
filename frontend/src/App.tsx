import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import RequestForm from './pages/liff/RequestForm';
import RequestTracking from './pages/liff/RequestTracking';
import Overview from './pages/Overview';
import Dashboard from './pages/Dashboard';
import Requests from './pages/Requests';
import RequestDetail from './pages/RequestDetail';
import Topics from './pages/Topics';
import Users from './pages/Users';
import Permissions from './pages/Permissions';
import Tasks from './pages/Tasks';
import Manager from './pages/Manager';
import Login from './pages/Login';
import ErrorPage from './pages/ErrorPage';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ROLE_PERMISSIONS } from './routePermissions';
import './App.css';

const RootRedirect: React.FC = () => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  const search = location.search;
  const isLineCallback = search.includes('code=') || search.includes('liff.state=') || sessionStorage.getItem('line_connect_pending') === 'true';

  if (isLineCallback) {
    return <Navigate to={`/overview${search}`} replace />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#050b18]">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/overview" replace />;
  }

  return <Navigate to="/login" replace />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes */}
          <Route path="/request" element={<RequestForm />} />
          <Route path="/request-tracking" element={<RequestTracking />} />
          <Route path="/request-tracking/:id" element={<RequestTracking />} />
          <Route path="/login" element={<Login />} />
          <Route path="/error/:code" element={<ErrorPage />} />
          <Route path="/error" element={<ErrorPage />} />

          {/* ภาพรวม (หน้าหลัก) */}
          <Route element={<ProtectedRoute />}>
            <Route path="/overview" element={<Overview />} />
          </Route>

          {/* แดชบอร์ด */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.DASHBOARD} />}>
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>

          {/* รายการแจ้งเรื่อง */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.REQUESTS} />}>
            <Route path="/requests" element={<Requests />} />
          </Route>

          {/* รายละเอียดเรื่อง */}
          <Route element={<ProtectedRoute requiredPermission={[ROLE_PERMISSIONS.REQUESTS, ROLE_PERMISSIONS.TASKS, ROLE_PERMISSIONS.MANAGER]} />}>
            <Route path="/requests/:id" element={<RequestDetail />} />
          </Route>

          {/* งานหัวหน้า */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.MANAGER} />}>
            <Route path="/manager" element={<Manager />} />
          </Route>

          {/* งานช่าง */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.TASKS} />}>
            <Route path="/tasks" element={<Tasks />} />
          </Route>

          {/* จัดการหัวข้อ */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.TOPICS} />}>
            <Route path="/topics" element={<Topics />} />
          </Route>

          {/* จัดการผู้ใช้ */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.USERS} />}>
            <Route path="/users" element={<Users />} />
          </Route>

          {/* จัดการสิทธิ์ */}
          <Route element={<ProtectedRoute requiredPermission={ROLE_PERMISSIONS.PERMISSIONS} />}>
            <Route path="/permissions" element={<Permissions />} />
          </Route>

          {/* Redirect default path */}
          <Route path="/" element={<RootRedirect />} />
          
          <Route path="*" element={<ErrorPage code="404" />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
