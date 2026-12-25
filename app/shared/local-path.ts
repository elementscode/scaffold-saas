/* The longest address that is checked. A longer one is refused unread. */
const LONGEST = 2048;

/* True for "a" to "z", "A" to "Z" and "0" to "9". */
function isLetterOrDigit(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

/**
 * True for an address that is a path of this app: after its escapes are
 * decoded it starts with one "/" followed by a letter, a digit or nothing,
 * and has no "\" and no control character. "//evil.example",
 * "/\evil.example", "/%09/evil.example" and "https://evil.example" are not,
 * because a browser reads each as an address on another site.
 *
 * An address the app builds from a request and puts in a link or a
 * redirect is checked with it.
 */
export function isLocalPath(address: string): boolean {
  if (typeof address !== "string" || address.length === 0 || address.length > LONGEST) {
    return false;
  }

  let decoded: string;

  try {
    decoded = decodeURIComponent(address);
  } catch {
    return false;
  }

  if (decoded.charCodeAt(0) !== 47) {
    return false;
  }

  if (decoded.length > 1 && !isLetterOrDigit(decoded.charCodeAt(1))) {
    return false;
  }

  for (let index = 0; index < decoded.length; index += 1) {
    const code = decoded.charCodeAt(index);

    if (code < 32 || code === 127 || code === 92) {
      return false;
    }
  }

  return true;
}
