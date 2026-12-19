import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Info } from "lucide-react";
import type { ReactNode } from "react";
export function BrandMark() {
  return (
    <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M26 5H8v26h18" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M4 13h16c5 0 5-6 1-6M4 20h25c5 0 5-7 1-7M13 26h10c4 0 5 5 1 5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Label({ children }: { children: ReactNode }) {
  return <span className="eyebrow">{children}</span>;
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="notice">
      <Info size={14} />
      <span>{children}</span>
    </div>
  );
}
export function Numeric({ value }: { value: number | string }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      key={value}
      initial={reduced ? false : { opacity: 0.4, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      {value}
    </motion.span>
  );
}
export function SectionHeading({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <Label>{eyebrow}</Label>}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
export function TextLink({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="text-link" onClick={onClick}>
      {children}
      <ArrowUpRight size={14} />
    </button>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-dash">—</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
