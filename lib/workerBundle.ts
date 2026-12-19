import { readFile, readdir } from "node:fs/promises"
import { join } from "node:path"
import { gzipSync } from "node:zlib"

// The archive contains only the production runtime. Never copy .env, the
// requesting repository, samples, generated media or arbitrary build files.
export async function bundle() {
  const root = process.cwd()
  const names = [
    "package.json",
    "bun.lock",
    "scripts/narrate.py",
    "scripts/voice_setup.py",
    "scripts/remote.sh",
    "scripts/remote.ts",
  ]
  for (const dir of ["lib", "lib/stage"]) {
    for (const file of await readdir(join(root, dir))) {
      if (/^\w+\.ts$/.test(file) && file !== "films.ts") names.push(dir + "/" + file)
    }
  }
  const entries = await Promise.all(names.map(async (path) => [path, await readFile(join(root, path), "utf8")]))
  return gzipSync(JSON.stringify(Object.fromEntries(entries)))
}
export const launchCommand = `umask 077 && mkdir /tmp/codyssey && cd /tmp/codyssey && python3 -I - <<'PY'
import gzip,json,pathlib
for path, data in json.load(gzip.open('/tmp/studio.gz')).items():
    out=pathlib.Path(path)
    if out.is_absolute() or '..' in out.parts: raise ValueError()
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(data,encoding="utf-8")
pathlib.Path("phase.txt").write_text("Preparing your private renderer")
PY`
