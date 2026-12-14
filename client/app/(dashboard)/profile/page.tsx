"use client";

import { FiUser, FiSave } from "react-icons/fi";
import { useEffect, useState } from "react";
import { auth } from "@/app/firebase/firebase";

export default function ProfilePage() {
  const [fullName, setFullName] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [education, setEducation] = useState("");
  const [skills, setSkills] = useState("");
  const [email, setEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const user = auth.currentUser;

        if (!user) {
          setLoading(false);
          return;
        }

        setEmail(user.email || "");

        const token = await user.getIdToken();

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/profile`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load profile.");
        }

        if (data.profile) {
          setFullName(data.profile.fullName || "");
          setTargetRole(data.profile.targetRole || "");
          setExperienceLevel(data.profile.experienceLevel || "");
          setEducation(data.profile.education || "");

          setSkills(
            Array.isArray(data.profile.skills)
              ? data.profile.skills.join(", ")
              : "",
          );
        }
      } catch (error) {
        setError(
          error instanceof Error ? error.message : "Failed to load profile.",
        );
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      setError("Full name is required.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");
      setError("");

      const user = auth.currentUser;

      if (!user) {
        setError("You must be logged in.");
        return;
      }

      const token = await user.getIdToken();

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/profile`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fullName: fullName.trim(),
            targetRole: targetRole.trim(),
            experienceLevel,
            education: education.trim(),
            skills: skills
              .split(",")
              .map((skill) => skill.trim())
              .filter(Boolean),
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save profile.");
      }

      setMessage("Profile saved successfully.");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Failed to save profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />

          <p className="text-sm text-slate-500">Loading profile...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      <div className="studio-content">
        <header className="banner mb-6">
          <p>
            <FiUser /> Profile
          </p>
          <h1>Your career profile</h1>
          <span>Give your coach context about your goals and experience.</span>
          <progress
            aria-label="Profile completion"
            value={
              [fullName, targetRole, experienceLevel, skills].filter(Boolean)
                .length
            }
            max={4}
            className="mt-5 block h-2 w-full max-w-xs accent-lime-300"
          />
        </header>

        <div className="panel profile-form p-5 sm:p-8">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label htmlFor="fullName">Full name</label>

              <input
                type="text"
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="email">Email</label>

              <input
                type="email"
                id="email"
                value={email}
                disabled
                className="mt-2 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="targetRole">Target role</label>

              <input
                type="text"
                id="targetRole"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Software Engineer"
                className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="experienceLevel">Experience level</label>

              <select
                id="experienceLevel"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">Select experience level</option>
                <option value="Student">Student</option>
                <option value="Fresher">Fresher</option>
                <option value="Junior">Junior</option>
                <option value="Mid Level">Mid Level</option>
                <option value="Senior">Senior</option>
              </select>
            </div>
          </div>

          <div className="mt-6">
            <label htmlFor="education">Education</label>

            <input
              type="text"
              id="education"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="e.g. B.Tech in Artificial Intelligence and Machine Learning"
              className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="mt-6">
            <label htmlFor="skills">Skills</label>

            <textarea
              id="skills"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              rows={4}
              placeholder="Java, Python, React, Next.js, Node.js, PostgreSQL"
              className="mt-2 w-full resize-none rounded-lg border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />

            <p className="mt-2 text-sm text-ink-soft">
              Separate each skill with a comma.
            </p>
          </div>

          {error && (
            <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {message && (
            <div className="mt-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {message}
            </div>
          )}

          <button
            onClick={handleSaveProfile}
            disabled={saving || !fullName.trim()}
            className="action mt-7 w-full sm:w-auto"
          >
            {saving ? (
              <span className="flex items-center gap-3">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Saving profile…
              </span>
            ) : (
              <>
                <FiSave /> Save profile
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
