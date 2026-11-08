import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { AppSwal } from '../utils/swalConfig';
import { useFormValidation } from '../hooks/useFormValidation';

const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { errors, validate, clearError } = useFormValidation(['username', 'password'], {
    idPrefix: 'login-field-'
  });
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated) {
    return <Navigate to="/overview" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const isValid = validate({
      username: !username.trim() ? 'กรุณากรอกชื่อผู้ใช้' : '',
      password: !password ? 'กรุณากรอกรหัสผ่าน' : ''
    });

    if (!isValid) return;

    setLoading(true);
    try {
      const response = await axios.post('/api/login', { 
        username: username.toLowerCase(), 
        password 
      });

      if (response.data.status === 'success') {
        const userData = response.data.user;

        login(response.data.token, userData);

        AppSwal.fire({
          html: `
            <div class="relative flex items-center text-left p-6 min-h-[105px] overflow-hidden">
              <!-- Left : System Identity (Tinted Box + Blue Frame) -->
              <div class="relative flex items-center justify-center mr-8 shrink-0">
                <div class="absolute w-15 h-15 bg-blue-500/50 rounded-2xl blur-md animate-pulse"></div>
                <!-- Identity Logo Box -->
                <div class="relative w-15 h-15 bg-blue-50 rounded-2xl shadow-xl flex items-center justify-center p-3.5 border-2 border-blue-600 shadow-blue-600/10">
                  <img src="/favicon-96x96.png" alt="System Icon" class="w-full h-full object-contain" />
                </div>
              </div>

              <!-- Right : Identity Focus -->
              <div class="flex-1 min-w-0 pr-2">
                <div class="flex items-center gap-2 mb-2">
                  <span class="text-[12px] font-black text-emerald-600 uppercase tracking-[0.3em] leading-none">Access Authorized</span>
                </div>
                
                <h2 class="text-[24px] font-bold text-gray-600 tracking-tight leading-[1.4] mb-1 truncate overflow-visible">
                  ${userData.firstName} ${userData.lastName}
                </h2>
                
                <div class="flex items-center gap-3 mt-2">
                  <!-- Blue Role Badge -->
                  <div class="px-3.5 py-1.5 bg-linear-to-r from-blue-600 to-indigo-600 rounded-lg shadow-md shadow-blue-500/20 border border-blue-400/20">
                    <p class="text-[10px] font-black text-white uppercase tracking-widest leading-none">${userData.role_name}</p>
                  </div>
                  <p class="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">Welcome</p>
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
        }).then(() => {
          navigate('/overview');
        });
      } else {
        AppSwal.fire({
          icon: 'error',
          title: 'ผิดพลาด',
          text: response.data.message === 'Invalid Credentials' ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : (response.data.message || 'เข้าสู่ระบบไม่สำเร็จ'),
          confirmButtonColor: '#EF4444'
        });
      }
    } catch (error: any) {
      console.error('Login error:', error);
      
      let message = 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ในขณะนี้';
      
      const backendMessage = error.response?.data?.message;
      const statusName = error.response?.data?.statusName;

      if (backendMessage === 'Invalid Credentials') {
        message = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
      } else if (backendMessage) {
        message = backendMessage;
      } else if (statusName) {
        message = `บัญชีนี้ถูก${statusName} กรุณาติดต่อผู้ดูแลระบบ`;
      }
      
      AppSwal.fire({
        icon: 'error',
        title: 'ผิดพลาด',
        text: message,
        confirmButtonColor: '#EF4444'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050b18] px-4 relative overflow-hidden">
      {/* Glass Background Layers */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_20%_30%,_#1e3a8a_0%,_transparent_50%)] opacity-70"></div>
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_80%_70%,_#4338ca_0%,_transparent_50%)] opacity-60"></div>
      
      {/* Animated Waves */}
      <div className="absolute top-[-20%] left-[-10%] w-[120%] h-[60%] bg-blue-500/20 blur-[120px] rounded-[100%] animate-pulse rotate-[-15deg]"></div>
      <div className="absolute bottom-[-10%] right-[-5%] w-[100%] h-[50%] bg-indigo-600/10 blur-[100px] rounded-[100%] animate-pulse rotate-[15deg]" style={{ animationDelay: '3s' }}></div>
      
      <div className="max-w-md w-full bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] p-10 relative z-10 border border-white/20">
        <div className="text-center mb-10">
          <div className="bg-blue-50 w-24 h-24 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-inner">
            <img src="/favicon-96x96.png" alt="ICanFixThat Logo" className="w-16 h-16 drop-shadow-md" />
          </div>
          <h1 className="text-3xl font-black text-gray-800 tracking-tight">ICanFixThat</h1>
          <div className="h-1.5 w-12 bg-blue-600 mx-auto mt-2 rounded-full"></div>
          <p className="text-gray-500 mt-4 font-medium">เข้าสู่ระบบสำหรับเจ้าหน้าที่</p>
        </div>

        <form onSubmit={handleLogin} noValidate className="space-y-6">
          <div>
            <label htmlFor="login-field-username" className="block text-base font-black text-gray-700 mb-2 ml-1">
              ชื่อผู้ใช้ (Username)
            </label>
            <div className="relative group">
              <span className={`absolute inset-y-0 left-0 pl-3.5 flex items-center transition-colors ${errors.username ? 'text-red-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>
                <i className="fas fa-user"></i>
              </span>
              <input
                id="login-field-username"
                type="text"
                value={username}
                onChange={(e) => {
                  clearError('username');
                  setUsername(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                }}
                maxLength={25}
                className={`block w-full pl-10 pr-3 py-3.5 rounded-xl outline-none transition-all placeholder:text-gray-400 ${
                  errors.username
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
                placeholder="กรอกชื่อผู้ใช้"
              />
            </div>
            {errors.username && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.username}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-field-password" className="block text-base font-black text-gray-700 mb-2 ml-1">
              รหัสผ่าน (Password)
            </label>
            <div className="relative group">
              <span className={`absolute inset-y-0 left-0 pl-3.5 flex items-center transition-colors ${errors.password ? 'text-red-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>
                <i className="fas fa-lock"></i>
              </span>
              <input
                id="login-field-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  clearError('password');
                  setPassword(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                }}
                maxLength={25}
                className={`block w-full pl-10 ${password ? 'pr-10' : 'pr-3'} py-3.5 rounded-xl outline-none transition-all placeholder:text-gray-400 ${
                  errors.password
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
                placeholder="กรอกรหัสผ่าน"
              />
              {Boolean(password) && (
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-sm cursor-pointer p-1"
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              )}
            </div>
            {errors.password && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>กำลังเข้าสู่ระบบ...</span>
              </>
            ) : (
              <span>เข้าสู่ระบบ</span>
            )}
          </button>
        </form>

        <p className="mt-8 text-center text-xs text-gray-500 font-medium tracking-wide">Copyright &copy; 2026 ICanFixThat. All rights reserved.</p>
      </div>
    </div>
  );
};

export default Login;
