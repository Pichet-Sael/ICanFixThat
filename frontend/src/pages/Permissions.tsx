import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import { AppSwal } from '../utils/swalConfig';
import { useAuth } from '../context/AuthContext';

interface Permission {
  perm_id: number;
  perm_key: string;
  perm_name: string;
  perm_group: string;
}

interface Role {
  role_id: number;
  role_name: string;
}

interface RolePermission {
  role_id: number;
  perm_id: number;
}

const Permissions: React.FC = () => {
  const { user } = useAuth();
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [rolePerms, setRolePerms] = useState<RolePermission[]>([]);
  const [initialRolePerms, setInitialRolePerms] = useState<RolePermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [isUpdatingAI, setIsUpdatingAI] = useState(false);

  const fetchAISetting = async () => {
    try {
      const response = await axios.get('/api/system-settings');
      setAiEnabled(response.data.ai_enabled ?? true);
    } catch (error) {
      console.error('Error fetching AI setting:', error);
    }
  };

  const toggleAI = async () => {
    if (!user?.permissions?.includes('AI_CONTROL')) return;
    setIsUpdatingAI(true);
    const newValue = !aiEnabled;
    try {
      await axios.post('/api/system-settings', { key: 'ai_enabled', value: newValue });
      setAiEnabled(newValue);
    } catch (error: any) {
      console.error('Error updating AI setting:', error);
      const message = error.response?.data?.message || 'ไม่สามารถเปลี่ยนสถานะ AI ได้';
      AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: message });
    } finally {
      setIsUpdatingAI(false);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [permsRes, rolesRes, mappingRes] = await Promise.all([
        axios.get('/api/core/permissions'),
        axios.get('/api/roles'),
        axios.get('/api/core/role-permissions')
      ]);
      await fetchAISetting();
      setPermissions(permsRes.data);
      setRoles(rolesRes.data);
      setRolePerms(mappingRes.data);
      setInitialRolePerms(mappingRes.data);
    } catch (error: any) {
      console.error('Error fetching permission data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const hasChanges = React.useMemo(() => {
    if (rolePerms.length !== initialRolePerms.length) return true;
    return rolePerms.some(rp => 
      !initialRolePerms.some(irp => irp.role_id === rp.role_id && irp.perm_id === rp.perm_id)
    );
  }, [rolePerms, initialRolePerms]);

  const isChecked = (roleId: number, permId: number) => {
    if (roleId === 1) return true;
    return rolePerms.some(rp => rp.role_id === roleId && rp.perm_id === permId);
  };

  const handleToggle = (roleId: number, permId: number) => {
    if (saving || roleId === 1) return;

    setRolePerms(prev => {
      const exists = prev.some(rp => rp.role_id === roleId && rp.perm_id === permId);
      if (exists) {
        return prev.filter(rp => !(rp.role_id === roleId && rp.perm_id === permId));
      } else {
        return [...prev, { role_id: roleId, perm_id: permId }];
      }
    });
  };

  const savePermissions = async () => {
    try {
      setSaving(true);
      const res = await axios.post('/api/core/role-permissions', {
        mappings: rolePerms
      });

      setInitialRolePerms(rolePerms);

      AppSwal.fire({
        icon: 'success',
        title: 'บันทึกสำเร็จ',
        text: res.data?.message || 'อัพเดทสิทธิ์การใช้งานเรียบร้อยแล้ว',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (error: any) {
      console.error('Error saving permissions:', error);
      if (!error._isHandled) {
        const message = error.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
        AppSwal.fire({
          icon: 'error',
          title: 'เกิดข้อผิดพลาด',
          text: message
        });

      }
    } finally {
      setSaving(false);
    }
  };

  const groupedPermissions = permissions.reduce((acc, curr) => {
    if (!acc[curr.perm_group]) acc[curr.perm_group] = [];
    acc[curr.perm_group].push(curr);
    return acc;
  }, {} as Record<string, Permission[]>);

  return (
    <MainLayout>
      <div className="pb-10">
        {/* AI Control */}
        <div className="mb-8 bg-white/10 backdrop-blur-md border border-white/10 rounded-[2.5rem] p-6 shadow-xl flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-6">
            <div className={`w-16 h-16 rounded-3xl flex items-center justify-center transition-all duration-500 ${aiEnabled === true ? 'bg-emerald-500 shadow-lg shadow-emerald-500/20' : aiEnabled === false ? 'bg-gray-500/50' : 'bg-white/5'}`}>
              {aiEnabled === null ? (
                <i className="fa-solid fa-circle-notch fa-spin text-white/30 text-2xl"></i>
              ) : (
                <i className="fa-solid fa-robot text-white text-3xl"></i>
              )}
            </div>
            <div>
              <h3 className="text-white font-black text-xl tracking-tight mb-1">AI Duplicate Auditor</h3>
              <div className="flex items-center gap-3">
                <span className={`h-2.5 w-2.5 rounded-full ${aiEnabled === true ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'}`}></span>
                <span className={`text-base font-black ${aiEnabled === null ? 'text-white/40' : aiEnabled === true ? 'text-emerald-400' : 'text-gray-400'}`}>
                  {aiEnabled === null ? 'SYNCING...' : aiEnabled ? 'AI LIVE' : 'AI OFFLINE'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="bg-white/5 border border-white/10 p-2 pl-6 rounded-2xl flex items-center gap-4">
              <span className="text-white text-xs font-bold opacity-60">{aiEnabled === null ? 'SYNCING...' : aiEnabled ? 'AI Enable' : 'AI Disable'}</span>
              <button 
                onClick={user?.permissions?.includes('AI_CONTROL') ? toggleAI : undefined}
                disabled={isUpdatingAI || !user?.permissions?.includes('AI_CONTROL') || aiEnabled === null}
                className={`relative inline-flex h-8 w-14 items-center rounded-full transition-all focus:outline-none ${aiEnabled === true ? 'bg-emerald-500' : 'bg-gray-600'} ${isUpdatingAI || !user?.permissions?.includes('AI_CONTROL') || aiEnabled === null ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:scale-105 shadow-lg'}`}
              >
                <span className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${aiEnabled === true ? 'translate-x-7' : 'translate-x-1'}`} />
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20">
          <div className="p-8 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-shield-halved text-white text-xl"></i>
              </div>
              <div>
                <h2 className="font-black text-gray-800 text-2xl tracking-tight">จัดการสิทธิ์การใช้งาน</h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">Role-Based Access Control</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
                 <button 
                  onClick={savePermissions}
                  disabled={saving || loading || !hasChanges}
                  className={`px-8 py-3.5 rounded-xl shadow-xl text-sm font-black flex items-center gap-2 transition-all active:scale-95 disabled:cursor-not-allowed ${
                    !hasChanges || saving || loading
                    ? 'bg-gray-400 text-white/50 shadow-none' 
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20'
                  }`}
                 >
                   {saving ? (
                    <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                   ) : <i className="fa-solid fa-cloud-arrow-up text-lg"></i>}
                   {saving ? 'กำลังบันทึก...' : 'บันทึก'}
                 </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50/50 text-gray-500 uppercase text-sm font-bold border-b border-gray-200">
                <tr>
                  <th className="p-6 w-1/3">รายการสิทธิ์ (Permissions)</th>
                  {roles.map(role => (
                    <th key={role.role_id} className="p-6 text-center">{role.role_name}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-gray-700 divide-y divide-gray-200">
                {permissions.length === 0 && loading && (
                  <tr>
                    <td colSpan={roles.length + 1} className="p-20 text-center text-gray-400 font-medium">กำลังโหลดข้อมูล...</td>
                  </tr>
                )}
                {permissions.length === 0 && !loading && (
                  <tr>
                    <td colSpan={roles.length + 1} className="p-20 text-center text-gray-400 font-medium">ไม่พบรายการสิทธิ์การใช้งาน</td>
                  </tr>
                )}
                {Object.entries(groupedPermissions).map(([group, perms]) => (
                  <React.Fragment key={group}>
                    <tr className="bg-blue-50/30">
                      <td colSpan={roles.length + 1} className="p-4 px-6 text-blue-600 font-bold text-sm uppercase tracking-widest">
                        <i className="fa-solid fa-folder-open mr-2"></i>
                        กลุ่ม : {group}
                      </td>
                    </tr>
                    {perms.map(perm => (
                      <tr key={perm.perm_id} className="group transition-all duration-200 hover:bg-blue-50/80 border-l-4 border-l-transparent hover:border-l-blue-600 shadow-xs">
                        <td className="p-6">
                          <p className="font-semibold text-gray-800 text-base group-hover:text-blue-600 transition-colors">{perm.perm_name}</p>
                          <p className="text-xs text-gray-400 font-medium mt-0.5 uppercase tracking-wide">{perm.perm_key}</p>
                        </td>
                        {roles.map(role => {
                          const isAdmin = role.role_id === 1;
                          return (
                            <td key={role.role_id} className="p-6 text-center">
                              <label className={`relative inline-flex items-center ${isAdmin ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                                <input 
                                  type="checkbox" 
                                  className="sr-only peer"
                                  checked={isChecked(role.role_id, perm.perm_id)}
                                  onChange={() => handleToggle(role.role_id, perm.perm_id)}
                                  disabled={isAdmin || saving}
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="p-8 bg-gray-50 border-t border-gray-200 text-center">
             <p className="text-gray-400 text-sm font-medium uppercase tracking-widest">
               <i className="fa-solid fa-circle-info mr-2"></i>
               การเปลี่ยนแปลงจะมีผลเมื่อผู้ใช้งานเข้าสู่ระบบใหม่ หรือมีการรีเฟรชหน้าเว็บ
             </p>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default Permissions;
