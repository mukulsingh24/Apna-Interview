"use client";
import { useState } from "react";
import { FiUser, FiCheck, FiPlus, FiX } from "react-icons/fi";
import { auth } from "@/app/firebase/firebase";
import { updateProfile } from "firebase/auth";
import {
  useWorkspace,
  type Profile,
} from "@/components/dashboard/ResumeContext";
import { api } from "@/components/dashboard/api";

export default function ProfilePage() {
  const { profile, setProfile, profileError } = useWorkspace();
  const [form, update] = useState(profile);
  const [skill, type] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  function patch(values: Partial<Profile>) {
    update({ ...form, ...values });
    say("");
  }
  function withSkills(value: string) {
    const all = [
      ...form.skills,
      ...value
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ];
    return all.filter(
      (s, i) => all.findIndex((v) => v.toLowerCase() === s.toLowerCase()) === i,
    );
  }
  function add(value: string) {
    patch({ skills: withSkills(value) });
    type("");
  }
  async function save() {
    const body = {
      ...form,
      skills: withSkills(skill),
      fullName: form.fullName.trim(),
      targetRole: form.targetRole.trim(),
      education: form.education.trim(),
    };
    if (!body.fullName) return say("Enter a name first.");
    setBusy(true);
    say("");
    try {
      await api("profile", body, undefined, "PUT");
      setProfile(body);
      update(body);
      type("");
      if (auth.currentUser && auth.currentUser.displayName !== body.fullName)
        await updateProfile(auth.currentUser, {
          displayName: body.fullName,
        }).catch(() =>
          say("Profile saved. Your sign-in name couldn’t sync yet."),
        );
      say((prev) => prev || "Changes saved across your workspace.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Couldn’t save profile.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="studio-content px-5 py-9">
      <header className="banner">
        <p>
          <FiUser /> Profile
        </p>
        <h1>Make it yours</h1>
        <span>
          Choose your starting role, experience and skills for job searches and
          practice.
        </span>
      </header>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="panel overflow-hidden">
          <div className="profile-cover" />
          <div className="p-7 pt-0">
            <div className="avatar">
              {form.fullName
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((x) => x[0])
                .join("")
                .toUpperCase() || "?"}
            </div>
            <h2 className="text-2xl font-bold">
              {form.fullName || "Your name"}
            </h2>
            <p className="mt-1 text-primary-dark">
              {form.targetRole || "Exploring roles"}
            </p>
            <p className="mt-4 text-sm text-ink-soft">
              {[form.experienceLevel, form.education]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="mt-5 border-t border-border pt-4 text-sm">
              {auth.currentUser?.email}
            </p>
          </div>
        </aside>
        <form
          className="panel p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={busy || profileError}>
            <h2 className="text-xl font-bold">Career preferences</h2>
            <div className="my-6 grid gap-5 sm:grid-cols-2">
              <label>
                Full name
                <input
                  required
                  maxLength={90}
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => patch({ fullName: e.target.value })}
                />
              </label>
              <label>
                Target role
                <input
                  placeholder="Video editor, software engineer…"
                  maxLength={120}
                  value={form.targetRole}
                  onChange={(e) => patch({ targetRole: e.target.value })}
                />
              </label>
              <label>
                Experience
                <select
                  value={form.experienceLevel}
                  onChange={(e) => patch({ experienceLevel: e.target.value })}
                >
                  <option value="">Choose a level</option>
                  {["Student", "Fresher", "Junior", "Mid Level", "Senior"].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Education
                <input
                  placeholder="B.Tech, CSE · 2027"
                  value={form.education}
                  maxLength={180}
                  onChange={(e) => patch({ education: e.target.value })}
                />
              </label>
            </div>
            <h2 className="text-xl font-bold">Your skills</h2>
            <p className="my-2 text-sm text-ink-soft">
              Press Enter or separate skills with commas. These help rank jobs
              when you haven’t uploaded a resume.
            </p>
            <div className="flex flex-wrap gap-2 py-2">
              {form.skills.map((s) => (
                <button
                  className="filter-chip inline-flex items-center gap-2"
                  aria-label={"Remove " + s}
                  aria-pressed="true"
                  type="button"
                  key={s}
                  onClick={() =>
                    patch({ skills: form.skills.filter((x) => x !== s) })
                  }
                >
                  {s}
                  <FiX />
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <label className="flex-1">
                <input
                  aria-label="Add skills"
                  placeholder="Python, Figma, Premiere Pro"
                  value={skill}
                  onChange={(e) => type(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      add(skill);
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className="filter-chip inline-flex items-center gap-2"
                onClick={() => add(skill)}
              >
                <FiPlus />
                Add
              </button>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-border pt-6">
              <button className="action">
                <FiCheck />
                {busy ? "Saving…" : "Save changes"}
              </button>
              <span className="text-sm" role="status">
                {message}
              </span>
            </div>
          </fieldset>
        </form>
      </div>
    </main>
  );
}
