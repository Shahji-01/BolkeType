import { memo } from 'react';
// A stable waveform avoids creating new random shapes on each microphone tick.
export const Signal = memo(function Signal({ level, active }: { level: number; active: boolean }) {
  return (
    <div className="signal" aria-hidden="true">
      {Array.from({ length: 65 }, (_, i) => {
        const x = i / 64;
        const amplitude =
          Math.sin(Math.PI * x) ** 1.6 *
          (0.2 + 0.52 * Math.cos(i * 0.29) ** 4 + 0.28 * Math.sin(i * 1.2) ** 2);
        return (
          <i
            key={i}
            style={{
              height: 4 + amplitude * (active ? 22 + Math.sqrt(level) * 113 : 100) + '%',
              animationDelay: -i * 0.09 + 's',
            }}
          />
        );
      })}
    </div>
  );
});
