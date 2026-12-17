import Brand from "./Brand";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-shell">
      <aside>
        <Brand />
        <div className="m-auto w-full max-w-lg">
          <h2>
            Practice today.
            <br />
            <em>Speak with confidence.</em>
          </h2>
          <p className="mt-5 max-w-sm leading-7 text-indigo-100">
            Get feedback on your answers and try follow-up questions tailored to
            your experience.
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
