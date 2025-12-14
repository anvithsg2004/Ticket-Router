/**
 * Sanitize and clean user input
 */
export const sanitizeInput = (input: string): string => {
  // Strip HTML tags
  let cleaned = input.replace(/<[^>]*>/g, '');
  
  // Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();
  
  return cleaned;
};

/**
 * Truncate text with ellipsis
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength).trim() + '...';
};

/**
 * Clean and prepare preview text
 */
export const cleanPreview = (text: string, maxLength: number = 240): string => {
  const sanitized = sanitizeInput(text);
  return truncateText(sanitized, maxLength);
};
