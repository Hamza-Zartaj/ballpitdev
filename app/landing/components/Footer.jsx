import Link from "next/link";

const LINKS = [
  { label: "Demo", href: "#video" },
  { label: "Features", href: "#features" },
  { label: "Privacy Policy", href: "/policy" },
  { label: "Terms of Service", href: "/terms" },
];

export default function Footer() {
  return (
    <footer className="w-full bg-[#030213] text-white py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <a href="#hero" className="text-2xl font-cabinet">BALLPITT</a>
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2">
          {LINKS.map(({ label, href }) => (
            <li key={label}>
              <Link href={href} className="inline-block py-2 text-gray-200 hover:text-white">{label}</Link>
            </li>
          ))}
        </ul>
        <p className="text-sm text-gray-300">© 2026 Ballpitt</p>
      </div>
    </footer>
  );
}
