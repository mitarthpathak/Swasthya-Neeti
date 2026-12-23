export function BrandLogo({ className }: { className: string }) {
  return (
    <span aria-hidden className={`brand-logo ${className}`}>
      <img alt="" className="chatpage-avatar-image" src="/run-neeti-mark-small.png" />
    </span>
  );
}
