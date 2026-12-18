const original = global.fetch
global.fetch = async function (url, ...args) {
  if (!String(url).startsWith("https://api.subq.ai/")) return original(url, ...args)
  await new Promise((r) => setTimeout(r, 400))
  return Response.json({ choices: [{ message: { content: JSON.stringify({ reply: "Which public repo?" }) } }] })
}
