import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import { useAutoRefresh } from '../hooks/useAutoRefresh';

interface ExecutiveStats {
  byTopic: {
    topic_id: number;
    topic_name: string;
    total_count: number;
    resolved_count: number;
    in_progress_count: number;
    pending_count: number;
  }[];
  monthlyTrends: {
    month_key: string;
    month_label: string;
    total_submitted: number;
    total_resolved: number;
  }[];
  avgResolutionDays: string;
  aiDuplicatesCount: number;
  aiAvgConfidence: string;
  reviews?: {
    totalReviews: number;
    avgRating: string;
    positiveRate: number;
    totalFeedbackComments: number;
    distribution: {
      star5: number;
      star4: number;
      star3: number;
      star2: number;
      star1: number;
    };
    byTopic: {
      topic_id: number;
      topic_name: string;
      review_count: number;
      avg_rating: number;
    }[];
    recent: {
      req_id: string;
      rating: number;
      review: string | null;
      created_at: string;
      topic_name: string;
      staff_name?: string | null;
      staff_picture_url?: string | null;
    }[];
  };
  staffPerformance?: {
    user_id: number;
    username: string;
    full_name: string;
    role_name: string;
    line_picture_url?: string | null;
    total_assigned: number;
    completed_tasks: number;
    active_tasks: number;
    avg_rating: number;
    review_count: number;
    star5_count: number;
    avg_days: string;
  }[];
}

const formatThaiDate = (dateStr?: string) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' น.';
  } catch (e) {
    return dateStr;
  }
};

const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

const formatThaiMonthLabel = (monthKey?: string, fallbackLabel?: string) => {
  if (!monthKey) return fallbackLabel || '-';
  const [yearStr, monthStr] = monthKey.split('-');
  const m = parseInt(monthStr, 10);
  const y = parseInt(yearStr, 10);
  if (isNaN(m) || isNaN(y) || m < 1 || m > 12) return fallbackLabel || monthKey;
  const thaiYearShort = String(y + 543).slice(-2);
  return `${THAI_MONTHS_SHORT[m - 1]} ${thaiYearShort}`;
};

