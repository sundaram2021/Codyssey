import { Daytona } from "@daytonaio/sdk"
import { repository, snapshot, type Log } from "./contracts"

// Read committed blobs only. Never checkout or execute repository scripts.
const scan = String.raw`
import json,subprocess,re
def git(*args):
    return subprocess.check_output(['git',*args]).decode('utf8','replace')
paths=git('ls-tree','-r','--name-only','-z','HEAD').split('\0')[:-1]
files=[]
size=0
for line in git('ls-tree','-rlz','HEAD').split('\0'):
    if not line: continue
    meta,path=line.split('\t',1)
    mode,kind,oid,n=meta.split()
    if kind!='blob' or mode=='120000' or int(n)>150000: continue
    if not re.search(r'\.(tsx?|jsx?|py|go|rs|java|md|c|cpp|h|rb|php|kt|swift|vue|svelte|cs|sql|ex|scala|dart|sh|toml|yaml|yml)$|(^|/)package\.json$',path): continue
    if re.search(r'(^|/)(vendor|dist|build|node_modules|generated|coverage)/|\.min\.|secret|credential',path,re.I): continue
    files.append((0 if path.lower()=='readme.md' else 1 if re.search(r'(main|index|app|server|cli)\.',path) else 2,path,oid))
out=[]
for _,path,oid in sorted(files):
    if size>=8000000 or len(out)>=2000: break
    text=git('cat-file','blob',oid)[:40000]
    if not text.strip() or '\0' in text: continue
    out.append(dict(path=path,text=text))
    size+=len(text)
with open('/tmp/catalog.json','w') as f:
    json.dump(dict(sha=git('rev-parse','HEAD').strip(),total=len(paths),files=out,
        history=git('log','-40','--format=%h %s','--stat')[:30000]),f)
`
export async function collect(repo: string, log: Log) {
  if (repository("github.com/" + repo) !== repo) throw Error("Invalid repository")
  log("Daytona", "Opening an ephemeral sandbox")
  const client = new Daytona({ apiKey: process.env.DAYTONA_API_KEY })
  const box = await client.create({ ephemeral: true, autoStopInterval: 10 })
  try {
    log("Daytona", "Sandbox ready", "done")
    log("Git", "Reading " + repo + " and its recent history")
    const cmd =
      "GIT_TERMINAL_PROMPT=0 git clone -q --no-checkout --depth 40 https://github.com/" +
      repo +
      ".git /tmp/source && cd /tmp/source && python3 - <<'PY'\n" +
      scan +
      "\nPY"
    const result = await box.process.executeCommand(cmd, undefined, undefined, 240)
    if (result.exitCode !== 0) throw Error("Could not read this public repository")
    const raw = await box.fs.downloadFile("/tmp/catalog.json")
    const data = snapshot.parse(JSON.parse(raw.toString("utf8")))
    log("Git", data.files.length + " of " + data.total + " files selected · " + data.sha.slice(0, 8), "done")
    return data
  } finally {
    await client.delete(box)
  }
}
