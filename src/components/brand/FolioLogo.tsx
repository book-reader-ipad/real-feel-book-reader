export function FolioLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" fill="#155B51" />
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="8.5"
        stroke="rgba(247,245,240,0.22)"
        strokeWidth="0.9"
      />
      <path
        d="M20 12.2C17.2 10.2 12.8 9.8 9.2 10.8V28.4C12.8 27.3 17.2 27.7 20 29.8V12.2Z"
        fill="#F7F5F0"
      />
      <path
        d="M20 12.2C22.8 10.2 27.2 9.8 30.8 10.8V28.4C27.2 27.3 22.8 27.7 20 29.8V12.2Z"
        fill="#EDE3CC"
      />
      <path d="M24.4 9.6V17.4L26.2 15.9L28 17.4V9.6H24.4Z" fill="#C96F4B" />
    </svg>
  );
}
