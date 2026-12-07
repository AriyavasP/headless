type IconProps = { className?: string };

export function MenuIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function UserIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
    </svg>
  );
}

export function HeartIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.500-8 11-8 11z" />
    </svg>
  );
}

export function BagIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 8h14l-1 12H6L5 8z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function PrevIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function NextIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function FacebookIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.5 21v-8h2.7l.5-3.2h-3.2V7.800c0-.9.4-1.600 1.700-1.600h1.600V3.400C16.500 3.300 15.600 3.200 14.600 3.200c-2.500 0-4.200 1.500-4.200 4.300v2.300H7.700V13h2.700v8h3.100z" />
    </svg>
  );
}

export function LineIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 3C6.500 3 2 6.600 2 11c0 3.900 3.500 7.200 8.200 7.900.3.100.8.200.9.500.1.300.1.700 0 1l-.1.900c0 .3-.2 1 .9.500s5.800-3.400 7.900-5.800C21.200 14.500 22 12.800 22 11c0-4.400-4.500-8-10-8zM8.500 13.200H6.300a.4.4 0 0 1-.4-.4V9.200c0-.2.2-.4.400-.4s.4.200.4.400v3.200h1.800c.2 0 .4.200.4.400s-.2.400-.4.400zm1.900-.4c0 .2-.2.400-.4.400s-.4-.2-.4-.4V9.200c0-.2.2-.4.400-.4s.4.200.4.400v3.600zm4.500 0c0 .2-.1.300-.3.400h-.1c-.1 0-.2-.1-.3-.2l-1.800-2.400v2.200c0 .2-.2.400-.4.400s-.4-.2-.4-.4V9.200c0-.2.100-.3.300-.4h.1c.1 0 .2.100.3.200l1.800 2.400V9.200c0-.2.200-.4.400-.4s.4.200.4.400v3.600zm2.800-2.300c.2 0 .4.200.4.400s-.2.400-.4.400h-1.400v.9h1.400c.2 0 .4.200.4.400s-.2.400-.4.400h-1.800a.4.400 0 0 1-.4-.4V9.200c0-.2.200-.4.400-.4h1.800c.2 0 .4.200.4.400s-.2.400-.4.400h-1.400v.9h1.400z" />
    </svg>
  );
}

export function PlusIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
    </svg>
  );
}

export function AlertIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.500v.5" />
    </svg>
  );
}

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.500 6.500h.01" />
    </svg>
  );
}

export function TiktokIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M16.600 5.800A4.300 4.300 0 0 1 15.500 2h-3.100v13.100a2.600 2.600 0 1 1-2.600-2.600c.3 0 .5 0 .8.100V9.400a5.800 5.800 0 1 0 4.900 5.700V9a7.400 7.400 0 0 0 4.300 1.400V7.300a4.300 4.300 0 0 1-3.200-1.500z" />
    </svg>
  );
}

export function SendIcon({ className }: IconProps) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M21.500 2.500 2.300 10.300c-.8.300-.8 1.400 0 1.700l4.900 1.800 1.800 5.900c.2.700 1.100.9 1.600.4l2.600-2.700 4.600 3.400c.6.400 1.400.1 1.600-.6l3-16.100c.1-.8-.7-1.400-1.400-1.100zM9.600 13.600l9.100-6.800-7.100 8.200-.4 3z" />
    </svg>
  );
}
