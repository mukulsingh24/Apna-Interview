"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/app/firebase/firebase";
import Brand from "../Brand";
import {
  FiGrid,
  FiFileText,
  FiTarget,
  FiMic,
  FiBriefcase,
  FiClock,
  FiMenu,
  FiX,
  FiUser,
  FiLogOut,
} from "react-icons/fi";
import { useState } from "react";

const links = [
  { name: "Dashboard", href: "/dashboard", icon: FiGrid },
  { name: "Resume Check", href: "/resume-analysis", icon: FiFileText },
  { name: "Job Match", href: "/job-match", icon: FiTarget },
  { name: "Job Search", href: "/jobs", icon: FiBriefcase },
  { name: "Interview Prep", href: "/interview", icon: FiMic },
  { name: "History", href: "/history", icon: FiClock },
  { name: "Profile", href: "/profile", icon: FiUser },
];

export default function Navbar() {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <header
      className="topbar"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <Brand href="/dashboard" />
      <button
        className="p-2 lg:hidden"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Toggle navigation"
      >
        {open ? <FiX size={22} /> : <FiMenu size={22} />}
      </button>
      <nav data-open={open}>
        {links.map(({ href, name, icon: Icon }) => (
          <Link
            key={href}
            aria-current={path === href ? "page" : undefined}
            href={href}
            onClick={() => setOpen(false)}
          >
            <Icon />
            {name}
          </Link>
        ))}
        <button
          title="Sign out"
          aria-label="Sign out"
          onClick={async () => {
            await signOut(auth);
            router.replace("/login");
          }}
        >
          <FiLogOut />
          <span className="lg:hidden">Sign out</span>
        </button>
      </nav>
    </header>
  );
}
