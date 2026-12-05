export function BrandShieldLogo({
  className = "h-8 w-8",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M18 3L5.5 7.8V16.6C5.5 24.4 10.8 30.8 18 33C25.2 30.8 30.5 24.4 30.5 16.6V7.8L18 3Z"
        fill="#5B3765"
        stroke="#BA88AE"
        strokeWidth="1.2"
      />
      <path
        d="M18 5.6V30.3C23.7 28.3 27.9 22.9 27.9 16.5V9.5L18 5.6Z"
        fill="#9E6899"
        fillOpacity="0.45"
      />
      <path
        d="M18 9.2L10.8 12V16.7C10.8 21.6 13.8 25.7 18 27.3C22.2 25.7 25.2 21.6 25.2 16.7V12L18 9.2Z"
        stroke="#F3CCDE"
        strokeWidth="1.5"
      />
      <circle cx="18" cy="17.5" r="2.6" fill="#F3CCDE" />
    </svg>
  );
}
