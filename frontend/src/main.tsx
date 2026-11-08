import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import axios from 'axios'
import Swal from 'sweetalert2'
import Cookies from 'js-cookie'

axios.interceptors.request.use(
  (config) => {
    const token = Cookies.get('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response ? error.response.status : null;
    const pathname = window.location.pathname;
    const method = error.config?.method?.toLowerCase();
    
    const isExemptPage = 
      pathname === '/request' || 
      pathname === '/request-tracking' || 
      pathname === '/login' ||
      pathname.startsWith('/error');
    
    const isActionRequest = method === 'post' || method === 'put' || method === 'delete';

    const shouldRedirect = !isExemptPage && !isActionRequest;

    if (!error.response) {
      if (shouldRedirect) {
        Swal.close();
        window.location.href = '/error/500';
        error._isHandled = true;
      }
      return Promise.reject(error);
    }

    if (status && status >= 500) {
      if (shouldRedirect) {
        Swal.close();
        window.location.href = '/error/500';
        error._isHandled = true;
      }
    } 
    else if (status === 403) {
      if (shouldRedirect) {
        Swal.close();
        window.location.href = '/error/403';
        error._isHandled = true;
      }
    } 
    else if (status === 401) {
      const message = error.response.data?.message;
      const statusName = error.response.data?.statusName;
      const roleChanged = error.response.data?.roleChanged;
      
      Cookies.remove('token');
      Cookies.remove('user');

      if (pathname !== '/login') {
        if (roleChanged) {
          Swal.fire({
            icon: 'info',
            title: 'บทบาทมีการเปลี่ยนแปลง',
            text: message || 'บทบาทของคุณมีการเปลี่ยนแปลง กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
            confirmButtonColor: '#2563EB',
            allowOutsideClick: false,
            allowEscapeKey: false
          }).then(() => {
            window.location.href = '/login';
          });
        } else if (statusName || message) {
          Swal.fire({
            icon: 'error',
            title: 'เซสชันหมดอายุ',
            text: message || `บัญชีนี้ถูก${statusName} กรุณาติดต่อผู้ดูแลระบบ`,
            confirmButtonColor: '#EF4444',
            allowOutsideClick: false,
            allowEscapeKey: false
          }).then(() => {
            window.location.href = '/login';
          });
        } else {
          Swal.close();
          window.location.href = '/login';
        }
        error._isHandled = true;
      }
    }


    return Promise.reject(error);
  }
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <App />
)
