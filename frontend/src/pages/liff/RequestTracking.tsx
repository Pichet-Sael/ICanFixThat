import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import axios from 'axios';
import liff from '@line/liff';
import Swal from 'sweetalert2';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import { getStatusBg, getStatusId, getStatusName } from '../../utils/statusConfig';
import { useImageLightbox, ImageLightbox } from '../../hooks/useImageSystem';

const RequestTracking: React.FC = () => {
  const { id: paramId } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isRatingModeParam = searchParams.get('mode') === 'rating';
  const reqIdParam = paramId || searchParams.get('req_id');

  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterTopic, setFilterTopic] = useState<string>('ALL');
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);

  const scrollPositionRef = useRef<number>(0);

  const [selectedReqId, setSelectedReqId] = useState<string | null>(reqIdParam || null);
  
  const [detailImages, setDetailImages] = useState<{ [reqId: string]: { before_images: string[]; after_images: string[] } }>({});
  const [loadingImages, setLoadingImages] = useState<boolean>(false);

  const [isRatingMode, setIsRatingMode] = useState(isRatingModeParam);
  const [currentRating, setCurrentRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [isAlreadyRated, setIsAlreadyRated] = useState(false);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [isLiffInitialized, setIsLiffInitialized] = useState(false);

  const availableTopics = useMemo(() => {
    const topicsSet = new Set<string>();
    requests.forEach((r) => {
      const t = r.topic_name || r.topic;
      if (t) topicsSet.add(t);
    });
    return Array.from(topicsSet);
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const stId = String(r.req_st_id || getStatusId(r.status));
      const matchStatus = filterStatus === 'ALL' || stId === filterStatus;
      const t = r.topic_name || r.topic;
      const matchTopic = filterTopic === 'ALL' || t === filterTopic;
      return matchStatus && matchTopic;
    });
  }, [requests, filterStatus, filterTopic]);

  const {
    isLightboxOpen,
    lightboxImages,
    lightboxIndex,
    setLightboxIndex,
    openLightbox,
    closeLightbox
  } = useImageLightbox();

  useEffect(() => {
    if (reqIdParam) {
      setSelectedReqId(reqIdParam);
    }
  }, [reqIdParam]);

  useEffect(() => {
    const initializeLiff = async () => {
      try {
        const configResponse = await axios.get('/api/config');
        const config = configResponse.data;

        await liff.init({ liffId: config.liffId_tracking });

        if (!liff.isLoggedIn()) {
          liff.login({ redirectUri: window.location.href });
        } else {
          const profile = await liff.getProfile();
          setUserId(profile.userId);
          setIsLiffInitialized(true);
        }
      } catch (err: any) {
        console.error('Initialization error:', err);
        const errorMsg = err.message || err;
        if (String(errorMsg).toLowerCase().includes('expired')) {
          liff.logout();
          window.location.reload();
          return;
        }
        setError(errorMsg);
        setLoading(false);
      }
    };

    initializeLiff();
  }, []);

  const fetchRequests = async (uid: string, isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      const response = await axios.get(`/api/liff/request/${uid}`);
      setRequests(response.data || []);
    } catch (err: any) {
      console.error('Error fetching requests:', err);
      if (!isSilent) setError(err.message || 'Failed to fetch data');
    } finally {
      if (!isSilent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!isLiffInitialized || !userId) return;

    fetchRequests(userId, false);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchRequests(userId, true);
      }
    }, 5000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchRequests(userId, true);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [isLiffInitialized, userId]);

  const selectedRequest = requests.find((r) => String(r.req_id) === String(selectedReqId));

  useEffect(() => {
    if (selectedRequest) {
      setIsAlreadyRated(Boolean(selectedRequest.is_rated));
    }
  }, [selectedRequest]);

  useEffect(() => {
    if (!selectedReqId) return;

    let isMounted = true;
    const fetchImages = async () => {
      try {
        if (!detailImages[selectedReqId]) {
          setLoadingImages(true);
        }
        const res = await axios.get(`/api/liff/request/${selectedReqId}/images`);
        if (isMounted) {
          setDetailImages((prev) => ({
            ...prev,
            [selectedReqId]: {
              before_images: res.data?.before_images || [],
              after_images: res.data?.after_images || []
            }
          }));
        }
      } catch (err) {
        console.error('Error fetching request images:', err);
      } finally {
        if (isMounted) setLoadingImages(false);
      }
    };

    fetchImages();
    return () => {
      isMounted = false;
    };
  }, [selectedReqId, selectedRequest?.req_st_id, selectedRequest?.status]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const dateObj = new Date(dateStr.includes('T') ? dateStr + '+07:00' : dateStr + 'T00:00:00+07:00');
    return !isNaN(dateObj.getTime()) 
      ? dateObj.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'short', day: 'numeric' }) 
      : dateStr;
  };

  const formatLongDate = (dateStr: string) => {
    if (!dateStr) return '-';
    const dateObj = new Date(dateStr.includes('T') ? dateStr + '+07:00' : dateStr + 'T00:00:00+07:00');
    return !isNaN(dateObj.getTime()) 
      ? dateObj.toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'long', day: 'numeric' }) 
      : dateStr;
  };

  const formatDateTime = (dateTimeStr: string) => {
    if (!dateTimeStr) return '-';
    const dateObj = new Date(dateTimeStr.includes('T') ? dateTimeStr + '+07:00' : dateTimeStr + 'T00:00:00+07:00');
    return !isNaN(dateObj.getTime()) 
      ? dateObj.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' น.'
      : dateTimeStr;
  };

  const formatTime = (timeStr: string) => {
    return timeStr ? timeStr.substring(0, 5) + ' น.' : '';
  };

  const formatTimeFromDateTime = (dateTimeStr: string) => {
    if (!dateTimeStr) return '';
    const dateObj = new Date(dateTimeStr.includes('T') ? dateTimeStr + '+07:00' : dateTimeStr + 'T00:00:00+07:00');
    return !isNaN(dateObj.getTime())
      ? dateObj.toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.'
      : '';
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
    
    return formatDate(dateStr);
  };

  const handleSelectRequest = (reqId: string) => {
    scrollPositionRef.current = window.scrollY || document.documentElement.scrollTop || 0;
    setSelectedReqId(reqId);
    setIsRatingMode(false);
    setSearchParams({ req_id: reqId });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleStartRating = (reqId: string) => {
    if (!selectedReqId) {
      scrollPositionRef.current = window.scrollY || document.documentElement.scrollTop || 0;
    }
    setSelectedReqId(reqId);
    setIsRatingMode(true);
    setCurrentRating(0);
    setReviewText('');
    setSearchParams({ mode: 'rating', req_id: reqId });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleBackToList = () => {
    setSelectedReqId(null);
    setIsRatingMode(false);
    setCurrentRating(0);
    setReviewText('');
    setSearchParams({});
    navigate('/request-tracking', { replace: true });
  };

  useLayoutEffect(() => {
    if (!selectedReqId && !isRatingMode && scrollPositionRef.current > 0) {
      window.scrollTo(0, scrollPositionRef.current);
    }
  }, [selectedReqId, isRatingMode]);

  const handleCancelRequest = async (requestId: string | number) => {
    const result = await Swal.fire({
      title: 'ยกเลิกการแจ้งเรื่อง?',
      text: "คุณแน่ใจหรือไม่ที่จะยกเลิกเรื่องร้องเรียนนี้",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#E5E7EB',
      confirmButtonText: 'ใช่',
      cancelButtonText: 'กลับ',
      reverseButtons: true
    });

    if (result.isConfirmed) {
      Swal.fire({
        title: 'กำลังยกเลิก...',
        html: `
          <div class="py-3 flex flex-col items-center justify-center font-sans">
            <div class="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p class="text-xs text-gray-500 font-medium">ระบบกำลังดำเนินการยกเลิกเรื่องร้องเรียนของคุณ...</p>
          </div>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        allowEscapeKey: false,
      });
      try {
        const response = await axios.post('/api/liff/cancel-request', { requestId, userId });
        if (response.data.status === 'success') {
          await Swal.fire({ icon: 'success', title: 'ยกเลิกสำเร็จ', text: response.data.message, confirmButtonColor: '#2563eb' });
          if (userId) fetchRequests(userId);
        }
      } catch (err: any) {
        console.error('Error cancelling request:', err);
        Swal.fire({ icon: 'error', title: 'ไม่สามารถยกเลิกได้', text: err.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล', confirmButtonColor: '#2563eb' });
      }
    }
  };

  const submitRating = async () => {
    if (!selectedRequest) return;
    if (currentRating === 0) {
      Swal.fire({ icon: 'warning', title: 'โปรดให้คะแนน', text: 'กรุณาเลือกดาวเพื่อประเมินความพึงพอใจ', confirmButtonColor: '#2563eb' });
      return;
    }
    setSubmittingRating(true);
    try {
      const response = await axios.post('/api/liff/submit-rating', {
        userId: userId,
        reqId: selectedRequest.req_id,
        rating: currentRating,
        review: reviewText
      });
      if (response.status === 200 || response.status === 201) {
        setIsAlreadyRated(true);
        setRequests((prev) =>
          prev.map((r) =>
            r.req_id === selectedRequest.req_id
              ? { ...r, is_rated: true, rating_score: currentRating, rating_review: reviewText }
              : r
          )
        );
        Swal.fire({ 
          icon: 'success', 
          title: 'บันทึกคะแนนเรียบร้อย', 
          text: 'ขอบคุณที่ร่วมประเมินและให้ข้อเสนอแนะในการบริการ', 
          confirmButtonText: 'ตกลง', 
          confirmButtonColor: '#2563eb',
          allowOutsideClick: false
        }).then((result) => {
          if (result.isConfirmed) {
            liff.closeWindow();
          }
        });
      }
    } catch (err: any) {
      console.error('Error submitting rating:', err);
      Swal.fire({
        icon: 'error',
        title: 'เกิดข้อผิดพลาด',
        text: err.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#2563eb'
      });
    } finally {
      setSubmittingRating(false);
    }
  };

  if (error) {
    return (
      <div className="bg-gray-100 min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-xl border border-red-100">
          <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <h3 className="font-black text-gray-800 text-lg mb-2">เกิดข้อผิดพลาดในการเชื่อมต่อ</h3>
          <p className="text-xs text-gray-600 bg-red-50/80 p-3.5 rounded-xl border border-red-100 leading-relaxed">
            ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตหรือลองใหม่อีกครั้งในภายหลัง
          </p>
          <button onClick={() => window.location.reload()} className="mt-6 w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md shadow-blue-600/20 transition active:scale-[0.98]">
            ลองใหม่อีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  const getStepperStatus = (stId: number) => {
    // 1 รอรับเรื่อง, 2 รอตรวจสอบ, 3 กำลังดำเนินการ, 4 รอตรวจรับงาน, 5 เสร็จสิ้น, 6 แก้ไข, 7 ยกเลิก
    if (stId === 7) return { step: 0, isCancelled: true, isReview: false };
    if (stId === 5) return { step: 3, isCancelled: false, isReview: false };
    if (stId === 3 || stId === 4 || stId === 6) return { step: 2, isCancelled: false, isReview: false };
    if (stId === 2) return { step: 1, isCancelled: false, isReview: true };
    return { step: 1, isCancelled: false, isReview: false };
  };

  return (
    <div className="bg-gray-100 min-h-screen font-sans antialiased text-gray-800 flex flex-col">
      {/* Header */}
      <div className="bg-linear-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg p-5">
        <div className="container mx-auto">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/20 flex items-center justify-center shadow-md shrink-0">
              <img src="/favicon-white.svg" alt="ICanFixThat" className="w-7 h-7" />
            </div>
            <div className="flex-1 min-w-0">
              <div key={isRatingMode ? 'rating' : selectedReqId ? `detail-${selectedReqId}` : 'list'} className="animate-page-transition">
                <h1 className="text-2xl font-black leading-normal truncate py-0.5 px-1">
                  {isRatingMode ? 'ให้คะแนน' : selectedReqId ? 'รายละเอียดเรื่อง' : 'ติดตามสถานะ'}
                </h1>
                <p className="text-blue-100 text-xs sm:text-sm font-medium mt-0.5 truncate py-0.5 px-1">
                  {isRatingMode 
                    ? 'ประเมินความพึงพอใจการแก้ไขปัญหา' 
                    : selectedReqId 
                      ? `รหัสเรื่อง : ${selectedReqId}` 
                      : 'ตรวจสอบความคืบหน้าเรื่องร้องเรียน'}
                </p>
              </div>
            </div>
          </div>
          <div className="h-0.5 sm:h-1 bg-white/40 rounded-full mt-3.5"></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1">
        <div key={isRatingMode ? 'rating' : selectedReqId ? `detail-${selectedReqId}` : 'list'} className="animate-page-transition">
          {isRatingMode ? (
        <div className="container mx-auto px-4 pb-10 pt-5">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md mx-auto">
            {loading ? (
              <p className="text-center text-gray-500 py-10">กำลังตรวจสอบข้อมูล...</p>
            ) : isAlreadyRated ? (
              <div className="text-center py-4">
                <div className="bg-green-100 text-green-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 shadow-xs">
                  <i className="fa-solid fa-circle-check text-4xl"></i>
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-1">คุณให้คะแนนไปแล้ว</h2>
                <p className="text-gray-500 text-xs mb-5">ขอบคุณที่ร่วมแสดงความคิดเห็นและประเมินการบริการ</p>

                {/* คะแนนและข้อเสนอแนะ */}
                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 mb-6 text-left space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-gray-200/60">
                    <span className="text-xs font-bold text-gray-500">
                      <i className="fa-solid fa-star text-yellow-400 mr-1.5"></i>คะแนนที่ให้
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const score = Number(selectedRequest?.rating_score || currentRating || 5);
                        return (
                          <i 
                            key={star} 
                            className={`fa-solid fa-star text-sm ${score >= star ? 'text-yellow-400' : 'text-gray-200'}`}
                          ></i>
                        );
                      })}
                      <span className="text-xs font-bold text-gray-700 ml-1.5 font-sans">
                        ({Number(selectedRequest?.rating_score || currentRating || 5)}/5)
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-bold text-gray-600 block mb-1">
                      ข้อเสนอแนะ
                    </span>
                    <p className="text-xs font-medium text-gray-800 leading-relaxed whitespace-pre-wrap">
                      {selectedRequest?.rating_review || reviewText || (
                        <span className="text-gray-400 font-normal">ไม่มีข้อเสนอแนะเพิ่มเติม</span>
                      )}
                    </p>
                  </div>
                </div>

                <button 
                  onClick={handleBackToList} 
                  className="w-full bg-gray-200 text-gray-800 font-bold py-2 rounded-xl hover:bg-gray-300 transition cursor-pointer"
                >
                  ย้อนกลับ
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-gray-800 mb-2 text-center">ให้คะแนน</h2>
                <p className="text-gray-600 text-sm text-center mb-6">ขอบคุณที่ใช้บริการของเรา</p>
                <div className="flex justify-center gap-1 mb-6 flex-wrap">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button 
                      key={star} 
                      type="button" 
                      onClick={() => setCurrentRating(star)} 
                      className={`transition-all duration-200 ${currentRating >= star ? 'text-yellow-400' : 'text-gray-300'} active:scale-125 transform p-1 cursor-pointer`}
                    >
                      <i className="fa-solid fa-star" style={{ fontSize: '1.875rem', display: 'block' }}></i>
                    </button>
                  ))}
                </div>
                <p className="text-center text-sm text-gray-500 mb-6">
                  {currentRating > 0 ? `${currentRating} / 5 ดาว` : 'โปรดให้คะแนน'}
                </p>
                <textarea 
                  placeholder="ข้อเสนอแนะ (ถ้ามี)" 
                  className="block w-full p-3 border border-gray-200 rounded-xl mb-4 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all bg-gray-50 text-gray-800 placeholder:text-gray-400 resize-none" 
                  rows={4} 
                  maxLength={200} 
                  value={reviewText} 
                  onChange={(e) => setReviewText(e.target.value)}
                ></textarea>
                <button 
                  onClick={submitRating} 
                  disabled={submittingRating || currentRating === 0}
                  className="w-full bg-linear-to-r from-blue-500 to-blue-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl hover:shadow-lg transform hover:-translate-y-0.5 transition mb-2 cursor-pointer flex items-center justify-center gap-2"
                >
                  {submittingRating ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      กำลังส่งคะแนน...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-paper-plane"></i>ส่งคะแนน
                    </>
                  )}
                </button>
                <button 
                  onClick={handleBackToList} 
                  className="w-full bg-gray-200 text-gray-800 font-bold py-2 rounded-xl hover:bg-gray-300 transition cursor-pointer"
                >
                  ย้อนกลับ
                </button>
              </>
            )}
          </div>
        </div>
      ) : selectedReqId ? (
        //  Detail View
        <div className="container mx-auto px-4 pb-10 pt-5 max-w-2xl">
          {loading ? (
            <p className="text-center text-gray-500 py-10">กำลังโหลดข้อมูล...</p>
          ) : !selectedRequest ? (
            <div className="bg-white rounded-2xl p-8 text-center shadow-sm border border-gray-100 my-6">
              <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
                <i className="fa-solid fa-file-circle-question"></i>
              </div>
              <h3 className="font-bold text-gray-800 text-base mb-1">ไม่พบข้อมูลเรื่องร้องเรียนนี้</h3>
              <p className="text-xs text-gray-400 mb-6">รหัสเรื่องอาจไม่ถูกต้อง หรือคุณไม่ได้เป็นผู้แจ้งเรื่องนี้</p>
              <button
                onClick={handleBackToList}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-6 py-2.5 rounded-xl transition cursor-pointer"
              >
                กลับหน้ารายการแจ้งเรื่อง
              </button>
            </div>
          ) : (
            <div key={selectedRequest.req_id} className="space-y-4 animate-page-transition">
              <div className="flex items-center justify-between">
                <button
                  onClick={handleBackToList}
                  className="inline-flex items-center gap-2 text-xs font-bold text-gray-600 hover:text-blue-600 bg-white hover:bg-gray-50 px-3.5 py-2 rounded-xl shadow-xs border border-gray-200 transition-all cursor-pointer active:scale-95"
                >
                  <i className="fa-solid fa-arrow-left text-xs"></i>
                  ย้อนกลับ
                </button>
              </div>

              {/* Status & Timeline */}
              <div className="bg-white rounded-2xl shadow-sm p-5">
                <div className="flex justify-between items-start gap-4 mb-3">
                  <div>
                    <span className="text-[11px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-md inline-block mb-1">
                      {selectedRequest.req_id}
                    </span>
                    <h2 className="text-lg font-bold text-gray-900 leading-normal py-0.5">
                      {selectedRequest.topic_name || selectedRequest.topic}
                    </h2>
                  </div>
                  <span className={`${getStatusBg(selectedRequest.req_st_id || selectedRequest.status)} text-xs px-3 py-1 rounded-full font-bold shadow-xs whitespace-nowrap`}>
                    {selectedRequest.status || getStatusName(selectedRequest.req_st_id)}
                  </span>
                </div>

                {(() => {
                  const currentStId = selectedRequest.req_st_id || getStatusId(selectedRequest.status);
                  const { step, isCancelled, isReview } = getStepperStatus(currentStId);

                  if (isCancelled) {
                    let displayReason = selectedRequest.cancel_reason || '';
                    if (displayReason.startsWith('เจ้าหน้าที่ยกเลิกเรื่องร้องเรียน :')) {
                      displayReason = displayReason.replace('เจ้าหน้าที่ยกเลิกเรื่องร้องเรียน :', '').trim();
                    } else if (displayReason.startsWith('ยกเลิกเรื่อง :')) {
                      displayReason = displayReason.replace('ยกเลิกเรื่อง :', '').trim();
                    }

                    const isSelfCancelled = displayReason === 'ผู้แจ้งยกเลิกเรื่องร้องเรียนผ่าน LINE OA';

                    return (
                      <div className="bg-red-50/80 border border-red-200 rounded-2xl p-4 text-red-700 my-2">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-xl bg-red-100 text-red-500 flex items-center justify-center shrink-0 text-base">
                            <i className="fa-solid fa-circle-xmark"></i>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-sm text-red-800">เรื่องร้องเรียนนี้ถูกยกเลิกแล้ว</p>
                            <p className="text-xs text-red-600/90 mt-0.5">
                              {isSelfCancelled
                                ? 'คุณได้ทำการยกเลิกเรื่องนี้ด้วยตนเอง' 
                                : 'เจ้าหน้าที่ได้ทำการยกเลิกเรื่องนี้'}
                            </p>
                          </div>
                        </div>

                        {displayReason && !isSelfCancelled && (
                          <div className="mt-3 pt-2.5 border-t border-red-200/70 text-xs leading-relaxed">
                            <p className="font-bold text-red-800 mb-1">
                              เหตุผลการยกเลิก
                            </p>
                            <p className="whitespace-pre-wrap text-red-950/85 font-medium leading-relaxed">
                              {displayReason}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  }

                  const steps = [
                    { 
                      num: 1, 
                      title: isReview ? 'รอตรวจสอบ' : 'รอรับเรื่อง', 
                      icon: isReview ? 'fa-magnifying-glass' : 'fa-inbox',
                      color: 'bg-blue-600 shadow-blue-600/20',
                      ring: 'ring-4 ring-blue-500/40'
                    },
                    { 
                      num: 2, 
                      title: 'กำลังดำเนินการ', 
                      icon: 'fa-screwdriver-wrench',
                      color: 'bg-blue-600 shadow-blue-600/20',
                      ring: 'ring-4 ring-blue-500/40'
                    },
                    { 
                      num: 3, 
                      title: 'เสร็จสิ้น', 
                      icon: 'fa-circle-check',
                      color: 'bg-blue-600 shadow-blue-600/20',
                      ring: 'ring-4 ring-blue-500/40'
                    }
                  ];

                  return (
                    <div className="py-3 border-t border-gray-100 mt-2">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-3">ความคืบหน้าการดำเนินงาน</p>
                      <div className="grid grid-cols-3 gap-2 relative">
                        <div className="absolute top-4.5 left-[16.66%] w-[33.33%] h-0.5 bg-gray-200 -z-0">
                          <div 
                            className="h-full bg-blue-600 transition-all duration-500" 
                            style={{ width: step >= 2 ? '100%' : '0%' }}
                          ></div>
                        </div>

                        <div className="absolute top-4.5 left-[50%] w-[33.33%] h-0.5 bg-gray-200 -z-0">
                          <div 
                            className="h-full bg-blue-600 transition-all duration-500" 
                            style={{ width: step >= 3 ? '100%' : '0%' }}
                          ></div>
                        </div>

                        {steps.map((s) => {
                          const isDone = step >= s.num;
                          const isCurrent = step === s.num;
                          return (
                            <div key={s.num} className="flex flex-col items-center text-center relative z-10">
                              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center text-xs font-black transition-all ${
                                isDone 
                                  ? `${s.color} text-white shadow-md` 
                                  : 'bg-white text-gray-400 border border-gray-200'
                              } ${isCurrent ? `${s.ring} scale-110` : ''}`}>
                                <i className={`fa-solid ${s.icon}`}></i>
                              </div>
                              <span className={`text-[11px] mt-2 font-bold ${isDone ? 'text-gray-800' : 'text-gray-400'}`}>
                                {s.title}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex justify-between items-center text-[11px] text-gray-400 pt-3 mt-2 border-t border-gray-100">
                  <span><i className="fa-solid fa-clock-rotate-left mr-1 text-blue-500"></i>อัปเดตล่าสุด</span>
                  <span className="font-semibold text-gray-600">{formatDateTime(selectedRequest.updated_at || selectedRequest.created_at)}</span>
                </div>
              </div>

              {/* Result */}
              {(() => {
                const curImages = detailImages[selectedRequest.req_id] || { before_images: [], after_images: [] };
                const afterImgs = curImages.after_images || [];
                const showCard2 = selectedRequest.submission_note || afterImgs.length > 0 || (loadingImages && (selectedRequest.req_st_id === 5 || selectedRequest.status === 'เสร็จสิ้น'));

                if (!showCard2) return null;

                return (
                  <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3.5">
                    <div className="flex items-center gap-2 text-gray-800 pb-2.5 border-b border-gray-100">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs border border-emerald-100">
                        <i className="fa-solid fa-screwdriver-wrench"></i>
                      </div>
                      <h3 className="font-bold text-sm">ผลการแก้ไขจากเจ้าหน้าที่</h3>
                    </div>

                    {selectedRequest.submission_note && (
                      <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                        <p className="text-[11px] font-bold text-gray-400 mb-1">
                          <i className="fa-solid fa-clipboard-check mr-1.5 text-emerald-500"></i>บันทึกการแก้ไข
                        </p>
                        <p className="text-xs font-medium text-gray-800 leading-relaxed whitespace-pre-wrap">{selectedRequest.submission_note}</p>
                      </div>
                    )}

                    {loadingImages ? (
                      <div className="text-center py-3 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-1"></div>
                        <p className="text-[11px] text-gray-400 font-medium">กำลังโหลดรูปภาพผลงาน...</p>
                      </div>
                    ) : afterImgs.length > 0 ? (
                      <div>
                        <p className="text-xs font-bold text-gray-500 mb-2 flex items-center gap-1.5">
                          <i className="fa-solid fa-images text-emerald-500"></i> รูปภาพหลังแก้ไข ({afterImgs.length})
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {afterImgs.map((img: string, idx: number) => (
                            <div 
                              key={idx} 
                              onClick={() => openLightbox(afterImgs, idx)} 
                              className="aspect-square rounded-xl overflow-hidden border border-gray-200 shadow-xs cursor-zoom-in bg-gray-100 hover:opacity-90 transition group relative"
                            >
                              <img src={img} alt={`หลังแก้ไข ${idx + 1}`} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold">
                                <i className="fa-solid fa-magnifying-glass-plus"></i>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              {/* Details */}
              <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3.5">
                <div className="flex items-center gap-2 text-gray-800 pb-2.5 border-b border-gray-100">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-xs border border-blue-100">
                    <i className="fa-solid fa-circle-info"></i>
                  </div>
                  <h3 className="font-bold text-sm">ข้อมูลการแจ้งเรื่อง</h3>
                </div>

                <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100/60 flex justify-between items-center">
                  <p className="text-xs font-bold text-gray-600"><i className="fa-solid fa-calendar-check mr-1.5 text-blue-600"></i>วันและเวลาที่แจ้งเรื่อง</p>
                  <p className="text-xs font-bold text-blue-700">{formatDateTime(selectedRequest.created_at)}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <p className="text-[11px] font-bold text-gray-400 mb-0.5"><i className="fa-solid fa-user mr-1.5 text-blue-500"></i>ผู้แจ้ง</p>
                    <p className="text-xs font-bold text-gray-800">{selectedRequest.full_name || `${selectedRequest.first_name || ''} ${selectedRequest.last_name || ''}`.trim() || '-'}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <p className="text-[11px] font-bold text-gray-400 mb-0.5"><i className="fa-solid fa-phone mr-1.5 text-blue-500"></i>เบอร์โทรศัพท์</p>
                    <p className="text-xs font-bold text-gray-800">{selectedRequest.phone || '-'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <p className="text-[11px] font-bold text-gray-400 mb-0.5"><i className="fa-solid fa-calendar mr-1.5 text-blue-500"></i>วันที่เกิดเหตุ</p>
                    <p className="text-xs font-bold text-gray-800">{formatLongDate(selectedRequest.incident_date)}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <p className="text-[11px] font-bold text-gray-400 mb-0.5"><i className="fa-solid fa-clock mr-1.5 text-blue-500"></i>เวลาที่เกิดเหตุ</p>
                    <p className="text-xs font-bold text-gray-800">{formatTime(selectedRequest.incident_time) || '-'}</p>
                  </div>
                </div>

                <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                  <p className="text-[11px] font-bold text-gray-400 mb-1"><i className="fa-solid fa-location-dot mr-1.5 text-blue-500"></i>สถานที่เกิดเหตุ</p>
                  <p className="text-xs font-medium text-gray-800 leading-relaxed">{selectedRequest.location || '-'}</p>
                  {selectedRequest.latitude && selectedRequest.longitude && (
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${selectedRequest.latitude},${selectedRequest.longitude}`} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="inline-flex items-center gap-1.5 mt-2 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg border border-blue-200 transition"
                    >
                      <i className="fa-solid fa-map-location-dot"></i> ดูพิกัดบน Google Maps
                    </a>
                  )}
                </div>

                <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                  <p className="text-[11px] font-bold text-gray-400 mb-1"><i className="fa-solid fa-pen-to-square mr-1.5 text-blue-500"></i>รายละเอียดเพิ่มเติม</p>
                  <p className="text-xs font-medium text-gray-800 leading-relaxed whitespace-pre-wrap">{selectedRequest.details || '-'}</p>
                </div>

                {(() => {
                  const curImages = detailImages[selectedRequest.req_id] || { before_images: [], after_images: [] };
                  const beforeImgs = curImages.before_images || [];

                  return (
                    <div>
                      <p className="text-xs font-bold text-gray-500 mb-2 flex items-center gap-1.5">
                        <i className="fa-solid fa-images text-blue-500"></i> รูปภาพประกอบ {beforeImgs.length > 0 ? `(${beforeImgs.length})` : ''}
                      </p>
                      {loadingImages ? (
                        <div className="text-center py-3 bg-gray-50 rounded-xl border border-gray-100">
                          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-1"></div>
                          <p className="text-[11px] text-gray-400 font-medium">กำลังโหลดรูปภาพ...</p>
                        </div>
                      ) : beforeImgs.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {beforeImgs.map((img: string, idx: number) => (
                            <div 
                              key={idx}
                              onClick={() => openLightbox(beforeImgs, idx)}
                              className="aspect-square rounded-xl overflow-hidden border border-gray-200 shadow-xs cursor-zoom-in bg-gray-100 hover:opacity-90 transition group relative"
                            >
                              <img src={img} alt={`ก่อนแก้ไข ${idx + 1}`} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/10 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold">
                                <i className="fa-solid fa-magnifying-glass-plus"></i>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400 bg-gray-50 p-3 rounded-xl border border-gray-100">ไม่มีการแนบรูปภาพ</p>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Bottom Action */}
              <div className="pt-2 pb-6 space-y-3">
                {(selectedRequest.req_st_id === 5 || selectedRequest.status === 'เสร็จสิ้น') && (
                  <div>
                    {!isAlreadyRated ? (
                      <button
                        onClick={() => handleStartRating(selectedRequest.req_id)}
                        className="w-full bg-linear-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-white font-bold py-3 rounded-xl shadow-md shadow-yellow-500/20 transition flex items-center justify-center gap-2 text-sm cursor-pointer"
                      >
                        <i className="fa-solid fa-star"></i>
                        ให้คะแนน
                      </button>
                    ) : (
                      <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 space-y-2.5 shadow-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-100">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                            <i className="fa-solid fa-circle-check text-emerald-600"></i>
                            <span>ให้คะแนนเรียบร้อยแล้ว</span>
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const score = Number(selectedRequest.rating_score || currentRating || 5);
                              return (
                                <i 
                                  key={star} 
                                  className={`fa-solid fa-star text-xs ${score >= star ? 'text-yellow-400' : 'text-gray-300'}`}
                                ></i>
                              );
                            })}
                            <span className="text-xs font-bold text-emerald-800 ml-1 font-sans">
                              ({Number(selectedRequest.rating_score || currentRating || 5)}/5)
                            </span>
                          </div>
                        </div>

                        {selectedRequest.rating_review ? (
                          <div className="text-xs font-medium text-gray-800 leading-relaxed whitespace-pre-wrap pt-1">
                            <span className="text-emerald-900 text-xs font-bold block mb-0.5">
                              ข้อเสนอแนะ
                            </span>
                            <p className="text-emerald-950/85">
                              {selectedRequest.rating_review}
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] text-emerald-700/80">
                            ไม่มีข้อเสนอแนะเพิ่มเติม
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Cancel Request */}
                {(selectedRequest.req_st_id === 1 || selectedRequest.status === 'รอรับเรื่อง' || selectedRequest.req_st_id === 2 || selectedRequest.status === 'รอตรวจสอบ') && (
                  <div className="pt-2 flex justify-center">
                    <button 
                      onClick={() => handleCancelRequest(selectedRequest.req_id)} 
                      className="px-3.5 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition cursor-pointer inline-flex items-center gap-1.5 active:scale-95 shadow-xs"
                    >
                      <i className="fa-solid fa-ban text-[11px]"></i>
                      <span>ยกเลิกการแจ้งเรื่อง</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div key="list-view" className="container mx-auto px-4 pb-10 pt-5 animate-page-transition">
          {loading ? (
            <p className="text-center text-gray-500 py-10">กำลังโหลดข้อมูล...</p>
          ) : requests.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-gray-500">ยังไม่มีประวัติการแจ้งเรื่อง</p>
              <a 
                href="/request" 
                className="mt-4 inline-block bg-blue-600 text-white font-bold px-6 py-2 rounded-xl text-sm hover:bg-blue-700 transition"
              >
                แจ้งเรื่องใหม่
              </a>
            </div>
          ) : (
            <>
              {/* Filter */}
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-4 transition-all">
                <div 
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50/80 transition-colors select-none"
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-colors ${
                      (filterStatus !== 'ALL' || filterTopic !== 'ALL')
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-blue-50 text-blue-600 border border-blue-100'
                    }`}>
                      <i className="fa-solid fa-filter"></i>
                    </div>
                    <span className="text-xs font-bold text-gray-800">ตัวกรอง</span>
                    <span className="text-[11px] font-medium text-gray-400">
                      ({filteredRequests.length}/{requests.length} เรื่อง)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {(filterStatus !== 'ALL' || filterTopic !== 'ALL') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFilterStatus('ALL');
                          setFilterTopic('ALL');
                        }}
                        className="w-6 h-6 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 flex items-center justify-center cursor-pointer transition active:scale-90 shadow-2xs"
                      >
                        <i className="fa-solid fa-rotate-left text-xs"></i>
                      </button>
                    )}
                    <div className="w-6 h-6 flex items-center justify-center text-gray-400">
                      <i className={`fa-solid fa-chevron-down text-xs transition-transform duration-300 ${isFilterOpen ? 'rotate-180 text-blue-600' : ''}`}></i>
                    </div>
                  </div>
                </div>

                {isFilterOpen && (
                  <div className="p-4 pt-0 border-t border-gray-100">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-400 mb-1">หัวข้อปัญหา</label>
                        <select
                          value={filterTopic}
                          onChange={(e) => setFilterTopic(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 text-gray-800 text-xs font-medium rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 transition cursor-pointer"
                        >
                          <option value="ALL">ทุกหัวข้อ</option>
                          {availableTopics.map((top) => (
                            <option key={top} value={top}>{top}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-gray-400 mb-1">สถานะการดำเนินงาน</label>
                        <select
                          value={filterStatus}
                          onChange={(e) => setFilterStatus(e.target.value)}
                          className="w-full bg-gray-50 border border-gray-200 text-gray-800 text-xs font-medium rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 transition cursor-pointer"
                        >
                          <option value="ALL">ทุกสถานะ</option>
                          <option value="1">รอรับเรื่อง</option>
                          <option value="2">รอตรวจสอบ</option>
                          <option value="3">กำลังดำเนินการ</option>
                          <option value="5">เสร็จสิ้น</option>
                          <option value="7">ยกเลิก</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {filteredRequests.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center shadow-sm my-4">
                  <div className="w-14 h-14 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-3 text-xl">
                    <i className="fa-solid fa-filter-circle-xmark"></i>
                  </div>
                  <h4 className="font-bold text-gray-800 text-sm mb-1">ไม่พบเรื่องที่ตรงกับตัวกรอง</h4>
                  
                </div>
              ) : (
                <>
                  {filteredRequests.map((item) => (
                    <div key={item.req_id} className="bg-white rounded-2xl shadow-sm p-5 mb-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="pr-2 min-w-0">
                          <span className="text-[11px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 whitespace-nowrap inline-block mb-1">
                            {item.req_id}
                          </span>
                          <h2 className="text-base font-bold text-gray-800 truncate py-0.5">{item.topic_name || item.topic}</h2>
                        </div>
                        <span className={`${getStatusBg(item.req_st_id || item.req_st_name || item.status)} text-xs px-3 py-1 rounded-full font-bold shadow-sm whitespace-nowrap`}>
                          {item.req_st_name || item.status || getStatusName(item.req_st_id)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-2 truncate py-0.5">
                        <i className="fa-solid fa-location-dot mr-2 text-gray-400"></i>{item.location}
                      </p>
                      <div className="flex justify-between items-center text-xs text-gray-400 border-t border-gray-200 pb-2 mb-2 pt-2 mt-1">
                        <span><i className="fa-solid fa-calendar mr-1"></i>{formatDate(item.created_at)}</span>
                        <span><i className="fa-solid fa-clock mr-1"></i>{formatTimeFromDateTime(item.created_at)}</span>
                      </div>
                      <p className="text-[10px] text-blue-500 mb-3 text-right font-medium">
                        <i className="fa-solid fa-clock-rotate-left mr-1"></i>
                        อัปเดต : {formatTimeSince(item.updated_at || item.created_at)}
                      </p>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleSelectRequest(item.req_id)} 
                          className="flex-1 bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold py-2 rounded-xl text-sm transition flex justify-center items-center cursor-pointer"
                        >
                          รายละเอียด
                        </button>
                        {(item.req_st_id === 5 || item.req_st_name === 'เสร็จสิ้น' || item.status === 'เสร็จสิ้น') && !item.is_rated && (
                          <button 
                            onClick={() => handleStartRating(item.req_id)} 
                            className="flex-1 bg-yellow-50 text-yellow-600 hover:bg-yellow-100 font-bold py-2 rounded-xl text-sm transition flex justify-center items-center cursor-pointer"
                          >
                            ให้คะแนน
                          </button>
                        )}
                        {item.is_rated && (
                          <div className="flex-1 bg-green-50 text-green-600 font-bold py-2 rounded-xl text-sm flex justify-center items-center shadow-xs">
                            ให้คะแนนแล้ว
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      )}
        </div>
      </div>

      {/* Footer */}
      <footer className="py-3 bg-white border-t border-gray-200 text-gray-400 text-xs font-medium shadow-xs mt-auto text-center">
        <div className="container mx-auto px-4 flex flex-col items-center justify-center text-center">
          <p className="tracking-wide">Copyright &copy; 2026 ICanFixThat. All rights reserved.</p>
        </div>
      </footer>
      {/* Image Lightbox */}
      <ImageLightbox
        isOpen={isLightboxOpen}
        images={lightboxImages}
        currentIndex={lightboxIndex}
        onClose={closeLightbox}
        onIndexChange={setLightboxIndex}
      />
    </div>
  );
};

export default RequestTracking;
