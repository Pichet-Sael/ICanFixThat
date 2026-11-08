import Swal from 'sweetalert2';

export const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
  didOpen: (toast) => {
    toast.addEventListener('mouseenter', Swal.stopTimer);
    toast.addEventListener('mouseleave', Swal.resumeTimer);
  }
});

export const AppSwal = Swal.mixin({
  showClass: {
    popup: 'swal-show-animation'
  },
  hideClass: {
    popup: 'swal-hide-animation'
  },
  confirmButtonColor: '#2563eb',
  denyButtonColor: '#64748b',
  cancelButtonColor: '#e5e7eb',
  reverseButtons: true,
  allowOutsideClick: false,
  allowEscapeKey: false,
  customClass: {
    popup: 'border-none shadow-25px',
  }
});
