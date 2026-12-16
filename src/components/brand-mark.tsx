export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#183C35" />
      <circle cx="20" cy="20" r="12.25" stroke="#D8B575" strokeWidth="1.5" />
      <path d="M15 11.5h11v2.8h-8v4.5h6.8v2.8H18v7.2h-3V11.5Z" fill="#FFF8EA" />
      <path d="M26.4 25.5h2.1v3.3h-2.1z" fill="#D8B575" />
    </svg>
  );
}
