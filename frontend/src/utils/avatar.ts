/**
 * New accounts get an auto-generated DiceBear initials image in a random color.
 * Where we show a large avatar, we draw the initials ourselves in the theme color instead,
 * and only show real uploaded photos as images.
 */
export const isRealPhoto = (url?: string | null): url is string =>
  Boolean(url) && !String(url).includes('api.dicebear.com');

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?';
