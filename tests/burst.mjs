import assert from "node:assert/strict"
const send = async () => {
  const response = await fetch("http://127.0.0.1:3022/api/film", {
    method: "POST",
    body: JSON.stringify({ message: "Explain https://github.com/golang/go" }),
  })
  const body = await response.text()
  if (response.status === 429) assert.equal(response.headers.get("retry-after"), "60")
  else {
    assert.equal(response.status, 200)
    assert.equal(JSON.parse(body.trim().split("\n").at(-1)).state, "error")
  }
  return response.status
}
const all = await Promise.all(Array.from({ length: 100 }, send))
assert.ok(all.filter((status) => status === 429).length > 0)
assert.equal(await send(), 200)
console.log(
  "200",
  all.filter((i) => i === 200).length,
  "429",
  all.filter((i) => i === 429).length,
  "post-burst",
  await send(),
)
