// An edited cut of the live Go example. Supply the pinned source file or fetch
// the one public blob below. This is a renderer fixture, not an agent benchmark.
import {createHash} from "node:crypto"
import {copyFile,readFile} from "node:fs/promises"
import type {Shot} from "../lib/contracts"
import {storyboard,type Cut,type Production,type Story} from "../lib/documentary"
import {render,storage} from "../lib/render"

const sha="eed1ae918f96aac27f603dd4ba3f47b2d3499285"
const path="src/runtime/chan.go"
const text=process.argv[2]?await readFile(process.argv[2],"utf8"):await fetch(
  "https://raw.githubusercontent.com/golang/go/"+sha+"/"+path,{redirect:"error",signal:AbortSignal.timeout(30000)}
).then(res=>res.text())
if(createHash("sha256").update(text).digest("hex")!=="932f9477881caa00b0fb489df3ca231a986bcc68ed3a637cfab71779a1dd430b")
  throw Error("Expected chan.go at "+sha)
const data={sha,total:1,history:"",files:[{path,text}]}
const story:Story={
  film:"The channel that stayed full",guide:"letter",image:"Two occupied slots in a ring.",
  question:"How can a receive leave the buffer full?",
  resolution:"The receiver copies the oldest value out and the blocked sender's value in at the same index.",
}
type Cue=[string,Cut["view"],string[],number?,Cut["camera"]?]
const shots:Shot[]=[]
function take(act:string,line:number,title:string,narration:string,onScreen:string,sound:Production["direction"]["sound"],cues:Cue[],hold=0.35){
  const direction={visual:title,onScreen,sound,hold}
  const passage={file:0,line,title,narration,direction}
  const {tracks}=storyboard([passage]).parse({tracks:[cues.map(([cue,view,labels,focus=0,camera="still"])=>({cue,view,labels,focus,camera}))]})
  shots.push({file:0,line,title,narration,production:{story,direction,act,cuts:tracks[0]}})
}
const a="A full channel",b="A sender goes to sleep",c="Two copies, one slot",d="A prediction"
const full=["A","B"],replaced=["C","B"]
take(a,36,"The channel that stayed full",
  "Here's a small puzzle from the Go runtime. Put two letters into a channel that holds exactly two. Take one out. Could that channel still be full, even before the waiting sender gets to run again?",
  "One open channel  ·  capacity 2","piano",[
    ["Here's","layers",["Sending goroutine","Channel","Receiving goroutine"],1,"withdraw"],
    ["Put two","ring",full],["Take one","split",["After a receive","One slot free","Still full"]],
  ],1.2)
take(a,43,"Start with an empty ring",
  "Start with both indices at zero. Send the letter A, then B goes into slot one. The write index wraps back to zero. The read index hasn't moved at all. Both point to the same cell. The count tells us the ring is full.",
  "sendx writes  ·  recvx reads","keys",[
    ["Start","state",["sendx=0","recvx=0","qcount=0"]],
    ["Send","ring",["A","–"]],["then B","ring",full,1],
    ["The write","ring",full,0],["The count","source",["recvx"]],
  ])
take(a,214,"A third send",
  "Now a third goroutine tries to send C. It's a blocking send, with no receiver waiting. Follow the runtime into the send function. It takes the channel lock, and checks that the channel is still open.",
  "G3 wants to send C","pulse",[
    ["Now","route",["G3","C","Channel"],1,"follow"],
    ["It's a","state",["block=true","recvq=empty","qcount=2"]],
    ["It takes","source",["lock(&c.lock)"]],
  ])
take(b,228,"Can C move right now?",
  "A waiting receiver could take a value directly. There isn't one. The other shortcut requires the count to be smaller than the capacity. Two is equal to two. Neither shortcut works.",
  "qcount < dataqsiz","keys",[
    ["A waiting","split",["Receiver?","Direct handoff","Check space"]],
    ["There isn't","split",["Receiver?","Direct handoff","Check space"],2],
    ["The other","source",["c.qcount < c.dataqsiz"]],
    ["Two is","split",["2 < 2","Write to buffer","Wait"],2],
  ])
take(b,258,"Where does C wait?",
  "There's no third slot hidden in the buffer. The runtime prepares a waiting record. One field points to the value the sender wants to send. Another identifies the goroutine that will have to wake up.",
  "The record points to C.","piano",[
    ["There's","ring",full],["The runtime","source",["mywg.elem.set(ep)"]],
    ["One field","state",["elem=address of C","g=G3"]],
    ["Another","state",["elem=address of C","g=G3"],1],
  ])
