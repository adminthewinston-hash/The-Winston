import React from 'react';

interface WinstonEmblemProps {
  className?: string;
  primaryColor?: string;
  accentColor?: string;
}

/**
 * Architectural winged arch emblem inspired by THE WINSTON facade logo reveal.
 */
export const WinstonEmblem: React.FC<WinstonEmblemProps> = ({
  className = 'h-7 w-7',
  primaryColor = '#FAF8F5',
  accentColor = '#E0B46C',
}) => {
  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top crown bar */}
      <line
        x1="18"
        y1="8"
        x2="46"
        y2="8"
        stroke={accentColor}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Wide horizon wing */}
      <line
        x1="4"
        y1="15"
        x2="60"
        y2="15"
        stroke={primaryColor}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Left curved archway */}
      <path
        d="M8 22H21.5C26.7467 22 30 25.5 30 31V42"
        stroke={primaryColor}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right curved archway */}
      <path
        d="M56 22H42.5C37.2533 22 34 25.5 34 31V42"
        stroke={primaryColor}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Center champagne gold spine */}
      <line
        x1="32"
        y1="25"
        x2="32"
        y2="42"
        stroke={accentColor}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
};
