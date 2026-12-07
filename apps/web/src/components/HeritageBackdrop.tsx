import { useAppState } from "../context/AppStateContext";

/**
 * Quiet editorial backdrop adopting Viśvarūpa's serene manuscript parchment
 * and cosmic obsidian restraint (subtle hairline framing without noisy graphics).
 */
export function HeritageBackdrop() {
  const { resolvedTheme, compactMode } = useAppState();
  const isParchment = resolvedTheme === "parchment";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      style={{ opacity: compactMode ? 0.25 : 0.55 }}
    >
      <svg viewBox="0 0 1440 900" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="var(--accent)" strokeOpacity={isParchment ? "0.10" : "0.075"} strokeWidth="1">
          {isParchment ? (
            <>
              <rect x="24" y="24" width="1392" height="852" rx="4" />
              <rect x="34" y="34" width="1372" height="832" rx="2" strokeDasharray="6 6" />
            </>
          ) : (
            <>
              <circle cx="720" cy="360" r="360" strokeDasharray="4 10" />
              <circle cx="720" cy="360" r="520" strokeOpacity="0.045" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}
