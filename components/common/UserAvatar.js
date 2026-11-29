"use client";
// components/common/UserAvatar.js
// Your profile picture (Google accounts have one), otherwise a circle with the
// first letter of your name. Pass the full size class, e.g. size="h-12 w-12".
import { useSession } from "next-auth/react";

export default function UserAvatar({ size = "h-8 w-8" }) {
  const { data: session } = useSession();
  const user = session?.user;
  const initial = (user?.name || user?.email || "?").charAt(0).toUpperCase();

  if (user?.image) {
    return (
      // A plain <img> is fine for a small avatar from Google (next/image would
      // need Google's domain added to next.config.mjs).
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt={user.name ?? "Profile"}
        referrerPolicy="no-referrer" // Google blocks avatar requests that send a referrer
        className={`${size} rounded-full object-cover`}
      />
    );
  }

  return (
    <div
      className={`${size} rounded-full bg-violet-300 text-neutral-900 flex items-center justify-center text-sm font-medium`}
    >
      {initial}
    </div>
  );
}
