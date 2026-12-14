import Brand from "./Brand";
import VoiceArt from "./VoiceArt";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-shell">
      <aside>
        <Brand />
        <div className="m-auto w-full max-w-lg">
          <VoiceArt />
          <h2>
            Practice today.
            <br />
            <em>Speak with confidence.</em>
          </h2>
          <p className="mt-5 max-w-sm leading-7 text-indigo-100">
            Practice with Orbit, your AI interviewer. Each answer shapes the
            next question.
          </p>
        </div>
      </aside>
      <section>
        <div className="mb-10 lg:hidden">
          <Brand />
        </div>
        {children}
      </section>
    </main>
  );
}
