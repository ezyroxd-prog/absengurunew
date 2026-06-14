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
      <img
        src="/logo-sekolah.jpg"
        alt="Sekolah Alam Al-Karim"
        className="w-full h-full object-contain"
        id="school_logo_img"
      />
    </div>
  );
};
