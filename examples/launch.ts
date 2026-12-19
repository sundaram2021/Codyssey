// A human-edited example that uses the same narrator, camera and master as the web app.
import {createHash} from "node:crypto"
import {copyFile} from "node:fs/promises"
import narration from "./launch.json"
import { storyboard, type Cut, type Production } from "../lib/documentary"
import { snapshot, type Shot } from "../lib/contracts"
import { render } from "../lib/render"
import { readFileSync } from "node:fs"

const story = {
 film:"A thousand misses", guide:"folio" as const,
 image:"A thousand shoppers want the same photo.",
 question:"How often does the server fetch the picture?",
 resolution:"A shared job covers the overlap. A second lookup catches the late arrival."
}
const sha="2c02b8208cf8c02a3e358cb1d9b60950647543fc"
const paths=["groupcache.go","singleflight/singleflight.go","singleflight/singleflight_test.go","groupcache_test.go"]
const checksums=[
 "20947591ae46e57c2f5d978186370640d594616279aba82ab6d4f67c9d8b99cc",
 "52545d8d1acb1288a8225eecc630156ae0e150d79b92178a45c44b11f977e803",
 "8909e6d3d6697a405930afc9ba806cd34d27fb661b68f9c23352ceebf2f3e295",
 "254423ce99ff78aa7c0c75f638be970ba1a94798d77e272eb6c2b881e1379d84",
]
const chapters=["Launch day","The print shop","A job in progress","The missing customer","Back at noon"]
type Cue=[string,Cut["view"],string[],number?]
export function launch(root:string){
 const files=paths.map(path=>({path,text:readFileSync(root+"/"+path,"utf8")}))
 for(const [i,file] of files.entries()) {
  if(createHash("sha256").update(file.text).digest("hex")!==checksums[i])throw Error("Use golang/groupcache at "+sha+" with LF line endings")
 }
 const data=snapshot.parse({sha,total:paths.length,history:"",files})
 const shots:Shot[]=[]
 function beat(act:number,title:string,file:number,line:number,onScreen:string,sound:Production["direction"]["sound"],hold:number,...track:Cue[]){
  const speech=narration[shots.length]
  const direction={visual:title,onScreen,sound,hold}
  const cuts=track.map(([cue,view,labels,focus=0]):Cut=>({
   cue:cue||speech.split(" ").slice(0,3).join(" "),view,labels,focus,
   camera:view==="route"?"follow":"still"
  }))
  const shot={file,line,title,narration:speech}
  storyboard([{...shot,direction}]).parse({tracks:[cuts]})
  if(!files[file].text.split("\n")[line-1]?.trim())throw Error("Missing source")
  shots.push({...shot,production:{story,act:chapters[act],direction,cuts}})
 }
 beat(0,"The noon rush",0,218,"Imagine a cold start","pulse",1.1,
  ["","detail",["12:00:00"]],
  ["A thousand","crowd",["1000","shoppers","?"]],
  ["The cache","state",["shoppers=1,000","photo cache=empty","fetches=?"],1],
  ["Quick bet","split",["Fetches?","1","1,000"]])
 beat(0,"The rules of the bet",0,272,"Local load with space to keep the result","piano",.35,
  ["","layers",["One server","One process","Photos"],2],
  ["Nobody else","route",["Shopper","Server","Photo"],1],
  ["a version","detail",["blue-7.jpg"]])
 beat(0,"Every request can miss",0,218,"All lookups happen before the first fill","silence",.75,
  ["","crowd",["1000","requests","empty"]],
  ["Every one","source",["lookupCache"]],
  ["So if","state",["checks=1,000","misses=1,000","fetches=?"],2])
 beat(1,"Two customers",1,53,"One picture called blue seven","piano",.8,
  ["","parallel",["blue-7","Maya","Dev"]],
  ["The shelf","state",["shelf=empty","slip=none"]],
  ["you write","state",["shelf=empty","slip=blue-7"],1],
  ["Now Dev","split",["Dev looks for","the photo?","the slip?"]])
 beat(1,"Two places to look",0,243,"What needs to survive the job?","bell",.6,
  ["","detail",["blue-7  /  printing"]],
  ["Groupcache","layers",["Cache","singleflight"],0],
  ["A little","layers",["Cache","singleflight"],1],
  ["throw the slip","state",["shelf=blue-7","slip=removed"],1])
 beat(2,"Maya goes first",1,54,"The map has its own lock","keys",.45,
  ["","state",["key=blue-7","map=empty"]],
  ["It makes","state",["key=blue-7","map=call record"],1],
  ["Here's the part","source",["Unlock"]],
  ["before it","route",["Register","Unlock","Fetch"],2])
 beat(2,"What about red?",1,56,"Change only the key","pulse",.55,
  ["","parallel",["Photos","blue-7","red-3"]],
  ["If we held","lanes",["blue-7=###++","red-3=---##"],1],
  ["Instead","lanes",["blue-7=###++","red-3=.##++"],1])
 beat(2,"Dev finds a match",1,48,"One key, one overlapping job","bell",.95,
  ["","source",["Wait"]],
  ["He never","lanes",["Maya=####+","Dev=.---+"],1],
  ["Now bring","crowd",["1000","requests","?"]],
  ["One. The rest","crowd",["1000","requests","1 fetch"],2])
 beat(2,"Where would you count?",2,82,"TestDoDupSuppress","keys",.45,
  ["","crowd",["10","callers","?"]],
  ["Inside the work","state",["counter=1","worker=blocked"],1],
  ["Let it finish","source",["got != 1"]],
  ["Count the calls","state",["outside=10 calls","inside=1 execution"]])
 beat(2,"When the slip comes down",1,60,"Removing a map entry leaves other references intact","piano",.75,
  ["","state",["shelf=blue-7","slip=printing"]],
  ["In Go","route",["Save","Signal","Remove"],1],
  ["then removes","source",["delete"]],
  ["Dev already","state",["map=empty","Dev=has record"],1],
  ["Except","detail",["Who arrived late?"]])
 beat(3,"Rewind",3,406,"A different ordering of the same two requests","pulse",1.1,
  ["","state",["Maya=miss","Dev=miss"],1],
  ["Freeze Dev","lanes",["Maya=#....","Dev=#...."],1],
  ["Let Maya","lanes",["Maya=####+","Dev=#...."]],
  ["Now unfreeze","state",["shelf=blue-7","slip=?"],1])
 beat(3,"Has the job run twice?",0,243,"Count the jobs. Then count the fetches.","silence",.5,
  ["","state",["shelf=blue-7","slip=none"],1],
  ["starts a new","lanes",["Maya=###++","Dev=...##"],1],
  ["two trips","state",["callbacks=2","fetches=?"],0],
  ["Take a look","source",["loadGroup.Do"]])
 beat(3,"The second look",0,265,"A miss is a snapshot in time","bell",.85,
  ["","source",["lookupCache"]],
  ["His first","state",["first check=miss","second check=hit"],1],
  ["Two requests","lanes",["Maya=####++","Dev=#...#+"],1])
 beat(3,"The bill for one picture",3,442,"TestNoDedup","keys",.45,
  ["","lanes",["first=###++","second=#..#+"]],
  ["counts the bytes","source",["wantBytes"]],
  ["that second look","split",["One entry","count once","charge twice"],2],
  ["So this time","detail",["len(key) + len(value)"]])
 beat(4,"What if the fetch fails?",1,49,"Same key, different outcome","silence",.65,
  ["","detail",["blue-7  /  load failed"]],
  ["Everyone waiting","source",["c.err"]],
  ["There's no","state",["shelf=empty","result=error"],1],
  ["Once the record","route",["Remove","Retry"],1])
 beat(4,"Back at noon",0,265,"Same key, same group, same job","piano",1.55,
  ["","detail",["12:00:00"]],
  ["A thousand","crowd",["1000","shoppers","1 fetch"],2],
  ["Where do we","state",["answer=cache","in progress=?"],0],
  ["And while","state",["answer=cache","in progress=singleflight"],1])
 return {data,shots}
}

if(import.meta.main){
 const {data,shots}=launch(process.argv[2])
 const id=await render(data,shots,console.log,new AbortController().signal,"golang/groupcache",300)
 for(const ext of ["mp4","vtt","json","txt","jpg"])await copyFile(".films/"+id+"."+ext,".films/Groupcache-Pilot."+ext)
}
