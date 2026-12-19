// The studio owns its in-memory queue and writable media volume. Keep a
// production on one origin from form submission through range playback.
export function showcase() {
  return process.env.VERCEL === "1" || process.env.CODYSSEY_DEMO === "1"
}

export function studioOrigin(value = process.env.STUDIO_ORIGIN) {
  const url = value && URL.parse(value)
  if (!url || url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    return
  return url.origin
}
