import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import { AppSwal, Toast } from '../utils/swalConfig';
import { useFormValidation } from '../hooks/useFormValidation';

const Topics: React.FC = () => {
  const [topics, setTopics] = useState<any[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [topicName, setTopicName] = useState('');
  const [topicSort, setTopicSort] = useState<number | string>('');
  const [editingTopicId, setEditingTopicId] = useState<number | null>(null);
  const [initialData, setInitialData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const fetchTopics = async (page: number = currentPage) => {
    try {
      const response = await axios.get(`/api/topics?page=${page}&limit=${itemsPerPage}`);
      const { data, total } = response.data;
      setTopics(Array.isArray(data) ? data : []);
      setTotalItems(total || 0);
      setLoading(false);
    } catch (error) {
      console.error('Error loading topics:', error);
      setTopics([]);
      setTotalItems(0);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics(currentPage);
  }, [currentPage]);

  const safeTopics = Array.isArray(topics) ? topics : [];
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 0;

  const paginate = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  const { errors, validate, clearError, clearAllErrors } = useFormValidation(
    ['topicName', 'topicSort'],
    { idPrefix: 'topic-field-' }
  );

  const resetForm = () => {
    setEditingTopicId(null);
    setInitialData(null);
    setTopicName('');
    setTopicSort('');
    clearAllErrors();
  };

  const isChanged = React.useMemo(() => {
    if (!editingTopicId) {
      return !!(topicName || topicSort);
    }
    return (
      topicName !== initialData.topicName ||
      Number(topicSort) !== initialData.topicSort
    );
  }, [editingTopicId, topicName, topicSort, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedTopicName = topicName.trim();
    const isValid = validate({
      topicName: !trimmedTopicName ? 'กรุณาระบุชื่อหัวข้อ' : '',
      topicSort:
        topicSort === '' || topicSort === null || topicSort === undefined
          ? 'กรุณาระบุลำดับการแสดงผล'
          : Number(topicSort) < 1
          ? 'ลำดับการแสดงผลต้องเป็นตัวเลขที่มากกว่า 0'
          : '',
    });

    if (!isValid) return;

    try {
      if (editingTopicId) {
        const res = await axios.put(`/api/core/topics/${editingTopicId}`, { topic_name: topicName, topic_sort: Number(topicSort) });
        AppSwal.fire({ 
          icon: 'success', 
          title: 'สำเร็จ', 
          text: res.data?.message || 'แก้ไขหัวข้อเรียบร้อยแล้ว', 
          timer: 2000, 
          showConfirmButton: false,
          customClass: {
            popup: 'rounded-[2.5rem] border-none shadow-2xl',
            confirmButton: 'rounded-[2.5rem] font-bold px-8 py-3',
          }
        });
      } else {
        const res = await axios.post('/api/core/topics', { topic_name: topicName, topic_sort: Number(topicSort) });
        AppSwal.fire({ 
          icon: 'success', 
          title: 'สำเร็จ', 
          text: res.data?.message || 'เพิ่มหัวข้อเรียบร้อยแล้ว', 
          timer: 2000, 
          showConfirmButton: false,
          customClass: {
            popup: 'rounded-[2.5rem] border-none shadow-2xl',
            confirmButton: 'rounded-[2.5rem] font-bold px-8 py-3',
          }
        });
      }
      resetForm();
      fetchTopics();
    } catch (error: any) {
      console.error('Error saving topic:', error);

      if (error._isHandled) return;

      let message = 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
      
      const backendMessage = error.response?.data?.message;
      if (backendMessage === 'Duplicate Data') {
        message = 'ชื่อหัวข้อหรือลำดับการแสดงผลนี้มีอยู่ในระบบแล้ว';
      } else if (backendMessage) {
        message = backendMessage;
      }
        
      AppSwal.fire({ icon: 'error', title: 'ผิดพลาด', text: message, confirmButtonColor: '#EF4444' });
    }
  };

  const deleteTopic = async (topicId: number) => {
    const result = await AppSwal.fire({
      title: 'ต้องการลบหัวข้อนี้?',
      text: "คุณไม่สามารถย้อนกลับการกระทำนี้ได้!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#E5E7EB',
      confirmButtonText: 'ลบข้อมูล',
      cancelButtonText: 'ยกเลิก'
    });

    if (result.isConfirmed) {
      try {
        const res = await axios.delete(`/api/core/topics/${topicId}`);
        AppSwal.fire({ icon: 'success', title: 'สำเร็จ', text: res.data?.message || 'ลบหัวข้อเรียบร้อยแล้ว', timer: 2000, showConfirmButton: false });
        fetchTopics();
      } catch (error: any) {
        console.error('Error deleting topic:', error);
        if (!error._isHandled) {
          const message = error.response?.data?.message || 'ไม่สามารถลบหัวข้อได้';
          AppSwal.fire({ 
            icon: 'error', 
            title: 'ผิดพลาด', 
            text: message, 
            confirmButtonColor: '#EF4444' 
          });
        }
      }
    }
  };

  const reorderTopics = async (newTopics: any[], movedTopicId: number) => {
    try {
      await axios.put('/api/core/topics/reorder/batch', {
        topics: newTopics.map(t => ({ topic_id: t.topic_id, topic_sort: t.topic_sort }))
      });
      
      const movedTopic = newTopics.find(t => t.topic_id === movedTopicId);
      const newRank = newTopics.sort((a, b) => a.topic_sort - b.topic_sort).findIndex(t => t.topic_id === movedTopicId) + 1;

      Toast.fire({
        position: 'bottom',
        html: `
          <div class="flex items-center justify-center text-left p-1 overflow-hidden">
            <div class="flex items-center gap-3">
              <div class="flex items-center gap-2">
                <p class="text-sm font-black text-emerald-600 uppercase tracking-widest leading-none">ปรับเปลี่ยนลำดับเรียบร้อย</p>
              </div>
              <div class="h-4 w-px bg-gray-400"></div>
              <div class="flex items-center gap-2">
                <h2 class="text-sm font-bold text-gray-800 truncate max-w-[180px]">
                  ${movedTopic?.topic_name}
                </h2>
                <span class="text-sm font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 shadow-xs">
                  ลำดับที่ ${newRank}
                </span>
              </div>
            </div>
          </div>
        `,
        icon: undefined,
        timer: 2000,
        width: 'auto',
        customClass: {
          popup: 'rounded-2xl shadow-2xl border border-blue-50/50 backdrop-blur-xl bg-white/95 mb-10',
          htmlContainer: 'm-0 p-3 px-6',
        },
        showClass: {
          popup: 'swal-show-animation'
        },
        hideClass: {
          popup: 'swal-hide-animation'
        }
      });

      fetchTopics();
    } catch (error: any) {
      console.error('Error reordering topics:', error);
      if (!error._isHandled) {
        const message = error.response?.data?.message || 'ไม่สามารถเปลี่ยนลำดับได้ในขณะนี้';
        AppSwal.fire({
          icon: 'error',
          title: 'ผิดพลาด',
          text: message,
          confirmButtonColor: '#EF4444'
        });
      }
      fetchTopics();
    }
  };

  const moveUp = (index: number) => {
    if (index <= 0) return;
    const newTopics = [...topics];
    const movedTopicId = newTopics[index].topic_id;
    const tempSort = newTopics[index].topic_sort;
    newTopics[index].topic_sort = newTopics[index - 1].topic_sort;
    newTopics[index - 1].topic_sort = tempSort;
    reorderTopics(newTopics, movedTopicId);
  };

  const moveDown = (index: number) => {
    if (index >= topics.length - 1) return;
    const newTopics = [...topics];
    const movedTopicId = newTopics[index].topic_id;
    const tempSort = newTopics[index].topic_sort;
    newTopics[index].topic_sort = newTopics[index + 1].topic_sort;
    newTopics[index + 1].topic_sort = tempSort;
    reorderTopics(newTopics, movedTopicId);
  };

  return (
    <MainLayout>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-10">
        {/* Add/Edit Form */}
        <div className="bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] p-10 border border-white/20 h-fit sticky top-8">
          <div className="flex items-center mb-8">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0 mr-4">
              <i className={`fa-solid ${editingTopicId ? 'fa-pen-to-square' : 'fa-plus-circle'} text-white text-xl`}></i>
            </div>
            <div>
              <h2 className="font-black text-gray-800 text-2xl tracking-tight">{editingTopicId ? 'แก้ไขหัวข้อ' : 'เพิ่มหัวข้อใหม่'}</h2>
              <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">Topic Management</p>
            </div>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="topic-field-topicName" className="block text-base font-black text-gray-700 mb-2 ml-1 uppercase">
                ชื่อหัวข้อ (Topic Name) <span className="text-red-500">*</span>
              </label>
              <input 
                id="topic-field-topicName"
                type="text" 
                placeholder="กรอกชื่อหัวข้อ" 
                maxLength={25}
                className={`block w-full p-3.5 rounded-xl outline-none transition-all placeholder:text-gray-400 ${
                  errors.topicName
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
                value={topicName}
                onChange={(e) => {
                  clearError('topicName');
                  setTopicName(e.target.value);
                }}
              />
              {errors.topicName && (
                <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                  <i className="fa-solid fa-circle-exclamation text-xs"></i>
                  {errors.topicName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="topic-field-topicSort" className="block text-base font-black text-gray-700 mb-2 ml-1 uppercase">
                ลำดับการแสดงผล (Sort) <span className="text-red-500">*</span>
              </label>
              <input 
                id="topic-field-topicSort"
                type="number" 
                placeholder="กรอกลำดับ" 
                min="1" 
                className={`block w-full p-3.5 rounded-xl outline-none transition-all placeholder:text-gray-400 ${
                  errors.topicSort
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20 text-gray-800'
                }`}
                value={topicSort}
                onChange={(e) => {
                  clearError('topicSort');
                  setTopicSort(e.target.value);
                }}
              />
              {errors.topicSort && (
                <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                  <i className="fa-solid fa-circle-exclamation text-xs"></i>
                  {errors.topicSort}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-4">
              <button 
                type="submit" 
                disabled={loading || !isChanged}
                className={`w-full py-4 rounded-xl text-white font-black shadow-xl transition-all transform active:scale-95 text-lg flex items-center justify-center gap-2 ${
                  loading || !isChanged ? 'bg-gray-400 text-white/50 cursor-not-allowed shadow-none' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
                }`}
              >
                <i className="fa-solid fa-cloud-arrow-up"></i>
                {editingTopicId ? 'บันทึกการแก้ไข' : 'เพิ่มหัวข้อ'}
              </button>
              
              {editingTopicId && (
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

        {/* Topic List */}
        <div className="lg:col-span-2 bg-white rounded-[2.5rem] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] overflow-hidden border border-white/20 flex flex-col min-h-[800px]">
          <div className="p-8 bg-linear-to-r from-blue-50/80 to-blue-50/30 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-tags text-white text-xl"></i>
              </div>
              <div>
                <h2 className="font-black text-gray-800 text-2xl tracking-tight">รายการหัวข้อ</h2>
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-0.5">Topic Registry</p>
              </div>
            </div>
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

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse table-fixed">
              <colgroup>
                <col className="w-[80px]" />
                <col className="w-[180px]" />
                <col className="w-[120px]" />
                <col className="w-[160px]" />
                <col className="w-[120px]" />
              </colgroup>
              <thead className="bg-gray-50/50 text-gray-500 uppercase text-sm font-bold border-b border-gray-200">
                <tr>
                  <th className="p-6 text-center">ลำดับ</th>
                  <th className="p-6">ชื่อหัวข้อ</th>
                  <th className="p-6 text-center">จัดเรียง</th>
                  <th className="p-6">วันที่สร้าง</th>
                  <th className="p-6 pr-8 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="text-gray-700 divide-y divide-gray-200">
                {safeTopics.length === 0 && loading && (
                  <tr>
                    <td colSpan={5} className="p-20 text-center text-gray-400 font-medium">กำลังโหลดข้อมูล...</td>
                  </tr>
                )}
                {safeTopics.length === 0 && !loading && (
                  <tr>
                    <td colSpan={5} className="p-20 text-center text-gray-400 font-medium">ไม่พบรายการหัวข้อ</td>
                  </tr>
                )}
                {safeTopics.map((topic, index) => {
                  const globalIndex = (currentPage - 1) * itemsPerPage + index;
                  const dateObj = topic.created_at ? new Date(topic.created_at) : null;
                  const createdAtDate = dateObj && !isNaN(dateObj.getTime()) 
                    ? dateObj.toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) 
                    : '-';
                  const isEditing = editingTopicId === topic.topic_id;

                  return (
                    <tr key={topic.topic_id} className={`group transition-all duration-200 hover:bg-blue-50/80 border-l-4 border-l-transparent hover:border-l-blue-600 shadow-xs ${isEditing ? 'bg-blue-50/90 border-l-blue-600' : ''}`}>
                      <td className="p-6 text-center align-middle">
                        <span className="inline-block px-3 py-1 bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 rounded-lg font-bold text-sm border border-blue-100 transition-colors whitespace-nowrap">
                          {topic.topic_sort}
                        </span>
                      </td>
                      <td className="p-6 align-middle">
                        <p className="font-semibold text-gray-800 truncate">
                          {topic.topic_name}
                        </p>
                      </td>
                      <td className="p-6 text-center align-middle">
                        <div className="flex justify-center gap-2">
                          <button 
                            onClick={() => moveUp(index)} 
                            disabled={globalIndex === 0 || index === 0}
                            className={`p-2.5 rounded-xl transition-all transform flex items-center justify-center ${
                              globalIndex === 0 || index === 0 
                                ? 'bg-gray-100 text-gray-300 cursor-not-allowed' 
                                : 'bg-emerald-50 text-emerald-600 border border-emerald-100/80 hover:bg-emerald-600 hover:text-white hover:scale-110 active:scale-95 shadow-xs cursor-pointer'
                            }`}
                          >
                            <i className="fa-solid fa-arrow-up text-base"></i>
                          </button>
                          <button 
                            onClick={() => moveDown(index)} 
                            disabled={globalIndex === totalItems - 1 || index === safeTopics.length - 1}
                            className={`p-2.5 rounded-xl transition-all transform flex items-center justify-center ${
                              globalIndex === totalItems - 1 || index === safeTopics.length - 1 
                                ? 'bg-gray-100 text-gray-300 cursor-not-allowed' 
                                : 'bg-indigo-50 text-indigo-600 border border-indigo-100/80 hover:bg-indigo-600 hover:text-white hover:scale-110 active:scale-95 shadow-xs cursor-pointer'
                            }`}
                          >
                            <i className="fa-solid fa-arrow-down text-base"></i>
                          </button>
                        </div>
                      </td>
                      <td className="p-6 align-middle">
                        <span className="text-gray-600 text-sm whitespace-nowrap">{createdAtDate}</span>
                      </td>
                      <td className="p-6 pr-8 text-center align-middle">
                        <div className="flex justify-center gap-2">
                          <button 
                            onClick={() => {
                              clearAllErrors();
                              setEditingTopicId(topic.topic_id);
                              setInitialData({
                                topicName: topic.topic_name,
                                topicSort: topic.topic_sort
                              });
                              setTopicName(topic.topic_name);
                              setTopicSort(topic.topic_sort);
                            }} 
                            className="bg-amber-50 text-amber-600 p-2.5 rounded-xl hover:bg-amber-500 hover:text-white transition-all transform hover:scale-110 shadow-sm cursor-pointer"
                          >
                            <i className="fa-solid fa-pencil"></i>
                          </button>
                          <button 
                            onClick={() => deleteTopic(topic.topic_id)} 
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

export default Topics;
