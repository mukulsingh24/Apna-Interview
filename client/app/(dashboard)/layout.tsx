"use client";

import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { usePathname, useRouter } from "next/navigation";
import { auth } from "@/app/firebase/firebase";
import { ResumeContext } from "@/components/dashboard/ResumeContext";
import Navbar from "@/components/dashboard/Navbar";
import CareerCoach from "@/components/dashboard/CareerCoach";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [resume, setResume] = useState("");
  const owner = useRef<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (owner.current !== user?.uid) setResume("");
      owner.current = user?.uid ?? null;
      if (!user) {
        setCheckingAuth(true);
        router.replace("/login?next=" + encodeURIComponent(pathname));
        return;
      }

      setCheckingAuth(false);
    });

    return () => unsubscribe();
  }, [router, pathname]);

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f6f1]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#caebe2] border-t-[#102a43]" />

          <p className="text-sm text-slate-500">Checking authentication...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace min-h-screen">
      <Navbar />

      <ResumeContext.Provider value={{ resume, setResume }}>
        {children}
      </ResumeContext.Provider>
      {pathname !== "/interview" && <CareerCoach />}
    </div>
  );
}
