import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import liff from '@line/liff';
import { useAuth } from '../../context/AuthContext';
import { AppSwal } from '../../utils/swalConfig';

interface ConnectLineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStatusChange?: (isConnected: boolean) => void;
}

export const ConnectLineModal: React.FC<ConnectLineModalProps> = ({
  isOpen,
  onClose,
  onStatusChange
}) => {
  const { user, updateUserInfo, refreshUser } = useAuth();
  const [isClosing, setIsClosing] = useState(false);
  const [lineStatus, setLineStatus] = useState<{
    isConnected: boolean;
    line_user_id?: string;
    line_display_name?: string;
    line_picture_url?: string;
  }>({
    isConnected: false
  });
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [linkingLine, setLinkingLine] = useState(false);
  const [imgError, setImgError] = useState(false);

  const fetchLineStatus = async () => {
    try {
      setLoadingStatus(true);
      setImgError(false);
      const res = await axios.get('/api/core/staff/line-status');
      if (res.data.status === 'success') {
        const isConn = Boolean(res.data.isConnected);
        setLineStatus({
          isConnected: isConn,
          line_user_id: res.data.line_user_id,
          line_display_name: res.data.line_display_name,
          line_picture_url: res.data.line_picture_url
        });
        if (onStatusChange) onStatusChange(isConn);
      }
    } catch (e) {
      console.error('Error fetching LINE status :', e);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setIsClosing(false);
      fetchLineStatus();
    }
  }, [isOpen]);

  useEffect(() => {
    const checkPendingLineConnect = async () => {
      const hasPending = sessionStorage.getItem('line_connect_pending') === 'true';
      const search = window.location.search;
      const hasLineParams = search.includes('code=') || search.includes('liff.state=');

      if (hasPending || hasLineParams) {
        try {
          const configRes = await axios.get('/api/config');
          const liffId = configRes.data.liffId_staff;
          if (!liffId) return;

          await liff.init({ liffId });

          if (liff.isLoggedIn()) {
            const profile = await liff.getProfile();
            if (!profile?.userId) {
              throw new Error('ไม่สามารถดึงข้อมูล LINE User ID ได้');
            }

            const linkRes = await axios.post('/api/core/staff/line-connect', {
              lineUserId: profile.userId,
              displayName: profile.displayName || '',
              pictureUrl: profile.pictureUrl || ''
            });

            sessionStorage.removeItem('line_connect_pending');
            if (window.history.replaceState) {
              window.history.replaceState({}, document.title, '/overview');
            }

            if (linkRes.data.user) {
              updateUserInfo(linkRes.data.user);
            }
            await refreshUser();

            setLineStatus({
              isConnected: true,
              line_user_id: profile.userId,
              line_display_name: profile.displayName,
              line_picture_url: profile.pictureUrl
            });
            if (onStatusChange) onStatusChange(true);

            await AppSwal.fire({
              icon: 'success',
              title: 'เชื่อมต่อ LINE สำเร็จ',
              text: `เชื่อมต่อกับบัญชี LINE ${profile.displayName} เรียบร้อยแล้ว`,
              timer: 2500,
              showConfirmButton: false
            });
            fetchLineStatus();
          }
        } catch (e: any) {
          console.error('Error auto-linking LINE on redirect :', e);
          sessionStorage.removeItem('line_connect_pending');
          if (window.history.replaceState) {
            window.history.replaceState({}, document.title, '/overview');
          }
          AppSwal.fire({
            icon: 'error',
            title: 'เชื่อมต่อ LINE ไม่สำเร็จ',
            text: e.response?.data?.message || e.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ LINE'
          });
        }
      }
    };

    checkPendingLineConnect();
  }, []);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 240);
  };

  // เชื่อม LINE
  const handleLinkLineViaLiff = async () => {
    const isEligibleRole = user?.roleId === 4;
    if (!isEligibleRole) {
      AppSwal.fire({
        icon: 'warning',
        title: 'ไม่มีสิทธิ์ดำเนินการ',
        text: 'การเชื่อมต่อ LINE รองรับเฉพาะช่างเท่านั้น',
        confirmButtonColor: '#2563EB'
      });
      return;
    }
    try {
      setLinkingLine(true);
      const configRes = await axios.get('/api/config');
      const liffId = configRes.data.liffId_staff;
      if (!liffId) {
        AppSwal.fire({
          icon: 'warning',
          title: 'ยังไม่พร้อมให้บริการ',
          text: 'ระบบแจ้งเตือนผ่าน LINE ยังไม่พร้อมใช้งานในขณะนี้',
          confirmButtonColor: '#2563EB'
        });
        setLinkingLine(false);
        return;
      }

      await liff.init({ liffId });

      // Logout line
      if (lineStatus.isConnected) {
        try {
          if (liff.isLoggedIn()) {
            liff.logout();
          }
        } catch (_) {}
      }

      if (!liff.isLoggedIn()) {
        sessionStorage.setItem('line_connect_pending', 'true');
        const cleanRedirectUri = window.location.origin + '/overview';
        liff.login({ redirectUri: cleanRedirectUri });
        return;
      }

      const profile = await liff.getProfile();
      if (!profile?.userId) {
        throw new Error('ไม่สามารถดึงข้อมูล LINE User ID ได้ กรุณาลองใหม่อีกครั้ง');
      }

      const linkRes = await axios.post('/api/core/staff/line-connect', {
        lineUserId: profile.userId,
        displayName: profile.displayName || '',
        pictureUrl: profile.pictureUrl || ''
      });

      if (linkRes.data.user) {
        updateUserInfo(linkRes.data.user);
      }
      await refreshUser();

      setLineStatus({
        isConnected: true,
        line_user_id: profile.userId,
        line_display_name: profile.displayName,
        line_picture_url: profile.pictureUrl
      });
      if (onStatusChange) onStatusChange(true);

      handleClose();

      await AppSwal.fire({
        icon: 'success',
        title: 'เชื่อมต่อ LINE สำเร็จ',
        text: `เชื่อมต่อกับบัญชี LINE ${profile.displayName} เรียบร้อยแล้ว`,
        timer: 2500,
        showConfirmButton: false
      });
      fetchLineStatus();
    } catch (err: any) {
      console.error('❌ Link LINE error :', err);
      AppSwal.fire({
        icon: 'error',
        title: 'ไม่สามารถเชื่อมต่อได้',
        text: err.response?.data?.message || err.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ LINE'
      });
    } finally {
      setLinkingLine(false);
    }
  };

  // ยกเลิกต่อ LINE
  const handleUnlinkLine = async () => {
    const result = await AppSwal.fire({
      title: 'ยกเลิกการเชื่อมต่อ LINE?',
      text: 'คุณจะไม่ได้รับการแจ้งเตือนงานใหม่ผ่าน LINE อีกต่อไป',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ยืนยัน',
      cancelButtonText: 'ปิด',
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#E5E7EB'
    });

    if (result.isConfirmed) {
      try {
        setLinkingLine(true);
        await axios.post('/api/core/staff/line-disconnect');

        // Logout line
        try {
          if (liff.isLoggedIn()) {
            liff.logout();
          }
        } catch (_) {}

        setLineStatus({ isConnected: false });
        if (onStatusChange) onStatusChange(false);
        if (user) {
          updateUserInfo({
            ...user,
            line_user_id: undefined,
            line_display_name: undefined,
            line_picture_url: undefined
          });
        }
        await refreshUser();
        handleClose();

        await AppSwal.fire({
          icon: 'success',
          title: 'ยกเลิกสำเร็จ',
          text: 'ยกเลิกการเชื่อมต่อ LINE เรียบร้อยแล้ว',
          timer: 2000,
          showConfirmButton: false
        });
        fetchLineStatus();
      } catch (err: any) {
        console.error('❌ Unlink LINE error :', err);
        AppSwal.fire({
          icon: 'error',
          title: 'ผิดพลาด',
          text: err.response?.data?.message || 'ไม่สามารถยกเลิกการเชื่อมต่อได้'
        });
      } finally {
        setLinkingLine(false);
      }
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
        {/* Header */}
        <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#06C755] border border-emerald-100 shadow-sm flex items-center justify-center shrink-0 text-3xl">
              <i className="fa-brands fa-line"></i>
            </div>
            <div>
              <h3 className="font-black text-gray-800 text-2xl tracking-tight">การแจ้งเตือนผ่าน LINE</h3>
              <p className="text-sm text-gray-500 font-bold mt-0.5">
                บัญชี : <span className="text-blue-600 font-black">{user?.username}</span> ({user?.firstName} {user?.lastName})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Content */}
        {loadingStatus ? (
          <div className="py-12 text-center">
            <svg className="animate-spin h-8 w-8 text-[#06C755] mx-auto mb-3" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <p className="text-xs font-bold text-gray-400">กำลังตรวจสอบสถานะ...</p>
          </div>
        ) : lineStatus.isConnected ? (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-center">
              {(lineStatus.line_picture_url || user?.line_picture_url) && !imgError ? (
                <div className="relative w-16 h-16 mx-auto mb-3">
                  <img
                    src={lineStatus.line_picture_url || user?.line_picture_url}
                    alt={lineStatus.line_display_name || user?.line_display_name || 'LINE Profile'}
                    onError={() => setImgError(true)}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#06C755] shadow-lg shadow-[#06C755]/25"
                  />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#06C755] text-white flex items-center justify-center mx-auto mb-3 text-2xl shadow-lg shadow-[#06C755]/20">
                  <i className="fa-brands fa-line text-3xl"></i>
                </div>
              )}
              {(lineStatus.line_display_name || user?.line_display_name) && (
                <h4 className="font-black text-emerald-600">
                  เชื่อมต่อกับบัญชี : {lineStatus.line_display_name || user?.line_display_name}
                </h4>
              )}
              <p className="text-sm font-bold text-emerald-600 mt-1">
                ระบบจะส่งการแจ้งเตือนงานใหม่เข้าสู่ LINE ของคุณอัตโนมัติ
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={handleUnlinkLine}
                disabled={linkingLine}
                className="w-full py-3.5 px-4 rounded-2xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
              >
                <i className="fa-solid fa-link-slash"></i>
                <span>ยกเลิกการเชื่อมต่อ LINE</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="p-5 rounded-2xl bg-blue-50/60 border border-blue-100 text-left">
              <div className="flex items-center gap-2.5 text-blue-800 font-black mb-1.5">
                <i className="fa-solid fa-bell text-blue-600"></i>
                <span>รับการแจ้งเตือนบน LINE</span>
              </div>
              <p className="text-[14px] text-blue-900/80 leading-relaxed font-medium">
                เชื่อมต่อกับบัญชีเจ้าหน้าที่ เพื่อรับการแจ้งเตือนงานใหม่พร้อมรายละเอียดเข้า LINE ทันทีที่มีการมอบหมายงาน
              </p>
            </div>

            {/* Link Button */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleLinkLineViaLiff}
                disabled={linkingLine}
                className="w-full py-4 px-6 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] text-white font-black text-base shadow-xl shadow-[#06C755]/20 transition-all transform active:scale-95 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
              >
                {linkingLine ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    <span>กำลังเชื่อมต่อ...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-brands fa-line text-2xl"></i>
                    <span>เชื่อมต่อบัญชี LINE</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
