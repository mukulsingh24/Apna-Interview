"use client";
import AuthShell from "@/components/AuthShell";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../firebase/firebase";
import { updateProfile, createUserWithEmailAndPassword } from "firebase/auth";
import Link from "next/link";
import { useState } from "react";
import { FcGoogle } from "react-icons/fc";
import PasswordInput from "@/components/passwordInput";
import { useRouter } from "next/navigation";
export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const passwordLength = password.length >= 8;
  const passwordsMatch = password === confirmPassword || confirmPassword === "";
  const router = useRouter();
  const handleGoogleSignup = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      setError("Google signup failed.");
    }
  };
  const handleRegister = async () => {
    setError("");
    if (!username || !email || !password || !confirmPassword) {
      setError("Please fill all the fields.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      setLoading(true);
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      await updateProfile(userCredential.user, {
        displayName: username.trim(),
      });
      router.push("/dashboard");
    } catch (err: unknown) {
      console.log(err);
      setError("Something went wrong.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthShell>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleRegister();
        }}
      >
        <div className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">
            Create your account
          </h1>

          <p className="mt-3 text-slate-500">
            Keep your applications, resume scores and interview feedback in one
            place.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignup}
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
            type="text"
            placeholder="Full name"
            aria-label="Full name"
            autoComplete="name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <input
            type="email"
            autoComplete="email"
            aria-label="Email address"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <PasswordInput
            placeholder="Password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
          />

          {password && (
            <p
              className={`text-xs ${
                passwordLength ? "text-emerald-600" : "text-red-500"
              }`}
            >
              {passwordLength
                ? "✓ Password meets the minimum requirement."
                : "Password must contain at least 8 characters."}
            </p>
          )}

          <PasswordInput
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            showPassword={showConfirmPassword}
            setShowPassword={setShowConfirmPassword}
          />

          {confirmPassword && (
            <p
              className={`text-xs ${
                passwordsMatch ? "text-emerald-600" : "text-red-500"
              }`}
            >
              {passwordsMatch
                ? "✓ Passwords match."
                : "Passwords do not match."}
            </p>
          )}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3">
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
              Creating account…
            </span>
          ) : (
            "Create account"
          )}
        </button>

        <p className="mt-7 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Log in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
