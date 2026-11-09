import { Avatar, AvatarFallback } from "@/components/ui/avatar";

/** "Ana Novak" becomes "AN". Works with diacritics, such as "Čedo Đurić" ("ČĐ"). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

type UserAvatarProps = {
  name: string;
  size?: "sm" | "default" | "lg";
  className?: string;
};

/** Initials on a neutral slate fill, because profile photos are not in scope (Design.md 6.2). */
export function UserAvatar({ name, size = "default", className }: UserAvatarProps) {
  return (
    <Avatar size={size} className={className} aria-hidden="true">
      <AvatarFallback className="bg-muted font-semibold text-muted-foreground group-data-[size=default]/avatar:text-xs">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
