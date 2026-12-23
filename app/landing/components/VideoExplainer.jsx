"use client";
import { useState } from "react";

const VIDEO_ID = "MYXcwHehPJk";

export default function VideoExplainer() {
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <section id="video" className="w-full py-16 sm:py-24 bg-white scroll-mt-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <h2 className="text-4xl sm:text-5xl text-gray-900 font-cabinet">See Ballpitt in action</h2>
          <p className="mt-4 text-lg text-gray-600">How a chat link turns a visitor into a lead.</p>
        </div>

        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gray-900 aspect-video">
          {isPlaying ? (
            <iframe
              className="absolute inset-0 w-full h-full"
              src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1`}
              title="Ballpitt demo video"
              allow="autoplay; encrypted-media; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <button type="button" onClick={() => setIsPlaying(true)} aria-label="Play the demo video" className="group absolute inset-0 w-full h-full flex items-center justify-center">
              <img src={`https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-70" />
              <span className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center rounded-full bg-white text-gray-900 shadow-lg transition-transform group-hover:scale-105">
                <svg className="w-8 h-8 ml-1" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
