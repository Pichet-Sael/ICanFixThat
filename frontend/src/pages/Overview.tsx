import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import MainLayout from '../components/MainLayout';
import OverviewMap from '../components/OverviewMap';
import { useAuth } from '../context/AuthContext';

const Overview: React.FC = () => {
  const { user } = useAuth();
  const [mapData, setMapData] = useState<any[]>([]);
  const [mapMode, setMapMode] = useState<'marker' | 'cluster'>('marker');
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState('');

  const [stats, setStats] = useState<any>({ total: 0, byStatus: [] });

  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [selectedStatusId, setSelectedStatusId] = useState('');
  const [topics, setTopics] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [isUpdatingAI, setIsUpdatingAI] = useState(false);

  const fetchConfig = async () => {
    try {
      const response = await axios.get('/api/config');
      setGoogleMapsApiKey(response.data.googleMapsApiKey);
    } catch (error) {
      console.error('Error fetching config:', error);
    }
  };

  const fetchAISetting = async () => {
    try {
      const response = await axios.get('/api/system-settings');
      setAiEnabled(response.data.ai_enabled ?? true);
    } catch (error) {
      console.error('Error fetching AI setting:', error);
    }
  };

  const fetchMapData = useCallback(async () => {
    try {
      const response = await axios.get(`/api/core/requests`, {
        params: {
          all: 'true',
          topicId: selectedTopicId || undefined,
          statusId: selectedStatusId || undefined
        }
      });
      setMapData(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching map data:', error);
    }
  }, [selectedTopicId, selectedStatusId]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get('/api/core/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      await Promise.all([fetchConfig(), fetchAISetting()]);
      const [topicsRes, statusesRes] = await Promise.all([
        axios.get('/api/topics'),
        axios.get('/api/request-status')
      ]);
      setTopics(Array.isArray(topicsRes.data) ? topicsRes.data : topicsRes.data.data || []);
      setStatuses(Array.isArray(statusesRes.data) ? statusesRes.data : statusesRes.data.data || []);
      await Promise.all([fetchMapData(), fetchStats()]);
      setLoading(false);
    } catch (error) {
      console.error('Error loading initial data:', error);
      setLoading(false);
    }
  };

  const toggleAI = async () => {
    if (!user?.permissions?.includes('AI_CONTROL')) return;
    setIsUpdatingAI(true);
    const newValue = !aiEnabled;
    try {
      await axios.post('/api/system-settings', { key: 'ai_enabled', value: newValue });
      setAiEnabled(newValue);
    } catch (error) {
      console.error('Error updating AI setting:', error);
    } finally {
      setIsUpdatingAI(false);
    }
  };

  const isFirstMount = useRef(true);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    fetchMapData();
  }, [selectedTopicId, selectedStatusId]);

  const getStat = (statusIdentifier: number | string) => {
    const s = (stats.byStatus || []).find((item: any) => 
      typeof statusIdentifier === 'number'
        ? item.status_id === statusIdentifier || item.status === String(statusIdentifier)
        : item.status === statusIdentifier || item.status_id === Number(statusIdentifier)
    );
    return s ? s.count : 0;
  };

  return (
    <MainLayout>
      {/* AI Control Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-10">
        <div>
          <h1 className="text-4xl font-black text-white tracking-tight">Overview</h1>
          <p className="text-blue-200/70 font-semibold mt-1">ภาพรวมสถานการณ์เรื่องร้องเรียน</p>
        </div>

        <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-2 pr-4 flex items-center gap-4 shadow-xl self-stretch lg:self-auto min-w-[240px]">
           <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${aiEnabled === true ? 'bg-emerald-500 shadow-lg shadow-emerald-500/20' : aiEnabled === false ? 'bg-gray-500/50' : 'bg-white/5'}`}>
              {aiEnabled === null ? (
                <i className="fa-solid fa-circle-notch fa-spin text-white/30 text-xl"></i>
              ) : (
                <i className="fa-solid fa-robot text-white text-xl"></i>
              )}
           </div>
           <div className="py-1.5">
              <p className="text-white text-[11px] font-black uppercase tracking-widest opacity-70 mb-0.5">AI Duplicate Auditor</p>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${aiEnabled === true ? 'bg-emerald-400 animate-pulse' : 'bg-gray-400'}`}></span>
                  <span className={`text-base font-black ${aiEnabled === true ? 'text-emerald-400' : 'text-gray-400'}`}>
                    {aiEnabled === null ? 'SYNCING...' : aiEnabled ? 'AI LIVE' : 'AI OFFLINE'}
                  </span>
                </div>
                <button 
                  onClick={user?.permissions?.includes('AI_CONTROL') ? toggleAI : undefined}
                  disabled={isUpdatingAI || !user?.permissions?.includes('AI_CONTROL') || aiEnabled === null}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all focus:outline-none ${aiEnabled === true ? 'bg-emerald-500' : 'bg-gray-600'} ${isUpdatingAI || !user?.permissions?.includes('AI_CONTROL') || aiEnabled === null ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${aiEnabled === true ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
           </div>
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-10">
        {/* ทั้งหมด */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex flex-col justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4 mb-4">
            <div className="bg-blue-50 p-3 rounded-2xl group-hover:bg-blue-100 transition-colors shrink-0">
              <i className="fa-solid fa-list-check text-blue-600 text-xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">ทั้งหมด</p>
              <p className="font-bold text-gray-500 text-base uppercase tracking-tight leading-tight opacity-80 mt-0.5">Total</p>
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-black text-gray-800 ml-1">{stats.total}</h3>
          </div>
        </div>

        {/* รอรับเรื่อง (ID 1) */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex flex-col justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4 mb-4">
            <div className="bg-amber-50 p-3 rounded-2xl group-hover:bg-amber-100 transition-colors shrink-0">
              <i className="fa-solid fa-clock text-amber-500 text-xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">รอรับเรื่อง</p>
              <p className="font-bold text-gray-500 text-base uppercase tracking-tight leading-tight opacity-80 mt-0.5">Pending</p>
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-black text-gray-800 ml-1">{getStat(1)}</h3>
          </div>
        </div>

        {/* กำลังดำเนินการ (ID 3) */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex flex-col justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4 mb-4">
            <div className="bg-indigo-50 p-3 rounded-2xl group-hover:bg-indigo-100 transition-colors shrink-0">
              <i className="fa-solid fa-spinner text-indigo-500 text-xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">กำลังดำเนินการ</p>
              <p className="font-bold text-gray-500 text-base uppercase tracking-tight leading-tight opacity-80 mt-0.5">In Progress</p>
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-black text-gray-800 ml-1">{getStat(3)}</h3>
          </div>
        </div>

        {/* เสร็จสิ้น (ID 5) */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex flex-col justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4 mb-4">
            <div className="bg-emerald-50 p-3 rounded-2xl group-hover:bg-emerald-100 transition-colors shrink-0">
              <i className="fa-solid fa-circle-check text-emerald-500 text-xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">เสร็จสิ้น</p>
              <p className="font-bold text-gray-500 text-base uppercase tracking-tight leading-tight opacity-80 mt-0.5">Completed</p>
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-black text-gray-800 ml-1">{getStat(5)}</h3>
          </div>
        </div>

        {/* เรื่องซ้ำ */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex flex-col justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4 mb-4">
            <div className="bg-purple-50 p-3 rounded-2xl group-hover:bg-purple-100 transition-colors shrink-0">
              <i className="fa-solid fa-copy text-purple-600 text-xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">เรื่องซ้ำ</p>
              <p className="font-bold text-gray-500 text-base uppercase tracking-tight leading-tight opacity-80 mt-0.5">Duplicates</p>
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-black text-gray-800 ml-1">{stats.duplicates || 0}</h3>
          </div>
        </div>
      </div>

      {/* Channel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
        {/* LINE OA */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex items-center justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4">
            <div className="bg-emerald-50 p-3.5 rounded-2xl group-hover:bg-emerald-100 transition-colors shrink-0">
              <i className="fa-brands fa-line text-emerald-500 text-2xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">แจ้งผ่าน LINE OA</p>
              <p className="font-bold text-gray-500 text-xs uppercase tracking-tight leading-tight opacity-80 mt-0.5">LINE Official Account</p>
            </div>
          </div>
          <h3 className="text-3xl font-black text-emerald-500 shrink-0 ml-4">{stats.byChannel?.line || 0}</h3>
        </div>

        {/* Call Center */}
        <div className="bg-white rounded-[2.5rem] p-6 shadow-25px border border-white/20 flex items-center justify-between group hover:scale-[1.02] transition-all">
          <div className="flex items-center space-x-4">
            <div className="bg-slate-100 p-3.5 rounded-2xl group-hover:bg-slate-200 transition-colors shrink-0">
              <i className="fa-solid fa-headset text-slate-700 text-2xl"></i>
            </div>
            <div className="flex flex-col">
              <p className="font-black text-gray-700 text-xl uppercase tracking-tight leading-tight">แจ้งผ่าน Call Center</p>
              <p className="font-bold text-gray-500 text-xs uppercase tracking-tight leading-tight opacity-80 mt-0.5">Telephone</p>
            </div>
          </div>
          <h3 className="text-3xl font-black text-slate-700 shrink-0 ml-4">{stats.byChannel?.call || 0}</h3>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white backdrop-blur-md rounded-[2rem] shadow-25px p-5 sm:p-6 border border-white/20 mb-8 flex flex-col md:flex-row gap-4 items-stretch md:items-center">
        <div className="flex items-center gap-2 text-gray-500 uppercase text-xs sm:text-sm font-bold shrink-0">
          <i className="fa-solid fa-filter text-blue-600"></i>
          <span>ตัวกรอง</span>
        </div>

        {/* หัวข้อ */}
        <div className="relative flex-1 w-full">
          <select 
            className="block w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-gray-800 placeholder:text-gray-400 appearance-none cursor-pointer"
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
          >
            <option value="">หัวข้อทั้งหมด</option>
            {topics.map((t: any) => (
              <option key={t.topic_id} value={t.topic_id}>{t.topic_name}</option>
            ))}
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-xs">
            <i className="fa-solid fa-chevron-down"></i>
          </div>
        </div>

        {/* สถานะ */}
        <div className="relative flex-1 w-full">
          <select 
            className="block w-full px-4 py-3.5 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500/20 outline-none transition-all text-gray-800 placeholder:text-gray-400 appearance-none cursor-pointer"
            value={selectedStatusId}
            onChange={(e) => setSelectedStatusId(e.target.value)}
          >
            <option value="">สถานะทั้งหมด</option>
            {statuses.map((s: any) => (
              <option key={s.req_st_id} value={s.req_st_id}>{s.req_st_name}</option>
            ))}
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 text-xs">
            <i className="fa-solid fa-chevron-down"></i>
          </div>
        </div>

        {/* ล้างตัวกรอง */}
        <button 
          onClick={() => { setSelectedTopicId(''); setSelectedStatusId(''); }}
          className="w-12 h-12 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/60 flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 shrink-0 self-center md:self-auto"
        >
          <i className="fa-solid fa-rotate-left text-sm"></i>
        </button>
      </div>

      {/* Map */}
      <div className="bg-white rounded-[2.5rem] shadow-25px overflow-hidden border border-white/20 flex flex-col min-h-[600px]">
        <div className="p-6 md:p-8 bg-slate-50/60 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/20 flex items-center justify-center shrink-0">
              <i className="fa-solid fa-map-location-dot text-white text-lg"></i>
            </div>
            <div>
              <h2 className="font-black text-gray-800 text-xl tracking-tight">แผนที่ร้องเรียน</h2>
              <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest">Spatial Overview</p>
            </div>
          </div>
          
          <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
            <button 
              onClick={() => setMapMode('marker')}
              className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${mapMode === 'marker' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Markers
            </button>
            <button 
              onClick={() => setMapMode('cluster')}
              className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${mapMode === 'cluster' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Clustering
            </button>
          </div>
        </div>
        
        <div className="flex-1 relative">
          {!loading && (
            <OverviewMap 
              data={mapData} 
              mode={mapMode} 
              apiKey={googleMapsApiKey}
            />
          )}
        </div>
      </div>
    </MainLayout>
  );
};

export default Overview;
