"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { usePathname, useRouter } from "next/navigation";
import { auth } from "@/app/firebase/firebase";
import {
  ResumeContext,
  blank,
  type Profile,
} from "@/components/dashboard/ResumeContext";
import { api } from "@/components/dashboard/api";
import Navbar from "@/components/dashboard/Navbar";
import CareerCoach from "@/components/dashboard/CareerCoach";
import type { Analysis } from "@/types/analysis";

function Loading() {
  return (
    <div
      className="grid min-h-screen place-items-center text-sm text-primary-dark"
      role="status"
    >
      Opening your workspace…
    </div>
  );
}
function Workspace({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [document, setDocument] = useState<{
    resume: string;
    report?: Analysis;
  }>({ resume: "" });
  const [profile, setProfile] = useState<Profile>();
  const [profileError, setFailed] = useState(false);
  const [description, setDescription] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const fallback = {
      ...blank,
      fullName: user.displayName || user.email?.split("@")[0] || "",
    };
    api<{ profile: Profile | null }>("profile", undefined, controller.signal)
      .then(({ profile: p }) => {
        if (!controller.signal.aborted)
          setProfile(
            p
              ? {
                  fullName: p.fullName,
                  targetRole: p.targetRole || "",
                  experienceLevel: p.experienceLevel || "",
                  education: p.education || "",
                  skills: p.skills || [],
                }
              : fallback,
          );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailed(true);
          setProfile(fallback);
        }
      });
    return () => controller.abort();
  }, [user]);
  if (!profile) return <Loading />;
  return (
    <ResumeContext.Provider
      value={{
        ...document,
        setResume: (resume, report) => setDocument({ resume, report }),
        profile,
        setProfile,
        profileError,
        description,
        setDescription,
      }}
    >
      <div
        className={
          pathname === "/interview" ? "workspace notranslate" : "workspace"
        }
        translate={pathname === "/interview" ? "no" : undefined}
      >
        <Navbar />
        {profileError && (
          <p role="alert" className="p-3 text-center bg-amber-50">
            Profile unavailable.{" "}
            <button
              className="underline"
              onClick={() => window.location.reload()}
            >
              Retry
            </button>
          </p>
        )}
        {children}
        {pathname !== "/interview" && <CareerCoach />}
      </div>
    </ResumeContext.Provider>
  );
}
export default function Layout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        if (!u) {
          const { pathname, search } = window.location;
          const next =
            pathname === "/jobs" &&
            new URLSearchParams(search).get("view") === "internships"
              ? "/jobs?view=internships"
              : pathname;
          router.replace("/login?next=" + encodeURIComponent(next));
        }
      }),
    [router],
  );
  return user ? (
    <Workspace key={user.uid} user={user}>
      {children}
    </Workspace>
  ) : (
    <Loading />
  );
}
