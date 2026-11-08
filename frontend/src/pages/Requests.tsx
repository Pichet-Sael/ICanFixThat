import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppSwal } from '../utils/swalConfig';
import { getStatusBg } from '../utils/statusConfig';
import MainLayout from '../components/MainLayout';
import { useDebounce } from '../hooks/useDebounce';
import { useFormValidation } from '../hooks/useFormValidation';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

const getTodayBangkok = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
const getOneYearAgoBangkok = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
};
const getNowTimeBangkok = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour12: false, hour: '2-digit', minute: '2-digit' });

const Requests: React.FC = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<any[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  
  const [selectedStatus, setSelectedStatus] = useState(() => {
    return sessionStorage.getItem('requests_status_filter') || '';
  });
  const [selectedTopic, setSelectedTopic] = useState(() => {
    return sessionStorage.getItem('requests_topic_filter') || '';
  });
  const [selectedChannel, setSelectedChannel] = useState(() => {
    return sessionStorage.getItem('requests_channel_filter') || '';
  });
  const [searchQuery, setSearchQuery] = useState(() => {
    return sessionStorage.getItem('requests_search_filter') || '';
  });
  const debouncedSearchQuery = useDebounce(searchQuery);

  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isClosingCallModal, setIsClosingCallModal] = useState(false);
  const {
    errors: callErrors,
    validate: validateCall,
    clearError: clearCallError,
    clearAllErrors: clearAllCallErrors
  } = useFormValidation(
    ['firstName', 'lastName', 'phone', 'topic', 'location', 'details', 'incidentDate', 'incidentTime'],
    { idPrefix: 'call-field-' }
  );
  const [submittingCall, setSubmittingCall] = useState(false);
  const [callForm, setCallForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    location: '',
    topic: '',
    details: '',
    incidentDate: getTodayBangkok(),
    incidentTime: getNowTimeBangkok()
  });


  const handleTimeChange = (val: string) => {
    clearCallError('incidentTime');
    let clean = val.replace(/[^0-9:]/g, '');
    
    if (clean.length === 2 && !clean.includes(':') && callForm.incidentTime.length < 2) {
      clean = clean + ':';
    } else if (clean.length === 4 && !clean.includes(':')) {
      clean = clean.slice(0, 2) + ':' + clean.slice(2, 4);
    }
    
    if (clean.length > 5) clean = clean.slice(0, 5);
    setCallForm(prev => ({ ...prev, incidentTime: clean }));
  };

  const handleTimeBlur = () => {
    const val = callForm.incidentTime.trim();
    if (!val) return;
    
    if (/^\d{1,2}:\d{2}$/.test(val)) {
      const [h, m] = val.split(':');
      const hh = h.padStart(2, '0');
      const mm = m.padStart(2, '0');
      const hNum = parseInt(hh, 10);
      const mNum = parseInt(mm, 10);
      if (hNum >= 0 && hNum <= 23 && mNum >= 0 && mNum <= 59) {
        setCallForm(prev => ({ ...prev, incidentTime: `${hh}:${mm}` }));
      }
    }
  };

  const closeCallModal = () => {
    setIsClosingCallModal(true);
    setTimeout(() => {
      setIsCallModalOpen(false);
      setIsClosingCallModal(false);
      clearAllCallErrors();
      setCallForm({
        firstName: '',
        lastName: '',
        phone: '',
        location: '',
        topic: '',
        details: '',
        incidentDate: getTodayBangkok(),
        incidentTime: getNowTimeBangkok()
      });
    }, 240);
  };

  const [currentPage, setCurrentPage] = useState(() => {
    const savedPage = sessionStorage.getItem('requests_current_page');
    return savedPage ? parseInt(savedPage) : 1;
  });

  const itemsPerPage = 10;

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [statusRes, topicRes] = await Promise.all([
          axios.get('/api/request-status'),
          axios.get('/api/topics')
        ]);
        setStatuses(statusRes.data || []);
        setTopics(topicRes.data || []);
      } catch (err) {
        console.error('Error fetching filter options:', err);
      }
    };
    fetchOptions();
  }, []);

  useEffect(() => {
    sessionStorage.setItem('requests_current_page', currentPage.toString());
  }, [currentPage]);

  useEffect(() => {
    sessionStorage.setItem('requests_status_filter', selectedStatus);
  }, [selectedStatus]);

  useEffect(() => {
    sessionStorage.setItem('requests_topic_filter', selectedTopic);
  }, [selectedTopic]);

  useEffect(() => {
    sessionStorage.setItem('requests_channel_filter', selectedChannel);
  }, [selectedChannel]);

  useEffect(() => {
    sessionStorage.setItem('requests_search_filter', searchQuery);
  }, [searchQuery]);

  const fetchRequests = async (
    page: number = currentPage,
    statusId: string = selectedStatus,
    topicId: string = selectedTopic,
    search: string = searchQuery,
    channel: string = selectedChannel
  ) => {
    setLoading(true);
    try {
      const params: any = { page, limit: itemsPerPage };
      if (statusId) params.statusId = statusId;
      if (topicId) params.topicId = topicId;
      if (search.trim()) params.search = search.trim();
      if (channel) params.channel = channel;

      const response = await axios.get('/api/core/requests', { params });
      const { data, total } = response.data;
      setRequests(Array.isArray(data) ? data : []);
      setTotalItems(total || 0);
    } catch (error) {
      console.error('Error fetching core requests:', error);
      setRequests([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(currentPage, selectedStatus, selectedTopic, debouncedSearchQuery, selectedChannel);
  }, [currentPage, selectedStatus, selectedTopic, debouncedSearchQuery, selectedChannel]);

  useAutoRefresh(() => {
    fetchRequests(currentPage, selectedStatus, selectedTopic, debouncedSearchQuery, selectedChannel);
  });

  const handleStatusChange = (statusId: string) => {
    setSelectedStatus(statusId);
    setCurrentPage(1);
  };

  const handleTopicChange = (topicId: string) => {
    setSelectedTopic(topicId);
    setCurrentPage(1);
  };

  const handleChannelChange = (channel: string) => {
    setSelectedChannel(channel);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSelectedStatus('');
    setSelectedTopic('');
    setSelectedChannel('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const handleCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const firstName = callForm.firstName.trim();
    const lastName = callForm.lastName.trim();
    const phone = callForm.phone.trim();
    const location = callForm.location.trim();
    const topic = callForm.topic.trim();
    const details = callForm.details.trim();

    const todayBangkok = getTodayBangkok();
    const oneYearAgoBangkok = getOneYearAgoBangkok();
    const nowTimeBangkok = getNowTimeBangkok();

    const isValid = validateCall({
      firstName: !firstName ? 'กรุณาระบุชื่อ' : '',
      lastName: !lastName ? 'กรุณาระบุนามสกุล' : '',
      phone: !phone
        ? 'กรุณาระบุเบอร์โทรศัพท์'
        : !/^(0[689]\d{8}|0[2-57]\d{7})$/.test(phone)
        ? 'เบอร์โทรศัพท์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย 0 ตามด้วยเลขหมาย 9-10 หลัก)'
        : '',
      topic: !topic ? 'กรุณาเลือกหัวข้อปัญหา' : '',
      location: !location ? 'กรุณาระบุสถานที่เกิดเหตุ' : '',
      details: !details ? 'กรุณาระบุรายละเอียดปัญหา' : '',
      incidentDate: !callForm.incidentDate
        ? 'กรุณาระบุวันที่เกิดเหตุ'
        : callForm.incidentDate > todayBangkok
        ? 'วันที่เกิดเหตุต้องไม่เป็นวันในอนาคต'
        : callForm.incidentDate < oneYearAgoBangkok
        ? 'วันที่เกิดเหตุต้องย้อนหลังไม่เกิน 1 ปี'
        : '',
      incidentTime: !callForm.incidentTime
        ? 'กรุณาระบุเวลาที่เกิดเหตุ'
        : !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(callForm.incidentTime.trim())
        ? 'กรุณากรอกเวลาให้ถูกต้องในรูปแบบ 24 ชั่วโมง เช่น 14:30 (00:00 - 23:59)'
        : callForm.incidentDate === todayBangkok && callForm.incidentTime > nowTimeBangkok
        ? 'เวลาที่เกิดเหตุต้องไม่เป็นเวลาในอนาคต'
        : ''
    });

    if (!isValid) return;

    setSubmittingCall(true);
    try {
      const res = await axios.post('/api/core/requests/staff', {
        ...callForm,
        firstName,
        lastName,
        phone,
        location,
        topic,
        details
      });

      if (res.data.status === 'success') {
        closeCallModal();
        await AppSwal.fire({
          title: res.data?.message || 'บันทึกเรื่องร้องเรียนเรียบร้อยแล้ว',
          html: `
            <div class="text-center font-sans">
              <div class="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl text-center shadow-xs my-2">
                <span class="text-sm text-slate-600 font-bold block mb-1">รหัสเรื่องร้องเรียน</span>
                <span class="text-xl font-black text-blue-600 tracking-wider">${res.data.req_id}</span>
              </div>
            </div>
          `,
          icon: 'success',
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#2563eb'
        });

        fetchRequests(1);
      }
    } catch (err: any) {
      closeCallModal();
      AppSwal.fire({
        title: 'เกิดข้อผิดพลาด',
        text: err.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
        icon: 'error',
        confirmButtonColor: '#2563eb'
      });
    } finally {
      setSubmittingCall(false);
    }
  };

  const totalPages = Math.ceil(totalItems / itemsPerPage) || 0;

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '-';
    const dateObj = new Date(dateStr.includes('T') ? dateStr + '+07:00' : dateStr + 'T00:00:00+07:00');
    return !isNaN(dateObj.getTime()) 
      ? dateObj.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' }) 
      : dateStr;
  };

  return (
    <MainLayout>
      <div className="pb-10">
        <div className="bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 flex flex-col min-h-[800px]">
          <div className="p-8 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-list-ul text-white text-xl"></i>
              </div>
              <div>
                <h2 className="font-black text-gray-800 text-2xl tracking-tight">รายการแจ้งเรื่อง</h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">Real-time Feed</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsCallModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-xl shadow-md shadow-blue-600/20 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <i className="fa-solid fa-phone-volume text-xs"></i>
                <span>รับเรื่องใหม่</span>
              </button>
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
                {loading ? 'กำลังโหลด...' : `ทั้งหมด ${totalItems} รายการ`}
              </span>
            </div>
          </div>

          {/* Filter */}
          <div className="px-6 py-3 bg-white border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 text-gray-500 uppercase text-sm font-bold">
                <i className="fa-solid fa-filter text-blue-600"></i>
                <span>ตัวกรอง</span>
              </div>

              {/* Search */}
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

              {/* Channel */}
              <div className="relative min-w-[140px]">
                <select
                  value={selectedChannel}
                  onChange={(e) => handleChannelChange(e.target.value)}
                  className="w-full pl-3.5 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none cursor-pointer"
                >
                  <option value="">ทุกช่องทาง</option>
                  <option value="LINE">LINE OA</option>
                  <option value="CALL">Call Center</option>
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-[10px]">
                  <i className="fa-solid fa-chevron-down"></i>
                </div>
              </div>
              
              {/* Status */}
              <div className="relative min-w-[150px]">
                <select
                  value={selectedStatus}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="w-full pl-3.5 pr-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none cursor-pointer"
                >
                  <option value="">สถานะทั้งหมด</option>
                  {statuses.map((st) => (
                      <option key={st.req_st_id} value={st.req_st_id}>
                        {st.req_st_name}
                      </option>
                    ))}
                </select>
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-[10px]">
                  <i className="fa-solid fa-chevron-down"></i>
                </div>
              </div>

              {/* Topic */}
              <div className="relative min-w-[170px]">
                <select
                  value={selectedTopic}
                  onChange={(e) => handleTopicChange(e.target.value)}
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
              {(selectedStatus || selectedTopic || selectedChannel || searchQuery) && (
                <button
                  onClick={handleResetFilters}
                  className="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <i className="fa-solid fa-rotate-left text-xs"></i>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse table-fixed">
              <colgroup>
                <col className="w-[130px]" />
                <col className="w-[170px]" />
                <col className="w-[27%]" />
                <col className="w-[19%]" />
                <col className="w-[15%]" />
                <col className="w-[110px]" />
                <col className="w-[165px]" />
              </colgroup>
              <thead className="bg-gray-50/50 text-gray-500 uppercase text-sm font-bold border-b border-gray-200">
                <tr>
                  <th className="p-6 text-center">รหัสเรื่อง</th>
                  <th className="p-6">วัน/เวลา</th>
                  <th className="p-6">หัวข้อ / รายละเอียด</th>
                  <th className="p-6">สถานที่</th>
                  <th className="p-6">ผู้แจ้ง</th>
                  <th className="p-6 text-center">เรื่องซ้ำ</th>
                  <th className="p-6 pr-8 text-center">สถานะ</th>
                </tr>
              </thead>
              <tbody className="text-gray-700 divide-y divide-gray-200">
                {requests.length === 0 && loading && (
                  <tr>
                    <td colSpan={7} className="p-20 text-center text-gray-400 font-medium">กำลังโหลดข้อมูล...</td>
                  </tr>
                )}
                {requests.length === 0 && !loading && (
                  <tr>
                    <td colSpan={7} className="p-20 text-center text-gray-400 font-medium">ไม่พบรายการแจ้งเรื่องในขณะนี้</td>
                  </tr>
                )}
                {requests.map((item) => {
                  const formattedDate = formatDateTime(item.created_at);
                  const formattedUpdate = formatDateTime(item.updated_at || item.created_at);
                  const fullName = item.full_name || '-';

                  return (
                    <tr 
                      key={item.req_id} 
                      className="group cursor-pointer transition-all duration-200 hover:bg-blue-50/80 border-l-4 border-l-transparent hover:border-l-blue-600 shadow-xs"
                      onClick={() => navigate(`/requests/${item.req_id}`, { state: { from: '/requests' } })}
                    >
                      <td className="p-6 text-center align-middle">
                        <span className="text-xs font-black text-blue-600 bg-blue-50 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 px-2.5 py-1 rounded-lg border border-blue-100 shadow-xs inline-block transition-colors whitespace-nowrap">
                          {item.req_id}
                        </span>
                      </td>
                      <td className="p-6 align-middle">
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-gray-800 whitespace-nowrap">{formattedDate}</span>
                          {item.updated_at && (
                            <span className="text-[10px] font-bold text-emerald-500 mt-1 whitespace-nowrap flex items-center gap-1">
                              <i className="fa-solid fa-clock-rotate-left scale-75"></i>
                              {formattedUpdate}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-6 align-middle">
                        <p className="font-bold text-gray-800 group-hover:text-blue-700 transition-colors truncate">{item.topic}</p>
                        <p className="text-xs text-gray-400 font-medium line-clamp-1 mt-1">{item.details}</p>
                        {item.assigned_full_name && (
                          <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                            <i className="fa-solid fa-user-check text-[9px]"></i>
                            {item.assigned_full_name}
                          </span>
                        )}
                      </td>
                      <td className="p-6 align-middle">
                        <p className="font-bold text-gray-800 truncate">{item.location}</p>
                      </td>
                      <td className="p-6 align-middle">
                        <p className="font-bold text-gray-800 truncate">{fullName}</p>
                      </td>
                      <td className="p-6 text-center align-middle">
                        {item.duplicate_count > 0 ? (
                          <span className="bg-purple-100 text-purple-600 text-[10px] font-black px-2.5 py-1.5 rounded-full border border-purple-200 shadow-xs inline-block whitespace-nowrap">
                            +{item.duplicate_count} รายการ
                          </span>
                        ) : (
                          <span className="text-gray-800 text-sm font-bold">-</span>
                        )}
                      </td>
                      <td className="p-6 pr-8 text-center align-middle">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <span className={`${getStatusBg(item.req_st_id || item.status)} text-[10px] px-3 py-1.5 rounded-lg font-black uppercase tracking-wider shadow-xs inline-block whitespace-nowrap`}>
                            {item.status}
                          </span>
                          {item.channel === 'CALL' && item.req_st_id === 5 && !item.is_rated && (
                            <span className="bg-amber-50 text-amber-700 text-[9px] font-black px-2 py-0.5 rounded-md border border-amber-200/80 shadow-2xs inline-flex items-center gap-1 whitespace-nowrap">
                              <i className="fa-solid fa-phone-volume text-[8px] text-amber-500"></i>
                              รอประเมิน
                            </span>
                          )}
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

      {/* Modal Call Center */}
      {isCallModalOpen && createPortal(
        <div role="dialog" aria-modal="true" className={`fixed inset-0 z-9999 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 ${isClosingCallModal ? 'modal-backdrop-fadeout' : 'modal-backdrop-animation'}`}>
          <div className={`bg-white rounded-[2.5rem] shadow-25px border border-gray-100 max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 ${isClosingCallModal ? 'swal-hide-animation' : 'swal-show-animation'}`}>
            <div className="flex justify-between items-center pb-4 border-b border-gray-100 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-phone-volume text-2xl"></i>
                </div>
                <div>
                  <h3 className="font-black text-gray-800 text-xl tracking-tight">รับเรื่อง (Call Center)</h3>
                  <p className="text-sm text-gray-600 mt-0.5">สำหรับเจ้าหน้าที่บันทึกเรื่องรับแจ้งทางโทรศัพท์</p>
                </div>
              </div>
              <button
                onClick={closeCallModal}
                className="w-11 h-11 rounded-2xl bg-red-50 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-all cursor-pointer text-lg active:scale-95 shadow-xs"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleCallSubmit} noValidate className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="call-field-firstName" className="block text-sm font-black text-gray-700 mb-2">
                    <i className="fa-solid fa-user text-blue-500 mr-1.5"></i>ชื่อผู้แจ้ง <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="call-field-firstName"
                    type="text"
                    maxLength={25}
                    value={callForm.firstName}
                    onChange={(e) => {
                      clearCallError('firstName');
                      setCallForm({ ...callForm, firstName: e.target.value.replace(/[^a-zA-Z\u0E01-\u0E3A\u0E40-\u0E4E\s]/g, '') });
                    }}
                    placeholder="ระบุชื่อ"
                    className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all ${
                      callErrors.firstName
                        ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                        : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                    }`}
                  />
                  {callErrors.firstName && (
                    <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                      <i className="fa-solid fa-circle-exclamation text-xs"></i>
                      {callErrors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="call-field-lastName" className="block text-sm font-black text-gray-700 mb-2">
                    นามสกุล <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="call-field-lastName"
                    type="text"
                    maxLength={25}
                    value={callForm.lastName}
                    onChange={(e) => {
                      clearCallError('lastName');
                      setCallForm({ ...callForm, lastName: e.target.value.replace(/[^a-zA-Z\u0E01-\u0E3A\u0E40-\u0E4E\s]/g, '') });
                    }}
                    placeholder="ระบุนามสกุล"
                    className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all ${
                      callErrors.lastName
                        ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                        : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                    }`}
                  />
                  {callErrors.lastName && (
                    <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                      <i className="fa-solid fa-circle-exclamation text-xs"></i>
                      {callErrors.lastName}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="call-field-phone" className="block text-sm font-black text-gray-700 mb-2">
                    <i className="fa-solid fa-phone text-blue-500 mr-1.5"></i>เบอร์โทรศัพท์ <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="call-field-phone"
                    type="tel"
                    maxLength={callForm.phone.length >= 2 && ['2', '3', '4', '5', '7'].includes(callForm.phone[1]) ? 9 : 10}
                    value={callForm.phone}
                    onChange={(e) => {
                      clearCallError('phone');
                      const clean = e.target.value.replace(/\D/g, '');
                      if (!clean) {
                        setCallForm({ ...callForm, phone: '' });
                        return;
                      }
                      if (!clean.startsWith('0')) return;
                      if (clean.length >= 2) {
                        const secondDigit = clean[1];
                        if (!['6', '8', '9', '2', '3', '4', '5', '7'].includes(secondDigit)) return;
                        const maxDigits = ['2', '3', '4', '5', '7'].includes(secondDigit) ? 9 : 10;
                        setCallForm({ ...callForm, phone: clean.slice(0, maxDigits) });
                        return;
                      }
                      setCallForm({ ...callForm, phone: clean });
                    }}
                    placeholder="0xxxxxxxxx"
                    className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all ${
                      callErrors.phone
                        ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                        : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                    }`}
                  />
                  {callErrors.phone && (
                    <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                      <i className="fa-solid fa-circle-exclamation text-xs"></i>
                      {callErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="call-field-topic" className="block text-sm font-black text-gray-700 mb-2">
                    <i className="fa-solid fa-tag text-blue-500 mr-1.5"></i>หัวข้อปัญหา <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="call-field-topic"
                    value={callForm.topic}
                    onChange={(e) => {
                      clearCallError('topic');
                      setCallForm({ ...callForm, topic: e.target.value });
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all cursor-pointer ${
                      callErrors.topic
                        ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                        : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                    }`}
                  >
                    <option value="" disabled>-- {topics.length > 0 ? 'กรุณาเลือกหัวข้อ' : 'กำลังโหลดหัวข้อ...'} --</option>
                    {[...topics]
                      .sort((a, b) => (Number(a.topic_sort ?? a.topic_id)) - (Number(b.topic_sort ?? b.topic_id)))
                      .map((tp) => (
                        <option key={tp.topic_id} value={tp.topic_name}>
                          {tp.topic_name}
                        </option>
                      ))}
                  </select>
                  {callErrors.topic && (
                    <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                      <i className="fa-solid fa-circle-exclamation text-xs"></i>
                      {callErrors.topic}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="call-field-location" className="block text-sm font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-location-dot text-blue-500 mr-1.5"></i>สถานที่เกิดเหตุ <span className="text-red-500">*</span>
                </label>
                <input
                  id="call-field-location"
                  type="text"
                  maxLength={200}
                  value={callForm.location}
                  onChange={(e) => {
                    clearCallError('location');
                    setCallForm({ ...callForm, location: e.target.value });
                  }}
                  placeholder="ระบุสถานที่เกิดเหตุ"
                  className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all ${
                    callErrors.location
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                  }`}
                />
                {callErrors.location && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {callErrors.location}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="call-field-details" className="block text-sm font-black text-gray-700 mb-2">
                  <i className="fa-solid fa-pen-to-square text-blue-500 mr-1.5"></i>รายละเอียดเพิ่มเติม <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="call-field-details"
                  rows={3}
                  maxLength={200}
                  value={callForm.details}
                  onChange={(e) => {
                    clearCallError('details');
                    setCallForm({ ...callForm, details: e.target.value });
                  }}
                  placeholder="ระบุรายละเอียดปัญหา"
                  className={`block w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all resize-none font-medium ${
                    callErrors.details
                      ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                  }`}
                ></textarea>
                {callErrors.details && (
                  <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                    <i className="fa-solid fa-circle-exclamation text-xs"></i>
                    {callErrors.details}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="call-field-incidentDate" className="block text-sm font-black text-gray-700 mb-2">
                    <i className="fa-solid fa-calendar text-blue-500 mr-1.5"></i>วันที่เกิดเหตุ <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="call-field-incidentDate"
                    type="date"
                    min={getOneYearAgoBangkok()}
                    max={getTodayBangkok()}
                    value={callForm.incidentDate}
                    onChange={(e) => {
                      clearCallError('incidentDate');
                      setCallForm({ ...callForm, incidentDate: e.target.value });
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all font-medium ${
                      callErrors.incidentDate
                        ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                        : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                    }`}
                  />
                  {callErrors.incidentDate && (
                    <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                      <i className="fa-solid fa-circle-exclamation text-xs"></i>
                      {callErrors.incidentDate}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="call-field-incidentTime" className="block text-sm font-black text-gray-700 mb-2">
                    <i className="fa-solid fa-clock text-blue-500 mr-1.5"></i>เวลาที่เกิดเหตุ (24 ชม.) <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="call-field-incidentTime"
                    type="text"
                    name="incidentTime"
                    maxLength={5}
                    placeholder="hh:mm"
                    value={callForm.incidentTime}
                    onChange={(e) => handleTimeChange(e.target.value)}
                    onBlur={handleTimeBlur}
                    className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-all font-medium ${
                      callErrors.incidentTime
                        ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                        : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                    }`}
                  />
                  {callErrors.incidentTime && (
                    <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                      <i className="fa-solid fa-circle-exclamation text-xs"></i>
                      {callErrors.incidentTime}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeCallModal}
                  className="px-7 py-3 rounded-2xl bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm font-black transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingCall}
                  className="px-8 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black shadow-xl shadow-blue-600/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {submittingCall ? (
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
                      บันทึกเรื่องร้องเรียน
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </MainLayout>
  );
};

export default Requests;
