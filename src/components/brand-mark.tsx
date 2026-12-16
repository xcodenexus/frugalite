export function BrandMark({ size = 34, variant = "default" }: { size?: number; variant?: "default" | "inverse" }) {
  const inverse = variant === "inverse";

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
      {!inverse && <rect x="1" y="1" width="38" height="38" rx="12" fill="#A53B0B" />}
      <path d="M13 10.5h15v4H17.5v5H26v4h-8.5v6H13v-19Z" fill="#FFF8F2" />
      <path d="M27 26h4v3.5h-4z" fill="#F2C7A9" />
    </svg>
  );
}
