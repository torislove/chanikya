import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** Dhyāna (ध्यान): 8-petal geometric lotus above calm horizon */
export function DhyanaLotusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 4c2.4 2.8 3.2 5.4 2.4 8.2C13.6 14 12.8 15 12 15s-1.6-1-2.4-2.8C8.8 9.4 9.6 6.8 12 4Z" />
      <path d="M6.2 7.2c2.5 1 4.1 3.1 4.6 6.2-2.4.4-4.5-.5-5.6-2.5-.6-1.2-.5-2.6 1-3.7Z" />
      <path d="M17.8 7.2c-2.5 1-4.1 3.1-4.6 6.2 2.4.4 4.5-.5 5.6-2.5.6-1.2.5-2.6-1-3.7Z" />
      <path d="M3.5 14.5c2.4-.5 4.4.3 5.8 2H14.7c1.4-1.7 3.4-2.5 5.8-2" />
      <path d="M4 19.5h16" />
    </svg>
  );
}

/** Artha (अर्थ): 4-point commercial discovery compass */
export function ArthaCompassIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

/** Gurukul (गुरुकुल): Open textbook & rising flame of knowledge */
export function GurukulBookIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 3.2c1.2 1.3 1.6 2.5 1 3.6-.5.8-1.5.8-2 0-.6-1.1-.2-2.3 1-3.6Z" />
      <path d="M2.8 8.5c3-.7 6.2.1 9.2 2.2 3-2.1 6.2-2.9 9.2-2.2v10c-3-.7-6.2.1-9.2 2.2-3-2.1-6.2-2.9-9.2-2.2v-10Z" />
      <path d="M12 10.7v10" />
    </svg>
  );
}

/** Kārya (कार्य): Drawn bow & arrow for skill, purpose & career */
export function KaryaBowIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M6.5 4.5C11.8 6.8 14.5 9.8 14.5 12s-2.7 5.2-8 7.5" />
      <path d="M6.5 4.5v15" />
      <path d="M4 12h16" />
      <path d="M17.2 9.2 20 12l-2.8 2.8" />
    </svg>
  );
}

/** Pratiṣṭhā / Showcase (प्रतिष्ठा): Hexagonal merit crest */
export function ShowcaseCrestIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <polygon points="12 2.8 19.8 7.3 19.8 16.7 12 21.2 4.2 16.7 4.2 7.3" />
      <path d="m8.8 12.2 2.2 2.2 4.4-4.6" />
    </svg>
  );
}

/** Kavacha (कवच): Layered Vajra protection shield */
export function KavachaShieldIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 3 4.5 6.2v5.4c0 4.8 3.2 8.2 7.5 9.4 4.3-1.2 7.5-4.6 7.5-9.4V6.2L12 3Z" />
      <path d="M12 7.5v8.2" />
      <path d="M8.8 11.4 12 8.5l3.2 2.9" />
    </svg>
  );
}

/** Buddhi (बुद्धि): Local AI constellation + intelligence spark */
export function BuddhiSparkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m12 3.2 1.8 4.9 4.9 1.8-4.9 1.8L12 16.6l-1.8-4.9-4.9-1.8 4.9-1.8L12 3.2Z" />
      <circle cx="18.2" cy="17.8" r="1.6" />
      <circle cx="5.8" cy="17.8" r="1.3" />
    </svg>
  );
}
