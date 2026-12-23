import { useEffect, useRef, useState } from "react";
import { ChatBubble } from "@/app/chat/common/ChatParts";
import { useAuth } from "../contexts/AuthProvider";
import { isDemoMode } from "../utils/demoMode";
import { sampleReply } from "../utils/sampleData";

const getReply = async (user, messages) => {
  if (isDemoMode) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return sampleReply(messages, user.personaSetting);
  }

  const response = await fetch(`/api/users/persona/test?id=${user.uid}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chatHistory: messages
        .filter(({ type }) => type === "text")
        .map(({ isMe, content }) => ({ role: isMe ? "user" : "assistant", content })),
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return { content: data.message.content, images: data.images };
};

const Tab2 = () => {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "nearest" });
    inputRef.current?.focus({ preventScroll: true });
  }, [messages, loading]);

  const newMessage = (content, isMe, type = "text") => ({ content, isMe, type, isAI: !isMe, time: Date.now() });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const next = [...messages, newMessage(input, true)];
    setMessages(next);
    setInput("");
    setLoading(true);

    try {
      const { content, images } = await getReply(user, next);
      setMessages([
        ...next,
        ...(content ? [newMessage(content, false)] : []),
        ...images.map((image) => newMessage(image, false, "media")),
      ]);
    } catch (error) {
      console.error("Persona test failed:", error);
      setMessages([...next, newMessage("Sorry, I couldn't reply. Please try again.", false)]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-y-auto p-6" onLoadCapture={(e) => { e.currentTarget.scrollTop = e.currentTarget.scrollHeight; }}>
        {messages.length === 0 && (
          <p className="text-center text-gray-600 mt-8">
            Write to your assistant the way a customer would.
          </p>
        )}
        {messages.map((message, index) => (
          <ChatBubble key={index} {...message} />
        ))}
        {loading && <p className="italic text-gray-600">Typing...</p>}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSubmit} className="flex items-center gap-3 p-4 border-t border-gray-200">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          aria-label="Message"
          className="flex-1 min-w-0 px-4 py-3 text-base border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-Primary-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="bg-black flex flex-shrink-0 justify-center items-center h-12 w-12 rounded-full disabled:opacity-50"
        >
          <img src="/assets/svgs/send.svg" alt="" />
        </button>
      </form>
    </div>
  );
};

export default Tab2;
