import { useId } from "react";
import { purchasePinLayout } from "../../lib/purchasePins";

/** Red enamel pins. All needles in a purchase cluster share the same geographic
 * anchor (33,44) in the 66 × 48 SVG. Only the heads spread for legibility. */
export default function PurchasePin({ count }: { count: number }) {
  const id = useId(),
    { offsets, label } = purchasePinLayout(count);
  if (!offsets.length) return null;
  return (
    <span className="purchase-pin-art" aria-hidden="true">
      <svg viewBox="0 0 66 48" width="66" height="48" focusable="false">
        <defs>
          <radialGradient id={`${id}-head`} cx="30%" cy="22%" r="82%">
            <stop stopColor="#ffc4c4" />
            <stop offset=".25" stopColor="#ff5252" />
            <stop offset=".62" stopColor="#d41424" />
            <stop offset="1" stopColor="#790a15" />
          </radialGradient>
          <linearGradient id={`${id}-stem`}>
            <stop stopColor="#727780" />
            <stop offset=".45" stopColor="#f2f4f7" />
            <stop offset="1" stopColor="#858b94" />
          </linearGradient>
        </defs>
        <ellipse cx="33" cy="44" rx="5" ry="1.8" fill="#18110c" opacity=".55" />
        {offsets.map((offset, i) => {
          const lift = offsets.length === 3 && i === 1 ? -4 : 0;
          return (
            <g key={offset} transform={`translate(${33 + offset} ${lift})`}>
              <path
                data-pin-needle="true"
                d={`M-3 24 L3 24 L${-offset} ${44 - lift} Z`}
                fill={`url(#${id}-stem)`}
                stroke="#777d86"
                strokeWidth=".55"
                strokeLinejoin="round"
              />
              <path
                d="M0 32 C-3 27 -11 22 -11 14 A11 11 0 1 1 11 14 C11 22 3 27 0 32Z"
                fill={`url(#${id}-head)`}
                stroke="#850c19"
                strokeWidth=".8"
              />
              <ellipse
                cx="-3.6" cy="9.5" rx="4.2" ry="2.6" fill="#fff0f0"
                opacity=".66" transform="rotate(-28 -3.6 9.5)"
              />
              <circle cx="0" cy="14" r="3" fill="#790a15" opacity=".55" />
              <circle cx="0" cy="13.4" r="2.15" fill="#ff7b82" />
            </g>
          );
        })}
      </svg>
      {label && <span className="purchase-pin-count">{label}</span>}
    </span>
  );
}
