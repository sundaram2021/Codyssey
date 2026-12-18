import type { Focus } from "./location"
// The query becomes data encoded in base64, never shell syntax. This exact program
// is also exercised against local Git fixtures. Only object IDs go to cat-file.
export const scan = String.raw`
import base64, heapq, json, re, subprocess, sys
args=json.loads(base64.b64decode(sys.argv[1]))
prefixes=args["paths"]
terms=args["terms"]
def git(*args):
    return subprocess.check_output(["git",*args]).decode("utf8","replace")
def score(value):
    value=value.lower()
    return sum(1 for word in terms if word in value)
focus=args.get("focus")
if focus:
    if focus["ref"] not in ("HEAD",git("rev-parse","HEAD").strip(),git("rev-parse","--abbrev-ref","HEAD").strip()):
        sys.exit(42)
rows=git("ls-tree","-rlz","HEAD").split("\0")[:-1]
blobs=[]
for row in rows:
    meta,path=row.split("\t",1)
    mode,kind,oid,n=meta.split()
    if kind!="blob" or mode=="120000" or int(n)>1000000 or len(path)>1024: continue
    if focus:
        target=focus["path"]
        if not (path==target if focus["kind"]=="blob" else path.startswith(target+"/")): continue
    if prefixes and not any(path==p or path.startswith(p.rstrip("/")+"/") for p in prefixes): continue
    if not re.search(r"\.(tsx?|[mc]?jsx?|py|go|rs|java|md|c|cc|cpp|cxx|hpp|h|rb|php|kt|swift|vue|svelte|cs|sql|exs?|scala|dart|sh|toml|yaml|yml|proto|lua|zig|clj|tf|css|mjs|mts|r|erl|hs|xml)$|(^|/)(package\.json|Dockerfile|Makefile|go\.mod)$",path,re.I): continue
    if re.search(r"(^|/)(vendor|dist|build|node_modules|generated|coverage)/|\.min\.|secret|credential",path,re.I): continue
    entry=path.lower()=="readme.md" or bool(re.search(r"(^|/)(main|index|app|server|cli)\.",path))
    rank=score(path)*10 + 3*entry + (path.lower()=="readme.md") - bool(re.search(r"(^|/)(tests?|fixtures?)/|[._]test\.",path))
    blobs.append((-rank,path,oid,int(n)))
# Inspect late symbols even when the file would have missed the final budget.
# Bound object reads, heap size and the payload leaving the sandbox separately.
proc=subprocess.Popen(["git","cat-file","--batch"],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
candidates=[]
used=0
try:
    for order,(neg,path,oid,n) in enumerate(sorted(blobs)[:50000]):
        if used+n>192000000: break
        used+=n
        proc.stdin.write((oid+"\n").encode())
        proc.stdin.flush()
        size=int(proc.stdout.readline().split()[2])
        raw=proc.stdout.read(size)
        proc.stdout.read(1)
        if b"\0" in raw: continue
        body=raw.decode("utf8","replace")
        if not body.strip(): continue
        # Store whole lines. Padding keeps Git line numbers stable after cropping.
        anchor=focus and focus.get("start")
        if anchor and (focus.get("end") or anchor)>body.count("\n")+int(not body.endswith("\n")): continue
        hits=score(body)
        if len(body)>38000:
            offsets=[0]+[m.end() for m in re.finditer("\n",body)]
            best=max(range(0,len(body),14000),key=lambda i:score(body[i:i+16000]))
            import bisect
            start=max(0,bisect.bisect_right(offsets,max(0,best-9500))-1)
            if anchor:
                end=focus.get("end",anchor)
                start=anchor-1
                stop=offsets[end] if end<len(offsets) else len(body)
                if stop-offsets[start]>38000: continue
                margin=min(9500,38000-(stop-offsets[start]))
                start=bisect.bisect_left(offsets,max(0,offsets[start]-margin))
            if start>38000: continue
            part=body[offsets[start]:offsets[start]+38000]
            if offsets[start]+len(part)<len(body) and not part.endswith("\n"): part=part.rpartition("\n")[0]
            body="\n"*start+part
            if not part.strip(): continue
        item=(hits*5-neg,-order,path,body)
        if len(candidates)<2000: heapq.heappush(candidates,item)
        elif item>candidates[0]: heapq.heapreplace(candidates,item)
finally:
    proc.stdin.close()
    proc.wait()
out=[]
remaining=8000000
for _,_,path,body in sorted(candidates,reverse=True):
    if len(body)>remaining: continue
    out.append(dict(path=path,text=body))
    remaining-=len(body)
with open("/tmp/catalog.json","w") as f:
    json.dump(dict(sha=git("rev-parse","HEAD").strip(),total=len(rows),files=out,
        history=git("log","-40","--format=%h %s","--stat")[:30000]),f)
`
const common = new Set(
  "this that what when where with through from into does function code show explain about walk video minutes overview repository codebase make how and the for which works using file walkthrough".split(
    " ",
  ),
)
export function selection(paths: string[], topic: string, focus?: Focus) {
  const words = topic.toLowerCase().match(/[a-z][a-z0-9_]{2,60}/g) ?? []
  const terms = [...new Set(words.filter((w) => !common.has(w)))].slice(0, 16)
  return Buffer.from(JSON.stringify({ paths, terms, focus })).toString("base64")
}
