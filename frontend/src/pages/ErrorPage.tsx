import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';

interface ErrorPageProps {
  code?: string;
  title?: string;
  message?: string;
}

const ErrorPage: React.FC<ErrorPageProps> = ({ code: propCode, title: propTitle, message: propMessage }) => {
  const navigate = useNavigate();
  const { code: urlCode } = useParams<{ code: string }>();
  
  const code = propCode || urlCode || "404";
  
  const getErrorDetails = () => {
    switch (code) {
      case "403":
        return {
          title: propTitle || "สิทธิ์การเข้าถึงถูกปฏิเสธ",
          message: propMessage || "คุณไม่มีสิทธิ์เข้าถึงหน้านี้ โปรดติดต่อผู้ดูแลระบบ"
        };
      case "500":
        return {
          title: propTitle || "เกิดข้อผิดพลาดที่เซิร์ฟเวอร์",
          message: propMessage || "ระบบขัดข้อง ทีมงานกำลังดำเนินการตรวจสอบและแก้ไข"
        };
      default:
        return {
          title: propTitle || "ไม่พบหน้านี้",
          message: propMessage || "ไม่พบหน้าที่คุณค้นหา กรุณาตรวจสอบ URL อีกครั้ง"
        };
    }
  };

  const details = getErrorDetails();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050b18] px-4 relative overflow-hidden text-white font-sans">
      {/* Background Layers */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_20%_30%,_#1e3a8a_0%,_transparent_50%)] opacity-70"></div>
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_80%_70%,_#4338ca_0%,_transparent_50%)] opacity-60"></div>
      
      {/* Animated Waves */}
      <div className="absolute top-[-20%] left-[-10%] w-[120%] h-[60%] bg-blue-500/20 blur-[120px] rounded-[100%] animate-pulse rotate-[-15deg]"></div>
      
      <div className="max-w-md w-full text-center relative z-10">
        <div className="mb-8 relative inline-block">
          <h1 className="text-[120px] md:text-[150px] font-black leading-none tracking-tighter text-white/20 relative z-10">{code}</h1>
        </div>
        
        <h2 className="text-3xl font-black mb-4 tracking-tight">{details.title}</h2>
        <p className="text-blue-100/60 mb-10 font-medium leading-relaxed">
          {details.message}
        </p>

        <div className="flex flex-col gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-full py-4 px-4 rounded-2xl text-white font-black bg-white/10 backdrop-blur-md border border-white/10 hover:bg-white/20 transition-all transform active:scale-95 flex items-center justify-center gap-2"
          >
            <i className="fa-solid fa-arrow-left"></i>
            ย้อนกลับไปก่อนหน้า
          </button>
          
          <button
            onClick={() => navigate('/login')}
            className="w-full py-4 px-4 rounded-2xl text-white font-black bg-linear-to-r from-blue-600 to-indigo-600 shadow-xl shadow-blue-600/20 hover:from-blue-700 hover:to-indigo-700 transition-all transform active:scale-95"
          >
            ไปที่หน้าหลัก
          
          </button>
        </div>

        <div className="mt-12 opacity-30">
          <img src="/favicon-white.svg" alt="Logo" className="w-8 h-8 mx-auto grayscale" />
        </div>
      </div>
    </div>
  );
};

export default ErrorPage;
