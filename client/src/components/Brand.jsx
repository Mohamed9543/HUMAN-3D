import { Link } from 'react-router';

export function Brand({ className = '' }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2 font-semibold tracking-wide [font-stretch:115%] ${className}`} aria-label="HUMAN 3D, home">
      <img src="/favicon.svg" alt="" width="26" height="26" />
      <span>HUMAN <span className="text-primary">3D</span></span>
    </Link>
  );
}
