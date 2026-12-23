"use client";

import { useState, useRef, useEffect } from "react";
import TermsContent from "@/app/terms/PrivacyContent";

const ConsentModal = ({ onClose }) => {
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const scrollContainerRef = useRef(null);

  // Check if user has scrolled to bottom
  const checkScrollPosition = () => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const threshold = 10; // 10px threshold for rounding errors
    const isAtBottom =
      container.scrollHeight - container.scrollTop <=
      container.clientHeight + threshold;

    setHasScrolledToBottom(isAtBottom);
  };

  // Check scroll position on mount and when content loads
  useEffect(() => {
    checkScrollPosition();
    // Check again after a short delay to ensure content is rendered
    const timeoutId = setTimeout(checkScrollPosition, 100);
    return () => clearTimeout(timeoutId);
  }, []);

  // Handle scroll event
  const handleScroll = () => {
    checkScrollPosition();
  };

  // Handle accept button click
  const handleAccept = () => {
    if (hasScrolledToBottom) {
      localStorage.setItem("chat_consent", "true");
      onClose();
    }
  };

  // Prevent body scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  // Prevent ESC key from closing modal (compliance requirement)
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-[9999] flex items-center justify-center p-3 sm:p-4 animate-fade-in"
      // Prevent closing on backdrop click (compliance requirement)
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          // Do nothing - prevent closing
        }
      }}
    >
      <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 w-full max-w-[480px] mx-2 sm:mx-4 shadow-lg max-h-[85vh] flex flex-col">
        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-3 sm:mb-4 text-center">
          Terms and Conditions
        </h2>

        {/* Scrollable Terms Container */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          data-scroll
          className="flex-1 overflow-y-auto pr-1 sm:pr-2 mb-3 sm:mb-4 border border-gray-200 rounded-lg p-3 sm:p-4 max-h-[50vh] sm:max-h-[55vh] custom-scrollbar"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "#cbd5e0 #f7fafc",
          }}
        >
          <TermsContent />
          <div className="text-base leading-7 text-gray-900">
            <h3 className="text-xl font-semibold">11. Your chat messages</h3>
            <p className="mt-2">By using the chat, you agree to the following:</p>
            <ul className="list-disc ml-6 mt-2">
              <li>Your messages are stored, and the business you are chatting with can read them.</li>
              <li>Replies may be written by AI. Your messages are sent to Google Gemini to create them.</li>
              <li>A transcript may be emailed to the business or copied to its Google Sheet.</li>
              <li>You can ask the business to delete your chat.</li>
            </ul>
          </div>
        </div>

        {/* Accept Button */}
        <div className="flex justify-center mt-2 sm:mt-4">
          <button
            onClick={handleAccept}
            disabled={!hasScrolledToBottom}
            className={`
              w-full sm:w-auto px-6 sm:px-8 py-2.5 sm:py-3 rounded-full text-sm sm:text-base font-medium transition-all duration-300
              ${
                hasScrolledToBottom
                  ? "bg-Primary-500 text-white hover:opacity-90 cursor-pointer transform hover:scale-[1.02] active:scale-[0.98]"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed opacity-60"
              }
            `}
          >
            I accept the terms and agreements
          </button>
        </div>

        {/* Scroll indicator hint (optional) */}
        {!hasScrolledToBottom && (
          <p className="text-xs sm:text-sm text-gray-500 text-center mt-1 sm:mt-2">
            Please scroll to the end to accept
          </p>
        )}
      </div>

      <style jsx global>{`
        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }

        /* Custom scrollbar styling for webkit browsers */
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }

        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f7fafc;
          border-radius: 4px;
        }

        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e0;
          border-radius: 4px;
        }

        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #a0aec0;
        }
      `}</style>
    </div>
  );
};

export default ConsentModal;
