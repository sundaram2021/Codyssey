import { test, expect } from "bun:test"
import { studioOrigin, showcase } from "../lib/hosting"
import { POST } from "../app/api/film/route"

test("external studio must be an HTTPS origin without credentials, routes or search", () => {
  expect(studioOrigin("https://studio.example.com/")).toBe("https://studio.example.com")
  for (const input of ["", "//a.test", "http://a.test", "https://abc@a.test", "https://a.test/path", "https://a.test/?q"])
    expect(studioOrigin(input)).toBeUndefined()
})

test("a showcase cannot accept a background job even with configured keys", async () => {
  const previous = process.env.CODYSSEY_DEMO
  try {
    process.env.CODYSSEY_DEMO = "1"
    expect(showcase()).toBe(true)
    const response = await POST(new Request("https://demo.example.com/api/film", {
      method: "POST", headers: { Prefer: "respond-async" }, body: JSON.stringify({ message: "hello" }),
    }))
    expect(response.status).toBe(503)
    expect(await response.text()).toContain("/examples")
  } finally {
    if (previous === undefined) delete process.env.CODYSSEY_DEMO
    else process.env.CODYSSEY_DEMO = previous
  }
})