take(b,265,"The waiting record",
  "That record joins the send queue. Notice the distinction. The queue holds a record for a blocked send. The two actual buffer cells still contain A and B.",
  "sendq  ·  one waiting sender","keys",[
    ["That record","source",["c.sendq.enqueue(mywg)"]],
    ["The queue","queue",["G3's record"]],["The two","ring",full],
  ])
take(b,275,"A quiet moment",
  "Let's let the sender park before anything else happens. The parking operation releases the channel lock. For this example, nobody closes the channel and no other sender steps in.",
  "G3 parked  ·  buffer full","silence",[
    ["Let's","source",["gopark"]],["The parking","state",["G3=parked","lock=released"],1],
    ["For this","capacity",["Buffer=2/2"]],
  ],0.8)
take(c,595,"A receiver arrives",
  "Now another goroutine arrives to receive a letter. It takes the lock. Since the channel is open, the runtime looks for a waiting sender before it tries the ordinary buffered read. It finds our record.",
  "G1 receives  ·  G3 is waiting","pulse",[
    ["Now","route",["G1","Channel"],1,"follow"],["Since","source",["c.sendq.dequeue()"]],
    ["It finds","state",["record=G3","sendq=empty","qcount=2"]],
  ])
take(c,713,"Which letter comes out?",
  "Here's the catch. We found a sender with C, but A and B have been waiting longer. Which letter should the receiver get? The answer lives in one pointer. It points to the cell at the read index, zero.",
  "recvx = 0","piano",[
    ["Here's","split",["First result","C","A"]],
    ["The answer","source",["chanbuf(c, c.recvx)"]],["It points","ring",full],
  ],0.9)
take(c,720,"Copy out",
  "Because the receiver wants the value, the first copy moves A from slot zero into the receiver's destination. Keep your eye on that slot. The read index hasn't changed yet.",
  "First copy  ·  slot 0 to G1","keys",[
    ["Because","source",["typedmemmove"]],["the first","route",["A in slot 0","G1 receives A"],1,"follow"],
    ["Keep","ring",full],
  ])
take(c,723,"Copy in",
  "The next copy goes the other way. It takes C from the waiting sender and writes it into the very same slot. One value out. One value in. The count never had to change.",
  "Second copy  ·  C replaces A","bell",[
    ["The next","source",["wg.elem.get()"]],
    ["It takes","route",["G3 offers C","Slot 0"],1,"follow"],
    ["One value out","ring",replaced],["The count","capacity",["Buffer=2/2"]],
  ],0.6)
take(c,728,"One index follows the other",
  "Now the read index moves to one. Go sets the write index equal to it. Think about why. In a full ring, the oldest cell is also the one the next replacement will reuse.",
  "Next read  ·  slot 1","pulse",[
    ["Now","ring",replaced,1],["Go sets","source",["c.sendx = c.recvx"]],
    ["Think","state",["recvx=1","sendx=1","qcount=2"],1],
    ["In a full","ring",replaced,1],
  ])
take(d,738,"Ready to run",
  "Only after the copies does the runtime make the parked sender runnable. That means the scheduler can run it. There's no promise that it runs immediately. And our buffer is already full.",
  "Runnable does not mean running.","piano",[
    ["Only","source",["goready"]],["That means","route",["Parked","Runnable","Running"],1,"follow"],
    ["And our","ring",replaced,1],
  ])
take(d,605,"Predict the next value",
  "Freeze the picture. Slot zero holds C. Slot one holds B. If you receive again, what comes out next?",
  "Read index  ·  1","silence",[
    ["Freeze","buffer",replaced],["Slot one","buffer",replaced,1],
    ["If you","split",["Next receive","C","B"]],
  ],2)
take(d,607,"Read from the head",
  "It's B. There are no more waiting senders, so this time Go takes the ordinary buffer path. It reads slot one and wraps the index back to zero. Now there's just C. The order in memory changed. The order of delivery never did.",
  "Delivery order  ·  A, B, C","bell",[
    ["It's","split",["Next receive","C","B"],2],
    ["so this","source",["chanbuf(c, c.recvx)"]],
    ["It reads","ring",replaced,1],["and wraps","ring",["C","–"],0],
    ["The order of delivery","route",["A","B","C"],2,"follow"],
  ],1.3)
const id=await render(data,shots,console.log,new AbortController().signal,"golang/go")
for(const ext of ["mp4","txt","json","jpg","vtt"])await copyFile(storage+"/"+id+"."+ext,storage+"/Go-channels."+ext)
console.log(id)
