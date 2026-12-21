import { useEffect, useRef } from "react";
import { FiDownload } from "react-icons/fi";

function Clip({ blob, index }: { blob: Blob; index: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    video.current!.src = url;
    link.current!.href = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  return (
    <div className="mt-4">
      <video
        ref={video}
        controls
        playsInline
        preload="metadata"
        aria-label={"Interview recording " + index}
        className="max-h-96 w-full rounded-xl bg-black"
      />
      <a
        className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-primary-dark"
        ref={link}
        download={
          "interview-" + index + (blob.type.includes("mp4") ? ".mp4" : ".webm")
        }
      >
        <FiDownload />
        Download clip {index}
      </a>
    </div>
  );
}
export default function Recordings({ clips }: { clips: Blob[] }) {
  if (!clips.length) return null;
  return (
    <section className="panel mb-4 p-6">
      <h2 className="text-xl font-bold">Watch your answers</h2>
      <p className="mt-2 text-sm text-ink-soft">
        Only available in this tab. Download your clips before leaving or
        starting another interview.
      </p>
      {clips.map((clip, i) => (
        <Clip key={i} blob={clip} index={i + 1} />
      ))}
    </section>
  );
}
