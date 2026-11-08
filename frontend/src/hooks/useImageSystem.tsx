import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AppSwal } from '../utils/swalConfig';

export const compressImage = (
  file: File,
  maxDim = 1280,
  quality = 0.82
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export interface UseImageUploadOptions {
  maxImages?: number;
  maxSizeMB?: number;
  maxDim?: number;
  quality?: number;
  onClearError?: () => void;
  autoCompress?: boolean;
  checkDuplicates?: boolean;
  limitTitle?: string;
  limitText?: string;
}

export function useImageUpload(options: UseImageUploadOptions = {}) {
  const {
    maxImages = 3,
    maxSizeMB = 5,
    maxDim = 1280,
    quality = 0.82,
    onClearError,
    autoCompress = false,
    checkDuplicates = true,
    limitTitle = 'จำกัดจำนวนรูปภาพ',
    limitText
  } = options;

  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const previewToFileMapRef = useRef<Map<string, File>>(new Map());

  useEffect(() => {
    if (imagePreviews.length === 0 && imageFiles.length > 0) {
      previewToFileMapRef.current.clear();
      setImageFiles([]);
    }
  }, [imagePreviews.length, imageFiles.length]);

  const handleImageChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;

      const selectedFiles = Array.from(files);
      const MAX_FILE_SIZE = maxSizeMB * 1024 * 1024;

      // ไฟล์ไม่เกิน 5 MB ต่อรูป
      const oversizedFiles = selectedFiles.filter((file) => file.size > MAX_FILE_SIZE);
      if (oversizedFiles.length > 0) {
        AppSwal.fire({
          title: 'ขนาดไฟล์เกินกำหนด',
          text: `กรุณาเลือกรูปภาพที่มีขนาดไม่เกิน ${maxSizeMB} MB ต่อรูป`,
          icon: 'warning'
        });
      }

      const sizeValidFiles = selectedFiles.filter((file) => file.size <= MAX_FILE_SIZE);
      if (sizeValidFiles.length === 0) {
        e.target.value = '';
        return;
      }

      let newFiles = sizeValidFiles;
      if (checkDuplicates) {
        newFiles = sizeValidFiles.filter((file) => {
          const isDuplicate = imageFiles.some(
            (existing) => existing.name === file.name && existing.size === file.size
          );
          return !isDuplicate;
        });

        if (newFiles.length < sizeValidFiles.length) {
          AppSwal.fire({
            title: 'พบรูปภาพซ้ำ',
            text: 'รูปภาพนี้ถูกเลือกไปแล้ว กรุณาเพิ่มรูปภาพที่ยังไม่เคยเลือก',
            icon: 'info'
          });
        }

        if (newFiles.length === 0) {
          e.target.value = '';
          return;
        }
      }

      const currentTotal = autoCompress ? imagePreviews.length : imageFiles.length;
      if (currentTotal + newFiles.length > maxImages) {
        AppSwal.fire({
          title: limitTitle,
          text: limitText || `สามารถแนบรูปภาพได้สูงสุด ${maxImages} รูปเท่านั้น`,
          icon: 'warning'
        });
        e.target.value = '';
        return;
      }

      if (autoCompress) {
        try {
          setIsCompressing(true);
          const validImageFiles = newFiles.filter((f) => f.type.startsWith('image/'));
          const compressedList = await Promise.all(
            validImageFiles.map((file) => compressImage(file, maxDim, quality))
          );
          compressedList.forEach((preview, idx) => {
            previewToFileMapRef.current.set(preview, validImageFiles[idx]);
          });
          setImageFiles((prev) => [...prev, ...validImageFiles]);
          setImagePreviews((prev) => [...prev, ...compressedList]);
          onClearError?.();
        } catch (err) {
          console.error('❌ Compression error:', err);
          AppSwal.fire({
            icon: 'error',
            title: 'ผิดพลาด',
            text: 'ไม่สามารถประมวลผลรูปภาพได้'
          });
        } finally {
          setIsCompressing(false);
        }
      } else {
        const newPreviews = newFiles.map((file) => URL.createObjectURL(file));
        newPreviews.forEach((preview, idx) => {
          previewToFileMapRef.current.set(preview, newFiles[idx]);
        });
        setImageFiles((prev) => [...prev, ...newFiles]);
        setImagePreviews((prev) => [...prev, ...newPreviews]);
        onClearError?.();
      }

      e.target.value = '';
    },
    [autoCompress, checkDuplicates, imageFiles, imagePreviews.length, limitText, limitTitle, maxDim, maxImages, maxSizeMB, onClearError, quality]
  );

  const removeImage = useCallback(
    (index: number) => {
      const targetPreview = imagePreviews[index];
      if (!autoCompress && targetPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(targetPreview);
      }
      const targetFile = previewToFileMapRef.current.get(targetPreview);
      if (targetFile) {
        setImageFiles((prev) => prev.filter((f) => f !== targetFile));
        previewToFileMapRef.current.delete(targetPreview);
      } else {
        setImageFiles((prev) => prev.filter((_, i) => i !== index));
      }
      setImagePreviews((prev) => prev.filter((_, i) => i !== index));
    },
    [autoCompress, imagePreviews]
  );

  const clearImages = useCallback(() => {
    if (!autoCompress) {
      imagePreviews.forEach((preview) => {
        if (preview?.startsWith('blob:')) {
          URL.revokeObjectURL(preview);
        }
      });
    }
    previewToFileMapRef.current.clear();
    setImageFiles([]);
    setImagePreviews([]);
  }, [autoCompress, imagePreviews]);

  // Compressed Base64
  const getCompressedBase64 = useCallback(async (): Promise<string[]> => {
    if (autoCompress) {
      return imagePreviews;
    }
    const results: string[] = [];
    for (const preview of imagePreviews) {
      const file = previewToFileMapRef.current.get(preview);
      if (file) {
        const compressed = await compressImage(file, maxDim, quality);
        results.push(compressed);
      } else {
        results.push(preview);
      }
    }
    return results;
  }, [autoCompress, imagePreviews, maxDim, quality]);

  return {
    imageFiles,
    setImageFiles,
    imagePreviews,
    setImagePreviews,
    isCompressing,
    handleImageChange,
    removeImage,
    clearImages,
    getCompressedBase64
  };
}

