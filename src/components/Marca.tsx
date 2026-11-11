/** Símbolo de la Bitácora: una «B» de dos páginas de registro y el punto ámbar de «te toca decidir». */
export function Simbolo({ size = 34, id = "bm" }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#00B4FF" />
          <stop offset=".55" stopColor="#3D5AFE" />
          <stop offset="1" stopColor="#A020F0" />
        </linearGradient>
      </defs>
      <rect width="34" height="34" rx="9" fill={`url(#${id})`} />
      <path d="M11 9h8.5a4 4 0 0 1 0 8H11zM11 17h9.5a4 4 0 0 1 0 8H11z" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="24.5" cy="9.5" r="2.2" fill="#F2B53A" />
    </svg>
  );
}

export function Marca({ size = 34 }: { size?: number }) {
  return (
    <span className="marca">
      <Simbolo size={size} />
      <span className="marca-txt">
        <b>Bitácora</b>
        <small>by IATALENTHUB</small>
      </span>
    </span>
  );
}
