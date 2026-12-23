import { HiOutlineAdjustments, HiOutlineClock, HiOutlineMail } from "react-icons/hi";

const VALUES = [
  {
    Icon: HiOutlineClock,
    title: "Always available",
    text: "Put one link on your website, ads or Instagram. Visitors get an answer at any hour.",
  },
  {
    Icon: HiOutlineAdjustments,
    title: "You control it",
    text: "Tell it what you offer and which tone to use, then test the assistant before you share it.",
  },
  {
    Icon: HiOutlineMail,
    title: "Nothing gets lost",
    text: "Every finished chat is saved and emailed to you, so you can follow up when it suits you.",
  },
];

export default function CoreValueSection() {
  return (
    <section id="features" className="w-full py-16 sm:py-24 bg-[#FAF9F6] scroll-mt-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <h2 className="text-4xl sm:text-5xl text-gray-900 font-cabinet text-center">Why Ballpitt works</h2>
        <ul className="mt-12 grid md:grid-cols-3 gap-10">
          {VALUES.map(({ Icon, title, text }) => (
            <li key={title}>
              <Icon className="w-8 h-8 text-Primary-500" aria-hidden="true" />
              <h3 className="mt-4 text-xl font-bold text-gray-900">{title}</h3>
              <p className="mt-2 text-gray-600">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
