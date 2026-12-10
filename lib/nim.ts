/**
 * Pola NIM mahasiswa Teknik Informatika:
 *   D1 + 1 digit + 2 digit tahun angkatan + 5 digit nomor urut = 10 karakter.
 *   Contoh: D112411001 -> nim[3:5] = "24" -> angkatan 2024.
 */
export const NIM_PATTERN = /^D1\d{8}$/;

export function normalizeNim(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidNim(value: string): boolean {
  return NIM_PATTERN.test(normalizeNim(value));
}

/** "D112411001" -> "2024", atau null kalau format NIM tidak valid. */
export function parseTahunFromNim(value: string): string | null {
  const nim = normalizeNim(value);
  if (!NIM_PATTERN.test(nim)) return null;
  return `20${nim.slice(3, 5)}`;
}
