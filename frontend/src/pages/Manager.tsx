import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import { AppSwal } from '../utils/swalConfig';
import { getStatusBg } from '../utils/statusConfig';
import { useDebounce } from '../hooks/useDebounce';
import { useFormValidation } from '../hooks/useFormValidation';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { useImageLightbox, ImageLightbox } from '../hooks/useImageSystem';

interface ManagerTask {
  req_id: string;
  channel: 'LINE' | 'CALL';
  req_st_id: number;
  status: string;
  topic: string;
  details: string;
  location: string;
  incident_date: string;
  incident_time: string;
  created_at: string;
  updated_at: string;
  first_name: string;
  last_name: string;
  full_name: string | null;
  phone: string;
  assigned_to: number | null;
  assigned_full_name: string | null;
  submission_note: string | null;
  rework_note: string | null;
  submitted_at?: string;
  reworked_at?: string;
  duplicate_count: number;
  before_images_count?: number;
  after_images_count?: number;
  before_images?: string[] | null;
  after_images?: string[] | null;
}

const Manager: React.FC = () => {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<ManagerTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ pending: 0, rework: 0, approved: 0 });

  const [currentPage, setCurrentPage] = useState<number>(() => {
    const saved = sessionStorage.getItem('manager_current_page');
    return saved ? parseInt(saved, 10) : 1;
  });
  const [totalItems, setTotalItems] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'all' | '4' | '6' | '5'>(() => {
    const saved = sessionStorage.getItem('manager_status_filter');
    return (saved as any) || 'all';
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    const saved = sessionStorage.getItem('manager_search_filter');
    return saved || '';
  });
  const debouncedSearchQuery = useDebounce(searchQuery);
  const [topics, setTopics] = useState<any[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>(() => {
    const saved = sessionStorage.getItem('manager_topic_filter');
    return saved || '';
  });
  const limit = 10;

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

  useEffect(() => {
    sessionStorage.setItem('manager_current_page', String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    sessionStorage.setItem('manager_status_filter', statusFilter);
  }, [statusFilter]);

  useEffect(() => {
    sessionStorage.setItem('manager_search_filter', searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    sessionStorage.setItem('manager_topic_filter', selectedTopic);
  }, [selectedTopic]);

  const [selectedTask, setSelectedTask] = useState<ManagerTask | null>(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);
  const [isClosingInspectModal, setIsClosingInspectModal] = useState(false);
  const [isReworkModalOpen, setIsReworkModalOpen] = useState(false);
  const [isClosingReworkModal, setIsClosingReworkModal] = useState(false);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isClosingApproveModal, setIsClosingApproveModal] = useState(false);
  const [reworkReason, setReworkReason] = useState('');
  const {
    errors: reworkErrors,
    validate: validateRework,
    clearError: clearReworkError,
    clearAllErrors: clearAllReworkErrors
  } = useFormValidation(['reworkReason'], { idPrefix: 'manager-field-' });
  const [submittingAction, setSubmittingAction] = useState(false);
  const [taskImagesCache, setTaskImagesCache] = useState<Record<string, { before_images: string[]; after_images: string[] }>>({});
  const [loadingTaskImages, setLoadingTaskImages] = useState(false);

  const {
    isLightboxOpen,
    lightboxImages,
    lightboxIndex,
    setLightboxIndex,
    openLightbox,
    closeLightbox
  } = useImageLightbox();

  const fetchTasks = async (page = currentPage, status = statusFilter, search = searchQuery, topicId = selectedTopic) => {
    setLoading(true);
    try {
      const response = await axios.get('/api/core/manager/tasks', {
        params: {
          page,
          limit,
          status,
          search: search.trim(),
          topic_id: topicId
        }
      });
      if (response.data.status === 'success') {
        setTasks(response.data.data || []);
        setTotalItems(response.data.total || 0);
        if (response.data.stats) {
          setStats(response.data.stats);
        }
      }
    } catch (err: any) {
      console.error('❌ Error fetching manager tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks(currentPage, statusFilter, debouncedSearchQuery, selectedTopic);
  }, [currentPage, statusFilter, debouncedSearchQuery, selectedTopic]);

  useAutoRefresh(() => {
    fetchTasks(currentPage, statusFilter, debouncedSearchQuery, selectedTopic);
  });


  const handleOpenInspect = async (task: ManagerTask) => {
    const cached = taskImagesCache[task.req_id];
    setSelectedTask({
      ...task,
      before_images: cached ? cached.before_images : (task.before_images || []),
      after_images: cached ? cached.after_images : (task.after_images || [])
    });
    setIsInspectModalOpen(true);
    setIsClosingInspectModal(false);
    setIsReworkModalOpen(false);
    setIsApproveModalOpen(false);
    setReworkReason('');

    if (!cached) {
      setLoadingTaskImages(true);
      try {
        const res = await axios.get(`/api/core/requests/${task.req_id}/image`);
        const bImgs = res.data.before_images || [];
        const aImgs = res.data.after_images || [];
        setTaskImagesCache(prev => ({ ...prev, [task.req_id]: { before_images: bImgs, after_images: aImgs } }));
        setSelectedTask(prev => prev && prev.req_id === task.req_id ? {
          ...prev,
          before_images: bImgs,
          after_images: aImgs
        } : prev);
      } catch (err) {
        console.error('Failed to load task images:', err);
      } finally {
        setLoadingTaskImages(false);
      }
    }
  };

  const handleCloseInspect = () => {
    setIsClosingInspectModal(true);
    setTimeout(() => {
      setIsInspectModalOpen(false);
      setIsClosingInspectModal(false);
      setSelectedTask(null);
      setIsReworkModalOpen(false);
      setIsClosingReworkModal(false);
      setIsApproveModalOpen(false);
      setIsClosingApproveModal(false);
      setReworkReason('');
      clearAllReworkErrors();
    }, 200);
  };

  const handleOpenReworkModal = () => {
    setReworkReason('');
    clearAllReworkErrors();
    setIsInspectModalOpen(false);
    setIsReworkModalOpen(true);
    setIsClosingReworkModal(false);
  };

  const handleCloseReworkModal = () => {
    setIsClosingReworkModal(true);
    setTimeout(() => {
      setIsReworkModalOpen(false);
      setIsClosingReworkModal(false);
      setReworkReason('');
      clearAllReworkErrors();
      setIsInspectModalOpen(true);
    }, 200);
  };

  const handleOpenApproveModal = () => {
    setIsInspectModalOpen(false);
    setIsApproveModalOpen(true);
    setIsClosingApproveModal(false);
  };

  const handleCloseApproveModal = () => {
    setIsClosingApproveModal(true);
    setTimeout(() => {
      setIsApproveModalOpen(false);
      setIsClosingApproveModal(false);
      setIsInspectModalOpen(true);
    }, 200);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedTopic('');
    setCurrentPage(1);
  };

  const handleConfirmApprove = async () => {
    if (!selectedTask) return;

    setSubmittingAction(true);
    try {
      const response = await axios.post(`/api/core/manager/tasks/${selectedTask.req_id}/review`, {
        action: 'APPROVE'
      });

      if (response.data.status === 'success') {
        setIsApproveModalOpen(false);
        setIsInspectModalOpen(false);
        setSelectedTask(null);
        await AppSwal.fire({
          icon: 'success',
          title: 'อนุมัติสำเร็จ',
          text: response.data.message || 'อนุมัติปิดงานเรียบร้อยแล้ว',
          timer: 1800,
          showConfirmButton: false
        });
        fetchTasks(currentPage);
      }
    } catch (err: any) {
      console.error('❌ Error approving task:', err);
      AppSwal.fire({
        icon: 'error',
        title: 'ผิดพลาด',
        text: err.response?.data?.message || 'ไม่สามารถอนุมัติงานได้'
      });
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleReworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;

    const isValid = validateRework({
      reworkReason: !reworkReason.trim() ? 'กรุณาระบุเหตุผลที่ต้องการให้ช่างแก้ไขงาน' : ''
    });

    if (!isValid) return;

    setSubmittingAction(true);
    try {
      const response = await axios.post(`/api/core/manager/tasks/${selectedTask.req_id}/review`, {
        action: 'REWORK',
        rework_note: reworkReason.trim()
      });

      if (response.data.status === 'success') {
        setIsReworkModalOpen(false);
        setIsInspectModalOpen(false);
        setSelectedTask(null);
        setReworkReason('');
        clearAllReworkErrors();
        await AppSwal.fire({
          icon: 'success',
          title: 'สำเร็จ',
          text: response.data.message || 'ส่งกลับให้ช่างแก้ไขเรียบร้อยแล้ว',
          timer: 1800,
          showConfirmButton: false
        });
        fetchTasks(currentPage);
      }
    } catch (err: any) {
      console.error('❌ Error sending rework:', err);
      const apiMessage = err.response?.data?.message || 'เกิดข้อผิดพลาดในการส่งกลับแก้ไข';
      AppSwal.fire({
        icon: err.response?.status === 400 ? 'warning' : 'error',
        title: err.response?.status === 400 ? 'กรุณาระบุเหตุผล' : 'ผิดพลาด',
        text: apiMessage,
        confirmButtonColor: err.response?.status === 400 ? '#F59E0B' : '#2563EB'
      });
    } finally {
      setSubmittingAction(false);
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

  const totalPages = Math.ceil(totalItems / limit);

  return (
    <MainLayout>
      <div className="pb-10">
        <div className="bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 flex flex-col min-h-[800px]">
          {/* Header */}
          <div className="p-8 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-clipboard-check text-white text-xl"></i>
              </div>
              <div>
                <h2 className="font-black text-gray-800 text-2xl tracking-tight">งานหัวหน้า</h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">Manager Workbench</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {totalPages > 1 && (
                <span className="bg-blue-50 px-4 py-2.5 rounded-2xl border border-blue-100 text-blue-600 text-xs font-black uppercase tracking-widest">
                  หน้า {currentPage} / {totalPages}
                </span>
              )}
              <span className="bg-white px-5 py-2.5 rounded-2xl shadow-sm border border-blue-100 text-blue-600 text-sm font-black flex items-center gap-2">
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

          {/* Filter Bar */}
          <div className="px-6 py-3 bg-white border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 text-gray-500 uppercase text-sm font-bold">
                <i className="fa-solid fa-filter text-blue-600"></i>
                <span>ตัวกรอง</span>
              </div>

              {/* Search Bar */}
              <div className="relative min-w-[220px] flex-1 max-w-xs">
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
                  placeholder="ค้นหาตามรหัสเรื่อง, ผู้แจ้ง, สถานที่..."
                  className="w-full pl-9 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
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

              {/* Topic Filter */}
              <div className="relative min-w-[160px]">
                <select
                  value={selectedTopic}
                  onChange={(e) => {
                    setSelectedTopic(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-3.5 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none cursor-pointer"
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
              {(searchQuery || selectedTopic) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
                >
                  <i className="fa-solid fa-rotate-left text-xs"></i>
                </button>
              )}
            </div>

            {/* Tabs (Right) */}
            <div className="flex bg-gray-200/60 p-1.5 rounded-2xl w-full md:w-auto overflow-x-auto gap-1">
              <button
                type="button"
                onClick={() => { setStatusFilter('4'); setCurrentPage(1); }}
                className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  statusFilter === '4' ? 'bg-white text-purple-600 shadow-md' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <i className="fa-solid fa-clipboard-check"></i>
                รอตรวจรับ ({stats.pending})
              </button>
              <button
                type="button"
                onClick={() => { setStatusFilter('6'); setCurrentPage(1); }}
                className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  statusFilter === '6' ? 'bg-white text-amber-600 shadow-md' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <i className="fa-solid fa-triangle-exclamation"></i>
                ส่งกลับแก้ไข ({stats.rework})
              </button>
              <button
                type="button"
                onClick={() => { setStatusFilter('5'); setCurrentPage(1); }}
                className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  statusFilter === '5' ? 'bg-white text-emerald-600 shadow-md' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <i className="fa-solid fa-circle-check"></i>
                เสร็จสิ้น ({stats.approved})
              </button>
              <button
                type="button"
                onClick={() => { setStatusFilter('all'); setCurrentPage(1); }}
                className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  statusFilter === 'all' ? 'bg-white text-blue-600 shadow-md' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <i className="fa-solid fa-list-check"></i>
                ทั้งหมด ({stats.pending + stats.rework + stats.approved})
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse table-fixed">
              <colgroup>
                <col className="w-[130px]" />
                <col className="w-[170px]" />
                <col className="w-[28%]" />
                <col className="w-[24%]" />
                <col className="w-[180px]" />
                <col className="w-[165px]" />
              </colgroup>
              <thead className="bg-gray-50/50 text-gray-500 uppercase text-sm font-bold border-b border-gray-200">
                <tr>
                  <th className="p-6 text-center">รหัสเรื่อง</th>
                  <th className="p-6">วัน/เวลา</th>
                  <th className="p-6">หัวข้อ / รายละเอียด</th>
                  <th className="p-6">บันทึกการส่งมอบ</th>
                  <th className="p-6">ช่างผู้รับผิดชอบ</th>
                  <th className="p-6 pr-8 text-center">สถานะ</th>
                </tr>
              </thead>
              <tbody className="text-gray-700 divide-y divide-gray-200">
                {tasks.length === 0 && loading && (
                  <tr>
                    <td colSpan={6} className="p-20 text-center text-gray-400 font-medium">กำลังโหลดข้อมูล...</td>
                  </tr>
                )}
                {tasks.length === 0 && !loading && (
                  <tr>
                    <td colSpan={6} className="p-20 text-center text-gray-400 font-medium">ไม่พบรายการงานหัวหน้าในขณะนี้</td>
                  </tr>
                )}
                {tasks.map((task) => (
                  <tr 
                    key={task.req_id}
                    className="group cursor-pointer transition-all duration-200 hover:bg-blue-50/80 border-l-4 border-l-transparent hover:border-l-blue-600 shadow-xs"
                    onClick={() => handleOpenInspect(task)}
                  >
                    {/* รหัสคำร้อง */}
                    <td className="p-6 text-center align-middle">
                      <span className="text-xs font-black text-blue-600 bg-blue-50 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 px-2.5 py-1 rounded-lg border border-blue-100 shadow-xs inline-block transition-colors whitespace-nowrap">
                        {task.req_id}
                      </span>
                    </td>

                    {/* วัน/เวลา */}
                    <td className="p-6 align-middle">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-gray-800 whitespace-nowrap">{formatDateTime(task.created_at)}</span>
                        {task.updated_at && (
                          <span className="text-[10px] font-bold text-emerald-500 mt-1 whitespace-nowrap flex items-center gap-1">
                            <i className="fa-solid fa-clock-rotate-left scale-75"></i>
                            {formatDateTime(task.updated_at)}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* หัวข้อปัญหา */}
                    <td className="p-6 align-middle">
                      <p className="font-bold text-gray-800 group-hover:text-blue-700 transition-colors truncate">
                        {task.topic}
                      </p>
                      <p className="text-xs text-gray-400 font-medium line-clamp-1 mt-1">
                        {task.details}
                      </p>
                    </td>

                    {/* บันทึกการส่งมอบ */}
                    <td className="p-6 align-middle">
                      {task.submission_note ? (
                        <p className="text-gray-700 font-bold truncate">
                          {task.submission_note}
                        </p>
                      ) : (
                        <span className="text-gray-400 font-bold">ไม่มีบันทึก</span>
                      )}
                      {task.submitted_at && (
                        <span className="text-[10px] font-bold text-blue-600 mt-1 whitespace-nowrap flex items-center gap-1">
                          ส่งงาน : {formatDateTime(task.submitted_at)}
                        </span>
                      )}
                    </td>

                    {/* ช่างผู้รับผิดชอบ */}
                    <td className="p-6 align-middle">
                      <span className="font-bold text-gray-800 truncate block">
                        {task.assigned_full_name || 'เจ้าหน้าที่'}
                      </span>
                    </td>

                    {/* สถานะ */}
                    <td className="p-6 pr-8 text-center align-middle">
                      <span className={`${getStatusBg(task.req_st_id || task.status)} text-[10px] px-3 py-1.5 rounded-lg font-black uppercase tracking-wider shadow-xs inline-block whitespace-nowrap`}>
                        {task.status}
                      </span>
                    </td>
                  </tr>
                ))}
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
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === 1 ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white text-blue-600 shadow-sm border border-blue-100 hover:bg-blue-50'}`}
                >
                  <i className="fa-solid fa-chevron-left"></i>
                </button>
                
                <div className="hidden md:flex gap-1">
                  {[...Array(totalPages)].map((_, i) => (
                    <button
                      key={i + 1}
                      onClick={() => setCurrentPage(i + 1)}
                      className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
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
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === totalPages ? 'bg-gray-100 text-gray-300 cursor-not-allowed' : 'bg-white text-blue-600 shadow-sm border border-blue-100 hover:bg-blue-50'}`}
                >
                  <i className="fa-solid fa-chevron-right"></i>
                </button>
              </div>
            )}
          </div>
        </div>

      {/* หน้าต่างตรวจรับงาน */}
      {isInspectModalOpen && selectedTask && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-99999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 ${isClosingInspectModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-[2.5rem] shadow-25px border border-white/20 max-w-4xl w-full p-8 md:p-10 ${isClosingInspectModal ? 'swal-hide-animation' : 'swal-show-animation'} max-h-[90vh] flex flex-col text-left`}>
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6 shrink-0">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-clipboard-check text-2xl"></i>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-gray-800 text-2xl tracking-tight">ตรวจรับงาน</h3>
                    <span className={`${getStatusBg(selectedTask.req_st_id)} text-[10px] px-2.5 py-1 rounded-lg font-black uppercase tracking-wider shadow-2xs inline-block whitespace-nowrap`}>
                      {selectedTask.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-blue-600 font-black">{selectedTask.req_id}</span> ({selectedTask.topic})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/requests/${selectedTask.req_id}`, { state: { from: '/manager' } })}
                  className="px-4 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-100 text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
                >
                  <i className="fa-solid fa-arrow-up-right-from-square text-xs"></i>
                  <span>ดูรายละเอียดเต็ม</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseInspect}
                  className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1 space-y-6 pr-1 custom-scrollbar">
              {selectedTask.req_st_id === 6 && selectedTask.rework_note && (
                <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl text-amber-900 text-xs">
                  <div className="flex items-center justify-between font-black text-amber-800 mb-1">
                    <div className="flex items-center gap-2">
                      <i className="fa-solid fa-triangle-exclamation"></i>
                      <span>คำสั่งแก้ไขงานปัจจุบัน</span>
                    </div>
                    {selectedTask.reworked_at && (
                      <span className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                        <i className="fa-solid fa-clock-rotate-left scale-75"></i>
                        ส่งแก้ : {formatDateTime(selectedTask.reworked_at)}
                      </span>
                    )}
                  </div>
                  <p className="font-medium pl-5 leading-relaxed">{selectedTask.rework_note}</p>
                </div>
              )}

              {/* Before After */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-50/50 rounded-2xl p-5 border border-gray-200/80 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center text-xs font-black shadow-xs">
                        <i className="fa-solid fa-camera"></i>
                      </div>
                      <h4 className="font-black text-gray-800 text-sm tracking-tight">ก่อนแก้ไข (ผู้แจ้ง)</h4>
                    </div>

                    <div className="mb-4">
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                        <i className="fa-solid fa-align-left text-blue-500"></i>
                        รายละเอียดปัญหา
                      </label>
                      <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap font-medium shadow-2xs">
                        {selectedTask.details || 'ไม่มีการระบุรายละเอียดเพิ่มเติม'}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2.5 block flex items-center gap-1.5">
                        <i className="fa-solid fa-image text-blue-500"></i>
                        รูปภาพประกอบ
                      </label>
                      {loadingTaskImages ? (
                        <div className="text-center py-6 bg-slate-50/50 rounded-2xl border border-gray-200/80">
                          <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-1"></div>
                          <p className="text-xs text-gray-400 font-medium">กำลังโหลดรูปภาพ...</p>
                        </div>
                      ) : selectedTask.before_images && selectedTask.before_images.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2.5">
                          {selectedTask.before_images.map((img, idx) => (
                            <div 
                              key={idx} 
                              onClick={() => openLightbox(selectedTask.before_images || [], idx)}
                              className="aspect-square bg-white rounded-2xl overflow-hidden border border-gray-200 cursor-zoom-in hover:scale-105 transition-all shadow-xs"
                            >
                              <img src={img} alt={`Before ${idx + 1}`} className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-6 bg-slate-50/50 rounded-2xl border-2 border-dashed border-gray-200">
                          <p className="text-sm font-medium text-gray-400">
                            {selectedTask.channel === 'CALL' ? 'ไม่มีรูปภาพ (แจ้งเรื่องผ่าน Call Center)' : 'ไม่มีการแนบรูปภาพ'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50/50 rounded-2xl p-5 border border-gray-200/80 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-xs font-black shadow-xs">
                        <i className="fa-solid fa-screwdriver-wrench"></i>
                      </div>
                      <h4 className="font-black text-gray-800 text-sm tracking-tight">หลังแก้ไข (ผลงานเจ้าหน้าที่)</h4>
                    </div>

                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <i className="fa-solid fa-clipboard-check text-emerald-500"></i>
                          บันทึกการส่งมอบงาน
                        </label>
                        {selectedTask.submitted_at && (
                          <span className="text-[11px] font-bold text-blue-600 flex items-center gap-1">
                            ส่งงาน : {formatDateTime(selectedTask.submitted_at)}
                          </span>
                        )}
                      </div>
                      {selectedTask.submission_note ? (
                        <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 text-gray-700 text-sm leading-relaxed whitespace-pre-wrap font-medium shadow-2xs">
                          {selectedTask.submission_note}
                        </div>
                      ) : (
                        <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 text-gray-400 text-sm font-medium shadow-2xs">
                          ไม่มีบันทึกการส่งมอบงาน
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2.5 block flex items-center gap-1.5">
                        <i className="fa-solid fa-circle-check text-emerald-500"></i>
                        รูปภาพผลงาน
                      </label>
                      {loadingTaskImages ? (
                        <div className="text-center py-6 bg-slate-50/50 rounded-2xl border border-gray-200/80">
                          <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-1"></div>
                          <p className="text-xs text-gray-400 font-medium">กำลังโหลดรูปภาพ...</p>
                        </div>
                      ) : selectedTask.after_images && selectedTask.after_images.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2.5">
                          {selectedTask.after_images.map((img, idx) => (
                            <div 
                              key={idx} 
                              onClick={() => openLightbox(selectedTask.after_images || [], idx)}
                              className="aspect-square bg-white rounded-2xl overflow-hidden border border-gray-200 cursor-zoom-in hover:scale-105 transition-all shadow-xs"
                            >
                              <img src={img} alt={`After ${idx + 1}`} className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-6 bg-slate-50/50 rounded-2xl border-2 border-dashed border-gray-200">
                          <p className="text-sm font-medium text-gray-400">
                            ไม่มีการแนบรูปภาพผลงาน
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-gray-100 shrink-0">
              <div className="text-xs text-gray-500 font-bold flex items-center gap-1.5">
                <span>รับเรื่องเมื่อ {formatDateTime(selectedTask.created_at)} น.</span>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleCloseInspect}
                  className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  ปิด
                </button>

                {selectedTask.req_st_id !== 5 && (
                  <button
                    type="button"
                    onClick={handleOpenReworkModal}
                    disabled={submittingAction}
                    className="px-7 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-black shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <i className="fa-solid fa-rotate-left"></i>
                    <span>ส่งกลับแก้ไข</span>
                  </button>
                )}

                {selectedTask.req_st_id !== 5 && (
                  <button
                    type="button"
                    onClick={handleOpenApproveModal}
                    disabled={submittingAction}
                    className="px-8 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <i className="fa-solid fa-circle-check"></i>
                    <span>อนุมัติปิดงาน</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* REWORK MODAL */}
      {isReworkModalOpen && selectedTask && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-999999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 ${isClosingReworkModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-[2.5rem] shadow-25px border border-white/20 max-w-xl w-full p-8 md:p-10 ${isClosingReworkModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-triangle-exclamation text-2xl"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-2xl tracking-tight">ส่งกลับแก้ไข</h3>
                  <p className="text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-blue-600 font-black">{selectedTask.req_id}</span> ({selectedTask.topic})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseReworkModal}
                className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleReworkSubmit} className="space-y-5" noValidate>
              <div>
                <label htmlFor="manager-field-reworkReason" className="block text-base font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-pen-to-square text-amber-600 mr-2"></i>เหตุผลที่ต้องการให้แก้ไขงาน <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="manager-field-reworkReason"
                  rows={4}
                  maxLength={200}
                  value={reworkReason}
                  onChange={(e) => {
                    setReworkReason(e.target.value);
                    clearReworkError('reworkReason');
                  }}
                  placeholder="ระบุเหตุผลที่ต้องการให้ช่างแก้ไขงาน"
                  className={`block w-full px-4 py-3.5 rounded-2xl text-base outline-none transition-all text-gray-800 placeholder:text-gray-400 resize-none font-medium ${
                    reworkErrors.reworkReason
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-amber-500/20'
                  }`}
                ></textarea>
                {reworkErrors.reworkReason && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {reworkErrors.reworkReason}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseReworkModal}
                  className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-8 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-black shadow-xl shadow-amber-500/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {submittingAction ? (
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
                      ยืนยันส่งกลับแก้ไข
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* หน้าต่างยืนยันอนุมัติ */}
      {isApproveModalOpen && selectedTask && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-999999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 ${isClosingApproveModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-[2.5rem] shadow-25px border border-white/20 max-w-lg w-full p-8 md:p-10 ${isClosingApproveModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-5 border-b border-gray-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-circle-check text-2xl"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-2xl tracking-tight">อนุมัติปิดงาน</h3>
                  <p className="text-sm text-gray-500 font-bold mt-0.5">
                    ID : <span className="text-blue-600 font-black">{selectedTask.req_id}</span> ({selectedTask.topic})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseApproveModal}
                className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            {/* Modal Summary */}
            <div className="space-y-5">
              <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80 space-y-3 text-sm">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                  <span className="text-gray-500 font-bold">รหัสเรื่อง</span>
                  <span className="font-mono font-black text-blue-600">{selectedTask.req_id}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                  <span className="text-gray-500 font-bold">หัวข้อปัญหา</span>
                  <span className="font-bold text-gray-800">{selectedTask.topic}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                  <span className="text-gray-500 font-bold">ช่างผู้ส่งงาน</span>
                  <span className="font-bold text-gray-800">{selectedTask.assigned_full_name || 'เจ้าหน้าที่'}</span>
                </div>
                {selectedTask.submitted_at && (
                  <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                    <span className="text-gray-500 font-bold">วันเวลาส่งมอบงาน</span>
                    <span className="font-bold text-blue-600 flex items-center gap-1.5">
                      {formatDateTime(selectedTask.submitted_at)}
                    </span>
                  </div>
                )}
                
              </div>

              {/* Action Buttons */}
              <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseApproveModal}
                  className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApprove}
                  disabled={submittingAction}
                  className="px-8 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow-xl shadow-emerald-600/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {submittingAction ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      กำลังอนุมัติ...
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-circle-check"></i>
                      อนุมัติปิดงาน
                    </>
                  )}
                </button>
              </div>
            </div>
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
      </div>
    </MainLayout>
  );
};

export default Manager;
