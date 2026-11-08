// ICanFixThat : Status Configuration & Color Mapping

export interface StatusConfigItem {
  id: number;
  name: string;
  class: string;
}

export const STATUS_CONFIG: Record<number, StatusConfigItem> = {
  1: { 
    id: 1, 
    name: 'รอรับเรื่อง', 
    class: 'bg-yellow-100 text-yellow-800 border border-yellow-200' 
  },
  2: { 
    id: 2, 
    name: 'รอตรวจสอบ', 
    class: 'bg-orange-100 text-orange-800 border border-orange-200' 
  },
  3: { 
    id: 3, 
    name: 'กำลังดำเนินการ', 
    class: 'bg-blue-100 text-blue-800 border border-blue-200' 
  },
  4: { 
    id: 4, 
    name: 'รอตรวจรับงาน', 
    class: 'bg-purple-100 text-purple-800 border border-purple-200' 
  },
  5: { 
    id: 5, 
    name: 'เสร็จสิ้น', 
    class: 'bg-green-100 text-green-800 border border-green-200' 
  },
  6: { 
    id: 6, 
    name: 'แก้ไข', 
    class: 'bg-amber-100 text-amber-800 border border-amber-200' 
  },
  7: { 
    id: 7, 
    name: 'ยกเลิก', 
    class: 'bg-red-100 text-red-800 border border-red-200' 
  }
};

export const getStatusId = (status: string | number): number => {
  if (typeof status === 'number' && !isNaN(status)) return status;
  const normalized = String(status || '').trim();
  switch (normalized) {
    case 'รอรับเรื่อง': return 1;
    case 'รอตรวจสอบ': return 2;
    case 'กำลังดำเนินการ': return 3;
    case 'รอตรวจรับงาน': return 4;
    case 'เสร็จสิ้น': return 5;
    case 'แก้ไข': return 6;
    case 'ยกเลิก': return 7;
    default: {
      const parsed = parseInt(normalized, 10);
      return !isNaN(parsed) && STATUS_CONFIG[parsed] ? parsed : 0;
    }
  }
};

export const getStatusBg = (status: string | number): string => {
  const id = getStatusId(status);
  return STATUS_CONFIG[id]?.class || 'bg-yellow-100 text-yellow-800 border border-yellow-200';
};

export const getStatusName = (status: string | number): string => {
  const id = getStatusId(status);
  return STATUS_CONFIG[id]?.name || String(status || '-');
};

export const getStatusTextColor = (status: string | number): string => {
  const id = getStatusId(status);
  switch (id) {
    case 1: return 'text-amber-500';
    case 2: return 'text-orange-500';
    case 3: return 'text-blue-600';
    case 4: return 'text-purple-600';
    case 5: return 'text-emerald-600';
    case 6: return 'text-amber-600';
    case 7: return 'text-red-500';
    default: return 'text-gray-700';
  }
};
