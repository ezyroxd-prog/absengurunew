import React from "react";
import { api } from "../../../services/api";

interface TeacherAvatarProps {
  photoUrl?: string;
  name: string;
  size?: number;
  className?: string;
}

export const TeacherAvatar: React.FC<TeacherAvatarProps> = ({
  photoUrl,
  name,
  size = 40,
  className = "",
}) => {
  const initials = name ? name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase() : "?";

  if (photoUrl) {
    return (
      <img
        src={api.getAbsoluteImageUrl(photoUrl)}
        alt={name}
        className={`object-cover rounded-xl border border-slate-100 flex-shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className={`rounded-xl bg-primary-navy/10 text-primary-navy font-bold flex items-center justify-center flex-shrink-0 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials}
    </div>
  );
};
