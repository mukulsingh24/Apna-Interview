import { useEffect, useRef, useState } from "react";
import { FiMaximize, FiVideoOff } from "react-icons/fi";
import type { FaceDetector } from "@mediapipe/tasks-vision";
import { createFaceCheck, type FaceState } from "./facePresence";

export default function Camera({
  onFaceChange,
  onClip,
  muted = false,
  microphone,
}: {
  onFaceChange: (state: FaceState) => void;
  onClip?: (blob: Blob) => void;
  muted?: boolean;
  microphone?: MediaStream;
}) {
  const [recording, setRecording] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("Waiting for camera permission");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const video = videoRef.current!;
    const frame = frameRef.current!;
    let stream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    let detector: FaceDetector | undefined;
    let timer: number | undefined;
    let startup: number | undefined;
    let disposed = false;
    let lastFrame = -1;
    let lastUpdate = performance.now();
    let check = createFaceCheck(Boolean(onClip));

    function report(state: FaceState) {
      onFaceChange(state);
      if (state !== "visible") frame.hidden = true;
      if (!recorder || recorder.state === "inactive") return;
      if (state === "visible" && recorder.state === "paused") {
        recorder.resume();
        setRecording("Recording");
      } else if (state !== "visible" && recorder.state === "recording") {
        recorder.pause();
        setRecording("Recording paused");
      }
    }

    function invalidate() {
      check = createFaceCheck(Boolean(onClip));
      report("missing");
    }

    function visibilityChanged() {
      lastUpdate = performance.now();
      invalidate();
    }

    function release() {
      if (disposed) return;
      disposed = true;
      window.clearTimeout(startup);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visibilityChanged);
      frame.hidden = true;
      onFaceChange("checking");
      if (recorder && recorder.state !== "inactive") recorder.stop();
      stream?.getVideoTracks().forEach((track) => track.stop());
      video.srcObject = null;
      detector?.close();
      detector = undefined;
    }

    function fail(message: string) {
      if (disposed) return;
      release();
      onFaceChange("unavailable");
      setError(message);
    }

    function detect() {
      if (disposed || !detector || document.hidden) return;
      const now = performance.now();
      if (
        video.readyState < 2 ||
        video.paused ||
        lastFrame === video.currentTime ||
        !video.clientWidth ||
        !video.clientHeight ||
        stream?.getVideoTracks()[0]?.muted
      ) {
        if (now - lastUpdate > 1000) {
          invalidate();
          setStatus("Waiting for live video");
        }
        if (now - lastUpdate > 10000)
          fail("Camera preview stopped. Retry the camera.");
        return;
      }
      lastUpdate = now;
      lastFrame = video.currentTime;
      const {
        videoWidth: w,
        videoHeight: h,
        clientWidth,
        clientHeight,
      } = video;
      try {
        const box = detector.detectForVideo(video, now).detections[0]
          ?.boundingBox;
        if (!box) {
          report(check(false, now));
          frame.hidden = true;
          setStatus("Move into view");
          return;
        }
        // Both layers mirror together. Account for the crop from object-fit: cover.
        const scale = Math.max(clientWidth / w, clientHeight / h);
        const x = (clientWidth - w * scale) / 2 + box.originX * scale;
        const y = (clientHeight - h * scale) / 2 + box.originY * scale;
        const width = box.width * scale;
        const height = box.height * scale;
        const inView =
          x + width / 2 >= 0 &&
          x + width / 2 <= clientWidth &&
          y + height / 2 >= 0 &&
          y + height / 2 <= clientHeight;
        const state = check(inView, now);
        report(state);
        frame.hidden = !inView;
        frame.style.transform = `translate(${x}px, ${y}px)`;
        frame.style.width = width + "px";
        frame.style.height = height + "px";
        setStatus(
          !inView
            ? "Move toward the centre"
            : state === "visible"
              ? "Face in frame"
              : "Hold still",
        );
      } catch {
        fail("Face detection stopped. Please retry.");
      }
    }

    async function start() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (disposed) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        const track = media.getVideoTracks()[0];
        track.onended = () =>
          fail("Camera disconnected. Check your connection and retry.");
        track.onmute = () => {
          if (!disposed) invalidate();
        };
        video.srcObject = stream;
        await video.play();
      } catch (cause) {
        if (disposed) return;
        fail(
          cause instanceof DOMException && cause.name === "NotAllowedError"
            ? "Allow camera access in site settings and retry."
            : "Camera unavailable. Check your device and retry.",
        );
        return;
      }
      if (disposed) return;
      if (onClip && microphone) {
        try {
          const chunks: Blob[] = [];
          let size = 0;
          const capture = new MediaRecorder(
            new MediaStream([
              ...stream.getVideoTracks(),
              ...microphone.getAudioTracks(),
            ]),
            {
              videoBitsPerSecond: 800000,
            },
          );
          recorder = capture;
          capture.ondataavailable = (event) => {
            if (!event.data.size) return;
            chunks.push(event.data);
            size += event.data.size;
            if (size >= 100_000_000 && capture.state !== "inactive") {
              capture.stop();
              setRecording("Recording limit reached · 100 MB");
            }
          };
          capture.onerror = () => {
            if (!disposed) setRecording("Recording interrupted");
          };
          capture.onstop = () => {
            if (chunks.length)
              onClip(
                new Blob(chunks, { type: chunks[0].type || capture.mimeType }),
              );
          };
          capture.start(2000);
          capture.pause();
          setRecording("Recording paused");
        } catch {
          setRecording("Recording unavailable");
        }
      }
      setStatus("Starting face tracking");
      startup = window.setTimeout(
        () => fail("Face detection took too long. Please retry."),
        20000,
      );
      try {
        const { FaceDetector, FilesetResolver } =
          await import("@mediapipe/tasks-vision");
        const files = await FilesetResolver.forVisionTasks("/vision");
        if (disposed) return;
        const model = await FaceDetector.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/blaze_face_short_range.tflite" },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.55,
        });
        if (disposed) return model.close();
        detector = model;
        window.clearTimeout(startup);
        lastUpdate = performance.now();
        timer = window.setInterval(detect, 100);
      } catch {
        fail("Face detection unavailable. Check your connection and retry.");
      }
    }

    document.addEventListener("visibilitychange", visibilityChanged);
    void start();
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [onClip, microphone, attempt, onFaceChange]);

  return (
    <>
      <div className="absolute inset-0 -scale-x-100">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Your camera preview"
          className="h-full w-full object-cover"
        />
        <div
          ref={frameRef}
          hidden
          className="absolute left-0 top-0 transition-[transform,width,height] duration-100"
        >
          {[
            "left-0 top-0 rounded-tl-lg border-l-2 border-t-2",
            "right-0 top-0 rounded-tr-lg border-r-2 border-t-2",
            "bottom-0 left-0 rounded-bl-lg border-b-2 border-l-2",
            "bottom-0 right-0 rounded-br-lg border-b-2 border-r-2",
          ].map((position) => (
            <span
              key={position}
              className={`absolute h-5 w-5 border-[#70ffdf] drop-shadow ${position}`}
            />
          ))}
        </div>
      </div>
      {recording && !error && (
        <span
          role="status"
          className="absolute bottom-3 left-3 rounded-full bg-slate-950/80 px-3 py-2 text-xs font-bold text-white"
        >
          {recording === "Recording" && (
            <span className="mr-2 inline-block size-2 rounded-full bg-red-400" />
          )}
          {recording}
          {recording === "Recording" && muted && " · Audio muted"}
        </span>
      )}
      {error ? (
        <div
          role="alert"
          className="relative max-w-xs px-5 text-center text-sm leading-6"
        >
          <FiVideoOff className="mx-auto mb-3" size={28} />
          {error}
          <button
            className="mx-auto mt-2 block underline"
            onClick={() => {
              setError("");
              onFaceChange("checking");
              setRecording("");
              setStatus("Waiting for camera permission");
              retry((n) => n + 1);
            }}
          >
            Retry camera
          </button>
        </div>
      ) : (
        <span className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-slate-950/70 px-3 py-2 text-xs font-semibold text-white">
          <FiMaximize className="text-teal-200" />
          {status}
        </span>
      )}
    </>
  );
}
