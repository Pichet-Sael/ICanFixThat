import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import OverviewMap from '../components/OverviewMap';
import { AppSwal } from '../utils/swalConfig';
import { getStatusBg, getStatusTextColor } from '../utils/statusConfig';
import { useAuth } from '../context/AuthContext';
import { useImageLightbox, ImageLightbox } from '../hooks/useImageSystem';

const RequestDetail: React.FC = () => {
  const { user } = useAuth();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [request, setRequest] = useState<any>(null);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [beforeImages, setBeforeImages] = useState<string[]>([]);
  const [afterImages, setAfterImages] = useState<string[]>([]);
  const [statusOptions, setStatusOptions] = useState<any[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSplitting, setIsSplitting] = useState(false);
  const {
    isLightboxOpen,
    lightboxImages,
    lightboxIndex,
    setLightboxIndex,
    openLightbox,
    closeLightbox
  } = useImageLightbox();

  const canManageRequests = Boolean(user?.permissions?.includes('REQUESTS_MANAGE'));
  const [isAIEnabled, setIsAIEnabled] = useState(true);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isClosingCancelModal, setIsClosingCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [activeRightTab, setActiveRightTab] = useState<'action' | 'history'>(canManageRequests ? 'action' : 'history');

  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
  const [isClosingRatingModal, setIsClosingRatingModal] = useState(false);
  const [ratingScore, setRatingScore] = useState<number>(0);
  const [ratingHoverScore, setRatingHoverScore] = useState<number>(0);
  const [ratingReview, setRatingReview] = useState<string>('');
  const [submittingRating, setSubmittingRating] = useState(false);

  const openRatingModal = () => {
    setRatingScore(0);
    setRatingHoverScore(0);
    setRatingReview('');
    setIsClosingRatingModal(false);
    setIsRatingModalOpen(true);
  };

  const closeRatingModal = () => {
    setIsClosingRatingModal(true);
    setTimeout(() => {
      setIsRatingModalOpen(false);
      setIsClosingRatingModal(false);
    }, 200);
  };

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingScore || ratingScore < 1 || ratingScore > 5) {
      AppSwal.fire({ icon: 'warning', title: 'กรุณาเลือกคะแนน', text: 'โปรดเลือกคะแนนความพึงพอใจ 1 - 5 ก่อนบันทึก' });
      return;
    }

    setSubmittingRating(true);
    try {
      await axios.post(`/api/core/requests/${id}/rating`, {
        rating: ratingScore,
        review: ratingReview.trim() || undefined
      });

      closeRatingModal();
      await AppSwal.fire({
        icon: 'success',
        title: 'บันทึกคะแนนเรียบร้อย',
        text: 'บันทึกคะแนนและข้อเสนอแนะเรียบร้อยแล้ว',
        timer: 2000,
        showConfirmButton: false
      });
      fetchData();
    } catch (err: any) {
      console.error('Error submitting rating:', err);
      AppSwal.fire({
        icon: 'error',
        title: 'ผิดพลาด',
        text: err?.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
      });
    } finally {
      setSubmittingRating(false);
    }
  };

  useEffect(() => {
    if (!canManageRequests) {
      setActiveRightTab('history');
    }
  }, [canManageRequests]);

  const fetchLogs = async () => {
    if (!id) return;
    try {
      setLoadingLogs(true);
      const res = await axios.get(`/api/core/requests/${id}/logs`);
      setActivityLogs(res.data || []);
    } catch (err) {
      console.error('Error fetching logs:', err);
      setActivityLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [reqRes, dupRes, imgRes, statusRes, configRes, settingsRes, staffRes] = await Promise.all([
        axios.get(`/api/core/requests/${id}`),
        axios.get(`/api/core/requests/${id}/duplicates`),
        axios.get(`/api/core/requests/${id}/image`),
        axios.get('/api/request-status'),
        axios.get('/api/config'),
        axios.get('/api/system-settings'),
        axios.get('/api/core/staff')
      ]);

      setRequest(reqRes.data);
      setDuplicates(dupRes.data || []);
      setBeforeImages(imgRes.data.before_images || []);
      setAfterImages(imgRes.data.after_images || []);
      setStatusOptions(statusRes.data || []);
      setStaffList(staffRes.data || []);
      setGoogleMapsApiKey(configRes.data.googleMapsApiKey);
      setIsAIEnabled(settingsRes.data.ai_enabled !== false);

      if (!canManageRequests || activeRightTab === 'history') {
        fetchLogs();
      }
    } catch (error) {
      console.error('Error fetching request detail:', error);
      AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: 'ไม่พบข้อมูลเรื่องร้องเรียน' });
      navigate('/requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  useEffect(() => {
    if (!canManageRequests || activeRightTab === 'history') {
      fetchLogs();
    }
  }, [id, activeRightTab, canManageRequests]);

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isClosingAssignModal, setIsClosingAssignModal] = useState(false);
  const [tempSelectedStaff, setTempSelectedStaff] = useState<string>('');
  const [staffSearchQuery, setStaffSearchQuery] = useState<string>('');

  const openAssignModal = () => {
    setTempSelectedStaff(request?.assigned_to ? String(request.assigned_to) : '');
    setStaffSearchQuery('');
    setIsClosingAssignModal(false);
    setIsAssignModalOpen(true);
  };

  const closeAssignModal = () => {
    setIsClosingAssignModal(true);
    setTimeout(() => {
      setIsAssignModalOpen(false);
      setIsClosingAssignModal(false);
    }, 200);
  };

  const handleConfirmAssign = async () => {
    const isChildRequest = Boolean(request?.parent_req_id) && request?.req_st_id !== 2;
    const currentStaffId = request?.assigned_to ? String(request.assigned_to) : '';
    
    if (isChildRequest && tempSelectedStaff !== currentStaffId && tempSelectedStaff !== '') {
      AppSwal.fire({
        icon: 'warning',
        title: 'ไม่สามารถเปลี่ยนช่างได้',
        text: 'เรื่องที่ซ้ำจะสืบทอดช่างผู้รับผิดชอบจากเรื่องหลักเท่านั้น'
      });
      return;
    }

    if (request?.assigned_to && !tempSelectedStaff) {
      AppSwal.fire({
        icon: 'warning',
        title: 'ไม่สามารถยกเลิกการมอบหมายได้',
        text: 'เรื่องที่มอบหมายช่างแล้ว สามารถเปลี่ยนช่างผู้รับผิดชอบเป็นคนอื่นได้เท่านั้น'
      });
      return;
    }

    const RESTRICTED_STATUS_IDS = [5, 7, 2, 4]; // 5 เสร็จสิ้น, 7 ยกเลิก, 2 รอตรวจสอบ, 4 รอตรวจรับงาน
    const currentStatusId = request?.req_st_id;
    let targetStatusId = currentStatusId;
    
    if (tempSelectedStaff && targetStatusId === 1) {
      targetStatusId = 3;
    }

    const isRestrictedStatus = RESTRICTED_STATUS_IDS.includes(currentStatusId);

    if (isRestrictedStatus && tempSelectedStaff !== currentStaffId && tempSelectedStaff !== '') {
      AppSwal.fire({
        icon: 'warning',
        title: 'ไม่สามารถมอบหมายช่างได้',
        text: 'ไม่สามารถมอบหมายหรือเปลี่ยนช่างในสถานะนี้ได้'
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post('/api/update-status', {
        requestId: id,
        status: targetStatusId,
        assignedTo: tempSelectedStaff ? parseInt(tempSelectedStaff) : null,
        note: ''
      });

      setIsAssignModalOpen(false);
      setIsClosingAssignModal(false);

      await AppSwal.fire({ 
        icon: 'success', 
        title: 'สำเร็จ', 
        text: res.data?.message || 'บันทึกการมอบหมายเรียบร้อยแล้ว', 
        timer: 2000, 
        showConfirmButton: false 
      });
      fetchData();
    } catch (error: any) {
      console.error('Error assigning staff:', error);
      if (!error._isHandled) {
        const message = error.response?.data?.message || 'ไม่สามารถมอบหมายช่างได้';
        AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDuplicate = async () => {
    if (!request?.parent_req_id) return;
    
    setIsConfirming(true);
    try {
      const parentRes = await axios.get(`/api/core/requests/${request.parent_req_id}`);
      const parentStatusId = parentRes.data.req_st_id || parentRes.data.status;

      const res = await axios.post('/api/update-status', {
        requestId: id,
        status: parentStatusId,
        parentRequestId: request.parent_req_id
      });

      AppSwal.fire({ 
        icon: 'success', 
        title: 'ยืนยันสำเร็จ', 
        text: res.data?.message || `รวมเรื่องนี้เข้ากับ ID ${request.parent_req_id} เรียบร้อยแล้ว`,
        timer: 2000, 
        showConfirmButton: false 
      });
      fetchData();
    } catch (error: any) {
      console.error('Error merging duplicate:', error);
      if (!error._isHandled) {
        const message = error.response?.data?.message || 'ไม่สามารถรวมเรื่องได้';
        AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: message });
      }
    } finally {
      setIsConfirming(false);
    }
  };

  const handleNotDuplicate = async () => {
    setIsSplitting(true);
    try {
      const res = await axios.post('/api/update-status', {
        requestId: id,
        status: 1,
        clearParent: true
      });

      AppSwal.fire({ 
        icon: 'success', 
        title: 'ดำเนินการสำเร็จ', 
        text: res.data?.message || 'แยกเรื่องนี้ออกมาเป็นรายการใหม่เรียบร้อยแล้ว',
        timer: 2000, 
        showConfirmButton: false 
      });
      fetchData();
    } catch (error: any) {
      console.error('Error splitting duplicate:', error);
      if (!error._isHandled) {
        const message = error.response?.data?.message || 'ไม่สามารถดำเนินการได้';
        AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: message });
      }
    } finally {
      setIsSplitting(false);
    }
  };

  const openCancelModal = () => {
    setCancelReason('');
    setCancelError('');
    setIsClosingCancelModal(false);
    setIsCancelModalOpen(true);
  };

  const closeCancelModal = () => {
    setIsClosingCancelModal(true);
    setTimeout(() => {
      setIsCancelModalOpen(false);
      setIsClosingCancelModal(false);
      setCancelReason('');
      setCancelError('');
    }, 200);
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReason.trim()) {
      setCancelError('กรุณาระบุเหตุผลในการยกเลิกเรื่องร้องเรียน');
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post('/api/update-status', {
        requestId: id,
        status: 7,
        note: `เจ้าหน้าที่ยกเลิกเรื่องร้องเรียน : ${cancelReason.trim()}`
      });

      setIsCancelModalOpen(false);
      setCancelReason('');
      setCancelError('');
      await AppSwal.fire({
        icon: 'success',
        title: 'ยกเลิกเรื่องร้องเรียนสำเร็จ',
        text: res.data?.message || 'สถานะถูกปรับเป็น "ยกเลิก" เรียบร้อยแล้ว',
        timer: 2000,
        showConfirmButton: false
      });
      fetchData();
    } catch (error: any) {
      console.error('Error cancelling request:', error);
      if (!error._isHandled) {
        const message = error.response?.data?.message || 'ไม่สามารถยกเลิกเรื่องร้องเรียนได้';
        setCancelError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };



  const formatTimeSince = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr.includes('T') ? dateStr + '+07:00' : dateStr + 'T00:00:00+07:00');
    const now = new Date();
    let seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (seconds < 0) seconds = 0;
    
    if (seconds < 60) return 'เมื่อสักครู่';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `เมื่อ ${minutes} นาทีที่แล้ว`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `เมื่อ ${hours} ชั่วโมงที่แล้ว`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `เมื่อ ${days} วันที่แล้ว`;
    
    return date.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' });
  };

  const getActionMeta = (actionType: string) => {
    switch (actionType) {
      case 'CREATED':
        return {
          label: 'สร้างเรื่องใหม่',
          icon: 'fa-solid fa-file-circle-plus',
          color: 'text-amber-800 bg-amber-100 border-amber-200'
        };
      case 'MERGE':
        return {
          label: 'รวมเรื่องซ้ำ',
          icon: 'fa-solid fa-code-merge',
          color: 'text-purple-600 bg-purple-50 border-purple-200'
        };
      case 'SPLIT':
        return {
          label: 'แยกเรื่องเดี่ยว',
          icon: 'fa-solid fa-code-branch',
          color: 'text-orange-600 bg-orange-50 border-orange-200'
        };
      case 'ASSIGN':
        return {
          label: 'มอบหมายช่าง',
          icon: 'fa-solid fa-user-gear',
          color: 'text-blue-600 bg-blue-50 border-blue-200'
        };
      case 'SUBMIT':
        return {
          label: 'ส่งมอบงาน',
          icon: 'fa-solid fa-file-arrow-up',
          color: 'text-violet-600 bg-violet-50 border-violet-200'
        };
      case 'REWORK':
        return {
          label: 'สั่งแก้ไขงาน',
          icon: 'fa-solid fa-triangle-exclamation',
          color: 'text-amber-600 bg-amber-50 border-amber-200'
        };
      case 'APPROVE':
        return {
          label: 'อนุมัติปิดงาน',
          icon: 'fa-solid fa-circle-check',
          color: 'text-emerald-600 bg-emerald-50 border-emerald-200'
        };
      case 'CANCEL':
        return {
          label: 'ยกเลิกเรื่อง',
          icon: 'fa-solid fa-ban',
          color: 'text-red-600 bg-red-50 border-red-200'
        };
      case 'RATING':
        return {
          label: 'ประเมินความพึงพอใจ',
          icon: 'fa-solid fa-star',
          color: 'text-amber-700 bg-amber-50 border-amber-200'
        };
      default:
        return {
          label: actionType,
          icon: 'fa-solid fa-circle-info',
          color: 'text-gray-600 bg-gray-50 border-gray-200'
        };
    }
  };

  const getActionBorderColor = (actionType: string) => {
    switch (actionType) {
      case 'CREATED': return 'border-l-amber-500';
      case 'MERGE': return 'border-l-purple-500';
      case 'SPLIT': return 'border-l-orange-500';
      case 'ASSIGN': return 'border-l-blue-500';
      case 'SUBMIT': return 'border-l-violet-500';
      case 'REWORK': return 'border-l-amber-500';
      case 'APPROVE': return 'border-l-emerald-500';
      case 'CANCEL': return 'border-l-red-500';
      case 'RATING': return 'border-l-amber-400';
      default: return 'border-l-gray-400';
    }
  };

  if (loading) return (
    <MainLayout>
      <div className="flex flex-col justify-center items-center h-[60vh] gap-4">
        <svg className="animate-spin h-12 w-12 text-white" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <p className="text-white font-medium">กำลังโหลดข้อมูล...</p>
      </div>
    </MainLayout>
  );

  const getDefaultBackTarget = () => {
    const fromPath = (location.state as any)?.from;
    if (fromPath) return fromPath;
    if (user?.permissions?.includes('REQUESTS_VIEW')) return '/requests';
    if (user?.permissions?.includes('TASKS_VIEW')) return '/tasks';
    if (user?.permissions?.includes('MANAGER_VIEW')) return '/manager';
    return '/overview';
  };

  const getBackText = () => {
    if (request?.parent_req_id && request?.req_st_id !== 2) {
      return 'กลับไปเรื่องหลัก';
    }
    const target = getDefaultBackTarget();
    if (target === '/tasks') return 'กลับไปหน้างานช่าง';
    if (target === '/manager') return 'กลับไปหน้างานหัวหน้า';
    if (target === '/requests') return 'กลับไปหน้ารายการ';
    return 'ย้อนกลับ';
  };

  const handleBack = () => {
    const defaultTarget = getDefaultBackTarget();
    if (request?.parent_req_id && request?.req_st_id !== 2) {
      navigate(`/requests/${request.parent_req_id}`, { 
        state: { from: (location.state as any)?.from || defaultTarget } 
      });
    } else {
      navigate(defaultTarget);
    }
  };

  if (loading || !request) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mb-4"></div>
          <p className="text-gray-500 font-bold text-sm">กำลังโหลดข้อมูลเรื่องร้องเรียน...</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout hideHeader={isLightboxOpen}>
      <div className="pb-10">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between px-2">
          <button 
            onClick={handleBack} 
            className="flex items-center gap-3 bg-white/80 backdrop-blur-md px-5 py-2.5 rounded-2xl shadow-sm border border-white/50 hover:bg-white hover:shadow-md hover:scale-105 active:scale-95 transition-all group cursor-pointer"
          >
            <i className="fa-solid fa-chevron-left text-blue-600 group-hover:-translate-x-1 transition-transform"></i>
            <span className="text-gray-600 font-black text-sm uppercase tracking-tight">
              {getBackText()}
            </span>
          </button>
        </div>

            {/* Alert */}
            {request?.req_st_id === 2 && request?.parent_req_id && (
            <div className="mb-8 bg-orange-50 border border-orange-200 rounded-[2rem] p-6 shadow-sm flex items-center gap-6 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="bg-orange-500 p-4 rounded-2xl shadow-lg shadow-orange-500/20 shrink-0">
              <i className="fa-solid fa-magnifying-glass-chart text-white text-2xl"></i>
            </div>
            <div className="flex-1">
              <h4 className="text-orange-900 font-black text-lg leading-tight mb-1">ต้องการการตรวจสอบจากเจ้าหน้าที่</h4>
              <p className="text-orange-800/80 font-medium text-sm">
                {request.ai_confidence !== null ? (
                  <>
                    AI ตรวจพบความเป็นไปได้ว่าเรื่องนี้อาจซ้ำซ้อน (
                    <span 
                      onClick={() => navigate(`/requests/${request.parent_req_id}`, { state: { from: (location.state as any)?.from || '/requests' } })}
                      className="font-bold underline hover:text-orange-950 cursor-pointer"
                    >
                      {request.parent_req_id}
                    </span>
                    ) แต่คะแนนความมั่นใจต่ำกว่า 80% กรุณาเปรียบเทียบข้อมูล และกดยืนยันหากเรื่องนี้ซ้ำซ้อนจริง
                  </>
                ) : (
                  <>
                    ระบบตรวจพบเรื่องร้องเรียนในพิกัดและเวลาใกล้เคียง (
                    <span 
                      onClick={() => navigate(`/requests/${request.parent_req_id}`, { state: { from: (location.state as any)?.from || '/requests' } })}
                      className="font-bold underline hover:text-orange-950 cursor-pointer"
                    >
                      {request.parent_req_id}
                    </span>
                    ) ในโหมดปิด AI กรุณาเปรียบเทียบข้อมูล และกดยืนยันหากเรื่องนี้ซ้ำซ้อนจริง
                  </>
                )}
              </p>
            </div>
            <div className="shrink-0 flex gap-2">
              <button
                onClick={handleNotDuplicate}
                disabled={isConfirming || isSplitting}
                className="bg-white hover:bg-gray-50 text-orange-600 font-black text-[10px] px-5 py-2.5 rounded-xl border border-orange-200 shadow-sm transition-all active:scale-95 uppercase tracking-widest flex items-center gap-2 min-w-[130px] justify-center"
              >
                {isSplitting ? (
                  <svg className="animate-spin h-3 w-3 text-orange-600" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : <i className="fa-solid fa-circle-xmark"></i>}
                {isSplitting ? 'กำลังแยกเรื่อง...' : 'ไม่ใช่เรื่องซ้ำ'}
              </button>
              <button
                onClick={handleConfirmDuplicate}
                disabled={isConfirming || isSplitting}
                className="bg-orange-600 hover:bg-orange-700 text-white font-black text-[10px] px-5 py-2.5 rounded-xl shadow-lg shadow-orange-600/20 transition-all active:scale-95 flex items-center gap-2 uppercase tracking-widest min-w-[130px] justify-center"
              >
                {isConfirming ? (
                  <svg className="animate-spin h-3 w-3 text-white" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : <i className="fa-solid fa-check-double"></i>}
                {isConfirming ? 'กำลังรวมเรื่อง...' : 'ยืนยันเรื่องซ้ำ'}
              </button>
            </div>
            </div>
            )}

            {/* Call Center Alert */}
            {!request?.is_rated && request?.channel === 'CALL' && request?.req_st_id === 5 && (
              <div className="mb-8 bg-amber-50 border border-amber-200 rounded-[2rem] p-6 shadow-sm flex flex-col md:flex-row items-center gap-6 animate-in fade-in slide-in-from-top-4 duration-500">
                <div className="bg-amber-500 p-4 rounded-2xl shadow-lg shadow-amber-500/20 shrink-0">
                  <i className="fa-solid fa-headset text-white text-2xl"></i>
                </div>
                <div className="flex-1 text-center md:text-left">
                  <h4 className="text-amber-900 font-black text-lg leading-tight mb-1">โทรสอบถามความพึงพอใจประชาชน</h4>
                  <p className="text-amber-800/80 font-medium text-sm">
                    เรื่องร้องเรียนนี้ดำเนินการเสร็จสิ้นแล้ว กรุณาโทรสอบถามความพึงพอใจและบันทึกคะแนนแทน
                  </p>
                </div>
                <div className="shrink-0 flex gap-2">
                  {request?.phone ? (
                    <a 
                      href={`tel:${request.phone.trim()}`}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/20 transition-all active:scale-95 flex items-center gap-2 min-w-[100px] justify-center cursor-pointer whitespace-nowrap"
                    >
                      <i className="fa-solid fa-phone"></i>
                      <span>โทร</span>
                    </a>
                  ) : (
                    <span className="text-xs font-bold text-gray-400 bg-white border border-gray-200 px-4 py-2.5 rounded-xl flex items-center justify-center">
                      ไม่ระบุเบอร์โทร
                    </span>
                  )}

                  {canManageRequests && (
                    <button
                      type="button"
                      onClick={openRatingModal}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-amber-600/20 transition-all active:scale-95 flex items-center gap-2 min-w-[130px] justify-center cursor-pointer whitespace-nowrap"
                    >
                      <i className="fa-solid fa-star"></i>
                      <span>บันทึกคะแนน</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white rounded-[2.5rem] shadow-xl p-8 border border-white/20">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                <div className="flex items-start gap-6">
                  <div className="w-16 h-16 rounded-3xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-file-invoice text-white text-3xl"></i>
                  </div>
                  <div>
                    <h1 className="text-3xl font-black text-gray-800 leading-tight mb-2">{request.topic}</h1>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-xs font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-xl border border-blue-100 whitespace-nowrap inline-block">
                        ID : {request.req_id}
                      </span>
                      {request.channel === 'CALL' ? (
                        <span className="text-xs font-black text-slate-700 bg-slate-100 border border-slate-300 px-3 py-1 rounded-xl whitespace-nowrap inline-flex items-center gap-1.5 shadow-xs">
                          <i className="fa-solid fa-phone text-xs text-slate-600"></i> Call Center
                        </span>
                      ) : (
                        <span className="text-xs font-black text-emerald-500 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl whitespace-nowrap inline-flex items-center gap-1.5">
                          <i className="fa-brands fa-line text-xs"></i> LINE OA
                        </span>
                      )}

                      {request.parent_req_id && request.req_st_id !== 2 && (
                        <span className="inline-flex items-center gap-1.5 bg-purple-50 text-purple-700 px-3 py-1 rounded-xl border border-purple-200/60 text-xs font-bold whitespace-nowrap">
                          <i className="fa-solid fa-link text-purple-600 text-xs"></i>
                          พ่วงอยู่กับเรื่องหลัก :{' '}
                          <span
                            onClick={() => navigate(`/requests/${request.parent_req_id}`, { state: { from: (location.state as any)?.from || '/requests' } })}
                            className="font-black text-purple-900 underline hover:text-blue-700 cursor-pointer whitespace-nowrap"
                          >
                            {request.parent_req_id}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-gray-500 font-medium">แจ้งเมื่อ : {new Date(request.created_at + '+07:00').toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</p>
                  </div>
                </div>
                <div className="shrink-0">
                  <span className={`${getStatusBg(request.req_st_id)} text-[10px] px-5 py-2.5 rounded-2xl font-black uppercase tracking-[0.1em] shadow-xs border border-white/50 inline-block`}>
                    {request.status}
                  </span>
                </div>
              </div>

              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 pt-8 border-t border-gray-50">
                <div>
                  <p className="text-blue-600 text-sm font-black uppercase tracking-wider mb-1.5">ผู้แจ้งเรื่อง</p>
                  <p className="text-gray-800 font-bold text-lg">{request.full_name || '-'}</p>
                </div>
                <div>
                  <p className="text-blue-600 text-sm font-black uppercase tracking-wider mb-1.5">เบอร์โทรศัพท์</p>
                  <p className="text-gray-800 font-bold text-lg">{request.phone || '-'}</p>
                </div>

                <div>
                  <p className="text-blue-600 text-sm font-black uppercase tracking-wider mb-1.5">วัน/เวลาที่เกิดเหตุ</p>
                  <p className="text-gray-800 font-bold text-lg">
                    {new Date(request.incident_date + 'T00:00:00+07:00').toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })} {request.incident_time}
                  </p>
                </div>
                <div>
                  <p className="text-blue-600 text-sm font-black uppercase tracking-wider mb-1.5 flex items-center gap-1">ช่างผู้รับผิดชอบ</p>
                  {request.assigned_full_name ? (
                    <p className="text-gray-800 font-bold text-lg">{request.assigned_full_name}</p>
                  ) : (
                    <p className="text-gray-400 text-lg font-normal">ยังไม่ได้มอบหมาย</p>
                  )}
                </div>
                <div>
                  <p className="text-emerald-500 text-sm font-black uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <i className="fa-solid fa-clock-rotate-left"></i> อัปเดตล่าสุด
                  </p>
                  <p className="text-gray-800 font-bold text-lg">
                    {new Date((request.updated_at || request.created_at) + '+07:00').toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} น.{' '}
                    <span className="text-emerald-500 text-xs font-bold font-sans">({formatTimeSince(request.updated_at || request.created_at)})</span>
                  </p>
                </div>
                <div className="md:col-span-2">
                  <p className="text-blue-600 text-sm font-black uppercase tracking-wider mb-1.5">สถานที่เกิดเหตุ</p>
                  <p className="text-gray-800 font-bold text-lg leading-relaxed">{request.location || '-'}</p>
                </div>
              </div>
            </div>

            {/* Before After */}
            <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-white/20">
              <div className="p-6 md:p-8 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4 bg-slate-50/60">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-xl shadow-lg shadow-blue-600/20 shrink-0">
                    <i className="fa-solid fa-list-check"></i>
                  </div>
                  <div>
                    <h3 className="font-black text-gray-800 text-xl tracking-tight">ผลการดำเนินงาน</h3>
                    <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-0.5">Operational Results</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-gray-100">
                
                {/* ก่อนแก้ไข */}
                <div className="p-6 md:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xs shadow-xs border border-blue-100">
                        <i className="fa-solid fa-camera"></i>
                      </div>
                      <h4 className="font-black text-gray-800 text-base tracking-tight">ก่อนแก้ไข (ผู้แจ้ง)</h4>
                    </div>

                    <div className="mb-5">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                        <i className="fa-solid fa-align-left text-blue-500"></i>
                        รายละเอียดปัญหา
                      </label>
                      <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap font-medium shadow-2xs">
                        {request.details || 'ไม่มีการระบุรายละเอียดเพิ่มเติม'}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2.5 block flex items-center gap-1.5">
                        <i className="fa-solid fa-image text-blue-500"></i>
                        รูปภาพประกอบ
                      </label>
                      {beforeImages.length > 0 ? (
                        <div className="grid grid-cols-3 gap-3">
                          {beforeImages.map((img, idx) => (
                            <div 
                              key={idx} 
                              onClick={() => openLightbox(beforeImages, idx)} 
                              className="aspect-square rounded-2xl overflow-hidden border-2 border-gray-100 shadow-xs cursor-zoom-in hover:scale-105 transition-all"
                            >
                              <img src={img} alt={`Before Repair ${idx + 1}`} className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-6 bg-slate-50/50 rounded-2xl border-2 border-dashed border-gray-200">
                          <p className="text-sm font-medium text-gray-400">
                            {request?.channel === 'CALL' ? 'ไม่มีรูปภาพ (แจ้งเรื่องผ่าน Call Center)' : 'ไม่มีการแนบรูปภาพ'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* หลังแก้ไข */}
                <div className="p-6 md:p-8 flex flex-col justify-between bg-slate-50/30">
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs shadow-xs border border-emerald-100">
                        <i className="fa-solid fa-screwdriver-wrench"></i>
                      </div>
                      <h4 className="font-black text-gray-800 text-base tracking-tight">หลังแก้ไข (ผลงานเจ้าหน้าที่)</h4>
                    </div>

                    <div className="mb-5">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                        <i className="fa-solid fa-clipboard-check text-emerald-500"></i>
                        บันทึกการส่งมอบงาน
                      </label>
                      {request?.submission_note ? (
                        <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap font-medium shadow-2xs">
                          {request.submission_note}
                        </div>
                      ) : (
                        <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 text-gray-400 text-sm font-medium shadow-2xs">
                          {request?.req_st_id === 5 || request?.req_st_id === 4 
                            ? 'ไม่มีบันทึกการส่งมอบงาน' 
                            : 'อยู่ระหว่างดำเนินการ'}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2.5 block flex items-center gap-1.5">
                        <i className="fa-solid fa-circle-check text-emerald-500"></i>
                        รูปภาพผลงาน
                      </label>
                      {afterImages.length > 0 ? (
                        <div className="grid grid-cols-3 gap-3">
                          {afterImages.map((img, idx) => (
                            <div 
                              key={idx} 
                              onClick={() => openLightbox(afterImages, idx)} 
                              className="aspect-square rounded-2xl overflow-hidden border-2 border-gray-100 shadow-xs cursor-zoom-in hover:scale-105 transition-all"
                            >
                              <img src={img} alt={`After Repair ${idx + 1}`} className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-6 bg-slate-50/50 rounded-2xl border-2 border-dashed border-gray-200">
                          <p className="text-sm font-medium text-gray-400">
                            {request?.req_st_id === 5 || request?.req_st_id === 4 
                              ? 'ไม่มีการแนบรูปภาพผลงาน' 
                              : 'อยู่ระหว่างดำเนินการ'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Rating Card */}
            {request.is_rated && (
              <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-white/20">
                <div className="p-6 md:p-8 bg-slate-50/60 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center text-xl shadow-lg shadow-amber-500/20 shrink-0">
                      <i className="fa-solid fa-star"></i>
                    </div>
                    <div>
                      <h3 className="font-black text-gray-800 text-xl tracking-tight">ผลการประเมินความพึงพอใจ</h3>
                      <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-0.5">Satisfaction Rating</p>
                    </div>
                  </div>

                  <div>
                    {request.channel === 'LINE' ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black bg-[#06C755]/10 text-[#06C755] border border-[#06C755]/20 shadow-xs">
                        <i className="fa-brands fa-line text-sm"></i>
                        ประเมินผ่าน LINE OA
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black bg-blue-50 text-blue-600 border border-blue-100 shadow-xs">
                        <i className="fa-solid fa-phone-volume text-xs"></i>
                        โทรประเมินโดย {request.rated_by_name || 'ธุรการส่วนกลาง'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-6 md:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/60">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <i 
                            key={star} 
                            className={`fa-solid fa-star text-2xl md:text-3xl ${
                              star <= (request.rating_score || 0) 
                                ? 'text-amber-400 drop-shadow-[0_2px_4px_rgba(251,191,36,0.3)]' 
                                : 'text-gray-200'
                            }`}
                          ></i>
                        ))}
                      </div>
                      <span className="text-base md:text-lg font-black text-gray-800 tracking-tight">
                        {request.rating_score || 0} / 5 ดาว
                      </span>
                    </div>

                    {request.rated_at && (
                      <div className="text-xs font-bold text-gray-400">
                        {new Date(request.rated_at + '+07:00').toLocaleString('th-TH', {
                          timeZone: 'Asia/Bangkok',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })} น.
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                      <i className="fa-solid fa-comment-dots text-amber-500"></i>
                      ความคิดเห็นและข้อเสนอแนะ
                    </label>
                    {request.rating_review ? (
                      <div className="bg-amber-50/40 p-4 md:p-5 rounded-2xl border border-amber-200/60 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap font-medium shadow-2xs">
                        {request.rating_review}
                      </div>
                    ) : (
                      <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 text-gray-400 text-sm font-medium shadow-2xs">
                        ไม่มีข้อเสนอแนะเพิ่มเติม
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Map */}
            {request.latitude && request.longitude && (
              <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden border border-white/20 flex flex-col min-h-[500px]">
                <div className="p-6 md:p-8 bg-slate-50/60 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-map-location-dot text-white text-lg"></i>
                    </div>
                    <div>
                      <h2 className="font-black text-gray-800 text-xl tracking-tight">พิกัดสถานที่เกิดเหตุ</h2>
                      <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-0.5">Spatial Location</p>
                    </div>
                  </div>
                </div>
                <div className="flex-1 relative min-h-[400px]">
                  <OverviewMap 
                    data={[request]} 
                    mode="marker" 
                    apiKey={googleMapsApiKey} 
                  />
                </div>
              </div>
            )}

          </div>

          {/* Sidebar */}
          <div className="space-y-8">
            <div className="bg-white rounded-[2.5rem] shadow-xl p-6 md:p-8 border border-white/20 sticky top-8">
              {/* Tab Navigation */}
              {canManageRequests ? (
                <div className="flex bg-gray-100/80 p-1 rounded-2xl mb-6">
                  <button
                    type="button"
                    onClick={() => setActiveRightTab('action')}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs md:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      activeRightTab === 'action'
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-white/50'
                    }`}
                  >
                    <i className="fa-solid fa-user-gear"></i>
                    <span>จัดการ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRightTab('history')}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs md:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      activeRightTab === 'history'
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                        : 'text-gray-500 hover:text-gray-900 hover:bg-white/50'
                    }`}
                  >
                    <i className="fa-solid fa-clock-rotate-left"></i>
                    <span>ประวัติ</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 pb-4 mb-6 border-b border-gray-100">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center text-base shadow-md shadow-blue-600/20 shrink-0">
                    <i className="fa-solid fa-clock-rotate-left"></i>
                  </div>
                  <div>
                    <h3 className="font-black text-gray-800 text-base tracking-tight">ประวัติการดำเนินงาน</h3>
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest">Activity History</p>
                  </div>
                </div>
              )}

              {/* Action Card */}
              {canManageRequests && activeRightTab === 'action' && (
                <div className="space-y-6">
                  {(() => {
                    const isStaffDisabled = (Boolean(request?.parent_req_id) && request?.req_st_id !== 2) || [5, 7, 2, 4].includes(request?.req_st_id);
                    const currentStaff = staffList.find(s => String(s.user_id) === String(request?.assigned_to));
                    const pendingCount = currentStaff?.pending_tasks !== undefined ? Number(currentStaff.pending_tasks) : 0;
                    const hasAssignedStaff = Boolean(request?.assigned_full_name);
                    const displayStaffName = currentStaff?.full_name || request?.assigned_full_name || 'เจ้าหน้าที่';
                    const displayStaffRole = currentStaff?.role_name || request?.assigned_role_name || 'เจ้าหน้าที่';

                    return (
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-black text-gray-500 uppercase tracking-wider ml-1 mb-2.5 block">
                            ช่างผู้รับผิดชอบงาน
                          </label>

                          {currentStaff ? (
                            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80 shadow-xs flex items-center justify-between">
                              <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20 flex items-center justify-center text-lg font-bold shrink-0">
                                  <i className="fa-solid fa-screwdriver-wrench"></i>
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-black text-gray-800">
                                      {currentStaff.full_name}
                                    </p>
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-200">
                                      {currentStaff.role_name || request?.assigned_role_name || 'เจ้าหน้าที่'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-bold text-gray-500 mt-0.5">
                                    {pendingCount === 0 ? (
                                      <span className="text-emerald-600">ว่าง</span>
                                    ) : (
                                      <span className="text-amber-600">รอทำ {pendingCount} งาน</span>
                                    )}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : hasAssignedStaff ? (
                            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200/80 shadow-xs flex items-center justify-between">
                              <div className="flex items-center gap-3.5">
                                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/20 flex items-center justify-center text-lg font-bold shrink-0">
                                  <i className="fa-solid fa-screwdriver-wrench"></i>
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-black text-gray-800">
                                      {displayStaffName}
                                    </p>
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-200">
                                      {displayStaffRole}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-bold text-gray-400 mt-0.5">
                                    {request?.assigned_to ? 'เจ้าหน้าที่ผู้รับผิดชอบ (บัญชีถูกระงับ/ปิดใช้งาน)' : 'เจ้าหน้าที่ผู้รับผิดชอบ (บัญชีถูกลบ)'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="p-6 rounded-2xl bg-gray-50/80 border border-dashed border-gray-300 text-center">
                              <div className="w-12 h-12 rounded-2xl bg-gray-200 text-gray-500 flex items-center justify-center mx-auto mb-2.5 text-xl">
                                <i className="fa-solid fa-user-clock"></i>
                              </div>
                              <p className="text-sm font-black text-gray-400 font-medium">ยังไม่ได้มอบหมายช่าง</p>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isStaffDisabled}
                          onClick={openAssignModal}
                          className={`w-full py-4 rounded-2xl text-white font-black text-base shadow-xl transition-all transform active:scale-95 flex items-center justify-center gap-2.5 ${
                            isStaffDisabled
                              ? 'bg-gray-400 text-white/50 cursor-not-allowed shadow-none'
                              : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20 cursor-pointer'
                          }`}
                        >
                          <i className={`fa-solid ${hasAssignedStaff ? 'fa-user-gear' : 'fa-user-plus'} text-lg`}></i>
                          <span>{hasAssignedStaff ? 'เปลี่ยนช่างผู้รับผิดชอบ' : 'มอบหมายช่าง'}</span>
                        </button>

                        {Boolean(request?.parent_req_id) && request?.req_st_id !== 2 ? (
                          <p className="text-xs text-blue-600 font-semibold mt-2 ml-1 flex items-center gap-1.5">
                            <i className="fa-solid fa-circle-info"></i>
                            ช่างผู้รับผิดชอบถูกสืบทอดมาจากเรื่องหลัก ({request.parent_req_id})
                          </p>
                        ) : [5, 7, 2, 4].includes(request?.req_st_id) ? (
                          <p className="text-xs text-blue-600 font-semibold mt-2 ml-1 flex items-center gap-1.5">
                            <i className="fa-solid fa-circle-info"></i>
                            ไม่สามารถมอบหมายช่างในสถานะ "{statusOptions.find(s => s.req_st_id === request?.req_st_id)?.req_st_name || request?.status}" ได้
                          </p>
                        ) : null}
                      </div>
                    );
                  })()}

                  {user?.permissions?.includes('REQUESTS_MANAGE') && [1, 2].includes(request?.req_st_id) && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={openCancelModal}
                        disabled={submitting}
                        className="text-xs text-red-500 hover:text-red-700 font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:underline py-1 px-2 rounded-lg"
                      >
                        ยกเลิกเรื่องร้องเรียน
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Activity Logs */}
              {(!canManageRequests || activeRightTab === 'history') && (
                <div>
                  {loadingLogs ? (
                    <div className="py-14 flex flex-col items-center justify-center text-gray-400">
                      <svg className="animate-spin h-7 w-7 text-blue-600 mb-2.5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <p className="text-xs text-gray-400 font-medium">กำลังโหลดประวัติการดำเนินงาน...</p>
                    </div>
                  ) : activityLogs.length > 0 ? (
                    <div className="max-h-[520px] overflow-y-auto pr-1 space-y-3">
                      {activityLogs.map((log: any, idx: number) => {
                        const meta = getActionMeta(log.action_type);
                        const leftBorderClass = getActionBorderColor(log.action_type);

                        return (
                          <div 
                            key={log.log_id || idx} 
                            className={`bg-gray-50/80 hover:bg-gray-50 rounded-2xl p-4 border border-gray-100 border-l-4 ${leftBorderClass} transition-all shadow-xs text-left`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border tracking-wider flex items-center gap-1.5 ${meta.color}`}>
                                <i className={`${meta.icon} text-[9px]`}></i>
                                {meta.label}
                              </span>
                              <span className="text-[11px] font-bold text-gray-400">
                                {new Date(log.created_at + '+07:00').toLocaleString('th-TH', {
                                  timeZone: 'Asia/Bangkok',
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })} น.
                              </span>
                            </div>

                            {log.to_status_name && log.from_st_id !== log.to_st_id && (
                              <div className="text-xs font-black mb-1.5 flex flex-wrap items-center gap-1.5">
                                {log.from_status_name && (
                                  <>
                                    <span className={getStatusTextColor(log.from_st_id || log.from_status_name)}>
                                      {log.from_status_name}
                                    </span>
                                    <i className="fa-solid fa-arrow-right text-[10px] text-gray-400"></i>
                                  </>
                                )}
                                <span className={getStatusTextColor(log.to_st_id || log.to_status_name)}>
                                  {log.to_status_name}
                                </span>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-600 font-medium">
                              {log.actor_name && (
                                <div className="flex items-center gap-1">
                                  <span className="text-gray-600 font-black">โดย :</span>
                                  <span className="font-bold text-gray-800">{log.actor_name}</span>
                                  {log.actor_role && (
                                    <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-100">
                                      {log.actor_role}
                                    </span>
                                  )}
                                </div>
                              )}

                              {log.technician_name && (
                                <div className="flex items-center gap-1">
                                  <span className="text-gray-600 font-black">ช่าง :</span>
                                  <span className="font-bold text-indigo-700">{log.technician_name}</span>
                                </div>
                              )}
                            </div>

                            {log.note && (
                              <div className="mt-2.5 text-[11px] bg-white p-3 rounded-xl border border-gray-200/60 text-gray-700 font-medium leading-relaxed shadow-2xs">
                                {log.note}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                      <i className="fa-solid fa-clock-rotate-left text-3xl text-gray-300 mb-2 block"></i>
                      <p className="text-sm font-medium text-gray-400">ไม่มีบันทึกประวัติการดำเนินงาน</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* AI Duplicate Card */}
            {isAIEnabled && request.ai_confidence !== null && request.ai_reason !== null && (
              <div className="bg-linear-to-br from-indigo-900 to-blue-900 rounded-[2.5rem] shadow-xl p-8 text-white relative overflow-hidden group">
                <div className="absolute -top-10 -right-10 opacity-10">
                  <i className="fa-solid fa-robot text-[12rem]"></i>
                </div>
                
                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-6">
                    <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <h3 className="font-black text-indigo-100 text-xs uppercase tracking-widest">AI Duplicate Analysis</h3>
                  </div>

                  <div className="flex items-end gap-3 mb-4">
                    <span className="text-5xl font-black">{Math.round(parseFloat(request.ai_confidence) * 100)}%</span>
                    <span className="text-indigo-200 text-xs font-bold uppercase tracking-widest mb-2">Confidence</span>
                  </div>

                  <div className="w-full bg-white/10 h-3 rounded-full mb-6 overflow-hidden backdrop-blur-sm">
                    <div className="h-full bg-linear-to-r from-emerald-400 to-teal-400 shadow-[0_0_20px_rgba(52,211,153,0.5)] transition-all duration-1000" style={{ width: `${parseFloat(request.ai_confidence) * 100}%` }}></div>
                  </div>

                  <div className="bg-white/5 rounded-2xl p-5 border border-white/10 backdrop-blur-md">
                    <p className="text-sm leading-relaxed text-indigo-50">"{request.ai_reason}"</p>
                  </div>
                </div>
              </div>
            )}

            {/* Duplicates List */}
            {duplicates.length > 0 && (
              <div className="bg-white rounded-[2.5rem] shadow-xl p-8 border border-white/20">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-purple-100 p-2 rounded-xl text-purple-600">
                    <i className="fa-solid fa-copy"></i>
                  </div>
                  <h3 className="font-black text-gray-800 uppercase tracking-widest text-sm">เรื่องที่ซ้ำ ({duplicates.length})</h3>
                </div>

                <div className="space-y-4">
                  {duplicates.map((dup) => (
                    <div key={dup.req_id} onClick={() => navigate(`/requests/${dup.req_id}`, { state: { from: (location.state as any)?.from || '/requests' } })} className="p-4 rounded-2xl border border-gray-100 hover:border-purple-200 hover:bg-purple-50 transition-all cursor-pointer group">
                      <div className="flex justify-between mb-2">
                        <span className="text-[10px] font-black text-purple-600 bg-purple-100 px-2 py-0.5 rounded-md">ID : {dup.req_id}</span>
                        <span className="text-[10px] font-bold text-gray-400">{new Date(dup.created_at + '+07:00').toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok' })}</span>
                      </div>
                      <p className="text-xs text-gray-600 line-clamp-2 group-hover:text-gray-800 transition-colors">"{dup.details}"</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>


      {/* ยกเลิกคำร้อง */}
      {isCancelModalOpen && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-99999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 ${isClosingCancelModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-[2.5rem] shadow-25px border border-white/20 max-w-xl w-full p-8 md:p-10 ${isClosingCancelModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 border border-red-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-ban text-2xl"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-2xl tracking-tight">ยกเลิกเรื่องร้องเรียน</h3>
                  <p className="text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-red-600 font-black">{request?.req_id}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={closeCancelModal}
                className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleCancelSubmit} className="space-y-5" noValidate>
              <div>
                <label htmlFor="cancel-field-reason" className="block text-base font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-comment-dots text-red-500 mr-2"></i>เหตุผลในการยกเลิกเรื่องร้องเรียน <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="cancel-field-reason"
                  rows={4}
                  maxLength={200}
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    if (cancelError) setCancelError('');
                  }}
                  placeholder="ระบุเหตุผลในการยกเลิก"
                  className={`block w-full px-4 py-3.5 rounded-2xl text-base outline-none transition-all text-gray-800 placeholder:text-gray-400 resize-none font-medium ${
                    cancelError
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-red-500/20'
                  }`}
                />
                {cancelError && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {cancelError}
                  </p>
                )}
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeCancelModal}
                  className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-sm font-black shadow-xl shadow-red-600/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      กำลังบันทึก...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-cloud-arrow-up"></i>
                      ยกเลิกเรื่องร้องเรียน
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Assign Modal */}
      {isAssignModalOpen && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-999999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 ${isClosingAssignModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-[2.5rem] shadow-25px border border-white/20 max-w-xl w-full p-8 md:p-10 ${isClosingAssignModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm flex items-center justify-center shrink-0 text-2xl">
                  <i className="fa-solid fa-user-gear"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-2xl tracking-tight">
                    {request?.assigned_full_name ? 'เปลี่ยนช่างผู้รับผิดชอบ' : 'มอบหมายช่างผู้รับผิดชอบ'}
                  </h3>
                  <p className="text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-blue-600 font-black">{request?.req_id}</span> ({request?.topic})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAssignModal}
                className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {(() => {
              const qualifiedStaff = staffList.filter((staff) => !staff.role_id || staff.role_id === 4);
              const filteredStaff = qualifiedStaff.filter((staff) => {
                if (!staffSearchQuery.trim()) return true;
                const query = staffSearchQuery.toLowerCase().trim();
                const name = (staff.full_name || '').toLowerCase();
                return name.includes(query);
              });

              return (
                <div className="space-y-4">
                  <div className="relative">
                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none">
                      <i className="fa-solid fa-magnifying-glass"></i>
                    </div>
                    <input
                      type="text"
                      value={staffSearchQuery}
                      onChange={(e) => setStaffSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อช่าง..."
                      className="w-full pl-11 pr-10 py-3.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-gray-400 placeholder:font-medium"
                    />
                    {staffSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setStaffSearchQuery('')}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 flex items-center justify-center text-xs transition-all cursor-pointer"
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    )}
                  </div>

                  {/* Cards List */}
                  <div className="max-h-[300px] overflow-y-auto pr-1 space-y-2.5">
                    {!staffSearchQuery && !request?.assigned_to && (
                      <button
                        type="button"
                        onClick={() => setTempSelectedStaff('')}
                        className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                          tempSelectedStaff === ''
                            ? 'border-blue-600 bg-blue-50/70 shadow-md shadow-blue-500/10 ring-2 ring-blue-500/20'
                            : 'border-gray-200 bg-gray-50/70 hover:bg-white hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-base font-bold ${
                            tempSelectedStaff === '' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'
                          }`}>
                            <i className="fa-solid fa-user-slash"></i>
                          </div>
                          <div>
                            <p className="text-sm font-black text-gray-700">ยังไม่ได้มอบหมายช่าง</p>
                          </div>
                        </div>
                        {tempSelectedStaff === '' && (
                          <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs shadow-sm">
                            <i className="fa-solid fa-check"></i>
                          </div>
                        )}
                      </button>
                    )}

                    {filteredStaff.length > 0 ? (
                      filteredStaff.map((staff) => {
                        const isSelected = tempSelectedStaff === String(staff.user_id);
                        const isCurrent = String(staff.user_id) === (request?.assigned_to ? String(request.assigned_to) : '');
                        const pendingCount = staff.pending_tasks !== undefined ? Number(staff.pending_tasks) : 0;

                        return (
                          <button
                            key={staff.user_id}
                            type="button"
                            onClick={() => setTempSelectedStaff(String(staff.user_id))}
                            className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50/70 shadow-md shadow-blue-500/10 ring-2 ring-blue-500/20'
                                : 'border-gray-200 bg-gray-50/70 hover:bg-white hover:border-blue-300 hover:shadow-xs'
                            }`}
                          >
                            <div className="flex items-center gap-3.5">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-base font-black ${
                                isSelected 
                                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' 
                                  : 'bg-white border border-gray-200 text-blue-600'
                              }`}>
                                <i className="fa-solid fa-screwdriver-wrench"></i>
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-black text-gray-800">
                                    {staff.full_name}
                                  </p>
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-200">
                                    {staff.role_name || 'เจ้าหน้าที่'}
                                  </span>
                                  {isCurrent && (
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                                      ปัจจุบัน
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs font-bold text-gray-400 mt-0.5">
                                  {pendingCount === 0 ? (
                                    <span className="text-emerald-600">ว่าง</span>
                                  ) : (
                                    <span className="text-amber-600">รอทำ {pendingCount} งาน</span>
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {isSelected ? (
                                <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs shadow-sm">
                                  <i className="fa-solid fa-check"></i>
                                </div>
                              ) : (
                                <div className="w-6 h-6 rounded-full border border-gray-300 flex items-center justify-center text-xs">
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="py-8 text-center bg-gray-50/60 rounded-2xl border border-dashed border-gray-200">
                        <i className="fa-solid fa-user-slash text-2xl text-gray-300 mb-2 block"></i>
                        <p className="text-sm font-medium text-gray-500">ไม่พบช่างในขณะนี้</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Action Buttons */}
            <div className="pt-5 flex justify-end gap-3 border-t border-gray-100 mt-6">
              <button
                type="button"
                onClick={closeAssignModal}
                disabled={submitting}
                className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmAssign}
                disabled={submitting || (tempSelectedStaff === (request?.assigned_to ? String(request.assigned_to) : '')) || (!tempSelectedStaff && Boolean(request?.assigned_to))}
                className={`px-8 py-3 rounded-2xl text-white text-sm font-black shadow-xl flex items-center gap-2 transition-all active:scale-95 ${
                  submitting || (tempSelectedStaff === (request?.assigned_to ? String(request.assigned_to) : '')) || (!tempSelectedStaff && Boolean(request?.assigned_to))
                    ? 'bg-gray-400 text-white/60 cursor-not-allowed shadow-none'
                    : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20 cursor-pointer'
                }`}
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    กำลังบันทึก...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check"></i>
                    บันทึกการมอบหมาย
                  </>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Call Center Rating */}
      {isRatingModalOpen && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-999999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 ${isClosingRatingModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-3xl sm:rounded-[2.5rem] shadow-25px border border-white/20 max-w-xl w-full p-5 sm:p-8 md:p-10 max-h-[92vh] overflow-y-auto ${isClosingRatingModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            <div className="flex justify-between items-center pb-4 sm:pb-5 border-b border-gray-100 mb-5 sm:mb-6">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-50 text-amber-500 border border-amber-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-star text-xl sm:text-2xl"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-xl sm:text-2xl tracking-tight">บันทึกความพึงพอใจ</h3>
                  <p className="text-xs sm:text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-amber-600 font-black">{request?.req_id}</span> ({request?.topic})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRatingModal}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-base sm:text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleRatingSubmit} className="space-y-5">
              <div>
                <label className="block text-base font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-star text-amber-500 mr-2"></i>ระดับความพึงพอใจ <span className="text-red-500">*</span>
                </label>
                <div className="text-center py-5 bg-amber-50/40 rounded-2xl border border-amber-100">
                  <div className="flex justify-center items-center gap-2 mb-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setRatingHoverScore(star)}
                        onMouseLeave={() => setRatingHoverScore(0)}
                        onClick={() => setRatingScore(star)}
                        className="p-1 text-3xl sm:text-4xl transition-all duration-150 transform hover:scale-125 active:scale-95 cursor-pointer focus:outline-hidden"
                      >
                        <i
                          className={`fa-solid fa-star ${
                            star <= (ratingHoverScore || ratingScore)
                              ? 'text-amber-400 drop-shadow-[0_2px_8px_rgba(251,191,36,0.4)]'
                              : 'text-gray-200 hover:text-gray-300'
                          }`}
                        ></i>
                      </button>
                    ))}
                  </div>
                  <p className="text-xs sm:text-sm font-black text-amber-600">
                    {(ratingHoverScore || ratingScore) > 0 
                      ? `${ratingHoverScore || ratingScore} / 5 ดาว` 
                      : '0 / 5 ดาว'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-base font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-comment-dots text-amber-500 mr-2"></i>ความคิดเห็น / ข้อเสนอแนะ
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={ratingReview}
                  onChange={(e) => setRatingReview(e.target.value)}
                  placeholder="ระบุความคิดเห็นหรือข้อเสนอ (ถ้ามี)"
                  className="block w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-2xl text-base outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition-all text-gray-800 placeholder:text-gray-400 resize-none font-medium"
                ></textarea>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeRatingModal}
                  disabled={submittingRating}
                  className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs text-center disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingRating}
                  className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-sm font-black shadow-xl shadow-amber-500/25 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {submittingRating ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      กำลังบันทึก...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-cloud-arrow-up"></i>
                      บันทึกคะแนน
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      {/* Image Lightbox */}
      <ImageLightbox
        isOpen={isLightboxOpen}
        images={lightboxImages}
        currentIndex={lightboxIndex}
        onClose={closeLightbox}
        onIndexChange={setLightboxIndex}
      />
    </MainLayout>
  );
};

export default RequestDetail;
