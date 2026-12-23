"use client";

import { useEffect } from "react";

const Modal = ({ isOpen, onClose, noCloseButton = false, children }) => {
  useEffect(() => {
    if (!isOpen || !onClose) return;
    const closeOnEscape = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" role="dialog" aria-modal="true">
      <div className="relative w-full max-w-[528px] max-h-[90dvh] overflow-y-auto p-6 bg-white rounded-t-[32px] sm:rounded-[32px] shadow-lg animate-slideUp">
        {!noCloseButton && (
          <button className="absolute text-[40px] leading-none top-4 right-5 text-gray-600 hover:text-gray-900" onClick={onClose} aria-label="Close">
            &times;
          </button>
        )}
        {children}
      </div>
    </div>
  );
};

export default Modal;
