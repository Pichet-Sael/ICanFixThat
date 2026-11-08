export const ROLE_PERMISSIONS = {
  // แดชบอร์ด
  DASHBOARD: 'DASHBOARD_VIEW',

  // รายการแจ้งเรื่อง
  REQUESTS: 'REQUESTS_VIEW',
  REQUESTS_MANAGE: 'REQUESTS_MANAGE',
  
  // จัดการหัวข้อ
  TOPICS: 'TOPICS_VIEW',
  TOPICS_MANAGE: 'TOPICS_MANAGE',
  
  // จัดการผู้ใช้
  USERS: 'USERS_VIEW',
  USERS_MANAGE: 'USERS_MANAGE',

  // จัดการสิทธิ์
  PERMISSIONS: 'PERMISSIONS_VIEW',
  PERMISSIONS_MANAGE: 'PERMISSIONS_MANAGE',

  // การใช้งาน AI
  AI_CONTROL: 'AI_CONTROL',

  // งานช่าง
  TASKS: 'TASKS_VIEW',
  TASKS_MANAGE: 'TASKS_MANAGE',

  // งานหัวหน้า
  MANAGER: 'MANAGER_VIEW',
  MANAGER_MANAGE: 'MANAGER_MANAGE',
};

export const canAccess = (userPermissions: string[] | undefined, requiredPermission: string | string[]) => {
  if (!userPermissions) return false;
  if (Array.isArray(requiredPermission)) {
    return requiredPermission.some((perm) => userPermissions.includes(perm));
  }
  return userPermissions.includes(requiredPermission);
};
