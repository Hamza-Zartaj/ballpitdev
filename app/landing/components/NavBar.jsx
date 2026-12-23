"use client";
import { useState } from "react";
import Link from "next/link";
import { HiOutlineMenu, HiOutlineX } from "react-icons/hi";

const NAV_LINKS = [
  { label: "Home", href: "#hero" },
  { label: "Demo", href: "#video" },
  { label: "Features", href: "#features" },
];

export default function NavBar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <header className="fixed top-3 sm:top-4 inset-x-0 z-50 px-4">
      <nav className="mx-auto max-w-4xl bg-white border border-gray-200 shadow-sm rounded-[28px] px-5 py-2" aria-label="Main">
        <div className="flex items-center justify-between">
          <a href="#hero" className="py-2 text-xl font-cabinet text-black">BALLPITT</a>

          <ul className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map(({ label, href }) => (
              <li key={label}>
                <a href={href} className="block py-2 text-[15px] text-gray-600 hover:text-gray-900">{label}</a>
              </li>
            ))}
          </ul>

          <Link href="/auth/signin" className="hidden md:block rounded-full bg-black px-5 py-2.5 text-sm text-white hover:bg-gray-800">
            Get started
          </Link>

          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            className="md:hidden flex items-center justify-center w-11 h-11 -mr-2 rounded-full text-gray-900"
          >
            {isMenuOpen ? <HiOutlineX className="h-6 w-6" /> : <HiOutlineMenu className="h-6 w-6" />}
          </button>
        </div>

        {isMenuOpen && (
          <ul className="md:hidden py-2 border-t border-gray-100 mt-2">
            {NAV_LINKS.map(({ label, href }) => (
              <li key={label}>
                <a href={href} onClick={() => setIsMenuOpen(false)} className="block py-3 text-base text-gray-800">{label}</a>
              </li>
            ))}
            <li>
              <Link href="/auth/signin" className="block my-2 rounded-full bg-black py-3 text-center text-base text-white">Get started</Link>
            </li>
          </ul>
        )}
      </nav>
    </header>
  );
}
