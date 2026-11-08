import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import liff from '@line/liff';
import Swal from 'sweetalert2';
import { useFormValidation } from '../../hooks/useFormValidation';
import { useImageUpload, useImageLightbox, ImageLightbox } from '../../hooks/useImageSystem';

declare global {
  interface Window {
    initMap: () => void;
    google: any;
  }
}

const getTodayBangkok = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
const getOneYearAgoBangkok = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
};

const RequestForm: React.FC = () => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [topic, setTopic] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [incidentTime, setIncidentTime] = useState('');
  const [details, setDetails] = useState('');
  const [lat, setLat] = useState<number | string>('');
  const [lng, setLng] = useState<number | string>('');
  const [topics, setTopics] = useState<any[]>([]);
  const [isLocationPinned, setIsLocationPinned] = useState(false);
  const [liffProfile, setLiffProfile] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { errors, validate, clearError } = useFormValidation(
    ['firstName', 'lastName', 'phone', 'location', 'topic', 'incidentDate', 'incidentTime', 'details', 'locationPin', 'images'],
    { idPrefix: 'field-' }
  );

  const {
    imageFiles,
    imagePreviews,
    handleImageChange,
    removeImage,
    getCompressedBase64
  } = useImageUpload({
    maxImages: 3,
    maxSizeMB: 5,
    onClearError: () => clearError('images')
  });

  const {
    isLightboxOpen,
    lightboxIndex,
    setLightboxIndex,
    openLightbox,
    closeLightbox
  } = useImageLightbox();

  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const markerInstance = useRef<any>(null);
  const autocompleteRef = useRef<any>(null);
  const pacInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const initialize = async () => {
      try {
        const configResponse = await axios.get('/api/config');
        const config = configResponse.data;

        if (!window.google) {
          const script = document.createElement('script');
          script.src = `https://maps.googleapis.com/maps/api/js?key=${config.googleMapsApiKey}&libraries=places`;
          script.async = true;
          script.defer = true;
          script.onload = () => initMap();
          document.head.appendChild(script);
        } else {
          initMap();
        }

        await liff.init({ liffId: config.liffId_request });
        if (!liff.isLoggedIn()) {
          liff.login({ redirectUri: window.location.href });
        } else {
          const profile = await liff.getProfile();
          setLiffProfile(profile);
        }

        const topicsResponse = await axios.get('/api/topics');
        setTopics(topicsResponse.data);
      } catch (err: any) {
        console.error('Initialization error:', err);
        const errorMsg = err.message || err;
        if (String(errorMsg).toLowerCase().includes('expired')) {
          liff.logout();
          window.location.reload();
          return;
        }
        setError(errorMsg);
      }
    };

    initialize();

    return () => {
      imagePreviews.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  const initMap = () => {
    if (!mapRef.current) return;

    const defaultLocation = { lat: 13.7563, lng: 100.5018 };
    setLat(defaultLocation.lat);
    setLng(defaultLocation.lng);

    const google = window.google;
    mapInstance.current = new google.maps.Map(mapRef.current, {
      zoom: 15,
      center: defaultLocation,
      zoomControl: false,
      cameraControl: false,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: true,
      gestureHandling: "greedy",
    });

    markerInstance.current = new google.maps.Marker({
      position: defaultLocation,
      map: mapInstance.current,
      draggable: false,
      clickable: false,
      animation: google.maps.Animation.DROP,
    });

    mapInstance.current.addListener("center_changed", () => {
      const center = mapInstance.current.getCenter();
      markerInstance.current.setPosition(center);
    });

    mapInstance.current.addListener("idle", () => {
      const center = mapInstance.current.getCenter();
      setLat(center.lat());
      setLng(center.lng());
    });

    mapInstance.current.addListener("dragend", () => {
      setIsLocationPinned(true);
      clearError('locationPin');
    });

    if (pacInputRef.current) {
      autocompleteRef.current = new google.maps.places.Autocomplete(pacInputRef.current);
      autocompleteRef.current.bindTo("bounds", mapInstance.current);

      autocompleteRef.current.addListener("place_changed", () => {
        setIsLocationPinned(true);
        clearError('locationPin');
        const place = autocompleteRef.current.getPlace();

        if (!place.geometry || !place.geometry.location) {
          window.alert("ไม่พบข้อมูลสถานที่: '" + place.name + "'");
          return;
        }

        if (place.geometry.viewport) {
          mapInstance.current.fitBounds(place.geometry.viewport);
        } else {
          mapInstance.current.setCenter(place.geometry.location);
          mapInstance.current.setZoom(17);
        }

        markerInstance.current.setPosition(place.geometry.location);
        setLat(place.geometry.location.lat());
        setLng(place.geometry.location.lng());
      });
    }
  };

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      Swal.fire({ title: 'กำลังค้นหาตำแหน่ง', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      navigator.geolocation.getCurrentPosition(
        (position) => {
          Swal.close();
          const pos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setIsLocationPinned(true);
          clearError('locationPin');
          mapInstance.current.setCenter(pos);
          mapInstance.current.setZoom(17);
          markerInstance.current.setPosition(pos);
          setLat(pos.lat);
          setLng(pos.lng);
        },
        () => {
          Swal.fire({
            title: "ไม่สามารถค้นหาตำแหน่งได้",
            text: "กรุณาเปิด GPS และอนุญาตให้ LINE เข้าถึงตำแหน่ง",
            icon: "warning",
            confirmButtonText: "ตกลง",
            confirmButtonColor: "#2563eb",
          });
        },
        { timeout: 10000, enableHighAccuracy: true }
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const todayBangkok = getTodayBangkok();
    const oneYearAgoBangkok = getOneYearAgoBangkok();
    const nowTimeBangkok = new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour12: false, hour: '2-digit', minute: '2-digit' });

    const isValid = validate({
      firstName: !firstName.trim() ? 'กรุณาระบุชื่อ' : '',
      lastName: !lastName.trim() ? 'กรุณาระบุนามสกุล' : '',
      phone: !phone.trim()
        ? 'กรุณาระบุเบอร์โทรศัพท์'
        : !/^(0[689]\d{8}|0[2-57]\d{7})$/.test(phone)
        ? 'เบอร์โทรศัพท์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย 0 ตามด้วยเลขหมาย 9-10 หลัก)'
        : '',
      location: !location.trim() ? 'กรุณาระบุสถานที่เกิดเหตุ' : '',
      topic: !topic ? 'กรุณาเลือกหัวข้อปัญหา' : '',
      incidentDate: !incidentDate
        ? 'กรุณาระบุวันที่เกิดเหตุ'
        : incidentDate > todayBangkok
        ? 'วันที่เกิดเหตุต้องไม่เป็นวันในอนาคต'
        : incidentDate < oneYearAgoBangkok
        ? 'วันที่เกิดเหตุต้องย้อนหลังไม่เกิน 1 ปี'
        : '',
      incidentTime: !incidentTime
        ? 'กรุณาระบุเวลาที่เกิดเหตุ'
        : incidentDate === todayBangkok && incidentTime > nowTimeBangkok
        ? 'เวลาที่เกิดเหตุต้องไม่เป็นเวลาในอนาคต'
        : '',
      details: !details.trim() ? 'กรุณาระบุรายละเอียดเพิ่มเติม' : '',
      locationPin: !isLocationPinned || !lat || !lng ? 'กรุณาระบุตำแหน่งที่เกิดเหตุบนแผนที่' : '',
      images: imageFiles.length === 0 ? 'กรุณาแนบรูปภาพประกอบอย่างน้อย 1 รูป' : ''
    });

    if (!isValid) return;

    // Rule-based validation
    const detailLower = details.toLowerCase();
    const topicKeywords: { [key: string]: string[] } = {
      'ไฟฟ้า': ['ไฟดับ', 'ไฟทาง', 'เสาไฟ', 'หลอดไฟ', 'สายไฟ', 'ไฟถนน', 'ไฟกระพริบ', 'หม้อแปลง', 'ไฟมืด'],
      'ประปา': ['น้ำไม่ไหล', 'ท่อแตก', 'น้ำรั่ว', 'น้ำประปา', 'น้ำประปาไม่ไหล', 'น้ำประปาขุ่น', 'น้ำประปามีกลิ่น'],
      'น้ำท่วม': ['น้ำท่วม', 'ท่อตัน', 'ระบายน้ำ', 'น้ำขัง', 'ฝาท่อ', 'สูบน้ำ', 'คูน้ำ', 'ลอกท่อ'],
      'ถนน': ['หลุม', 'บ่อ', 'ถนนพัง', 'ทางเท้า', 'ฟุตบาท', 'ทรุด', 'ผิวทาง', 'ลูกระนาด', 'ยางมะตอย'],
      'เสียงดัง': ['เสียงดัง', 'ดนตรี', 'เครื่องเสียง', 'ปาร์ตี้', 'รถดัง', 'มอเตอร์ไซค์ดัง', 'เสียงรบกวน'],
      'ฝุ่นละออง': ['ฝุ่น', 'ควัน', 'มลพิษ', 'PM2.5', 'หมอกควัน', 'ฝุ่นละออง', 'มลภาวะ'],
      'ไฟไหม้': ['ไฟไหม้', 'เพลิงไหม้', 'ควัน', 'ไฟลุก', 'ไฟป่า', 'ไฟฟ้าไหม้', 'ไฟฟ้าลัดวงจร'],
      'ขยะ': ['ถังขยะ', 'ขยะมูลฝอย', 'ขยะล้น', 'ส่งกลิ่นเหม็น', 'เศษขยะ', 'เก็บขยะ']
    };

    let suspectedKeyword = '';
    let suggestedTopicName = '';

    for (const [categoryKey, keywords] of Object.entries(topicKeywords)) {
      const isCurrentCategory = topic.includes(categoryKey);
      if (!isCurrentCategory) {
        for (const kw of keywords) {
          if (detailLower.includes(kw)) {
            const matched = topics.find((t: any) => t.topic_name.includes(categoryKey));
            if (matched) {
              suspectedKeyword = kw;
              suggestedTopicName = matched.topic_name;
              break;
            }
          }
        }
      }
      if (suggestedTopicName) break;
    }

    let topicToSubmit = topic;
    if (suggestedTopicName && suspectedKeyword) {
      const confirmResult = await Swal.fire({
        title: 'แนะนำปรับหัวข้อ',
        html: `
          <div class="text-left text-sm font-sans space-y-2">
            <p class="text-gray-600">
              รายละเอียดของคุณมีคำว่า <span class="font-bold text-blue-600">"${suspectedKeyword}"</span> 
              ซึ่งน่าจะตรงกับหัวข้อ
            </p>
            <div class="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 font-bold text-center">
              ${suggestedTopicName}
            </div>
            <p class="text-xs text-gray-500">คุณต้องการเปลี่ยนหัวข้อเป็น "${suggestedTopicName}" หรือไม่?</p>
          </div>
        `,
        icon: 'question',
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: 'เปลี่ยน',
        denyButtonText: 'ไม่เปลี่ยน',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#2563eb',
        denyButtonColor: '#64748b',
        cancelButtonColor: '#E5E7EB',
        allowOutsideClick: false,
        customClass: {
          denyButton: 'order-1',
          confirmButton: 'order-2',
          cancelButton: 'order-3',
        },
      });

      if (confirmResult.isConfirmed) {
        setTopic(suggestedTopicName);
        topicToSubmit = suggestedTopicName;
      } else if (confirmResult.isDenied) {
      } else {
        return;
      }
    }

    Swal.fire({ title: 'กำลังส่งข้อมูล', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

    try {
      const imageDatas = await getCompressedBase64();

      const profile = liffProfile || (await liff.getProfile());
      const data = {
        userId: profile.userId,
        displayName: profile.displayName,
        firstName,
        lastName,
        phone,
        location,
        topic: topicToSubmit,
        details,
        incidentDate,
        incidentTime,
        lat,
        lng,
        imageDatas
      };

      const response = await axios.post('/api/liff/request', data);

      if (response.status === 200 || response.status === 201) {
        const isDuplicate = response.data.isDuplicate;
        const submittedReqId = response.data.req_id;
        
        Swal.fire({
          title: isDuplicate ? 'ตรวจพบข้อมูลที่อาจซ้ำซ้อน' : 'ส่งเรื่องเรียบร้อยแล้ว',
          html: `
            <div class="text-center font-sans">
              <p class="text-sm text-gray-600 mb-3">${isDuplicate 
                ? 'ระบบพบว่าเรื่องนี้อาจซ้ำกับที่มีอยู่แล้วในระบบ แต่ได้บันทึกข้อมูลของคุณเพื่อเป็นหลักฐานเพิ่มเติมแล้ว' 
                : 'เจ้าหน้าที่จะรีบดำเนินการตรวจสอบเรื่องร้องเรียนของคุณ'}</p>
              ${submittedReqId ? `
                <div class="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl text-center shadow-xs my-2">
                  <span class="text-sm text-slate-600 font-bold block mb-1">รหัสเรื่องร้องเรียนของคุณ</span>
                  <span class="text-xl font-black text-blue-600 tracking-wider">${submittedReqId}</span>
                </div>
              ` : ''}
            </div>
          `,
          icon: isDuplicate ? 'info' : 'success',
          confirmButtonText: 'ตกลง',
          confirmButtonColor: '#2563eb',
          allowOutsideClick: false
        }).then((result) => {
          if (result.isConfirmed) {
            liff.closeWindow();
          }
        });
      }
    } catch (error: any) {
      console.error('Submit error:', error);
      Swal.fire({
        icon: 'error',
        title: 'เกิดข้อผิดพลาด',
        text: error.response?.data?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล',
        confirmButtonColor: '#2563eb'
      });
    }
  };

  if (error) {
    return (
      <div className="bg-gray-100 min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-xl border border-red-100">
          <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            <i className="fa-solid fa-triangle-exclamation"></i>
          </div>
          <h3 className="font-black text-gray-800 text-lg mb-2">เกิดข้อผิดพลาดในการเชื่อมต่อ</h3>
          <p className="text-xs text-gray-600 bg-red-50/80 p-3.5 rounded-xl border border-red-100 leading-relaxed">
            ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ในขณะนี้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตหรือลองใหม่อีกครั้งในภายหลัง
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-md shadow-blue-600/20 transition active:scale-[0.98]"
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-100 min-h-screen flex flex-col">
      {/* Header */}
      <div className="bg-linear-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-lg p-5">
        <div className="container mx-auto">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/20 flex items-center justify-center shadow-md shrink-0">
              <img src="/favicon-white.svg" alt="ICanFixThat" className="w-7 h-7" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-black leading-normal truncate py-0.5 px-1">แจ้งเรื่องร้องเรียน</h1>
              <p className="text-blue-100 text-xs sm:text-sm font-medium mt-0.5 truncate py-0.5 px-1">ระบุรายละเอียดปัญหาที่พบ</p>
            </div>
          </div>
          <div className="h-0.5 sm:h-1 bg-white/40 rounded-full mt-3.5"></div>
        </div>
      </div>

      <div className="container mx-auto px-4 pb-10 pt-5 flex-1 animate-page-transition">
        <form className="bg-white rounded-2xl shadow-sm p-6 space-y-5" onSubmit={handleSubmit}>
          {/* ชื่อ นามสกุล */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div>
              <label htmlFor="field-firstName" className="block text-gray-700 font-bold mb-2">
                <i className="fa-solid fa-user mr-2 text-blue-500"></i>ชื่อ
              </label>
              <input
                id="field-firstName"
                type="text"
                maxLength={25}
                className={`w-full p-3 rounded-xl outline-none transition-all ${
                  errors.firstName
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                } text-gray-800 placeholder:text-gray-400`}
                placeholder="ระบุชื่อ"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value.replace(/[^a-zA-Z\u0E01-\u0E3A\u0E40-\u0E4E\s]/g, ''));
                  clearError('firstName');
                }}
              />
              {errors.firstName && (
                <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                  <i className="fa-solid fa-circle-exclamation text-xs"></i>
                  {errors.firstName}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="field-lastName" className="block text-gray-700 font-bold mb-2">นามสกุล</label>
              <input
                id="field-lastName"
                type="text"
                maxLength={25}
                className={`w-full p-3 rounded-xl outline-none transition-all ${
                  errors.lastName
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                } text-gray-800 placeholder:text-gray-400`}
                placeholder="ระบุนามสกุล"
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value.replace(/[^a-zA-Z\u0E01-\u0E3A\u0E40-\u0E4E\s]/g, ''));
                  clearError('lastName');
                }}
              />
              {errors.lastName && (
                <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                  <i className="fa-solid fa-circle-exclamation text-xs"></i>
                  {errors.lastName}
                </p>
              )}
            </div>
          </div>

          {/* เบอร์ */}
          <div className="mb-4">
            <label htmlFor="field-phone" className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-phone mr-2 text-blue-500"></i>เบอร์โทรศัพท์
            </label>
            <input
              id="field-phone"
              type="tel"
              className={`w-full p-3 rounded-xl outline-none transition-all ${
                errors.phone
                  ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                  : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
              } text-gray-800 placeholder:text-gray-400`}
              placeholder="0xxxxxxxxx"
              maxLength={phone.length >= 2 && ['2', '3', '4', '5', '7'].includes(phone[1]) ? 9 : 10}
              value={phone}
              onChange={(e) => {
                const clean = e.target.value.replace(/\D/g, '');
                clearError('phone');
                if (!clean) {
                  setPhone('');
                  return;
                }
                if (!clean.startsWith('0')) return;
                if (clean.length >= 2) {
                  const secondDigit = clean[1];
                  if (!['6', '8', '9', '2', '3', '4', '5', '7'].includes(secondDigit)) return;
                  const maxDigits = ['2', '3', '4', '5', '7'].includes(secondDigit) ? 9 : 10;
                  setPhone(clean.slice(0, maxDigits));
                  return;
                }
                setPhone(clean);
              }}
            />
            {errors.phone && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.phone}
              </p>
            )}
          </div>

          {/* สถานที่เกิดเหตุ */}
          <div className="mb-4">
            <label htmlFor="field-location" className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-location-dot mr-2 text-blue-500"></i>สถานที่เกิดเหตุ
            </label>
            <textarea
              id="field-location"
              rows={3}
              maxLength={200}
              className={`block w-full p-3 rounded-xl outline-none transition-all ${
                errors.location
                  ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                  : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
              } text-gray-800 placeholder:text-gray-400`}
              placeholder="ระบุสถานที่เกิดเหตุ"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                clearError('location');
              }}
            ></textarea>
            {errors.location && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.location}
              </p>
            )}
          </div>

          {/* หัวข้อ */}
          <div>
            <label htmlFor="field-topic" className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-tag mr-2 text-blue-500"></i>หัวข้อปัญหา
            </label>
            <select
              id="field-topic"
              className={`w-full p-3 rounded-xl outline-none transition-all appearance-none ${
                errors.topic
                  ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                  : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
              } text-gray-800 cursor-pointer`}
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                clearError('topic');
              }}
            >
              <option value="" disabled>-- {topics.length > 0 ? 'กรุณาเลือกหัวข้อ' : 'กำลังโหลด'} --</option>
              {topics.map((t) => (
                <option key={t.topic_id} value={t.topic_name}>{t.topic_name}</option>
              ))}
            </select>
            {errors.topic && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.topic}
              </p>
            )}
          </div>

          {/* วันที่ */}
          <div>
            <label htmlFor="field-incidentDate" className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-calendar mr-2 text-blue-500"></i>วันที่เกิดเหตุ
            </label>
            <div className="relative flex items-center">
              <input
                id="field-incidentDate"
                type="date"
                min={getOneYearAgoBangkok()}
                max={getTodayBangkok()}
                className={`w-full p-3 pr-10 rounded-xl outline-none transition-all ${
                  errors.incidentDate
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                } text-gray-800`}
                value={incidentDate}
                onChange={(e) => {
                  setIncidentDate(e.target.value);
                  clearError('incidentDate');
                }}
              />
            </div>
            {errors.incidentDate && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.incidentDate}
              </p>
            )}
          </div>

          {/* เวลา */}
          <div>
            <label htmlFor="field-incidentTime" className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-clock mr-2 text-blue-500"></i>เวลาที่เกิดเหตุ
            </label>
            <div className="relative flex items-center">
              <input
                id="field-incidentTime"
                type="time"
                className={`w-full p-3 pr-10 rounded-xl outline-none transition-all ${
                  errors.incidentTime
                    ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                    : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
                } text-gray-800`}
                value={incidentTime}
                onChange={(e) => {
                  setIncidentTime(e.target.value);
                  clearError('incidentTime');
                }}
              />
            </div>
            {errors.incidentTime && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.incidentTime}
              </p>
            )}
          </div>

          {/* รายละเอียด */}
          <div>
            <label htmlFor="field-details" className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-pen-to-square mr-2 text-blue-500"></i>รายละเอียดเพิ่มเติม
            </label>
            <textarea
              id="field-details"
              rows={4}
              maxLength={200}
              className={`block w-full p-3 rounded-xl outline-none transition-all ${
                errors.details
                  ? 'bg-red-50/20 border border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                  : 'bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-blue-500/20'
              } text-gray-800 placeholder:text-gray-400`}
              placeholder="ระบุรายละเอียดปัญหา"
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                clearError('details');
              }}
            ></textarea>
            {errors.details && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.details}
              </p>
            )}
          </div>

          {/* ตำแหน่ง */}
          <div id="field-locationPin" className="mb-4">
            <label className="block text-gray-700 font-bold mb-2">
              <i className="fa-solid fa-map-location-dot mr-2 text-blue-500"></i>ปักหมุดด้วย Google Maps
            </label>

            <button
              type="button"
              onClick={getCurrentLocation}
              className="mb-3 w-full flex items-center justify-center bg-white border-2 border-blue-500 text-blue-500 py-2 px-4 rounded-xl font-bold hover:bg-blue-50 transition"
            >
              <i className="fa-solid fa-location-crosshairs mr-2"></i>
              ใช้ตำแหน่งปัจจุบัน
            </button>

            <div className="mb-3">
              <div className="relative flex items-center">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                  <i className="fa-solid fa-magnifying-glass text-gray-400"></i>
                </span>
                <input
                  type="text"
                  ref={pacInputRef}
                  className="w-full p-3 pl-10 pr-10 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 outline-none transition-all bg-white shadow-xs text-gray-800 placeholder:text-gray-400"
                  placeholder="ค้นหาชื่อสถานที่"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    if (pacInputRef.current) pacInputRef.current.focus();
                  }}
                  className={`absolute inset-y-0 right-0 flex items-center pr-3 cursor-pointer hover:text-red-500 transition ${!searchQuery ? 'hidden' : ''}`}
                >
                  <i className="fa-solid fa-circle-xmark text-gray-400 text-lg"></i>
                </button>
              </div>
            </div>

            <div ref={mapRef} className={`w-full h-64 rounded-xl border shadow-sm transition-all ${
              errors.locationPin ? 'border-red-400 ring-2 ring-red-200' : 'border-gray-200'
            }`}></div>
            {errors.locationPin && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.locationPin}
              </p>
            )}
          </div>

          {/* อัปโหลดรูปภาพ */}
          <div id="field-images">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-gray-700 font-bold">
                <i className="fa-solid fa-camera mr-2 text-blue-500"></i>แนบรูปภาพ
                <span className="text-xs text-red-500 font-normal ml-1.5">(อย่างน้อย 1 รูป)</span>
              </label>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border transition-all ${
                imageFiles.length > 0
                  ? 'bg-blue-50 text-blue-600 border-blue-200'
                  : 'bg-gray-50 text-gray-500 border-gray-200'
              }`}>
                {imageFiles.length}/3
              </span>
            </div>
            
            <div className="grid grid-cols-3 gap-3 mb-3">
              {imagePreviews.map((url, index) => (
                <div key={index} className="relative aspect-square">
                  <img 
                    src={url} 
                    alt={`preview-${index}`} 
                    className="w-full h-full object-cover rounded-xl border border-gray-200 cursor-zoom-in hover:opacity-90 transition-opacity"
                    onClick={() => openLightbox(imagePreviews, index)}
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute -top-2 -right-2 bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer"
                  >
                    <i className="fa-solid fa-xmark text-xs"></i>
                  </button>
                </div>
              ))}
              
              {imageFiles.length < 3 && (
                <label className={`flex flex-col items-center justify-center aspect-square border-2 border-dashed rounded-xl cursor-pointer hover:bg-gray-100 transition shadow-sm ${
                  errors.images ? 'border-red-400 bg-red-50/20' : 'border-gray-300 bg-gray-50'
                }`}>
                  <i className="fa-solid fa-plus text-gray-400 text-xl mb-1"></i>
                  <span className="text-[10px] text-gray-500 font-medium">เพิ่มรูปภาพ</span>
                  <input type="file" className="hidden" accept="image/*" onChange={handleImageChange} multiple />
                </label>
              )}
            </div>
            {errors.images && (
              <p className="text-xs text-red-500 font-bold mt-1.5 flex items-center gap-1.5 animate-fadeIn">
                <i className="fa-solid fa-circle-exclamation text-xs"></i>
                {errors.images}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 text-white font-bold py-4 rounded-xl shadow-lg hover:bg-blue-700 active:scale-95 transition-all text-lg cursor-pointer"
          >
            ส่งเรื่องร้องเรียน
          </button>
        </form>
      </div>

      {/* Footer */}
      <footer className="py-3 bg-white border-t border-gray-200 text-gray-400 text-xs font-medium shadow-xs mt-auto text-center">
        <div className="container mx-auto px-4 flex flex-col items-center justify-center text-center">
          <p className="tracking-wide">Copyright &copy; 2026 ICanFixThat. All rights reserved.</p>
        </div>
      </footer>

      {/* Image Lightbox */}
      <ImageLightbox
        isOpen={isLightboxOpen}
        images={imagePreviews}
        currentIndex={lightboxIndex}
        onClose={closeLightbox}
        onIndexChange={setLightboxIndex}
      />
    </div>
  );
};

export default RequestForm;
