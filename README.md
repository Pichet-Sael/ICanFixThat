# 🛠️ ICanFixThat

**ระบบรับแจ้งและจัดการเรื่องร้องเรียนอัจฉริยะ (AI-Powered Complaint Management System)**

ระบบสำหรับบริหารจัดการเรื่องร้องเรียนโดยใช้ AI ช่วยคัดกรองเรื่องซ้ำ พัฒนาด้วย TypeScript เพื่อความเสถียรและประสิทธิภาพสูงสุด

---

## 🚀 Key Features

### 📱 สำหรับผู้ใช้งาน (User - LINE OA)
*   **Easy Reporting:** แจ้งเรื่องร้องเรียนผ่าน LINE LIFF พร้อมแนบรูปภาพและพิกัดได้ทันที
*   **Real-time Tracking:** ติดตามสถานะการดำเนินการได้ตลอด 24 ชม.
*   **Instant Notification:** รับการแจ้งเตือนผ่าน LINE เมื่อมีความคืบหน้า

### 💻 สำหรับเจ้าหน้าที่ (Admin - Web Portal)
*   **AI Duplicate:** ระบบตรวจสอบเรื่องแจ้งซ้ำอัตโนมัติ ช่วยลดภาระงานเจ้าหน้าที่
*   **Role-Based Access:** ระบบจัดการสิทธิ์เข้าถึงและความปลอดภัย
*   **Dashboard:** สรุปภาพรวมและจัดการสถานะการทำงานอย่างเป็นระบบ

---

## 🛠️ Tech Stack

### Frontend
*   **Framework:** React (TypeScript)
*   **Styling:** Tailwind CSS
*   **Components:** FontAwesome 6, SweetAlert2
*   **Build Tool:** Vite

### Backend
*   **Runtime:** Node.js (TypeScript)
*   **Framework:** Express
*   **Database:** PostgreSQL
*   **Auth:** JSON Web Token (JWT)
*   **Integration:** LINE Messaging API & LIFF

---

## ⚙️ Installation & Setup

### 1. Prerequisites
*   Node.js (v18+)
*   PostgreSQL
*   LINE Developers Account (Channel Access Token & Secret)

### 2. Environment Variables
สร้างไฟล์ `.env` ที่ root directory:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/db_name
PORT=3000
LINE_CHANNEL_ACCESS_TOKEN=your_token
LINE_CHANNEL_SECRET=your_secret
REQUEST_LIFF_ID=your_liff_id
TRACKING_LIFF_ID=your_liff_id
STAFF_LIFF_ID=your_liff_id
GOOGLE_MAPS_API_KEY=your_api_key
GEMINI_API_KEY=your_api_key
JWT_SECRET=your_secret_key
```

### 3. Install Dependencies
```bash
# Install root & backend dependencies
npm install

# Install frontend dependencies
npm install --prefix frontend
```

### 4. Running the Project
```bash
# Development (Backend)
npm run dev

# Development (Frontend)
npm run dev:frontend

# Build
npm run build --prefix frontend
npm run build

# Production Start
npm start
```

---

## 📂 Project Structure
*   `/src`: Backend source code (Express & API)
*   `/frontend`: Frontend source code (React & Vite)
*   `/src/routes`: API endpoints definition
*   `/src/utils`: AI logic and helper functions

---

## 📝 License
Copyright © 2026 ICanFixThat. All rights reserved.