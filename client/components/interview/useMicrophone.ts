import { useEffect, useState } from "react";

// Recording, voice activity and backup transcription all use this input.
// The browser recognizer has its own lifecycle and cannot mute this track.
export function useMicrophone(muted: boolean) {
  const [stream, setStream] = useState<MediaStream>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let disposed = false;
    let input: MediaStream | undefined;
    const release = () => {
      disposed = true;
      input?.getTracks().forEach((track) => track.stop());
    };
    async function open() {
      try {
        input = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (disposed) return release();
        input.getAudioTracks()[0].onended = () => {
          if (disposed) return;
          setStream(undefined);
          setError("Microphone disconnected. Reconnect it and try again.");
        };
        setStream(input);
      } catch {
        if (!disposed)
          setError(
            "Allow microphone access in your browser and check your input device.",
          );
      }
    }
    void open();
    window.addEventListener("pagehide", release);
    return () => {
      window.removeEventListener("pagehide", release);
      release();
    };
  }, [attempt]);
  useEffect(() => {
    stream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }, [muted, stream]);
  return {
    stream,
    error,
    retry: () => {
      setError("");
      retry((n) => n + 1);
    },
  };
}
