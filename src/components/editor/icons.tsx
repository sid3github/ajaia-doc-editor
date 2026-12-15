import type { SVGProps } from "react";

/** Small inline stroke icons (16px, currentColor). Decorative: labels live on the buttons. */
function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function BoldIcon() {
  return (
    <Icon strokeWidth="1.9">
      <path d="M4.5 2.75h4.25a2.6 2.6 0 0 1 0 5.2H4.5zM4.5 7.95h5a2.65 2.65 0 0 1 0 5.3h-5z" />
    </Icon>
  );
}

export function ItalicIcon() {
  return (
    <Icon>
      <path d="M6.5 2.75h6M3.5 13.25h6M9.75 2.75 6.25 13.25" />
    </Icon>
  );
}

export function UnderlineIcon() {
  return (
    <Icon>
      <path d="M4.25 2.5v5a3.75 3.75 0 0 0 7.5 0v-5M3.25 13.75h9.5" />
    </Icon>
  );
}

export function BulletListIcon() {
  return (
    <Icon>
      <path d="M6.25 4h7M6.25 8h7M6.25 12h7" />
      <circle cx="3" cy="4" r=".9" fill="currentColor" stroke="none" />
      <circle cx="3" cy="8" r=".9" fill="currentColor" stroke="none" />
      <circle cx="3" cy="12" r=".9" fill="currentColor" stroke="none" />
    </Icon>
  );
}

export function OrderedListIcon() {
  return (
    <Icon>
      <path d="M6.75 4h6.5M6.75 8h6.5M6.75 12h6.5" />
      <path d="M2.5 2.75h.85V5.6M2.4 5.6h1.9" strokeWidth="1.1" />
      <path d="M2.45 9.1c.1-.55.5-.85 1-.85.55 0 .95.35.95.85 0 .7-1.95 1.4-1.95 2.4h2" strokeWidth="1.1" />
    </Icon>
  );
}

export function UndoIcon() {
  return (
    <Icon>
      <path d="M5.5 3.5 2.75 6.25 5.5 9" />
      <path d="M3 6.25h6.25a3.75 3.75 0 0 1 0 7.5H6.5" />
    </Icon>
  );
}

export function RedoIcon() {
  return (
    <Icon>
      <path d="M10.5 3.5l2.75 2.75L10.5 9" />
      <path d="M13 6.25H6.75a3.75 3.75 0 0 0 0 7.5H9.5" />
    </Icon>
  );
}

export function ChevronDownIcon() {
  return (
    <Icon width="12" height="12">
      <path d="m4.5 6.25 3.5 3.5 3.5-3.5" />
    </Icon>
  );
}

export function ArrowLeftIcon() {
  return (
    <Icon>
      <path d="M12.75 8H3.5M7.25 4.25 3.5 8l3.75 3.75" />
    </Icon>
  );
}

export function EyeIcon() {
  return (
    <Icon>
      <path d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8z" />
      <circle cx="8" cy="8" r="1.9" />
    </Icon>
  );
}

export function AlertIcon() {
  return (
    <Icon>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.9v3.4M8 10.9v.1" />
    </Icon>
  );
}
