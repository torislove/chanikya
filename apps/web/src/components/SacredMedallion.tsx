import type { SearchScope } from "../types";
import { MedallionIcon } from "./MedallionIcon";

interface SacredMedallionProps {
  scope: SearchScope;
  size?: number;
  active?: boolean;
  className?: string;
}

export function SacredMedallion({ scope, size = 28, active = false, className = "" }: SacredMedallionProps) {
  return <MedallionIcon scope={scope} size={size} active={active} className={className} />;
}
