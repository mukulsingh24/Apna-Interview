import { useState } from "react";
import { auth } from "@/app/firebase/firebase";

export type Listing = {
  title: string;
  company: string;
  location: string;
  source: string;
  apply: string;
};
export type Application = Listing & {
  id: number;
  openedAt: string;
  appliedAt: string | null;
};

// Older feed responses used a question mark between locations.
export function formatLocation(location: string) {
  return location.replace(/\s+[?·]\s+/g, ", ");
}

async function saveApplication(
  path: string,
  method: string,
  body: object,
): Promise<Application> {
  const token = await auth.currentUser?.getIdToken();
  const response = await fetch(
    process.env.NEXT_PUBLIC_API_URL + "/api/job-match/applications" + path,
    {
      method,
      keepalive: true,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) throw new Error("Could not save application.");
  return (await response.json()).application;
}

export function recordOpening({
  title,
  company,
  source,
  apply,
  location,
}: Listing) {
  return saveApplication("", "POST", {
    title,
    company,
    source,
    apply,
    location,
  });
}

export function ApplicationStatus({
  item,
  onChange,
}: {
  item: Application;
  onChange: (item: Application) => void;
}) {
  const [status, setStatus] = useState<"saving" | "failed" | null>(null);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span
        className={
          item.appliedAt ? "font-semibold text-emerald-700" : "text-slate-600"
        }
      >
        {item.appliedAt
          ? "Applied on external site"
          : "Opened on external site"}
      </span>
      <button
        className="font-bold text-primary-dark underline underline-offset-2"
        disabled={status === "saving"}
        onClick={async () => {
          setStatus("saving");
          try {
            onChange(
              await saveApplication("/" + item.id, "PATCH", {
                applied: !item.appliedAt,
              }),
            );
            setStatus(null);
          } catch {
            setStatus("failed");
          }
        }}
      >
        {status === "saving"
          ? "Saving…"
          : item.appliedAt
            ? "Undo"
            : "Mark as applied"}
      </button>
      {status === "failed" && (
        <span role="alert">Couldn’t save. Try again.</span>
      )}
    </div>
  );
}
