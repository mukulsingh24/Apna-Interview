"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/app/firebase/firebase";
import Brand from "../Brand";
import {
  FiGrid,
  FiFileText,
  FiMessageSquare,
  FiBriefcase,
  FiClock,
  FiMenu,
  FiX,
  FiUser,
  FiLogOut,
} from "react-icons/fi";
import { useState } from "react";

import { useWorkspace } from "./ResumeContext";
const links = [
  { name: "Home", href: "/dashboard", icon: FiGrid },
  { name: "Resume & fit", href: "/job-match", icon: FiFileText },
  { name: "Find jobs", href: "/jobs", icon: FiBriefcase },
  { name: "Interview", href: "/interview", icon: FiMessageSquare },
  { name: "Activity", href: "/history", icon: FiClock },
  { name: "Profile", href: "/profile", icon: FiUser },
];

export default function Navbar() {
  const { profile } = useWorkspace();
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
            title={name}
            aria-label={
              name === "Profile" ? "Profile · " + profile.fullName : name
            }
            aria-current={path === href ? "page" : undefined}
            href={href}
            onClick={() => setOpen(false)}
          >
            <Icon />
            {name === "Profile" ? (
              <span className="max-w-28 truncate">
                <span className="lg:hidden">Profile · </span>
                {profile.fullName.split(" ")[0] || name}
              </span>
            ) : (
              name
            )}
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
