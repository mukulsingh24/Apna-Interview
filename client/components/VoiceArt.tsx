export default function VoiceArt() {
  return (
    <div className="sound-art" aria-hidden="true">
      <div className="sphere">
        {[13, 27, 49, 33, 60, 39, 22, 12].map((v, i) => (
          <i
            key={i}
            style={{ height: v + "%", animationDelay: -i * 0.23 + "s" }}
          />
        ))}
      </div>
    </div>
  );
}
