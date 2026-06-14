import React from "react";

interface LogoProps {
  className?: string;
  size?: number;
}

export const SchoolLogo: React.FC<LogoProps> = ({ className = "", size = 120 }) => {
  return (
    <div 
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      id="school_logo_container"
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full drop-shadow-md"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        id="school_logo_svg"
      >
        {/* Outer Gold Boundary ring */}
        <circle cx="100" cy="100" r="94" stroke="#D6A437" strokeWidth="3" fill="#0B2A5B" />
        
        {/* Secondary Inner rings for text track */}
        <circle cx="100" cy="100" r="88" stroke="#D6A437" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="72" stroke="#D6A437" strokeWidth="2" fill="#8B1E1E" />
        
        {/* Dark gold ring separation */}
        <circle cx="100" cy="100" r="70" stroke="#D6A437" strokeWidth="0.5" />

        {/* Text Curved Track - Top (Sekolah Alam Al-Karim) */}
        <path
          id="textPathTop"
          d="M 22,100 A 78,78 0 1,1 178,100"
          fill="none"
        />
        <text className="font-sans" style={{ fontSize: "12.5px", fontWeight: "700" }} fill="#FFFFFF">
          <textPath href="#textPathTop" startOffset="50%" textAnchor="middle">
            SEKOLAH ALAM AL-KARIM
          </textPath>
        </text>

        {/* Text Curved Track - Bottom (The Green Islamic Future School) */}
        <path
          id="textPathBottom"
          d="M 178,100 A 78,78 0 0,1 22,100"
          fill="none"
        />
        <text className="font-sans" style={{ fontSize: "6.5px", fontWeight: "600", letterSpacing: "1.2px" }} fill="#D6A437">
          <textPath href="#textPathBottom" startOffset="50%" textAnchor="middle">
            THE GREEN ISLAMIC FUTURE SCHOOL
          </textPath>
        </text>

        {/* Golden wreath / laurels (Left & Right side decorations) */}
        {/* Left Laurel */}
        <path d="M 18,90 C 14,95 14,105 18,110" stroke="#D6A437" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="15" cy="95" r="2" fill="#D6A437" />
        <circle cx="14" cy="100" r="2" fill="#D6A437" />
        <circle cx="15" cy="105" r="2" fill="#D6A437" />

        {/* Right Laurel */}
        <path d="M 182,90 C 186,95 186,105 182,110" stroke="#D6A437" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="185" cy="95" r="2" fill="#D6A437" />
        <circle cx="186" cy="100" r="2" fill="#D6A437" />
        <circle cx="185" cy="105" r="2" fill="#D6A437" />

        {/* Inner Star Pattern Watermark */}
        <g opacity="0.32">
          <polygon points="100,38 116,48 100,58 84,48" fill="#D6A437" />
          <polygon points="100,38 116,48 100,58 84,48" fill="#D6A437" transform="rotate(45, 100, 48)" />
        </g>

        {/* Central Logo Shield Frame */}
        <path
          d="M 70,80 Q 100,74 130,80 Q 130,120 100,138 Q 70,120 70,80 Z"
          fill="#F7F5EF"
          stroke="#D6A437"
          strokeWidth="3.5"
        />

        {/* Gold Star (Islamic Geometric 8 pointed star) top center inside emblem */}
        <path
          d="M 100,42 L 103,46 L 108,46 L 104,49 L 106,54 L 100,51 L 94,54 L 96,49 L 92,46 L 97,46 Z"
          fill="#D6A437"
        />

        {/* Central Sprouts (Green Leaf from SAA logo) */}
        <path
          d="M 100,71 C 103,66 112,65 110,58 C 105,58 101,65 100,71 Z"
          fill="#43A047"
        />
        <path
          d="M 100,71 C 97,66 88,65 90,58 C 95,58 99,65 100,71 Z"
          fill="#4D963F"
          opacity="0.8"
        />

        {// SAA lettering inside Shield
        }
        <text
          x="100"
          y="104"
          fill="#0B2A5B"
          fontSize="24px"
          fontWeight="900"
          fontFamily="Poppins, 'Be Vietnam Pro', sans-serif"
          textAnchor="middle"
        >
          SAA
        </text>

        {/* Gold text boundary lines below SAA */}
        <line x1="77" y1="108" x2="123" y2="108" stroke="#D6A437" strokeWidth="1" />

        {/* Al-Quran open textbook symbol on a wood stand */}
        <g transform="translate(100, 122) scale(0.68)" id="quran_ico">
          {// Quran pages
          }
          <path
            d="M -24,-12 L 0,-2 C 5,-4 15,-13 24,-12 L 20,4 L 0,0 L -20,4 Z"
            fill="#FFFFFF"
            stroke="#0B2A5B"
            strokeWidth="2.5"
          />
          {// Quran text lines
          }
          <line x1="-16" y1="-7" x2="-6" y2="-4" stroke="#0B2A5B" strokeWidth="1.5" />
          <line x1="-16" y1="-2" x2="-6" y2="1" stroke="#0B2A5B" strokeWidth="1.5" />
          <line x1="6" y1="-9" x2="16" y2="-7" stroke="#0B2A5B" strokeWidth="1.5" />
          <line x1="6" y1="-4" x2="16" y2="-2" stroke="#0B2A5B" strokeWidth="1.5" />
          
          {// Book Stand (Wooden Rihal)
          }
          <path d="M -12,2 L 12,18" stroke="#D6A437" strokeWidth="3" strokeLinecap="round" />
          <path d="M 12,2 L -12,18" stroke="#D6A437" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
