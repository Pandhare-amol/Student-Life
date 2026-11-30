import { CharacterId } from '../game/types';

interface Props {
  character?: CharacterId;
  size?: number;
  lowEnergy?: boolean;
  dead?: boolean;
}

export function StudentPortrait({
  character = 'aarav',
  size = 40,
  lowEnergy = false,
  dead = false,
}: Props) {
  const isMeera = character === 'meera';
  const isRohan = character === 'rohan';

  const skinColor = isMeera ? '#e0a986' : isRohan ? '#d79a72' : '#ecc19f';
  const skinShade = isMeera ? '#c78a65' : isRohan ? '#bd7e58' : '#d2a17d';
  const irisColor = isMeera ? '#5c4028' : isRohan ? '#362418' : '#4a3222';
  const outline = '#231b17';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Background Coin Plate */}
      <circle
        cx="24"
        cy="24"
        r="22"
        fill={isMeera ? '#eef6f8' : isRohan ? '#e8ecef' : '#f4efe8'}
        stroke="#141414"
        strokeWidth="2.8"
      />

      {/* Meera Back Hair Curtain */}
      {isMeera && (
        <path
          d="M11 21C10 31 11.5 39 14.5 42H34.5C37.2 38.5 38.5 30 37 20Z"
          fill="#1f1815"
          stroke={outline}
          strokeWidth="2"
        />
      )}

      {/* Shoulders & Grounded Campus Outfit per Character */}
      {isMeera ? (
        <>
          <path d="M9.5 44C12 34.5 36 34.5 38.5 44" fill="#6b3a47" stroke={outline} strokeWidth="2.3" />
          <path d="M19 36.2L24 41.5L29 36.2" fill="#f8fafc" stroke={outline} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M16 36.5L29 44" stroke="#00e5ff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M16 36.5L29 44" stroke={outline} strokeWidth="1.1" strokeLinecap="round" />
        </>
      ) : isRohan ? (
        <>
          <path d="M9 44C11.5 34 36.5 34 39 44" fill="#1f3b4d" stroke={outline} strokeWidth="2.3" />
          <path d="M17.5 35.5L24 41L30.5 35.5" fill="#f8fafc" stroke={outline} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M24 39V44" stroke="#00e5ff" strokeWidth="2.2" />
        </>
      ) : (
        <>
          <path d="M9 44C11.5 34.5 36.5 34.5 39 44" fill="#4b5563" stroke={outline} strokeWidth="2.3" />
          <path d="M16 36.2L17.5 44M32 36.2L30.5 44" stroke="#64748b" strokeWidth="3.1" strokeLinecap="round" />
          <path d="M16 36.2L17.5 44M32 36.2L30.5 44" stroke={outline} strokeWidth="1.2" strokeLinecap="round" />
          <path d="M21.5 37.5V42.5M26.5 37.5V42.5" stroke="#fafafa" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}

      {/* Left Ear */}
      <ellipse cx="11.8" cy="24" rx="2.4" ry="3.4" fill={skinColor} stroke={outline} strokeWidth="1.9" />
      <path d="M11.2 22.9C12.2 23.4 12.2 24.8 11.4 25.1" stroke={outline} strokeWidth="1.2" strokeLinecap="round" />

      {/* Head Base + Subtle Jaw Shadow + Warm Cheek */}
      <ellipse cx="24.5" cy="23.2" rx="12" ry="12.5" fill={skinColor} stroke={outline} strokeWidth="2.3" />
      <path
        d="M14.5 28.5C17 33.8 29.5 35.2 34.5 28.5C31.5 32.5 18.5 32.8 14.5 28.5Z"
        fill={skinShade}
      />
      <ellipse cx="18.2" cy="26.2" rx="2.3" ry="1.3" fill="rgba(218, 108, 92, 0.22)" />
      <ellipse cx="30.8" cy="26.2" rx="2.3" ry="1.3" fill="rgba(218, 108, 92, 0.22)" />

      {/* Character-Specific Natural Hair & Headgear */}
      {isMeera ? (
        <>
          <path
            d="M12.2 21C11.5 11.2 19 8.2 25 8.5C31.5 8.8 37.2 12.5 36.5 21C32.5 16 28 14.2 24 14.8C19.5 15.5 15.5 17 12.2 21Z"
            fill="#1f1815"
          />
          <path d="M16 12.5Q24 9.5 32 12.5" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" strokeLinecap="round" />
          <rect
            x="14.5"
            y="13.5"
            width="5.6"
            height="2.4"
            rx="1.2"
            transform="rotate(-22 14.5 13.5)"
            fill="#00e5ff"
            stroke={outline}
            strokeWidth="1.1"
          />
        </>
      ) : isRohan ? (
        <>
          <path
            d="M12.4 19.5C11.2 11 16 7.5 21 8.5L23.5 4.8L27.2 8.2L32.8 5.8L31.8 10.2C36 11.8 37.4 15.6 36.5 19.8C32 16 17 16 12.4 19.5Z"
            fill="#1a1817"
          />
          <path
            d="M12.2 16.5Q24.5 13.2 36.8 16.5L36.5 19.6Q24.5 16.5 12.5 19.6Z"
            fill="#00e5ff"
            stroke={outline}
            strokeWidth="1.5"
          />
          <path d="M12.2 17.5L7.5 15.5L9.2 19.5Z" fill="#00e5ff" stroke={outline} strokeWidth="1.2" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <path
            d="M12.2 20.5C11.4 10.6 18.8 7.5 23.6 9.2L26.2 6.2L29.2 9.4L32.8 7.6C36.6 10.2 37.2 15.8 36.4 20.6C32.8 15.8 29.2 17.6 26.8 15.5C24.8 17.8 22.2 15.4 19.6 17.2C17.2 15.6 14.5 17.6 12.2 20.5Z"
            fill="#1b1715"
          />
          <path d="M16.5 12Q24.5 9.2 32.5 12" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" strokeLinecap="round" />
        </>
      )}

      {/* Eyebrows */}
      {!dead && (
        <g stroke={outline} strokeWidth="1.65" strokeLinecap="round">
          {lowEnergy ? (
            <>
              <path d="M16.6 17.8 Q19.2 16.7 21.8 15.9" />
              <path d="M27.4 15.9 Q30.0 16.7 32.6 17.8" />
            </>
          ) : isRohan ? (
            <>
              <path d="M16.6 15.8 L22.0 17.4" />
              <path d="M27.2 17.4 L32.6 15.8" />
            </>
          ) : (
            <>
              <path d="M16.8 16.4 Q19.4 15.2 22.0 16.2" />
              <path d="M27.2 16.2 Q29.8 15.2 32.4 16.4" />
            </>
          )}
        </g>
      )}

      {/* Spaced Real-World Human Eyes (Iris + Pupil + Eyelid Crease) */}
      {dead ? (
        <g stroke={outline} strokeWidth="2.1" strokeLinecap="round">
          <line x1="17.2" y1="19.2" x2="21.8" y2="23.8" />
          <line x1="21.8" y1="19.2" x2="17.2" y2="23.8" />
          <line x1="27.2" y1="19.2" x2="31.8" y2="23.8" />
          <line x1="31.8" y1="19.2" x2="27.2" y2="23.8" />
        </g>
      ) : (
        <>
          <ellipse cx="19.6" cy="21.6" rx="2.9" ry="3.2" fill="#ffffff" stroke={outline} strokeWidth="1.5" />
          <ellipse cx="29.4" cy="21.6" rx="2.9" ry="3.2" fill="#ffffff" stroke={outline} strokeWidth="1.5" />
          <circle cx="20.0" cy="21.7" r="1.75" fill={irisColor} />
          <circle cx="29.2" cy="21.7" r="1.75" fill={irisColor} />
          <circle cx="20.0" cy="21.7" r="0.95" fill="#111111" />
          <circle cx="29.2" cy="21.7" r="0.95" fill="#111111" />
          <circle cx="20.5" cy="21.0" r="0.52" fill="#ffffff" />
          <circle cx="29.7" cy="21.0" r="0.52" fill="#ffffff" />
          <path d="M17.0 19.3 Q19.6 18.0 22.2 19.3" stroke="rgba(35,27,23,0.65)" strokeWidth="1.0" strokeLinecap="round" />
          <path d="M26.8 19.3 Q29.4 18.0 32.0 19.3" stroke="rgba(35,27,23,0.65)" strokeWidth="1.0" strokeLinecap="round" />
          {lowEnergy && (
            <>
              <rect x="16.2" y="16.6" width="16.8" height="3.8" fill={skinColor} />
              <path d="M16.6 20.1L22.6 20.8M26.6 20.8L32.4 20.1" stroke={outline} strokeWidth="1.4" strokeLinecap="round" />
            </>
          )}
        </>
      )}

      {/* Meera's Scholar Glasses */}
      {isMeera && (
        <g stroke={outline} strokeWidth="1.4">
          <circle cx="19.6" cy="21.7" r="4.3" fill="rgba(0, 229, 255, 0.08)" />
          <circle cx="29.4" cy="21.7" r="4.3" fill="rgba(0, 229, 255, 0.08)" />
          <line x1="23.9" y1="21.3" x2="25.1" y2="21.3" />
          <line x1="14.2" y1="20.4" x2="15.5" y2="21.2" />
          <line x1="17.6" y1="19.5" x2="19.1" y2="21.1" stroke="#ffffff" strokeWidth="1.0" strokeLinecap="round" />
          <line x1="27.4" y1="19.5" x2="28.9" y2="21.1" stroke="#ffffff" strokeWidth="1.0" strokeLinecap="round" />
        </g>
      )}

      {/* Natural Nose Bridge */}
      <path d="M24.6 22.4 Q26.0 25.0 24.8 26.3 Q23.8 26.7 23.2 26.1" stroke={outline} strokeWidth="1.4" strokeLinecap="round" fill="none" />

      {/* Mouth */}
      {dead ? (
        <path
          d="M18 31.4 Q20.2 29 22.3 31.4 T26.6 31.4 T30.8 31.4"
          stroke={outline}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : lowEnergy ? (
        <>
          <ellipse cx="24.6" cy="30.5" rx="3.2" ry="1.8" fill="#1f1210" />
          <path d="M23.6 31.1 Q27.5 31.1 27.8 34.4 A1.5 1.5 0 0 1 24.8 34.6 Q23.8 33.2 23.6 31.1 Z" fill="#d97770" stroke={outline} strokeWidth="1.2" />
        </>
      ) : isRohan ? (
        <path d="M21 30.2 Q24.8 32.3 28.5 29.5" stroke={outline} strokeWidth="1.65" strokeLinecap="round" />
      ) : (
        <path d="M21.8 30.4 Q24.6 32.0 27.4 30.4" stroke={outline} strokeWidth="1.55" strokeLinecap="round" />
      )}
    </svg>
  );
}
