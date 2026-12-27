"use client";
import AuthShell from "@/components/AuthShell";
import {
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FcGoogle } from "react-icons/fc";
import { useState } from "react";
import PasswordInput from "@/components/passwordInput";
import { auth } from "../firebase/firebase";
export default function Login() {
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [remember, setRemember] = useState(true);
  function goToPage() {
    const next = new URLSearchParams(window.location.search).get("next") || "";
    router.replace(
      [
        "/jobs",
        "/jobs?view=internships",
        "/job-match",
        "/resume-analysis",
        "/interview",
        "/profile",
        "/history",
      ].includes(next)
        ? next
        : "/dashboard",
    );
  }
  const persist = () =>
    setPersistence(
      auth,
      remember ? browserLocalPersistence : browserSessionPersistence,
    );
  const handleGoogleSignin = async () => {
    try {
      await persist();
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      goToPage();
    } catch (err) {
      console.error(err);
      setError("Google sign-in failed.");
    }
  };
  const handleLogin = async () => {
    setError("");
    if (!email || !password) {
      setError("Please fill all the fields.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    try {
      setLoading(true);
      await persist();
      await signInWithEmailAndPassword(auth, email, password);
      goToPage();
    } catch (err: unknown) {
      if (err instanceof FirebaseError) {
        switch (err.code) {
          case "auth/user-not-found":
            setError("No account found with this email.");
            break;

          case "auth/wrong-password":
            setError("Incorrect password.");
            break;

          case "auth/invalid-email":
            setError("Invalid email address.");
            break;

          default:
            setError(err.message);
        }
      } else {
        setError("Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthShell>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleLogin();
        }}
      >
        <div className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">
            Welcome back
          </h1>

          <p className="mt-3 text-slate-500">
            Sign in to view your jobs, practice sessions and scores.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignin}
          className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3.5 font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
        >
          <FcGoogle size={22} />
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-4">
          <div className="h-px flex-1 bg-slate-200" />

          <span className="text-sm font-medium text-ink-soft">
            or continue with email
          </span>

          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="space-y-4">
          <input
            type="email"
            autoComplete="email"
            aria-label="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <PasswordInput
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-3 items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-500">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
            />
            Remember me
          </label>

          <Link
            href="/forgot"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            Forgot password?
          </Link>
        </div>

        {error && (
          <div className="mt-5 rounded-lg border border-red-100 bg-red-50 px-4 py-3">
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 flex w-full cursor-pointer items-center justify-center rounded-lg bg-slate-900 py-3.5 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading ? (
            <span className="flex items-center gap-3">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Signing in…
            </span>
          ) : (
            "Sign in"
          )}
        </button>

        <p className="mt-7 text-center text-sm text-slate-500">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
