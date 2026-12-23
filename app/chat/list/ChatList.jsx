"use client";
import moment from "moment";
import Link from "next/link";
import Avatar from "@/app/components/Avatar";
import Header from "@/app/components/Header";
import MenuBar from "@/app/components/MenuBar";

const formatTime = (timestamp) =>
  timestamp
    ? moment(timestamp).calendar({
        sameDay: "HH:mm",
        lastDay: "[Yesterday]",
        lastWeek: "ddd",
        sameElse: "D MMM",
      })
    : "";

const ChatListItem = ({ id, name, avatar, status, lastMessage, unreadCount, timestamp, isAI }) => (
  <Link href={`/chat/${id}`} className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50">
    <div className="relative flex-shrink-0 w-12 h-12">
      <Avatar src={avatar} className="w-12 h-12 rounded-full object-cover" />
      {status === "online" && (
        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-green-600 border-2 border-white" role="img" aria-label="Online" />
      )}
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex justify-between items-baseline gap-3">
        <h2 className="text-base font-medium truncate">{name}</h2>
        <span className="text-xs text-gray-600 flex-shrink-0">{formatTime(timestamp)}</span>
      </div>
      <div className="flex justify-between items-center gap-3">
        <div className="flex items-center min-w-0">
          {isAI && <img className="h-4 w-4 mr-1.5" src="/assets/svgs/ai-persona.svg" alt="AI" />}
          <p className="text-sm text-gray-600 truncate">{lastMessage || "No messages yet"}</p>
        </div>
        {unreadCount > 0 && (
          <span
            className="text-white bg-Primary-500 text-xs rounded-full h-5 min-w-5 flex-shrink-0 flex items-center justify-center px-1.5"
            aria-label={`${unreadCount} unread`}
          >
            {unreadCount}
          </span>
        )}
      </div>
    </div>
  </Link>
);

const ChatList = ({ chatList }) => (
  <div className="flex flex-col h-dvh bg-white">
    <Header text="Chat" />
    <div className="flex-grow overflow-auto pt-[90px] pb-[100px] px-3">
      {chatList.map((chat) => (
        <ChatListItem key={chat.id} {...chat} />
      ))}
    </div>
    <MenuBar />
  </div>
);

export default ChatList;
