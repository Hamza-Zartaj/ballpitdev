import PhoneAuth from "@/app/auth/PhoneAuth";

export default function ChatForm() {
  return (
    <section id="chat-form" className="w-full py-16 sm:py-24 bg-white scroll-mt-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <div className="text-center lg:text-left">
          <h2 className="text-4xl sm:text-5xl text-gray-900 font-cabinet mb-4">Set it up in a chat</h2>
          <p className="text-lg text-gray-600 max-w-md mx-auto lg:mx-0">
            No long forms. Answer six short questions and your chat link is ready to share.
          </p>
        </div>
        <PhoneAuth signupOnly heading="Build your AI chat link in 5 minutes" />
      </div>
    </section>
  );
}
