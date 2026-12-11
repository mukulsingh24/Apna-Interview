"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/app/firebase/firebase";
import {
  FiBarChart2,
  FiFileText,
  FiLogOut,
  FiMenu,
  FiMessageCircle,
  FiTarget,
  FiUser,
  FiX,
} from "react-icons/fi";
import { useState } from "react";

const navLinks = [
  { name: "Overview", href: "/dashboard", icon: FiBarChart2 },
  { name: "Resume lab", href: "/resume-analysis", icon: FiFileText },
  { name: "Role match", href: "/job-match", icon: FiTarget },
  { name: "Practice", href: "/interview", icon: FiMessageCircle },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.replace("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#dce5e1] bg-[#fffdf8]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/dashboard" className="group flex min-w-0 items-center gap-3" onClick={closeMenu}>
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#102a43] font-display text-base font-bold text-[#4ce0c1] shadow-[0_8px_18px_-8px_rgba(16,42,67,0.55)]">
            A<span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-[#ff8b7b]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-[15px] font-bold tracking-tight text-[#102a43] sm:text-base">Apna Interview</span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6d8580] sm:block">Career studio</span>
          </span>
        </Link>

        <nav className="hidden items-center rounded-2xl border border-[#e2ebe7] bg-white/70 p-1 lg:flex">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  isActive ? "bg-[#102a43] text-white shadow-sm" : "text-[#63756f] hover:bg-[#edf7f3] hover:text-[#102a43]"
                }`}
              >
                <Icon size={15} />
                {link.name}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/profile"
            className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${
              pathname === "/profile" ? "bg-[#ddf7ef] text-[#0f766e]" : "text-[#5f716d] hover:bg-[#edf7f3] hover:text-[#102a43]"
            }`}
          >
            <FiUser size={17} />
            <span className="hidden xl:inline">Profile</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-10 items-center gap-2 rounded-xl border border-[#dce5e1] bg-white px-3 text-sm font-semibold text-[#4b625e] transition hover:border-[#aacfc5] hover:bg-[#f0f9f6] hover:text-[#102a43]"
          >
            <FiLogOut size={16} />
            <span className="hidden xl:inline">Sign out</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#dce5e1] bg-white text-[#102a43] lg:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <FiX size={20} /> : <FiMenu size={20} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[#e4ece8] bg-[#fffdf8] px-4 py-4 lg:hidden">
          <nav className="mx-auto grid max-w-[1440px] gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                    isActive ? "bg-[#102a43] text-white" : "text-[#506662] hover:bg-[#edf7f3]"
                  }`}
                >
                  <Icon size={17} />
                  {link.name}
                </Link>
              );
            })}
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#e4ece8] pt-3">
              <Link href="/profile" onClick={closeMenu} className="flex items-center justify-center gap-2 rounded-xl border border-[#dce5e1] py-3 text-sm font-semibold text-[#506662]">
                <FiUser size={16} /> Profile
              </Link>
              <button type="button" onClick={handleLogout} className="flex items-center justify-center gap-2 rounded-xl bg-[#102a43] py-3 text-sm font-semibold text-white">
                <FiLogOut size={16} /> Sign out
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
