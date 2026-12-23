import Link from "next/link";

const CHAT = [
  { text: "Hi! I'm Alex's AI assistant. What can we build for you?" },
  { text: "A website for my bakery", isVisitor: true },
  { text: "Lovely! Do you want to take orders online too?" },
  { text: "Yes, for custom cakes", isVisitor: true },
  { text: "Great. When would you like to launch?" },
];

export default function HeroSection() {
  return (
    <section id="hero" className="w-full bg-[#FAF9F6] pt-32 sm:pt-40 pb-16 sm:pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-14 items-center">
        <div className="text-center lg:text-left">
          <h1 className="text-5xl sm:text-6xl lg:text-7xl text-gray-900 leading-[1.05] font-cabinet">
            Your virtual inside sales team
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-gray-600 max-w-xl mx-auto lg:mx-0">
            Share one chat link. Ballpitt answers every visitor, asks the questions you care about, and
            emails you the conversation.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center lg:justify-start gap-3">
            <Link href="/auth/signin" className="px-8 py-4 text-base text-white bg-Primary-500 rounded-full hover:opacity-90 text-center">
              Get started free
            </Link>
            <a href="#video" className="px-8 py-4 text-base text-gray-900 bg-white border border-gray-300 rounded-full hover:bg-gray-50 text-center">
              Watch demo
            </a>
          </div>
        </div>

        <div className="w-full max-w-[320px] mx-auto bg-gray-900 rounded-[3rem] p-3 shadow-2xl" role="img" aria-label="Example chat between a visitor and a Ballpitt assistant">
          <div className="bg-white rounded-[2.4rem] overflow-hidden" aria-hidden="true">
            <div className="pt-7 pb-3 px-5 border-b border-gray-100">
              <p className="text-base font-bold text-gray-900">Alex&apos;s Assistant</p>
              <p className="text-xs text-green-700">Online</p>
            </div>
            <div className="p-4 pb-10 space-y-3 bg-[#FAF9F6]">
              {CHAT.map(({ text, isVisitor }) => (
                <p
                  key={text}
                  className={`w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    isVisitor
                      ? "ml-auto bg-Primary-500 text-white rounded-br-none"
                      : "bg-white border border-gray-200 text-gray-800 rounded-bl-none"
                  }`}
                >
                  {text}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
