"use client";
import { FirebaseError } from "firebase/app";
import Link from "next/link";
import { auth } from "../firebase/firebase";
import AuthShell from "@/components/AuthShell";
import { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const handleForgot = async () => {
    setSent(false);
    setError("");
    if (!email) {
      setError("Enter your email address.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setSent(true);
    } catch (err) {
      if (err instanceof FirebaseError && err.code === "auth/user-not-found") {
        setSent(true);
        return;
      }
      setError("Failed to send reset link.");
    }
  };
  return (
    <AuthShell>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleForgot();
        }}
      >
        <h1 className="text-4xl font-bold tracking-tight">
          Reset your password
        </h1>
        <p className="my-5 text-slate-500">
          Enter your account email to request a reset link.
        </p>
        <input
          type="email"
          autoComplete="email"
          required
          aria-label="Email address"
          className="w-full rounded-xl border border-border p-4"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {sent && (
          <p role="status" className="mt-3 text-primary-dark">
            If an account exists for this email, check your inbox for a reset link.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-red-600">
            {error}
          </p>
        )}
        <button className="action my-5 w-full">Send reset link</button>
        <Link
          className="block text-center font-semibold text-primary-dark"
          href="/login"
        >
          Back to sign in
        </Link>
      </form>
    </AuthShell>
  );
}
