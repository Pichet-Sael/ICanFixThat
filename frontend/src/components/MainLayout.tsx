import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppSwal } from '../utils/swalConfig';
import { ROLE_PERMISSIONS, canAccess } from '../routePermissions';
import { ConnectLineModal } from './modals/ConnectLineModal';
import { ChangePasswordModal } from './modals/ChangePasswordModal';

interface MainLayoutProps {
  children: React.ReactNode;
  hideHeader?: boolean;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children, hideHeader = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isLineModalOpen, setIsLineModalOpen] = useState(false);
  const [isLineConnected, setIsLineConnected] = useState(Boolean(user?.line_user_id));

  useEffect(() => {
    setIsLineConnected(Boolean(user?.line_user_id));
  }, [user?.line_user_id]);

  const isEligibleRole = user?.roleId === 4;
  const shouldShowLineMenu = isEligibleRole || isLineConnected || Boolean(user?.line_user_id);

  useEffect(() => {
    if (user) {
      let isAllowed = true;
      if (location.pathname === '/dashboard') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.DASHBOARD);
      if (location.pathname === '/requests') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.REQUESTS);
      if (location.pathname.startsWith('/requests/')) isAllowed = canAccess(user.permissions, [ROLE_PERMISSIONS.REQUESTS, ROLE_PERMISSIONS.TASKS, ROLE_PERMISSIONS.MANAGER]);
      if (location.pathname === '/manager') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.MANAGER);
      if (location.pathname === '/tasks') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.TASKS);
      if (location.pathname === '/users') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.USERS);
      if (location.pathname === '/topics') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.TOPICS);
      if (location.pathname === '/permissions') isAllowed = canAccess(user.permissions, ROLE_PERMISSIONS.PERMISSIONS);

      if (!isAllowed) {
        navigate('/error/403');
      }
    }
  }, [location.pathname]);

  useEffect(() => {
    setIsProfileDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setIsProfileDropdownOpen(false);
      }
    };

    if (isProfileDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfileDropdownOpen]);

  const handleLogout = () => {
    AppSwal.fire({
      title: 'ต้องการออกจากระบบ?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ออกจากระบบ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#E5E7EB',
    }).then(async (result) => {
      if (result.isConfirmed) {
        const firstName = user?.firstName;
        const lastName = user?.lastName;
        const role = user?.role_name;

        await AppSwal.fire({
          html: `
            <div class="relative flex items-center text-left p-6 min-h-[105px] overflow-hidden">              
              <div class="relative flex items-center justify-center mr-8 shrink-0">
                <div class="absolute w-15 h-15 bg-blue-500/50 rounded-2xl blur-md animate-pulse"></div>
                <div class="relative w-15 h-15 bg-blue-50 rounded-2xl shadow-xl flex items-center justify-center p-3.5 border-2 border-blue-600 shadow-blue-600/10">
                  <img src="/favicon-96x96.png" alt="System Icon" class="w-full h-full object-contain" />
                </div>
              </div>
              <div class="flex-1 min-w-0 pr-2">
                <div class="flex items-center gap-2 mb-2">
                  <span class="text-[12px] font-black text-red-600 uppercase tracking-[0.3em] leading-none">Logged Out</span>
                </div>
                <h2 class="text-[24px] font-bold text-gray-600 tracking-tight leading-[1.4] mb-1 truncate overflow-visible">
                  ${firstName} ${lastName}
                </h2>
                <div class="flex items-center gap-3 mt-2">
                  <div class="px-3.5 py-1.5 bg-linear-to-r from-blue-600 to-indigo-600 rounded-lg shadow-md shadow-blue-500/20 border border-blue-400/20">
                    <p class="text-[10px] font-black text-white uppercase tracking-widest leading-none">${role}</p>
                  </div>
                  <p class="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">See you again</p>
                </div>
              </div>
            </div>
          `,
          timer: 2800,
          showConfirmButton: false,
          width: '420px',
          customClass: {
            htmlContainer: 'm-0 p-0',
          }
        });

        logout();
        navigate('/login');
      }
    });
  };


  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="min-h-screen bg-[#050b18] font-sans relative overflow-hidden flex flex-col">
      <div className="fixed top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_20%_30%,_#1e3a8a_0%,_transparent_50%)] opacity-70 pointer-events-none"></div>
      <div className="fixed top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_80%_70%,_#4338ca_0%,_transparent_50%)] opacity-60 pointer-events-none"></div>
      <div className="fixed top-[-20%] left-[-10%] w-[120%] h-[60%] bg-blue-500/10 blur-[120px] rounded-[100%] animate-pulse rotate-[-15deg] pointer-events-none"></div>
      <div className="fixed bottom-[-10%] right-[-5%] w-[100%] h-[50%] bg-indigo-600/10 blur-[100px] rounded-[100%] animate-pulse rotate-[15deg] pointer-events-none" style={{ animationDelay: '3s' }}></div>

      {!hideHeader && (
        <nav className="bg-white/5 backdrop-blur-xl border-b border-white/10 text-white p-6 shadow-2xl relative z-20">
          <div className="container mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-3">
              <div className="bg-white/10 p-3 rounded-2xl border border-white/20 shadow-inner">
                <img src="/favicon-white.svg" alt="ICanFixThat" className="w-10 h-10 drop-shadow-lg" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight">ICanFixThat</h1>
                <p className="text-blue-300/60 text-xs font-bold uppercase tracking-widest">Complaint Management Portal</p>
              </div>
            </div>
            <div className="flex items-center">
              {/* Profile Dropdown */}
              <div className="relative" ref={profileDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                  className={`w-full flex items-center justify-between gap-3 px-4.5 py-2.5 rounded-full border border-white/10 backdrop-blur-md transition-all duration-200 cursor-pointer active:scale-95 select-none outline-none focus:outline-none ${
                    isProfileDropdownOpen
                      ? 'bg-white/15 text-white shadow-md'
                      : 'bg-white/10 hover:bg-white/15 text-white/90 hover:text-white shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-2.5 text-sm font-bold min-w-0 leading-normal">
                    <span className="truncate inline-block leading-normal">
                      {user ? `${user.firstName} ${user.lastName}` : 'User'}
                    </span>
                    <span className="text-white/40 leading-normal">|</span>
                    <span className="text-blue-300 font-bold uppercase text-sm tracking-wider shrink-0 leading-normal">
                      {user?.role_name || 'Unknown'}
                    </span>
                  </div>
                  <i className={`fa-solid fa-chevron-down text-xs text-white/60 transition-transform duration-200 shrink-0 ${isProfileDropdownOpen ? 'rotate-180 text-white' : ''}`}></i>
                </button>

                {/* Dropdown */}
                {isProfileDropdownOpen && (
                  <div className="absolute right-0 left-0 top-full mt-2 w-full bg-black/50 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-1.5 z-50 text-white animate-in fade-in zoom-in-95 duration-150">
                    <div className="space-y-1">
                      {/* Connect LINE */}
                      {shouldShowLineMenu && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileDropdownOpen(false);
                            setIsLineModalOpen(true);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-gray-200 hover:text-white hover:bg-white/10 transition-all cursor-pointer text-left group active:scale-95 outline-none focus:outline-none"
                        >
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shadow-xs shrink-0 ${
                            isLineConnected 
                              ? 'bg-[#06C755]/20 text-[#06C755] border border-[#06C755]/30' 
                              : 'bg-white/10 text-gray-400 border border-white/10'
                          }`}>
                            <i className="fa-brands fa-line text-sm"></i>
                          </div>
                          <span className="truncate leading-normal">แจ้งเตือน LINE</span>
                        </button>
                      )}

                      {/* Change Password */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileDropdownOpen(false);
                          setIsPasswordModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-gray-200 hover:text-white hover:bg-white/10 transition-all cursor-pointer text-left group active:scale-95 outline-none focus:outline-none"
                      >
                        <div className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-400/20 flex items-center justify-center shadow-xs shrink-0">
                          <i className="fa-solid fa-key text-xs"></i>
                        </div>
                        <span className="truncate leading-normal">เปลี่ยนรหัสผ่าน</span>
                      </button>

                      <div className="h-px bg-white/10 my-1"></div>

                      {/* Logout */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileDropdownOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold text-red-400 hover:text-red-300 hover:bg-white/10 transition-all cursor-pointer text-left group active:scale-95 outline-none focus:outline-none"
                      >
                        <div className="w-7 h-7 rounded-lg bg-red-500/20 text-red-400 border border-red-400/20 flex items-center justify-center shadow-xs shrink-0">
                          <i className="fa-solid fa-arrow-right-from-bracket text-xs"></i>
                        </div>
                        <span className="truncate leading-normal">ออกจากระบบ</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </nav>
      )}

      <div className="container mx-auto p-4 md:p-8 relative z-10 flex-1">
        {!hideHeader && (
          <div className="mb-8">
            <div className="flex space-x-3 bg-white/5 p-2 rounded-2xl border border-white/10 backdrop-blur-md overflow-x-auto no-scrollbar">
              <Link
                to="/overview"
                className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                  isActive('/overview')
                  ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                  : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                }`}
              >
                <i className="fa-solid fa-border-all text-lg"></i>
                <span>ภาพรวม</span>
              </Link>
              {canAccess(user?.permissions, ROLE_PERMISSIONS.DASHBOARD) && (
                <Link
                  to="/dashboard"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/dashboard')
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-chart-line text-lg"></i>
                  <span>แดชบอร์ด</span>
                </Link>
              )}
              {canAccess(user?.permissions, ROLE_PERMISSIONS.REQUESTS) && (
                <Link
                  to="/requests"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/requests') 
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-list text-lg"></i>
                  <span>รายการแจ้งเรื่อง</span>
                </Link>
              )}
              {canAccess(user?.permissions, ROLE_PERMISSIONS.TASKS) && (
                <Link
                  to="/tasks"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/tasks') 
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-screwdriver-wrench text-lg"></i>
                  <span>งานช่าง</span>
                </Link>
              )}
              {canAccess(user?.permissions, ROLE_PERMISSIONS.MANAGER) && (
                <Link
                  to="/manager"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/manager') 
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-clipboard-check text-lg"></i>
                  <span>งานหัวหน้า</span>
                </Link>
              )}
              {canAccess(user?.permissions, ROLE_PERMISSIONS.TOPICS) && (
                <Link
                  to="/topics"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/topics') 
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-tag text-lg"></i>
                  <span>จัดการหัวข้อ</span>
                </Link>
              )}
              {canAccess(user?.permissions, ROLE_PERMISSIONS.USERS) && (
                <Link
                  to="/users"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/users') 
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-users text-lg"></i>
                  <span>จัดการผู้ใช้</span>
                </Link>
              )}
              {canAccess(user?.permissions, ROLE_PERMISSIONS.PERMISSIONS) && (
                <Link
                  to="/permissions"
                  className={`px-6 py-3 rounded-xl transition-all duration-300 flex items-center space-x-2 whitespace-nowrap ${
                    isActive('/permissions') 
                    ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-600/30' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5 font-semibold'
                  }`}
                >
                  <i className="fa-solid fa-shield-halved text-lg"></i>
                  <span>จัดการสิทธิ์</span>
                </Link>
              )}
            </div>
          </div>
        )}
        {/* Main Content */}
        <div key={location.pathname} className="animate-page-transition">
          {children}
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 py-3 bg-white/5 backdrop-blur-xl border-t border-white/10 text-xs text-gray-400 font-medium shadow-2xl">
        <div className="container mx-auto px-4 flex flex-col items-center justify-center text-center">
          <p className="tracking-wide">Copyright &copy; 2026 ICanFixThat. All rights reserved.</p>
        </div>
      </footer>

      {/* Modals */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />

      {shouldShowLineMenu && (
        <ConnectLineModal
          isOpen={isLineModalOpen}
          onClose={() => setIsLineModalOpen(false)}
          onStatusChange={(connected) => setIsLineConnected(connected)}
        />
      )}
    </div>
  );
};

export default MainLayout;
