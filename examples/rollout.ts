// Edited teaching example. Only static pinned source and a hypothetical interleaving.
import narration from "./rollout.json"
import { storyboard, type Cut, type Production } from "../lib/documentary"
import { snapshot, type Shot } from "../lib/contracts"
import { render } from "../lib/render"
import { createHash } from "node:crypto"
import { readFileSync, copyFileSync } from "node:fs"

const paths=[
  "pkg/controller/deployment/rolling.go",
  "pkg/controller/deployment/util/deployment_util.go",
  "pkg/controller/replicaset/replica_set.go",
  "pkg/controller/controller_utils.go",
  "pkg/controller/deployment/sync.go",
  "pkg/controller/replicaset/replica_set_utils.go"
]
const hashes=[
  "db61b4b4a1d831106a346691c4c4dc22b516fd03fd80ad1b4d545527cc2b3976",
  "d4d04c0a7145ada749a4bc02c15a2cdbf17f81b2f7cb057329adc4501e0820e5",
  "3be85c96a679c337d6efbbaac225b81bdc7130fb3e055ffb2180c337d2e60521",
  "21b096f4b674907e13561956f198d29afacb3c64e0e117151bbf882333ec81f0",
  "af30889c7193cee0e10aebf852579f6ecaec4ce8cdaba07619e368a9e409deb0",
  "a3f52cea05b96b79e5f7a7e19f7712bfc1122443113d707a53e7e9d4a043ab2e"
]
const sha="1218fe6f204864a91b1ab0f6bf2bc542d9365518"
const story={
 film:"The thirteenth Pod",guide:"folio" as const,image:"Ten desired, two extra, thirteen visible.",
 question:"Why can a rollout show thirteen Pods?",resolution:"A terminating Pod may still exist after its slot is reused."
}
const acts=["The puzzle","Counting orders","One Pod leaves","The next pass","A different ending"]
type Cue=[string,Cut["view"],string[],number?]
const count=(old:number,leaving:number,fresh:number)=>["Old="+old,"Terminating="+leaving,"New="+fresh]
export function rollout(root:string){
 const files=paths.map((path,i)=>{
 const text=readFileSync(root+"/"+path,"utf8")
 if(createHash("sha256").update(text).digest("hex")!==hashes[i])throw Error("Use Kubernetes "+sha+" with LF endings")
 return {path,text}
 })
 const data=snapshot.parse({sha,total:files.length,files,history:""})
 const shots:Shot[]=[]
 function beat(act:number,title:string,file:number,line:number,onScreen:string,sound:Production["direction"]["sound"],hold:number,...track:Cue[]){
 const speech=narration[shots.length]
 const direction={visual:title,onScreen,sound,hold}
 const cuts=track.map(([cue,view,labels,focus=0]):Cut=>({
  cue:cue||speech.split(" ").slice(0,3).join(" "),view,labels,focus,camera:view==="route"?"follow":"still"}))
 const shot={file,line,title,narration:speech}
 if(!storyboard([{...shot,direction}]).safeParse({tracks:[cuts]}).success)throw Error(title+" "+JSON.stringify(cuts.map(c=>[c.cue,speech.indexOf(c.cue)/speech.length])))
 if(!files[file].text.split("\n")[line-1]?.trim())throw Error("Missing source")
 shots.push({...shot,production:{story,act:acts[act],direction,cuts}})
 }
 beat(0,"The thirteenth Pod",1,830,"A hypothetical Kubernetes rollout","pulse",1.2,
 ["","fleet",["Target=10","Unexplained=0","Surge=0"]],
 ["permission","state",["replicas=10","maxSurge=2"],1],
 ["Then you count","fleet",["Target=10","Unexplained=0","Surge=2"],2],
 ["Thirteen","fleet",["Target=10","Unexplained=1","Surge=2"],1])
 beat(0,"The number in the code",1,830,"Follow the count used for scale-up","keys",.65,
 ["","detail",["10 + 2 = ?"]],
 ["It's called","source",["maxTotalPods"]],
 ["Ten plus","detail",["10 + 2 = 12"]],
 ["That makes","split",["Which count?","12 requested","13 visible"]])
 beat(0,"Set the ground rules",0,192,"RollingUpdate · a worked example","piano",.5,
 ["","fleet",count(10,0,0)],
 ["The surge","state",["replicas=10","maxSurge=2","maxUnavailable=0"],1],
 ["keep ten","state",["minimum available=10","maximum requested=12"]])
 beat(1,"Who places the order?",0,76,"Desired state and observed state","silence",.65,
 ["","layers",["Deployment","ReplicaSet","Pods"]],
 ["changes a number","route",["Deployment","ReplicaSet","Pods"],1],
 ["creating or deleting","route",["Deployment","ReplicaSet","Pods"],2],
 ["Two controllers","lanes",["Deployment=##+++","ReplicaSet=..##+"],1])
 beat(1,"Orders and plates",1,678,"Watch the field inside the loop","keys",.5,
 ["","detail",["GetReplicaCountForReplicaSets"]],
 ["For every","source",["rs.Spec.Replicas"]],
 ["Imagine","split",["Count what?","Orders placed","Plates on tables"]])
 beat(1,"How many can start?",1,836,"Ten orders already placed","pulse",.7,
 ["","fleet",count(10,0,0)],
 ["The new version","parallel",["Deployment","Old set","New set"]],
 ["Twelve places","detail",["12 - 10 = 2"]],
 ["both new","fleet",count(10,0,2),2])
 beat(2,"Would you retire one?",0,204,"Availability is a separate count","piano",.85,
 ["","state",["new: available=1","new: starting=1"]],
 ["Would you","split",["Scale down?","Wait","Remove one"]],
 ["Ten old","state",["old available=10","new available=1","total available=11"],2],
 ["We promised","detail",["11 - 10 = 1"]])
 beat(2,"The safety check",0,123,"One new Pod is still warming up","keys",.6,
 ["","source",["maxScaledDown"]],
 ["Start with","state",["requested=12","minimum available=10","new unavailable=1"],1],
 ["That leaves","detail",["12 - 10 - 1 = 1"]],
 ["shrink","state",["old target=9","new target=2"]])
 beat(2,"Keep an eye on Amber",2,779,"Pod 10 is our example","pulse",.75,
 ["","fleet",count(10,0,2)],
 ["The old controller","state",["old active=10","old target=9"]],
 ["It picks","source",["DeletePod"]],
 ["Suppose","fleet",count(9,1,2),1])
 beat(2,"Still here. Still active?",3,1105,"Amber has a deletion timestamp","silence",.75,
 ["","fleet",count(9,1,2),1],
 ["In this function","source",["DeletionTimestamp"]],
 ["If it hasn't","state",["terminal phase=no","deletion timestamp=set","status=terminating"],2])
 beat(3,"Room for one more?",1,829,"The old order changed before Amber disappeared","pulse",1.15,
 ["","fleet",count(9,1,2),1],
 ["The old order","state",["old target=9","new target=2"]],
 ["If the Deployment","split",["Scale up?","Wait","Add one"]])
 beat(3,"The thirteenth Pod",1,836,"One possible ordering","bell",.95,
 ["","detail",["9 + 2 = 11"]],
 ["The new set","state",["old target=9","new target=3"],1],
 ["Suppose that third Pod","fleet",count(9,1,3),2],
 ["And Amber","fleet",count(9,1,3),1])
 beat(3,"Two ways of counting",5,138,"Twelve active Pods can include starting Pods","piano",.7,
 ["","state",["requested=12","visible=13"]],
 ["That extra","fleet",count(9,1,3),1],
 ["twelve active","source",["len(activePods)"]])
 beat(3,"A separate field",4,526,"Check the feature gate for this revision","keys",.6,
 ["","state",["active=12","terminating=1"]],
 ["Look at","source",["TerminatingReplicas"]],
 ["A missing count","detail",["Absent does not mean zero"]])
 beat(4,"Change the timing",3,1108,"Same rollout settings","silence",.75,
 ["","fleet",count(9,1,2),1],
 ["before the third","fleet",count(9,0,2)],
 ["This time","fleet",count(9,0,3),2],
 ["The difference","split",["Which came first?","Exit   /   12 visible","Arrival   /   13 visible"]])
 beat(4,"Back to thirteen",3,1105,"Inspect the rollout before drawing a conclusion","piano",1.2,
 ["","fleet",count(9,1,3),1],
 ["I'd check","route",["Owners","Targets","Deletion time"],2],
 ["But if","fleet",count(9,1,3),1])
 return {data,shots}
}
if(import.meta.main){
 const {data,shots}=rollout(process.argv[2])
 const id=await render(data,shots,console.log,new AbortController().signal,"kubernetes/kubernetes",300)
 for(const ext of ["mp4","vtt","json","txt","jpg"])copyFileSync(".films/"+id+"."+ext,".films/Kubernetes-Edited."+ext)
}
