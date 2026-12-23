const STEPS = [
  { title: "It asks your questions", text: "Budget, timeline, location: you choose what the assistant should find out." },
  { title: "You get the lead right away", text: "The moment a visitor leaves an email or phone number, it's in your inbox. The chat goes on." },
  { title: "The full conversation follows", text: "When the chat ends, you get the rest by email, or export it to Google Sheets." },
];

const TRANSCRIPT = [
  ["Visitor", "I need a new website for my bakery."],
  ["Assistant", "Happy to help! Do you have a budget in mind?"],
  ["Visitor", "Around $3,000, and I'd like to open in March."],
];

export default function LeadDeliverySection() {
  return (
    <section className="w-full py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <h2 className="text-4xl sm:text-5xl text-gray-900 font-cabinet">From first hello to your inbox</h2>
          <ol className="mt-8 space-y-6">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="flex gap-4">
                <span className="flex-shrink-0 w-8 h-8 rounded-full bg-Primary-800 text-Primary-500 flex items-center justify-center text-sm">
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{title}</h3>
                  <p className="text-gray-600">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200">
            <p className="text-base font-bold text-gray-900">Chat transcript</p>
            <p className="text-sm text-gray-600">From Ballpitt to you</p>
          </div>
          <dl className="p-5 space-y-4">
            {TRANSCRIPT.map(([sender, text]) => (
              <div key={text}>
                <dt className="text-sm text-gray-600">{sender}</dt>
                <dd className="text-gray-900">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
