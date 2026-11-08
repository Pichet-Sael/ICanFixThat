import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { AppSwal } from '../../utils/swalConfig';
import { useFormValidation } from '../../hooks/useFormValidation';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose
}) => {
  const { user } = useAuth();
  const [isClosing, setIsClosing] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submittingPassword, setSubmittingPassword] = useState(false);
  const {
    errors: fieldErrors,
    validate,
    clearError: clearFieldError,
    clearAllErrors,
    setFieldError
  } = useFormValidation(['currentPassword', 'newPassword', 'confirmPassword'], {
    idPrefix: 'pwd-field-'
  });

  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      clearAllErrors();
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      clearAllErrors();
    }, 240);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    const hasLetter = /[a-zA-Z]/.test(newPassword);
    const hasNumberOrSpecial = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword);

    const isValid = validate({
      currentPassword: !currentPassword ? 'กรุณากรอกรหัสผ่านปัจจุบัน' : '',
      newPassword: !newPassword
        ? 'กรุณากรอกรหัสผ่านใหม่'
        : newPassword === currentPassword
        ? 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม'
        : newPassword.length < 6 || newPassword.length > 25
        ? 'รหัสผ่านต้องมีความยาวระหว่าง 6 - 25 ตัวอักษร'
        : /[\u0E00-\u0E7F]/.test(newPassword)
        ? 'รหัสผ่านต้องไม่มีตัวอักษรภาษาไทย'
        : !hasLetter || !hasNumberOrSpecial
        ? 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษคู่กับตัวเลขหรือสัญลักษณ์พิเศษ'
        : '',
      confirmPassword: !confirmPassword
        ? 'กรุณายืนยันรหัสผ่านใหม่'
        : newPassword && newPassword !== confirmPassword
        ? 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน'
        : ''
    });

    if (!isValid) return;

    try {
      setSubmittingPassword(true);
      const res = await axios.post('/api/core/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword
      });

      if (res.data.status === 'success') {
        handleClose();
        AppSwal.fire({
          icon: 'success',
          title: 'เปลี่ยนรหัสผ่านสำเร็จ',
          text: res.data?.message || 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว',
          timer: 2000,
          showConfirmButton: false
        });
      }
    } catch (err: any) {
      console.error('❌ Change password error:', err);
      const msg = err.response?.data?.message || 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน';
      if (msg.includes('รหัสผ่านปัจจุบัน')) {
        setFieldError('currentPassword', msg);
        const el = document.getElementById('pwd-field-currentPassword');
        if (el) el.focus();
      } else {
        AppSwal.fire({
          icon: 'error',
          title: 'ผิดพลาด',
          text: msg,
          confirmButtonColor: '#EF4444'
        });
      }
    } finally {
      setSubmittingPassword(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 z-99999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 ${
        isClosing ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'
      }`}
    >
      <div
        className={`bg-white rounded-[2.5rem] shadow-25px border border-white/20 max-w-xl w-full p-8 md:p-10 ${
          isClosing ? 'swal-hide-animation' : 'swal-show-animation'
        }`}
      >
        <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm flex items-center justify-center shrink-0">
              <i className="fa-solid fa-key text-2xl"></i>
            </div>
            <div>
              <h3 className="font-black text-gray-800 text-2xl tracking-tight">เปลี่ยนรหัสผ่าน</h3>
              <p className="text-sm text-gray-500 font-bold mt-0.5">
                บัญชี : <span className="text-blue-600 font-black">{user?.username}</span> ({user?.firstName} {user?.lastName})
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onSubmit={handleChangePassword} noValidate className="space-y-5">
          {/* รหัสผ่านปัจจุบัน */}
          <div>
            <label htmlFor="pwd-field-currentPassword" className="block text-base font-black text-gray-700 mb-2">
              <i className="fa-solid fa-lock text-blue-500 mr-2"></i>รหัสผ่านปัจจุบัน <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="pwd-field-currentPassword"
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  clearFieldError('currentPassword');
                  setCurrentPassword(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                }}
                maxLength={25}
                placeholder="กรอกรหัสผ่านปัจจุบัน"
                className={`w-full ${currentPassword ? 'pl-4 pr-12' : 'px-4'} py-3.5 rounded-2xl text-base outline-none transition-all placeholder:text-gray-400 ${
                  fieldErrors.currentPassword
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
              />
              {Boolean(currentPassword) && (
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-base cursor-pointer p-1.5"
                >
                  <i className={`fa-solid ${showCurrent ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              )}
            </div>
            {fieldErrors.currentPassword && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {fieldErrors.currentPassword}
              </p>
            )}
          </div>

          {/* รหัสผ่านใหม่ */}
          <div>
            <label htmlFor="pwd-field-newPassword" className="block text-base font-black text-gray-700 mb-2">
              <i className="fa-solid fa-key text-blue-500 mr-2"></i>รหัสผ่านใหม่ <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="pwd-field-newPassword"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  clearFieldError('newPassword');
                  setNewPassword(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                }}
                maxLength={25}
                placeholder="กรอกรหัสผ่านใหม่"
                className={`w-full ${newPassword ? 'pl-4 pr-12' : 'px-4'} py-3.5 rounded-2xl text-base outline-none transition-all placeholder:text-gray-400 ${
                  fieldErrors.newPassword
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
              />
              {Boolean(newPassword) && (
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-base cursor-pointer p-1.5"
                >
                  <i className={`fa-solid ${showNew ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              )}
            </div>
            {fieldErrors.newPassword && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {fieldErrors.newPassword}
              </p>
            )}
          </div>

          {/* ยืนยันรหัสผ่านใหม่ */}
          <div>
            <label htmlFor="pwd-field-confirmPassword" className="block text-base font-black text-gray-700 mb-2">
              <i className="fa-solid fa-check-double text-blue-500 mr-2"></i>ยืนยันรหัสผ่านใหม่ <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="pwd-field-confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  clearFieldError('confirmPassword');
                  setConfirmPassword(e.target.value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?\s]/g, ''));
                }}
                maxLength={25}
                placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                className={`w-full ${confirmPassword ? 'pl-4 pr-12' : 'px-4'} py-3.5 rounded-2xl text-base outline-none transition-all placeholder:text-gray-400 ${
                  fieldErrors.confirmPassword
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
              />
              {Boolean(confirmPassword) && (
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-base cursor-pointer p-1.5"
                >
                  <i className={`fa-solid ${showConfirm ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                </button>
              )}
            </div>
            {fieldErrors.confirmPassword && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          {/* ความปลอดภัยของรหัสผ่าน */}
          <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-100 text-xs text-gray-600 space-y-1.5">
            <p className="font-black text-blue-800 text-sm mb-1.5 flex items-center gap-2">
              <i className="fa-solid fa-shield-halved text-blue-600"></i>
              ข้อกำหนดความปลอดภัยของรหัสผ่าน
            </p>
            <p className="flex items-center gap-2 font-medium">
              <i className={`fa-solid ${newPassword.length >= 6 && newPassword.length <= 25 ? 'fa-circle-check text-emerald-600' : 'fa-circle-dot text-gray-400'} text-xs`}></i>
              ความยาวระหว่าง 6 - 25 ตัวอักษร
            </p>
            <p className="flex items-center gap-2 font-medium">
              <i className={`fa-solid ${newPassword && !/[\u0E00-\u0E7F]/.test(newPassword) ? 'fa-circle-check text-emerald-600' : 'fa-circle-dot text-gray-400'} text-xs`}></i>
              ห้ามมีภาษาไทย
            </p>
            <p className="flex items-center gap-2 font-medium">
              <i className={`fa-solid ${/[a-zA-Z]/.test(newPassword) && /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword) ? 'fa-circle-check text-emerald-600' : 'fa-circle-dot text-gray-400'} text-xs`}></i>
              ต้องมีตัวอักษรภาษาอังกฤษคู่กับตัวเลขหรือสัญลักษณ์พิเศษ
            </p>
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submittingPassword}
              className="px-8 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black shadow-xl shadow-blue-600/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {submittingPassword ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  กำลังบันทึก...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-cloud-arrow-up"></i>
                  บันทึกรหัสผ่าน
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
