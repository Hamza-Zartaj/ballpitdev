"use client";

import { useEffect, useRef, useState } from "react";
import moment from "moment";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/app/config/firebase";
import { isDemoMode } from "@/app/utils/demoMode";

const urlRegex = /(https?:\/\/[^\s]+)/;
const boldRegex = /\*\*([^*]+)\*\*/;

// split() with a capture group puts every match at an odd index.
const renderText = (text) =>
  String(text ?? "")
    .split(urlRegex)
    .map((part, i) =>
      i % 2 === 1 ? (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="underline">
          {part}
        </a>
      ) : (
        part.split(boldRegex).map((bit, j) =>
          j % 2 === 1 ? <strong key={`${i}-${j}`}>{bit}</strong> : bit
        )
      )
    );

/** Demo mode only: shows the visitor what the host receives in the live app. */
const LeadCard = ({ hostName, email, phone }) => (
  <div role="status" className="w-full mb-4 p-4 rounded-2xl border border-gray-300 bg-white">
    <p className="text-sm text-gray-600">Demo preview</p>
    <p className="text-lg font-bold text-gray-900">{hostName} just got this lead</p>
    <dl className="mt-2 space-y-1">
      {[["Email", email], ["Phone", phone]].map(
        ([label, value]) =>
          value && (
            <div key={label} className="flex gap-2">
              <dt className="w-12 flex-shrink-0 text-gray-600">{label}</dt>
              <dd className="min-w-0 break-words font-medium text-gray-900">{value}</dd>
            </div>
          )
      )}
    </dl>
    <p className="mt-2 text-sm text-gray-600">
      In the live app this is sent by email with the chat so far, and the conversation goes on.
    </p>
  </div>
);

export const ChatBubble = ({ isMe, time, type, content, isAI }) => {
  if (type === "lead") return <LeadCard {...content} />;

  const isMedia = type === "media";
  if (!isMedia && type !== "text") return null;

  return (
    <div className={`w-full flex flex-col mb-4 ${isMe ? "items-end" : "items-start"}`}>
      <div
        className={`rounded-t-3xl max-w-[80%] break-words overflow-hidden ${isMedia ? "" : "p-4"} ${
          isMe ? "rounded-bl-3xl bg-Primary-500 text-white" : "rounded-br-3xl bg-[#F4F4F5] text-black"
        }`}
      >
        {!isMedia && renderText(content)}
        {isMedia && content.type === "image" && (
          <img src={content.url} alt={content.name || "Shared in this chat"} className="max-w-full h-auto" />
        )}
        {isMedia && content.type !== "image" && (
          <video controls src={content.url} className="max-w-full h-auto" />
        )}
      </div>
      <p className="flex items-center gap-1.5 text-sm font-satoshi mt-2 text-gray-600">
        {isAI && <img src="/assets/svgs/ai-persona.svg" alt="AI" title="Written by AI" className="h-4 w-4" />}
        {moment(time).fromNow()}
      </p>
    </div>
  );
};

export const Typing = ({ name }) => (
  <p className="w-fit max-w-full mt-4 italic px-4 py-2.5 text-gray-600 border rounded-t-3xl rounded-br-3xl">
    {name} is typing...
  </p>
);

export const ChatClosed = () => (
  <div className="w-full flex items-center justify-center py-5 px-4">
    <p className="px-6 py-3 bg-zinc-100 rounded-full text-sm font-medium text-zinc-600">Chat closed</p>
  </div>
);

const uploadMedia = async (file, folder) => {
  if (isDemoMode) return URL.createObjectURL(file);
  const name = `${file.name}-${Math.round(Math.random() * 10000000)}`;
  const snapshot = await uploadBytes(ref(storage, `${folder}/${name}`), file);
  return getDownloadURL(snapshot.ref);
};

export const ChatInput = ({ sendMessage, setTyping, mediaFolder }) => {
  const [message, setMessage] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  useEffect(() => {
    if (!message) {
      setTyping(false);
      return;
    }
    setTyping(true);
    const timeoutId = setTimeout(() => setTyping(false), 500);
    return () => clearTimeout(timeoutId);
  }, [message, setTyping]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    sendMessage(message, "text");
    setMessage("");
  };

  const handleFileUpload = async (event, type) => {
    const file = event.target.files[0];
    event.target.value = ""; // lets the same file be picked again
    if (!file) return;
    try {
      sendMessage({ url: await uploadMedia(file, mediaFolder), type }, "media");
      setAttachOpen(false);
    } catch (e) {
      console.error(`Error uploading ${type}:`, e);
      alert(`Failed to upload ${type}. Please try again.`);
    }
  };

  const fab = "rounded-full flex flex-shrink-0 justify-center items-center h-12 w-12 bg-black";
  const showAttach = attachOpen && !message;

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col py-4 px-4">
      <input type="file" accept="image/*" ref={imageInputRef} onChange={(e) => handleFileUpload(e, "image")} className="hidden" />
      <input type="file" accept="video/*" ref={videoInputRef} onChange={(e) => handleFileUpload(e, "video")} className="hidden" />
      <div className="w-full flex items-center gap-3">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Enter your message"
          aria-label="Message"
          className="flex-1 min-w-0 px-4 py-3 text-base border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-Primary-500"
        />
        {message ? (
          <button type="submit" aria-label="Send message" className={fab}>
            <img src="/assets/svgs/send.svg" alt="" />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Attach a photo or video"
            aria-expanded={attachOpen}
            onClick={() => setAttachOpen(!attachOpen)}
            className={fab}
          >
            <img className={`transition-transform ${attachOpen ? "rotate-45" : ""}`} src="/assets/svgs/plus.svg" alt="" />
          </button>
        )}
      </div>
      {showAttach && (
        <div className="w-full flex gap-4 mt-4">
          <AttachButton label="Image" icon="/assets/svgs/attach-image.svg" onClick={() => imageInputRef.current.click()} />
          <AttachButton label="Video" icon="/assets/svgs/attach-video.svg" onClick={() => videoInputRef.current.click()} />
        </div>
      )}
    </form>
  );
};

const AttachButton = ({ label, icon, onClick }) => (
  <button type="button" onClick={onClick} className="flex flex-col flex-1 items-center">
    <span className="p-4 rounded-full flex w-full justify-center items-center bg-Grey-800 mb-2">
      <img src={icon} alt="" />
    </span>
    <span className="font-cabinet">{label}</span>
  </button>
);