const Dashboard: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('all');
  const [execStats, setExecStats] = useState<ExecutiveStats | null>(null);
  const [basicStats, setBasicStats] = useState<any>({ total: 0, duplicates: 0, byStatus: [] });

  const fetchExecutiveData = useCallback(async () => {
    try {
      const [execRes, basicRes] = await Promise.all([
        axios.get('/api/core/executive-stats', { params: { timeRange } }),
        axios.get('/api/core/stats', { params: { timeRange } })
      ]);
      setExecStats(execRes.data);
      setBasicStats(basicRes.data);
    } catch (error) {
      console.error('Error fetching executive stats:', error);
    }
  }, [timeRange]);

  useEffect(() => {
    fetchExecutiveData();
  }, [fetchExecutiveData]);

  useAutoRefresh(fetchExecutiveData);

  const totalCount = basicStats.total || 0;
  const completedCount = basicStats.byStatus?.find((s: any) => s.status_id === 5 || s.status === 'เสร็จสิ้น')?.count || 0;
  const inProgressCount = basicStats.byStatus?.find((s: any) => s.status_id === 3 || s.status === 'กำลังดำเนินการ')?.count || 0;
  const cancelledCount = basicStats.byStatus?.find((s: any) => s.status_id === 7 || s.status === 'ยกเลิก')?.count || 0;

  const activePendingTotal = Math.max(0, totalCount - completedCount - cancelledCount);
  const resolutionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const maxTopicCount = Math.max(...(execStats?.byTopic?.map(t => t.total_count) || [1]), 1);
  const maxTrendCount = Math.max(...(execStats?.monthlyTrends?.map(t => Math.max(t.total_submitted, t.total_resolved)) || [1]), 1);

  return (
    <MainLayout>
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8">
        <div>
          <h1 className="text-4xl font-black text-white tracking-tight">Dashboard</h1>
          <p className="text-blue-200/70 font-semibold mt-1">สรุปภาพรวมและการวิเคราะห์ประสิทธิภาพการรับเรื่องร้องเรียน</p>
        </div>

        {/* Time Filter */}
        <div className="bg-white/10 backdrop-blur-md border border-white/10 p-1.5 rounded-2xl flex items-center gap-1 shadow-xl">
          <button
            onClick={() => setTimeRange('7d')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${timeRange === '7d' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'text-gray-300 hover:text-white hover:bg-white/5'}`}
          >
            7 วันล่าสุด
          </button>
          <button
            onClick={() => setTimeRange('30d')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${timeRange === '30d' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'text-gray-300 hover:text-white hover:bg-white/5'}`}
          >
            30 วันล่าสุด
          </button>
          <button
            onClick={() => setTimeRange('all')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${timeRange === 'all' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'text-gray-300 hover:text-white hover:bg-white/5'}`}
          >
            ทั้งหมด
          </button>
        </div>
      </div>

      {/* Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5 mb-10">
            {/* อัตราแก้ไขสำเร็จ */}
            <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 relative overflow-hidden group hover:scale-[1.02] transition-all">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-gray-800 font-black text-lg mt-0.5">อัตราแก้ไขสำเร็จ</h3>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">Resolution Rate</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-chart-line text-lg"></i>
                </div>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black text-gray-800">{resolutionRate}%</span>
              </div>
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full rounded-full transition-all duration-1000 shadow-[0_0_12px_rgba(34,197,94,0.4)]"
                  style={{ width: `${resolutionRate}%` }}
                ></div>
              </div>
            </div>

            {/* ระยะเวลาแก้ไขเฉลี่ย */}
            <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 relative overflow-hidden group hover:scale-[1.02] transition-all">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-gray-800 font-black text-lg mt-0.5">ระยะเวลาแก้ไขเฉลี่ย</h3>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">Avg Response Time</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-stopwatch text-lg"></i>
                </div>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black text-gray-800">{execStats?.avgResolutionDays || '1.5'}</span>
                <span className="text-sm font-bold">วัน</span>
              </div>
              <p className="text-[11px] font-medium text-gray-500">
                คำนวณจากเรื่องที่ปิดงานสำเร็จ
              </p>
            </div>

            {/* ความพึงพอใจ */}
            <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 relative overflow-hidden group hover:scale-[1.02] transition-all">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-gray-800 font-black text-lg mt-0.5">ความพึงพอใจ</h3>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">Rating</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-500 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-star text-lg"></i>
                </div>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black text-gray-800">{execStats?.reviews?.avgRating || '0.0'}</span>
                <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100 flex items-center gap-1">
                  <i className="fa-solid fa-star text-[10px]"></i>
                  {execStats?.reviews?.totalReviews || 0} รีวิว
                </span>
              </div>
              <p className="text-[11px] font-medium text-gray-500">
                คะแนนเฉลี่ยจากการประเมิน (เต็ม 5.0)
              </p>
            </div>

            {/* เรื่องซ้ำที่ AI คัดกรอง */}
            <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 relative overflow-hidden group hover:scale-[1.02] transition-all">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-gray-800 font-black text-lg mt-0.5">เรื่องซ้ำที่ AI คัดกรอง</h3>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">AI Optimization</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-robot text-lg"></i>
                </div>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black text-gray-800">{execStats?.aiDuplicatesCount || basicStats.duplicates || 0}</span>
                <span className="text-[11px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-100">
                  แม่นยำ {execStats?.aiAvgConfidence || '85'}%
                </span>
              </div>
              <p className="text-[11px] font-medium text-gray-500">
                จำนวนเรื่องร้องเรียนที่ AI พบว่าเป็นเรื่องซ้ำ
              </p>
            </div>

            {/* เรื่องคงค้าง */}
            <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 relative overflow-hidden group hover:scale-[1.02] transition-all">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-gray-800 font-black text-lg mt-0.5">เรื่องคงค้าง</h3>
                  <p className="text-gray-500 font-bold uppercase tracking-widest text-[10px]">Active Workload</p>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-500 shadow-sm flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-clock text-lg"></i>
                </div>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black text-gray-800">{activePendingTotal}</span>
                <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                  กำลังทำ {inProgressCount}
                </span>
              </div>
              <p className="text-[11px] font-medium text-gray-500">
                เรื่องที่ยังไม่เสร็จสิ้นและไม่ถูกยกเลิก
              </p>
            </div>
          </div>

          {/* Channel Card */}
          {(() => {
            const lineVal = basicStats.byChannel?.line || 0;
            const callVal = basicStats.byChannel?.call || 0;
            const sumVal = lineVal + callVal || 1;
            const linePct = Math.round((lineVal / sumVal) * 100);
            const callPct = 100 - linePct;

            return (
              <div className="bg-white rounded-[2.5rem] p-7 shadow-25px border border-white/20 mb-10 transition-all hover:shadow-2xl">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 text-white flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-code-compare text-xl"></i>
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-gray-800 tracking-tight">ช่องทางการรับเรื่อง</h2>
                      <p className="text-gray-500 text-xs font-semibold">เปรียบเทียบสัดส่วนช่องทางการรับเรื่อง (LINE OA กับ Call Center)</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-gray-50 px-3.5 py-1.5 rounded-xl border border-gray-200/60">
                    <span className="text-sm font-black text-blue-600">ทั้งหมด {lineVal + callVal} รายการ</span>
                  </div>
                </div>

                <div className="mb-6">
                  <div className="flex justify-between text-xs font-bold text-gray-500 mb-2">
                    <span className="text-emerald-600 flex items-center gap-1.5">
                      <i className="fa-brands fa-line text-sm"></i> LINE OA ({linePct}%)
                    </span>
                    <span className="text-slate-700 flex items-center gap-1.5">
                      <i className="fa-solid fa-headset text-xs"></i> Call Center ({callPct}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 h-4 rounded-full overflow-hidden flex p-0.5 shadow-inner border border-gray-200/50">
                    <div 
                      className="bg-emerald-500 h-full rounded-l-full transition-all duration-1000"
                      style={{ width: `${linePct}%` }}
                    ></div>
                    <div 
                      className="bg-slate-700 h-full rounded-r-full transition-all duration-1000"
                      style={{ width: `${callPct}%` }}
                    ></div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-emerald-50/60 border border-emerald-100 p-5 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                        <i className="fa-brands fa-line text-2xl"></i>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-500">แจ้งผ่าน LINE OA</p>
                        <p className="text-sm font-black text-emerald-600">LINE Official Account</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-3xl font-black text-emerald-600">{lineVal}</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                        <i className="fa-solid fa-headset text-xl"></i>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-500">แจ้งผ่าน Call Center</p>
                        <p className="text-sm font-black text-slate-700">Telephone</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-3xl font-black text-slate-700">{callVal}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Charts) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
            {/* Topic */}
            <div className="bg-white rounded-[2.5rem] shadow-xl p-8 border border-white/20 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 text-white flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-chart-simple text-xl"></i>
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-gray-800 tracking-tight">แยกตามหมวดหมู่ปัญหา</h2>
                      <p className="text-gray-500 text-xs font-semibold">เปรียบเทียบจำนวนเรื่องร้องเรียนตามหมวดหมู่ปัญหา</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-gray-50 px-3.5 py-1.5 rounded-xl border border-gray-200/60">
                    <span className="text-sm font-black text-blue-600">รวม {execStats?.byTopic?.length || 0} หมวดหมู่</span>
                  </div>
                </div>

                <div className="space-y-5 my-4">
                  {execStats?.byTopic && execStats.byTopic.length > 0 ? (
                    execStats.byTopic.slice(0, 6).map((topic) => {
                      const topicPct = totalCount > 0 ? Math.round((topic.total_count / totalCount) * 100) : 0;
                      const topicResolvePct = topic.total_count > 0 ? Math.round((topic.resolved_count / topic.total_count) * 100) : 0;
                      return (
                        <div key={topic.topic_id} className="space-y-1.5">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-gray-800 text-sm flex items-center gap-2">
                              <i className="fa-solid fa-tag text-blue-500 text-xs"></i>
                              {topic.topic_name}
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="text-gray-500 font-semibold">{topic.total_count} เรื่อง ({topicPct}%)</span>
                              <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                แก้แล้ว {topicResolvePct}%
                              </span>
                            </div>
                          </div>
                          <div className="w-full bg-gray-100 h-3 rounded-full overflow-hidden flex">
                            <div 
                              className="bg-amber-400 h-full transition-all duration-700 opacity-80" 
                              style={{ width: `${(topic.pending_count / maxTopicCount) * 100}%` }}
                              title={`รอรับเรื่อง ${topic.pending_count}`}
                            ></div>
                            <div 
                              className="bg-blue-500 h-full transition-all duration-700 opacity-80" 
                              style={{ width: `${(topic.in_progress_count / maxTopicCount) * 100}%` }}
                              title={`กำลังดำเนินการ ${topic.in_progress_count}`}
                            ></div>
                            <div 
                              className="bg-emerald-500 h-full transition-all duration-700" 
                              style={{ width: `${(topic.resolved_count / maxTopicCount) * 100}%` }}
                              title={`เสร็จสิ้น ${topic.resolved_count}`}
                            ></div>
                            
                            
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-10 text-gray-400 font-medium">ไม่มีข้อมูลหมวดหมู่</div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-center gap-6 text-xs font-bold text-gray-500">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-400"></span> รอรับเรื่อง</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-500"></span> กำลังดำเนินการ</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500"></span> เสร็จสิ้น</span>
              </div>
            </div>

            {/* Monthly Trends */}
            <div className="bg-white rounded-[2.5rem] shadow-xl p-8 border border-white/20 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-600/20 text-white flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-chart-area text-xl"></i>
                    </div>
                    <div>
                      <h2 className="text-xl font-black text-gray-800 tracking-tight">แนวโน้มการแจ้งเรื่องย้อนหลัง</h2>
                      <p className="text-gray-500 text-xs font-semibold">สถิติการแจ้งเรื่องและแก้ไขในแต่ละเดือน</p>
                    </div>
                  </div>
                </div>

                <div className="min-h-[240px] flex items-end justify-between gap-4 pt-8 pb-2 px-4 border-b border-gray-100">
                  {execStats?.monthlyTrends && execStats.monthlyTrends.length > 0 ? (
                    execStats.monthlyTrends.map((trend) => {
                      const subHeight = Math.max(Math.round((trend.total_submitted / maxTrendCount) * 100), 10);
                      const resHeight = Math.max(Math.round((trend.total_resolved / maxTrendCount) * 100), 5);
                      return (
                        <div key={trend.month_key} className="flex-1 flex flex-col items-center gap-2 group">
                          <div className="w-full flex items-end justify-center gap-1.5 h-[160px] relative">
                            <div 
                              className="w-1/2 bg-blue-500 rounded-t-lg transition-all duration-700 group-hover:bg-blue-600 relative"
                              style={{ height: `${subHeight}%` }}
                              title={`แจ้งเข้า ${trend.total_submitted} เรื่อง`}
                            >
                              <span className="opacity-0 group-hover:opacity-100 absolute -top-7 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity whitespace-nowrap z-10">
                                {trend.total_submitted}
                              </span>
                            </div>
                            <div 
                              className="w-1/2 bg-emerald-500 rounded-t-lg transition-all duration-700 group-hover:bg-emerald-600 relative"
                              style={{ height: `${resHeight}%` }}
                              title={`แก้ไขเสร็จ ${trend.total_resolved} เรื่อง`}
                            >
                              <span className="opacity-0 group-hover:opacity-100 absolute -top-7 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow transition-opacity whitespace-nowrap z-10">
                                {trend.total_resolved}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-gray-500 truncate w-full text-center">
                            {formatThaiMonthLabel(trend.month_key, trend.month_label)}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="w-full text-center py-16 text-gray-400 font-medium">ไม่มีข้อมูลแนวโน้ม</div>
                  )}
                </div>
              </div>

              <div className="pt-4 flex items-center justify-center gap-6 text-xs font-bold text-gray-500">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-blue-500"></span> ยอดแจ้งเข้า</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500"></span> แก้ไขสำเร็จ</span>
              </div>
            </div>
          </div>

          {(() => {
            const reviewData = execStats?.reviews;
            const avgNum = parseFloat(reviewData?.avgRating || '0.0');

            return (
              <div className="mb-10">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500 shadow-lg shadow-amber-500/20 text-white flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-star text-2xl"></i>
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">ความพึงพอใจจากประชาชน</h2>
                      <p className="text-blue-200/70 text-xs font-semibold">การประเมินความพึงพอใจและรีวิวจากประชาชน</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-white shadow-sm">
                    <span className="text-sm font-bold">ทั้งหมด</span>
                    <span className="text-sm font-black text-white">{reviewData?.totalReviews || 0} รีวิว</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Rating */}
                  <div className="lg:col-span-5 bg-white rounded-[2.5rem] p-8 shadow-25px border border-white/20 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-4 mb-6 border-b border-gray-100">
                        <h3 className="text-lg font-black text-gray-800 tracking-tight">คะแนนภาพรวม</h3>
                        <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
                          พึงพอใจ {reviewData?.positiveRate || 0}%
                        </span>
                      </div>

                      {/* Main Score */}
                      <div className="flex items-center gap-6 p-6 rounded-3xl bg-linear-to-br from-amber-50/60 to-orange-50/40 border border-amber-100/80 mb-6">
                        <div className="text-center shrink-0">
                          <span className="text-5xl font-black text-gray-900 tracking-tight block">
                            {reviewData?.avgRating || '0.0'}
                          </span>
                          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mt-0.5 block">เต็ม 5.0</span>
                        </div>

                        <div className="flex-1 space-y-1.5">
                          {/* Star Icons */}
                          <div className="flex items-center gap-1 text-amber-400 text-lg">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <i
                                key={star}
                                className={`fa-solid ${
                                  star <= Math.floor(avgNum)
                                    ? 'fa-star text-amber-400'
                                    : star - avgNum <= 0.5
                                    ? 'fa-star-half-stroke text-amber-400'
                                    : 'fa-star text-gray-200'
                                }`}
                              ></i>
                            ))}
                          </div>
                          <p className="text-xs font-bold text-gray-700">
                            {avgNum >= 4.5
                              ? 'ความพึงพอใจระดับดีเยี่ยม'
                              : avgNum >= 3.5
                              ? 'ความพึงพอใจระดับดี'
                              : avgNum > 0
                              ? 'ระดับพอใช้ ควรพัฒนา'
                              : 'ยังไม่มีข้อมูลคะแนน'}
                          </p>
                          <p className="text-[11px] text-gray-500 font-medium">
                            จากผู้ประเมินทั้งหมด {reviewData?.totalReviews || 0} รายการ
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h4 className="text-xs font-black text-gray-600 uppercase tracking-wider mb-2">การกระจายตัวของคะแนน</h4>
                        {[5, 4, 3, 2, 1].map((star) => {
                          const count = (reviewData?.distribution as any)?.[`star${star}`] || 0;
                          const total = reviewData?.totalReviews || 1;
                          const pct = total > 0 && reviewData?.totalReviews ? Math.round((count / total) * 100) : 0;
                          const barColors: Record<number, string> = {
                            5: 'bg-emerald-500',
                            4: 'bg-blue-500',
                            3: 'bg-amber-400',
                            2: 'bg-orange-400',
                            1: 'bg-red-400'
                          };

                          return (
                            <div key={star} className="flex items-center gap-3 text-xs">
                              <div className="w-12 font-bold text-gray-700 flex items-center gap-1 shrink-0">
                                <span>{star}</span>
                                <i className="fa-solid fa-star text-amber-400 text-[10px]"></i>
                              </div>
                              <div className="flex-1 bg-gray-100 h-2.5 rounded-full overflow-hidden">
                                <div
                                  className={`${barColors[star]} h-full rounded-full transition-all duration-700`}
                                  style={{ width: `${pct}%` }}
                                ></div>
                              </div>
                              <div className="w-16 text-right font-bold text-gray-500 text-[11px] shrink-0">
                                {count} ({pct}%)
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {reviewData?.byTopic && reviewData.byTopic.length > 0 && (
                      <div className="mt-6 pt-5 border-t border-gray-100">
                        <h4 className="text-xs font-black text-gray-600 uppercase tracking-wider mb-3">คะแนนเฉลี่ยแยกตามหมวดหมู่</h4>
                        <div className="space-y-2">
                          {reviewData.byTopic.slice(0, 3).map((item) => (
                            <div key={item.topic_id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-gray-50/80 border border-gray-100">
                              <span className="font-bold text-gray-700 truncate mr-2">{item.topic_name}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <i className="fa-solid fa-star text-amber-400 text-xs"></i>
                                <span className="font-black text-gray-900">{item.avg_rating}</span>
                                <span className="text-[10px] text-gray-500">({item.review_count})</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Reviews */}
                  <div className="lg:col-span-7 bg-white rounded-[2.5rem] p-8 shadow-25px border border-white/20 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-4 mb-6 border-b border-gray-100">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs">
                            <i className="fa-solid fa-comment-dots text-sm"></i>
                          </div>
                          <div>
                            <h3 className="text-lg font-black text-gray-800 tracking-tight">ความคิดเห็นและข้อเสนอแนะล่าสุด</h3>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 bg-gray-50 px-3.5 py-1.5 rounded-xl border border-gray-200/60">
                          <span className="text-sm font-black text-blue-600">รวม {reviewData?.totalFeedbackComments || 0} รายการ</span>
                        </div>
                      </div>

                      <div className="space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
                        {reviewData?.recent && reviewData.recent.length > 0 ? (
                          reviewData.recent.map((rev, idx) => (
                            <div
                              key={`${rev.req_id}-${idx}`}
                              className="p-5 rounded-2xl bg-gray-50/80 hover:bg-blue-50/40 border border-gray-100 hover:border-blue-100 transition-all group"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-black text-xs text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-100 font-mono">
                                    {rev.req_id}
                                  </span>
                                  {rev.topic_name && (
                                    <span className="text-xs font-bold text-gray-700 bg-white px-2 py-0.5 rounded-md border border-gray-200">
                                      {rev.topic_name}
                                    </span>
                                  )}
                                </div>

                                {/* Stars */}
                                <div className="flex items-center gap-1 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-100">
                                  <div className="flex items-center text-amber-400 text-xs gap-0.5">
                                    {Array.from({ length: rev.rating }).map((_, sIdx) => (
                                      <i key={sIdx} className="fa-solid fa-star text-[10px]"></i>
                                    ))}
                                  </div>
                                  <span className="text-xs font-black text-amber-900 ml-1">{rev.rating} / 5</span>
                                </div>
                              </div>

                              {/* Review Text */}
                              {rev.review ? (
                                <p className="text-sm text-gray-800 font-bold leading-relaxed my-2 px-0.5">
                                  {rev.review}
                                </p>
                              ) : (
                                <p className="text-xs text-gray-500 font-medium my-2 px-0.5">
                                  ให้คะแนนความพึงพอใจโดยไม่ได้ระบุข้อความเพิ่มเติม
                                </p>
                              )}

                              <div className="flex items-center justify-between text-xs text-gray-500 font-semibold mt-2 pt-2 border-t border-gray-200/40">
                                <div className="flex items-center gap-1.5">
                                  {rev.staff_name ? (
                                    <>
                                      <i className="fa-solid fa-user-gear text-gray-500"></i>
                                      <span>ช่างผู้รับผิดชอบ : <span className="text-gray-600 font-bold">{rev.staff_name}</span></span>
                                    </>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </div>
                                 <div>
                                   <span>{formatThaiDate(rev.created_at)}</span>
                                 </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-16 text-gray-400 font-medium">
                            <div className="w-14 h-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-3 text-2xl">
                              <i className="fa-regular fa-star"></i>
                            </div>
                            <p className="text-sm font-bold text-gray-600">ยังไม่มีการประเมินจากประชาชน</p>
                            <p className="text-xs text-gray-500 mt-1">คะแนนและรีวิวจะแสดงที่นี่เมื่อผู้แจ้งเรื่องทำการประเมินผ่าน LINE</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {(() => {
            const staffList = execStats?.staffPerformance || [];
            const top3 = staffList.slice(0, 3);
            const maxCompleted = Math.max(...staffList.map((s) => s.completed_tasks), 1);

            return (
              <div className="mb-10">
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-600/20 text-white flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-user-gear text-2xl"></i>
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-white tracking-tight">ความพึงพอใจรายช่าง</h2>
                      <p className="text-blue-200/70 text-xs font-semibold">การประเมินความพึงพอใจของช่างปฏิบัติงาน</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-white shadow-sm">
                    <span className="text-sm font-bold">ทั้งหมด</span>
                    <span className="text-sm font-black text-white">{staffList.length} นาย</span>
                  </div>
                </div>

                {/* Top 3 Cards */}
                {top3.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    {top3.map((staff, idx) => {
                      const medalStyles = [
                        {
                          rankLabel: '🥇 อันดับ 1',
                          badgeBg: 'bg-amber-50 text-amber-800 border-amber-200/80',
                          avatarBg: 'bg-amber-50 text-amber-600 border border-amber-100',
                        },
                        {
                          rankLabel: '🥈 อันดับ 2',
                          badgeBg: 'bg-slate-50 text-slate-700 border-slate-200/80',
                          avatarBg: 'bg-slate-50 text-slate-600 border border-slate-200',
                        },
                        {
                          rankLabel: '🥉 อันดับ 3',
                          badgeBg: 'bg-orange-50 text-orange-800 border-orange-200/80',
                          avatarBg: 'bg-orange-50 text-orange-600 border border-orange-100',
                        }
                      ];
                      const style = medalStyles[idx] || medalStyles[2];

                      return (
                        <div
                          key={staff.user_id}
                          className="bg-white rounded-[2.5rem] p-7 shadow-25px border border-white/20 relative overflow-hidden transition-all flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex justify-between items-start mb-5">
                              <span className={`text-xs font-black px-3 py-1 rounded-xl border ${style.badgeBg} flex items-center gap-1.5 shadow-xs`}>
                                {style.rankLabel}
                              </span>
                              <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-100 px-3 py-1 rounded-xl text-amber-900 text-xs font-black">
                                <i className="fa-solid fa-star text-amber-400 text-xs"></i>
                                <span>{staff.avg_rating > 0 ? staff.avg_rating.toFixed(1) : '-'}</span>
                                {staff.review_count > 0 && (
                                  <span className="text-[10px] text-amber-600 font-bold">({staff.review_count})</span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3.5 mb-5">
                              {staff.line_picture_url ? (
                                <img
                                  src={staff.line_picture_url}
                                  alt={staff.full_name}
                                  className="w-13 h-13 rounded-2xl object-cover border border-gray-200 shadow-xs shrink-0"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                    const fallback = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                                    if (fallback) fallback.style.display = 'flex';
                                  }}
                                />
                              ) : null}
                              <div
                                style={{ display: staff.line_picture_url ? 'none' : 'flex' }}
                                className={`w-13 h-13 rounded-2xl ${style.avatarBg} font-black text-lg items-center justify-center shadow-xs shrink-0`}
                              >
                                {staff.full_name?.charAt(0) || '?'}
                              </div>
                              <div className="overflow-hidden">
                                <h4 className="text-lg font-black text-gray-800 truncate">{staff.full_name}</h4>
                                <p className="text-xs text-gray-500 font-bold mt-0.5">เจ้าหน้าที่ปฏิบัติงาน</p>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-gray-100 text-xs">
                            <div className="bg-gray-50/80 p-3.5 rounded-2xl border border-gray-100">
                              <p className="text-gray-500 text-xs font-bold">ปิดงานสำเร็จ</p>
                              <p className="text-lg font-black text-emerald-600 mt-0.5">{staff.completed_tasks} งาน</p>
                            </div>
                            <div className="bg-gray-50/80 p-3.5 rounded-2xl border border-gray-100">
                              <p className="text-gray-500 text-xs font-bold">เฉลี่ยต่อเรื่อง</p>
                              <p className="text-lg font-black text-blue-600 mt-0.5">{staff.avg_days} วัน</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Workload */}
                <div className="bg-white rounded-[2.5rem] p-8 shadow-25px border border-white/20 overflow-hidden">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 mb-6 border-b border-gray-100">
                    <div>
                      <h3 className="text-xl font-black text-gray-800 tracking-tight">สัดส่วนภาระงาน</h3>
                      <p className="text-xs text-gray-500 font-semibold mt-0.5">เปรียบเทียบสัดส่วนภาระงานของแต่ละเจ้าหน้าที่</p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-100 text-xs font-black text-gray-500 uppercase tracking-widest">
                          <th className="py-3.5 px-4">อันดับ & เจ้าหน้าที่</th>
                          <th className="py-3.5 px-4 text-center">คะแนนเฉลี่ย</th>
                          <th className="py-3.5 px-4">ความพึงพอใจ</th>
                          <th className="py-3.5 px-4 text-center">เสร็จ / ทำอยู่</th>
                          <th className="py-3.5 px-4">สัดส่วนภาระงาน</th>
                          <th className="py-3.5 px-4 text-center">ความเร็วเฉลี่ย</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 text-sm">
                        {staffList.length > 0 ? (
                          staffList.map((staff, idx) => {
                            const satPct = staff.avg_rating > 0 ? Math.round((staff.avg_rating / 5) * 100) : 0;
                            const workPct = Math.round((staff.completed_tasks / maxCompleted) * 100);

                            return (
                              <tr key={staff.user_id} className="hover:bg-blue-50/30 transition-all group">
                                <td className="py-4 px-4 align-middle">
                                  <div className="flex items-center gap-3">
                                    <div className="w-7 h-7 rounded-xl bg-gray-100 font-black text-xs text-gray-600 flex items-center justify-center shrink-0">
                                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                                    </div>
                                    <div>
                                      <p className="font-black text-gray-800 text-sm">{staff.full_name}</p>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-4 px-4 text-center align-middle">
                                  {staff.avg_rating > 0 ? (
                                    <div className="inline-flex items-center gap-1.5 bg-amber-50 px-3 py-1 rounded-xl border border-amber-100">
                                      <i className="fa-solid fa-star text-amber-400 text-xs"></i>
                                      <span className="font-black text-amber-900 text-xs">{staff.avg_rating.toFixed(1)}</span>
                                      <span className="text-[10px] text-amber-600">({staff.review_count} รีวิว)</span>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-gray-400 font-medium bg-gray-50 px-2.5 py-1 rounded-xl">ยังไม่มีรีวิว</span>
                                  )}
                                </td>

                                <td className="py-4 px-4 align-middle min-w-[140px]">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[11px] font-bold text-gray-500">
                                      <span>{satPct}%</span>
                                      <span className="text-gray-400">{staff.star5_count} ดาว</span>
                                    </div>
                                    <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all duration-700 ${
                                          satPct >= 80 ? 'bg-emerald-500' : satPct >= 60 ? 'bg-blue-500' : satPct > 0 ? 'bg-amber-400' : 'bg-gray-300'
                                        }`}
                                        style={{ width: `${satPct}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-4 px-4 text-center align-middle">
                                  <div className="inline-flex items-center gap-1.5">
                                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 font-black text-xs px-2.5 py-1 rounded-lg">
                                      ✓ {staff.completed_tasks}
                                    </span>
                                    <span className="bg-amber-50 text-amber-700 border border-amber-100 font-black text-xs px-2.5 py-1 rounded-lg">
                                      ⏳ {staff.active_tasks}
                                    </span>
                                  </div>
                                </td>

                                <td className="py-4 px-4 align-middle min-w-[140px]">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[11px] font-bold text-gray-500">
                                      <span>รวม {staff.total_assigned} งาน</span>
                                      <span className="text-indigo-600">{workPct}%</span>
                                    </div>
                                    <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-indigo-500 rounded-full transition-all duration-700"
                                        style={{ width: `${workPct}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-4 px-4 text-center align-middle">
                                  <span className="text-xs font-bold text-gray-700 bg-gray-50 px-3 py-1 rounded-xl border border-gray-200/60">
                                    {staff.avg_days} วัน
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-gray-400 font-bold">
                              ยังไม่มีข้อมูลช่างในระบบ
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}
    </MainLayout>
  );
};

export default Dashboard;
