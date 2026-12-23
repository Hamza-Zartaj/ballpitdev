"use client";
import { useRouter } from "next/navigation";

export default function Header({ text, close = false, routing }) {
  const router = useRouter();
  return (
    <header className="fixed top-0 inset-x-0 z-40 flex justify-center">
      <div className="flex items-center justify-between px-4 h-[72px] w-full max-w-[528px] bg-white border-b border-zinc-200">
        <button
          type="button"
          onClick={() => (routing ? router.push(routing) : router.back())}
          aria-label={close ? "Close" : "Back"}
          className={`flex justify-center items-center w-11 h-11 rounded-xl hover:bg-gray-100 ${close ? "order-last" : ""}`}
        >
          <img src={close ? "/assets/svgs/close.svg" : "/assets/svgs/backbutton.svg"} alt="" className="w-6 h-6" />
        </button>
        <h1 className="text-xl font-cabinet text-black">{text}</h1>
        <div className={`w-11 ${close ? "order-first" : ""}`} />
      </div>
    </header>
  );
}
