import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import { useAuth } from '../context/AuthContext';
import { AppSwal } from '../utils/swalConfig';
import { useDebounce } from '../hooks/useDebounce';
import { useFormValidation } from '../hooks/useFormValidation';

const Users: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [roles, setRoles] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<any[]>([]);
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [initialData, setInitialData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { errors, validate, clearError, clearAllErrors } = useFormValidation(
    ['firstName', 'lastName', 'username', 'password', 'role', 'status'],
    { idPrefix: 'user-field-' }
  );

  const [selectedRole, setSelectedRole] = useState(() => {
    return sessionStorage.getItem('users_role_filter') || '';
  });
  const [selectedStatus, setSelectedStatus] = useState(() => {
    return sessionStorage.getItem('users_status_filter') || '';
  });
  const [searchQuery, setSearchQuery] = useState(() => {
    return sessionStorage.getItem('users_search_filter') || '';
  });
  const debouncedSearchQuery = useDebounce(searchQuery);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    sessionStorage.setItem('users_role_filter', selectedRole);
  }, [selectedRole]);

  useEffect(() => {
    sessionStorage.setItem('users_status_filter', selectedStatus);
  }, [selectedStatus]);

  useEffect(() => {
    sessionStorage.setItem('users_search_filter', searchQuery);
  }, [searchQuery]);

  const fetchUsers = async (
    page: number = currentPage,
    roleId: string = selectedRole,
    userStId: string = selectedStatus,
    search: string = searchQuery
  ) => {
    setLoading(true);
    try {
      const params: any = { page, limit: itemsPerPage };
      if (roleId) params.roleId = roleId;
      if (userStId) params.userStId = userStId;
      if (search.trim()) params.search = search.trim();

      const response = await axios.get('/api/core/users', { params });
      const { data, total } = response.data;
      setUsers(Array.isArray(data) ? data : []);
      setTotalItems(total || 0);
    } catch (error) {
      console.error('Error loading users:', error);
      setUsers([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  };

  const loadRoles = async () => {
    try {
      const response = await axios.get('/api/roles');
      const data = Array.isArray(response.data) ? response.data : [];
      setRoles(data);
    } catch (error) {
      console.error('Error loading roles:', error);
      setRoles([]);
    }
  };

  const loadUserStatuses = async () => {
    try {
      const response = await axios.get('/api/user-status');
      const data = Array.isArray(response.data) ? response.data : [];
      setStatuses(data);
    } catch (error) {
      console.error('Error loading statuses:', error);
      setStatuses([]);
    }
  };

  useEffect(() => {
    fetchUsers(currentPage, selectedRole, selectedStatus, debouncedSearchQuery);
    loadRoles();
    loadUserStatuses();
  }, [currentPage, selectedRole, selectedStatus, debouncedSearchQuery]);

  const handleRoleChange = (roleId: string) => {
    setSelectedRole(roleId);
    setCurrentPage(1);
  };

  const handleStatusChange = (statusId: string) => {
    setSelectedStatus(statusId);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSelectedRole('');
    setSelectedStatus('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const safeUsers = Array.isArray(users) ? users : [];
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 0;

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  const resetForm = () => {
    setEditingUserId(null);
    setInitialData(null);
    setFirstName('');
    setLastName('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setRole('');
    setStatus('');
    clearAllErrors();
  };

  const isChanged = React.useMemo(() => {
    if (!editingUserId) {
      return !!(firstName || lastName || username || password || role || status);
    }
    return (
      firstName !== initialData.firstName ||
      lastName !== initialData.lastName ||
      username !== initialData.username ||
      password !== '' ||
      role !== initialData.role_name ||
      status !== initialData.user_st_name
    );
  }, [editingUserId, firstName, lastName, username, password, role, status, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const usernameRegex = /^[A-Za-z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]*$/;
    const passwordRegex = /^(?=.*[a-zA-Z])(?=.*[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]).{6,25}$/;

    const isValid = validate({
      firstName: !firstName.trim() ? 'กรุณากรอกชื่อจริง' : '',
      lastName: !lastName.trim() ? 'กรุณากรอกนามสกุล' : '',
      username: !username.trim()
        ? 'กรุณากรอกชื่อผู้ใช้'
        : !usernameRegex.test(username)
        ? 'ชื่อผู้ใช้ต้องเป็นภาษาอังกฤษ ตัวเลข หรืออักขระพิเศษเท่านั้น (ห้ามมีภาษาไทย)'
        : '',
      password: !editingUserId && !password
        ? 'กรุณากรอกรหัสผ่าน'
        : password && !passwordRegex.test(password)
        ? 'รหัสผ่านต้องมีความยาว 6-25 ตัวอักษร และประกอบด้วยตัวอักษรควบคู่กับตัวเลข/อักขระพิเศษ'
        : '',
      role: !role ? 'กรุณาเลือกบทบาท' : '',
      status: !status ? 'กรุณาเลือกสถานะการใช้งาน' : ''
    });

    if (!isValid) return;

    try {
      const body: any = {
        first_name: firstName,
        last_name: lastName,
        username: username.toLowerCase(),
        role,
        status,
        created_by: user?.id || 0
      };

      if (password) body.password = password;

      if (editingUserId) {
        const res = await axios.put(`/api/core/users/${editingUserId}`, body);
        AppSwal.fire({ 
          icon: 'success', 
          title: 'สำเร็จ', 
          text: res.data?.message || 'แก้ไขบัญชีผู้ใช้เรียบร้อยแล้ว', 
          timer: 2000, 
          showConfirmButton: false,
          customClass: {
            popup: 'rounded-[2.5rem] border-none shadow-2xl',
            confirmButton: 'rounded-[2.5rem] font-bold px-8 py-3',
          }
        });
      } else {
        const res = await axios.post('/api/core/users', body);
        AppSwal.fire({ 
          icon: 'success', 
          title: 'สำเร็จ', 
          text: res.data?.message || 'เพิ่มบัญชีผู้ใช้เรียบร้อยแล้ว', 
          timer: 2000, 
          showConfirmButton: false,
          customClass: {
            popup: 'rounded-[2.5rem] border-none shadow-2xl',
            confirmButton: 'rounded-[2.5rem] font-bold px-8 py-3',
          }
        });
      }
      resetForm();
      fetchUsers();
    } catch (error: any) {
      console.error('Error saving user:', error);

      if (error._isHandled) return;

      const message = error.response?.data?.message === 'Username exists' 
        ? 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น' 
        : (error.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        
      AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: message, confirmButtonColor: '#EF4444' });
    }
  };

  const deleteUser = async (userId: number) => {
    const result = await AppSwal.fire({
      title: 'ต้องการลบบัญชีผู้ใช้นี้?',
      text: "การลบข้อมูลนี้ไม่สามารถย้อนกลับได้!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#E5E7EB',
      confirmButtonText: 'ลบข้อมูล',
      cancelButtonText: 'ยกเลิก'
    });

    if (result.isConfirmed) {
      try {
        const res = await axios.delete(`/api/core/users/${userId}`);
        AppSwal.fire({ icon: 'success', title: 'สำเร็จ', text: res.data?.message || 'ลบบัญชีผู้ใช้เรียบร้อยแล้ว', timer: 2000, showConfirmButton: false });
        fetchUsers();
      } catch (error: any) {
        console.error('Error deleting user:', error);
        if (error._isHandled) return;
        const message = error.response?.data?.message || 'ไม่สามารถลบบัญชีผู้ใช้ได้';
        AppSwal.fire({ 
          icon: 'error', 
          title: 'ผิดพลาด', 
          text: message, 
          confirmButtonColor: '#EF4444' 
        });
      }
    }
  };

  const getStatusColor = (statusName: string) => {
    switch (statusName) {
      case 'ปกติ': return 'bg-green-100 text-green-700';
      case 'ปิดใช้งาน': return 'bg-gray-100 text-gray-700';
      case 'ระงับ': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <MainLayout>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-10">
        {/* Add/Edit Form */}
        <div className="bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] p-10 border border-white/20 h-fit sticky top-8">
          <div className="flex items-center mb-8">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0 mr-4">
              <i className={`fa-solid ${editingUserId ? 'fa-user-pen' : 'fa-user-plus'} text-white text-xl`}></i>
            </div>
            <div>
              <h2 className="font-black text-gray-800 text-2xl tracking-tight">{editingUserId ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้ใหม่'}</h2>
              <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">User Management</p>
            </div>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="user-field-firstName" className="block text-base font-black text-gray-700 mb-2 ml-1">ชื่อจริง (First Name) <span className="text-red-500">*</span></label>
                <input 
                  id="user-field-firstName"
                  type="text" 
                  placeholder="กรอกชื่อจริง" 
                  maxLength={25}
                  className={`block w-full p-3.5 rounded-xl outline-none transition-all ${
                    errors.firstName
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                  } text-gray-800 placeholder:text-gray-400`}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value.replace(/[^a-zA-Z\u0E01-\u0E3A\u0E40-\u0E4E\s]/g, ''));
                    clearError('firstName');
                  }}
                />
                {errors.firstName && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {errors.firstName}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label htmlFor="user-field-lastName" className="block text-base font-black text-gray-700 mb-2 ml-1">นามสกุล (Last Name) <span className="text-red-500">*</span></label>
                <input 
                  id="user-field-lastName"
                  type="text" 
                  placeholder="กรอกนามสกุล" 
                  maxLength={25}
                  className={`block w-full p-3.5 rounded-xl outline-none transition-all ${
                    errors.lastName
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                  } text-gray-800 placeholder:text-gray-400`}
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value.replace(/[^a-zA-Z\u0E01-\u0E3A\u0E40-\u0E4E\s]/g, ''));
                    clearError('lastName');
                  }}
                />
                {errors.lastName && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {errors.lastName}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="user-field-username" className="block text-base font-black text-gray-700 mb-2 ml-1 uppercase">ชื่อผู้ใช้ (Username) <span className="text-red-500">*</span></label>
              <input 
                id="user-field-username"
                type="text" 
                placeholder="กรอกชื่อผู้ใช้" 
                maxLength={25}
                className={`block w-full p-3.5 rounded-xl outline-none transition-all ${
                  errors.username
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                } text-gray-800 placeholder:text-gray-400`}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                  clearError('username');
                }}
              />
              {errors.username && (
                <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                  <i className="fa-solid fa-circle-exclamation text-xs"></i>
                  {errors.username}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="user-field-password" className="block text-base font-black text-gray-700 mb-2 ml-1 uppercase">รหัสผ่าน (Password) <span className="text-red-500">*</span></label>
              <div className="relative">
                <input 
                  id="user-field-password"
                  type={showPassword ? "text" : "password"} 
                  placeholder={editingUserId ? "เว้นว่างถ้าไม่เปลี่ยน" : "กรอกรหัสผ่าน"}
                  maxLength={25}
                  className={`block w-full p-3.5 ${password ? 'pr-10' : ''} rounded-xl outline-none transition-all ${
                    errors.password
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                  } text-gray-800 placeholder:text-gray-400`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                    clearError('password');
                  }}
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="user-field-role" className="block text-base font-black text-gray-700 mb-2 ml-1">บทบาท (Role) <span className="text-red-500">*</span></label>
                <select 
                  id="user-field-role"
                  className={`block w-full p-3.5 rounded-xl outline-none transition-all ${
                    errors.role
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                  } text-gray-800 appearance-none placeholder:text-gray-400`}
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    clearError('role');
                  }}
                >
                  <option value="" disabled>-- เลือก --</option>
                  {roles.map(r => <option key={r.role_id} value={r.role_name}>{r.role_name}</option>)}
                </select>
                {errors.role && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {errors.role}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label htmlFor="user-field-status" className="block text-base font-black text-gray-700 mb-2 ml-1">สถานะ (Status) <span className="text-red-500">*</span></label>
                <select 
                  id="user-field-status"
                  className={`block w-full p-3.5 rounded-xl outline-none transition-all ${
                    errors.status
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                  } text-gray-800 appearance-none placeholder:text-gray-400`}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    clearError('status');
                  }}
                >
                  <option value="" disabled>-- เลือก --</option>
                  {statuses.map(s => <option key={s.user_st_id} value={s.user_st_name}>{s.user_st_name}</option>)}
                </select>
                {errors.status && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {errors.status}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <button 
                type="submit" 
                disabled={loading || !isChanged}
                className={`w-full py-4 rounded-xl text-white font-black shadow-xl transition-all transform active:scale-95 flex items-center justify-center gap-2 ${
                  loading || !isChanged ? 'bg-gray-400 text-white/50 cursor-not-allowed shadow-none' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
                }`}
              >
                <i className="fa-solid fa-cloud-arrow-up"></i>
                {editingUserId ? 'บันทึกการแก้ไข' : 'เพิ่มผู้ใช้'}
              </button>
              
              {editingUserId && (
                <button 
                  type="button" 
                  onClick={resetForm} 
                  className="w-full bg-rose-50 text-rose-600 font-bold py-3 rounded-xl hover:bg-rose-500 hover:text-white active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <i className="fa-solid fa-times"></i>
                  ยกเลิกการแก้ไข
                </button>
              )}
            </div>
          </form>
        </div>

        {/* User List */}
        <div className="lg:col-span-2 bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 flex flex-col min-h-[800px]">
          <div className="p-8 bg-linear-to-r from-blue-50/80 to-blue-50/30 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-users-gear text-white text-xl"></i>
              </div>
              <div>
                <h2 className="font-black text-gray-800 text-2xl tracking-tight">รายชื่อผู้ใช้ระบบ</h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">User Registry</p>
              </div>
            </div>
            <span className="bg-white px-5 py-2.5 rounded-2xl shadow-sm border border-blue-100 text-blue-600 text-sm font-black flex items-center gap-2">
              {loading && (
                <svg className="animate-spin h-4 w-4 text-blue-600" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              {loading ? 'กำลังโหลด...' : `ทั้งหมด ${totalItems} บัญชี`}
            </span>
          </div>

          {/* Filter */}
          <div className="px-6 py-3 bg-white border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 text-gray-500 uppercase text-sm font-bold">
                <i className="fa-solid fa-filter text-blue-600"></i>
                <span>ตัวกรอง</span>
              </div>

              <div className="relative min-w-[180px] flex-1 max-w-xs">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs">
                  <i className="fa-solid fa-magnifying-glass"></i>
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="ค้นหาชื่อ, ชื่อผู้ใช้..."
                  className="w-full pl-9 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setCurrentPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                  >
                    <i className="fa-solid fa-circle-xmark"></i>
                  </button>
                )}
              </div>

              {/* Role */}
              <div className="relative min-w-[140px]">
                <select
                  value={selectedRole}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className="w-full pl-3.5 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none cursor-pointer"
                >
                  <option value="">บทบาททั้งหมด</option>
                  {roles.map((r) => (
                    <option key={r.role_id} value={r.role_id}>
                      {r.role_name}
                    </option>
                  ))}
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-[10px]">
                  <i className="fa-solid fa-chevron-down"></i>
                </div>
              </div>

              {/* Status */}
              <div className="relative min-w-[140px]">
                <select
                  value={selectedStatus}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="w-full pl-3.5 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none cursor-pointer"
                >
                  <option value="">สถานะทั้งหมด</option>
                  {statuses.map((st) => (
                    <option key={st.user_st_id} value={st.user_st_id}>
                      {st.user_st_name}
                    </option>
                  ))}
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-[10px]">
                  <i className="fa-solid fa-chevron-down"></i>
                </div>
              </div>

              {/* Reset Filter */}
              {(selectedRole || selectedStatus || searchQuery) && (
                <button
                  onClick={handleResetFilters}
                  className="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <i className="fa-solid fa-rotate-left text-xs"></i>
                </button>
              )}
            </div>
          </div>

          {/* User List */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse table-fixed min-w-[930px]">
              <colgroup>
                <col className="w-[240px]" />
                <col className="w-[150px]" />
                <col className="w-[120px]" />
                <col className="w-[140px]" />
                <col className="w-[160px]" />
                <col className="w-[120px]" />
              </colgroup>
              <thead className="bg-gray-50/50 text-gray-500 uppercase text-sm font-bold border-b border-gray-200">
                <tr>
                  <th className="p-6">ชื่อ-นามสกุล</th>
                  <th className="p-6">ชื่อผู้ใช้</th>
                  <th className="py-6 px-2 text-center">บทบาท</th>
                  <th className="py-6 px-2 text-center">สถานะ</th>
                  <th className="p-6">วันที่สร้าง</th>
                  <th className="p-6 pr-8 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="text-gray-700 divide-y divide-gray-200">
                {safeUsers.length === 0 && loading && (
                  <tr>
                    <td colSpan={6} className="p-20 text-center text-gray-400 font-medium">กำลังโหลดข้อมูล...</td>
                  </tr>
                )}
                {safeUsers.length === 0 && !loading && (
                  <tr>
                    <td colSpan={6} className="p-20 text-center text-gray-400 font-medium">ไม่พบรายการผู้ใช้ระบบ</td>
                  </tr>
                )}
                {safeUsers.map((u) => {
                  const dateObj = u.created_at ? new Date(u.created_at) : null;
                  const createdAt = dateObj && !isNaN(dateObj.getTime()) 
                    ? dateObj.toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) 
                    : '-';

                  return (
                    <tr key={u.user_id} className="group transition-all duration-200 hover:bg-blue-50/80 border-l-4 border-l-transparent hover:border-l-blue-600 shadow-xs">
                      <td className="p-6 align-middle">
                        <p className="font-semibold text-gray-800 group-hover:text-blue-600 transition-colors text-base truncate">{u.first_name} {u.last_name}</p>
                        <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold border border-blue-100 shadow-sm max-w-full">
                          <i className="fa-solid fa-user-plus text-[10px] shrink-0"></i>
                          <span className="truncate">เพิ่มโดย : {u.created_by_username || 'ผู้ดูแลระบบ'}</span>
                        </div>
                      </td>
                      <td className="p-6 align-middle">
                        <p className="font-semibold text-gray-800 truncate">{u.username}</p>
                      </td>
                      <td className="py-6 px-2 text-center align-middle">
                        <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-lg font-semibold text-xs border border-blue-100 whitespace-nowrap inline-block">
                          {u.role_name}
                        </span>
                      </td>
                      <td className="py-6 px-2 text-center align-middle">
                        <span className={`px-3 py-1 rounded-lg font-semibold text-xs border ${getStatusColor(u.user_st_name)} whitespace-nowrap inline-block`}>
                          {u.user_st_name || '-'}
                        </span>
                      </td>
                      <td className="p-6 align-middle">
                        <span className="text-gray-600 text-sm whitespace-nowrap">{createdAt}</span>
                      </td>
                      <td className="p-6 pr-8 text-center align-middle">
                        <div className="flex justify-center gap-2">
                          <button 
                            onClick={() => {
                              clearAllErrors();
                              setEditingUserId(u.user_id);
                              setInitialData({
                                firstName: u.first_name,
                                lastName: u.last_name,
                                username: u.username,
                                role_name: u.role_name,
                                user_st_name: u.user_st_name
                              });
                              setFirstName(u.first_name);
                              setLastName(u.last_name);
                              setUsername(u.username);
                              setRole(u.role_name);
                              setStatus(u.user_st_name);
                            }} 
                            className="bg-amber-50 text-amber-600 p-2.5 rounded-xl hover:bg-amber-500 hover:text-white transition-all transform hover:scale-110 shadow-sm cursor-pointer"
                          >
                            <i className="fa-solid fa-pencil"></i>
                          </button>
                          <button 
                            onClick={() => deleteUser(u.user_id)} 
                            className="bg-rose-50 text-rose-600 p-2.5 rounded-xl hover:bg-rose-500 hover:text-white transition-all transform hover:scale-110 shadow-sm cursor-pointer"
                          >
                            <i className="fa-solid fa-trash-can"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Page Controls */}
          <div className="p-6 bg-gray-50/30 border-t border-gray-200 flex justify-between items-center mt-auto">
            <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
              หน้า {currentPage} จาก {Math.max(1, totalPages)}
            </p>
            {totalPages > 1 && (
              <div className="flex gap-2">
                <button
                  onClick={() => paginate(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === 1 ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white text-blue-600 shadow-sm border border-blue-100 hover:bg-blue-50'}`}
                >
                  <i className="fa-solid fa-chevron-left"></i>
                </button>
                
                <div className="hidden md:flex gap-1">
                  {[...Array(totalPages)].map((_, i) => (
                    <button
                      key={i + 1}
                      onClick={() => paginate(i + 1)}
                      className={`w-8 h-8 rounded-lg font-black text-xs transition-all ${currentPage === i + 1 ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'bg-white text-gray-400 border border-gray-100 hover:border-blue-300 hover:text-blue-500'}`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => paginate(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === totalPages ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white text-blue-600 shadow-sm border border-blue-100 hover:bg-blue-50'}`}
                >
                  <i className="fa-solid fa-chevron-right"></i>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default Users;

