export function getWebAuthnConfig(requestOrigin?: string | null) {
  const rpName = process.env.WEBAUTHN_RP_NAME ?? 'DIMITRI DESIGN';
  let rpID = process.env.WEBAUTHN_RP_ID ?? 'localhost';
  let origin = process.env.WEBAUTHN_ORIGIN ?? 'http://localhost:3000';

  if (requestOrigin) {
    try {
      const parsed = new URL(requestOrigin);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        rpID = parsed.hostname;
        origin = parsed.origin;
      }
    } catch {
      // keep env defaults
    }
  }

  return { rpName, rpID, origin };
}
