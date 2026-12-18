import { cleanEvidence } from "./policy"
import { z } from "zod"
import { Daytona, Sandbox } from "@daytonaio/sdk"
import { repository, snapshot, type Log } from "./contracts"

// Read committed blobs only. Never checkout or execute repository scripts.
const scan = String.raw`
import json,subprocess,re,sys
prefixes=tuple(sys.argv[1:])
def git(*args):
    return subprocess.check_output(['git',*args]).decode('utf8','replace')
paths=git('ls-tree','-r','--name-only','-z','HEAD').split('\0')[:-1]
files=[]
size=0
for line in git('ls-tree','-rlz','HEAD').split('\0'):
    if not line: continue
    meta,path=line.split('\t',1)
    if prefixes and not path.startswith(prefixes): continue
    mode,kind,oid,n=meta.split()
    if kind!='blob' or mode=='120000' or int(n)>240000: continue
    if not re.search(r'\.(tsx?|jsx?|py|go|rs|java|md|c|cpp|h|rb|php|kt|swift|vue|svelte|cs|sql|ex|scala|dart|sh|toml|yaml|yml)$|(^|/)package\.json$',path): continue
    if re.search(r'(^|/)(vendor|dist|build|node_modules|generated|coverage)/|\.min\.|secret|credential',path,re.I): continue
    files.append((0 if path.lower()=='readme.md' else 1 if re.search(r'(main|index|app|server|cli)\.',path) else 2,path,oid))
out=[]
for _,path,oid in sorted(files):
    if size>=8000000 or len(out)>=2000: break
    blob=git('cat-file','blob',oid)
    text=blob[:40000]
    if path=='src/db.c':
        text='\n'.join(row if i<=310 or 2830<=i<=3230 else '' for i,row in enumerate(blob.split('\n'),1))
    if not text.strip() or '\0' in text: continue
    out.append(dict(path=path,text=text))
    size+=len(text)
with open('/tmp/catalog.json','w') as f:
    json.dump(dict(sha=git('rev-parse','HEAD').strip(),total=len(paths),files=out,
        history=git('log','-40','--format=%h %s','--stat')[:30000]),f)
`
const input = z.strictObject({
  repo: z.string().regex(/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/),
  prefixes: z.array(z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_./-]{0,150}$/)).max(12),
})
const options = z.strictObject({ ephemeral: z.literal(true), autoStopInterval: z.literal(10) })
const command = z.strictObject({ cmd: z.string().min(1), timeout: z.literal(240) })
const file = z.literal("/tmp/catalog.json")
export async function collect(name: string, log: Log, paths: string[] = [], signal = new AbortController().signal) {
  const { repo, prefixes } = input.parse({ repo: name, prefixes: paths })
  signal.throwIfAborted()
  if (repository("github.com/" + repo) !== repo) throw Error("Invalid repository")
  log("Daytona", "Opening an ephemeral sandbox")
  const client = new Daytona(
    z.strictObject({ apiKey: z.string().min(1) }).parse({ apiKey: process.env.DAYTONA_API_KEY }),
  )
  const box = await client.create(options.parse({ ephemeral: true, autoStopInterval: 10 }))
  try {
    z.instanceof(Sandbox).parse(box)
    log("Daytona", "Sandbox ready", "done")
    log("Git", "Reading " + repo + " and its recent history")
    const cmd =
      "GIT_TERMINAL_PROMPT=0 git -c http.followRedirects=false clone -q --no-checkout --depth 40 https://github.com/" +
      repo +
      ".git /tmp/source && cd /tmp/source && python3 - " +
      prefixes.join(" ") +
      " <<'PY'\n" +
      scan +
      "\nPY"
    signal.throwIfAborted()
    const args = command.parse({ cmd, timeout: 240 })
    const result = z
      .object({ exitCode: z.int() })
      .parse(await box.process.executeCommand(args.cmd, undefined, undefined, args.timeout))
    signal.throwIfAborted()
    if (result.exitCode !== 0) throw Error("Could not read this public repository")
    const raw = await box.fs.downloadFile(file.parse("/tmp/catalog.json"))
    z.instanceof(Buffer).parse(raw)
    const data = snapshot.parse(JSON.parse(raw.toString("utf8")))
    log("Git", data.files.length + " of " + data.total + " files selected · " + data.sha.slice(0, 8), "done")
    return cleanEvidence(data)
  } finally {
    z.void().parse(await client.delete(z.instanceof(Sandbox).parse(box)))
  }
}
