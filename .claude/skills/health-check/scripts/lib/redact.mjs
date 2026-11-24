export function redact(s) {
  return String(s).slice(0, 4) + '****';
}
