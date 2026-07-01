/**
 * Returns the correct URL for an uploaded file.
 *
 * - /uploads/user_images/ → served publicly by Apache, no token needed.
 * - All other /uploads/   → proxied through Node.js (JWT protected).
 *   The JWT token is appended as a query parameter so <img src> and <a href>
 *   links work without needing custom fetch headers.
 */
const getToken = (): string | null => {
  try {
    const userInfo = localStorage.getItem('userInfo');
    if (!userInfo) return null;
    return JSON.parse(userInfo)?.token ?? null;
  } catch {
    return null;
  }
};

export const getImageUrl = (imagePath: string | null | undefined): string => {
  if (!imagePath) return '';

  // Already a full URL — return as-is
  if (imagePath.startsWith('http')) return imagePath;

  // Normalize: strip leading slash or 'uploads/' prefix
  let cleanPath = imagePath.startsWith('/') ? imagePath.substring(1) : imagePath;
  if (cleanPath.startsWith('uploads/')) {
    cleanPath = cleanPath.substring('uploads/'.length);
  }

  // Public path — user profile images
  if (cleanPath.startsWith('user_images/')) {
    return `/uploads/${cleanPath}`;
  }

  // Protected path — append JWT token
  const token = getToken();
  const tokenSuffix = token ? `?token=${token}` : '';
  return `/uploads/${cleanPath}${tokenSuffix}`;
};
