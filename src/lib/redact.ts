/** Mask email addresses before anything reaches server logs (no personal data in logs). */
export const redactEmails = (s: string) => s.replace(/[^\s@"'<>(),;:]+@[^\s@"'<>(),;:]+\.[a-z]{2,}/gi, "[email]");
