import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import MainLayout from '../components/MainLayout';
import { AppSwal } from '../utils/swalConfig';
import { getStatusBg } from '../utils/statusConfig';
import { useDebounce } from '../hooks/useDebounce';
import { useFormValidation } from '../hooks/useFormValidation';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { useImageUpload, useImageLightbox, ImageLightbox } from '../hooks/useImageSystem';

interface TaskItem {
  req_id: string;
  channel: string;
  req_st_id: number;
  status: string;
  topic: string;
  details: string;
  location: string;
  incident_date: string;
  incident_time: string;
  created_at: string;
  updated_at?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  phone?: string;
  latitude?: number;
  longitude?: number;
  duplicate_count?: number;
  before_images_count?: number;
  after_images_count?: number;
  submission_note?: string;
  rework_note?: string;
  submitted_at?: string;
  reworked_at?: string;
  images?: string[];
  before_images?: string[];
  after_images?: string[];
}

const Tasks: React.FC = () => {
  const navigate = useNavigate();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [stats, setStats] = useState({ inProgress: 0, reviewing: 0, completed: 0, totalAssigned: 0 });
  const [loading, setLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState<number>(() => {
    const saved = sessionStorage.getItem('tasks_current_page');
    return saved ? parseInt(saved, 10) : 1;
  });
  const [activeTab, setActiveTab] = useState<'in_progress' | 'reviewing' | 'completed' | 'all'>(() => {
    const saved = sessionStorage.getItem('tasks_status_filter');
    return (saved as any) || 'in_progress';
  });
  const [search, setSearch] = useState<string>(() => {
    const saved = sessionStorage.getItem('tasks_search_filter');
    return saved || '';
  });
  const debouncedSearch = useDebounce(search);
  const [topics, setTopics] = useState<any[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>(() => {
    const saved = sessionStorage.getItem('tasks_topic_filter');
    return saved || '';
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  useEffect(() => {
    sessionStorage.setItem('tasks_current_page', String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    sessionStorage.setItem('tasks_status_filter', activeTab);
  }, [activeTab]);

  useEffect(() => {
    sessionStorage.setItem('tasks_search_filter', search);
  }, [search]);

  useEffect(() => {
    sessionStorage.setItem('tasks_topic_filter', selectedTopic);
  }, [selectedTopic]);

  const {
    isLightboxOpen,
    lightboxImages,
    lightboxIndex,
    setLightboxIndex,
    openLightbox,
    closeLightbox
  } = useImageLightbox();

  const [selectedTaskForComplete, setSelectedTaskForComplete] = useState<TaskItem | null>(null);
  const [isClosingCompleteModal, setIsClosingCompleteModal] = useState(false);
  const [repairNotes, setRepairNotes] = useState('');
  const [submittingComplete, setSubmittingComplete] = useState(false);
  const {
    errors: completeErrors,
    validate: validateComplete,
    clearError: clearCompleteError,
    clearAllErrors: clearAllCompleteErrors
  } = useFormValidation(['repairNotes', 'completionImages'], { idPrefix: 'complete-field-' });

  const {
    imagePreviews: completionImages,
    setImagePreviews: setCompletionImages,
    handleImageChange: handleImageUpload,
    removeImage: removeCompletionImage,
    clearImages: clearCompletionImages,
    getCompressedBase64
  } = useImageUpload({
    maxImages: 3,
    maxSizeMB: 5,
    limitTitle: 'จำกัดรูปภาพ',
    limitText: 'สามารถแนบรูปภาพผลงานหลังแก้ไขได้สูงสุด 3 รูป',
    onClearError: () => clearCompleteError('completionImages')
  });

  const [taskImages, setTaskImages] = useState<Record<string, { before_images: string[]; after_images: string[] }>>({});
  const [loadingTaskImages, setLoadingTaskImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchTopics = async () => {
      try {
        const res = await axios.get('/api/topics');
        setTopics(res.data || []);
      } catch (err) {
        console.error('❌ Failed to fetch topics:', err);
      }
    };
    fetchTopics();
  }, []);

  const PAGE_LIMIT = 4;

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/core/tasks', {
        params: {
          page: currentPage,
          limit: PAGE_LIMIT,
          status: activeTab,
          search: debouncedSearch,
          topic_id: selectedTopic
        }
      });

      if (res.data.status === 'success') {
        setTasks(res.data.data || []);
        setTotalItems(res.data.total || 0);
        setTotalPages(Math.ceil((res.data.total || 0) / PAGE_LIMIT) || 1);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('❌ Failed to fetch tasks:', err);
    } finally {
      setLoading(false);
    }
  }, [currentPage, activeTab, debouncedSearch, selectedTopic]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useAutoRefresh(fetchTasks);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedTopic('');
    setCurrentPage(1);
  };

  useEffect(() => {
    if (!tasks || tasks.length === 0) return;

    tasks.forEach((t) => {
      const hasImages = (t.before_images_count || 0) > 0 || (t.after_images_count || 0) > 0;
      if (hasImages && !taskImages[t.req_id] && !loadingTaskImages[t.req_id]) {
        setLoadingTaskImages((prev) => ({ ...prev, [t.req_id]: true }));
        axios.get(`/api/core/requests/${t.req_id}/image`)
          .then((res) => {
            setTaskImages((prev) => ({
              ...prev,
              [t.req_id]: {
                before_images: res.data.before_images || [],
                after_images: res.data.after_images || []
              }
            }));
          })
          .catch((err) => {
            console.error(`Failed to load images for task ${t.req_id}:`, err);
          })
          .finally(() => {
            setLoadingTaskImages((prev) => ({ ...prev, [t.req_id]: false }));
          });
      }
    });
  }, [tasks]);


  const openCompleteModal = (task: TaskItem) => {
    setSelectedTaskForComplete(task);
    setRepairNotes(task.submission_note || '');
    clearCompletionImages();
    const currentAfter = taskImages[task.req_id]?.after_images || (task.after_images && Array.isArray(task.after_images) ? task.after_images : []);
    if (currentAfter.length > 0) {
      setCompletionImages([...currentAfter]);
    }
    clearAllCompleteErrors();
    setIsClosingCompleteModal(false);
  };

  const closeCompleteModal = () => {
    setIsClosingCompleteModal(true);
    setTimeout(() => {
      setSelectedTaskForComplete(null);
      setIsClosingCompleteModal(false);
      setRepairNotes('');
      clearCompletionImages();
      clearAllCompleteErrors();
    }, 200);
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskForComplete) return;

    const isValid = validateComplete({
      repairNotes: !repairNotes.trim() ? 'กรุณาระบุรายละเอียดบันทึกผลการแก้ไขงานของช่างก่อนส่งมอบ' : '',
      completionImages: completionImages.length === 0 ? 'กรุณาแนบรูปภาพผลงานหลังแก้ไขอย่างน้อย 1 รูป' : ''
    });

    if (!isValid) return;

    try {
      setSubmittingComplete(true);
      const base64Images = await getCompressedBase64();
      const res = await axios.post(`/api/core/tasks/${selectedTaskForComplete.req_id}/complete`, {
        repair_notes: repairNotes.trim(),
        completion_images: base64Images
      });

      if (res.data.status === 'success') {
        setTaskImages((prev) => ({
          ...prev,
          [selectedTaskForComplete.req_id]: {
            before_images: prev[selectedTaskForComplete.req_id]?.before_images || [],
            after_images: base64Images
          }
        }));
        setSelectedTaskForComplete(null);
        setRepairNotes('');
        clearCompletionImages();
        await AppSwal.fire({
          icon: 'success',
          title: 'ส่งมอบงานสำเร็จ',
          text: res.data.message || 'ส่งมอบงานเรียบร้อยแล้ว',
          timer: 2500,
          showConfirmButton: false
        });
        fetchTasks();
      }
    } catch (err: any) {
      console.error('❌ Error completing task:', err);
      AppSwal.fire({
        icon: 'error',
        title: 'เกิดข้อผิดพลาด',
        text: err.response?.data?.message || 'ไม่สามารถส่งมอบงานได้'
      });
    } finally {
      setSubmittingComplete(false);
    }
  };

  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    const hasTz = dateStr.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(dateStr);
    const dateObj = new Date(
      hasTz 
        ? dateStr 
        : dateStr.includes('T') 
          ? dateStr + '+07:00' 
          : dateStr + 'T00:00:00+07:00'
    );
    return !isNaN(dateObj.getTime()) 
      ? dateObj.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' }) 
      : dateStr;
  };

  return (
    <MainLayout>
      <div className="pb-10">
        {/* Main Content */}
        <div className="bg-white rounded-3xl sm:rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 flex flex-col min-h-[800px]">
          {/* Header */}
          <div className="p-4 sm:p-6 md:p-8 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-screwdriver-wrench text-white text-xl"></i>
              </div>
              <div>
                <h2 className="font-black text-gray-800 text-xl sm:text-2xl tracking-tight">งานช่าง</h2>
                <p className="text-gray-500 text-[10px] sm:text-xs font-bold uppercase tracking-widest mt-0.5">Staff Workbench</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
              {totalPages > 1 && (
                <span className="bg-blue-50 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl border border-blue-100 text-blue-600 text-xs font-black uppercase tracking-widest">
                  หน้า {currentPage} / {totalPages}
                </span>
              )}
              <span className="bg-white px-4 sm:px-5 py-2 sm:py-2.5 rounded-2xl shadow-sm border border-blue-100 text-blue-600 text-xs sm:text-sm font-black flex items-center gap-2">
                {loading && (
                  <svg className="animate-spin h-4 w-4 text-blue-600" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                <span>{loading ? 'กำลังโหลด...' : `ทั้งหมด ${totalItems} รายการ`}</span>
              </span>
            </div>
          </div>
        {/* Filter Header */}
        <div className="px-4 py-3 sm:px-6 bg-white border-b border-gray-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-1">
            <div className="hidden sm:flex items-center gap-2 text-gray-500 uppercase text-xs sm:text-sm font-bold shrink-0">
              <i className="fa-solid fa-filter text-blue-600"></i>
              <span>ตัวกรอง</span>
            </div>

            {/* Search */}
            <div className="relative min-w-[180px] flex-1 max-w-full sm:max-w-xs">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs">
                <i className="fa-solid fa-magnifying-glass"></i>
              </div>
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                placeholder="ค้นหาตามรหัสเรื่อง, ผู้แจ้ง, สถานที่..."
                className="w-full pl-9 pr-8 py-2 sm:py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
              />
              {search && (
                <button
                  onClick={() => { setSearch(''); setCurrentPage(1); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                >
                  <i className="fa-solid fa-circle-xmark"></i>
                </button>
              )}
            </div>

            {/* Topic Filter */}
            <div className="relative min-w-[140px] flex-1 sm:flex-none">
              <select
                value={selectedTopic}
                onChange={(e) => {
                  setSelectedTopic(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-3.5 pr-8 py-2 sm:py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none cursor-pointer"
              >
                <option value="">หัวข้อทั้งหมด</option>
                {topics.map((tp) => (
                  <option key={tp.topic_id} value={tp.topic_id}>
                    {tp.topic_name}
                  </option>
                ))}
              </select>
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-[10px]">
                <i className="fa-solid fa-chevron-down"></i>
              </div>
            </div>

            {/* Reset Filter */}
            {(search || selectedTopic) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
              >
                <i className="fa-solid fa-rotate-left text-xs"></i>
              </button>
            )}
          </div>

          {/* Tabs */}
          <div className="flex bg-gray-200/60 p-1.5 rounded-2xl w-full md:w-auto overflow-x-auto gap-1 scrollbar-none">
            <button
              onClick={() => { setActiveTab('in_progress'); setCurrentPage(1); }}
              className={`shrink-0 md:shrink md:flex-1 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${activeTab === 'in_progress' ? 'bg-white text-blue-600 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fa-solid fa-screwdriver-wrench"></i>
              ต้องเข้าซ่อม ({stats.inProgress})
            </button>
            <button
              onClick={() => { setActiveTab('reviewing'); setCurrentPage(1); }}
              className={`shrink-0 md:shrink md:flex-1 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${activeTab === 'reviewing' ? 'bg-white text-purple-600 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fa-solid fa-clipboard-check"></i>
              รอตรวจรับ ({stats.reviewing})
            </button>
            <button
              onClick={() => { setActiveTab('completed'); setCurrentPage(1); }}
              className={`shrink-0 md:shrink md:flex-1 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${activeTab === 'completed' ? 'bg-white text-emerald-600 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fa-solid fa-circle-check"></i>
              เสร็จสิ้น ({stats.completed})
            </button>
            <button
              onClick={() => { setActiveTab('all'); setCurrentPage(1); }}
              className={`shrink-0 md:shrink md:flex-1 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${activeTab === 'all' ? 'bg-white text-slate-700 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fa-solid fa-list-check"></i>
              ทั้งหมด ({stats.totalAssigned})
            </button>
          </div>
        </div>

        {/* Task Cards */}
        <div className="p-3.5 sm:p-5 md:p-6 flex-1">
          {tasks.length === 0 && loading && (
            <div className="p-20 text-center text-gray-400 font-medium">
              กำลังโหลดข้อมูล...
            </div>
          )}
          {tasks.length === 0 && !loading && (
            <div className="p-20 text-center text-gray-400 font-medium">
              ไม่พบรายการงานช่างในขณะนี้
            </div>
          )}
          {tasks.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              {tasks.map((task) => {
                const canHandover = [3, 6].includes(task.req_st_id);

                return (
                  <div 
                    key={task.req_id}
                    className="bg-white rounded-2xl sm:rounded-[2rem] border border-gray-100 p-4 sm:p-6 shadow-md hover:shadow-xl transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4 pb-3 border-b border-gray-100 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100 shadow-xs inline-block whitespace-nowrap">
                            {task.req_id}
                          </span>
                          {Boolean(task.duplicate_count && task.duplicate_count > 0) && (
                            <span className="bg-purple-100 text-purple-600 text-[10px] font-black px-2.5 py-1 rounded-full border border-purple-200 shadow-xs inline-block whitespace-nowrap">
                              +{task.duplicate_count} รายการ
                            </span>
                          )}
                        </div>
                        <span className={`${getStatusBg(task.req_st_id || task.status)} text-[10px] px-3 py-1.5 rounded-lg font-black uppercase tracking-wider shadow-xs inline-block whitespace-nowrap`}>
                          {task.status}
                        </span>
                      </div>

                      <div className="mb-3 sm:mb-4">
                        <h4 className="font-bold text-gray-800 text-sm mb-1 group-hover:text-blue-700 transition-colors flex items-center gap-2">
                          <i className="fa-solid fa-tag text-blue-500 text-xs shrink-0"></i>
                          <span className="truncate">{task.topic}</span>
                        </h4>
                        <p className="text-xs font-bold text-gray-600 flex items-center gap-1.5 mb-2 truncate">
                          <i className="fa-solid fa-location-dot text-red-500 text-xs shrink-0"></i>
                          <span className="truncate">{task.location}</span>
                        </p>
                        <div className="bg-slate-50/80 p-3 rounded-xl sm:rounded-2xl border border-slate-200/80 shadow-2xs">
                          <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-600 uppercase tracking-wider mb-1">
                            <i className="fa-solid fa-align-left text-blue-500 text-[10px]"></i>
                            <span>รายละเอียดปัญหา</span>
                          </div>
                          <p className="text-xs text-slate-700 font-medium leading-relaxed truncate">
                            {task.details || 'ไม่มีการระบุรายละเอียดเพิ่มเติม'}
                          </p>
                        </div>

                        {task.rework_note && task.req_st_id === 6 && (
                          <div className="mt-3 bg-amber-50 border border-amber-200 p-3 rounded-xl sm:rounded-2xl text-xs text-left">
                            <div className="flex items-center justify-between font-bold text-amber-800 mb-1 flex-wrap gap-1">
                              <div className="flex items-center gap-1.5">
                                <i className="fa-solid fa-screwdriver-wrench text-amber-600 text-[11px]"></i>
                                <span>สิ่งที่ต้องแก้ไขเพิ่มเติม</span>
                              </div>
                              {task.reworked_at && (
                                <span className="text-[10px] font-bold text-amber-700 flex items-center gap-1">
                                  ส่งแก้ : {formatDateTime(task.reworked_at)}
                                </span>
                              )}
                            </div>
                            <p className="text-amber-900 font-medium pl-4 leading-relaxed">{task.rework_note}</p>
                          </div>
                        )}
                      </div>

                      <div className="bg-blue-50/50 rounded-xl p-2.5 sm:p-3 mb-3 sm:mb-4 border border-blue-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs truncate max-w-full">
                          <i className="fa-solid fa-user text-blue-600 shrink-0"></i>
                          <span className="font-bold text-gray-800 truncate">{task.full_name || 'ผู้แจ้งไม่ระบุชื่อ'}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {task.phone && (
                            <a
                              href={`tel:${task.phone}`}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black transition-all flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                            >
                              <i className="fa-solid fa-phone text-[10px]"></i>
                              {task.phone}
                            </a>
                          )}
                          {task.latitude && task.longitude && (
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${task.latitude},${task.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black transition-all flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
                            >
                              <i className="fa-solid fa-diamond-turn-right text-[10px]"></i>
                              นำทาง
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-400 font-medium mb-3 flex-wrap gap-1">
                        <span>เกิดเหตุ : {task.incident_date}</span>
                        <span>เวลา : {task.incident_time}</span>
                      </div>

                      {(() => {
                        const curImgs = taskImages[task.req_id];
                        const beforeImgs = curImgs ? curImgs.before_images : (task.before_images || []);
                        const afterImgs = curImgs ? curImgs.after_images : (task.after_images || []);
                        const beforeCount = task.before_images_count ?? beforeImgs.length;
                        const afterCount = task.after_images_count ?? afterImgs.length;
                        const hasImages = beforeCount > 0 || afterCount > 0 || beforeImgs.length > 0 || afterImgs.length > 0;

                        if (!hasImages) return null;

                        return (
                          <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 bg-gray-50/60 rounded-xl sm:rounded-2xl border border-gray-100 grid grid-cols-2 gap-2 sm:gap-3 divide-x divide-gray-200/60">
                            {/* รูปก่อนแก้ */}
                            <div className="flex flex-col pr-1">
                              <div className="flex items-center text-[11px] font-bold text-gray-600 mb-1.5">
                                <span className="flex items-center gap-1 text-blue-600 truncate">
                                  <i className="fa-solid fa-camera text-[10px]"></i>
                                  ก่อนแก้ไข
                                </span>
                              </div>
                              {beforeImgs.length > 0 ? (
                                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                                  {beforeImgs.map((img, idx) => (
                                    <div 
                                      key={`before-${idx}`}
                                      onClick={() => openLightbox(beforeImgs, idx)}
                                      className="w-13 h-13 sm:w-12 sm:h-12 rounded-xl bg-white overflow-hidden border border-gray-200 shrink-0 cursor-pointer hover:opacity-80 transition-opacity shadow-2xs"
                                    >
                                      <img src={img} alt={`before-${idx}`} className="w-full h-full object-cover" />
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="h-13 sm:h-12 rounded-xl border border-dashed border-gray-200 flex items-center justify-center text-[10px] text-gray-400 font-medium bg-white/50">
                                  ไม่มีรูป
                                </div>
                              )}
                            </div>

                            {/* รูปหลังแก้ */}
                            <div className="flex flex-col pl-2 sm:pl-3">
                              <div className="flex items-center text-[11px] font-bold text-gray-600 mb-1.5">
                                <span className="flex items-center gap-1 text-emerald-600 truncate">
                                  <i className="fa-solid fa-circle-check text-[10px]"></i>
                                  หลังแก้ไข
                                </span>
                              </div>
                              {afterImgs.length > 0 ? (
                                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                                  {afterImgs.map((img, idx) => (
                                    <div 
                                      key={`after-${idx}`}
                                      onClick={() => openLightbox(afterImgs, idx)}
                                      className="w-13 h-13 sm:w-12 sm:h-12 rounded-xl bg-white overflow-hidden border border-gray-200 shrink-0 cursor-pointer hover:opacity-80 transition-opacity shadow-2xs"
                                    >
                                      <img src={img} alt={`after-${idx}`} className="w-full h-full object-cover" />
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="h-13 sm:h-12 rounded-xl border border-dashed border-gray-200 flex items-center justify-center text-[10px] text-gray-400 font-medium bg-white/50">
                                  ไม่มีรูป
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Actions Footer */}
                    <div className="pt-3 sm:pt-4 border-t border-gray-100 flex items-center gap-2 sm:gap-3">
                      <button
                        onClick={() => navigate(`/requests/${task.req_id}`, { state: { from: '/tasks' } })}
                        className="px-3 sm:px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all active:scale-95 cursor-pointer flex-1 flex items-center justify-center min-h-[42px]"
                      >
                        <i className="fa-solid fa-eye mr-1.5"></i>รายละเอียด
                      </button>

                      {canHandover && (
                        <button
                          onClick={() => openCompleteModal(task)}
                          className="px-4 sm:px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all active:scale-95 cursor-pointer flex-1 flex items-center justify-center gap-1.5 min-h-[42px]"
                        >
                          <i className="fa-solid fa-cloud-arrow-up"></i>
                          ส่งมอบงาน
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Page Controls */}
        <div className="p-4 sm:p-6 bg-gray-50/30 border-t border-gray-200 flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-0 mt-auto">
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
            หน้า {currentPage} จาก {Math.max(1, totalPages)}
          </p>
          {totalPages > 1 && (
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className={`w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === 1 ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white text-blue-600 shadow-sm border border-blue-100 hover:bg-blue-50 cursor-pointer'}`}
              >
                <i className="fa-solid fa-chevron-left"></i>
              </button>
              
              <div className="hidden md:flex gap-1">
                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i + 1}
                    onClick={() => setCurrentPage(i + 1)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      currentPage === i + 1
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className={`w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === totalPages ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white text-blue-600 shadow-sm border border-blue-100 hover:bg-blue-50 cursor-pointer'}`}
              >
                <i className="fa-solid fa-chevron-right"></i>
              </button>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Completion Modal */}
      {selectedTaskForComplete && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-99999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 ${isClosingCompleteModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-3xl sm:rounded-[2.5rem] shadow-25px border border-white/20 max-w-xl w-full p-5 sm:p-8 md:p-10 max-h-[92vh] overflow-y-auto ${isClosingCompleteModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-4 sm:pb-5 border-b border-gray-100 mb-5 sm:mb-6">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-clipboard-check text-xl sm:text-2xl"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-xl sm:text-2xl tracking-tight">บันทึกส่งมอบงาน</h3>
                  <p className="text-xs sm:text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-blue-600 font-black">{selectedTaskForComplete.req_id}</span> ({selectedTaskForComplete.topic})
                  </p>
                </div>
              </div>
              <button
                onClick={closeCompleteModal}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-base sm:text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {/* Rework Notice */}
            {selectedTaskForComplete.rework_note && (
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl mb-5 text-left">
                <div className="flex items-center justify-between font-black text-amber-800 text-sm mb-1.5">
                  <div className="flex items-center gap-2">
                    <i className="fa-solid fa-screwdriver-wrench text-amber-600"></i>
                    <span>สิ่งที่ต้องแก้ไขเพิ่มเติม</span>
                  </div>
                  {selectedTaskForComplete.reworked_at && (
                    <span className="text-xs font-bold text-amber-700 flex items-center gap-1">
                      ส่งแก้ : {formatDateTime(selectedTaskForComplete.reworked_at)}
                    </span>
                  )}
                </div>
                <p className="text-amber-900 font-medium text-xs leading-relaxed pl-5.5">
                  {selectedTaskForComplete.rework_note}
                </p>
              </div>
            )}

            {/* Modal Form */}
            <form onSubmit={handleConfirmComplete} className="space-y-5" noValidate>
              <div>
                <label htmlFor="complete-field-repairNotes" className="block text-base font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-pen-to-square text-blue-600 mr-2"></i>รายละเอียดบันทึกการแก้ไข <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="complete-field-repairNotes"
                  rows={3}
                  maxLength={200}
                  value={repairNotes}
                  onChange={(e) => {
                    setRepairNotes(e.target.value);
                    clearCompleteError('repairNotes');
                  }}
                  placeholder="ระบุรายละเอียดผลการแก้ไข"
                  className={`block w-full px-4 py-3.5 rounded-2xl text-base outline-none transition-all text-gray-800 placeholder:text-gray-400 resize-none font-medium ${
                    completeErrors.repairNotes
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                  }`}
                ></textarea>
                {completeErrors.repairNotes && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {completeErrors.repairNotes}
                  </p>
                )}
              </div>

              <div id="complete-field-completionImages">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-base font-black text-gray-700">
                    <i className="fa-solid fa-camera text-blue-600 mr-2"></i>แนบรูปภาพผลงานหลังแก้ไข <span className="text-red-500">*</span>
                  </label>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-all ${
                    completionImages.length > 0 
                      ? 'bg-blue-50 text-blue-600 border-blue-200' 
                      : 'bg-gray-50 text-gray-500 border-gray-200'
                  }`}>
                    {completionImages.length}/3
                  </span>
                </div>
                
                <div className="flex flex-wrap gap-3 mb-1">
                  {completionImages.map((img, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => openLightbox(completionImages, idx)}
                      className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-gray-200 hover:border-blue-500 shadow-xs group cursor-zoom-in transition-all"
                    >
                      <img 
                        src={img} 
                        alt={`complete-img-${idx}`} 
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-110" 
                      />
                      <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs pointer-events-none">
                        <i className="fa-solid fa-magnifying-glass-plus text-sm"></i>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCompletionImage(idx);
                        }}
                        className="absolute top-1 right-1 bg-red-500/90 hover:bg-red-600 text-white w-6 h-6 rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-all cursor-pointer z-10"
                      >
                        <i className="fa-solid fa-xmark text-xs"></i>
                      </button>
                    </div>
                  ))}

                  {completionImages.length < 3 && (
                    <label className={`w-20 h-20 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all shadow-xs ${
                      completeErrors.completionImages
                        ? 'border-red-400 bg-red-50/20 hover:bg-red-50/40'
                        : 'border-gray-300 hover:border-gray-400 bg-gray-50 hover:bg-gray-100'
                    }`}>
                      <i className="fa-solid fa-plus text-gray-400 text-xl mb-0.5"></i>
                      <span className="text-[10px] text-gray-500 font-medium">เพิ่มรูปภาพ</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        multiple 
                        disabled={submittingComplete}
                        onChange={handleImageUpload} 
                        className="hidden" 
                      />
                    </label>
                  )}
                </div>
                {completeErrors.completionImages && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {completeErrors.completionImages}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeCompleteModal}
                  className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs text-center"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingComplete}
                  className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {submittingComplete ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      กำลังส่งมอบงาน...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-cloud-arrow-up"></i>
                      ยืนยันส่งมอบงาน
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

export default Tasks;