export function useImageLightbox() {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const openLightbox = useCallback((images: string[], index = 0) => {
    if (!images || images.length === 0) return;
    setLightboxImages(images);
    setLightboxIndex(index);
    setIsLightboxOpen(true);
  }, []);

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
  }, []);

  return {
    isLightboxOpen,
    lightboxImages,
    lightboxIndex,
    setLightboxIndex,
    openLightbox,
    closeLightbox
  };
}

export interface ImageLightboxProps {
  isOpen: boolean;
  images: string[];
  currentIndex: number;
  onClose: () => void;
  onIndexChange: React.Dispatch<React.SetStateAction<number>>;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  isOpen,
  images,
  currentIndex,
  onClose,
  onIndexChange
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        onIndexChange((prev) => (prev > 0 ? prev - 1 : images.length - 1));
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        onIndexChange((prev) => (prev < images.length - 1 ? prev + 1 : 0));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, images.length, onClose, onIndexChange]);

  if (!isOpen || images.length === 0) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-99999999 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 select-none animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Close Button */}
      <button
        type="button"
        aria-label="Close image lightbox"
        className="absolute top-4 right-4 sm:top-6 sm:right-6 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-lg sm:text-xl transition-all cursor-pointer active:scale-90 z-10"
        onClick={onClose}
      >
        <i className="fa-solid fa-xmark"></i>
      </button>

      {/* Prev Button */}
      {images.length > 1 && (
        <button
          type="button"
          aria-label="Previous image"
          className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-base sm:text-lg transition-all cursor-pointer active:scale-90 z-10"
          onClick={(e) => {
            e.stopPropagation();
            onIndexChange((prev) => (prev === 0 ? images.length - 1 : prev - 1));
          }}
        >
          <i className="fa-solid fa-chevron-left"></i>
        </button>
      )}

      {/* Main Image */}
      <div
        className="relative max-w-4xl max-h-[85vh] flex flex-col items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={images[currentIndex]}
          alt={`Preview ${currentIndex + 1}`}
          className="max-h-[80vh] max-w-[90vw] object-contain rounded-2xl shadow-2xl transition-all duration-300"
        />
      </div>

      {/* Page Counter Badge */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-black tracking-widest border border-white/20 shadow-lg z-10 select-none">
        {currentIndex + 1} / {images.length}
      </div>

      {/* Next Button */}
      {images.length > 1 && (
        <button
          type="button"
          aria-label="Next image"
          className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-base sm:text-lg transition-all cursor-pointer active:scale-90 z-10"
          onClick={(e) => {
            e.stopPropagation();
            onIndexChange((prev) => (prev === images.length - 1 ? 0 : prev + 1));
          }}
        >
          <i className="fa-solid fa-chevron-right"></i>
        </button>
      )}
    </div>,
    document.body
  );
};
