// yayix, all in memory
(function(){
"use strict";
var term=document.getElementById("unix-term"); if(!term) return;
var out=document.getElementById("unix-out");
var buf="";
var lineEl=document.getElementById("unix-line");
// how many characters fit on one line of this terminal, here and now
function termCols(){
 var fs=16,pad=38;
 try{var cs=getComputedStyle(term);fs=parseFloat(cs.fontSize)||16;
  pad=(parseFloat(cs.paddingLeft)||19)*2;}catch(e){}
 var w=term.clientWidth||640;
 return Math.max(30,Math.min(80,Math.floor((w-pad)/(fs*0.6))));
}
function termRows(){
 var lh=26,pad=32;
 try{var cs=getComputedStyle(term);lh=parseFloat(cs.lineHeight)||26;
  pad=(parseFloat(cs.paddingTop)||14)+(parseFloat(cs.paddingBottom)||18);}catch(e){}
 var h=term.clientHeight||0;
 if(!h)return 24;
 return Math.max(8,Math.min(60,Math.floor((h-pad)/lh)));
}
// word wrap, the way nroff filled a page: no line past the right edge
function wrapText(txt,cols){
 cols=cols||termCols();
 return txt.split("\n").map(function(line){
  if(line.length<=cols)return line;
  var indent=(line.match(/^ */)||[""])[0],words=line.trim().split(/ +/),out=[],cur=indent;
  words.forEach(function(w){
   while(w.length>cols-indent.length){ // one word longer than the line
    if(cur.trim()){out.push(cur);cur=indent;}
    out.push(indent+w.slice(0,cols-indent.length));w=w.slice(cols-indent.length);}
   if(cur.trim()&&cur.length+1+w.length>cols){out.push(cur);cur=indent+w;}
   else cur=cur.trim()?cur+" "+w:indent+w;});
  if(cur.trim()||!out.length)out.push(cur);
  return out.join("\n");
 }).join("\n");
}
// names in columns, like ls on a tty: fill the width, never past it
function columnize(items,cols){
 cols=cols||termCols();
 if(!items.length)return "";
 var w=Math.max.apply(null,items.map(function(x){return x.length;}))+2;
 var n=Math.max(1,Math.floor(cols/w)),out="";
 for(var i=0;i<items.length;i+=n){
  out+=items.slice(i,i+n).map(function(x,j,arr){
   return j===arr.length-1?x:x.padEnd(w);}).join("")+"\n";}
 return out;
}
var nextIno=2,epoch79=new Date(1979,0,1).getTime(),curOwner="root";
function F(content,mode){return{type:"f",content:content||"",mode:mode===undefined?0o644:mode,owner:curOwner,group:curOwner,mtime:epoch79,ino:nextIno++};}
function D(children,mode){return{type:"d",children:children||{},mode:mode===undefined?0o755:mode,owner:curOwner,group:curOwner,mtime:epoch79,ino:nextIno++};}
function DEV(name){return{type:"c",content:"",mode:0o666,owner:curOwner,group:curOwner,mtime:epoch79,ino:nextIno++,dev:name};}
function bin(names){var o={};names.forEach(function(n){o[n]=F("",0o755);});return D(o);}
var CMDS=["ls","ll","cd","pwd","cat","cp","mv","rm","mkdir","rmdir","echo","whoami","uname","ps","date","ed","chmod","chown","df","du","grep","wc","head","tail","clear","man","more","touch","help","sync","true","false","tty","who","env","set","ln","file","sleep","kill","test","cal","stty","od","strings","sort","uniq","tee","diff","find","mount","wall","mail","passwd","su","expr","umask","ioctl","sl","exit","logout","sh","awk","sed","mt","tar","dump","restor","jobs","nohup","nice","cc","fsck","mkfs","umount","crypt","yes","cron","update","at","uucp","uux","uustat","uucico","atrun","nm","size","strip","adb","ld","as","telnet"];
var BUILTINS=["cd","pwd","echo","set","umask","exit","logout","export","readonly","shift","break","continue","return","read","eval","trap","wait","jobs",":","."]; // these live in sh, the rest live in /bin
// fake fs
function freshFS(){return D({
 bin:bin(CMDS.filter(function(c){return BUILTINS.indexOf(c)<0&&c!=="uucico"&&c!=="atrun";})), // builtins have no file, they are sh itself
 dev:D({console:DEV("0, 0"),tty:DEV("2, 0"),tty0:DEV("2, 0"),null:DEV("1, 3"),rk0:DEV("0, 0"),rk1:DEV("0, 1"),mt0:DEV("3, 0")}),
 etc:D({
  passwd:F("root::0:0:the superuser:/:/bin/sh\ndaemon::1:1:system daemons:/:/bin/sh\nbin::2:2:binary owner:/bin:/bin/sh\nsys::3:3:system:/usr/sys:/bin/sh\nadm::4:4:accounting:/usr/adm:/bin/sh\nuucp::5:5:unix to unix copy:/usr/spool/uucppublic:/bin/sh\nnobody::32767:32767:unprivileged user:/nonexistent:/bin/sh\nyayo::1000:1000:Yayo:/usr/yayo:/bin/sh\n"),
  group:F("root::0:\ndaemon::1:\nbin::2:\nsys::3:\nadm::4:\nuucp::5:\nyayo::1000:\n"),
  motd:F("Yayix 2.0\n\nPlease log out when done.\n"),
  rc:F("echo 'booting yayix 2.0'\ndate\ncron\nupdate\n/usr/lib/uucp/uucico\n")
 }),
 tmp:D({},0o1777),
 usr:D({
  bin:bin(["ar","nroff","troff","lint","yacc","lex"]),
  lib:D({"libc.a":F("!<arch>\n",0o644),atrun:F("",0o755),uucp:D({uucico:F("",0o755),"L.sys":F("# system schedule device speed phone login\nresearch Any ACU 1200 5550101 ogin: uuresearch\ncbosgd Any ACU 1200 5550102 ogin: uucbosgd\ndecvax Never ACU 1200 5550103 ogin: uudecvax\n",0o644),"L-devices":F("ACU tty0 - 1200 Hayes\n",0o644)}),crontab:F("# minute hour day month weekday command\n* * * * * /usr/lib/atrun\n")}),
  man:D({man1:D({ls:F("LS(1)\n\nls - list contents of directory\n"),ed:F("ED(1)\n\ned - text editor\n")})}),
  spool:D({uucppublic:D({},0o1777),uucp:D({"LOGFILE":F("",0o644)},0o1777),at:D({},0o1777),mail:D({},0o1777)}),
  yayo:D({notes:F("observacion\npresencia\nintencion\ncalma\n")}),
  adm:D({}),sys:D({}),
  src:D({README:F("small tools, sharp edges.\n")})
 }),
 yayix:F("yayix kernel, pdp-11/70, text+data 64k\n"+"\u0000".repeat(4096),0o755),
 "README":F("yayix 2.0\n\nIt is a small system. It runs\nin your browser, and it does not\nleave it. I made it as a toy.\n\nIt has a shell, an editor, and\nsmall tools. It has a disk, a\ntape, and a console.\n\nI built it with plain HTML, CSS,\nand JavaScript. It runs in your\nbrowser, and it has no server.\nIts files live in memory, and a\nreload resets it.\n\n--\n\nCopyright (c) Yayo.\n\nIt is NOT UNIX V7. It is a toy\nkernel, and I call it Yayix. I\nmade it inspired by UNIX V7.\n\nI had the idea to put it inside\nmy personal blog, Yayo's Mind,\nbecause I am a big fan of the\nhistory of C, UNIX, BSD, SunOS,\nSolaris, IRIX, and Unix in\ngeneral.\n\nI made it between an LLM and me,\nwith my instructions and my\nknowledge of JavaScript. I will\nchange things in it myself in\nthe future, when I can. It is\nnot my number one priority now,\nbecause of my studies.\n\n-- Yayo\n"),
 notes:F("observacion\npresencia\nintencion\ncalma\n")
});}
var root=freshFS(), cwd="/", oldcwd="/", history=[], hpos=0, dead=false, ed=null, telnet=null;
// the neighbours. which of them answer is decided when the
// machine boots: some days nobody picks up, some days all do.
var TELNET_HOSTS={
 research:{machine:"PDP-11/70",users:["ken","dmr","guest"],
  motd:"research\n\nPlease log out when done.",
  files:{"/usr/guest/notes":"the network is the\ntelephone, for now.\n","/etc/motd":"research\n"}},
 cbosgd:{machine:"PDP-11/70",users:["mark","guest"],
  motd:"cbosgd\n\nPlease log out when done.",
  files:{"/usr/guest/notes":"columbus. the line\nis noisy today.\n","/etc/motd":"cbosgd\n"}},
 decvax:{machine:"VAX-11/780",users:["dec","guest"],
  motd:"decvax\n\nPlease log out when done.",
  files:{"/usr/guest/notes":"a vax. it feels\nlarge in here.\n","/etc/motd":"decvax\n"}},
 mhuxa:{machine:"PDP-11/70",users:["guest"],
  motd:"mhuxa\n\nPlease log out when done.",
  files:{"/usr/guest/notes":"murray hill.\n","/etc/motd":"mhuxa\n"}},
 ulysses:{machine:"PDP-11/70",users:["rob","guest"],
  motd:"ulysses\n\nPlease log out when done.",
  files:{"/usr/guest/notes":"no mail.\n","/etc/motd":"ulysses\n"}}};
var telnetUp=(function(){
 var names=Object.keys(TELNET_HOSTS),r=Math.random(),n;
 n=r<0.12?0:r<0.36?1:r<0.64?2:r<0.84?3:r<0.94?4:5;
 for(var i=names.length-1;i>0;i--){
  var j=Math.floor(Math.random()*(i+1)),t=names[i];
  names[i]=names[j];names[j]=t;}
 return names.slice(0,n);})();
(function(){var y=nodeAt("/usr/yayo");if(y){y.owner="yayo";y.group="yayo";y.children.notes.owner="yayo";y.children.notes.group="yayo";}})();
var phase="console", bootTimer=null, singleUser=false;
var moreState=null,captureDepth=0; // more pager, and stdout captured away from the tty
var lastStatus=0, nextPid=88, grepHit=false, umaskVal=0o022, mounts=[["/dev/rk0","/"]];
var env={HOME:"/",PATH:"/bin:/usr/bin",USER:"root",LOGNAME:"root",SHELL:"/bin/sh",TERM:"vt100",PWD:"/"};
var effGroup=null; // setgid execution, else the user primary group
// tty line discipline, the V7 way: erase # and kill @ by
// default, intr ^C, quit ^\, eof ^D, stop ^S, start ^Q.
// stty and ioctl share this one state; getty resets it sane.
var ttyS=ttyDefaults(), ttyHeld="";
function ttyDefaults(){return{baud:9600,echo:true,raw:false,
 cbreak:false,crmod:true,tabs:true,erase:"#",kill:"@",
 intr:"\x03",quit:"\x1c",eof:"\x04",start:"\x11",stop:"\x13",
 stopped:false};}
// devices have state, and the state is causal. mt0 is a reel:
// 2400 feet, 800 bpi, 45 ips forward, 150 ips rewind. pos is
// the next file; the physical position in inches is derived
// from the files before it, gaps and file marks included, so
// status, rewind and fsf can never disagree. rk0/rk1 are RK05
// packs: 203 cylinders, heads that sit where the last seek
// left them, and a pack that must spin up before it is ready.
var tape={online:false,pos:0,files:[]};
var disks={rk0:{size:4872,isize:304,dirty:false,dirtyBufs:0,formatted:true,orphans:[],
  spinning:true,cyl:0},
 rk1:{size:4872,isize:304,dirty:false,dirtyBufs:0,formatted:false,fs:null,
  mountPoint:null,saved:null,orphans:[],spinning:false,cyl:0}};
function markDirty(path,bufs){
 var abs=path?pathOf(path):cwd;
 var d=(disks.rk1.mountPoint&&(abs===disks.rk1.mountPoint||
   abs.indexOf(disks.rk1.mountPoint+"/")===0))?disks.rk1:disks.rk0;
 d.dirty=true;
 // modified buffers waiting for update/sync; the cache is
 // finite, so the count stops at its size
 d.dirtyBufs=Math.min(48,(d.dirtyBufs||0)+(bufs||1));
}
function clearDirty(name){
 if(name){disks[name].dirty=false;disks[name].dirtyBufs=0;return;}
 disks.rk0.dirty=false;disks.rk0.dirtyBufs=0;
 disks.rk1.dirty=false;disks.rk1.dirtyBufs=0;
}
// causal scarcity: 512-byte blocks, 64-byte inodes, 14-char names.
// usage is derived from the tree itself, so df, du, fsck and
// ENOSPC can never disagree. reload resets everything.
function indirectBlocks(b){
 if(b<=10)return 0;
 if(b<=138)return 1;
 return 2+Math.ceil((b-138)/128);}
function nodeBlocks(n){
 if(!n||n.type==="c")return 0;
 if(n.type==="d")
  return Math.max(1,Math.ceil((Object.keys(n.children).length+2)*16/512));
 var b=Math.ceil((n.content||"").length/512);
 return b+indirectBlocks(b);}
function diskOfPath(path){
 var abs=pathOf(path);
 if(disks.rk1.mountPoint&&(abs===disks.rk1.mountPoint||
   abs.indexOf(disks.rk1.mountPoint+"/")===0))return "rk1";
 return "rk0";}
function fsUsage(name){
 var disk=disks[name],seen=new Set(),blocks=0,inodes=0;
 function walk(n){
  if(!n||seen.has(n))return;
  if(name==="rk0"&&disks.rk1.mountPoint&&disks.rk1.fs&&
     n===nodeAt(disks.rk1.mountPoint)){
   // the mount point inode itself belongs to rk0, its
   // contents belong to rk1
   seen.add(n);inodes++;blocks+=1;return;}
  seen.add(n);inodes++;blocks+=nodeBlocks(n);
  if(n.type==="d")Object.keys(n.children).forEach(function(k){
   walk(n.children[k]);});}
 var top=name==="rk0"?root:disk.fs;
 if(top)walk(top);
 (disk.orphans||[]).forEach(walk);
 var cap=Math.max(0,disk.size-2-disk.isize);
 var ninodes=disk.isize*8;
 return{blocks:blocks,inodes:inodes,cap:cap,ninodes:ninodes,
  freeBlocks:Math.max(0,cap-blocks),
  freeInodes:Math.max(0,ninodes-inodes)};}
function noInodes(path){
 return fsUsage(diskOfPath(path)).freeInodes<=0;}
function dirNeedsBlock(parent){
 var n=Object.keys(parent.children).length+2;
 return Math.ceil((n+1)*16/512)>Math.ceil(n*16/512);}
function createCheck(path,parent,needBlocks){
 // returns an error string, or "" if the create can proceed
 var u=fsUsage(diskOfPath(path));
 if(u.freeInodes<=0)return path+": no inodes left on device\n";
 var need=(needBlocks||0)+(parent&&dirNeedsBlock(parent)?1:0);
 if(u.freeBlocks<need)return path+": no space left on device\n";
 return "";}
function openNode(n){if(n)n.open=(n.open||0)+1;}
function closeNode(n){
 if(!n||!n.open)return;
 n.open--;
 if(n.open<=0){
  ["rk0","rk1"].forEach(function(k){
   disks[k].orphans=(disks[k].orphans||[]).filter(function(x){
    return x!==n;});});}}
function orphanTree(n,diskName){
 if(!n)return;
 if(n.open>0&&disks[diskName].orphans.indexOf(n)<0)
  disks[diskName].orphans.push(n);
 if(n.type==="d")Object.keys(n.children).forEach(function(k){
  orphanTree(n.children[k],diskName);});}
function unlinkEntry(parent,name,path){
 var n=parent.children[name];
 if(!n)return null;
 delete parent.children[name];
 if(n.nlink&&n.nlink>1)n.nlink--;
 else orphanTree(n,diskOfPath(path||"/"));
 markDirty(path||cwd);
 return n;}
function ttyCharName(c){
 if(!c)return "undef";
 var n=c.charCodeAt(0);
 if(n===127)return "^?";
 if(n<32)return "^"+String.fromCharCode(n+64);
 return c;}
function ttyParseChar(v){
 if(v==="undef")return "";
 if(v.length===2&&v[0]==="^"){
  if(v[1]==="?")return "\x7f";
  var n=v[1].toUpperCase().charCodeAt(0)-64;
  return n>=0&&n<32?String.fromCharCode(n):null;}
 return v.length===1?v:null;}
// set modes from a list, stty style. returns the bad mode, or ""
function ttyModes(args){
 var speeds=["50","75","110","134","150","200","300","600",
  "1200","1800","2400","4800","9600","19200"];
 var chars=["erase","kill","intr","quit","eof","start","stop"];
 for(var i=0;i<args.length;i++){
  var a=args[i];
  if(a==="sane")ttyS=ttyDefaults();
  else if(a==="ek"){ttyS.erase="#";ttyS.kill="@";}
  else if(a==="echo")ttyS.echo=true;
  else if(a==="-echo")ttyS.echo=false;
  else if(a==="raw"||a==="-cooked"){ttyS.raw=true;ttyS.cbreak=false;}
  else if(a==="-raw"||a==="cooked"){ttyS.raw=false;ttyS.cbreak=false;}
  else if(a==="cbreak"){ttyS.cbreak=true;ttyS.raw=false;}
  else if(a==="-cbreak")ttyS.cbreak=false;
  else if(a==="crmod"||a==="-nl")ttyS.crmod=true;
  else if(a==="-crmod"||a==="nl")ttyS.crmod=false;
  else if(a==="tabs")ttyS.tabs=true;
  else if(a==="-tabs")ttyS.tabs=false;
  else if(speeds.indexOf(a)>=0)ttyS.baud=+a;
  else if(chars.indexOf(a)>=0){
   if(i+1>=args.length)return a;
   var c=ttyParseChar(args[++i]);
   if(c===null)return args[i];
   ttyS[a]=c;}
  else return a;}
 return "";}
function ttyMode(a){return ttyModes([a])==="";}
function ttyFlags(){
 var f=[ttyS.echo?"echo":"-echo"];
 if(ttyS.raw)f.push("raw");
 else if(ttyS.cbreak)f.push("cbreak");
 f.push(ttyS.crmod?"crmod":"-crmod");
 if(!ttyS.tabs)f.push("-tabs");
 if(ttyS.stopped)f.push("stopped");
 return f.join(" ");}
function ttyDescribe(){
 return "speed "+ttyS.baud+" baud; erase = "+
  ttyCharName(ttyS.erase)+"; kill = "+ttyCharName(ttyS.kill)+
  "; intr = "+ttyCharName(ttyS.intr)+"; quit = "+
  ttyCharName(ttyS.quit)+"; eof = "+ttyCharName(ttyS.eof)+
  "; start = "+ttyCharName(ttyS.start)+"; stop = "+
  ttyCharName(ttyS.stop)+"; "+ttyFlags();}
function promptStr(){
 if(telnet){
  if(telnet.stage==="login")return "login: ";
  if(telnet.stage==="pass")return "Password: ";
  if(telnet.stage==="escape")return "telnet> ";
  return "$ ";}
 return env.USER==="root"?"# ":"$ ";}
function users(){var n=null;try{n=root.children.etc.children.passwd;}catch(e){}var o={};if(!n||n.type!=="f")return o;n.content.split("\n").forEach(function(l){if(!l)return;var f=l.split(":");o[f[0]]={name:f[0],uid:+f[2],gid:+f[3],gecos:f[4],home:f[5],shell:f[6]};});return o;}
function groups(){var n=null;try{n=root.children.etc.children.group;}catch(e){}
 var o={};if(!n||n.type!=="f")return o;
 n.content.split("\n").forEach(function(l){if(!l)return;var f=l.split(":");
  o[f[0]]={name:f[0],gid:+f[2],members:(f[3]||"").split(",").filter(Boolean)};});
 return o;}
function primaryGroup(user){var u=users()[user];if(!u)return user;
 var g=groups();for(var k in g)if(g[k].gid===u.gid)return k;return user;}
function inGroup(gname){if(!gname)return false;
 if(effGroup&&effGroup===gname)return true;
 if(primaryGroup(env.USER)===gname)return true;
 var g=groups()[gname];return !!(g&&g.members.indexOf(env.USER)>=0);}
// mode bits, the V7 way: owner, group, other. root reads and
// writes anything, but to execute a file some x bit must be set.
function access(n,bit){ // bit 4 read, 2 write, 1 execute/search
 if(!n)return false;
 var user=(typeof env!=="undefined"&&env)?env.USER:"root";
 if(user==="root"){
  if(bit===1&&n.type==="f")return !!(n.mode&0o111);
  return true;}
 var shift=n.owner===user?6:(inGroup(n.group)?3:0);
 return !!((n.mode>>shift)&bit);}
function canRead(n){return access(n,4);}
function canWrite(n){return access(n,2);}
function canExec(n){return access(n,1);}
function canWriteDir(n){return n&&n.type==="d"&&access(n,2)&&access(n,1);}
function inheritGroup(node,parent){
 node.group=parent&&parent.mode&0o2000?parent.group:primaryGroup(env.USER);
 if(node.type==="d"&&parent&&parent.mode&0o2000)node.mode|=0o2000;}
function treeReadable(n){
 if(n.type==="f")return canRead(n);
 if(n.type!=="d")return true;
 if(!canRead(n)||!canExec(n))return false;
 return Object.keys(n.children).every(function(k){
  return treeReadable(n.children[k]);});}
function rmTreeOk(n){ // rm -r needs write+search in every directory
 if(n.type!=="d")return true;
 if(!canWriteDir(n))return false;
 return Object.keys(n.children).every(function(k){
  return !stickyBlock(n,n.children[k])&&rmTreeOk(n.children[k]);});}
function stickyBlock(parent,child){
 return !!(parent&&(parent.mode&0o1000)&&env.USER!=="root"&&
  child&&child.owner!==env.USER&&parent.owner!==env.USER);}
function parts(p){var a=(p&&p[0]==="/"?p:(cwd==="/"?"/"+(p||""):cwd+"/"+(p||""))).split("/"),o=[];a.forEach(function(x){if(!x||x===".")return;if(x==="..")o.pop();else o.push(x.slice(0,14));});return o;}
function pathOf(p){return "/"+parts(p).join("/");}
function nodeAt(p){var a=parts(p),n=root;
 for(var i=0;i<a.length;i++){
  if(!n||n.type!=="d")return null;
  if(!access(n,1))return null; // no search permission on the way
  if(!(a[i] in n.children))return null;
  n=n.children[a[i]];}
 return n;}
// like nodeAt, but says why: {node} or {denied:true}
function nodeChecked(p){var a=parts(p),n=root;
 for(var i=0;i<a.length;i++){
  if(!n||n.type!=="d")return{};
  if(!access(n,1))return{denied:true};
  if(!(a[i] in n.children))return{};
  n=n.children[a[i]];}
 return{node:n};}
function parentOf(p){var a=parts(p);if(!a.length)return null;var name=a.pop(),par=root;for(var i=0;i<a.length;i++){if(!par||par.type!=="d")return null;par=par.children[a[i]];}return{parent:par,name:name};}
function clone(n){var c=JSON.parse(JSON.stringify(n));
 (function fix(x){delete x.open;delete x.nlink;
  if(x.type==="d")Object.keys(x.children).forEach(function(k){
   fix(x.children[k]);});})(c);return c;}
function size(n){if(n.type==="f")return n.content.length;if(n.type==="d")return 512;return 0;}
function perm(n){var s=n.type==="d"?"d":(n.type==="c"?"c":"-"),m=n.mode;
 for(var i=8;i>=0;i--){s+=(m>>i&1)?"rwxrwxrwx"[8-i]:"-";}
 if(m&0o4000)s=s.slice(0,3)+(m&0o100?"s":"S")+s.slice(4);
 if(m&0o2000)s=s.slice(0,6)+(m&0o010?"s":"S")+s.slice(7);
 if(m&0o1000)s=s.slice(0,9)+(m&0o001?"t":"T");
 return s;}
function print(s){if(s===undefined||s==="")return null;var d=document.createElement("div");d.textContent=String(s).replace(/\n$/,"");out.appendChild(d);scroll();return d;}
function scroll(){term.scrollTop=out.children.length?term.scrollHeight:0;}
function clearScreen(){out.innerHTML="";term.scrollTop=0;}
var contBuf="";
function setPrompt(){
 var shown=ttyS.echo?buf:""; // -echo: the line is not echoed
 lineEl.textContent=phase==="boot"||phase==="wait"||phase==="panic"||phase==="run"?"":phase==="console"?"# "+buf+"\u2588":phase==="bootdev"?": "+buf+"\u2588":phase==="login"?"login: "+shown+"\u2588":(moreState&&!moreState.suspended)?morePromptText():(ed||dead?"":(contBuf?"> ":promptStr()))+shown+"\u2588";scroll();}
function incompleteInput(text){
 var stripped="",i=0,q=null;
 while(i<text.length){
  var c=text[i];
  if(q){if(c===q)q=null;i++;continue;}
  if(c==="'"||c==='"'||c==="`"){q=c;i++;continue;}
  if(c==="\\"){stripped+="  ";i+=2;continue;}
  stripped+=c;i++;}
 if(q)return true;
 var hd=stripped.match(/<<-?\s*'?([A-Za-z_]\w*)'?/g);
 if(hd){
  for(var h=0;h<hd.length;h++){
   var delim=hd[h].replace(/<<-?\s*'?/,"").replace(/'$/,"");
   var lines=text.split("\n");
   var found=false;
   for(var li=1;li<lines.length;li++)
    if(lines[li].replace(/^\t+/,"")===delim){found=true;break;}
   if(!found)return true;}
 }
 if(/(\|\||&&|\|)\s*$/.test(stripped))return true;
 function count(word){
  var m=stripped.match(new RegExp("(^|[\\s;|&()])"+word+"($|[\\s;|&()])","g"));
  return m?m.length:0;}
 if(count("if")>count("fi"))return true;
 if(count("for")+count("while")+count("until")>count("done"))return true;
 if(count("case")>count("esac"))return true;
 var opens=(stripped.match(/\{/g)||[]).length,closes=(stripped.match(/\}/g)||[]).length;
 if(opens>closes)return true;
 var po=(stripped.match(/\(/g)||[]).length,pc=(stripped.match(/\)/g)||[]).length;
 if(po>pc)return true;
 return false;
}
function expandVars(t){
 return t.replace(/\$\{(\w+)\}|\$(\w+|\?|\$|0)/g,function(m,a,b){
  var k=a||b;
  if(k==="?")return String(lastStatus);
  if(k==="$")return "42";
  if(k==="0")return "sh";
  if(k==="PWD")return cwd;
  return env[k]||"";
 });
}
function glob(pat){
 var slash=pat.lastIndexOf("/"),dir=slash>=0?pat.slice(0,slash)||"/":".",base=slash>=0?pat.slice(slash+1):pat;
 var n=nodeAt(dir);if(!n||n.type!=="d"||!canRead(n))return null;
 var re=new RegExp("^"+base.replace(/[.+^${}()|[\]\\]/g,"\\$&").replace(/\*/g,".*").replace(/\?/g,".")+"$");
 var hits=Object.keys(n.children).filter(function(name){
  if(name[0]==="."&&base[0]!==".")return false;
  return re.test(name);
 }).sort();
 if(!hits.length)return null;
 return hits.map(function(name){return slash>=0?(dir==="/"?"/"+name:dir+"/"+name):name;});
}
function tokenize(s){
 var o=[],cur="",q=null,started=false,noGlob=false;
 function push(){
  if(!started)return;
  if(!noGlob&&/[*?[]/.test(cur)){var g=glob(cur);if(g){o=o.concat(g);cur="";started=false;noGlob=false;return;}}
  o.push(cur);cur="";started=false;noGlob=false;
 }
 for(var i=0;i<s.length;i++){var c=s[i];
  if(q==="'"){if(c==="'")q=null;else cur+=c;}
  else if(q==='"'){
   if(c==='"')q=null;
   else if(c==="\\"&&(s[i+1]==='"'||s[i+1]==="$"||s[i+1]==="\\"))cur+=s[++i];
   else if(c==="$"){var m=s.slice(i).match(/^\$\{?\w+\}?|^\$[?$0]/);if(m){cur+=expandVars(m[0]);i+=m[0].length-1;}else cur+=c;}
   else cur+=c;
  }
  else if(c==="'"||c==='"'){q=c;started=true;noGlob=true;}
  else if(c==="\\"){if(i+1<s.length)cur+=s[++i];started=true;noGlob=true;}
  else if(/\s/.test(c))push();
  else if(c==="$"){var m2=s.slice(i).match(/^\$\{?\w+\}?|^\$[?$0]/);if(m2){cur+=expandVars(m2[0]);i+=m2[0].length-1;}else cur+=c;started=true;}
  else{cur+=c;started=true;}
 }
 push();return o;
}
function splitOutside(s,sep){
 var o=[],cur="",q=null;
 for(var i=0;i<s.length;i++){var c=s[i];
  if(q){cur+=c;if(c===q)q=null;}
  else if(c==="\\"&&i+1<s.length){cur+=c+s[++i];}
  else if(c==="'"||c==='"'){q=c;cur+=c;}
  else if(c===sep){o.push(cur);cur="";}
  else cur+=c;
 }
 o.push(cur);return o;
}
var MAN={
 ls:"LS(1)\n\nls [-ladrFist] [name ...]\n\nList the contents of directories, or\ninformation about the named files.\n-l long form. -a all entries. -d the\ndirectory itself. -r reverse order.\n-F mark directories with / and\nexecutable files with *. -i print\ninode number. -s print size in blocks.\n-t sort by time modified.",
 ll:"LL(1)\n\nll [name ...]\n\nLong listing. Same as ls -l.",
 cd:"CD(1)\n\ncd [directory]\n\nChange working directory. With no\nargument, go to $HOME. cd - returns\nto the previous directory.",
 pwd:"PWD(1)\n\npwd\n\nPrint the name of the working\ndirectory.",
 cat:"CAT(1)\n\ncat [file ...]\n\nRead each file in turn and write it\non the standard output. With no\nfile, read the standard input.",
 cp:"CP(1)\n\ncp [-r] file1 file2\ncp [-r] file ... directory\n\nCopy file1 to file2. With -r, copy\ndirectories and their contents.",
 mv:"MV(1)\n\nmv file1 file2\nmv file ... directory\n\nMove or rename files. Moving across\nfile systems copies, then unlinks.",
 rm:"RM(1)\n\nrm [-rf] file ...\n\nRemove the entries for the named\nfiles. -r remove directories and\ntheir contents. -f do not complain\nabout files that do not exist.",
 mkdir:"MKDIR(1)\n\nmkdir directory ...\n\nMake directories.",
 rmdir:"RMDIR(1)\n\nrmdir directory ...\n\nRemove empty directories.",
 echo:"ECHO(1)\n\necho [-n] [arg ...]\n\nWrite the arguments, separated by\nblanks, followed by a newline.\n-n suppress the newline. The escapes\n\\n, \\t, \\c and \\\\ are recognised.",
 whoami:"WHOAMI(1)\n\nwhoami\n\nPrint the effective user name.",
 uname:"UNAME(1)\n\nuname [-asnrvm]\n\nPrint system identification. -s\nsystem name, -n node name, -r\nrelease, -v version, -m machine,\n-a all of these.",
 ps:"PS(1)\n\nps [-auxl]\n\nPrint process status. STAT is R\nrunning, S sleeping, T stopped,\nZ zombie, W swapped out. -a all\nprocesses on this terminal, -x\nthose without a terminal too, -u\nuser form with %CPU, SZ and TIME,\n-l long form with ppid and nice.",
 date:"DATE(1)\n\ndate [+format]\n\nPrint the date and time. With a\nformat beginning with +, print in\nthe form given; %y %m %d %H %M %S\nand the like are replaced.",
 ed:"ED(1)\n\ned [file]\n\nLine editor. Commands a i c d m p n\ns w e f r q Q. . is the current\nline, $ the last, % all lines.\n? means an error; h explains it.\n!command runs a shell command.",
 chmod:"CHMOD(1)\n\nchmod mode file ...\n\nChange the mode of files. Mode may\nbe octal (644, 755, 4755 setuid,\n2755 setgid, 1755 sticky), symbolic\n(u+x, go-w, a=r, u+s), or written\nas ls writes it (rwxr-xr-x). Only\nthe owner, or the super-user, may\nchange the mode of a file.",
 chown:"CHOWN(1)\n\nchown owner[.group] file ...\n\nChange owner, and group if given.\nOnly the super-user may do this.",
 df:"DF(1)\n\ndf [file]\n\nPrint the number of free blocks on\na file system. With no argument,\nall mounted file systems.",
 du:"DU(1)\n\ndu [-as] [name ...]\n\nPrint disk usage in 512-byte blocks.\n-a give an entry for each file.\n-s give only the total.",
 grep:"GREP(1)\n\ngrep [-nivcl] pattern [file ...]\n\nPrint lines matching the pattern.\n-n number the lines. -i ignore case.\n-v print lines that do not match.\n-c print a count only. -l print the\nnames of files with matches.\nExit status 1 if no line matches.",
 wc:"WC(1)\n\nwc [-lwc] [file ...]\n\nCount lines, words and characters.\n-l lines only, -w words only,\n-c characters only.",
 head:"HEAD(1)\n\nhead [-n] [file]\n\nPrint the first n lines of a file.\nThe default is 10.",
 tail:"TAIL(1)\n\ntail [-n] [file]\ntail [+n] [file]\n\nPrint the last n lines of a file,\nor, with +n, from line n to the end.\nThe default is 10 lines.",
 clear:"CLEAR(1)\n\nclear\n\nClear the terminal screen.",
 man:"MAN(1)\n\nman command\n\nPrint the manual page for command.",
 more:"MORE(1)\n\nmore [-dflpcsu] [-lines] [+line]\n     [+/pattern] [file ...]\n\nRead files and print them a screen\nat a time. Space prints the next\nscreen, return one more line, q\nquits, /pattern searches, n repeats\nthe search, = prints the line\nnumber, b goes back, h prints help,\nv edits the file with ed,\n!command runs a shell command.",
 touch:"TOUCH(1)\n\ntouch file ...\n\nCreate the files if they do not\nexist; otherwise update their\ntimes to the present.",
 tty:"TTY(1)\n\ntty\n\nPrint the name of the terminal.",
 who:"WHO(1)\n\nwho\n\nPrint who is logged in, on which\nterminal, and since when.",
 env:"ENV(1)\n\nenv\n\nPrint the environment.",
 set:"SET(1)\n\nset\n\nPrint the shell variables and their\nvalues. A shell built-in command.",
 ln:"LN(1)\n\nln file1 file2\n\nMake a hard link. Both names then\nrefer to the same file. Links may\nnot cross file systems.",
 file:"FILE(1)\n\nfile name ...\n\nExamine each file and print what\nkind of file it appears to be.",
 sleep:"SLEEP(1)\n\nsleep seconds\n\nSuspend execution for the given\nnumber of seconds.",
 kill:"KILL(1)\n\nkill [-signal] pid ...\nkill -l\n\nSend a signal to processes. The\nsignal may be a number or a name,\nas in -9 or -KILL; the default is\nTERM. Signal 0 tests whether the\nprocess exists. Pid 0 means the\nbackground jobs of this shell.\n-l lists the signal names.",
 test:"TEST(1)\n\ntest expression\n\nEvaluate the expression and return\nstatus 0 if true, 1 if false.\n-f file, -d directory, -e exists,\n-z empty string, -n non-empty,\ns1 = s2, s1 != s2, n1 -eq n2 and\nthe like.",
 help:"HELP(1)\n\nhelp\n\nList the commands in /bin.",
 sync:"SYNC(1)\n\nsync\n\nWrite all modified file system\nbuffers to disk.",
 cal:"CAL(1)\n\ncal [month] year\n\nPrint a calendar. Month is 1 to 12,\nyear 1 to 9999. With one argument\nit is the year.",
 stty:"STTY(1)\n\nstty [modes]\n\nPrint or set terminal modes. With\nno modes, print them. In cooked\nmode erase # deletes a character\nand kill @ deletes the line; \\# and\n\\@ are taken literally. Modes: sane,\nek, echo, -echo, raw, -raw, cooked,\ncbreak, -cbreak, crmod, -crmod, nl,\ntabs, -tabs, a speed (110 300 1200\n2400 4800 9600 19200), and erase,\nkill, intr, quit, eof, start or stop\nfollowed by a character, ^X, or\nundef. ^S stops output, ^Q starts\nit again. In raw mode there is no\nediting and no signals; in cbreak\nmode characters are read one at a\ntime and signals still work.",
 od:"OD(1)\n\nod [-bcdox] [file]\n\nDump a file. -b bytes in octal,\n-c characters, -d decimal words,\n-o octal words, -x hexadecimal.",
 strings:"STRINGS(1)\n\nstrings [file ...]\n\nPrint the printable strings found\nin a file.",
 sort:"SORT(1)\n\nsort [-rnu] [file ...]\n\nSort lines. -r reverse the order,\n-n sort by numeric value, -u print\nonly one of each run of equal lines.",
 uniq:"UNIQ(1)\n\nuniq [-cdu] [file]\n\nPrint the file with repeated\nadjacent lines removed. -c prefix\ncounts, -d print only repeated\nlines, -u only lines not repeated.",
 tee:"TEE(1)\n\ntee [-a] [file ...]\n\nCopy the standard input to the\nstandard output and to each file.\n-a append to the files.",
 diff:"DIFF(1)\n\ndiff file1 file2\n\nPrint the differences between two\nfiles, in normal form. Exit status\n1 if the files differ.",
 find:"FIND(1)\n\nfind path ... [-name pattern]\n     [-type f|d] [-print]\n\nWalk the file trees named and print\nthe names that match. -name matches\nthe last component, -type f files\nonly, -type d directories only.",
 mount:"MOUNT(8)\n\nmount [device directory]\n\nWith no arguments, list the mounted\nfile systems. With arguments, mount\nthe file system on device at the\ndirectory.",
 wall:"WALL(1)\n\nwall\n\nRead a message from the standard\ninput and write it to all terminals.",
 mail:"MAIL(1)\n\nmail [user ...]\n\nWith no argument, read your mail.\nWith a user name, send the standard\ninput to that user as mail. A name\nwith ! in it, as in research!ken,\nis sent by uucp; it is queued, and\ntravels when the call is made.",
 at:"AT(1)\n\nat time [file]\nat -l\nat -r job ...\n\nRun commands at a later time. The\ncommands are read from file, or the\nstandard input. Time may be 1730,\n17:30, noon, midnight, tomorrow, or\nnow + 10 minutes. -m mails any\noutput. -l lists your jobs; -r\nremoves them. Jobs are kept in\n/usr/spool/at and run by atrun.",
 atrun:"ATRUN(8)\n\natrun\n\nRun at jobs that are due. cron\nruns it every minute.",
 uucp:"UUCP(1)\n\nuucp [-m] file system!file\n\nCopy a file to another system.\nThe request is queued in\n/usr/spool/uucp; uucico makes the\ncall. A destination of ~/file is\nput in the public directory there.\n-m mails a note when it is sent.",
 uux:"UUX(1)\n\nuux system!command [arg ...]\n\nQueue a command for another system,\nwith the standard input as its\ninput. Mail is sent this way, as\nuux system!rmail user.",
 uustat:"UUSTAT(1)\n\nuustat [-k job]\n\nPrint the uucp queue: job, system,\nwhat is waiting, and why. -k kills\na job of your own.",
 uucico:"UUCICO(8)\n\nuucico [-r1]\n\nThe uucp daemon. It reads the\nqueue in /usr/spool/uucp and calls\nthe systems named in\n/usr/lib/uucp/L.sys, at the times\nthat file allows. A system that is\nnot in L.sys is not called; its\njobs wait in the queue.", telnet:"TELNET(1)\n\ntelnet host\n\nTalk to another system over\nthe network. The far system\nasks for a login name, as its\nown console would. The escape\ncharacter is ^]; at the telnet>\nprompt, close ends the call.\nA system that does not answer\nis not up, or the line is down.",
 passwd:"PASSWD(1)\n\npasswd [user]\n\nChange a password. A user may\nchange only his own; the super-user\nmay change any.",
 su:"SU(1)\n\nsu [-] [user]\n\nBecome another user. The default is\nthe super-user. With -, set HOME\nand change to that directory.",
 expr:"EXPR(1)\n\nexpr arg ...\n\nEvaluate the expression and print\nthe result. Operators + - * / %,\n= != < <= > >=, and the functions\nlength, substr, index and match.",
 umask:"UMASK(1)\n\numask [mask]\n\nPrint or set the file creation mask,\nin octal. A shell built-in command.",
 ioctl:"IOCTL(2)\n\nioctl device request [args]\n\nControl a device. For a terminal:\nTIOCGETP, TIOCSETP, TIOCGWINSZ,\nFIONREAD. For a disk: DKIOCINFO,\nDKIOCGSIZE. For a tape: MTIOCGET,\nMTIOCONL, MTIOCOFFL, MTIOCREW,\nMTIOCEOF.",
 exit:"EXIT(1)\n\nexit [n]\n\nLeave the shell with status n.\nA shell built-in command.",
 logout:"LOGOUT(1)\n\nlogout\n\nLog out.\nA shell built-in command.",
 sh:"SH(1)\n\nsh [-c command] [file [args]]\n\nCommand interpreter. Variables,\npositional parameters $1 to $9,\n$# $? $$ $! $*, export, readonly,\nshift, set, if, for, while, until,\ncase, functions, command\nsubstitution with `command`,\nhere-documents with <<EOF,\nredirection > >> < 2>, pipes,\n&& || ; and & for background,\nsubshells ( ), grouping { },\nquoting and file name generation\nwith * ? and [...]. The built-in\ncommands include cd, exit, exec,\neval, read, trap, umask and wait.",
 awk:"AWK(1)\n\nawk [-F c] 'program' [file ...]\n\nPattern scanning and processing.\nA program is pattern { action }\npairs, with BEGIN and END. $0 is\nthe whole line, $1 and on are the\nfields; NF, NR, FS and OFS are\nbuilt in. print, printf, variables,\narrays, regular expressions, ~ and\n!~, split and substr are provided.",
 sed:"SED(1)\n\nsed [-n] script [file ...]\n\nStream editor. Commands include\ns/old/new/g, d, p, q, n, N, y///,\na\\, i\\ and c\\, with addresses: a\nline number, $, /regular\nexpression/, and ranges. The hold\nspace is worked with h H g G x;\nbranching is b and t. -n suppresses\nthe usual printing of lines.",
 export:"EXPORT(1)\n\nexport [name[=value] ...]\n\nMark variables to be passed in the\nenvironment of commands run by the\nshell. A shell built-in command.",
 shift:"SHIFT(1)\n\nshift [n]\n\nShift the positional parameters\nleft by n places. The default is 1.\nA shell built-in command.",
 read:"READ(1)\n\nread name ...\n\nRead one line from the standard\ninput and assign its words to the\nnamed variables. A shell built-in\ncommand.",
 eval:"EVAL(1)\n\neval [arg ...]\n\nRead the arguments as a command and\nexecute it. A shell built-in\ncommand.",
 trap:"TRAP(1)\n\ntrap [command signal ...]\n\nRun command when one of the signals\narrives. An empty command ignores\nthe signal; - restores the default\naction; signal 0 is taken on exit\nfrom the shell. With no arguments,\nlist the traps in force. KILL and\nSTOP cannot be trapped.\nA shell built-in command.",
 wait:"WAIT(1)\n\nwait [pid ...]\n\nWait for background jobs to finish.\nWith no pid, wait for all of them\nand return status 0. With a pid,\nreturn its exit status, or 128 plus\nthe signal number if it was killed\nby a signal. A shell built-in\ncommand.",
 jobs:"JOBS(1)\n\njobs [-l]\n\nList the background jobs of this\nshell: job number, process id,\nstate and command. -l prints the\nprocess id as well. A shell\nbuilt-in command.",
 nohup:"NOHUP(1)\n\nnohup command [arg ...]\n\nRun a command so that it ignores\nthe hangup signal. Output is\nappended to nohup.out unless it is\nredirected.",
 nice:"NICE(1)\n\nnice [-number] command [arg ...]\n\nRun a command at lower priority.\nThe default increment is 10. Only\nthe super-user may use a negative\nnumber, to raise priority.",
 break:"BREAK(1)\n\nbreak [n]\n\nLeave the enclosing for or while\nloop, or n levels of loops.\nA shell built-in command.",
 continue:"CONTINUE(1)\n\ncontinue [n]\n\nResume the next iteration of the\nenclosing loop, or of the nth\nenclosing loop. A shell built-in\ncommand.",
 return:"RETURN(1)\n\nreturn [n]\n\nReturn from a shell function with\nstatus n. A shell built-in command.",
 mt:"MT(1)\n\nmt [-f device] command [count]\n\nControl a magnetic tape. Commands:\nonline, offline, rewind, fsf, bsf,\neof, eom, erase and status. The\ndefault device is /dev/mt0, a 2400\nfoot reel at 800 bpi. The tape\nmust be put online before use; it\nloads at the load point. Reading\nor writing moves the tape past a\nfile mark; writing truncates\nwhatever followed on the tape.\nStatus reports the file and the\ndistance from the load point.\nRewind and spacing take time in\nproportion to the tape moved.",
 tar:"TAR(1)\n\ntar key [name ...]\n\nTape archive. The key is c to\ncreate, x to extract, t to list the\ncontents, r to append, with v for\nverbose and f to name the archive\nfile. Without f the archive is the\ntape, /dev/mt0. Directories are\ntaken with all their contents.\n  tar cf /dev/mt0 file ...\n  tar tf /dev/mt0\n  tar xf /dev/mt0 [name ...]",
 dump:"DUMP(8)\n\ndump [level]f archive file-system\n\nCopy a file system to tape. Level 0\nis a complete dump. The tape must\nbe online.\n  dump 0f /dev/mt0 /",
 restor:"RESTOR(8)\n\nrestor key archive\n\nRestore a file system from a dump\ntape. The key is r to restore, t to\nlist, x to extract named files, and\nf to name the archive. Restoring is\ndone into the current directory.",
 cc:"CC(1)\n\ncc [-c] [-S] [-E] [-O] [-o name]\n   file.c ... [-lm]\n\nC compiler. cc hello.c compiles and\nloads, leaving the result in a.out.\n-c compile only, leaving .o files.\n-S leave assembly language in .s\nfiles. -E run the preprocessor only.\n-O optimise. -o name the output.\n-lm search the mathematics library.",
 as:"AS(1)\n\nas [-o name] file.s ...\n\nAssembler. The result is left in\nfile.o, a relocatable object.",
 ld:"LD(1)\n\nld [-o name] file.o ... [-lm]\n\nLink editor. It combines objects\nand libraries into a.out.",
 nm:"NM(1)\n\nnm [file ...]\n\nPrint the symbol table of an\nobject or executable file.",
 size:"SIZE(1)\n\nsize [file ...]\n\nPrint the text, data and bss\nsizes of an object file.",
 strip:"STRIP(1)\n\nstrip file ...\n\nRemove the symbol table from\nan object or executable file.",
 adb:"ADB(1)\n\nadb [objfil [corfil]]\n\nDebugger. Requests are read from\nthe standard input. $r prints the\nregisters, $c a stack trace, $q\nquits. address?i disassembles,\naddress/o prints a word in octal.",
 fsck:"FSCK(8)\n\nfsck [-yn] [device]\n\nCheck a file system, phase by phase,\nand repair it. The default device\nis /dev/rk0. -y answer yes to every\nquestion. -n make no repairs. A\nfile system marked dirty is repaired\nand marked clean.",
 mkfs:"MKFS(8)\n\nmkfs device [blocks]\n\nMake a file system on a device, of\nthe given number of blocks. The\nroot device is mounted, and mkfs\nrefuses it.",
 umount:"UMOUNT(8)\n\numount device\numount directory\n\nUnmount a file system.",
 crypt:"CRYPT(1)\n\ncrypt [-d] key\n\nEncipher the standard input to the\nstandard output with a rotor machine\nset by an eight-character key.\n-d deciphers. A wrong key produces\nrubbish, without complaint.",
 yes:"YES(1)\n\nyes [string]\n\nPrint the string, or y if none is\ngiven, over and over until killed.\nOnly the first argument is used.",
 cron:"CRON(8)\n\ncron\n\nClock daemon, started from /etc/rc.\nEvery minute it reads\n/usr/lib/crontab and runs the\ncommands that are due, as the\nsuper-user. Each line of the file\ngives minute, hour, day of month,\nmonth, day of week and command;\n* matches any value. Output from\na command is mailed to the\nsuper-user.",
 update:"UPDATE(8)\n\nupdate\n\nDaemon started from /etc/rc. Every\n30 seconds it writes modified file\nsystem buffers to disk, as sync\ndoes, so that little is lost if the\nmachine is halted.",
 sl:"SL(1)\n\nsl [-alFe]\n\nSteam locomotive. You meant ls,\ndidn't you? -a accident, -l little,\n-F fly, -e let ^C stop it."};
function panicText(msg){
 dead=true;phase="panic";
 return "__PANIC__\npanic: "+msg+"\nsyncing disks... done\n\nhalted. reload to reboot.\n";
}
// how long the panic sync takes: a base for the superblocks,
// then each modified buffer is a write and the heads travel
// from wherever the last seek left them. scaled down from
// the real pack, capped, so a dirty machine pauses longer
// than a clean one but nobody waits out a real sync.
function panicSyncMs(){
 var bufs=0,seek=0;
 ["rk0","rk1"].forEach(function(k){
  var d=disks[k];
  if(k==="rk1"&&!d.mountPoint&&!d.dirty)return;
  var b=d.dirtyBufs||(d.dirty?4:0);
  bufs+=b;
  if(b)seek+=d.cyl||0;
 });
 return Math.min(5000,1400+bufs*110+seek*2);
}
var panicShown=false;
// a panic is never silent, and never instant: the panic line,
// then syncing disks... while the buffers go out, done when
// they are out, a breath, then halted. keyboard dead until
// reload, no prompt after. era style.
function showPanic(text){
 dead=true;phase="panic";moreState=null;ed=null;
 if(panicShown)return;
 panicShown=true;
 var body=String(text||"").replace(/^\n+/,"").replace(/\n+$/,"");
 var line="panic: root file system gone";
 body.split("\n").forEach(function(l){
  if(l.indexOf("panic:")===0)line=l;});
 print(line);
 var syncLine=print("syncing disks...");
 lineEl.textContent="";
 scroll();
 if(window.requestAnimationFrame)
  requestAnimationFrame(function(){scroll();});
 var syncMs=panicSyncMs();
 setTimeout(function(){
  clearDirty();
  if(syncLine)syncLine.textContent="syncing disks... done";
  scroll();
  setTimeout(function(){
   print(" ");
   print("halted. reload to reboot.");
   lineEl.textContent="";
   scroll();
  },1200+Math.round(syncMs/10));
 },syncMs);
}

// magnetic tape, mt0. a file mark ends each file on the tape.
// records are 512 bytes with an inter-record gap; a file mark
// takes room too. time is scaled down from the real drive,
// but always in proportion to the tape that must move.
var TAPE_INCHES=2400*12; // one reel
function tapeFileBytes(f){
 if(f.kind==="raw")return f.data.length;
 return f.entries.reduce(function(a,e){
  return a+512+(e.type==="f"?e.content.length:0);},0);}
function tapeFileInches(f){
 var b=tapeFileBytes(f);
 return b/800+Math.max(1,Math.ceil(b/512))*0.6+3.5;}
function tapeInches(upto){
 var n=upto===undefined?tape.pos:upto,sum=0;
 for(var i=0;i<n&&i<tape.files.length;i++)
  sum+=tapeFileInches(tape.files[i]);
 return sum;}
function tapeFeet(upto){return Math.floor(tapeInches(upto)/12);}
function tapeMoveMs(inches,ips){ // scaled 4:1, never instant
 return Math.round(240+inches/ips*250);}
function tapeStatus(){
 if(!tape.online)return "mt0: offline, no tape\n";
 return "mt0: online, file "+tape.pos+" of "+tape.files.length+
  ", "+tapeFeet()+" feet from load point"+
  (tape.pos===0?", at load point":"")+
  (tape.pos>=tape.files.length?", at end of recorded tape":"")+"\n";}
// RK05: 203 cylinders, 2 heads, 12 sectors a track. a file
// lives at a fixed block, so it lives at a fixed cylinder;
// the heads travel there and stay there. seek is 10 ms
// track to track, 85 ms across the pack, plus rotation.
function cylOfPath(path){
 var a=pathOf(path),h=0;
 for(var i=0;i<a.length;i++)h=(h*31+a.charCodeAt(i))>>>0;
 return Math.floor((h%4872)/24);}
function diskSeekMs(name,path){
 var d=disks[name],target=cylOfPath(path||"/");
 var dist=Math.abs(target-d.cyl);d.cyl=target;
 return Math.round(22+dist*75/202);}
function spinUpMs(name){ // first touch of a cold pack
 var d=disks[name];
 if(d.spinning)return 0;
 d.spinning=true; // it spins up even if the command is cut
 return 1400;}
function tapeCheck(cmd){
 if(!nodeAt("/dev/mt0")){lastStatus=1;return cmd+": /dev/mt0: no such file or directory\n";}
 if(!tape.online){lastStatus=1;return cmd+": /dev/mt0: offline, no tape\n";}
 return "";
}
function tapeWrite(file){ // writing cuts the tape here, the rest is gone
 tape.files=tape.files.slice(0,tape.pos);
 var room=TAPE_INCHES-tapeInches();
 if(tapeFileInches(file)>room){
  lastStatus=1;
  if(file.kind==="raw"&&room>4){ // what fits, stays; the rest is lost
   var keep=Math.max(0,Math.floor((room-3.5)*800/1.94));
   tape.files.push({kind:"raw",data:file.data.slice(0,keep)});
   tape.pos=tape.files.length;}
  return "mt0: end of tape, write error\n";}
 tape.files.push(file);tape.pos=tape.files.length;
 return "";
}
function tapeRead(cmd,kind){
 var bad=tapeCheck(cmd);if(bad)return{error:bad};
 if(tape.pos>=tape.files.length){
  lastStatus=1;return{error:cmd+": /dev/mt0: end of tape, read error\n"};}
 var f=tape.files[tape.pos];
 if(kind&&f.kind!==kind){lastStatus=1;
  return{error:cmd+": /dev/mt0: not a "+kind+" archive, read error\n"};}
 tape.pos++; // past the file mark
 return{file:f};
}
function tapeRaw(f){
 if(f.kind==="raw")return f.data;
 return f.entries.map(function(e){
  return e.name+"\n"+(e.type==="f"?e.content:"");}).join("");
}
function collectEntries(paths,cmd,relative){
 var entries=[],err="";
 function walk(path,name,node){
  if(node.type==="f"&&!canRead(node)){
   err+=cmd+": "+path+": permission denied\n";return;}
  entries.push({name:name,type:node.type,mode:node.mode,
   owner:node.owner||"root",group:node.group||node.owner||"root",
   mtime:node.mtime||epoch79,
   content:node.type==="f"?node.content:""});
  if(node.type==="d"){
   if(!canRead(node)||!canExec(node)){
    err+=cmd+": "+path+": permission denied\n";return;}
   Object.keys(node.children).sort().forEach(function(k){
    walk(path==="/" ?"/"+k:path+"/"+k,
         name==="."?k:(name.replace(/\/$/,"")+"/"+k),node.children[k]);});}
 }
 paths.forEach(function(a){
  var n=nodeAt(a);
  if(!n){err+=cmd+": "+a+": no such file or directory\n";return;}
  var name=relative?".":(pathOf(a).replace(/^\//,"")||".");
  if(n.type==="d"&&name!==".")name+="/";
  walk(pathOf(a),name,n);
 });
 return{entries:entries,err:err};
}
function extractEntries(entries,filter){
 var out="",count=0;
 entries.forEach(function(e){
  var clean=e.name.replace(/^\//,"").replace(/\/$/,"");
  if(filter&&filter.length&&!filter.some(function(f){
   var fc=f.replace(/^\//,"").replace(/\/$/,"");
   return clean===fc||clean.indexOf(fc+"/")===0;}))return;
  if(clean==="."||clean===""){count++;return;}
  var segs=clean.split("/").filter(function(x){
   return x&&x!=="."&&x!=="..";}).map(function(x){
   return x.slice(0,14);});
  if(!segs.length)return;
  var dir=cwd;
  for(var i=0;i<segs.length-1;i++){
   var dn=nodeAt(dir==="/"?"/"+segs[i]:dir+"/"+segs[i]);
   if(!dn){var pp=parentOf(dir==="/"?"/"+segs[i]:dir+"/"+segs[i]);
    if(!pp||!pp.parent)return;
    var ce3=createCheck(dir==="/"?"/"+segs[i]:dir+"/"+segs[i],pp.parent,1);
    if(ce3){out+=ce3;return;}
    var nd=D({},0o755);nd.owner=e.owner;nd.group=e.group;
    pp.parent.children[pp.name]=nd;dn=nd;}
   if(dn.type!=="d")return;
   dir=dir==="/"?"/"+segs[i]:dir+"/"+segs[i];
  }
  var target=dir==="/"?"/"+segs[segs.length-1]:dir+"/"+segs[segs.length-1];
  var par=parentOf(target);
  if(!par||!par.parent||par.parent.type!=="d")return;
  var exist=par.parent.children[par.name];
  if(exist&&exist.type==="f"&&!canWrite(exist))return;
  if(!exist&&!canWriteDir(par.parent))return;
  if(e.type==="d"){
   if(!par.parent.children[par.name]){
    var ce4=createCheck(target,par.parent,1);
    if(ce4){out+=ce4;return;}
    var dd=D({},e.mode);dd.owner=e.owner;dd.group=e.group;dd.mtime=e.mtime;
    par.parent.children[par.name]=dd;}
  }else{
   var ew=writeFile(target,e.content||"",false);
   if(ew&&typeof ew==="string")out+=ew;
   var nf=par.parent.children[par.name];
   if(nf){nf.mode=e.mode;nf.owner=e.owner;nf.group=e.group;nf.mtime=e.mtime;}
  }
  count++;out+=e.name+"\n";
 });
 return{out:out,count:count};
}
function archiveWrite(dest,file,cmd){
 if(pathOf(dest)==="/dev/mt0"){
  var bad=tapeCheck(cmd);if(bad)return bad;
  return tapeWrite(file);
 }
 var w=writeFile(dest,"yayix archive\n"+JSON.stringify(file)+"\n",false);
 if(w){lastStatus=1;return typeof w==="string"?w:"";}
 return "";
}
function archiveRead(src,cmd,kind){
 if(pathOf(src)==="/dev/mt0")return tapeRead(cmd,kind);
 var n=nodeAt(src);
 if(!n){lastStatus=1;return{error:cmd+": "+src+": no such file or directory\n"};}
 if(n.type==="f"&&!canRead(n)){lastStatus=1;
  return{error:cmd+": "+src+": permission denied\n"};}
 if(n.type!=="f"||n.content.indexOf("yayix archive\n")!==0){
  lastStatus=1;return{error:cmd+": "+src+": not a "+kind+" archive, read error\n"};}
 try{
  var f=JSON.parse(n.content.slice(14));
  if(kind&&f.kind!==kind){lastStatus=1;
   return{error:cmd+": "+src+": not a "+kind+" archive, read error\n"};}
  return{file:f};
 }catch(e){lastStatus=1;
  return{error:cmd+": "+src+": read error\n"};}
}
function longEntry(e){
 var fake={type:e.type,mode:e.mode,owner:e.owner,group:e.group,mtime:e.mtime,
  content:e.content||"",children:{}};
 return longLine(e.name,fake)+"\n";
}
function linesOf(s){return s===""?[]:s.replace(/\n$/,"").split("\n");}

// ---- signals and processes. V7 had kill, trap, wait and &.
// job control (fg, bg, ^Z) is BSD, after 1979, so it is not here.
// STOP and CONT came with that too; kill can use them, that is all.
var SIGNALS={1:"HUP",2:"INT",3:"QUIT",4:"ILL",5:"TRAP",6:"ABRT",7:"EMT",
 8:"FPE",9:"KILL",10:"BUS",11:"SEGV",12:"SYS",13:"PIPE",14:"ALRM",
 15:"TERM",16:"USR1",17:"USR2",18:"CHLD",19:"PWR",20:"STOP",21:"CONT"};
var SIGWORD={1:"Hangup",2:"Interrupt",3:"Quit",4:"Illegal instruction",
 5:"Trace trap",6:"Abort",7:"Emulator trap",8:"Floating exception",
 9:"Killed",10:"Bus error",11:"Segmentation fault",12:"Bad system call",
 13:"Broken pipe",14:"Alarm clock",15:"Terminated",16:"User signal 1",
 17:"User signal 2",19:"Power failure"};
var SIGCORE={3:1,4:1,5:1,6:1,8:1,10:1,11:1,12:1};
var procs=[],fgProc=null,pendingNotices=[],traps={},dispatchCtx=null;
// ---- memory, swapping, scheduling. the 11/70 here has 512k,
// mem = 478208 is what is left for user programs after the
// kernel and its buffers. processes have a size, resident
// processes must fit in that, the rest are swapped out whole
// to a 1m swap area, the V7 way: no paging, whole images.
var MEM_USER=478208,SWAP_SIZE=1048576,NPROC=64,PIPE_CAP=4096;
var initProc=null,shProc=null,gettyProc=null,cronProc=null,updateProc=null,uucicoProc=null;
var schedTimer=null,loadAvg=0,lastCronMinute=-1,lastUpdateAt=0;
var PROC_SIZE={init:16384,sh:49152,getty:16384,login:24576,cron:24576,
 update:8192,uucico:32768,at:16384,atrun:16384,uucp:24576,telnet:24576,uux:24576,uustat:16384,yes:8192,sleep:24576,ps:24576,ed:32768,awk:65536,
 sed:32768,cc:98304,more:32768,grep:24576,sort:49152,cat:16384,
 head:16384,tail:16384,wc:16384,tee:16384,tar:49152,fsck:49152,
 mkfs:32768,sh_:49152};
function sizeForCmd(cmd){
 var base=String(cmd||"").trim().split(/\s+/)[0].split("/").pop().replace(/^-/,"");
 return PROC_SIZE[base]||16384;}
function ensureProc(p){
 if(p.size===undefined)p.size=sizeForCmd(p.cmd);
 if(p.resident===undefined)p.resident=true;
 if(p.cpuMs===undefined)p.cpuMs=0;
 if(p.startAt===undefined)p.startAt=Date.now();
 if(p.lastRun===undefined)p.lastRun=Date.now();
 if(p.ignore===undefined)p.ignore={};
 if(p.openNodes===undefined)p.openNodes=[];
 return p;}
function mkProc(o){
 var p=ensureProc(o);
 if(p.pid===undefined)p.pid=nextPid++;
 if(p.ppid===undefined)p.ppid=42;
 if(p.user===undefined)p.user=env.USER;
 if(p.uid===undefined)p.uid=(users()[p.user]||{}).uid||0;
 if(p.state===undefined)p.state="S";
 if(p.nice===undefined)p.nice=0;
 if(p.bg===undefined)p.bg=false;
 if(p.jobNo===undefined)p.jobNo=null;
 if(p.cwd===undefined)p.cwd=cwd;
 if(p.timer===undefined)p.timer=null;
 if(p.remaining===undefined)p.remaining=0;
 if(p.status===undefined)p.status=0;
 if(p.sig===undefined)p.sig=0;
 if(p.waited===undefined)p.waited=false;
 if(p.tty===undefined)p.tty="co";
 procs.push(p);startScheduler();return p;}
function aliveProcs(){return procs.filter(function(p){return p.state!=="Z";});}
function residentBytes(){
 return aliveProcs().reduce(function(a,p){
  return a+(p.resident?p.size:0);},0);}
function totalProcBytes(){
 return aliveProcs().reduce(function(a,p){return a+p.size;},0);}
function runnableProcs(){
 return aliveProcs().filter(function(p){
  return p.state==="R"&&p.resident;});}
function contention(){
 var w=runnableProcs().reduce(function(a,p){
  return a+20/(20+Math.max(0,p.nice||0));},0);
 return Math.max(1,w);}
function swapOutOne(except){
 var cand=aliveProcs().filter(function(p){
  return p.resident&&p!==except&&p!==fgProc&&!p.daemon&&
   p.pid!==1&&p.pid!==42;})
  .sort(function(a,b){
   var sa=a.state==="R"?1:0,sb=b.state==="R"?1:0;
   if(sa!==sb)return sa-sb; // sleeping first
   return (a.lastRun||0)-(b.lastRun||0);})[0];
 if(!cand)return false;
 cand.resident=false;cand.swappedAt=Date.now();
 return true;}
function swapper(){
 var guard=0;
 while(residentBytes()>MEM_USER&&guard++<128)
  if(!swapOutOne(null))break;
 // bring back one swapped runnable process if there is room
 var back=aliveProcs().filter(function(p){
  return !p.resident&&p.state==="R"&&!p.swappingIn;})[0];
 if(back&&residentBytes()+back.size<=MEM_USER){
  back.swappingIn=true;
  setTimeout(function(){
   back.swappingIn=false;
   if(back.state!=="Z")back.resident=true;},
   Math.min(800,60+back.size/256));}}
function trySwapIn(p,cb){
 if(p.resident){cb();return;}
 var guard=0;
 while(residentBytes()+p.size>MEM_USER&&guard++<128)
  if(!swapOutOne(p))break;
 if(residentBytes()+p.size>MEM_USER){
  p.state="S";
  setTimeout(function(){
   if(p.state!=="Z")trySwapIn(p,cb);},400);
  return;}
 // reading the image back off the swap disk takes its time
 setTimeout(function(){
  if(p.state==="Z")return;
  p.resident=true;p.lastRun=Date.now();cb();},
  Math.min(800,60+p.size/256));}

// ---- uucp and at. nothing travels at once: mail to a bang
// address, uucp and uux are queued as C. and D. files in
// /usr/spool/uucp, and uucico calls the neighbour named in
// /usr/lib/uucp/L.sys when that file allows it. the transfer
// takes as long as the bytes take at the line speed. a job
// for a system that is not in L.sys waits; edit L.sys and it
// goes. at jobs wait in /usr/spool/at for atrun, which cron
// runs every minute; kill cron and they wait.
var uucpSeq=1,uucpSending=null;
function uucpLog(msg){
 var savedU=env.USER,savedO=curOwner;env.USER="root";curOwner="root";
 writeFile("/usr/spool/uucp/LOGFILE",
  "uucico "+new Date().toDateString()+" "+msg+"\n",true);
 env.USER=savedU;curOwner=savedO;}
function uucpSystems(){
 var n=nodeAt("/usr/lib/uucp/L.sys"),o={};
 if(!n||n.type!=="f")return o;
 n.content.split("\n").forEach(function(l){
  l=l.trim();if(!l||l[0]==="#")return;
  var f=l.split(/\s+/);
  o[f[0]]={name:f[0],sched:f[1]||"Any",speed:+f[3]||1200};});
 return o;}
function uucpSchedOk(sys,now){
 var sc=sys.sched;
 if(/^never$/i.test(sc))return false;
 if(/^any$/i.test(sc))return true;
 var m=sc.match(/^(\d{3,4})-(\d{3,4})$/);
 if(!m)return true;
 function mins(t){t=t.padStart(4,"0");
  return +t.slice(0,2)*60+ +t.slice(2);}
 var cur=now.getHours()*60+now.getMinutes(),
  a=mins(m[1]),b=mins(m[2]);
 return a<=b?cur>=a&&cur<b:cur>=a||cur<b;}
function uucpJobs(){
 var dir=nodeAt("/usr/spool/uucp"),jobs=[];
 if(!dir||dir.type!=="d")return jobs;
 Object.keys(dir.children).sort().forEach(function(name){
  if(name.indexOf("C.")!==0)return;
  var n=dir.children[name];if(!n||n.type!=="f")return;
  var j={file:name};
  n.content.split("\n").forEach(function(l){
   var i=l.indexOf(" ");
   if(i>0)j[l.slice(0,i)]=l.slice(i+1);});
  j.id=j.id||name;j.attempts=+j.attempts||0;
  j.queued=+j.queued||0;j.next=+j.next||0;
  jobs.push(j);});
 return jobs;}
function uucpSaveJob(j){
 var keys=["id","kind","from","dest","data","cmd","arg","notify",
  "queued","next","attempts","why"];
 var text=keys.map(function(k){
  return k+" "+String(j[k]===undefined?"":j[k]).replace(/\n/g," ");
 }).join("\n")+"\n";
 var savedU=env.USER,savedO=curOwner;
 env.USER="root";curOwner="root";
 var w=writeFile("/usr/spool/uucp/"+j.file,text,false);
 env.USER=savedU;curOwner=savedO;
 return w;}
function uucpQueue(kind,dest,data,cmd,arg,notify){
 var dir=nodeAt("/usr/spool/uucp");
 if(!dir||dir.type!=="d")return "uucp: no spool directory\n";
 var seq=String(uucpSeq++).padStart(4,"0");
 var sys=dest.split("!")[0].slice(0,6);
 var id=sys+"A"+seq;
 var dname="D."+sys+"A"+seq,cname="C."+sys+"A"+seq;
 var w=writeFile("/usr/spool/uucp/"+dname,data,false);
 if(w&&typeof w==="string")return w;
 var j={file:cname,id:id,kind:kind,from:env.USER,dest:dest,
  data:dname,cmd:cmd||"",arg:arg||"",notify:notify?"1":"",
  queued:Date.now(),next:0,attempts:0,why:"queued"};
 w=uucpSaveJob(j);
 if(w&&typeof w==="string")return w;
 uucpLog(id+" queued for "+dest);
 return "";}
function deliverMail(user,from,body){
 if(!users()[user])return false;
 var savedU=env.USER,savedO=curOwner;
 env.USER="root";curOwner="root";
 writeFile("/usr/spool/mail/"+user,
  "From "+from+" "+new Date().toDateString()+"\n"+body+
  (body.endsWith("\n")?"":"\n"),true);
 var spool=nodeAt("/usr/spool/mail");
 if(spool&&spool.children[user]){
  spool.children[user].mode=0o600;
  spool.children[user].owner=user;
  spool.children[user].group=primaryGroup(user);}
 env.USER=savedU;curOwner=savedO;
 return true;}
function uucpFinish(j,data){
 var parts=j.dest.split("!");
 if(parts.length>1){ // forward: one hop is done, the rest wait
  j.dest=parts.slice(1).join("!");
  j.queued=Date.now();j.next=Date.now()+1500;j.attempts=0;
  j.why="forwarded, waiting for "+j.dest.split("!")[0];
  uucpSaveJob(j);
  uucpLog(j.id+" forwarded toward "+j.dest);
  return;}
 var dir=nodeAt("/usr/spool/uucp");
 if(j.kind==="mail"){
  if(j.dest==="yayix"||j.dest==="yayo"){
   // addressed to this system: arg is the user
   if(!deliverMail(j.arg,j.from,data))
    uucpLog(j.id+" no such user "+j.arg);
  }else uucpLog(j.id+" mail delivered to "+j.dest+"!"+j.arg);
 }else if(j.kind==="file"){
  if(j.dest==="yayix"||j.dest==="yayo"){
   var path=j.arg.indexOf("~/")===0?
    "/usr/spool/uucppublic/"+j.arg.slice(2):j.arg;
   var savedU=env.USER,savedO=curOwner;
   env.USER="root";curOwner="root";
   writeFile(path,data,false);
   env.USER=savedU;curOwner=savedO;
   uucpLog(j.id+" file arrived at "+path);
  }else uucpLog(j.id+" file sent to "+j.dest+"!"+j.arg);
 }else{ // uux
  if(j.dest==="yayix"||j.dest==="yayo"){
   if(j.cmd==="rmail")deliverMail(j.arg,j.from,data);
   else{
    var out="";
    try{out=execNode(shParse(j.cmd+" "+j.arg),{stdin:data}).out;}
    catch(e){out="";}
    uucpLog(j.id+" ran "+j.cmd+" here");}
  }else uucpLog(j.id+" ran "+j.cmd+" on "+j.dest);}
 if(j.notify)deliverMail(j.from,"uucp",
  "uucp job "+j.id+" to "+j.dest+" is done.\n");
 if(dir){delete dir.children[j.file];
  if(j.data)delete dir.children[j.data];}
 markDirty("/usr/spool/uucp");}
function uucpTick(){
 if(!uucicoProc||uucicoProc.state==="Z"||dead)return;
 var now=Date.now();
 if(uucpSending){
  if(now<uucpSending.until)return;
  var done=uucpSending;uucpSending=null;
  uucicoProc.state="S";
  var dir=nodeAt("/usr/spool/uucp");
  var dn=dir&&dir.children[done.job.data];
  if(!dn){uucpLog(done.job.id+" data file gone, job dropped");
   if(dir)delete dir.children[done.job.file];return;}
  uucpFinish(done.job,dn.content);
  return;}
 var systems=uucpSystems();
 var jobs=uucpJobs();
 for(var i=0;i<jobs.length;i++){
  var j=jobs[i];
  if(j.next&&now<j.next)continue;
  var hop=j.dest.split("!")[0];
  if(hop==="yayix"||hop==="yayo"){
   // local delivery still goes through the queue, briefly
   j.why="local delivery";uucpSaveJob(j);
   uucpSending={job:j,until:now+600};
   uucicoProc.state="R";return;}
  var sys=systems[hop];
  if(!sys){
   j.attempts++;j.next=now+10000;
   j.why=hop+" not in L.sys";
   uucpSaveJob(j);
   uucpLog(j.id+" cannot call "+hop+": not in L.sys");
   continue;}
  if(!uucpSchedOk(sys,new Date())){
   j.why="waiting for call time to "+hop;
   j.next=now+10000;uucpSaveJob(j);continue;}
  var dir2=nodeAt("/usr/spool/uucp");
  var data=dir2&&dir2.children[j.data];
  if(!data){
   uucpLog(j.id+" data file gone, job dropped");
   if(dir2)delete dir2.children[j.file];continue;}
  // dial, log in, then the bytes at line speed: 1200 baud
  // is about 120 characters a second
  var ms=1200+data.content.length*1000/Math.max(30,sys.speed/10);
  j.why="calling "+hop;j.attempts++;
  uucpSaveJob(j);
  uucpLog(j.id+" calling "+hop+" at "+sys.speed+" baud");
  uucpSending={job:j,until:now+Math.min(30000,ms)};
  uucicoProc.state="R";
  return;}}
function atParseTime(args){
 // returns {when, used} or null. V7 forms, no frills.
 var now=new Date(),t;
 if(!args.length)return null;
 if(/^now$/i.test(args[0])){
  t=new Date(now.getTime());
  if(args[1]==="+"&&/^\d+$/.test(args[2]||"")){
   var n=+args[2],unit=(args[3]||"minutes").toLowerCase();
   var mult=/^hour/.test(unit)?3600000:/^day/.test(unit)?86400000:
    /^week/.test(unit)?604800000:60000;
   return{when:new Date(t.getTime()+n*mult),used:4};}
  return{when:t,used:1};}
 if(/^noon$/i.test(args[0])||/^midnight$/i.test(args[0])){
  t=new Date(now);t.setHours(/^noon$/i.test(args[0])?12:0,0,0,0);
  if(t<=now)t.setDate(t.getDate()+1);
  return{when:t,used:1};}
 if(/^tomorrow$/i.test(args[0])){
  t=new Date(now);t.setDate(t.getDate()+1);
  return{when:t,used:1};}
 var m=args[0].match(/^(\d{1,2}):?(\d{2})$/);
 if(m&&+m[1]<24&&+m[2]<60){
  t=new Date(now);t.setHours(+m[1],+m[2],0,0);
  if(t<=now)t.setDate(t.getDate()+1);
  return{when:t,used:1};}
 return null;}
function atJobs(){
 var dir=nodeAt("/usr/spool/at"),jobs=[];
 if(!dir||dir.type!=="d")return jobs;
 Object.keys(dir.children).sort().forEach(function(name){
  var n=dir.children[name];if(!n||n.type!=="f")return;
  var m=n.content.match(/^# at (\d+) (\S+) (\S+) ([01])\n/);
  if(!m)return;
  jobs.push({file:name,when:+m[1],user:m[2],cwd:m[3],
   mail:m[4]==="1",body:n.content.slice(m[0].length)});});
 return jobs;}
function atrunDue(){
 var now=Date.now(),ran=0;
 atJobs().forEach(function(j){
  if(j.when>now)return;
  var dir=nodeAt("/usr/spool/at");
  if(dir)delete dir.children[j.file];
  var node;try{node=shParse(j.body);}catch(e){return;}
  var p=mkProc({ppid:1,user:j.user,
   uid:(users()[j.user]||{}).uid||0,cmd:"at "+j.file,
   node:node,bg:false,daemonChild:true,tty:"?",state:"S",
   cwd:j.cwd,remaining:15,ignore:{2:1,3:1}});
  p.cronJob=true;p.mailTo=j.mail?j.user:null;
  p.mailFrom="at";p.runUser=j.user;p.runCwd=j.cwd;
  armProc(p);ran++;});
 return ran;}
function cronField(spec,val){
 if(spec==="*")return true;
 return spec.split(",").some(function(part){
  var m=part.match(/^(\d+)-(\d+)$/);
  if(m)return val>=+m[1]&&val<=+m[2];
  return +part===val;});}
function cronCheck(now){
 now=now||new Date();
 var minuteKey=now.getFullYear()*100000000+(now.getMonth()+1)*1000000+
  now.getDate()*10000+now.getHours()*100+now.getMinutes();
 if(minuteKey===lastCronMinute)return;
 lastCronMinute=minuteKey;
 if(!cronProc||cronProc.state==="Z")return;
 var tab=nodeAt("/usr/lib/crontab");
 if(!tab||tab.type!=="f")return;
 tab.content.split("\n").forEach(function(line){
  line=line.trim();
  if(!line||line[0]==="#")return;
  var f=line.split(/\s+/);
  if(f.length<6)return;
  if(!cronField(f[0],now.getMinutes())||
     !cronField(f[1],now.getHours())||
     !cronField(f[2],now.getDate())||
     !cronField(f[3],now.getMonth()+1)||
     !cronField(f[4],now.getDay()))return;
  var cmd=f.slice(5).join(" ");
  var node;try{node=shParse(cmd);}catch(e){return;}
  var p=mkProc({ppid:cronProc.pid,user:"root",uid:0,cmd:cmd,
   node:node,bg:false,daemonChild:true,tty:"?",state:"S",
   cwd:"/",remaining:Math.max(15,ioDelayForNode(node)),
   ignore:{2:1,3:1}});
  p.cronJob=true;
  armProc(p);});}
function schedTick(){
 if(dead)return;
 var run=runnableProcs(),now=Date.now();
 var totalW=run.reduce(function(a,p){
  return a+20/(20+Math.max(0,p.nice||0));},0);
 run.forEach(function(p){
  p.cpuMs+=100*(20/(20+Math.max(0,p.nice||0)))/Math.max(1,totalW);
  p.lastRun=now;});
 loadAvg=loadAvg*0.95+run.length*0.05;
 swapper();
 if(cronProc&&cronProc.state!=="Z")cronCheck(new Date());
 uucpTick();
 if(updateProc&&updateProc.state!=="Z"&&now-lastUpdateAt>=30000){
  lastUpdateAt=now;
  clearDirty();}}
function startScheduler(){
 if(schedTimer)return;
 schedTimer=setInterval(schedTick,100);}
function startDaemon(name){
 if(name==="cron"&&cronProc&&cronProc.state!=="Z")return cronProc;
 if(name==="update"&&updateProc&&updateProc.state!=="Z")return updateProc;
 if(name==="uucico"&&uucicoProc&&uucicoProc.state!=="Z")return uucicoProc;
 var p=mkProc({ppid:1,user:"root",uid:0,cmd:name,daemon:true,
  tty:"?",state:"S",cwd:"/",ignore:{1:1,2:1,3:1}});
 if(name==="cron"){cronProc=p;lastCronMinute=-1;}
 if(name==="update"){updateProc=p;lastUpdateAt=Date.now();}
 if(name==="uucico")uucicoProc=p;
 return p;}
function spawnGetty(){
 if(gettyProc&&gettyProc.state!=="Z")return gettyProc;
 gettyProc=mkProc({ppid:1,user:"root",uid:0,cmd:"getty",
  daemon:true,tty:"co",state:"S",cwd:"/",ignore:{2:1,3:1}});
 return gettyProc;}
function spawnSh(user){
 if(shProc&&shProc.state!=="Z")reapProc(shProc);
 shProc=mkProc({pid:42,ppid:1,user:user,
  uid:(users()[user]||{}).uid||0,cmd:"-sh",daemon:true,
  tty:"co",state:"S",cwd:cwd,ignore:{2:1,3:1,20:1}});
 return shProc;}
function argvOf(node){
 var argv=[];
 node.words.forEach(function(w){argv=argv.concat(expandWordFields(w));});
 return argv;}
function yesArgv(node){
 if(!node||node.kind!=="simple"||node.assigns.length)return null;
 var argv=argvOf(node),un=unwrapCmd(argv);
 if(!un||un.argv[0]!=="yes"||!binOk("yes"))return null;
 if(un.nohup&&!binOk("nohup"))return null;
 if(un.nice&&!binOk("nice"))return null;
 return un;}
function pipeHasYes(node){
 return node&&node.kind==="pipe"&&node.stages.some(function(st){
  return !!yesArgv(st);});}
function cannotFork(size){
 return aliveProcs().length>=NPROC||
  totalProcBytes()+(size||16384)>MEM_USER+SWAP_SIZE;}

var pendingLogout=false,fgDoneSeq=0,fgStatusValue=0;
function sigNum(name){
 if(name===undefined||name===null)return null;
 var t=String(name).toUpperCase();
 if(t.indexOf("SIG")===0)t=t.slice(3);
 if(t==="EXIT")return 0;
 if(t==="IOT")return 6;
 if(t==="CLD")return 18;
 if(/^\d+$/.test(t)){var n=+t;return (n>=0&&n<=21)?n:null;}
 for(var k in SIGNALS)if(SIGNALS[k]===t)return +k;
 return null;
}
function ignoredTraps(){
 var o={};
 for(var k in traps)if(traps[k]==="")o[k]=1;
 return o;
}
function procByPid(pid){
 for(var i=0;i<procs.length;i++)if(procs[i].pid===pid)return procs[i];
 return null;
}
function sessionJobs(){
 return procs.filter(function(p){return p.bg&&p.ppid===42;})
  .sort(function(a,b){return (a.jobNo||99)-(b.jobNo||99);});
}
function allocJobNo(){
 var used={};
 sessionJobs().forEach(function(p){used[p.jobNo]=1;});
 var n=1;while(used[n])n++;
 return n;
}
function nodeCmdStr(node){
 if(!node)return "";
 switch(node.kind){
  case "simple":
   return node.words.map(function(w){return wordRaw(w);}).join(" ")||
    node.assigns.map(function(w){return wordRaw(w);}).join(" ");
  case "pipe":return node.stages.map(nodeCmdStr).join(" | ");
  case "andor":return nodeCmdStr(node.left)+" "+node.op+" "+nodeCmdStr(node.right);
  case "list":return node.items.map(function(it){
   return nodeCmdStr(it.node)+(it.bg?" &":"");}).join("; ");
  case "subshell":return "("+nodeCmdStr(node.body)+")";
  case "brace":return "{ "+nodeCmdStr(node.body)+"; }";
  case "if":return "if ...; then ...; fi";
  case "while":case "until":return node.kind+" ...; do ...; done";
  case "for":return "for "+node.name+" ...; do ...; done";
  case "case":return "case ... in ... esac";
  case "funcdef":return node.name+"() { ...; }";
 }
 return node.kind||"";
}
function scanSleepText(text){
 var total=0,m,re=/\bsleep\s+(\d+)\b/g;
 while((m=re.exec(text)))total+=+m[1];
 return Math.min(total,86400);
}
function scanSleep(node){
 if(!node)return 0;
 switch(node.kind){
  case "simple":{
   var words=node.words.map(function(w){return wordRaw(w);});
   var i=0;
   if(words[i]==="nohup")i++;
   if(words[i]==="nice"){i++;if(words[i]&&/^[+-]?\d+$/.test(words[i]))i++;}
   if(words[i]==="sleep"&&/^\d+$/.test(words[i+1]||""))return +words[i+1];
   if(words[i]==="sh"&&words[i+1]==="-c")return scanSleepText(words[i+2]||"");
   var n=words[i]?nodeAt(words[i]):null;
   if(n&&n.type==="f"&&n.content)return scanSleepText(n.content);
   return 0;}
  case "pipe":
   return Math.max.apply(null,[0].concat(node.stages.map(scanSleep)));
  case "andor":return scanSleep(node.left)+scanSleep(node.right);
  case "list":return node.items.reduce(function(a,it){
   return a+(it.bg?0:scanSleep(it.node));},0);
  case "subshell":case "brace":return scanSleep(node.body);
  case "if":return scanSleep(node.cond)+Math.max(scanSleep(node.then),scanSleep(node.els));
  case "while":case "until":return scanSleep(node.cond)+scanSleep(node.body);
  case "for":return scanSleep(node.body);
 }
 return 0;
}
function simpleArgv(node){
 if(!node||node.kind!=="simple"||!node.words.length)return null;
 var first=wordRaw(node.words[0]);
 if(["sleep","nohup","nice","wait"].indexOf(first)<0)return null;
 var argv=[];
 node.words.forEach(function(w){argv=argv.concat(expandWordFields(w));});
 return argv;
}
// strip nohup/nice wrappers: returns {argv, nohup, nice} or null
function unwrapCmd(argv){
 var i=0,nohup=false,niceVal=0;
 if(argv[i]==="nohup"){nohup=true;i++;}
 if(argv[i]==="nice"){
  i++;var inc=10;
  if(argv[i]&&/^[+-]\d+$/.test(argv[i])){inc=+argv[i];i++;}
  else if(argv[i]==="-n"&&/^-?\d+$/.test(argv[i+1]||"")){inc=+argv[i+1];i+=2;}
  niceVal=inc;
 }
 if(i>=argv.length)return null;
 return{argv:argv.slice(i),nohup:nohup,nice:niceVal};
}
function binOk(name){
 var n=nodeAt("/bin/"+name);
 return !!(n&&n.type==="f"&&canExec(n));
}
function procWord(p){
 if(p.state==="T")return "Stopped";
 if(p.state==="Z"){
  if(p.sig)return SIGWORD[p.sig]||"Terminated";
  return p.status===0?"Done":"Exit "+p.status;
 }
 return p.state==="S"?"Sleeping":"Running";
}
function queueNotice(p){
 if(p.waited)return;
 var tag=p.jobNo?"["+p.jobNo+"]":"["+p.pid+"]";
 pendingNotices.push(tag+" "+procWord(p)+"  "+p.cmd);
 flushNotices();
}
function flushNotices(){
 if(phase!=="shell"||fgProc||ed||slTimer||moreState)return;
 while(pendingNotices.length)print(pendingNotices.shift());
 if(traps[18]&&pendingChld){
  pendingChld=false;
  try{var o=execNode(shParse(traps[18]),{stdin:""}).out;if(o)print(o);}
  catch(e){}
 }
 setPrompt();
}
var pendingChld=false;
function dumpCore(p){
 var path=(p.cwd==="/"?"":p.cwd)+"/core";
 var savedOwner=curOwner;curOwner=p.user;
 try{writeFile(path,"core dump: "+p.cmd+" signal "+p.sig+"\n",false);}
 catch(e){}
 curOwner=savedOwner;
}
function finishProc(p,status,sig){
 if(p.state==="Z")return;
 ensureProc(p);
 if(p.openNodes){p.openNodes.forEach(closeNode);p.openNodes=[];}
 if(p.timer){clearTimeout(p.timer);p.timer=null;}
 if(p.yesTimer){clearInterval(p.yesTimer);p.yesTimer=null;}
 p.state="Z";p.status=status;p.sig=sig||0;p.resident=false;
 if(sig&&SIGCORE[sig])dumpCore(p);
 if(p.daemon){
  if(p===cronProc)cronProc=null;
  if(p===updateProc)updateProc=null;
  if(p===uucicoProc){uucicoProc=null;uucpSending=null;}
  if(p===gettyProc)gettyProc=null;
  if(p===shProc)shProc=null;
  reapProc(p);return;}
 if(p.pipeRef)p.pipeRef.stageDone(p);
 if(p===fgProc){
  fgProc=null;
  if(phase==="run")phase="shell";
  var cb=p.cb;p.cb=null;
  if(cb)cb(p);
  return;
 }
 pendingChld=true;
 if(!p.daemonChild&&!p.suppressNotice)queueNotice(p);
 checkWaiters();
}
function armProc(p){
 if(p.timer)clearTimeout(p.timer);
 p.endsAt=Date.now()+p.remaining;
 var delay=Math.min(p.remaining,2147483647);
 p.timer=setTimeout(function(){p.timer=null;runBgProc(p);},delay);
}
function runBgProc(p){
 if(p.state==="Z"||p.state==="T")return;
 if(!p.resident){trySwapIn(p,function(){runBgProc(p);});return;}
 p.state="R";p.lastRun=Date.now();
 var saved=saveShellState(),savedStatus=lastStatus,savedBg=bgPid;
 var seqBefore=fgDoneSeq;
 var out="",status=0,sentinel=null;
 traps=ignoredTraps();trap0=null;
 if(p.runUser){env.USER=p.runUser;env.LOGNAME=p.runUser;
  curOwner=p.runUser;cwd=p.runCwd||cwd;env.PWD=cwd;}
 if(p.cronJob&&!p.runUser){env.USER="root";curOwner="root";}
 captureDepth++;
 try{
  out=execNode(p.node,{stdin:""}).out;
  status=lastStatus;
 }catch(e){
  if(e&&e.sentinel)sentinel=e.sentinel;
  else if(e&&e.exitNow){status=e.status;out=e.out||"";}
  else if(e&&e.syntax){out="syntax error\n";status=1;}
  else if(e&&e.shFatal){out=e.shFatal;status=1;}
  else{out="sh: internal error\n";status=1;}
 }
 captureDepth--;
 restoreShellState(saved);
 lastStatus=fgDoneSeq!==seqBefore?fgStatusValue:savedStatus;bgPid=savedBg;
 if(sentinel&&sentinel.indexOf("__PANIC__")>=0){
  if(out)print(out);
  finishProc(p,1,0);
  showPanic(sentinel.slice(sentinel.indexOf("__PANIC__")+9));
  return;
 }
 if(sentinel&&sentinel.indexOf("__SL__")>=0){
  var pre=sentinel.slice(0,sentinel.indexOf("__SL__"));
  if(pre)print(pre);
  if(phase==="shell"&&!fgProc&&!ed)startSl(sentinel.slice(sentinel.indexOf("__SL__")+6));
  finishProc(p,0,0);return;
 }
 if(sentinel){ // exit in background is just a subshell leaving
  var pre2=sentinel.replace("__EXIT__","");
  if(pre2)print(pre2);
  finishProc(p,status,0);return;
 }
 if(p.cronJob){
  if(out&&(p.mailTo===undefined||p.mailTo))
   deliverMail(p.mailTo||"root",p.mailFrom||"cron",out);
  finishProc(p,status,0);reapProc(p);return;}
 if(out)print(out);
 finishProc(p,status,0);
}
function launchBg(node,ctx){
 if(cannotFork(sizeForCmd(nodeCmdStr(node)))){
  lastStatus=1;return "sh: cannot fork\n";}
 if(yesArgv(node))return launchYesBg(node,ctx);
 if(pipeHasYes(node))return launchPipeBg(node,ctx);
 var pid=nextPid++;
 var argv=simpleArgv(node);
 var un=argv?unwrapCmd(argv):null;
 var dur=scanSleep(node);
 var p={pid:pid,ppid:42,user:env.USER,uid:(users()[env.USER]||{}).uid||0,
  cmd:nodeCmdStr(node),node:node,bg:true,jobNo:allocJobNo(),
  state:dur>0?"S":"R",nice:un?un.nice:0,nohup:!!(un&&un.nohup),
  ignore:ignoredTraps(),cwd:cwd,timer:null,
  remaining:dur>0?dur*1000:Math.max(15,ioDelayForNode(node)),
  status:0,sig:0,waited:false,pendingSig:0,tty:"co"};
 // background commands ignore INT and QUIT, as in 1979
 p.ignore[2]=1;p.ignore[3]=1;
 p.openNodes=[];
 (function hold(n){
  if(!n||typeof n!=="object")return;
  if(n.redirs)n.redirs.forEach(function(rd){
   if(rd.target){var t=nodeAt(expandWordNoSplit(rd.target));
    if(t&&t.type==="f"){openNode(t);p.openNodes.push(t);}}});
  ["items","left","right","body"].forEach(function(k){
   if(n[k]){if(Array.isArray(n[k]))n[k].forEach(function(it){
    hold(it.node||it);});else hold(n[k]);}});
 })(node);
 if(p.nohup)p.ignore[1]=1;
 ensureProc(p);procs.push(p);startScheduler();
 bgPid=String(pid);
 armProc(p);swapper();
 lastStatus=0;
 return "["+p.jobNo+"] "+pid+"\n";
}

// ---- yes, and pipes that block. a V7 pipe holds 4096 bytes:
// the writer sleeps when it is full, the reader wakes it by
// draining, and a reader that closes early kills the writer
// with SIGPIPE. yes is a real process here, not a print loop
// in the shell: it has a pid, a size, cpu time, it can be
// stopped, swapped, killed, and it fills disks for real.
function yesChunk(line,bytes){
 var n=Math.max(1,Math.floor(bytes/line.length));
 return line.repeat(n);}
function startYesProc(node,ctx,opts){
 opts=opts||{};
 var un=yesArgv(node);
 var r=prepRedirs(node.redirs,ctx);
 if(r.error){lastStatus=1;return{error:r.error};}
 var line=((un.argv[1]!==undefined?un.argv[1]:"y")+"\n");
 var p=mkProc({ppid:opts.ppid||42,user:env.USER,
  uid:(users()[env.USER]||{}).uid||0,cmd:nodeCmdStr(node),
  bg:!!opts.bg,jobNo:opts.jobNo||null,state:"R",nice:un.nice,
  nohup:un.nohup,ignore:ignoredTraps(),cwd:cwd,kind:"yes",
  tty:opts.bg?"co":"co",size:8192});
 if(opts.bg){p.ignore[2]=1;p.ignore[3]=1;}
 if(p.nohup)p.ignore[1]=1;
 p.yesLine=line;
 p.sink=opts.sink||null; // pipe buffer object, if piped
 p.outFile=r.outFile?pathOf(r.outFile):null;
 p.errFile=r.errFile?pathOf(r.errFile):null;
 if(p.outFile){
  var target=nodeAt(p.outFile);
  if(target&&target.type==="f"){openNode(target);p.openNodes.push(target);}}
 p.resume=function(){
  if(p.yesTimer||p.state==="Z")return;
  p.yesTimer=setInterval(function(){yesTick(p);},50);};
 p.resume();
 swapper();
 return{proc:p};}
function yesTick(p){
 if(p.state==="Z"||p.state==="T")return;
 if(!p.resident){p.state="R";return;} // swapped out: no cpu, no output
 var scale=contention();
 if(p.sink){ // into a pipe: block when the pipe is full
  var room=PIPE_CAP-p.sink.buf.length;
  if(p.sink.closed){
   finishProc(p,128+13,13);return;}
  if(room<p.yesLine.length){p.state="S";p.blocked=true;return;}
  p.state="R";p.blocked=false;
  var want=Math.min(room,Math.floor(8192/scale));
  p.sink.buf+=yesChunk(p.yesLine,Math.max(p.yesLine.length,want));
  p.sink.buf=p.sink.buf.slice(0,PIPE_CAP);
  return;}
 if(p.outFile==="/dev/null"){p.state="R";return;}
 if(!p.outFile||p.outFile==="/dev/tty"||p.outFile==="/dev/tty0"||
    p.outFile==="/dev/console"){
  if(ttyS.stopped)return; // ^S: output held until ^Q
  // to the tty at baud rate, like everything else
  var chars=Math.max(p.yesLine.length,
   Math.floor((ttyS.baud/10)*0.05/scale));
  print(yesChunk(p.yesLine,chars));
  if(out.children.length>1500){
   for(var i=0;i<500&&out.children.length;i++)
    out.removeChild(out.children[0]);}
  scroll();return;}
 // to a file: real writes, real ENOSPC, partial last chunk
 var savedUser=env.USER,savedOwner=curOwner,savedCwd=cwd;
 env.USER=p.user;curOwner=p.user;cwd=p.cwd;
 var chunk=yesChunk(p.yesLine,Math.floor(32768/scale));
 var w=writeFile(p.outFile,chunk,true);
 env.USER=savedUser;curOwner=savedOwner;cwd=savedCwd;
 if(w&&typeof w==="string"){
  p.yesError=w;
  if(p.bg)print(w);
  finishProc(p,1,0);}}
function launchYesBg(node,ctx){
 var jobNo=allocJobNo();
 var res=startYesProc(node,ctx,{bg:true,jobNo:jobNo});
 if(res.error)return res.error;
 bgPid=String(res.proc.pid);lastStatus=0;
 return "["+jobNo+"] "+res.proc.pid+"\n";}
// a pipeline with yes in it: every stage is a process, buffers
// between them hold 4096 bytes, stages block and wake.
function startPipeline(node,ctx,opts){
 opts=opts||{};
 var stages=node.stages,buffers=[],procs2=[],jobNo=opts.bg?allocJobNo():null;
 var finalOut="",finalStatus=0,done=false;
 var pipe={buffers:buffers,stages:procs2,
  stageDone:function(p){
   // a dead reader closes its input: the writer gets SIGPIPE
   if(p.inBuf)p.inBuf.closed=true;
   checkPipeDone();}};
 function sinkWrite(text){
  if(opts.outFile){
   var w=writeFile(opts.outFile,text,true);
   if(w&&typeof w==="string"&&!pipe.sinkError){
    pipe.sinkError=w;closeAll(13);}}
  else if(opts.ttyStream){if(ttyS.stopped)ttyHeld+=text;else print(text);}
  else finalOut+=text;}
 function closeAll(sig){
  procs2.forEach(function(p){
   if(p.state!=="Z")finishProc(p,128+sig,sig);});}
 function checkPipeDone(){
  if(done)return;
  if(procs2.every(function(p){return p.state==="Z";})){
   done=true;
   if(pipe.timer)clearInterval(pipe.timer);
   var last=procs2[procs2.length-1];
   finalStatus=last?last.status:0;
   if(opts.cb)opts.cb(finalOut+(pipe.sinkError||""),finalStatus);
   if(opts.bg)checkWaiters();
   else procs2.forEach(function(p){reapProc(p);});}}
 for(var i=0;i<stages.length-1;i++)
  buffers.push({buf:"",closed:false,eof:false});
 stages.forEach(function(st,idx){
  var un=yesArgv(st);
  var isLast=idx===stages.length-1;
  if(un){
   var res=startYesProc(st,ctx,{bg:!!opts.bg,jobNo:jobNo,
    sink:isLast?null:buffers[idx]});
   if(res.error){pipe.error=res.error;return;}
   var yp=res.proc;yp.pipeRef=pipe;
   yp.suppressNotice=!isLast;
   procs2.push(yp);return;}
  var argv=argvOf(st);
  var un2=unwrapCmd(argv);
  var base=un2?un2.argv[0].split("/").pop():"";
  var p=mkProc({ppid:42,user:env.USER,
   uid:(users()[env.USER]||{}).uid||0,cmd:nodeCmdStr(st),
   bg:!!opts.bg,jobNo:jobNo,state:"S",nice:un2?un2.nice:0,
   nohup:!!(un2&&un2.nohup),ignore:ignoredTraps(),cwd:cwd,
   kind:"pipe-stage",size:sizeForCmd(base)});
  if(opts.bg){p.ignore[2]=1;p.ignore[3]=1;}
  p.pipeRef=pipe;p.suppressNotice=!isLast;
  p.stageKind=base;p.stageArgv=un2?un2.argv:argv;
  p.inBuf=idx>0?buffers[idx-1]:null;
  p.outBuf=isLast?null:buffers[idx];
  p.partial="";p.seen=0;p.count=[0,0,0];p.tailLines=[];
  p.headN=10;
  if(base==="head"||base==="tail"){
   for(var hi=1;hi<p.stageArgv.length;hi++){
    if(/^-\d+$/.test(p.stageArgv[hi]))p.headN=+p.stageArgv[hi].slice(1);
    else if(p.stageArgv[hi]==="-n"&&p.stageArgv[hi+1])
     p.headN=+p.stageArgv[++hi];}}
  p.grepPat=base==="grep"?p.stageArgv.slice(1).filter(function(a){
   return a[0]!=="-";})[0]||"":"";
  p.grepInvert=p.stageArgv.some(function(a){
   return a[0]==="-"&&a.indexOf("v")>=0;});
  p.accum="";
  procs2.push(p);});
 if(pipe.error){
  procs2.forEach(function(p){
   if(p.state!=="Z")finishProc(p,1,0);});
  return{error:pipe.error};}
 // final stage redirections
 var lastNode=stages[stages.length-1];
 if(!yesArgv(lastNode)&&lastNode.redirs&&lastNode.redirs.length){
  var r=prepRedirs(lastNode.redirs,ctx);
  if(r.error){closeAll(9);return{error:r.error};}
  if(r.outFile)opts.outFile=pathOf(r.outFile);}
 if(opts.bg&&!opts.outFile)opts.ttyStream=true;
 function emit(p,text){
  if(!text)return;
  if(p.outBuf){
   if(p.outBuf.closed){finishProc(p,128+13,13);return;}
   p.pendingOut=(p.pendingOut||"")+text;
   flushPending(p);
  }else sinkWrite(text);}
 function flushPending(p){
  if(!p.outBuf||!p.pendingOut)return;
  if(p.outBuf.closed){finishProc(p,128+13,13);return;}
  var room=PIPE_CAP-p.outBuf.buf.length;
  if(room<=0)return;
  p.outBuf.buf+=p.pendingOut.slice(0,room);
  p.pendingOut=p.pendingOut.slice(room);}
 function stageTick(p){
  if(p.state==="Z"||p.state==="T")return;
  if(p.kind==="yes")return; // yes ticks itself
  if(!p.resident)return;
  var inp=p.inBuf;
  if(!inp){finishProc(p,0,0);return;}
  if(p.outBuf&&p.outBuf.closed){
   finishProc(p,128+13,13);return;}
  flushPending(p);
  if(p.pendingOut){p.state="S";p.blocked=true;return;}
  if(p.outBuf&&p.outBuf.buf.length>=PIPE_CAP){
   p.state="S";p.blocked=true;return;}
  var data=inp.buf.slice(0,8192);
  inp.buf=inp.buf.slice(data.length);
  if(!data){
   if(inp.eof&&p.pendingOut){p.state="S";return;}
   if(inp.eof){
    // end of file: finish up
    if(p.stageKind==="wc"){
     var wf=p.stageArgv.join("");
     var show=[];
     if(!/-[lwc]/.test(wf)||wf.indexOf("l")>=0)show.push(p.count[0]);
     if(!/-[lwc]/.test(wf)||wf.indexOf("w")>=0)show.push(p.count[1]);
     if(!/-[lwc]/.test(wf)||wf.indexOf("c")>=0)show.push(p.count[2]);
     emit(p,show.join(" ")+"\n");}
    else if(p.stageKind==="tail"){
     emit(p,p.tailLines.join("\n")+
      (p.tailLines.length?"\n":""));}
    else if(p.stageKind==="head"){
     if(p.partial&&p.seen<p.headN)emit(p,p.partial);}
    else if(["cat","grep"].indexOf(p.stageKind)<0){
     // a stage we cannot stream: run it on what arrived
     var saved=saveShellState();
     try{
      var out2=execNode(p.node||stages[procs2.indexOf(p)],
       {stdin:p.accum}).out;
      emit(p,out2);}
     catch(e){if(e&&e.sentinel)emit(p,e.sentinel);}
     restoreShellState(saved);}
    finishProc(p,p.stageKind==="grep"&&!p.seen?1:0,0);}
   else p.state="S";
   return;}
  p.state="R";p.blocked=false;
  var text=p.partial+data;
  var lines=text.split("\n");
  p.partial=lines.pop();
  switch(p.stageKind){
   case "head":{
    var take=[];
    for(var i=0;i<lines.length&&p.seen<p.headN;i++){
     take.push(lines[i]);p.seen++;}
    if(take.length)emit(p,take.join("\n")+"\n");
    if(p.seen>=p.headN){
     // reader closes: writer gets SIGPIPE
     inp.closed=true;inp.buf="";
     finishProc(p,0,0);}
    break;}
   case "wc":
    p.count[0]+=lines.length;
    p.count[1]+=lines.join(" ").trim()?
     lines.join(" ").trim().split(/\s+/).length:0;
    p.count[2]+=data.length;
    break;
   case "grep":{
    var re=null;try{re=new RegExp(p.grepPat);}catch(e){}
    var hits=lines.filter(function(l){
     var m=re?re.test(l):l.indexOf(p.grepPat)>=0;
     return p.grepInvert?!m:m;});
    p.seen+=hits.length;
    if(hits.length)emit(p,hits.join("\n")+"\n");
    break;}
   case "tail":
    p.tailLines=p.tailLines.concat(lines).slice(-p.headN);
    break;
   case "cat":
    emit(p,data);p.partial="";
    // data may not end at a line boundary; cat does not care
    break;
   default:
    p.accum+=data;
    if(p.accum.length>262144){
     inp.closed=true;inp.buf="";
     var saved2=saveShellState();
     try{
      var out3=execNode(stages[procs2.indexOf(p)],
       {stdin:p.accum}).out;
      emit(p,out3);}
     catch(e2){if(e2&&e2.sentinel)emit(p,e2.sentinel);}
     restoreShellState(saved2);
     finishProc(p,0,0);}
  }}
 pipe.timer=setInterval(function(){
  // drain downstream first, then let writers fill
  for(var i=procs2.length-1;i>=0;i--)stageTick(procs2[i]);
  // eof propagates when a writer is gone and buffer drained
  buffers.forEach(function(b,bi){
   var writer=procs2[bi];
   if(writer&&writer.state==="Z"&&!b.buf)b.eof=true;});
  checkPipeDone();},30);
 pipe.closeAll=closeAll;
 swapper();
 return{pipe:pipe,procs:procs2,jobNo:jobNo};}
function launchPipeBg(node,ctx){
 var res=startPipeline(node,ctx,{bg:true});
 if(res.error)return res.error;
 var last=res.procs[res.procs.length-1];
 bgPid=String(last.pid);lastStatus=0;
 return "["+res.jobNo+"] "+last.pid+"\n";}
function checkWaiters(){
 if(!fgProc||fgProc.kind!=="wait")return;
 var targets=fgProc.waitPids?
  fgProc.waitPids.map(procByPid).filter(Boolean):
  sessionJobs();
 if(targets.some(function(p){return p.state!=="Z";}))return;
 var status=0;
 if(fgProc.waitPids&&fgProc.waitPids.length){
  var last=procByPid(fgProc.waitPids[fgProc.waitPids.length-1]);
  status=last?last.status:127;
 }
 targets.forEach(function(p){p.waited=true;reapProc(p);});
 fgProc.waitStatus=status;
 finishProc(fgProc,status,0);
}
function reapProc(p){
 procs=procs.filter(function(x){return x!==p;});
}
function runTrapCmd(sig){
 captureDepth++;
 try{
  var o=execNode(shParse(traps[sig]),{stdin:""}).out;
  captureDepth--;
  return{out:o,status:lastStatus};
 }catch(e){
  captureDepth--;
  if(e&&e.sentinel)return{out:"",status:0,sentinel:e.sentinel};
  return{out:"",status:1};
 }
}
// deliver a signal to a process, the shell (pid 42) or init (pid 1)
function deliverSignal(pid,sig){
 if(sig===0){
  if(pid===1||pid===42||procByPid(pid))return{out:"",status:0};
  return{err:"kill: "+pid+": no such process\n",status:1};
 }
 if(pid===1)return{err:"kill: 1: operation not permitted\n",status:1};
 if(pid===42){ // the shell itself
  if(traps[sig]==="")return{out:"",status:0};
  if(traps[sig]){var t=runTrapCmd(sig);
   if(t.sentinel)return{out:t.out,status:0,sentinel:t.sentinel};
   return{out:t.out,status:0};}
  if(sig===2||sig===3||sig===18||sig===20||sig===21)
   return{out:"",status:0}; // interactive sh shrugs these off
  return{out:"",status:0,sentinel:"__EXIT__"};
 }
 var p=procByPid(pid);
 if(!p)return{err:"kill: "+pid+": no such process\n",status:1};
 if(p.user!==env.USER&&env.USER!=="root")
  return{err:"kill: "+pid+": operation not permitted\n",status:1};
 if(p.state==="Z")return{out:"",status:0}; // already dead, no effect
 if(sig===20){ // STOP
  if(p.state!=="T"){
   if(p.timer){clearTimeout(p.timer);p.timer=null;}
   if(p.yesTimer){clearInterval(p.yesTimer);p.yesTimer=null;}
   if(p.endsAt)p.remaining=Math.max(0,p.endsAt-Date.now());
   p.state="T";
   if(p.bg)queueNotice(p);
  }
  return{out:"",status:0};
 }
 if(sig===21){ // CONT
  if(p.state==="T"){
   p.state=p.remaining>100?"S":"R";
   if(p.pendingSig){
    var ps=p.pendingSig;p.pendingSig=0;
    return deliverSignal(pid,ps);
   }
   if(p.kind==="yes"){p.state="R";if(p.resume)p.resume();}
   else if(p.bg)armProc(p);
   else if(p===fgProc&&p.kind==="sleep")armFgSleep(p);
  }
  return{out:"",status:0};
 }
 if(sig===18)return{out:"",status:0};
 if(p.ignore[sig])return{out:"",status:0};
 if(p===fgProc){
  // the shell is waiting on this; its traps decide
  if(traps[sig]==="")return{out:"",status:0};
  if(traps[sig]){
   var t2=runTrapCmd(sig);
   p.trapOut=(p.trapOut||"")+t2.out;
   p.trapStatus=t2.status;
   finishProc(p,128+sig,sig);
   return{out:"",status:0};
  }
  finishProc(p,128+sig,sig);
  return{out:"",status:0};
 }
 if(p.state==="T"&&sig!==9){p.pendingSig=sig;return{out:"",status:0};}
 finishProc(p,128+sig,sig);
 return{out:"",status:0};
}
function armFgSleep(p){
 if(p.timer)clearTimeout(p.timer);
 p.endsAt=Date.now()+p.remaining;
 p.timer=setTimeout(function(){
  p.timer=null;
  if(p.state!=="T")finishProc(p,0,0);
 },Math.min(p.remaining,2147483647));
}
function fgInterrupt(sig){
 if(!fgProc)return;
 if(sig===2&&ttyS.echo)print(ttyCharName(ttyS.intr));
 if(sig===3&&ttyS.echo)print(ttyCharName(ttyS.quit));
 if(fgProc.pipeLeader){
  if(traps[sig]==="")return;
  var pipe=fgProc.pipeLeader;
  if(traps[sig]){
   var t=runTrapCmd(sig);
   pipe.trapOut=t.out;pipe.trapStatus=t.status;}
  pipe.closeAll(sig);
  return;}
 deliverSignal(fgProc.pid,sig);
}
function hupJobs(){
 // logout: SIGHUP to session jobs, nohup survives, init adopts it
 procs.slice().forEach(function(p){
  if(!p.bg||p.ppid!==42)return;
  if(p.state==="Z"){reapProc(p);return;}
  if(p.nohup||p.ignore[1]){p.ppid=1;p.jobNo=null;return;}
  if(p.timer)clearTimeout(p.timer);
  reapProc(p);
 });
 pendingNotices=[];
}
function psRows(){
 var rows=[];
 if(!initProc||initProc.state==="Z")
  rows.push(ensureProc({pid:1,ppid:0,user:"root",uid:0,state:"S",
   nice:0,tty:"?",cmd:"init",bg:false,daemon:true}));
 if((phase==="shell"||phase==="run")&&(!shProc||shProc.state==="Z"))
  rows.push(ensureProc({pid:42,ppid:1,user:env.USER,
   uid:(users()[env.USER]||{}).uid||0,state:"S",nice:0,tty:"co",
   cmd:"-sh",bg:false,daemon:true}));
 procs.forEach(function(p){ensureProc(p);rows.push(p);});
 return rows.sort(function(a,b){return a.pid-b.pid;});
}
// ---- waiting, 1979 style. the heads seek from wherever they
// were left, a cold pack spins up, tape moves at 45 ips and
// rewinds at 150, scaled down but in proportion. the console
// runs at 9600 baud, about 960 characters a second. ^C cuts
// the wait; the heads and the tape stay where they got to.
function countNodes(n){
 if(!n||n.type!=="d")return 1;
 var c=1;Object.keys(n.children).forEach(function(k){
  c+=countNodes(n.children[k]);});
 return c;}
function ioDelayForArgv(argv){
 if(!argv.length)return 0;
 var cmd=argv[0].split("/").pop(),args=argv.slice(1);
 function seekTo(x){return diskSeekMs(diskOfPath(x),x);}
 var seekPaths=args.filter(function(a){
  return a[0]!=="-"&&a!=="/dev/mt0";});
 var seek=(seekPaths.length?seekPaths:[cwd]).reduce(
  function(a,x){return a+seekTo(x);},0);
 if(args.some(function(a){return pathOf(a)==="/dev/rk1";})||
    seekPaths.some(function(x){return diskOfPath(x)==="rk1";}))
  seek+=spinUpMs("rk1");
 function blocksOf(a){
  var n=nodeAt(a);if(!n)return 1;
  if(n.type==="d")return countNodes(n);
  return Math.max(1,Math.ceil(size(n)/512));}
 function fileArgs(){
  return args.filter(function(a){return a[0]!=="-";});}
 var d=0;
 switch(cmd){
  case "ls":case "ll":{
   var t=fileArgs();if(!t.length)t=["."];
   d=seek+t.reduce(function(a,x){
    var n=nodeAt(x);
    return a+(n&&n.type==="d"?Object.keys(n.children).length*3:6);
   },0);break;}
  case "cat":case "more":case "grep":case "wc":case "head":case "tail":
  case "od":case "strings":case "sort":case "uniq":case "diff":
  case "awk":case "sed":case "crypt":case "file":
   d=seek+fileArgs().reduce(function(a,x){
    return a+blocksOf(x)*7;},0);break;
  case "cp":case "mv":case "ln":case "rm":case "mkdir":
  case "rmdir":case "touch":case "chmod":case "chown":
   d=seek+fileArgs().reduce(function(a,x){
    return a+blocksOf(x)*5;},0);break;
  case "find":case "du":{
   var roots=fileArgs().filter(function(a){
    return a[0]!=="-";});
   d=seek+(roots.length?roots:["."]).reduce(function(a,x){
    var n=nodeAt(x);return a+(n?countNodes(n)*4:4);},0);break;}
  case "df":d=seek+40;break;
  case "sync":d=160;break;
  case "man":case "help":d=seek+30;break;
  case "ed":d=seek+20;break;
  case "sh":{
   var f=fileArgs()[0],n=f?nodeAt(f):null;
   d=seek+(n?Math.ceil(size(n)/512)*7+40:30);break;}
  case "cc":case "as":case "ld":{
   var bytes=fileArgs().reduce(function(a,x){
    var n=nodeAt(x);return a+(n?size(n):0);},0);
   d=380+Math.floor(bytes/18);break;}
  case "fsck":d=seek+420+countNodes(root)*5;
   disks.rk0.cyl=202;if(disks.rk1.spinning)disks.rk1.cyl=202;break;
  case "mkfs":d=seek+1250;disks.rk1.cyl=202;break;
  case "mount":d=seek+120;break;
  case "umount":d=seek+120;disks.rk1.cyl=0;break;
  case "mt":{
   var sub=args.filter(function(a){return a[0]!=="-";})[0]||"";
   var cnt=parseInt(args[args.length-1],10);
   if(isNaN(cnt)||cnt<1)cnt=1;
   if(sub==="status")d=30;
   else if(sub==="rewind"||sub==="rew")
    d=tapeMoveMs(tapeInches(),150);
   else if(sub==="offline"||sub==="offl"||sub==="rewoffl")
    d=tapeMoveMs(tapeInches(),150)+300;
   else if(sub==="erase")
    d=tapeMoveMs(tapeInches(tape.files.length),45)+400;
   else if(sub==="fsf")
    d=tapeMoveMs(tapeInches(Math.min(tape.files.length,
     tape.pos+cnt))-tapeInches(),45);
   else if(sub==="bsf")
    d=tapeMoveMs(tapeInches()-tapeInches(
     Math.max(0,tape.pos-cnt)),45);
   else if(sub==="eom")
    d=tapeMoveMs(tapeInches(tape.files.length)-tapeInches(),45);
   else if(sub==="online"||sub==="onl")d=620;
   else d=240;
   break;}
  case "tar":case "dump":case "restor":{
   var toTape=args.some(function(a){return a==="/dev/mt0";})||
    !args.some(function(a){return a.indexOf("/")>=0;});
   var bytes2=fileArgs().reduce(function(a,x){
    var n=nodeAt(x);return a+(n?totalSize(n):0);},0);
   d=toTape?tapeMoveMs(Math.max(tapeFileInches(
     {kind:"raw",data:"x".repeat(Math.min(bytes2,200000))}),
     tape.pos<tape.files.length?
      tapeFileInches(tape.files[tape.pos]):0),45)
     +Math.floor(bytes2/60)
    :seek+160+Math.floor(bytes2/26);
   break;}
  case "mail":case "passwd":case "su":case "wall":
   d=seek+25;break;
  default:
   // a script or a.out from disk: load it first
   if(cmd.indexOf("/")>=0||nodeAt("/bin/"+cmd)){
    var exe=nodeAt(argv[0])||nodeAt("/bin/"+cmd);
    if(exe&&exe.content)d=seek+Math.ceil(size(exe)/512)*7;
   }
 }
 return Math.min(Math.round(d),3500);
}
function ioDelayForNode(node){
 if(!node)return 0;
 switch(node.kind){
  case "simple":
   return ioDelayForArgv(node.words.map(function(w){
    return wordRaw(w);}));
  case "pipe":
   return Math.max.apply(null,[0].concat(
    node.stages.map(ioDelayForNode)));
  case "andor":
   return ioDelayForNode(node.left)+ioDelayForNode(node.right);
  case "list":
   return node.items.reduce(function(a,it){
    return a+(it.bg?0:ioDelayForNode(it.node));},0);
  case "subshell":case "brace":
   return ioDelayForNode(node.body);
  case "if":
   return ioDelayForNode(node.cond)+
    Math.max(ioDelayForNode(node.then),ioDelayForNode(node.els));
  case "while":case "until":
   return ioDelayForNode(node.cond)+ioDelayForNode(node.body);
  case "for":return ioDelayForNode(node.body);
  case "case":
   return Math.max.apply(null,[0].concat(node.arms.map(
    function(a){return ioDelayForNode(a.body);})));
 }
 return 0;
}
// run fn after the disk/tape wait; ^C cancels it, as it should
function ioWait(delay,cmdStr,fn){
 var p={pid:nextPid++,ppid:42,user:env.USER,
  uid:(users()[env.USER]||{}).uid||0,cmd:cmdStr,
  bg:false,jobNo:null,state:"S",nice:0,nohup:false,
  ignore:ignoredTraps(),cwd:cwd,timer:null,kind:"io",
  remaining:delay,status:0,sig:0,tty:"co",trapOut:""};
 procs.push(p);fgProc=p;phase="run";setPrompt();
 p.cb=function(done){
  reapProc(done);
  if(done.sig){
   lastStatus=done.trapOut?done.trapStatus:128+done.sig;
   fgDoneSeq++;fgStatusValue=lastStatus;
   fn(null,done);
  }else fn(true,done);
 };
 p.timer=setTimeout(function(){
  p.timer=null;
  if(p.state!=="T")finishProc(p,0,0);
 },delay);
}
function execAsyncNode(node,ctx,cb){
 switch(node.kind){
  case "list":{
   var out="",i=0;
   (function step(){
    if(i>=node.items.length){cb(out);return;}
    var item=node.items[i++];
    if(item.bg){out+=launchBg(item.node,ctx);step();return;}
    try{
     execAsyncNode(item.node,ctx,function(o){
      if(o.indexOf("__MORE__\u0001")>=0||o.indexOf("__ED__")>=0||
         o.indexOf("__SL__")>=0||o.indexOf("__EXIT__")>=0||
         o.indexOf("__PANIC__")>=0){cb(out+o);return;}
      if(o.indexOf("__INTR__")>=0){
       cb(out+o.replace("__INTR__",""));return;}
      out+=o;
      if(pendingLogout){pendingLogout=false;cb(out+"__EXIT__");return;}
      if(errexit&&lastStatus!==0&&scriptDepth>0){cb(out);return;}
      step();
     });
    }catch(e){
     if(e&&e.sentinel){cb(out+e.sentinel);return;}
     if(e&&e.exitNow){lastStatus=e.status;cb(out+(e.out||""));return;}
     throw e;
    }
   })();
   return;}
  case "andor":{
   execAsyncNode(node.left,ctx,function(lo){
   if(lo.indexOf("__MORE__\u0001")>=0||lo.indexOf("__ED__")>=0||
      lo.indexOf("__SL__")>=0||lo.indexOf("__EXIT__")>=0||
      lo.indexOf("__PANIC__")>=0){cb(lo);return;}
   if(lo.indexOf("__INTR__")>=0){cb(lo);return;}
    var go=node.op==="&&"?lastStatus===0:lastStatus!==0;
    if(!go){cb(lo);return;}
    execAsyncNode(node.right,ctx,function(ro){cb(lo+ro);});
   });
   return;}
  case "subshell":case "brace":{
   var r=prepRedirs(node.redirs||[],ctx);
   if(r.error){lastStatus=1;cb(r.error);return;}
   var saved=node.kind==="subshell"?saveShellState():null;
   if(saved){traps=ignoredTraps();trap0=null;}
   execAsyncNode(node.body,{stdin:r.stdin},function(o){
    var mpi=o.indexOf("__MORE__\u0001");
    if(mpi>=0&&r.outFile){ // stdout is a file, not the tty: no pager
     try{o=o.slice(0,mpi)+morePlainText(JSON.parse(o.slice(mpi+9)));}
     catch(e){o=o.slice(0,mpi);}}
    var st=lastStatus;
    if(saved)restoreShellState(saved);
    lastStatus=st;
    cb(applyRedirs(r,{out:o,status:st}).out);
   });
   return;}
  case "pipe":{
   if(pipeHasYes(node)){
    if(cannotFork(16384)){lastStatus=1;cb("sh: cannot fork\n");return;}
    var pres=startPipeline(node,ctx,{bg:false,
     ttyStream:false,cb:function(out,status){
      if(fgProc&&fgProc.pipeLeader){
       var pipe=fgProc.pipeLeader;
       fgProc=null;if(phase==="run")phase="shell";
       lastStatus=pipe.trapOut?pipe.trapStatus:status;
       fgDoneSeq++;fgStatusValue=lastStatus;
       cb((pipe.trapOut||"")+out);return;}
      lastStatus=status;cb(out);}});
    if(pres.error){lastStatus=1;cb(pres.error);return;}
    var lastStage=pres.procs[pres.procs.length-1];
    fgProc={pid:lastStage.pid,pipeLeader:pres.pipe,kind:"pipe-leader"};
    phase="run";setPrompt();
    return;}
   var pdelay=ioDelayForNode(node);
   if(pdelay>=30){
    ioWait(pdelay,nodeCmdStr(node),function(ok,done){
     if(!ok){cb((done.trapOut||"")+"__INTR__");return;}
     try{cb(execNode(node,ctx).out);}
     catch(e){
      if(e&&e.sentinel)cb(e.sentinel);
      else if(e&&e.exitNow){lastStatus=e.status;cb(e.out||"");}
      else if(e&&e.syntax){lastStatus=1;cb("syntax error\n");}
      else if(e&&e.shFatal){lastStatus=1;cb(e.shFatal);}
      else throw e;}
    });
    return;}
   cb(execNode(node,ctx).out);
   return;}
  case "simple":{
   if(yesArgv(node)){
    if(cannotFork(8192)){lastStatus=1;cb("sh: cannot fork\n");return;}
    var yres=startYesProc(node,ctx,{bg:false});
    if(yres.error){lastStatus=1;cb(yres.error);return;}
    var yp=yres.proc;
    fgProc=yp;phase="run";setPrompt();
    yp.cb=function(done){
     reapProc(done);
     var msg="";
     if(done.sig&&done.sig!==2&&!done.trapOut)
      msg=(SIGWORD[done.sig]||"Terminated")+
       (SIGCORE[done.sig]?" - core dumped":"")+"\n";
     lastStatus=done.trapOut?done.trapStatus:done.status;
     fgDoneSeq++;fgStatusValue=lastStatus;
     cb((done.trapOut||"")+(done.yesError||"")+msg);};
    return;}
   var argv=simpleArgv(node);
   if(argv&&!node.assigns.length){
    var un=unwrapCmd(argv);
    if(un&&un.argv[0]==="sleep"&&un.argv.length===2&&
       /^\d+$/.test(un.argv[1])&&binOk("sleep")&&
       (!un.nohup||binOk("nohup"))&&(!un.nice||binOk("nice"))){
     var r2=prepRedirs(node.redirs,ctx);
     if(r2.error){lastStatus=1;cb(r2.error);return;}
     var p={pid:nextPid++,ppid:42,user:env.USER,
      uid:(users()[env.USER]||{}).uid||0,cmd:nodeCmdStr(node),
      bg:false,jobNo:null,state:"S",nice:un.nice,nohup:un.nohup,
      ignore:ignoredTraps(),cwd:cwd,timer:null,kind:"sleep",
      remaining:+un.argv[1]*1000,status:0,sig:0,tty:"co",trapOut:""};
     if(p.nohup)p.ignore[1]=1;
     procs.push(p);
     fgProc=p;phase="run";setPrompt();
     p.cb=function(done){
      reapProc(done);
      var msg="";
      if(done.sig&&done.sig!==2&&!done.trapOut)
       msg=(SIGWORD[done.sig]||"Terminated")+
        (SIGCORE[done.sig]?" - core dumped":"")+"\n";
      lastStatus=done.trapOut?done.trapStatus:done.status;
      fgDoneSeq++;fgStatusValue=lastStatus;
      var applied=applyRedirs(r2,{out:"",status:done.status});
      cb(applied.out+(done.trapOut||"")+msg);
     };
     if(p.remaining===0){finishProc(p,0,0);}
     else armFgSleep(p);
     return;
    }
    if(argv[0]==="wait"){
     var wpids=argv.slice(1),badWait=null;
     for(var wi=0;wi<wpids.length;wi++){
      if(!/^\d+$/.test(wpids[wi])||!procByPid(+wpids[wi])||
         !procByPid(+wpids[wi]).bg)badWait=wpids[wi];
     }
     if(badWait!==null){
      lastStatus=127;
      cb("wait: "+badWait+": no such process\n");return;
     }
     var targets=wpids.length?wpids.map(function(x){return procByPid(+x);}):
      sessionJobs();
     if(!targets.length){lastStatus=0;cb("");return;}
     if(targets.every(function(p){return p.state==="Z";})){
      var st2=wpids.length?targets[targets.length-1].status:0;
      targets.forEach(function(p){p.waited=true;reapProc(p);});
      lastStatus=st2;cb("");return;
     }
     targets.forEach(function(p){p.waited=true;});
     var wp={pid:nextPid++,ppid:42,user:env.USER,
      uid:(users()[env.USER]||{}).uid||0,cmd:nodeCmdStr(node),
      bg:false,jobNo:null,state:"S",nice:0,nohup:false,ignore:{},
      cwd:cwd,timer:null,kind:"wait",
      waitPids:wpids.length?wpids.map(Number):null,
      remaining:0,status:0,sig:0,tty:"co",trapOut:""};
     procs.push(wp);
     fgProc=wp;phase="run";setPrompt();
     wp.cb=function(done){
      reapProc(done);
      var msg="";
      if(done.sig&&done.sig!==2&&!done.trapOut)
       msg=(SIGWORD[done.sig]||"Terminated")+"\n";
      lastStatus=done.trapOut?done.trapStatus:
       (done.sig?done.status:done.waitStatus||0);
      fgDoneSeq++;fgStatusValue=lastStatus;
      cb((done.trapOut||"")+msg);
     };
     checkWaiters();
     return;
    }
   }
   var delay=ioDelayForNode(node);
   if(delay>=30){
    ioWait(delay,nodeCmdStr(node),function(ok,done){
     if(!ok){cb((done.trapOut||"")+"__INTR__");return;}
     try{cb(execNode(node,ctx).out);}
     catch(e){
      if(e&&e.sentinel)cb(e.sentinel);
      else if(e&&e.exitNow){lastStatus=e.status;cb(e.out||"");}
      else if(e&&e.syntax){lastStatus=1;cb("syntax error\n");}
      else if(e&&e.shFatal){lastStatus=1;cb(e.shFatal);}
      else throw e;}
    });
    return;
   }
   var res=execNode(node,ctx);
   cb(res.out);
   return;}
  default:{
   var delay2=ioDelayForNode(node);
   if(delay2>=30){
    ioWait(delay2,nodeCmdStr(node),function(ok,done){
     if(!ok){cb((done.trapOut||"")+"__INTR__");return;}
     try{cb(execNode(node,ctx).out);}
     catch(e){
      if(e&&e.sentinel)cb(e.sentinel);
      else if(e&&e.exitNow){lastStatus=e.status;cb(e.out||"");}
      else if(e&&e.syntax){lastStatus=1;cb("syntax error\n");}
      else if(e&&e.shFatal){lastStatus=1;cb(e.shFatal);}
      else throw e;}
    });
    return;
   }
   var res2=execNode(node,ctx);
   cb(res2.out);
   return;}
 }
}
function execAsyncTop(line,cb){
 if(phase==="panic"){cb("");return;}
 var tree;
 try{tree=shParse(line);}
 catch(e){
  if(e&&e.syntax){lastStatus=1;cb("syntax error\n");return;}
  throw e;
 }
 try{
  execAsyncNode(tree,{stdin:""},cb);
 }catch(e){
  if(e&&e.sentinel){cb(e.sentinel);return;}
  if(e&&e.syntax){lastStatus=1;cb("syntax error\n");return;}
  if(e&&e.shFatal){lastStatus=1;cb(e.shFatal);return;}
  if(e&&e.exitNow){lastStatus=e.status;cb(e.out||"");return;}
  if(e&&(e.breakNow||e.continueNow||e.returnNow)){
   lastStatus=1;cb(shErr("bad break/return"));return;}
  throw e;
 }
}

// crypt, a rotor machine, the way crypt(1) does it in V7: three
// rotors, stepping as it goes, keyed by an eight character key.
// DES exists, but in V7 it lives in crypt(3), for passwords;
// file encryption with it was export restricted and did not ship.
function rotorState(key){
 var st=[0,0,0],i;
 for(i=0;i<8;i++){
  var c=i<key.length?key.charCodeAt(i)&255:0;
  st[i%3]=((st[i%3]*33)^c^(i*61))&255;
 }
 if(!st[0]&&!st[1]&&!st[2])st[0]=1;
 return{rot:st,pos:0};
}
function rotorByte(st){
 // rotors step like an odometer, fast one first
 st.pos++;
 st.rot[0]=(st.rot[0]+1)&255;
 if(st.rot[0]===0){
  st.rot[1]=(st.rot[1]+1)&255;
  if(st.rot[1]===0)st.rot[2]=(st.rot[2]+1)&255;
 }
 var a=st.rot[0],b=st.rot[1],c=st.rot[2];
 var x=(a^((b<<3)|(b>>>5))^((c<<5)|(c>>>3))^st.pos)&255;
 x=((x*73)+41)&255;
 x^=(x>>>4);
 return x&255;
}
function utf8Bytes(str){
 var out=[];
 for(var i=0;i<str.length;i++){
  var c=str.codePointAt(i); if(c>65535)i++;
  if(c<128)out.push(c);
  else if(c<2048)out.push(192|(c>>6),128|(c&63));
  else if(c<65536)out.push(224|(c>>12),128|((c>>6)&63),128|(c&63));
  else out.push(240|(c>>18),128|((c>>12)&63),128|((c>>6)&63),128|(c&63));
 }
 return out;
}
function utf8String(bytes){
 var out="",i=0;
 while(i<bytes.length){
  var c=bytes[i];
  if(c<128){out+=String.fromCharCode(c);i++;}
  else if(c>=194&&c<224&&i+1<bytes.length){
   out+=String.fromCodePoint(((c&31)<<6)|(bytes[i+1]&63));i+=2;}
  else if(c>=224&&c<240&&i+2<bytes.length){
   out+=String.fromCodePoint(((c&15)<<12)|((bytes[i+1]&63)<<6)|(bytes[i+2]&63));i+=3;}
  else if(c>=240&&c<245&&i+3<bytes.length){
   out+=String.fromCodePoint(((c&7)<<18)|((bytes[i+1]&63)<<12)|
    ((bytes[i+2]&63)<<6)|(bytes[i+3]&63));i+=4;}
  else{out+="\ufffd";i++;}
 }
 return out;
}
function rotorCryptText(text,key,dec){
 var st=rotorState(key),bytes,i,out=[];
 if(dec){
  var clean=text.replace(/\s+/g,"");
  bytes=[];
  for(i=0;i<clean.length;i++)bytes.push((clean.charCodeAt(i)-256)&255);
  if(!bytes.length)return null;
  for(i=0;i<bytes.length;i++)out.push(bytes[i]^rotorByte(st));
  var pad=out[out.length-1];
  if(pad<1||pad>8||pad>out.length)return null;
  for(i=out.length-pad;i<out.length;i++)if(out[i]!==pad)return null;
  return utf8String(out.slice(0,out.length-pad));
 }
 bytes=utf8Bytes(text);
 var p=8-(bytes.length%8);
 for(i=0;i<p;i++)bytes.push(p);
 for(i=0;i<bytes.length;i++)out.push(bytes[i]^rotorByte(st));
 var s="";
 for(i=0;i<out.length;i++){
  s+=String.fromCharCode(256+out[i]);
  if((i+1)%64===0&&i+1<out.length)s+="\n";
 }
 return s+"\n";
}
function runOne(argv,stdin){
 if(!argv.length)return stdin||"";
 var cmd=argv[0],args=argv.slice(1);
 if(dead)return cmd+": not found\n";
 // resolve like sh: builtins, else look the file up in $PATH
 if(BUILTINS.indexOf(cmd)<0){
  var exe=null,base=cmd,denied=false;
  if(cmd.indexOf("/")>=0){
   exe=nodeAt(cmd);base=cmd.split("/").filter(Boolean).pop()||cmd;
   if(exe&&(exe.type!=="f"||!canExec(exe)))denied=true,exe=null;
  }else{
   var dirs=(env.PATH||"").split(":");
   for(var di=0;di<dirs.length;di++){
    var cand=nodeAt((dirs[di]||".")+"/"+cmd);
    if(!cand)continue;
    if(cand.type==="f"&&canExec(cand)){exe=cand;break;}
    denied=true;
   }
  }
  if(!exe)return cmd+(denied?": permission denied\n":": not found\n");
  if(CMDS.indexOf(base)<0)return cmd+": cannot execute\n";
  cmd=base;
 }
 function err(m){return cmd+": "+m+"\n";}
 function usage(u){return "usage: "+u+"\n";}
 // bad flags, old style
 function badOpt(allowed,u){
  for(var i=0;i<args.length;i++){var a=args[i];
   if(a.length>1&&a[0]==="-"){
    if(a[1]==="-")return cmd+": "+a+": unknown option\n"+usage(u);
    for(var j=1;j<a.length;j++)if(allowed.indexOf(a[j])<0)
     return cmd+": -"+a[j]+": unknown option\n"+usage(u);
   }}
  return "";
 }
 function flags(){return args.filter(function(a){return a.length>1&&a[0]==="-";}).join("");}
 function rest(){return args.filter(function(a){return !(a.length>1&&a[0]==="-");});}
 var bad;
 switch(cmd){
 case "exit":case "logout":{
  if(cmd==="logout"&&args.length)return usage("logout");
  if(args.length>1)return usage("exit [n]");
  if(args.length&&!/^-?\d+$/.test(args[0]))return "sh: exit: "+args[0]+": bad number\n";
  return "__EXIT__";}
 case "help":if(args.length)return usage("help");return columnize(CMDS.filter(function(c){return BUILTINS.indexOf(c)>=0||nodeAt("/bin/"+c);}));
 case "man":
  if(args.length!==1)return usage("man command");
  return MAN[args[0]]?wrapText(MAN[args[0]])+"\n":("No manual entry for "+args[0])+"\n";
 case "pwd":if(args.length)return usage("pwd");return cwd+"\n";
 case "whoami":if(args.length)return usage("whoami");return env.USER+"\n";
 case "uname":{
  bad=badOpt("asnrvm","uname [-asnrvm]");if(bad)return bad;
  if(rest().length)return usage("uname [-asnrvm]");
  var f=flags(),fields={s:"Yayix",n:"yayo",r:"2.0",v:"#1",m:"PDP-11/70"},pick=[];
  if(!f)pick=["s"];else if(f.indexOf("a")>=0)pick=["s","n","r","v","m"];
  else "snrvm".split("").forEach(function(k){if(f.indexOf(k)>=0)pick.push(k);});
  return pick.map(function(k){return fields[k];}).join(" ")+"\n";}
 case "date":{
  if(args.length>1)return usage("date [+format]");
  if(args.length&&args[0][0]!=="+")return usage("date [+format]");
  var d=new Date();
  if(args.length){var pad=function(x){return String(x).padStart(2,"0");};
   return args[0].slice(1).replace(/%Y/g,d.getFullYear()).replace(/%m/g,pad(d.getMonth()+1)).replace(/%d/g,pad(d.getDate())).replace(/%H/g,pad(d.getHours())).replace(/%M/g,pad(d.getMinutes())).replace(/%S/g,pad(d.getSeconds()))+"\n";}
  var days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],mons=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],pad2=function(x){return String(x).padStart(2,"0");};
  var tz="";try{tz=new Intl.DateTimeFormat("en-US",{timeZoneName:"short"}).formatToParts(d).find(function(x){return x.type==="timeZoneName";}).value;}catch(e){}
  return days[d.getDay()]+" "+mons[d.getMonth()]+" "+String(d.getDate()).padStart(2)+" "+pad2(d.getHours())+":"+pad2(d.getMinutes())+":"+pad2(d.getSeconds())+(tz?" "+tz:"")+" "+d.getFullYear()+"\n";}
 case "clear":if(args.length)return usage("clear");clearScreen();return "";
 case "sl":{
  bad=badOpt("alFe","sl [-alFe]");if(bad)return bad;
  if(rest().length)return usage("sl [-alFe]");
  return "__SL__"+flags();}
 case "sync":clearDirty();return "";
 case "yes":{
  // foreground, background and piped yes are real processes,
  // handled before this. in a script or command substitution
  // the shell runs synchronously, so one chunk stands in.
  var yline=(args[0]!==undefined?args[0]:"y")+"\n";
  return yline.repeat(Math.ceil(8192/yline.length));}
 case "cron":case "update":case "uucico":{
  if(args.length)return usage(cmd);
  if(env.USER!=="root")return err("permission denied");
  startDaemon(cmd);return "";}
 case "true":case "false":return "";
 case "echo":{
  var nl="\n";if(args[0]==="-n"){nl="";args=args.slice(1);}
  var txt=args.join(" ").replace(/\\(n|t|c|r|\\)/g,function(m,c){
   if(c==="n")return "\n";if(c==="t")return "\t";if(c==="r")return "\r";
   if(c==="c"){nl="";return "";}return "\\";});
  return txt+nl;}
 case "ps":{
  var pf="";
  for(var pai=0;pai<args.length;pai++){
   var pa=args[pai];
   if(pa[0]==="-"&&pa.length>1){
    for(var paj=1;paj<pa.length;paj++){
     if("auxl".indexOf(pa[paj])<0)
      return cmd+": -"+pa[paj]+": unknown option\n"+usage("ps [-auxl]");
     pf+=pa[paj];}
   }else if(/^[auxl]+$/.test(pa))pf+=pa; // ps aux, no dash, old style
   else return usage("ps [-auxl]");
  }
  var rows=psRows();
  rows.push(ensureProc({pid:nextPid++,ppid:42,user:env.USER,
   uid:(users()[env.USER]||{}).uid||0,state:"R",nice:0,tty:"co",
   cmd:"ps"+(args.length?" "+args.join(" "):""),bg:false,
   cpuMs:5,startAt:Date.now()-200}));
  rows=rows.filter(function(r){
   if(pf.indexOf("x")>=0)return true;
   if(r.tty==="?")return false;
   if(pf.indexOf("a")>=0)return true;
   return r.pid===42||r.ppid===42;
  });
  function statOf(r){
   return r.state+(r.resident===false&&r.state!=="Z"?"W":"")+
    (r===fgProc?"+":"");}
  function timeOf(r){
   var sec=Math.floor((r.cpuMs||0)/1000);
   return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");}
  function cpuOf(r){
   var elapsed=Math.max(1,Date.now()-(r.startAt||Date.now()));
   return Math.min(99.9,(r.cpuMs||0)/elapsed*100).toFixed(1);}
  function cmdOf(r){return r.state==="Z"?r.cmd+" <defunct>":r.cmd;}
  var out="",narrow=termCols()<48;
  if(pf.indexOf("u")>=0&&narrow){
   out+="USER   PID TT STAT TIME COMMAND\n";
   rows.forEach(function(r){
    out+=String(r.user).padEnd(6)+" "+String(r.pid).padStart(4)+" "+
     String(r.tty).padEnd(2)+" "+statOf(r).padEnd(4)+" "+timeOf(r)+" "+cmdOf(r)+"\n";});
  }else if(pf.indexOf("u")>=0){
   out+="USER     PID %CPU  SZ TT STAT TIME COMMAND\n";
   rows.forEach(function(r){
    out+=String(r.user).padEnd(6)+" "+String(r.pid).padStart(4)+
     " "+cpuOf(r).padStart(4)+" "+String(Math.round(r.size/1024)).padStart(4)+
     " "+String(r.tty).padEnd(2)+" "+
     statOf(r).padEnd(4)+" "+timeOf(r)+" "+cmdOf(r)+"\n";});
  }else if(pf.indexOf("l")>=0&&narrow){
   out+="S  UID  PID PPID NI TT TIME CMD\n";
   rows.forEach(function(r){
    out+=statOf(r).padEnd(2)+" "+String(r.uid).padStart(4)+" "+
     String(r.pid).padStart(4)+" "+String(r.ppid).padStart(4)+" "+
     String(r.nice||0).padStart(2)+" "+String(r.tty).padEnd(2)+
     " "+timeOf(r)+" "+cmdOf(r)+"\n";});
  }else if(pf.indexOf("l")>=0){
   out+="S   UID   PID  PPID PRI NI TTY  TIME CMD\n";
   rows.forEach(function(r){
    out+=statOf(r).padEnd(2)+" "+String(r.uid).padStart(5)+" "+
     String(r.pid).padStart(5)+" "+String(r.ppid).padStart(5)+" "+
     String(20+(r.nice||0)).padStart(3)+" "+String(r.nice||0).padStart(2)+
     " "+String(r.tty).padEnd(3)+" "+timeOf(r)+" "+cmdOf(r)+"\n";});
  }else{
   out+="  PID TTY TIME CMD\n";
   rows.forEach(function(r){
    out+=String(r.pid).padStart(5)+" "+String(r.tty).padEnd(3)+
     " "+timeOf(r)+" "+cmdOf(r)+"\n";});
  }
  return out;}
 case "df":{
  bad=badOpt("","df [file]");if(bad)return bad;
  if(args.length>1)return usage("df [file]");
  if(args.length&&!nodeAt(args[0]))return err(args[0]+": no such file or directory");
  if(args.length){
   var dn=diskOfPath(args[0]);
   return "/dev/"+dn+"  "+fsUsage(dn).freeBlocks+"\n";}
  var dfout="/dev/rk0  "+fsUsage("rk0").freeBlocks+"\n";
  if(disks.rk1.mountPoint&&disks.rk1.fs)
   dfout+="/dev/rk1  "+fsUsage("rk1").freeBlocks+"\n";
  return dfout;}
 case "cd":{
  if(args.length>1)return usage("cd [dir]");
  var t=args[0]||env.HOME||"/";
  if(t==="-"){var tmp=cwd;cwd=oldcwd;oldcwd=tmp;env.PWD=cwd;return cwd+"\n";}
  var chk=nodeChecked(t),n=chk.node;
  if(!n)return err(t+(chk.denied?": permission denied":
   ": no such file or directory"));
  if(n.type!=="d")return err(t+": not a directory");
  if(!canExec(n))return err(t+": permission denied");
  oldcwd=cwd;cwd=pathOf(t);env.PWD=cwd;return "";}
 // ls
 case "ls":case "ll":{
  bad=badOpt("ladrFist","ls [-ladrFist] [file ...]");if(bad)return bad;
  var fl=flags(),targets=rest();
  if(cmd==="ll")fl+="l";if(!targets.length)targets=["."];
  var res="";
  targets.forEach(function(t){var chk=nodeChecked(t),n=chk.node;
   if(!n){res+=err(t+(chk.denied?": permission denied":
    ": no such file or directory"));return;}
   if(n.type!=="d"||fl.indexOf("d")>=0){res+=lsLine(t.split("/").pop()||"/",n,fl,t)+"\n";return;}
   if(!canRead(n)){res+=err(t+": permission denied");return;}
   var names=Object.keys(n.children).sort();
   if(fl.indexOf("t")>=0)names.sort(function(a,b){return (n.children[b].mtime||0)-(n.children[a].mtime||0);});
   if(fl.indexOf("r")>=0)names.reverse();
   if(fl.indexOf("a")>=0)names=[".",".."].concat(names);
   if(targets.length>1)res+=t+":\n";
   if(fl.indexOf("l")>=0)res+="total "+names.reduce(function(a,name){var c=name==="."?n:(name===".."?(nodeAt(pathOf(t+"/.."))||n):n.children[name]);return a+nodeBlocks(c);},0)+"\n";
   if(fl.indexOf("l")>=0||fl.indexOf("i")>=0||fl.indexOf("s")>=0)names.forEach(function(name){
    if(!canExec(n)&&name!=="."&&name!==".."){res+=name+": permission denied\n";return;}
    var c=name==="."?n:(name===".."?(nodeAt(pathOf(t+"/.."))||n):n.children[name]);res+=lsLine(name,c,fl)+"\n";});
   else res+=columnize(names.map(function(name){return lsLine(name,n.children[name],fl);}));
  });return res;}
 case "cat":{
  bad=badOpt("u","cat [-u] [file ...]");if(bad)return bad;
  var files=rest();if(!files.length)return stdin||"";
  var r="";files.forEach(function(a){if(a==="-"){r+=stdin||"";return;}
   if(pathOf(a)==="/dev/mt0"){var tr=tapeRead("cat",null);
    if(tr.error)r+=tr.error;else r+=tapeRaw(tr.file);return;}
   var chk=nodeChecked(a),n=chk.node;
   if(!n)r+=err(a+(chk.denied?": permission denied":": no such file or directory"));
   else if(n.type==="d")r+=err(a+": is a directory");
   else if(n.type==="f"&&!canRead(n))r+=err(a+": permission denied");
   else r+=n.content;});return r;}
 case "touch":case "mkdir":case "rmdir":{markDirty(cwd);
  bad=badOpt("",cmd+" file ...");if(bad)return bad;
  if(!args.length)return usage(cmd+" file ...");
  var r2="";
  args.forEach(function(a){
   if(cmd==="touch"){var ex=nodeAt(a);if(ex){
     if(!canWrite(ex)){r2+=err(a+": permission denied");return;}
     ex.mtime=Date.now();return;}var p=parentOf(a);if(!p||!p.parent||p.parent.type!=="d")r2+=err(a+": no such file or directory");else if(!canWriteDir(p.parent))r2+=err(a+": permission denied");else{var ce=createCheck(a,p.parent,0);if(ce)r2+=ce;else{var nf=F("",0o666&~umaskVal);nf.mtime=Date.now();inheritGroup(nf,p.parent);p.parent.children[p.name]=nf;}}}
   else if(cmd==="mkdir"){if(nodeAt(a)){r2+=err(a+": file exists");return;}var p2=parentOf(a);if(!p2||!p2.parent||p2.parent.type!=="d")r2+=err(a+": no such file or directory");else if(!canWriteDir(p2.parent))r2+=err(a+": permission denied");else{var ce2=createCheck(a,p2.parent,1);if(ce2)r2+=ce2;else{var nd=D({},0o777&~umaskVal);nd.mtime=Date.now();inheritGroup(nd,p2.parent);p2.parent.children[p2.name]=nd;p2.parent.mtime=Date.now();}}}
   else{var n=nodeAt(a);if(!n)r2+=err(a+": no such file or directory");else if(n.type!=="d")r2+=err(a+": not a directory");else if(Object.keys(n.children).length)r2+=err(a+": directory not empty");else{var p3=parentOf(a);
     if(!canWriteDir(p3.parent)||stickyBlock(p3.parent,n))r2+=err(a+": permission denied");
     else unlinkEntry(p3.parent,p3.name,a);}}
  });return r2;}
 case "rm":{markDirty(cwd);
  bad=badOpt("rf","rm [-rf] file ...");if(bad)return bad;
  var fl2=flags(),tg=rest(),r5="";
  if(!tg.length)return usage("rm [-rf] file ...");
  for(var pi2=0;pi2<tg.length;pi2++){
   var pp3=pathOf(tg[pi2]);
   if(pp3==="/yayix")return panicText("no kernel");
   if(pp3==="/etc/passwd")return panicText("cannot open /etc/passwd");
   if(pp3==="/etc"&&fl2.indexOf("r")>=0)return panicText("cannot open /etc/passwd");
   if(pp3==="/"&&fl2.indexOf("r")>=0){root=D({});cwd="/";return panicText("root file system gone");}
  }
  tg.forEach(function(a){
   if(a==="."||a===".."){r5+=err("cannot remove \'"+a+"\'");return;}
   if(pathOf(a)==="/"){
    if(fl2.indexOf("r")>=0){root=D({});cwd="/";return panicText("root file system gone");}
    r5+=err("/: is a directory");return;}
   if(pathOf(a)==="/yayix")return panicText("no kernel");
   if(pathOf(a)==="/etc/passwd")return panicText("cannot open /etc/passwd");
   if(pathOf(a)==="/etc"&&fl2.indexOf("r")>=0)return panicText("cannot open /etc/passwd");
   var n=nodeAt(a);if(!n){if(fl2.indexOf("f")<0)r5+=err(a+": no such file or directory");return;}
   if(n.type==="d"&&fl2.indexOf("r")<0){r5+=err(a+": is a directory");return;}
   var p=parentOf(a);
   if(!canWriteDir(p.parent)||stickyBlock(p.parent,n)){
    r5+=err(a+": permission denied");return;}
   if(n.type==="d"&&!rmTreeOk(n)){r5+=err(a+": permission denied");return;}
   unlinkEntry(p.parent,p.name,a);
  });return r5;}
 case "cp":case "mv":{markDirty(cwd);
  bad=badOpt(cmd==="cp"?"r":"f",cmd+" file1 file2");if(bad)return bad;
  var srcs=rest();
  if(srcs.length<2)return usage(cmd+" file1 file2");
  var dest=srcs[srcs.length-1],dn=nodeAt(dest),r6="";
  if(cmd==="mv"&&srcs.slice(0,-1).some(function(s){return pathOf(s)==="/yayix";}))
   return panicText("no kernel");
  if(cmd==="mv"&&srcs.slice(0,-1).some(function(s){return pathOf(s)==="/etc/passwd";}))
   return panicText("cannot open /etc/passwd");
  if(srcs.length>2&&!(dn&&dn.type==="d"))return err(dest+": not a directory");
  if(pathOf(dest)==="/dev/mt0"){
   var tbad=tapeCheck("cp");if(tbad)return tbad;
   var csrc=nodeAt(srcs[0]);
   if(!csrc)return err(srcs[0]+": no such file or directory");
   if(csrc.type==="d")return err(srcs[0]+": is a directory");
   if(csrc.type==="f"&&!canRead(csrc))
    return err(srcs[0]+": permission denied");
   var tw=tapeWrite({kind:"raw",data:csrc.type==="f"?csrc.content:""});
   if(tw){lastStatus=1;return "cp: "+tw;}
   if(cmd==="mv"){var mq=parentOf(srcs[0]);if(mq&&mq.parent)delete mq.parent.children[mq.name];}
   return "";}
  if(pathOf(srcs[0])==="/dev/mt0"&&srcs.length===2){
   var trd=tapeRead("cp",null);if(trd.error)return trd.error;
   var cw=writeFile(dest,tapeRaw(trd.file),false);
   return cw&&typeof cw==="string"?cw:"";}
  if(pathOf(dest)==="/dev/null"||pathOf(dest)==="/dev/tty"||pathOf(dest)==="/dev/tty0"){
   if(cmd==="mv")srcs.slice(0,-1).forEach(function(sp2){var q=parentOf(sp2);if(q&&q.parent)delete q.parent.children[q.name];});
   return "";}
  srcs.slice(0,-1).forEach(function(srcPath){
   var schk=nodeChecked(srcPath),src=schk.node;
   if(!src){r6+=err(srcPath+(schk.denied?": permission denied":
    ": no such file or directory"));return;}
   if(cmd==="cp"&&src.type==="f"&&!canRead(src)){
    r6+=err(srcPath+": permission denied");return;}
   if(cmd==="cp"&&src.type==="d"&&!treeReadable(src)){
    r6+=err(srcPath+": permission denied");return;}
   if(pathOf(srcPath)===pathOf(dest)&&!(dn&&dn.type==="d")){r6+=err(srcPath+" and "+dest+" are identical");return;}
   if(cmd==="cp"&&src.type==="d"&&flags().indexOf("r")<0){r6+=err(srcPath+": is a directory");return;}
   var dp;
   if(dn&&dn.type==="d")dp={parent:dn,name:srcPath.split("/").filter(Boolean).pop().slice(0,14)};
   else{dp=parentOf(dest);if(!dp||!dp.parent||dp.parent.type!=="d"){r6+=err(dest+": no such file or directory");return;}}
   var existing=dp.parent.children[dp.name];
   if(cmd==="mv"){
    var sp0=parentOf(srcPath);
    if(!canWriteDir(dp.parent)||!sp0||!canWriteDir(sp0.parent)||
       stickyBlock(sp0.parent,src)||stickyBlock(dp.parent,existing)){
     r6+=err(dest+": permission denied");return;}
    if(diskOfPath(srcPath)!==diskOfPath(dest)){
     // mv across devices is copy, then unlink
     if(src.type==="d"){r6+=err(srcPath+": is a directory");return;}
     var mtarget=(dn&&dn.type==="d")?
      pathOf(dest)+"/"+dp.name:pathOf(dest);
     var mw2=writeFile(mtarget,src.content||"",false);
     if(mw2&&typeof mw2==="string"){r6+=mw2;return;}
     var mn=nodeAt(mtarget);
     if(mn){mn.mode=src.mode;mn.owner=src.owner;mn.group=src.group;}
     unlinkEntry(sp0.parent,sp0.name,srcPath);
     return;}
    if(existing&&existing!==src)
     unlinkEntry(dp.parent,dp.name,dest);
    dp.parent.children[dp.name]=src;
    if(!(dp.parent===sp0.parent&&dp.name===sp0.name))
     delete sp0.parent.children[sp0.name];
    markDirty(dest);
    return;}
   if(existing&&existing.type==="f"&&!canWrite(existing)){
    r6+=err(dest+": permission denied");return;}
   if(!existing&&!canWriteDir(dp.parent)){
    r6+=err(dest+": permission denied");return;}
   if(src.type==="c"){
    var ce5=existing?"":createCheck(dest,dp.parent,0);
    if(ce5){r6+=ce5;return;}
    var ef=F("");ef.mtime=Date.now();
    inheritGroup(ef,dp.parent);dp.parent.children[dp.name]=ef;}
   else if(src.type==="f"){
    var ctarget=(dn&&dn.type==="d")?
     pathOf(dest)+"/"+dp.name:pathOf(dest);
    var cw2=writeFile(ctarget,src.content||"",false);
    if(cw2&&typeof cw2==="string")r6+=cw2;
    var cn=nodeAt(ctarget);
    if(cn&&!(existing&&existing.type==="f")){
     cn.mode=src.mode&~umaskVal&0o777;
     cn.owner=env.USER;cn.group=primaryGroup(env.USER);}}
   else{
    var needI=0,needB=0;
    (function cnt(x){needI++;needB+=nodeBlocks(x);
     if(x.type==="d")Object.keys(x.children).forEach(function(k){
      cnt(x.children[k]);});})(src);
    var cu=fsUsage(diskOfPath(dest));
    if(cu.freeInodes<needI){
     r6+=err(dest+": no inodes left on device");return;}
    if(cu.freeBlocks<needB){
     r6+=err(dest+": no space left on device");return;}
    var cpNode=clone(src);
    (function fixOwner(x){x.owner=env.USER;
     x.group=primaryGroup(env.USER);
     if(x.type==="d")Object.keys(x.children).forEach(function(k){
      fixOwner(x.children[k]);});})(cpNode);
    if(existing&&existing.type==="f"){
     cpNode.mode=existing.mode;cpNode.owner=existing.owner;
     cpNode.group=existing.group;}
    else cpNode.mode=src.mode&~umaskVal&0o777;
    dp.parent.children[dp.name]=cpNode;}
  });return r6;}
 case "chmod":{
  if(args.length<2)return usage("chmod mode file ...");
  var spec=args[0];
  // a mode written out, r--r--r-- or rwxrwxrwx, as ls shows it
  var written=spec.match(/^[-d]?([rwxstST-]{9})$/);
  var octal=/^[0-7]{1,4}$/.test(spec);
  var clauses=spec.split(",").map(function(c){
   return c.match(/^([ugoa]*)([+-=])([rwxXst]*)$/);});
  if(!written&&!octal&&clauses.some(function(c){return !c;}))
   return err("bad mode: "+spec);
  var r7="";args.slice(1).forEach(function(a){
   var chk=nodeChecked(a),n=chk.node;
   if(!n){r7+=err(a+(chk.denied?": permission denied":
    ": no such file or directory"));return;}
   if(env.USER!=="root"&&n.owner!==env.USER){
    r7+=err(a+": not owner");return;}
   if(octal){n.mode=parseInt(spec,8)&0o7777;return;}
   if(written){
    var wm=0,wstr=written[1];
    for(var wi=0;wi<9;wi++){
     var wc=wstr[wi];
     if(wc!=="-")wm|=1<<(8-wi);
     if(wi===2&&(wc==="s"||wc==="S"))wm|=0o4000;
     if(wi===5&&(wc==="s"||wc==="S"))wm|=0o2000;
     if(wi===8&&(wc==="t"||wc==="T"))wm|=0o1000;}
    n.mode=wm;return;}
   clauses.forEach(function(sym){
    var who=sym[1]||"a",bits=0,special=0;
    sym[3].split("").forEach(function(c){
     if(c==="s"){if(who.indexOf("u")>=0||who==="a")special|=0o4000;
      if(who.indexOf("g")>=0||who==="a")special|=0o2000;}
     else if(c==="t")special|=0o1000;
     else if(c==="X"){if(n.type==="d"||(n.mode&0o111))bits|=1;}
     else bits|={r:4,w:2,x:1}[c];});
    var mask=0;
    if(who.indexOf("u")>=0||who.indexOf("a")>=0)mask|=bits<<6;
    if(who.indexOf("g")>=0||who.indexOf("a")>=0)mask|=bits<<3;
    if(who.indexOf("o")>=0||who.indexOf("a")>=0)mask|=bits;
    if(sym[2]==="+")n.mode|=mask|special;
    else if(sym[2]==="-")n.mode&=~(mask|special);
    else{
     var keep=0;
     if(!(who.indexOf("u")>=0||who.indexOf("a")>=0))keep|=0o4700;
     if(!(who.indexOf("g")>=0||who.indexOf("a")>=0))keep|=0o2070;
     if(!(who.indexOf("o")>=0||who.indexOf("a")>=0))keep|=0o1007;
     n.mode=(n.mode&keep)|mask|special;}
   });
  });return r7;}
 case "chown":{
  if(args.length<2)return usage("chown owner[.group] file ...");
  var ownParts=args[0].split(/[:.]/),own=ownParts[0],grp=ownParts[1];
  if(own&&!users()[own])return err("unknown user: "+own);
  if(grp&&!groups()[grp])return err("unknown group: "+grp);
  if(!own&&!grp)return err("bad owner: "+args[0]);
  if(env.USER!=="root")return err("not owner");
  var r8="";args.slice(1).forEach(function(a){
   var chk=nodeChecked(a),n=chk.node;
   if(!n){r8+=err(a+(chk.denied?": permission denied":
    ": no such file or directory"));return;}
   if(own)n.owner=own;
   if(grp)n.group=grp;
   else if(own)n.group=primaryGroup(own);});
  return r8;}
 case "du":{
  bad=badOpt("as","du [-as] [file ...]");if(bad)return bad;
  var dfl=flags(),tg2=rest();if(!tg2.length)tg2=["."];
  var r9="";
  var duSeen=new Set();
  function blocks(n){
   if(duSeen.has(n))return 0;
   duSeen.add(n);
   var b=nodeBlocks(n);
   if(n.type==="d")Object.keys(n.children).forEach(function(k){
    b+=blocks(n.children[k]);});
   return b;}
  function walk(n,path){
   if(n.type==="d"){
    if(!canRead(n)||!canExec(n)){r9+=err(path+": permission denied");}
    else Object.keys(n.children).sort().forEach(function(k){walk(n.children[k],path==="/" ?"/"+k:path+"/"+k);});}
   if(dfl.indexOf("a")>=0||n.type==="d")r9+=blocks(n)+"\t"+path+"\n";
  }
  tg2.forEach(function(a){var n=nodeAt(a);if(!n){r9+=err(a+": no such file or directory");return;}
   if(dfl.indexOf("s")>=0)r9+=blocks(n)+"\t"+pathOf(a)+"\n";
   else if(n.type!=="d")r9+=blocks(n)+"\t"+pathOf(a)+"\n";
   else walk(n,pathOf(a));});
  return r9;}
 case "grep":{
  bad=badOpt("nivcl","grep [-nivcl] pattern [file ...]");if(bad)return bad;
  var ga=rest();if(!ga.length)return usage("grep [-nivcl] pattern [file ...]");
  grepHit=false;var pat=ga[0],gf=flags(),re;
  try{re=new RegExp(pat,gf.indexOf("i")>=0?"i":"");}catch(e){return err("bad pattern: "+pat);}
  var inputs=ga.length>1?ga.slice(1):[null],out2="";
  inputs.forEach(function(file){
   var text=stdin||"";
   if(file){var gn=nodeAt(file);if(!gn){out2+=err(file+": no such file or directory");return;}if(gn.type==="d"){out2+=err(file+": is a directory");return;}if(!canRead(gn)){out2+=err(file+": permission denied");return;}text=gn.content;}
   var hits=[];
   linesOf(text).forEach(function(l,i){var hit=re.test(l);if(gf.indexOf("v")>=0)hit=!hit;if(hit)hits.push((inputs.length>1&&file?file+":":"")+(gf.indexOf("n")>=0?(i+1)+":":"")+l);});
   if(hits.length)grepHit=true;
   if(gf.indexOf("l")>=0){if(hits.length&&file)out2+=file+"\n";}
   else out2+=gf.indexOf("c")>=0?hits.length+"\n":(hits.length?hits.join("\n")+"\n":"");
  });return out2;}
 case "wc":{
  bad=badOpt("lwc","wc [-lwc] [file ...]");if(bad)return bad;
  var wf=flags(),wfiles=rest(),out3="",tot=[0,0,0];
  function count(text,name){
   var c=[linesOf(text).length,text.trim()?text.trim().split(/\s+/).length:0,text.length];
   tot[0]+=c[0];tot[1]+=c[1];tot[2]+=c[2];
   var show=[];if(!wf||wf.indexOf("l")>=0)show.push(c[0]);if(!wf||wf.indexOf("w")>=0)show.push(c[1]);if(!wf||wf.indexOf("c")>=0)show.push(c[2]);
   return show.join(" ")+(name?" "+name:"")+"\n";}
  if(!wfiles.length)return count(stdin||"","");
  wfiles.forEach(function(a){var n=nodeAt(a);if(!n)out3+=err(a+": no such file or directory");else if(n.type==="d")out3+=err(a+": is a directory");else if(!canRead(n))out3+=err(a+": permission denied");else out3+=count(n.content,a);});
  if(wfiles.length>1){var show2=[];if(!wf||wf.indexOf("l")>=0)show2.push(tot[0]);if(!wf||wf.indexOf("w")>=0)show2.push(tot[1]);if(!wf||wf.indexOf("c")>=0)show2.push(tot[2]);out3+=show2.join(" ")+" total\n";}
  return out3;}
 case "head":case "tail":{
  var num=10,rest2=[],badH="";
  for(var hi=0;hi<args.length;hi++){var ha=args[hi];
   if(/^-n\d+$/.test(ha))num=+ha.slice(2);
   else if(ha==="-n"){if(hi+1>=args.length||!/^\d+$/.test(args[hi+1]))badH=usage(cmd+" [-n] [file]");else num=+args[++hi];}
   else if(/^-\d+$/.test(ha))num=+ha.slice(1);
   else if(/^\+\d+$/.test(ha))num=-(+ha.slice(1));
   else if(ha.length>1&&ha[0]==="-")badH=cmd+": "+ha+": unknown option\n"+usage(cmd+" [-n] [file]");
   else rest2.push(ha);}
  if(badH)return badH;
  if(rest2.length>1)return usage(cmd+" [-n] [file]");
  var text3=stdin||"";
  if(rest2[0]){var hn=nodeAt(rest2[0]);if(!hn)return err(rest2[0]+": no such file or directory");if(hn.type==="d")return err(rest2[0]+": is a directory");if(!canRead(hn))return err(rest2[0]+": permission denied");text3=hn.content;}
  var arr=linesOf(text3);arr=cmd==="head"?arr.slice(0,Math.abs(num)):(num<0?arr.slice(-num-1):arr.slice(-num));
  return arr.join("\n")+(arr.length?"\n":"");}
 case "tty":if(args.length)return usage("tty");return "/dev/tty0\n";
 case "who":{
  bad=badOpt("","who");if(bad)return bad;
  if(args.length)return usage("who");
  var wd=new Date(),wm=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return (env.USER+"        ").slice(0,9)+"tty0 "+wm[wd.getMonth()]+" "+String(wd.getDate()).padStart(2)+" "+String(wd.getHours()).padStart(2,"0")+":"+String(wd.getMinutes()).padStart(2,"0")+"\n";}
 case "set":{
  if(args.length&&args[0]!=="--")return usage("set");
  return Object.keys(env).sort().map(function(k){return k+"="+env[k];}).join("\n")+"\n";}
 case "env":{
  var ei=0,saved={};
  while(ei<args.length&&/^[A-Za-z_]\w*=/.test(args[ei])){
   var kv=args[ei++].split("=");saved[kv[0]]=env[kv[0]];env[kv[0]]=kv.slice(1).join("=");}
  if(ei>=args.length){
   var eout=Object.keys(env).sort().map(function(k){return k+"="+env[k];}).join("\n")+"\n";
   Object.keys(saved).forEach(function(k){if(saved[k]===undefined)delete env[k];else env[k]=saved[k];});
   return eout;}
  var eres=runOne(args.slice(ei),stdin);
  Object.keys(saved).forEach(function(k){if(saved[k]===undefined)delete env[k];else env[k]=saved[k];});
  return eres;}
 case "ln":{
  bad=badOpt("","ln file1 file2");if(bad)return bad;
  if(args.length!==2)return usage("ln file1 file2");
  var lsrc=nodeAt(args[0]);if(!lsrc)return err(args[0]+": no such file or directory");
  if(lsrc.type==="d")return err(args[0]+": is a directory");
  var ldn=nodeAt(args[1]),lp;
  if(ldn&&ldn.type==="d")lp={parent:ldn,name:args[0].split("/").filter(Boolean).pop().slice(0,14)};
  else{lp=parentOf(args[1]);if(!lp||!lp.parent||lp.parent.type!=="d")return err(args[1]+": no such file or directory");}
  if(lp.parent.children[lp.name])return err(args[1]+": file exists");
  if(!canWriteDir(lp.parent))return err(args[1]+": permission denied");
  if(diskOfPath(args[0])!==diskOfPath(args[1]))
   return err(args[1]+": cross-device link");
  if(dirNeedsBlock(lp.parent)&&
     fsUsage(diskOfPath(args[1])).freeBlocks<1)
   return err(args[1]+": no space left on device");
  lsrc.nlink=(lsrc.nlink||1)+1;
  lp.parent.children[lp.name]=lsrc;markDirty(args[1]);return "";}
 case "file":{
  bad=badOpt("","file file ...");if(bad)return bad;
  if(!args.length)return usage("file file ...");
  var rf="";args.forEach(function(a){var n=nodeAt(a);
   if(!n)rf+=a+": cannot open\n";
   else if(n.type==="d")rf+=a+": directory\n";
   else if(n.type==="c")rf+=a+": character special ("+n.dev+")\n";
   else if(ccFileKind(n.content))rf+=a+": "+ccFileKind(n.content)+"\n";
   else if(/\.c$/.test(a))rf+=a+": c program text\n";
   else if(/\.s$/.test(a))rf+=a+": assembler program text\n";
   else if(!canRead(n))rf+=a+": cannot open\n";
   else if(n.mode&0o111)rf+=a+": executable\n";
   else if(!n.content)rf+=a+": empty\n";
   else rf+=a+": ascii text\n";});
  return rf;}
 case "sleep":
  if(args.length!==1||!/^\d+$/.test(args[0]))return usage("sleep seconds");
  return "";
 case "kill":{
  var kargs=args.slice(),ksig=15;
  if(kargs[0]==="-l"){
   if(kargs.length>1)return usage("kill -l");
   var names=Object.keys(SIGNALS).map(function(k){
    return k+") "+SIGNALS[k];});
   lastStatus=0;
   return names.join("  ")+"\n";
  }
  if(kargs.length&&kargs[0][0]==="-"&&kargs[0].length>1){
   var spec=kargs.shift();
   if(spec==="-s"){
    if(!kargs.length)return usage("kill [-signal] pid ...");
    spec=kargs.shift();
   }else spec=spec.slice(1);
   ksig=sigNum(spec);
   if(ksig===null||ksig===0&&spec!=="0")
    return err(spec+": bad signal");
  }
  if(!kargs.length)return usage("kill [-signal] pid ...");
  var rk="",kout="";
  for(var ki=0;ki<kargs.length;ki++){
   var a=kargs[ki];
   if(a==="0"){ // process group: your background jobs
    var group=sessionJobs().filter(function(p){return p.state!=="Z";});
    if(fgProc)group.push(fgProc);
    if(!group.length)rk+=err("0: no such process");
    group.forEach(function(p){
     var d0=deliverSignal(p.pid,ksig);
     if(d0.err)rk+=d0.err;if(d0.out)kout+=d0.out;});
    continue;
   }
   if(!/^\d+$/.test(a)){rk+=err(a+": no such process");continue;}
   var d=deliverSignal(+a,ksig);
   if(d.sentinel)return kout+rk+d.sentinel;
   if(d.err)rk+=d.err;
   if(d.out)kout+=d.out;
  }
  lastStatus=rk?1:0;
  return kout+rk;}
 case "test":{
  var ta=args.slice();
  if(ta[0]==="!")return runOne(["test"].concat(ta.slice(1)),stdin)===""?"__FAIL__":"";
  if(ta.length===2&&["-f","-d","-e"].indexOf(ta[0])>=0){var tn=nodeAt(ta[1]);
   var ok=ta[0]==="-e"?!!tn:ta[0]==="-f"?!!(tn&&tn.type==="f"):!!(tn&&tn.type==="d");
   return ok?"":"__FAIL__";}
  if(ta.length===2&&ta[0]==="-z")return ta[1]===""?"":"__FAIL__";
  if(ta.length===2&&ta[0]==="-n")return ta[1]!==""?"":"__FAIL__";
  if(ta.length===2&&["-r","-w","-x","-s"].indexOf(ta[0])>=0){var pn=nodeAt(ta[1]);
   if(!pn)return "__FAIL__";
   var bit=ta[0]==="-r"?4:ta[0]==="-w"?2:1;
   if(ta[0]==="-s")return size(pn)>0?"":"__FAIL__";
   return access(pn,bit)?"":"__FAIL__";}
  if(ta.length===3&&["-eq","-ne","-lt","-le","-gt","-ge"].indexOf(ta[1])>=0){
   var a=+ta[0],b=+ta[2];
   var ok2=ta[1]==="-eq"?a===b:ta[1]==="-ne"?a!==b:ta[1]==="-lt"?a<b:ta[1]==="-le"?a<=b:ta[1]==="-gt"?a>b:a>=b;
   return ok2?"":"__FAIL__";}
  if(ta.length===3&&ta[1]==="=")return ta[0]===ta[2]?"":"__FAIL__";
  if(ta.length===3&&ta[1]==="!=")return ta[0]!==ta[2]?"":"__FAIL__";
  if(ta.length===1)return ta[0]!==""?"":"__FAIL__";
  return usage("test expr");}
 case "cal":{
  bad=badOpt("","cal [month] year");if(bad)return bad;
  var now=new Date(),mo=null,yr=null;
  if(args.length===1){yr=+args[0];}
  else if(args.length===2){mo=+args[0];yr=+args[1];}
  else if(!args.length){mo=now.getMonth()+1;yr=now.getFullYear();}
  else return usage("cal [month] year");
  if(!Number.isInteger(yr)||yr<1||yr>9999||(mo!==null&&(!Number.isInteger(mo)||mo<1||mo>12)))
   return err("bad argument");
  var mons=["January","February","March","April","May","June","July","August","September","October","November","December"];
  function monthCal(m,y){
   var first=new Date(Date.UTC(y,m-1,1)).getUTCDay();
   var days=new Date(Date.UTC(y,m,0)).getUTCDate();
   var title=mons[m-1]+" "+y,pad=Math.max(0,Math.floor((20-title.length)/2));
   var out=" ".repeat(pad)+title+"\nSu Mo Tu We Th Fr Sa\n",row="   ".repeat(first);
   for(var d=1;d<=days;d++){
    row+=String(d).padStart(2)+" ";
    if((first+d)%7===0){out+=row.replace(/\s+$/,"")+"\n";row="";}
   }
   if(row.trim())out+=row.replace(/\s+$/,"")+"\n";
   return out;
  }
  if(mo!==null)return monthCal(mo,yr);
  var yout=" ".repeat(Math.max(0,Math.floor((20-String(yr).length)/2)))+yr+"\n\n";
  for(var mm=1;mm<=12;mm++)yout+=monthCal(mm,yr)+"\n";
  return yout;}
 case "stty":{
  if(!args.length)return wrapText(ttyDescribe())+"\n";
  var badM=ttyModes(args);
  if(badM)return err(badM+": unknown mode");
  return "";}
 case "ioctl":{
  if(args.length<2)return usage("ioctl device request [args]");
  var dev=args[0],req=args[1].toUpperCase(),rargs=args.slice(2);
  var dpath=dev.indexOf("/")>=0?dev:"/dev/"+dev,dn=nodeAt(dpath);
  if(!dn)return err(dev+": no such file or directory");
  var dname=dpath.split("/").pop();
  var isTty=dn.type==="c"&&["tty0","console","tty"].indexOf(dname)>=0;
  var isDisk=dn.type==="c"&&(dname==="rk0"||dname==="rk1");
  var isTape=dn.type==="c"&&dname==="mt0";
  function einval(){return err(req+": invalid argument");}
  if(["TIOCGETP","TIOCSETP","TIOCGWINSZ","FIONREAD"].indexOf(req)>=0){
   if(!isTty)return err(req+": not a tty");
   if(req==="FIONREAD")return rargs.length?einval():"0\n";
   if(req==="TIOCGWINSZ"){
    if(rargs.length)return einval();
    var cols=Math.max(40,Math.min(132,Math.floor((term.clientWidth||720)/9)));
    return "24 rows "+cols+" cols\n";}
   if(req==="TIOCGETP"){
    if(rargs.length)return einval();
    return "ispeed "+ttyS.baud+" ospeed "+ttyS.baud+
     " erase "+ttyCharName(ttyS.erase)+" kill "+
     ttyCharName(ttyS.kill)+" flags "+ttyFlags()+"\n";}
   if(!rargs.length)return einval();
   var badI=ttyModes(rargs);
   if(badI)return err(badI+": invalid argument");
   return "";}
  if(req==="DKIOCINFO"||req==="DKIOCGSIZE"){
   if(!isDisk)return err(req+": inappropriate ioctl for device");
   if(rargs.length)return einval();
   if(req==="DKIOCGSIZE")return "4872 sectors\n";
   var mnt="";
   mounts.forEach(function(m){if(m[0]==="/dev/"+dname)mnt=", mounted on "+m[1];});
   var dk=disks[dname];
   return dname+": 203 cylinders 2 heads 12 sectors/track, "+
    "4872 sectors, 512 bytes/sector, "+
    (dk.spinning?"ready, head at cylinder "+dk.cyl:"not ready")+
    mnt+"\n";}
  if(req.indexOf("MTIOC")===0){
   if(!isTape)return err(req+": inappropriate ioctl for device");
   if(rargs.length)return einval();
   if(req==="MTIOCGET")return tapeStatus();
   if(req==="MTIOCONL"){tape.online=true;return "";}
   if(req==="MTIOCOFFL"){tape.online=false;tape.pos=0;return "";}
   if(req==="MTIOCREW"){if(!tape.online)return err("mt0: no tape");
    tape.pos=0;return "";}
   if(req==="MTIOCEOF"){if(!tape.online)return err("mt0: no tape");
    var ie=tapeWrite({kind:"raw",data:""});
    if(ie){lastStatus=1;return err(ie.trim());}return "";}
   return einval();}
  return einval();}
 case "od":{
  bad=badOpt("bcdox","od [-bcdox] [file]");if(bad)return bad;
  var of=rest();if(of.length>1)return usage("od [-bcdox] [file]");
  var otext=stdin||"";
  if(of[0]){var on=nodeAt(of[0]);if(!on)return err(of[0]+": no such file or directory");if(on.type==="d")return err(of[0]+": is a directory");if(!canRead(on))return err(of[0]+": permission denied");otext=on.content;}
  var mode=flags().replace(/-/g,"").slice(-1)||"o",bytes=[];
  for(var bi=0;bi<otext.length;bi++)bytes.push(otext.charCodeAt(bi)&255);
  var oout="";
  for(var off=0;off<bytes.length;off+=16){
   var chunk=bytes.slice(off,off+16),cells=[];
   if(mode==="c")cells=chunk.map(function(b){return (b===10?"\\n":b===9?"\\t":b===0?"\\0":b>=32&&b<127?String.fromCharCode(b):String(b.toString(8).padStart(3,"0"))).padStart(4);});
   else if(mode==="b")cells=chunk.map(function(b){return b.toString(8).padStart(3,"0");});
   else for(var wi=0;wi<chunk.length;wi+=2){
    var w=chunk[wi]|((chunk[wi+1]||0)<<8);
    cells.push(mode==="x"?w.toString(16).padStart(4,"0"):mode==="d"?String(w).padStart(5):w.toString(8).padStart(6,"0"));
   }
   oout+=off.toString(8).padStart(7,"0")+" "+cells.join(" ")+"\n";
  }
  return oout+bytes.length.toString(8).padStart(7,"0")+"\n";}
 case "strings":{
  bad=badOpt("","strings [file ...]");if(bad)return bad;
  var sfiles=rest(),sout="";
  function scan(text){var found=text.match(/[\x20-\x7e]{4,}/g);return found?found.join("\n")+"\n":"";}
  if(!sfiles.length)return scan(stdin||"");
  sfiles.forEach(function(a){var n=nodeAt(a);if(!n)sout+=err(a+": no such file or directory");else if(n.type==="d")sout+=err(a+": is a directory");else if(!canRead(n))sout+=err(a+": permission denied");else sout+=scan(n.content);});
  return sout;}
 case "sort":{
  bad=badOpt("rnu","sort [-rnu] [file ...]");if(bad)return bad;
  var sf=flags(),sfiles2=rest(),stext=stdin||"",serr="";
  if(sfiles2.length){stext="";sfiles2.forEach(function(a){var n=nodeAt(a);if(!n)serr+=err(a+": no such file or directory");else if(n.type==="d")serr+=err(a+": is a directory");else if(!canRead(n))serr+=err(a+": permission denied");else stext+=n.content;});}
  var slines=linesOf(stext);
  slines.sort(function(a,b){
   if(sf.indexOf("n")>=0){var d=(parseFloat(a)||0)-(parseFloat(b)||0);if(d)return d;}
   return a<b?-1:a>b?1:0;});
  if(sf.indexOf("r")>=0)slines.reverse();
  if(sf.indexOf("u")>=0)slines=slines.filter(function(l,i){return i===0||l!==slines[i-1];});
  return serr+(slines.length?slines.join("\n")+"\n":"");}
 case "uniq":{
  bad=badOpt("cdu","uniq [-cdu] [file]");if(bad)return bad;
  var uf=rest();if(uf.length>1)return usage("uniq [-cdu] [file]");
  var utext=stdin||"";
  if(uf[0]){var un=nodeAt(uf[0]);if(!un)return err(uf[0]+": no such file or directory");if(un.type==="d")return err(uf[0]+": is a directory");if(!canRead(un))return err(uf[0]+": permission denied");utext=un.content;}
  var ul=linesOf(utext),uout="",fl3=flags();
  for(var ui=0;ui<ul.length;){
   var uj=ui;while(uj<ul.length&&ul[uj]===ul[ui])uj++;
   var cnt=uj-ui;
   if(fl3.indexOf("d")<0||cnt>1)
    if(fl3.indexOf("u")<0||cnt===1)
     uout+=(fl3.indexOf("c")>=0?String(cnt).padStart(4)+" ":"")+ul[ui]+"\n";
   ui=uj;
  }
  return uout;}
 case "tee":{
  bad=badOpt("a","tee [-a] [file ...]");if(bad)return bad;
  var tdata=stdin||"",terr="";
  rest().forEach(function(a){
   if(pathOf(a)==="/dev/null")return;
   if(pathOf(a)==="/dev/tty"||pathOf(a)==="/dev/tty0")return;
   if(pathOf(a)==="/dev/mt0"){var tb2=tapeCheck("tee");
    if(tb2)terr+=tb2;else{var tw2=tapeWrite({kind:"raw",data:tdata});
     if(tw2)terr+="tee: "+tw2;}return;}
   var ex=nodeAt(a);
   if(ex&&ex.type==="d"){terr+=err(a+": is a directory");return;}
   if(ex&&ex.type==="f"&&!canWrite(ex)){
    terr+=err(a+": permission denied");return;}
   var pp2=parentOf(a);
   if(!pp2||!pp2.parent||pp2.parent.type!=="d"||
      (!ex&&!canWriteDir(pp2.parent))){
    terr+=err(a+": cannot create");return;}
   var tw2=writeFile(a,tdata,flags().indexOf("a")>=0);
   if(tw2&&typeof tw2==="string")terr+=tw2;
  });
  return terr+tdata;}
 case "diff":{
  bad=badOpt("","diff file1 file2");if(bad)return bad;
  if(args.length!==2)return usage("diff file1 file2");
  function dtext(a){if(a==="-")return stdin||"";var n=nodeAt(a);
   return n&&n.type==="f"&&canRead(n)?n.content:null;}
  var d1=dtext(args[0]),d2=dtext(args[1]);
  if(d1===null)return err(args[0]+(nodeAt(args[0])?
   ": permission denied":": no such file or directory"));
  if(d2===null)return err(args[1]+(nodeAt(args[1])?
   ": permission denied":": no such file or directory"));
  var A=linesOf(d1),B=linesOf(d2),n1=A.length,n2=B.length;
  var dp=[];for(var di2=0;di2<=n1;di2++){dp.push(new Array(n2+1).fill(0));}
  for(var x=n1-1;x>=0;x--)for(var y=n2-1;y>=0;y--)
   dp[x][y]=A[x]===B[y]?dp[x+1][y+1]+1:Math.max(dp[x+1][y],dp[x][y+1]);
  var ops=[],ix=0,iy=0;
  while(ix<n1&&iy<n2){
   if(A[ix]===B[iy]){ops.push([" ",ix,iy]);ix++;iy++;}
   else if(dp[ix+1][iy]>=dp[ix][iy+1]){ops.push(["-",ix,iy]);ix++;}
   else{ops.push(["+",ix,iy]);iy++;}
  }
  while(ix<n1){ops.push(["-",ix,iy]);ix++;}
  while(iy<n2){ops.push(["+",ix,iy]);iy++;}
  var dout="",oi=0;
  function rng(a,b){return a===b?String(a):a+","+b;}
  while(oi<ops.length){
   if(ops[oi][0]===" "){oi++;continue;}
   var dels=[],adds=[];
   while(oi<ops.length&&ops[oi][0]!==" "){
    if(ops[oi][0]==="-")dels.push(ops[oi][1]);else adds.push(ops[oi][2]);oi++;}
   var la=dels.length?dels[0]+1:(adds.length?ops[oi-1][1]:0);
   var lb=adds.length?adds[0]+1:(dels.length?ops[oi-1][2]:0);
   if(dels.length&&adds.length)dout+=rng(dels[0]+1,dels[dels.length-1]+1)+"c"+rng(adds[0]+1,adds[adds.length-1]+1)+"\n";
   else if(dels.length)dout+=rng(dels[0]+1,dels[dels.length-1]+1)+"d"+lb+"\n";
   else dout+=la+"a"+rng(adds[0]+1,adds[adds.length-1]+1)+"\n";
   dels.forEach(function(i){dout+="< "+A[i]+"\n";});
   if(dels.length&&adds.length)dout+="---\n";
   adds.forEach(function(i){dout+="> "+B[i]+"\n";});
  }
  if(dout)lastStatus=1;
  return dout;}
 case "find":{
  if(!args.length)return usage("find path ... [-name pattern] [-type f|d] [-print]");
  var roots=[],namePat=null,typeW=null,fi=0;
  while(fi<args.length&&args[fi][0]!=="-")roots.push(args[fi++]);
  if(!roots.length)return usage("find path ... [-name pattern] [-type f|d] [-print]");
  for(;fi<args.length;fi++){
   if(args[fi]==="-name"&&fi+1<args.length)namePat=args[++fi];
   else if(args[fi]==="-type"&&fi+1<args.length&&(args[fi+1]==="f"||args[fi+1]==="d"))typeW=args[++fi];
   else if(args[fi]==="-print"){}
   else return err("bad option: "+args[fi]);
  }
  var fre=namePat?new RegExp("^"+namePat.replace(/[.+^${}()|[\]\\]/g,"\\$&").replace(/\*/g,".*").replace(/\?/g,".")+"$"):null;
  var fout="";
  function fwalk(path,node){
   var base=path==="/" ?"/":path.split("/").pop();
   if((!fre||fre.test(base))&&(!typeW||node.type===typeW))fout+=path+"\n";
   if(node.type==="d"){
    if(!canRead(node)||!canExec(node)){
     fout+=err(path+": permission denied");return;}
    Object.keys(node.children).sort().forEach(function(k){
     fwalk(path==="/" ?"/"+k:path+"/"+k,node.children[k]);});}
  }
  roots.forEach(function(r){
   var n=nodeAt(r);if(!n){fout+=err(r+": no such file or directory");return;}
   fwalk(pathOf(r),n);});
  return fout;}
 case "mount":{
  bad=badOpt("","mount [device dir]");if(bad)return bad;
  if(!args.length)return mounts.map(function(m){return m[0]+" on "+m[1]+"\n";}).join("");
  if(args.length!==2)return usage("mount [device dir]");
  if(env.USER!=="root")return err("must be superuser");
  var dev=nodeAt(args[0]),dir=nodeAt(args[1]);
  if(!dev)return err(args[0]+": no such file or directory");
  if(dev.type!=="c")return err(args[0]+": not a block device");
  if(!dir)return err(args[1]+": no such file or directory");
  if(dir.type!=="d")return err(args[1]+": not a directory");
  if(mounts.some(function(m){return m[1]===pathOf(args[1]);})){lastStatus=1;return err(args[1]+": already mounted");}
  if(mounts.some(function(m){return m[0]===pathOf(args[0]);})){lastStatus=1;return err(args[0]+": already mounted");}
  if(pathOf(args[0])==="/dev/rk1"){
   if(!disks.rk1.formatted){lastStatus=1;
    return err("/dev/rk1: not a file system");}
   disks.rk1.saved=dir.children;
   dir.children=disks.rk1.fs.children;
   disks.rk1.mountPoint=pathOf(args[1]);
  }
  lastStatus=0;
  mounts.push([pathOf(args[0]),pathOf(args[1])]);return "";}
 case "umount":{
  bad=badOpt("","umount device|dir");if(bad)return bad;
  if(args.length!==1)return usage("umount device|dir");
  if(env.USER!=="root"){lastStatus=1;return err("must be superuser");}
  var target=pathOf(args[0]);
  var mi=-1;
  mounts.forEach(function(m,i){if(m[0]===target||m[1]===target)mi=i;});
  if(mi<0){lastStatus=1;return err(args[0]+": not mounted");}
  if(mounts[mi][1]==="/"){lastStatus=1;
   return err("/dev/rk0: root file system, cannot unmount");}
  if(mounts[mi][0]==="/dev/rk1"){
   var mdir=nodeAt(mounts[mi][1]);
   if(mdir&&disks.rk1.saved)mdir.children=disks.rk1.saved;
   disks.rk1.saved=null;disks.rk1.mountPoint=null;
   clearDirty("rk1");
  }
  mounts.splice(mi,1);lastStatus=0;return "";}
 case "mkfs":{
  bad=badOpt("","mkfs device [blocks]");if(bad)return bad;
  if(args.length<1||args.length>2)return usage("mkfs device [blocks]");
  if(env.USER!=="root"){lastStatus=1;return err("must be superuser");}
  var mdev=nodeAt(args[0]);
  if(!mdev){lastStatus=1;return err(args[0]+": no such file or directory");}
  var mname=pathOf(args[0]).split("/").pop();
  if(mname!=="rk0"&&mname!=="rk1"){lastStatus=1;
   return err(args[0]+": not a disk");}
  if(mname==="rk0"){lastStatus=1;
   return "mkfs: /dev/rk0 is mounted on /, refusing\n"+
    "mkfs: that would destroy the root file system\n";}
  if(disks.rk1.mountPoint){lastStatus=1;
   return err("/dev/rk1 is mounted on "+disks.rk1.mountPoint+", refusing");}
  var blocks=args.length>1?parseInt(args[1],10):4872;
  if(!/^\d+$/.test(args[1]||"4872")||blocks<100||blocks>4872){
   lastStatus=1;return err("bad size: "+args[1]+" (100 to 4872 blocks)");}
  disks.rk1.size=blocks;disks.rk1.formatted=true;clearDirty("rk1");
  disks.rk1.isize=Math.max(16,Math.floor(blocks/16));
  disks.rk1.orphans=[];
  var lf=D({},0o755);lf.owner="root";
  disks.rk1.fs=D({"lost+found":lf});
  lastStatus=0;
  return "isize = "+disks.rk1.isize+"\n"+
   "m/n = 3 "+Math.max(50,Math.floor(blocks/10))+"\n";}
 case "fsck":{
  bad=badOpt("yn","fsck [-yn] [device]");if(bad)return bad;
  var fargs=rest(),fflags=flags();
  if(fargs.length>1)return usage("fsck [-yn] [device]");
  var fdev=fargs[0]||"/dev/rk0";
  var fnode=nodeAt(fdev);
  if(!fnode){lastStatus=1;return err(fdev+": no such file or directory");}
  var fname=pathOf(fdev).split("/").pop();
  if(fname!=="rk0"&&fname!=="rk1"){lastStatus=1;
   return err(fdev+": not a file system");}
  var disk=disks[fname];
  if(!disk.formatted){lastStatus=1;
   return err(fdev+": not a file system");}
  var froot=fname==="rk0"?root:disk.fs;
  var files=0;
  (function count(n){
   if(n.type==="d"){files++;
    Object.keys(n.children).forEach(function(k){
     if(fname==="rk0"&&disks.rk1.mountPoint&&
        n===nodeAt(disks.rk1.mountPoint))return;
     count(n.children[k]);});}
   else files++;
  })(froot);
  var fu=fsUsage(fname),fblocks=fu.blocks;files=fu.inodes;
  var fout="** "+pathOf(fdev)+"\n";
  if(fname==="rk1"&&disks.rk1.mountPoint)
   fout+="** /dev/rk1 is mounted on "+disks.rk1.mountPoint+"\n";
  if(disk.dirty)fout+="** File system is dirty\n";
  fout+="** Phase 1 - Check Blocks and Sizes\n"+
   "** Phase 2 - Check Pathnames\n"+
   "** Phase 3 - Check Connectivity\n"+
   "** Phase 4 - Check Reference Counts\n"+
   "** Phase 5 - Check Free List\n"+
   files+" files, "+fblocks+" blocks, "+
   fu.freeBlocks+" free, "+fu.freeInodes+" inodes free\n";
  if(disk.dirty){
   if(fflags.indexOf("n")>=0){
    fout+="** File system dirty, not repaired\n";lastStatus=1;
    return fout;}
   if(env.USER!=="root"){
    fout+="fsck: must be superuser to repair\n";lastStatus=1;
    return fout;}
   clearDirty(fname);
   fout+="** File system was modified\n";
  }
  lastStatus=0;return fout;}
 case "wall":{
  var wmsg=args.length?args.join(" ")+"\n":(stdin||"");
  if(!wmsg)return usage("wall");
  return "\nBroadcast message from "+env.USER+" (tty0) ...\n\n"+wmsg;}
 case "mail":{
  bad=badOpt("","mail [user ...]");if(bad)return bad;
  var spool=nodeAt("/usr/spool/mail");
  if(args.length){
   var body=stdin||"(no message)\n",merr="";
   for(var mi=0;mi<args.length;mi++){
    var dest=args[mi];
    if(dest.indexOf("!")>=0){
     // bang address: queue it, uucico carries it
     var hops=dest.split("!"),user=hops.pop();
     var q=uucpQueue("mail",hops.join("!"),body,"rmail",user,false);
     if(q)merr+=q;
    }else if(!users()[dest])merr+=err(dest+": no such user");
    else if(!deliverMail(dest,env.USER,body))
     merr+=err(dest+": cannot deliver");}
   if(merr){lastStatus=1;return merr;}
   return "";
  }
  var mine=spool&&spool.children[env.USER];
  if(!mine||!mine.content)return "No mail.\n";
  var mtext=mine.content;mine.content="";return mtext;}
 case "uucp":{
  bad=badOpt("m","uucp [-m] file system!file");if(bad)return bad;
  var uargs=rest();
  if(uargs.length!==2)return usage("uucp [-m] file system!file");
  if(uargs[0].indexOf("!")>=0)
   return err("remote source: ask the other system");
  var src=nodeAt(uargs[0]);
  if(!src||src.type!=="f")return err(uargs[0]+": no such file");
  if(!canRead(src))return err(uargs[0]+": permission denied");
  var bang=uargs[1].indexOf("!");
  if(bang<0)return err(uargs[1]+": not a uucp address");
  var q2=uucpQueue("file",uargs[1].slice(0,bang),src.content,
   "",uargs[1].slice(bang+1),flags().indexOf("m")>=0);
  if(q2){lastStatus=1;return q2;}
  return "";}
 case "uux":{
  if(!args.length)return usage("uux system!command [arg ...]");
  var bang2=args[0].indexOf("!");
  if(bang2<0)return err(args[0]+": not a uux address");
  var q3=uucpQueue("x",args[0].slice(0,bang2),stdin||"",
   args[0].slice(bang2+1),args.slice(1).join(" "),false);
  if(q3){lastStatus=1;return q3;}
  return "";}
 case "uustat":{
  bad=badOpt("k","uustat [-k job]");if(bad)return bad;
  var sargs=rest();
  if(flags().indexOf("k")>=0){
   if(sargs.length!==1)return usage("uustat [-k job]");
   var jobs0=uucpJobs(),found=null;
   jobs0.forEach(function(j){if(j.id===sargs[0])found=j;});
   if(!found)return err(sargs[0]+": no such job");
   if(env.USER!=="root"&&found.from!==env.USER)
    return err("permission denied");
   var sdir=nodeAt("/usr/spool/uucp");
   if(sdir){delete sdir.children[found.file];
    if(found.data)delete sdir.children[found.data];}
   return "";}
  if(sargs.length)return usage("uustat [-k job]");
  var jobs=uucpJobs();
  if(!jobs.length)return "uucp queue is empty\n";
  return jobs.map(function(j){
   var what=j.kind==="mail"?"mail to "+j.dest+"!"+j.arg:
    j.kind==="file"?"file to "+j.dest+"!"+j.arg:
    j.cmd+" on "+j.dest;
   return j.id+" "+j.from+" "+what+
    (j.why?" ("+j.why+")":"")+"\n";}).join("");}
 case "at":{
  var aargs=args.slice(),amail=false;
  if(aargs[0]==="-m"){amail=true;aargs=aargs.slice(1);}
  if(aargs[0]==="-l"){
   var mine2=atJobs().filter(function(j){
    return env.USER==="root"||j.user===env.USER;});
   if(!mine2.length)return "no at jobs\n";
   return mine2.map(function(j){
    return j.file+" "+new Date(j.when).toString()+"\n";}).join("");}
  if(aargs[0]==="-r"){
   if(aargs.length<2)return usage("at -r job ...");
   var aerr="",adir=nodeAt("/usr/spool/at");
   aargs.slice(1).forEach(function(name){
    var job=null;
    atJobs().forEach(function(j){if(j.file===name)job=j;});
    if(!job)aerr+=err(name+": no such job");
    else if(env.USER!=="root"&&job.user!==env.USER)
     aerr+=err("permission denied");
    else if(adir)delete adir.children[name];});
   if(aerr){lastStatus=1;return aerr;}
   return "";}
  var parsed=atParseTime(aargs);
  if(!parsed)return usage("at time [file]");
  var rest2=aargs.slice(parsed.used),abody=stdin||"";
  if(rest2.length===1){
   var af=nodeAt(rest2[0]);
   if(!af||af.type!=="f")return err(rest2[0]+": no such file");
   abody=af.content;}
  else if(rest2.length>1)return usage("at time [file]");
  if(!abody)return err("no commands");
  var aname=String(parsed.when.getFullYear()).slice(2)+
   String(Math.floor((parsed.when-new Date(parsed.when.getFullYear(),0,0))/86400000)).padStart(3,"0")+
   "."+String(parsed.when.getHours()).padStart(2,"0")+
   String(parsed.when.getMinutes()).padStart(2,"0")+
   "."+String(uucpSeq++).padStart(2,"0");
  var aw=writeFile("/usr/spool/at/"+aname,
   "# at "+parsed.when.getTime()+" "+env.USER+" "+cwd+
   " "+(amail?"1":"0")+"\n"+abody,false);
  if(aw&&typeof aw==="string"){lastStatus=1;return aw;}
  return "job "+aname+" at "+parsed.when.toString()+"\n";}
 case "atrun":{
  if(args.length)return usage("atrun");
  atrunDue();return "";}
 case "passwd":{
  bad=badOpt("","passwd [user]");if(bad)return bad;
  if(args.length>1)return usage("passwd [user]");
  var who2=args[0]||env.USER;
  if(!users()[who2])return err(who2+": no such user");
  if(env.USER!=="root"&&who2!==env.USER)return err("permission denied");
  return "Changing password for "+who2+".\nPassword changed.\n";}
 case "su":{
  var suArgs=args.slice(),login=false;
  if(suArgs[0]==="-"){login=true;suArgs=suArgs.slice(1);}
  if(suArgs.length>1)return usage("su [-] [user]");
  var target=suArgs[0]||"root",u=users()[target];
  if(!u)return err(target+": no such user");
  env.USER=target;env.LOGNAME=target;curOwner=target;
  if(login){env.HOME=u.home;env.SHELL=u.shell;
   if(nodeAt(u.home)&&nodeAt(u.home).type==="d"){oldcwd=cwd;cwd=pathOf(u.home);env.PWD=cwd;}}
  return "";}
 case "umask":{
  if(args.length>1)return usage("umask [mask]");
  if(!args.length)return "0"+umaskVal.toString(8).padStart(3,"0")+"\n";
  if(!/^[0-7]{1,4}$/.test(args[0]))return err("bad mask: "+args[0]);
  umaskVal=parseInt(args[0],8)&0o777;return "";}
 case "expr":{
  if(!args.length)return usage("expr arg ...");
  var toks=args.slice(),pos=0;
  function peek(){return toks[pos];}
  function isNum(v){return /^-?\d+$/.test(String(v));}
  function primary(){
   var t=toks[pos++];
   if(t==="("){var v=compare();if(peek()===")")pos++;return v;}
   if(t==="length")return String(primary()).length;
   if(t==="substr"){var s=String(primary()),a=+primary(),b=+primary();return s.substr(Math.max(0,a-1),b);}
   if(t==="index"){var s2=String(primary()),set=String(primary());
    for(var i=0;i<s2.length;i++)if(set.indexOf(s2[i])>=0)return i+1;return 0;}
   if(t==="match"){var s3=String(primary()),re2;
    try{re2=new RegExp("^("+primary()+")");}catch(e){return 0;}
    var m3=s3.match(re2);return m3?m3[1].length:0;}
   return t;
  }
  function term(){
   var v=primary();
   while(["*","/","%"].indexOf(peek())>=0){
    var op=toks[pos++],r=primary();
    if(op==="*")v=(+v)*(+r);
    else if(+r===0){v=0;}
    else v=op==="/"?Math.trunc((+v)/(+r)):(+v)%(+r);
   }
   return v;
  }
  function arith(){
   var v=term();
   while(peek()==="+"||peek()==="-"){
    var op=toks[pos++],r=term();
    v=op==="+"?(+v)+(+r):(+v)-(+r);
   }
   return v;
  }
  function compare(){
   var v=arith();
   while(["=","!=","<","<=",">",">="].indexOf(peek())>=0){
    var op=toks[pos++],r=arith(),res;
    if(isNum(v)&&isNum(r)){v=+v;r=+r;}
    else{v=String(v);r=String(r);}
    res=op==="="?v===r:op==="!="?v!==r:op==="<"?v<r:op==="<="?v<=r:op===">"?v>r:v>=r;
    v=res?1:0;
   }
   return v;
  }
  var val=compare();
  if(pos<toks.length)return err("syntax error");
  if(val===0||val==="0"||val==="")lastStatus=1;
  return String(val)+"\n";}

 case "mt":{
  var mi=0,mdev="/dev/mt0";
  if(args[mi]==="-f"){if(mi+1>=args.length)return usage("mt [-f device] command [count]");
   mdev=args[mi+1];mi+=2;}
  else if(args[mi]&&args[mi].indexOf("-f")===0&&args[mi].length>2){
   mdev=args[mi].slice(2);mi++;}
  if(pathOf(mdev)!=="/dev/mt0"){
   lastStatus=1;return err(mdev+": no such device");}
  var mcmd=args[mi],mcount=args[mi+1]===undefined?1:+args[mi+1];
  if(!mcmd||args.length>mi+2||isNaN(mcount)||mcount<0||
     Math.floor(mcount)!==mcount)
   return usage("mt [-f device] command [count]");
  lastStatus=0;
  if(mcmd==="status")return tapeStatus();
  if(mcmd==="online"||mcmd==="onl"){
   if(!nodeAt("/dev/mt0")){lastStatus=1;
    return err("/dev/mt0: no such file or directory");}
   tape.online=true;return "mt0: online\n";}
  var mbad=tapeCheck("mt");if(mbad)return mbad;
  switch(mcmd){
   case "rewind":case "rew":tape.pos=0;return "mt0: rewinding\n";
   case "offline":case "offl":case "rewoffl":
    tape.pos=0;tape.online=false;return "mt0: rewinding, offline\n";
   case "erase":tape.files=[];tape.pos=0;return "mt0: erasing\n";
   case "eof":case "weof":{var we=tapeWrite({kind:"raw",data:""});
    if(we){lastStatus=1;return "mt: "+we;}return "";}
   case "eom":tape.pos=tape.files.length;return "";
   case "fsf":
    if(tape.pos+mcount>tape.files.length){tape.pos=tape.files.length;
     lastStatus=1;return err("/dev/mt0: end of recorded tape, read error");}
    tape.pos+=mcount;return "";
   case "bsf":
    if(mcount>tape.pos){tape.pos=0;lastStatus=1;
     return err("/dev/mt0: beginning of tape, read error");}
    tape.pos-=mcount;return "";
   default:lastStatus=1;return err(mcmd+": unknown command");
  }}
 case "tar":{
  if(!args.length)return usage("tar key [files]");
  var tkey=args[0].replace(/^-/,""),ti2=1,tdev="/dev/mt0",tverb=false,tmode="";
  for(var tk=0;tk<tkey.length;tk++){
   var tc=tkey[tk];
   if("cxtr".indexOf(tc)>=0){if(tmode){lastStatus=1;
     return err("only one of c, x, t, r");}
    tmode=tc;}
   else if(tc==="v")tverb=true;
   else if(tc==="f"){if(ti2>=args.length)return usage("tar key [files]");
    tdev=args[ti2++];}
   else{lastStatus=1;return err(tc+": unknown key");}
  }
  if(!tmode)return usage("tar key [files]");
  var tnames=args.slice(ti2);lastStatus=0;
  if(tmode==="c"||tmode==="r"){
   if(!tnames.length)return usage("tar cf archive file ...");
   var got=collectEntries(tnames,"tar",false);
   if(got.err)lastStatus=1;
   if(!got.entries.length)return got.err;
   if(tmode==="r"){
    if(pathOf(tdev)==="/dev/mt0"){
     var rbad=tapeCheck("tar");if(rbad)return rbad;
     var last=tape.files[tape.files.length-1];
     if(tape.pos!==tape.files.length||!last||last.kind!=="tar"){
      lastStatus=1;
      return err("/dev/mt0: cannot append, not at end of a tar file");}
     last.entries=last.entries.concat(got.entries);
    }else{
     var old=archiveRead(tdev,"tar","tar");
     if(old.error)return old.error;
     old.file.entries=old.file.entries.concat(got.entries);
     var aw=archiveWrite(tdev,old.file,"tar");if(aw)return aw;
    }
   }else{
    var aw2=archiveWrite(tdev,{kind:"tar",entries:got.entries},"tar");
    if(aw2)return aw2;
   }
   return got.err+(tverb?got.entries.map(function(e){
    return e.name+"\n";}).join(""):"");
  }
  var rd=archiveRead(tdev,"tar","tar");
  if(rd.error)return rd.error;
  if(tmode==="t")
   return rd.file.entries.map(function(e){
    return tverb?longEntry(e):e.name+"\n";}).join("");
  var ex=extractEntries(rd.file.entries,tnames);
  if(tnames.length&&!ex.count){lastStatus=1;
   return err(tnames[0]+": not in archive");}
  return tverb?ex.out:"";}
 case "dump":{
  var di2=0,ddev="/dev/mt0",dlevel="0";
  if(args[di2]&&/^-?[0-9]*f$/.test(args[di2])){
   dlevel=args[di2].replace(/^-/,"").replace(/f$/,"")||"0";di2++;
   if(di2>=args.length)return usage("dump [level]f archive filesystem");
   ddev=args[di2++];}
  else if(args[di2]&&/^-?[0-9]$/.test(args[di2])){
   dlevel=args[di2].replace(/^-/,"");di2++;}
  else if(args[di2]&&args[di2][0]==="-")return usage("dump [level]f archive filesystem");
  var dpath=args[di2]||"/";
  if(args.length>di2+1)return usage("dump [level]f archive filesystem");
  var dnode=nodeAt(dpath);
  if(!dnode){lastStatus=1;
   return err(dpath+": no such file or directory");}
  var dgot=collectEntries([dpath],"dump",true);
  var blocks=Math.max(1,Math.ceil(dgot.entries.reduce(function(a,e){
   return a+512+(e.content||"").length;},0)/1024));
  var dw=archiveWrite(ddev,{kind:"dump",level:dlevel,root:pathOf(dpath),
   entries:dgot.entries},"dump");
  if(dw)return dw;
  lastStatus=0;
  return "DUMP: Date of this level "+dlevel+" dump: "+
   new Date().toDateString()+"\n"+
   "DUMP: Dumping "+pathOf(dpath)+" to "+ddev+"\n"+
   "DUMP: mapping (Pass I) [regular files]\n"+
   "DUMP: estimated "+blocks+" blocks\n"+
   "DUMP: dumping (Pass III) [directories]\n"+
   "DUMP: dumping (Pass IV) [regular files]\n"+
   "DUMP: DUMP IS DONE\n";}
 case "restor":{
  if(!args.length)return usage("restor key archive");
  var rkey=args[0].replace(/^-/,""),ri=1,rdev="/dev/mt0",rmode="";
  for(var rk=0;rk<rkey.length;rk++){
   var rc=rkey[rk];
   if("rtx".indexOf(rc)>=0)rmode=rc;
   else if(rc==="f"){if(ri>=args.length)return usage("restor key archive");
    rdev=args[ri++];}
   else{lastStatus=1;return err(rc+": unknown key");}
  }
  if(!rmode)return usage("restor key archive");
  var rnames=args.slice(ri);lastStatus=0;
  var rrd=archiveRead(rdev,"restor","dump");
  if(rrd.error)return rrd.error;
  if(rmode==="t")
   return rrd.file.entries.map(function(e){return e.name+"\n";}).join("");
  var rex=extractEntries(rrd.file.entries,rmode==="x"?rnames:null);
  if(rmode==="x"&&rnames.length&&!rex.count){lastStatus=1;
   return err(rnames[0]+": not in archive");}
  return "restor: "+rex.count+" files restored from "+rdev+"\n";}
 case "awk":return runAwk(args,stdin);
 case "sed":return runSed(args,stdin);
 case "sh":{var shr=runShCommand(args,stdin);
  if(shr.sentinel)return shr.sentinel;
  return (shr.out||"")+(shr.err||"");}
 case "cc":return runCc(args,stdin);
 case "as":return runAs(args,stdin);
 case "ld":return runLd(args,stdin);
 case "nm":return runNm(args,stdin);
 case "size":return runSize(args,stdin);
 case "strip":return runStrip(args,stdin);
 case "adb":return runAdb(args,stdin);
 case "crypt":{
  bad=badOpt("d","crypt [-d] key");if(bad){lastStatus=1;return bad;}
  var crest=rest();
  if(crest.length!==1){lastStatus=1;return usage("crypt [-d] key");}
  var ckey=crest[0].slice(0,8);
  if(flags().indexOf("d")>=0){
   var cplain=rotorCryptText(stdin||"",ckey,true);
   lastStatus=0;
   if(cplain===null){
    // a wrong key gives rubbish, quietly, as it should
    var st=rotorState(ckey),cb=[],co=[],clean=(stdin||"").replace(/\s+/g,"");
    for(var ci=0;ci<clean.length;ci++)cb.push((clean.charCodeAt(ci)-256)&255);
    for(var cj=0;cj<cb.length;cj++)co.push(cb[cj]^rotorByte(st));
    return utf8String(co);
   }
   return cplain;
  }
  lastStatus=0;return rotorCryptText(stdin||"",ckey,false);}
 case "more":{
  var mopts={page:0,start:0,search:"",squeeze:false,clear:false,
   helpPrompt:false,fold:true},mfiles=[];
  for(var mi=0;mi<args.length;mi++){
   var ma=args[mi];
   if(/^\-\d+$/.test(ma))mopts.page=+ma.slice(1);
   else if(/^\+\d+$/.test(ma))mopts.start=+ma.slice(1);
   else if(ma.indexOf("+/")===0)mopts.search=ma.slice(2);
   else if(ma.length>1&&ma[0]==="-"){
    for(var mj=1;mj<ma.length;mj++){
     var mc=ma[mj];
     if(mc==="d")mopts.helpPrompt=true;
     else if(mc==="f")mopts.fold=false;
     else if(mc==="l"||mc==="u"){}
     else if(mc==="p"||mc==="c")mopts.clear=true;
     else if(mc==="s")mopts.squeeze=true;
     else{lastStatus=1;
      return "more: -"+mc+": unknown option\n"+
       usage("more [-dflpcsu] [-lines] [+line] [+/pattern] [file ...]");}}}
   else mfiles.push(ma);
  }
  var msources=[],merr="",mstatus=0;
  if(!mfiles.length)msources.push({name:"",text:stdin||""});
  mfiles.forEach(function(a){
   if(a==="-"){msources.push({name:"-",text:stdin||""});return;}
   if(pathOf(a)==="/dev/mt0"){var mtr=tapeRead("more",null);
    if(mtr.error){merr+=mtr.error;mstatus=1;}
    else msources.push({name:a,text:tapeRaw(mtr.file)});return;}
   var mchk=nodeChecked(a),mn=mchk.node;
   if(!mn){merr+=err(a+(mchk.denied?": permission denied":
    ": no such file or directory"));mstatus=1;}
   else if(mn.type==="d"){merr+=err(a+": is a directory");mstatus=1;}
   else if(mn.type==="f"&&!canRead(mn)){
    merr+=err(a+": permission denied");mstatus=1;}
   else msources.push({name:a,text:mn.content||""});
  });
  if(!msources.length){lastStatus=1;return merr;}
  var mpayload=morePrepare(msources,mopts,merr,mstatus);
  var mplain=captureDepth>0||scriptDepth>0||
   (dispatchCtx&&dispatchCtx.outFile)||(ed&&moreState);
  if(mplain||moreFits(mpayload)){
   lastStatus=mpayload.status;
   if(mopts.clear&&!mplain&&phase==="shell")clearScreen();
   return morePlainText(mpayload)+(mpayload.msg?mpayload.msg+"\n":"");
  }
  lastStatus=mpayload.status;
  return "__MORE__\u0001"+JSON.stringify(mpayload);}
 case "telnet":
  bad=badOpt("","telnet host");if(bad)return bad;
  if(args.length!==1)return usage("telnet host");
  if(!TELNET_HOSTS[args[0]])
   return "telnet: "+args[0]+": unknown host\n";
  return "__TELNET__"+args[0];
 case "ed":
  bad=badOpt("","ed [file]");if(bad)return bad;
  if(args.length>1)return usage("ed [file]");
  return "__ED__"+(args[0]||"");
 }
 return cmd+": not found\n";
}
function fmtDate(ms){
 var d=new Date(ms||epoch79),mons=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 var recent=Math.abs(Date.now()-d.getTime())<1000*60*60*24*180;
 var tail=recent?String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"):String(d.getFullYear());
 return mons[d.getMonth()]+" "+String(d.getDate()).padStart(2)+" "+tail.padStart(5);
}
function longLine(name,n){
 if(!n)return name;
 // V6/V7 ls -l: mode, links, owner, size, date, name. no group column;
 // that came later. on a narrow terminal the date loses its year
 var sz=n.type==="c"?n.dev:size(n);
 var links=n.type==="d"?2+Object.keys(n.children).filter(function(k){return n.children[k].type==="d";}).length:(n.nlink||1);
 var owner=n.owner||"root";
 var cols=termCols();
 if(cols<38) // a very small terminal: the date goes first
  return perm(n)+" "+links+" "+owner.padEnd(4)+" "+
   String(sz).padStart(4)+" "+name;
 if(cols<48)
  return perm(n)+" "+links+" "+owner.padEnd(4)+" "+
   String(sz).padStart(4)+" "+fmtDate(n.mtime).slice(0,6)+" "+name;
 return perm(n)+" "+String(links).padStart(2)+" "+owner.padEnd(6)+" "+
  String(sz).padStart(6)+" "+fmtDate(n.mtime)+" "+name;
}
function lsLine(name,n,fl,display){
 var label=display||name;
 if(fl.indexOf("F")>=0&&n){if(n.type==="d"&&label.slice(-1)!=="/")label+="/";else if(n.type==="f"&&(n.mode&0o111))label+="*";}
 var pre="";
 if(fl.indexOf("i")>=0)pre+=String(n?n.ino||0:0).padStart(5)+" ";
 if(fl.indexOf("s")>=0)pre+=String(nodeBlocks(n)).padStart(4)+" ";
 if(fl.indexOf("l")>=0)return pre+longLine(label,n);
 return pre+label;
}
function totalSize(n){if(n.type!=="d")return size(n);var s=512;Object.keys(n.children).forEach(function(k){s+=totalSize(n.children[k]);});return s;}
// shell: ; & | > >> < $vars *glob*
function statusOf(res,cmd){
 if(res==="__FAIL__")return 1;
 if(cmd==="false")return 1;
 if(cmd==="grep")return grepHit?0:1;
 if(/: not found|: permission denied|: cannot execute|: no such|: unknown option|: is a directory|: not a directory|: bad |: cannot|: unknown user|: offline|end of tape|read error|not a tar|not a dump|cannot append|not in archive|bad key|no entry|no entries|nothing saved|key required|bad date|unknown command|unknown key|no such process|bad signal|cannot trap|^usage:|^syntax error/.test(res))return 1;
 return 0;
}
// ---- cc, a small C compiler, 1979 style. it makes real
// pdp-11 code, as and ld link it, and the cpu below runs it.
var CC_BUILTINS=["printf","fprintf","sprintf","puts","putchar","getchar",
 "scanf","gets","fgets","exit","abort","atoi","atol","atof","abs","labs",
 "strlen","strcpy","strncpy","strcat","strcmp","strncmp","strchr","strstr",
 "malloc","calloc","realloc","free","rand","srand","time",
 "isalpha","isdigit","isspace","isupper","islower","toupper","tolower",
 "write","read","open","close","creat","lseek","dup","pipe","fork",
 "wait","exec","exece","getpid","getuid","getgid","setuid","setgid",
 "kill","signal","alarm","pause","nice","sync","umask","access",
 "chmod","chown","chdir","link","unlink","stat","fstat","ioctl",
 "stty","gtty","brk","sbrk","isatty","perror","sleep","errno",
 "stdin","stdout","stderr","environ","_end","_etext","_edata"];
var CC_MATH=["sqrt","sin","cos","tan","asin","acos","atan","exp","log",
 "log10","pow","floor","ceil","fabs","fmod","sinh","cosh","tanh"];
var CC_HEADERS={"stdio.h":1,"stdlib.h":1,"string.h":1,"math.h":1,
 "ctype.h":1,"unistd.h":1,"errno.h":1,"limits.h":1,"assert.h":1};
function ccErr(file,line,msg){return{ccCompile:file+", line "+line+": "+msg+"\n"};}
function ccWrap(v,type){
 if(typeof v!=="number"||!isFinite(v))return v;
 if(!type)return v;
 var t=type.base||type;
 if(t==="char")return type.unsigned?(v&255):((v<<24)>>24);
 if(t==="short"||t==="int")return type.unsigned?(v&65535):((v<<16)>>16);
 if(t==="long")return type.unsigned?(v>>>0):(v|0);
 return v;
}
function ccIsPtr(v){return !!(v&&typeof v==="object"&&v.__ptr);}
function ccStrArr(s){
 var a=[];for(var i=0;i<s.length;i++)a.push(s.charCodeAt(i)&255);
 a.push(0);return{__ptr:1,arr:a,off:0,et:{base:"char"}};
}
function ccPtrStr(v){
 if(v===null||v===undefined||v===0)return "(null)";
 if(typeof v==="string")return v;
 if(ccIsPtr(v)&&v.arr){
  var s="";for(var i=v.off;i<v.arr.length;i++){
   var c=v.arr[i];if(!c)break;
   s+=String.fromCharCode(typeof c==="number"?c&255:63);}
  return s;}
 return String(v);
}
function ccNum(v){
 if(ccIsPtr(v))return 4096+(v.off||0)*2;
 if(v&&v.__struct)return 8192;
 if(typeof v==="string")return v.length;
 return +v||0;
}
function ccTruthy(v){return ccIsPtr(v)?true:ccNum(v)!==0;}
function ccTypeSize(t){
 if(!t)return 2;if(t.ptr)return 2;
 switch(t.base){case "char":return 1;case "short":case "int":return 2;
  case "long":case "float":return 4;case "double":return 8;
  case "void":return 0;case "struct":return t.size||8;default:return 2;}
}
// preprocessor: includes, defines, conditionals. line numbers stay put.
function ccPreprocess(src,file,defines,depth){
 depth=depth||0;
 var lines=src.split("\n"),out=[],cond=[];
 function active(){return cond.every(function(c){return c.on;});}
 function evalCond(expr,line){
  expr=expr.replace(/defined\s*\(\s*(\w+)\s*\)/g,function(m,n){
   return defines[n]!==undefined?"1":"0";});
  expr=expr.replace(/defined\s+(\w+)/g,function(m,n){
   return defines[n]!==undefined?"1":"0";});
  expr=expr.replace(/[A-Za-z_]\w*/g,function(n){
   var d=defines[n];
   return d!==undefined&&/^-?\d+$/.test(String(d).trim())?d:"0";});
  if(!/^[\d\s()!&|<>=+\-*\/%]+$/.test(expr))return false;
  try{return !!Function("return ("+expr+")")();}
  catch(e){throw ccErr(file,line,"bad #if");}
 }
 for(var i=0;i<lines.length;i++){
  var line=lines[i],m=line.match(/^\s*#\s*(\w+)\s*(.*)$/);
  if(!m){out.push(active()?line:"");continue;}
  var dir=m[1],rest=m[2]||"";
  if(dir==="ifdef"||dir==="ifndef"){
   var nm=rest.trim().split(/\s/)[0],has=defines[nm]!==undefined;
   cond.push({on:active()&&(dir==="ifdef"?has:!has),taken:has,parent:active()});
  }else if(dir==="if"){
   var v=active()&&evalCond(rest,i+1);
   cond.push({on:v,taken:v,parent:active()});
  }else if(dir==="elif"){
   var c=cond[cond.length-1];if(!c)throw ccErr(file,i+1,"#elif without #if");
   c.on=c.parent&&!c.taken&&evalCond(rest,i+1);if(c.on)c.taken=true;
  }else if(dir==="else"){
   var c2=cond[cond.length-1];if(!c2)throw ccErr(file,i+1,"#else without #if");
   c2.on=c2.parent&&!c2.taken;c2.taken=true;
  }else if(dir==="endif"){
   if(!cond.pop())throw ccErr(file,i+1,"#endif without #if");
  }else if(!active()){
   // skipped
  }else if(dir==="include"){
   var im=rest.match(/<([^>]+)>/)||rest.match(/"([^"]+)"/);
   if(!im)throw ccErr(file,i+1,"bad include");
   if(rest.indexOf("<")>=0){
    if(!CC_HEADERS[im[1]])
     throw ccErr(file,i+1,"cannot find include file "+im[1]);
   }else{
    var inc=nodeAt(im[1]);
    if(!inc||inc.type!=="f")
     throw ccErr(file,i+1,"cannot find include file "+im[1]);
    if(depth>8)throw ccErr(file,i+1,"include nested too deep");
    var sub=ccPreprocess(inc.content,im[1],defines,depth+1);
    out.push(sub.split("\n").join("\n"));
   }
  }else if(dir==="define"){
   var dm=rest.match(/^([A-Za-z_]\w*)(\(([^)]*)\))?\s*(.*)$/);
   if(!dm)throw ccErr(file,i+1,"bad #define");
   if(dm[2]!==undefined&&rest[dm[1].length]==="(")
    defines[dm[1]]={params:dm[3].trim()?dm[3].split(",").map(function(s){
     return s.trim();}):[],body:dm[4]||""};
   else defines[dm[1]]=dm[4]||"";
  }else if(dir==="undef"){
   delete defines[rest.trim().split(/\s/)[0]];
  }else if(dir==="error"){
   throw ccErr(file,i+1,rest||"error");
  }else if(dir==="pragma"||dir==="line"){
   // ignored, as they were
  }else throw ccErr(file,i+1,"bad directive #"+dir);
  out.push("");
 }
 if(cond.length)throw ccErr(file,lines.length,"unterminated conditional");
 return out.join("\n");
}
function ccExpandDefines(text,defines){
 // for -E: expand object macros outside strings, roughly like cpp
 return text.split("\n").map(function(line){
  return line.replace(/("(?:[^"\\]|\\.)*")|([A-Za-z_]\w*)/g,
   function(m,str,name){
    if(str||defines[name]===undefined||typeof defines[name]!=="string")
     return m;
    return defines[name];});
 }).join("\n");
}
function ccTokenize(src,file,defines){
 var toks=[],i=0,line=1;
 function push(k,v,ln){toks.push({k:k,v:v,line:ln||line,file:file});}
 while(i<src.length){
  var c=src[i];
  if(c==="\n"){line++;i++;continue;}
  if(/\s/.test(c)){i++;continue;}
  if(c==="/"&&src[i+1]==="*"){
   var end=src.indexOf("*/",i+2);
   if(end<0)throw ccErr(file,line,"unterminated comment");
   line+=src.slice(i,end).split("\n").length-1;i=end+2;continue;}
  if(/[A-Za-z_]/.test(c)){
   var j=i;while(j<src.length&&/[\w]/.test(src[j]))j++;
   push("id",src.slice(i,j));i=j;continue;}
  if(/[0-9]/.test(c)||(c==="."&&/[0-9]/.test(src[i+1]||""))){
   var num=src.slice(i).match(
    /^0[xX][0-9a-fA-F]+[lLuU]*|^\d+\.\d*(?:[eE][+-]?\d+)?[fFlL]?|^\.\d+(?:[eE][+-]?\d+)?[fFlL]?|^\d+(?:[eE][+-]?\d+)[fFlL]?|^0[0-7]*[lLuU]*|^[1-9]\d*[lLuU]*/)[0];
   var isFloat=/[.eE]/.test(num)&&!/^0[xX]/.test(num);
   var val=isFloat?parseFloat(num):
    /^0[xX]/.test(num)?parseInt(num,16):
    /^0[0-7]+/.test(num)&&num.length>1?parseInt(num,8):parseInt(num,10);
   push("num",{v:val,float:isFloat,long:/[lL]/.test(num)});i+=num.length;continue;}
  if(c==='"'||c==="'"){
   var q=c,s="",startLine=line;i++;
   while(i<src.length&&src[i]!==q){
    if(src[i]==="\n")throw ccErr(file,startLine,
     q==='"'?"unterminated string":"unterminated character constant");
    if(src[i]==="\\"){
     var e=src[++i];
     var esc={n:10,t:9,r:13,0:0,"\\":92,"'":39,'"':34,a:7,b:8,f:12,v:11};
     if(e>="0"&&e<="7"){
      var oct=e;while(oct.length<3&&/[0-7]/.test(src[i+1]||""))oct+=src[++i];
      s+=String.fromCharCode(parseInt(oct,8));}
     else if(e==="x"){
      var hex="";while(/[0-9a-fA-F]/.test(src[i+1]||""))hex+=src[++i];
      s+=String.fromCharCode(parseInt(hex||"0",16));}
     else s+=String.fromCharCode(esc[e]!==undefined?esc[e]:e.charCodeAt(0));
     i++;
    }else s+=src[i++];
   }
   if(i>=src.length)throw ccErr(file,startLine,"unterminated string");
   i++;
   if(q==='"')push("str",s,startLine);
   else push("num",{v:s.length?s.charCodeAt(0):0,float:false},startLine);
   continue;}
  var three=src.slice(i,i+3),two=src.slice(i,i+2);
  if(["<<=",">>="].indexOf(three)>=0){push("op",three);i+=3;continue;}
  if(["++","--","->","<=",">=","==","!=","&&","||","<<",">>",
      "+=","-=","*=","/=","%=","&=","|=","^="].indexOf(two)>=0){
   push("op",two);i+=2;continue;}
  if("+-*/%<>=!~&|^?:;,()[]{} .".replace(" ","").indexOf(c)>=0){
   push("op",c);i++;continue;}
  throw ccErr(file,line,"bad character "+c);
 }
 push("eof","",line);
 // macro expansion on tokens
 for(var pass=0;pass<8;pass++){
  var changed=false,out=[];
  for(var ti=0;ti<toks.length;ti++){
   var t=toks[ti];
   if(t.k==="id"&&defines[t.v]!==undefined){
    var d=defines[t.v];
    if(typeof d==="string"){
     changed=true;
     var sub=ccTokenizeRaw(d,t.file,t.line);
     out=out.concat(sub);continue;
    }else if(d&&d.params&&toks[ti+1]&&toks[ti+1].v==="("){
     changed=true;
     var args=[],cur=[],depth=0;ti++;
     for(ti++;ti<toks.length;ti++){
      var tt=toks[ti];
      if(tt.v==="(")depth++;
      if(tt.v===")"){if(depth===0)break;depth--;}
      if(tt.v===","&&depth===0){args.push(cur);cur=[];continue;}
      cur.push(tt);}
     if(cur.length||args.length)args.push(cur);
     var body=ccTokenizeRaw(d.body,t.file,t.line);
     body.forEach(function(bt){
      var pi=d.params.indexOf(bt.v);
      if(bt.k==="id"&&pi>=0)out=out.concat(args[pi]||[]);
      else out.push(bt);});
     continue;
    }
   }
   out.push(t);
  }
  toks=out;
  if(!changed)break;
 }
 return toks;
}
function ccTokenizeRaw(text,file,line){
 // tokenize a macro body without expanding further
 var saveLine=line;
 var toks=ccTokenizeNoMacro(text,file);
 toks.forEach(function(t){t.line=saveLine;});
 return toks.filter(function(t){return t.k!=="eof";});
}
function ccTokenizeNoMacro(src,file){
 // same lexer, no defines: reuse by passing empty defines is recursive,
 // so this is a thin wrapper around the main lexer with a flag
 return ccLex(src,file);
}
function ccLex(src,file){
 // minimal lexer for macro bodies (ids, numbers, strings, ops)
 var toks=[],i=0;
 while(i<src.length){
  var c=src[i];
  if(/\s/.test(c)){i++;continue;}
  if(/[A-Za-z_]/.test(c)){var j=i;
   while(j<src.length&&/\w/.test(src[j]))j++;
   toks.push({k:"id",v:src.slice(i,j),line:1,file:file});i=j;continue;}
  if(/[0-9]/.test(c)){var m=src.slice(i).match(/^[\w.]+/)[0];
   toks.push({k:"num",v:{v:parseFloat(m)||0,float:/[.eE]/.test(m)},
    line:1,file:file});i+=m.length;continue;}
  if(c==='"'){var e=src.indexOf('"',i+1);if(e<0)e=src.length;
   toks.push({k:"str",v:src.slice(i+1,e),line:1,file:file});i=e+1;continue;}
  var two=src.slice(i,i+2);
  if(["++","--","->","<=",">=","==","!=","&&","||","<<",">>",
      "+=","-=","*=","/=","%=","&=","|=","^="].indexOf(two)>=0){
   toks.push({k:"op",v:two,line:1,file:file});i+=2;continue;}
  toks.push({k:"op",v:c,line:1,file:file});i++;
 }
 toks.push({k:"eof",v:"",line:1,file:file});
 return toks;
}
var CC_TYPES=["void","char","short","int","long","float","double",
 "unsigned","signed","struct","union","enum","typedef","static","extern",
 "register","const","volatile","auto"];
function ccParser(toks,prog){
 var p={toks:toks,i:0,prog:prog};
 p.peek=function(n){return toks[Math.min(p.i+(n||0),toks.length-1)];};
 p.next=function(){return toks[p.i++];};
 p.at=function(v){var t=p.peek();return t.v===v&&t.k!=="str"&&t.k!=="num";};
 p.eat=function(v){if(p.at(v)){p.i++;return true;}return false;};
 p.expect=function(v){
  if(!p.eat(v)){var t=p.peek();
   throw ccErr(t.file,t.line,"syntax error");}};
 p.isTypeStart=function(){
  var t=p.peek();
  return t.k==="id"&&(CC_TYPES.indexOf(t.v)>=0||!!prog.typedefs[t.v]);};
 p.parseType=function(){
  var base=null,storage=null,unsigned=false,structName=null,isTypedef=false;
  while(p.peek().k==="id"){
   var w=p.peek().v;
   if(w==="typedef"){isTypedef=true;p.next();}
   else if(w==="static"||w==="extern"||w==="register"||w==="auto"){
    storage=w;p.next();}
   else if(w==="const"||w==="volatile"){p.next();}
   else if(w==="unsigned"){unsigned=true;p.next();
    if(!base)base="int";}
   else if(w==="signed"){p.next();}
   else if(w==="struct"||w==="union"){
    p.next();
    if(p.peek().k==="id")structName=p.next().v;
    if(p.at("{")){
     p.next();var fields=[];
     while(!p.at("}")){
      var ft=p.parseType();
      while(true){
       var fd=p.parseDeclarator(ft,true);
       if(p.eat(":")){ // bit field, skip width
        if(p.peek().k==="num")p.next();}
       if(fd.name)fields.push({name:fd.name,type:fd.type,dims:fd.dims});
       if(!p.eat(","))break;}
      p.expect(";");
     }
     p.expect("}");
     var sz=0;
     fields.forEach(function(f){
      var fsz=ccTypeSize(f.type)*(f.dims&&f.dims[0]?f.dims[0]:1);
      var al=fsz===1?1:2;
      sz=Math.ceil(sz/al)*al+fsz;});
     sz=Math.ceil(sz/2)*2;
     if(structName)prog.structs[structName]={fields:fields,size:sz};
     else structName="anon"+Object.keys(prog.structs).length,
      prog.structs[structName]={fields:fields,size:sz};
    }
    base="struct";
   }
   else if(w==="enum"){
    p.next();
    if(p.peek().k==="id")p.next();
    if(p.at("{")){
     p.next();var val=0;
     while(!p.at("}")){
      var en=p.next();
      if(en.k!=="id")throw ccErr(en.file,en.line,"syntax error");
      if(p.eat("=")){
       var ev=p.parseAssign();
       val=ccConstEval(ev,prog);}
      prog.enums[en.v]=val++;
      if(!p.eat(","))break;
     }
     p.expect("}");
    }
    base="int";
   }
   else if(["void","char","short","int","long","float","double"]
     .indexOf(w)>=0){
    if(w==="long"&&base==="long")base="long";
    else if(base==="long"&&w==="int")base="long";
    else if(base==="short"&&w==="int")base="short";
    else base=w;
    p.next();
   }
   else if(prog.typedefs[w]&&!base){
    var td=prog.typedefs[w];base=td.base;structName=td.structName;
    unsigned=td.unsigned;p.next();
    // pointer-ness of typedef handled by declarator merge below
    if(td.ptr)p.pendingPtr=(p.pendingPtr||0)+td.ptr;
   }
   else break;
  }
  return{base:base||"int",unsigned:unsigned,structName:structName,
   storage:storage,typedef:isTypedef,ptr:0};
 };
 p.parseDeclarator=function(type,abstractOk){
  var ptr=p.pendingPtr||0;p.pendingPtr=0;
  while(p.eat("*")){ptr++;
   while(p.peek().v==="const"||p.peek().v==="volatile")p.next();}
  var name=null,line=p.peek().line,file=p.peek().file;
  if(p.at("(")){
   // could be parenthesized declarator or function params (abstract)
   var save=p.i;
   p.next();
   if(p.at("*")){
    var inner=p.parseDeclarator(type,true);
    p.expect(")");
    name=inner.name;ptr+=inner.type.ptr||0;
   }else{p.i=save;}
  }
  if(!name&&p.peek().k==="id"){name=p.next().v;}
  var dims=[],isFunc=false,params=null;
  while(true){
   if(p.eat("[")){
    if(p.at("]"))dims.push(null);
    else dims.push(ccConstEval(p.parseAssign(),prog));
    p.expect("]");
   }else if(p.at("(")){
    isFunc=true;params=p.parseParams();
   }else break;
  }
  var t={base:type.base,unsigned:type.unsigned,
   structName:type.structName,storage:type.storage,ptr:ptr,
   size:type.structName&&prog.structs[type.structName]?
    prog.structs[type.structName].size:undefined};
  return{name:name,type:t,dims:dims,isFunc:isFunc,params:params,
   line:line,file:file};
 };
 p.parseParams=function(){
  p.expect("(");
  var params=[];
  if(p.eat(")"))return params;
  if(p.peek().v==="void"&&p.peek(1).v===")"){p.next();p.next();return params;}
  while(true){
   if(p.at("...")){p.next();break;}
   if(p.isTypeStart()){
    var pt=p.parseType();
    var pd=p.parseDeclarator(pt,true);
    params.push({name:pd.name,type:pd.type,dims:pd.dims});
   }else if(p.peek().k==="id"){
    // K&R name only, type comes later
    params.push({name:p.next().v,type:null});
   }else{var t=p.peek();throw ccErr(t.file,t.line,"syntax error");}
   if(!p.eat(","))break;
  }
  p.expect(")");
  return params;
 };
 p.parseInitializer=function(){
  if(p.at("{")){
   p.next();var items=[];
   while(!p.at("}")){
    items.push(p.parseInitializer());
    if(!p.eat(","))break;
    if(p.at("}"))break;}
   p.expect("}");
   return{k:"initlist",items:items};
  }
  return p.parseAssign();
 };
 p.parseDeclList=function(type){
  var decls=[];
  while(true){
   var d=p.parseDeclarator(type,false);
   var init=null;
   if(p.eat("="))init=p.parseInitializer();
   decls.push({name:d.name,type:d.type,dims:d.dims,init:init,
    isFunc:d.isFunc,params:d.params,line:d.line,file:d.file});
   if(!p.eat(","))break;
  }
  return decls;
 };
 p.parseBlock=function(){
  p.expect("{");
  var stmts=[];
  while(!p.at("}")){
   if(p.peek().k==="eof"){var t=p.peek();
    throw ccErr(t.file,t.line,"syntax error");}
   stmts.push(p.parseStmt());
  }
  p.expect("}");
  return{k:"block",stmts:stmts};
 };
 p.parseStmt=function(){
  var t=p.peek();
  if(p.at("{"))return p.parseBlock();
  if(p.eat(";"))return{k:"empty"};
  if(t.k==="id"){
   switch(t.v){
    case "if":p.next();p.expect("(");var c=p.parseExpr();p.expect(")");
     var th=p.parseStmt(),el=null;
     if(p.peek().v==="else"){p.next();el=p.parseStmt();}
     return{k:"if",cond:c,then:th,els:el,line:t.line,file:t.file};
    case "while":p.next();p.expect("(");var c2=p.parseExpr();p.expect(")");
     return{k:"while",cond:c2,body:p.parseStmt(),line:t.line,file:t.file};
    case "do":p.next();var b=p.parseStmt();
     if(p.peek().v!=="while")throw ccErr(t.file,t.line,"syntax error");
     p.next();p.expect("(");var c3=p.parseExpr();p.expect(")");
     p.expect(";");
     return{k:"do",cond:c3,body:b,line:t.line,file:t.file};
    case "for":p.next();p.expect("(");
     var init=null;
     if(p.isTypeStart()){var ft=p.parseType();
      init={k:"decl",decls:p.parseDeclList(ft)};p.expect(";");}
     else if(!p.eat(";")){init={k:"expr",expr:p.parseExpr()};p.expect(";");}
     var fc=null;
     if(!p.at(";"))fc=p.parseExpr();
     p.expect(";");
     var step=null;
     if(!p.at(")"))step=p.parseExpr();
     p.expect(")");
     return{k:"for",init:init,cond:fc,step:step,body:p.parseStmt(),
      line:t.line,file:t.file};
    case "switch":p.next();p.expect("(");var sc=p.parseExpr();p.expect(")");
     return{k:"switch",cond:sc,body:p.parseStmt(),line:t.line,file:t.file};
    case "case":p.next();var cv=p.parseAssign();p.expect(":");
     return{k:"case",value:cv,line:t.line,file:t.file};
    case "default":p.next();p.expect(":");
     return{k:"default",line:t.line,file:t.file};
    case "break":p.next();p.expect(";");return{k:"break"};
    case "continue":p.next();p.expect(";");return{k:"continue"};
    case "return":p.next();
     var rv=p.at(";")?null:p.parseExpr();p.expect(";");
     return{k:"return",expr:rv,line:t.line,file:t.file};
    case "goto":throw ccErr(t.file,t.line,"goto not implemented");
   }
  }
  if(p.isTypeStart()){
   var dt=p.parseType();
   if(p.eat(";"))return{k:"empty"};
   var decls=p.parseDeclList(dt);
   p.expect(";");
   return{k:"decl",decls:decls,storage:dt.storage};
  }
  var e=p.parseExpr();
  p.expect(";");
  return{k:"expr",expr:e};
 };
 // expressions
 p.parseExpr=function(){
  var e=p.parseAssign();
  while(p.eat(","))e={k:"comma",l:e,r:p.parseAssign()};
  return e;
 };
 p.parseAssign=function(){
  var e=p.parseTernary();
  var t=p.peek();
  if(t.k==="op"&&["=","+=","-=","*=","/=","%=","&=","|=","^=","<<=",">>="]
    .indexOf(t.v)>=0){
   p.next();
   return{k:"assign",op:t.v,l:e,r:p.parseAssign(),
    line:t.line,file:t.file};}
  return e;
 };
 p.parseTernary=function(){
  var e=p.parseBinary(1);
  if(p.eat("?")){
   var a=p.parseExpr();p.expect(":");
   return{k:"ternary",cond:e,then:a,els:p.parseTernary()};}
  return e;
 };
 var PRECEDENCE={"||":1,"&&":2,"|":3,"^":4,"&":5,"==":6,"!=":6,
  "<":7,"<=":7,">":7,">=":7,"<<":8,">>":8,"+":9,"-":9,
  "*":10,"/":10,"%":10};
 p.parseBinary=function(minPrec){
  var e=p.parseUnary();
  while(true){
   var t=p.peek(),prec=t.k==="op"?PRECEDENCE[t.v]:0;
   if(!prec||prec<minPrec)break;
   p.next();
   var r=p.parseBinary(prec+1);
   e={k:"binary",op:t.v,l:e,r:r,line:t.line,file:t.file};
  }
  return e;
 };
 p.parseUnary=function(){
  var t=p.peek();
  if(t.k==="op"&&["++","--","!","~","-","+","*","&"].indexOf(t.v)>=0){
   p.next();
   return{k:"unary",op:t.v,expr:p.parseUnary(),line:t.line,file:t.file};}
  if(t.k==="id"&&t.v==="sizeof"){
   p.next();
   if(p.at("(")){
    var save=p.i;p.next();
    if(p.isTypeStart()){
     var st=p.parseType();
     var sd=p.parseDeclarator(st,true);
     p.expect(")");
     return{k:"sizeof",type:sd.type,dims:sd.dims};}
    p.i=save;
   }
   return{k:"sizeof",expr:p.parseUnary()};
  }
  if(p.at("(")){
   var save2=p.i;p.next();
   if(p.isTypeStart()){
    var ct=p.parseType();
    var cd=p.parseDeclarator(ct,true);
    if(p.eat(")"))
     return{k:"cast",type:cd.type,expr:p.parseUnary(),
      line:t.line,file:t.file};
   }
   p.i=save2;
  }
  return p.parsePostfix();
 };
 p.parsePostfix=function(){
  var e=p.parsePrimary();
  while(true){
   var t=p.peek();
   if(p.eat("[")){
    var idx=p.parseExpr();p.expect("]");
    e={k:"index",base:e,index:idx,line:t.line,file:t.file};}
   else if(p.at("(")){
    p.next();var args=[];
    if(!p.at(")")){
     while(true){args.push(p.parseAssign());
      if(!p.eat(","))break;}}
    p.expect(")");
    e={k:"call",callee:e,args:args,line:t.line,file:t.file};}
   else if(p.eat(".")){
    var m=p.next();
    if(m.k!=="id")throw ccErr(m.file,m.line,"syntax error");
    e={k:"member",base:e,name:m.v,arrow:false};}
   else if(p.eat("->")){
    var m2=p.next();
    if(m2.k!=="id")throw ccErr(m2.file,m2.line,"syntax error");
    e={k:"member",base:e,name:m2.v,arrow:true};}
   else if(p.at("++")||p.at("--")){
    e={k:"postfix",op:p.next().v,expr:e};}
   else break;
  }
  return e;
 };
 p.parsePrimary=function(){
  var t=p.next();
  if(t.k==="num")return{k:"num",v:t.v.v,float:t.v.float,long:t.v.long,
   line:t.line,file:t.file};
  if(t.k==="str"){
   var s=t.v;
   while(p.peek().k==="str")s+=p.next().v;
   return{k:"str",v:s,line:t.line,file:t.file};}
  if(t.k==="id")return{k:"id",name:t.v,line:t.line,file:t.file};
  if(t.v==="("){
   var e=p.parseExpr();p.expect(")");
   return{k:"paren",expr:e};}
  throw ccErr(t.file,t.line,"syntax error");
 };
 return p;
}
function ccConstEval(node,prog){
 // constant expressions for enum, array sizes, case labels
 if(!node)return 0;
 switch(node.k){
  case "num":return node.v;
  case "id":return prog&&prog.enums[node.name]!==undefined?
   prog.enums[node.name]:0;
  case "paren":return ccConstEval(node.expr,prog);
  case "unary":{
   var v=ccConstEval(node.expr,prog);
   return node.op==="-"?-v:node.op==="!"?!v:node.op==="~"?~v:v;}
  case "binary":{
   var l=ccConstEval(node.l,prog),r=ccConstEval(node.r,prog);
   switch(node.op){
    case "+":return l+r;case "-":return l-r;case "*":return l*r;
    case "/":return r?Math.trunc(l/r):0;case "%":return r?l%r:0;
    case "<<":return l<<r;case ">>":return l>>r;
    case "&":return l&r;case "|":return l|r;case "^":return l^r;
    case "==":return l===r?1:0;case "!=":return l!==r?1:0;
    case "<":return l<r?1:0;case ">":return l>r?1:0;
    case "<=":return l<=r?1:0;case ">=":return l>=r?1:0;
   }return 0;}
  case "sizeof":return ccTypeSize(node.type);
 }
 return 0;
}
function ccParseProgram(sources,defines){
 var prog={funcs:{},globals:[],structs:{},typedefs:{},enums:{},
  protos:{},strings:[]};
 sources.forEach(function(src){
  var defs=Object.assign({},defines);
  var text=ccPreprocess(src.text,src.name,defs,0);
  var toks=ccTokenize(text,src.name,defs);
  var p=ccParser(toks,prog);
  while(p.peek().k!=="eof"){
   if(p.eat(";"))continue;
   var type=p.isTypeStart()?p.parseType():
    {base:"int",unsigned:false,structName:null,storage:null,ptr:0};
   if(p.eat(";"))continue;
   var first=p.parseDeclarator(type,false);
   if(first.isFunc&&(p.at("{")||p.isTypeStart())){
    // function definition, ANSI or K&R
    var params=first.params||[];
    if(p.isTypeStart()){
     // K&R parameter declarations
     while(p.isTypeStart()){
      var kt=p.parseType();
      var kdecls=p.parseDeclList(kt);
      p.expect(";");
      kdecls.forEach(function(kd){
       params.forEach(function(pr){
        if(pr.name===kd.name){pr.type=kd.type;pr.dims=kd.dims;}});});
     }
    }
    params.forEach(function(pr){
     if(!pr.type)pr.type={base:"int",ptr:0};});
    var body=p.parseBlock();
    if(prog.funcs[first.name])
     throw ccErr(first.file,first.line,first.name+" redefined");
    prog.funcs[first.name]={name:first.name,params:params,body:body,
     retType:first.type,line:first.line,file:first.file};
    continue;
   }
   // declaration list, first already parsed
   var decls=[{name:first.name,type:first.type,dims:first.dims,
    isFunc:first.isFunc,params:first.params,init:null,
    line:first.line,file:first.file}];
   if(p.eat("="))decls[0].init=p.parseInitializer();
   while(p.eat(",")){
    var d=p.parseDeclarator(type,false);
    var dd={name:d.name,type:d.type,dims:d.dims,isFunc:d.isFunc,
     params:d.params,init:null,line:d.line,file:d.file};
    if(p.eat("="))dd.init=p.parseInitializer();
    decls.push(dd);
   }
   p.expect(";");
   decls.forEach(function(d){
    if(!d.name)return;
    if(type.typedef){
     prog.typedefs[d.name]={base:d.type.base,ptr:d.type.ptr,
      unsigned:d.type.unsigned,structName:d.type.structName};
    }else if(d.isFunc){
     prog.protos[d.name]=d;
    }else if(type.storage!=="extern"||d.init){
     prog.globals.push(d);
    }});
  }
 });
 return prog;
}
// walk AST collecting calls and identifiers for link/undefined checks
function ccWalk(node,fn){
 if(!node||typeof node!=="object")return;
 fn(node);
 Object.keys(node).forEach(function(k){
  var v=node[k];
  if(Array.isArray(v))v.forEach(function(x){ccWalk(x,fn);});
  else if(v&&typeof v==="object"&&v.k)ccWalk(v,fn);
 });
}
function ccCheckProgram(prog,libs,link){
 var undefinedSyms=[];
 Object.keys(prog.funcs).forEach(function(fname){
  var f=prog.funcs[fname],declared={};
  f.params.forEach(function(pr){if(pr.name)declared[pr.name]=1;});
  prog.globals.forEach(function(g){declared[g.name]=1;});
  Object.keys(prog.enums).forEach(function(e){declared[e]=1;});
  ccWalk(f.body,function(n){
   if(n.k==="decl")n.decls.forEach(function(d){
    if(d.name)declared[d.name]=1;});
  });
  var calleeNodes=[];
  ccWalk(f.body,function(n){
   if(n.k==="call")calleeNodes.push(n.callee);});
  ccWalk(f.body,function(n){
   if(n.k==="call"&&n.callee.k==="id"){
    var name=n.callee.name;
    if(prog.funcs[name]||declared[name]||
       CC_BUILTINS.indexOf(name)>=0)return;
    if(CC_MATH.indexOf(name)>=0){
     if(link&&libs.indexOf("m")<0&&undefinedSyms.indexOf(name)<0)
      undefinedSyms.push(name);
     return;}
    if(link&&undefinedSyms.indexOf(name)<0)undefinedSyms.push(name);
   }
   if(n.k==="id"&&calleeNodes.indexOf(n)<0){
    var nm=n.name;
    if(declared[nm]||prog.funcs[nm]||CC_BUILTINS.indexOf(nm)>=0||
       CC_MATH.indexOf(nm)>=0||prog.protos[nm])return;
    throw ccErr(n.file||f.file,n.line||f.line,nm+" undefined");
   }
  });
 });
 if(link&&!prog.funcs.main&&undefinedSyms.indexOf("main")<0)
  undefinedSyms.push("main");
 return undefinedSyms;
}
// ---- cc, as, ld and the machine. cc makes real pdp-11 code:
// text in i-space, data in d-space, a.out magic 0411, split
// 64k and 64k. the shell loads it and the cpu below runs it,
// instruction by instruction, traps and all. od, nm, size,
// strip and adb read the same bytes the cpu runs, so they
// cannot disagree. a core file is the u-area and the image.
// ---- the assembler. one pass, labels fixed up at the end.
function pdpAsm(){
 var a={words:[],labels:{},fix:[],reloc:[],lines:[],data:[],
  dreloc:[],bss:0,syms:{},undef:{}};
 a.here=function(){return a.words.length*2;};
 a.label=function(name){a.labels[name]=a.here();
  a.lines.push(name+":");};
 a.sym=function(name,type,value){
  a.syms[name]={name:name,type:type,value:value||0};};
 a.raw=function(w,line){a.words.push(w&65535);
  if(line)a.lines.push("\t"+line);return a.words.length-1;};
 a.word=function(v,line){return a.raw(v,line||".word\t"+pdpOct(v));};
 a.op=function(o){ // operand: mode, reg, extension word, text
  return o;};
 function ext(o){
  if(!o||o.ext===undefined)return;
  var at=a.words.length;
  a.words.push(o.ext&65535);
  if(o.sym)a.reloc.push({off:at*2,sym:o.sym,pcrel:!!o.pcrel});
  if(o.label)a.fix.push({at:at,label:o.label,kind:o.pcrel?"pcrel":"abs"});
 }
 a.ins2=function(mn,opcode,src,dst){
  a.raw(opcode|((src.mode&7)<<9)|((src.reg&7)<<6)|
   ((dst.mode&7)<<3)|(dst.reg&7),mn+"\t"+src.s+","+dst.s);
  ext(src);ext(dst);};
 a.ins1=function(mn,opcode,dst){
  a.raw(opcode|((dst.mode&7)<<3)|(dst.reg&7),mn+"\t"+dst.s);
  ext(dst);};
 a.branch=function(mn,opcode,label){
  var inv={beq:"bne",bne:"beq",bge:"blt",blt:"bge",
   bgt:"ble",ble:"bgt",bpl:"bmi",bmi:"bpl",bhi:"blos",
   blos:"bhi",bvc:"bvs",bvs:"bvc",bcc:"bcs",bcs:"bcc",
   blo:"bhis",bhis:"blo"};
  var invOp={bne:0o001000,beq:0o001400,blt:0o002400,
   bge:0o002000,ble:0o003400,bgt:0o003000,bmi:0o100400,
   bpl:0o100000,blos:0o101400,bhi:0o101000,bvs:0o102400,
   bvc:0o102000,bcs:0o103400,bcc:0o103000,
   blo:0o103400,bhis:0o103000};
  if(a.labels[label]!==undefined){
   var off=((a.labels[label]-(a.words.length*2+2))/2)|0;
   if(off>=-128&&off<=127){
    var at=a.words.length;
    a.raw(opcode,mn+"\t"+label);
    a.fix.push({at:at,label:label,kind:"branch"});
    return;}
  }
  if(mn==="br"){
   a.ins1("jmp",0o000100,{mode:6,reg:7,ext:0,label:label,
    pcrel:true,s:label});
   a.lines[a.lines.length-1]="\tbr\t"+label;
   return;}
  // too far, or not known yet: invert and jump
  a.raw(invOp[inv[mn]]|2,inv[mn]+"\t.+6");
  a.ins1("jmp",0o000100,{mode:6,reg:7,ext:0,label:label,
   pcrel:true,s:label});
  a.lines[a.lines.length-2]="\t"+mn+"\t"+label;
  a.lines.pop();
 };
 a.jsr=function(dst){ // jsr pc,dst
  a.raw(0o004000|(7<<6)|((dst.mode&7)<<3)|(dst.reg&7),
   "jsr\tpc,"+dst.s);ext(dst);};
 a.rts=function(){a.raw(0o000207,"rts\tpc");};
 a.trap=function(n,args,line){
  a.raw(0o104400|(n&255),line||("sys\t"+n));
  (args||[]).forEach(function(v){
   var at=a.words.length;a.words.push(v&65535);
   if(v&&v.sym)a.reloc.push({off:at*2,sym:v.sym,pcrel:false});
   a.lines.push("\t.word\t"+(v&&v.sym?v.sym:pdpOct(v)));});};
 a.dataAlign=function(){if(a.data.length%2)a.data.push(0);};
 a.finish=function(){
  a.fix.forEach(function(f){
   var target=a.labels[f.label];
   if(target===undefined)throw "as: "+f.label+" undefined";
   if(f.kind==="branch"){
    var off=((target-(f.at*2+2))/2)|0;
    if(off<-128||off>127)throw "as: branch too far";
    a.words[f.at]=(a.words[f.at]&0xff00)|(off&255);
   }else if(f.kind==="pcrel"){
    a.words[f.at]=(target-(f.at*2+2))&65535;
   }else a.words[f.at]=target&65535;
  });
  var text=[];
  a.words.forEach(function(w){text.push(w&255,(w>>8)&255);});
  return{text:text,data:a.data,bss:a.bss,entry:0,
   syms:Object.keys(a.syms).map(function(k){return a.syms[k];}),
   treloc:a.reloc,dreloc:a.dreloc,asm:a.lines.join("\n")+"\n"};
 };
 return a;
}
function pdpOct(v){return (v&65535).toString(8);}
function R(n){return{mode:0,reg:n,
 s:n===6?"sp":n===7?"pc":"r"+n};}
function IND(n){return{mode:1,reg:n,s:"("+(n===6?"sp":n===7?"pc":"r"+n)+")"};}
function AUTO(n){return{mode:2,reg:n,s:"(r"+n+")+"};}
function AUTOD(n){return{mode:3,reg:n,s:"@(r"+n+")+"};}
function DEC(n){return{mode:4,reg:n,s:"-(r"+n+")"};}
function DECD(n){return{mode:5,reg:n,s:"@-(r"+n+")"};}
function IDX(off,n){return{mode:6,reg:n,ext:off&65535,
 s:off+"(r"+n+")"};}
function IDXD(off,n){return{mode:7,reg:n,ext:off&65535,
 s:"@"+off+"(r"+n+")"};}
function IMM(v){return{mode:2,reg:7,ext:v&65535,s:"$"+v};}
function ABS(sym){return{mode:3,reg:7,ext:0,sym:sym,s:"*$"+sym};}
function REL(sym){return{mode:6,reg:7,ext:0,sym:sym,pcrel:true,s:sym};}
function RELD(sym){return{mode:7,reg:7,ext:0,sym:sym,pcrel:true,
 s:"*"+sym};}
var SP=R(6),PC=R(7);
// a.out: 16 byte header, text, data, relocation if the flag
// word is clear, then symbols, 12 bytes each: 8 name, type,
// value. 0411 is split i/d, 0407 is a plain object.
function aoutBytes(obj,exe){
 var text=obj.text.slice(),data=obj.data.slice();
 while(text.length%2)text.push(0);
 while(data.length%2)data.push(0);
 var syms=obj.syms||[];
 var out=[];
 function word(n){out.push(n&255,(n>>8)&255);}
 word(exe?0o411:0o407);word(text.length);word(data.length);
 word(obj.bss||0);word(syms.length*12);word(obj.entry||0);
 word(0);word(exe?1:0);
 out=out.concat(text).concat(data);
 if(!exe){
  function relocs(list){
   var byOff={};
   (list||[]).forEach(function(r){byOff[r.off]=r;});
   var seg=list===obj.treloc?text:data;
   for(var i=0;i<seg.length;i+=2){
    var r=byOff[i],v=0;
    if(r){
     var si=syms.findIndex(function(s){return s.name===r.sym;});
     v=((si<0?0:si)<<4)|0o10|(r.pcrel?1:0);
    }
    word(v);
   }
  }
  relocs(obj.treloc);relocs(obj.dreloc);
 }
 syms.forEach(function(s){
  var nm=s.name.slice(0,8);
  for(var i=0;i<8;i++)out.push(i<nm.length?nm.charCodeAt(i):0);
  var t={U:0o01,T:0o05,D:0o07,B:0o11,A:0o03,
   t:0o04,d:0o06,b:0o10,C:0o11}[s.type];
  if(t===undefined)t=0o05;
  word(t);word(s.value||0);
 });
 var str="";
 for(var j=0;j<out.length;j+=4096)
  str+=String.fromCharCode.apply(null,out.slice(j,j+4096));
 return str;
}
function aoutParse(content){
 if(!content||content.length<16)return null;
 function word(at){return (content.charCodeAt(at)&255)|
  ((content.charCodeAt(at+1)&255)<<8);}
 var magic=word(0);
 if([0o407,0o410,0o411,0o405].indexOf(magic)<0)return null;
 var textLen=word(2),dataLen=word(4),bss=word(6),
  symLen=word(8),entry=word(10),flag=word(14);
 if(16+textLen+dataLen>content.length)return null;
 function bytes(at,len){var b=[];
  for(var i=0;i<len;i++)b.push(content.charCodeAt(at+i)&255);
  return b;}
 var text=bytes(16,textLen),data=bytes(16+textLen,dataLen);
 var at=16+textLen+dataLen,treloc=[],dreloc=[];
 var symAt=at;
 if(!flag){
  symAt=at+textLen+dataLen;
  function relocs(off,len,list){
   for(var i=0;i<len;i+=2){
    var v=word(off+i);
    if(v)list.push({off:i,symIndex:v>>4,
     seg:(v>>1)&7,pcrel:!!(v&1)});}}
  relocs(at,textLen,treloc);
  relocs(at+textLen,dataLen,dreloc);
 }
 var syms=[];
 for(var s=0;s+12<=symLen&&symAt+s+12<=content.length;s+=12){
  var name="";
  for(var i=0;i<8;i++){
   var c=content.charCodeAt(symAt+s+i)&255;
   if(c)name+=String.fromCharCode(c);}
  var typeWord=word(symAt+s+8);
  var type={0o01:"U",0o05:"T",0o07:"D",0o11:"B",0o03:"A",
   0o04:"t",0o06:"d",0o10:"b",0:"U"}[typeWord&0o37];
  syms.push({name:name,type:type||"?",value:word(symAt+s+10),
   typeWord:typeWord});
 }
 // name the relocation symbols now that the table is read
 [treloc,dreloc].forEach(function(list){
  list.forEach(function(r){
   var sym=syms[r.symIndex];
   r.sym=sym?sym.name:"";});});
 return{magic:magic,text:text,data:data,bss:bss,entry:entry,
  flag:flag,syms:syms,treloc:treloc,dreloc:dreloc};
}
function ccFileKind(content){
 var o=aoutParse(content);
 if(!o)return null;
 return o.flag?"pdp-11 executable":"pdp-11 relocatable";
}
// ld: lay the objects out, text then data then bss, resolve
// every name, patch every relocation. split i/d, so text
// and data both start at zero in their own space.
function ldLink(objects){
 var text=[],data=[],bss=0,syms={},order=[],commons={};
 var placed=objects.map(function(o){
  var p={o:o,textAt:text.length,dataAt:data.length,bssAt:bss,
   local:{}};
  text=text.concat(o.text);data=data.concat(o.data);
  bss+=o.bss||0;
  if(text.length%2)text.push(0);
  if(data.length%2)data.push(0);
  return p;});
 var bssBase=data.length;
 placed.forEach(function(p){
  p.o.syms.forEach(function(s){
   var value=s.value;
   if(s.type==="T"||s.type==="t")value+=p.textAt;
   else if(s.type==="D"||s.type==="d")value+=p.dataAt;
   else if(s.type==="B")value+=bssBase+p.bssAt;
   else if(s.type==="b")value+=bssBase+p.bssAt;
   if(s.type==="t"||s.type==="d"||s.type==="b"){
    p.local[s.name]={name:s.name,type:s.type,
     value:value&65535};
    return;}
   if(s.type==="C"){
    if(!commons[s.name]||commons[s.name]<s.value)
     commons[s.name]=s.value;
    return;}
   if(s.type==="U")return;
   if(syms[s.name])
    throw{ldErr:"ld: "+s.name+": multiply defined\n"};
   syms[s.name]={name:s.name,type:s.type,value:value&65535};
   order.push(s.name);
  });});
 // commons live after the bss the objects brought
 Object.keys(commons).forEach(function(name){
  if(syms[name])return;
  syms[name]={name:name,type:"B",
   value:(bssBase+bss)&65535};
  order.push(name);
  bss+=commons[name];
 });
 syms._etext={name:"_etext",type:"T",value:text.length&65535};
 syms._edata={name:"_edata",type:"D",value:data.length&65535};
 syms._end={name:"_end",type:"B",
  value:(bssBase+bss)&65535};
 order.push("_etext","_edata","_end");
 var undef=[];
 placed.forEach(function(p){
  p.o.syms.forEach(function(s){
   if(s.type==="U"&&!syms[s.name]&&!p.local[s.name]&&
      undef.indexOf(s.name)<0)
    undef.push(s.name);});});
 if(undef.length)return{undef:undef};
 function patch(seg,base,list,segAt,local){
  (list||[]).forEach(function(r){
   var sym=local[r.sym]||syms[r.sym];
   if(!sym)return;
   var at=base+r.off;
   var cur=seg[at]|(seg[at+1]<<8);
   var val=(cur+sym.value)&65535;
   if(r.pcrel)val=(val-(segAt+r.off+2))&65535;
   seg[at]=val&65535;seg[at]=val&255;
   seg[at+1]=(val>>8)&255;
  });}
 placed.forEach(function(p){
  patch(text,p.textAt,p.o.treloc,p.textAt,p.local);
  patch(data,p.dataAt,p.o.dreloc,p.dataAt,p.local);});
 if(text.length>65536||data.length+bss>65536)
  throw{ldErr:"ld: out of memory\n"};
 return{text:text,data:data,bss:bss,entry:0,
  syms:order.map(function(n){return syms[n];})};
}
// ---- the compiler. values live in r0, long in r0/r1,
// double in ac0, a struct by its address in r0. the stack
// holds what an operation must not lose.
var CC_SIG={
 printf:{ret:"int",args:[{base:"char",ptr:1}],varargs:1},
 fprintf:{ret:"int",args:["int",{base:"char",ptr:1}],varargs:1},
 sprintf:{ret:"int",args:[{base:"char",ptr:1},{base:"char",ptr:1}],
  varargs:1},
 puts:{ret:"int",args:[{base:"char",ptr:1}]},
 putchar:{ret:"int",args:["int"]},
 getchar:{ret:"int",args:[]},
 gets:{ret:{base:"char",ptr:1},args:[{base:"char",ptr:1}]},
 fgets:{ret:{base:"char",ptr:1},
  args:[{base:"char",ptr:1},"int","int"]},
 scanf:{ret:"int",args:[{base:"char",ptr:1}],varargs:1},
 exit:{ret:"void",args:["int"]},abort:{ret:"void",args:[]},
 atoi:{ret:"int",args:[{base:"char",ptr:1}]},
 atol:{ret:"long",args:[{base:"char",ptr:1}]},
 atof:{ret:"double",args:[{base:"char",ptr:1}]},
 abs:{ret:"int",args:["int"]},labs:{ret:"long",args:["long"]},
 strlen:{ret:"int",args:[{base:"char",ptr:1}]},
 strcpy:{ret:{base:"char",ptr:1},
  args:[{base:"char",ptr:1},{base:"char",ptr:1}]},
 strncpy:{ret:{base:"char",ptr:1},
  args:[{base:"char",ptr:1},{base:"char",ptr:1},"int"]},
 strcat:{ret:{base:"char",ptr:1},
  args:[{base:"char",ptr:1},{base:"char",ptr:1}]},
 strcmp:{ret:"int",args:[{base:"char",ptr:1},{base:"char",ptr:1}]},
 strncmp:{ret:"int",
  args:[{base:"char",ptr:1},{base:"char",ptr:1},"int"]},
 strchr:{ret:{base:"char",ptr:1},args:[{base:"char",ptr:1},"int"]},
 strstr:{ret:{base:"char",ptr:1},
  args:[{base:"char",ptr:1},{base:"char",ptr:1}]},
 malloc:{ret:{base:"char",ptr:1},args:["int"]},
 calloc:{ret:{base:"char",ptr:1},args:["int","int"]},
 realloc:{ret:{base:"char",ptr:1},args:[{base:"char",ptr:1},"int"]},
 free:{ret:"void",args:[{base:"char",ptr:1}]},
 rand:{ret:"int",args:[]},srand:{ret:"void",args:["int"]},
 time:{ret:"long",args:[{base:"long",ptr:1}]},
 isalpha:{ret:"int",args:["int"]},isdigit:{ret:"int",args:["int"]},
 isspace:{ret:"int",args:["int"]},isupper:{ret:"int",args:["int"]},
 islower:{ret:"int",args:["int"]},toupper:{ret:"int",args:["int"]},
 tolower:{ret:"int",args:["int"]},
 write:{ret:"int",args:["int",{base:"char",ptr:1},"int"]},
 read:{ret:"int",args:["int",{base:"char",ptr:1},"int"]},
 open:{ret:"int",args:[{base:"char",ptr:1},"int"]},
 close:{ret:"int",args:["int"]},
 creat:{ret:"int",args:[{base:"char",ptr:1},"int"]},
 lseek:{ret:"long",args:["int","long","int"]},
 dup:{ret:"int",args:["int"]},pipe:{ret:"int",args:[{base:"int",ptr:1}]},
 fork:{ret:"int",args:[]},wait:{ret:"int",args:[{base:"int",ptr:1}]},
 exec:{ret:"int",args:[{base:"char",ptr:1},{base:"char",ptr:2}]},
 exece:{ret:"int",args:[{base:"char",ptr:1},{base:"char",ptr:2},
  {base:"char",ptr:2}]},
 getpid:{ret:"int",args:[]},getuid:{ret:"int",args:[]},
 getgid:{ret:"int",args:[]},setuid:{ret:"int",args:["int"]},
 setgid:{ret:"int",args:["int"]},
 kill:{ret:"int",args:["int","int"]},
 signal:{ret:"int",args:["int","int"]},
 alarm:{ret:"int",args:["int"]},pause:{ret:"int",args:[]},
 nice:{ret:"int",args:["int"]},sync:{ret:"void",args:[]},
 umask:{ret:"int",args:["int"]},
 access:{ret:"int",args:[{base:"char",ptr:1},"int"]},
 chmod:{ret:"int",args:[{base:"char",ptr:1},"int"]},
 chown:{ret:"int",args:[{base:"char",ptr:1},"int","int"]},
 chdir:{ret:"int",args:[{base:"char",ptr:1}]},
 link:{ret:"int",args:[{base:"char",ptr:1},{base:"char",ptr:1}]},
 unlink:{ret:"int",args:[{base:"char",ptr:1}]},
 stat:{ret:"int",args:[{base:"char",ptr:1},{base:"char",ptr:1}]},
 fstat:{ret:"int",args:["int",{base:"char",ptr:1}]},
 ioctl:{ret:"int",args:["int","int",{base:"char",ptr:1}]},
 stty:{ret:"int",args:["int",{base:"char",ptr:1}]},
 gtty:{ret:"int",args:["int",{base:"char",ptr:1}]},
 brk:{ret:"int",args:[{base:"char",ptr:1}]},
 sbrk:{ret:"int",args:["int"]},
 isatty:{ret:"int",args:["int"]},
 perror:{ret:"void",args:[{base:"char",ptr:1}]},
 sleep:{ret:"int",args:["int"]}
};
CC_MATH.forEach(function(n){
 CC_SIG[n]={ret:"double",
  args:(n==="pow"||n==="fmod")?["double","double"]:["double"]};});
function ccT(t){
 if(!t)return{base:"int",ptr:0};
 if(typeof t==="string")return{base:t,ptr:0};
 return{base:t.base||"int",ptr:t.ptr||0,unsigned:!!t.unsigned,
  structName:t.structName,size:t.size};
}
function ccStructDef(prog,type){
 return prog.structs[type.structName]||{fields:[],size:0};}
function ccLayout(prog,type,dims){
 type=ccT(type);
 var n=1;
 (dims||[]).forEach(function(d){n*=d||0;});
 if(dims&&dims.length)return ccLayout(prog,type,[])*n;
 if(type.ptr)return 2;
 switch(type.base){
  case "char":return 1;
  case "short":case "int":return 2;
  case "long":case "float":return 4;
  case "double":return 8;
  case "void":return 0;
  case "struct":{
   var def=ccStructDef(prog,type),off=0;
   def.fields.forEach(function(f){
    var sz=ccLayout(prog,f.type,f.dims);
    var al=sz===1?1:2;
    off=Math.ceil(off/al)*al+sz;});
   return Math.ceil(off/2)*2;}
  default:return 2;
 }
}
function ccField(prog,type,name){
 var def=ccStructDef(prog,type),off=0;
 for(var i=0;i<def.fields.length;i++){
  var f=def.fields[i],sz=ccLayout(prog,f.type,f.dims);
  var al=sz===1?1:2;
  off=Math.ceil(off/al)*al;
  if(f.name===name)return{off:off,type:ccT(f.type),dims:f.dims||[]};
  off+=sz;
 }
 return null;
}
function ccCat(type){
 type=ccT(type);
 if(type.ptr)return "word";
 if(type.base==="long")return "long";
 if(type.base==="float"||type.base==="double")return "double";
 if(type.base==="struct")return "struct";
 if(type.base==="void")return "void";
 return "word";
}
function ccPromote(type){
 type=ccT(type);
 if(type.ptr)return type;
 if(type.base==="char"||type.base==="short")
  return{base:"int",ptr:0,unsigned:type.unsigned};
 if(type.base==="float")return{base:"double",ptr:0};
 return type;
}
function ccCommon(a,b){
 a=ccPromote(a);b=ccPromote(b);
 if(ccCat(a)==="double"||ccCat(b)==="double")
  return{base:"double",ptr:0};
 if(ccCat(a)==="long"||ccCat(b)==="long")
  return{base:"long",ptr:0,unsigned:a.unsigned||b.unsigned};
 if(a.ptr)return a;
 if(b.ptr)return b;
 return{base:"int",ptr:0,unsigned:a.unsigned||b.unsigned};
}
function ccElem(type){
 type=ccT(type);
 return{base:type.base,ptr:Math.max(0,(type.ptr||0)-1),
  unsigned:type.unsigned,structName:type.structName};}
function ccPtrTo(type){
 type=ccT(type);
 return{base:type.base,ptr:(type.ptr||0)+1,
  unsigned:type.unsigned,structName:type.structName};}
// pdp-11 floating point: sign, excess-128 exponent, hidden
// bit, fraction big-endian by words. 32 bit float, 64 double.
function pdpFloatWords(v,double){
 var words=double?4:2,out=[];
 if(v===0||!isFinite(v)){
  for(var i=0;i<words;i++)out.push(0);
  return out;}
 var sign=v<0?1:0;v=Math.abs(v);
 var exp=Math.floor(Math.log2(v))+1; // 0.5 <= f < 1
 if(exp<-128){for(var z=0;z<words;z++)out.push(0);return out;}
 if(exp>127)exp=127;
 var frac=v/Math.pow(2,exp);
 var bits=double?55:23;
 var scaled=Math.round(frac*Math.pow(2,bits+1));
 if(scaled>=Math.pow(2,bits+1)){scaled/=2;exp++;}
 var hidden=Math.pow(2,bits);
 var f=scaled-hidden;
 out.push((sign<<15)|(((exp+128)&255)<<7)|
  Math.floor(f/Math.pow(2,bits-7)));
 var rest=f%Math.pow(2,bits-7);
 for(var w=1;w<words;w++){
  var shift=bits-7-16*w;
  out.push(shift>=0?Math.floor(rest/Math.pow(2,shift))&65535:
   Math.floor(rest*Math.pow(2,-shift))&65535);
 }
 return out;
}
function pdpWordsFloat(words,double){
 var w0=words[0]||0;
 if(!w0)return 0;
 var sign=w0&0x8000?-1:1,exp=((w0>>7)&255)-128;
 var bits=double?55:23;
 var f=Math.pow(2,bits)+(w0&127)*Math.pow(2,bits-7);
 for(var i=1;i<words.length;i++){
  var shift=bits-7-16*i;
  f+=shift>=0?(words[i]||0)*Math.pow(2,shift):
   (words[i]||0)/Math.pow(2,-shift);}
 return sign*f/Math.pow(2,bits+1)*Math.pow(2,exp);
}
function ccGen(prog){
 var g={prog:prog,a:pdpAsm(),strings:{},stringOrder:[],
  globals:{},statics:{},labelN:0,func:null,scopes:[],
  breaks:[],continues:[],switches:[],retLabel:null,
  localSize:0,needLibc:{}};
 g.label=function(p){return "L"+(++g.labelN)+(p||"");};
 // data segment, built as bytes with relocations
 g.dataWord=function(v,sym){
  if(g.a.data.length%2)g.a.data.push(0);
  var at=g.a.data.length;
  g.a.data.push(v&255,(v>>8)&255);
  if(sym)g.a.dreloc.push({off:at,sym:sym,pcrel:false});
  return at;};
 g.dataBytes=function(bytes){
  var at=g.a.data.length;
  bytes.forEach(function(b){g.a.data.push(b&255);});
  return at;};
 g.dataAlign=function(){if(g.a.data.length%2)g.a.data.push(0);};
 g.stringSym=function(s){
  if(g.strings[s])return g.strings[s];
  var sym="Lstr"+(++g.labelN);
  g.strings[s]=sym;g.stringOrder.push([sym,s]);
  return sym;};
 g.emitStrings=function(){
  if(g.stringOrder.length)g.a.lines.push("\t.data");
  g.stringOrder.forEach(function(pair){
   g.dataAlign();
   var at=g.a.data.length;
   for(var i=0;i<pair[1].length;i++)
    g.a.data.push(pair[1].charCodeAt(i)&255);
   g.a.data.push(0);
   g.a.sym(pair[0],"D",at);
   g.a.lines.push(pair[0]+":\t<"+pair[1]
    .replace(/\\/g,"\\\\").replace(/\n/g,"\\n")
    .replace(/\t/g,"\\t")+">\n\t.byte\t0\n\t.even");
  });};
 // constant value of an initializer, or null. addresses of
 // globals and strings come back as {sym,add}.
 g.constVal=function(node){
  if(!node)return null;
  switch(node.k){
   case "num":return{v:node.v,float:node.float,long:node.long};
   case "str":return{sym:g.stringSym(node.v),add:0};
   case "paren":return g.constVal(node.expr);
   case "id":{
    if(prog.enums[node.name]!==undefined)
     return{v:prog.enums[node.name]};
    if(g.globals[node.name]||prog.funcs[node.name]||
       CC_SIG[node.name])
     return{sym:"_"+node.name,add:0};
    return null;}
   case "unary":{
    if(node.op==="&")return g.constVal(node.expr);
    var v=g.constVal(node.expr);
    if(!v||v.sym)return null;
    return{v:node.op==="-"?-v.v:node.op==="!"?(v.v?0:1):
     node.op==="~"?~v.v:v.v};}
   case "cast":return g.constVal(node.expr);
   case "binary":{
    var l=g.constVal(node.l),r=g.constVal(node.r);
    if(!l||!r)return null;
    if(l.sym&&!r.sym&&(node.op==="+"||node.op==="-"))
     return{sym:l.sym,add:l.add+(node.op==="+"?r.v:-r.v)};
    if(l.sym||r.sym)return null;
    var a=l.v,b=r.v;
    switch(node.op){
     case "+":return{v:a+b};case "-":return{v:a-b};
     case "*":return{v:a*b};
     case "/":return{v:b?Math.trunc(a/b):0};
     case "%":return{v:b?a%b:0};
     case "<<":return{v:a<<b};case ">>":return{v:a>>b};
     case "&":return{v:a&b};case "|":return{v:a|b};
     case "^":return{v:a^b};
     case "==":return{v:a===b?1:0};case "!=":return{v:a!==b?1:0};
     case "<":return{v:a<b?1:0};case ">":return{v:a>b?1:0};
     case "<=":return{v:a<=b?1:0};case ">=":return{v:a>=b?1:0};
    }return null;}
   case "sizeof":return{v:node.type?
    ccLayout(prog,node.type,node.dims):2};
  }
  return null;
 };
 // lay out one global or static in data or bss
 g.allocData=function(sym,type,dims,init,global){
  type=ccT(type);dims=dims||[];
  var size=ccLayout(prog,type,dims);
  if(init&&init.k==="str"&&dims.length&&!dims[0]){
   dims=[init.v.length+1];size=dims[0];}
  if(init&&init.k==="initlist"&&dims.length&&!dims[0]){
   dims=[init.items.length];
   size=ccLayout(prog,type,dims);}
  if(!init){
   if(global){
    // a common symbol: ld lays it out, merging duplicates
    g.a.sym(sym,"C",Math.ceil(size/2)*2);
    g.a.lines.push("\t.comm\t"+sym+","+Math.ceil(size/2)*2);
    return{sym:sym,type:type,dims:dims,size:size};
   }
   var bat=g.a.bss;
   g.a.bss+=Math.ceil(size/2)*2;
   g.a.sym(sym,"b",bat);
   return{sym:sym,type:type,dims:dims,size:size};
  }
  g.dataAlign();
  var at=g.a.data.length;
  g.a.sym(sym,global?"D":"d",at);
  g.a.lines.push((global?"\t.globl\t"+sym+"\n":"")+sym+":");
  var end=at+size;
  g.initData(type,dims,init);
  while(g.a.data.length<end)g.a.data.push(0);
  g.dataAlign();
  return{sym:sym,type:type,dims:dims,size:size};
 };
 g.initData=function(type,dims,init){
  type=ccT(type);dims=dims||[];
  if(dims.length){
   if(init&&init.k==="str"){
    for(var i=0;i<dims[0];i++)
     g.a.data.push(i<init.v.length?init.v.charCodeAt(i)&255:0);
    return;}
   var items=init&&init.k==="initlist"?init.items:[];
   for(var j=0;j<dims[0];j++)
    g.initData(type,dims.slice(1),items[j]||null);
   return;}
  if(type.base==="struct"&&!type.ptr){
   var def=ccStructDef(prog,type);
   var items2=init&&init.k==="initlist"?init.items:[];
   var start=g.a.data.length;
   def.fields.forEach(function(f,i){
    var field=ccField(prog,type,f.name);
    while(g.a.data.length<start+field.off)g.a.data.push(0);
    g.initData(f.type,f.dims,items2[i]||null);});
   while(g.a.data.length<start+ccLayout(prog,type,[]))
    g.a.data.push(0);
   return;}
  var size=ccLayout(prog,type,[]);
  var cv=init?g.constVal(init):null;
  if(type.base==="double"&&!type.ptr||
     type.base==="float"&&!type.ptr){
   var words=pdpFloatWords(cv?cv.v||0:0,type.base==="double");
   words.forEach(function(w){g.dataWord(w);});
   return;}
  if(size===1){
   g.a.data.push(cv?(cv.v||0)&255:0);return;}
  if(size===2){
   if(cv&&cv.sym)g.dataWord(cv.add||0,cv.sym);
   else g.dataWord(cv?cv.v||0:0);
   return;}
  if(size===4){ // long: high word first
   var v=cv?cv.v||0:0;
   g.dataWord((v>>16)&65535);g.dataWord(v&65535);
   return;}
  for(var k=0;k<size;k++)g.a.data.push(0);
 };
 // scopes of locals: name -> {off,type,dims,staticSym}
 g.pushScope=function(){g.scopes.push({});};
 g.popScope=function(){g.scopes.pop();};
 g.lookup=function(name){
  for(var i=g.scopes.length-1;i>=0;i--)
   if(g.scopes[i][name])return g.scopes[i][name];
  return null;};
 // instruction shorthands
 var a=g.a;
 g.mov=function(s,d){a.ins2("mov",0o010000,s,d);};
 g.movb=function(s,d){a.ins2("movb",0o110000,s,d);};
 g.add=function(s,d){a.ins2("add",0o060000,s,d);};
 g.sub=function(s,d){a.ins2("sub",0o160000,s,d);};
 g.cmp=function(s,d){a.ins2("cmp",0o020000,s,d);};
 g.tst=function(d){a.ins1("tst",0o005700,d);};
 g.clr=function(d){a.ins1("clr",0o005000,d);};
 g.pushAcc=function(type){
  var cat=ccCat(ccPromote(type));
  if(cat==="double"){
   a.ins1("std",0o174000,DEC(6)); // ac0 -> -(sp), 8 bytes
  }else if(cat==="long"){
   g.mov(R(0),DEC(6));g.mov(R(1),DEC(6));
  }else if(cat==="struct"){
   // r0 is the address; copy the words onto the stack
   var size=ccLayout(prog,type,[]);
   g.mov(R(0),R(2));
   g.sub(IMM(Math.ceil(size/2)*2),SP);
   g.mov(SP,R(3));
   for(var i=0;i<size;i+=2){
    g.mov(AUTO(2),AUTO(3));}
  }else g.mov(R(0),DEC(6));
 };
 // pop into the second place: r1, r2/r3, ac1
 g.popSecond=function(type){
  var cat=ccCat(ccPromote(type));
  if(cat==="double")a.raw(0o172400|(1<<6)|0o26,"ldd\t(sp)+,ac1");
  else if(cat==="long"){g.mov(AUTO(6),R(3));g.mov(AUTO(6),R(2));}
  else g.mov(AUTO(6),R(1));
 };
 g.popAcc=function(type){
  var cat=ccCat(ccPromote(type));
  if(cat==="double")a.raw(0o172400|0o26,"ldd\t(sp)+,ac0");
  else if(cat==="long"){g.mov(AUTO(6),R(1));g.mov(AUTO(6),R(0));}
  else g.mov(AUTO(6),R(0));
 };
 // load from address in r0, by type. char sign extends.
 g.load=function(type){
  type=ccT(type);
  if(type.ptr){g.mov(IND(0),R(0));return;}
  if(type.base==="struct"){return;} // address is value
  switch(type.base){
   case "char":
    g.movb(IND(0),R(0));
    if(type.unsigned)
     a.ins2("bic",0o040000,IMM(0o177400),R(0));
    // movb sign extends into the register already
    break;
   case "short":case "int":g.mov(IND(0),R(0));break;
   case "long":
    g.mov(IND(0),R(1));g.mov(IDX(2,0),R(0));break;
   case "float":
    a.raw(0o170001,"setf");
    a.raw(0o172400|0o10,"ldf\t(r0),ac0");
    a.raw(0o170011,"setd");break;
   case "double":
    a.raw(0o172400|0o10,"ldd\t(r0),ac0");break;
   default:g.mov(IND(0),R(0));
  }
 };
 // store accumulator to address in r1, value kept
 g.store=function(type){
  type=ccT(type);
  if(type.base==="struct"&&!type.ptr){
   var size=ccLayout(prog,type,[]);
   g.mov(R(0),R(2));g.mov(R(1),R(3));
   for(var i=0;i<size;i+=2)g.mov(AUTO(2),AUTO(3));
   g.mov(R(1),R(0));return;}
  if(type.ptr){g.mov(R(0),IND(1));return;}
  switch(type.base){
   case "char":g.movb(R(0),IND(1));break;
   case "long":g.mov(R(1),IND(2));g.mov(R(0),IDX(2,2));break;
   case "float":
    a.raw(0o170001,"setf");
    a.raw(0o174000|0o11,"stf\tac0,(r1)");
    a.raw(0o170011,"setd");break;
   case "double":a.raw(0o174000|0o11,"std\tac0,(r1)");break;
   default:g.mov(R(0),IND(1));
  }
 };
 // convert accumulator from one type to another
 g.convert=function(from,to){
  from=ccPromote(from);to=ccT(to);
  if(ccCat(to)==="struct"||ccCat(from)==="struct")return;
  var fc=ccCat(from),tc=ccCat(to);
  if(fc===tc){
   if(tc==="word"&&to.base==="char"&&!to.ptr){
    // keep the byte, sign or zero extend back for the value
    if(to.unsigned){
     a.ins2("bic",0o040000,IMM(0o177400),R(0));
    }else{
     g.movb(R(0),R(0));}}
   return;}
  if(fc==="word"&&tc==="long"){
   if(from.unsigned||from.ptr)g.clr(R(1));
   else{g.mov(R(0),R(1));
    a.raw(0o072000|(1<<6)|0o27,"ash\t$-15,r1");a.raw(65521);}
   return;}
  if(fc==="long"&&tc==="word")return; // low word is in r0
  if(tc==="double"){
   if(fc==="word"){
    // sign extend into a long on the stack, convert that.
    // push low, then high: high sits first in memory.
    g.mov(R(0),DEC(6));
    if(from.unsigned||from.ptr)g.clr(DEC(6));
    else{g.mov(R(0),R(1));
     a.raw(0o072000|(1<<6)|0o27,"ash\t$-15,r1");a.raw(65521);
     g.mov(R(1),DEC(6));}
    a.raw(0o177000|0o26,"ldcid\t(sp)+,ac0");
    return;}
   if(fc==="long"){
    g.mov(R(0),DEC(6));g.mov(R(1),DEC(6));
    a.raw(0o177000|0o26,"ldcld\t(sp)+,ac0");
    return;}
  }
  if(fc==="double"){
   if(tc==="word"||tc==="long"){
    a.raw(0o175400|0o46,"stcdl\tac0,-(sp)");
    g.mov(AUTO(6),R(1));g.mov(AUTO(6),R(0));
    // stcdl wrote high first; r1 high, r0 low after the pops
    return;}
  }
 };
 return g;
}
// the type of an expression, without emitting code
function ccTypeOf(g,node){
 var prog=g.prog;
 if(!node)return{base:"int",ptr:0};
 switch(node.k){
  case "num":return node.float?{base:"double",ptr:0}:
   (node.long||node.v>32767||node.v<-32768)?
   {base:"long",ptr:0}:{base:"int",ptr:0};
  case "str":return{base:"char",ptr:1};
  case "id":{
   var local=g.lookup(node.name);
   if(local)return local.dims&&local.dims.length?
    ccPtrTo(local.type):local.type;
   var glob=g.globals[node.name];
   if(glob)return glob.dims&&glob.dims.length?
    ccPtrTo(glob.type):glob.type;
   if(node.name==="stdin"||node.name==="stdout"||
      node.name==="stderr")return{base:"int",ptr:0};
   if(node.name==="environ")return{base:"char",ptr:2};
   if(prog.enums[node.name]!==undefined)return{base:"int",ptr:0};
   return{base:"int",ptr:1};} // a function
  case "paren":return ccTypeOf(g,node.expr);
  case "comma":return ccTypeOf(g,node.r);
  case "ternary":return ccCommon(ccTypeOf(g,node.then),
   ccTypeOf(g,node.els));
  case "cast":return ccT(node.type);
  case "sizeof":return{base:"int",ptr:0};
  case "unary":{
   if(node.op==="&"){
    var t=ccTypeOf(g,node.expr);
    if(node.expr.k==="id"){
     var l=g.lookup(node.expr.name),gl=g.globals[node.expr.name];
     if(l&&l.dims&&l.dims.length)return ccPtrTo(ccPtrTo(l.type));
     if(gl&&gl.dims&&gl.dims.length)return ccPtrTo(ccPtrTo(gl.type));
    }
    return ccPtrTo(t);}
   if(node.op==="*")return ccElem(ccTypeOf(g,node.expr));
   if(node.op==="!"||node.op==="~")return{base:"int",ptr:0};
   return ccPromote(ccTypeOf(g,node.expr));}
  case "postfix":return ccPromote(ccTypeOf(g,node.expr));
  case "index":return ccElem(ccTypeOf(g,node.base));
  case "member":{
   var bt=ccTypeOf(g,node.base);
   var st=node.arrow?ccElem(bt):bt;
   var f=ccField(prog,st,node.name);
   if(!f)return{base:"int",ptr:0};
   return f.dims.length?ccPtrTo(f.type):f.type;}
  case "assign":return ccTypeOf(g,node.l);
  case "binary":{
   if(["&&","||","==","!=","<","<=",">",">="].indexOf(node.op)>=0)
    return{base:"int",ptr:0};
   var lt=ccTypeOf(g,node.l),rt=ccTypeOf(g,node.r);
   if((node.op==="+"||node.op==="-")&&lt.ptr&&!rt.ptr)return lt;
   if(node.op==="+"&&rt.ptr&&!lt.ptr)return rt;
   if(node.op==="-"&&lt.ptr&&rt.ptr)return{base:"int",ptr:0};
   return ccCommon(lt,rt);}
  case "call":{
   if(node.callee.k==="id"){
    var name=node.callee.name;
    if(prog.funcs[name])return ccT(prog.funcs[name].retType);
    if(CC_SIG[name])return ccT(CC_SIG[name].ret);
    if(prog.protos[name])return ccT(prog.protos[name].type);
   }
   return{base:"int",ptr:0};}
 }
 return{base:"int",ptr:0};
}
// address of an lvalue into r0. returns its type and dims.
function ccAddr(g,node){
 var a=g.a,prog=g.prog;
 if(node.k==="paren")return ccAddr(g,node.expr);
 if(node.k==="id"){
  var local=g.lookup(node.name);
  if(local){
   if(local.staticSym){
    g.mov(IMM(0),R(0));
    a.reloc.push({off:(a.words.length-1)*2,sym:local.staticSym,
     pcrel:false});
    a.lines[a.lines.length-1]="\tmov\t$"+local.staticSym+",r0";
   }else{
    g.mov(R(5),R(0));
    if(local.off>0)g.add(IMM(local.off),R(0));
    else if(local.off<0)g.sub(IMM(-local.off),R(0));
   }
   return{type:local.type,dims:local.dims||[]};}
  if(node.name==="_end"||node.name==="_etext"||
     node.name==="_edata"){
   g.mov(IMM(0),R(0));
   a.reloc.push({off:(a.words.length-1)*2,sym:node.name,
    pcrel:false});
   a.lines[a.lines.length-1]="\tmov\t$"+node.name+",r0";
   return{type:{base:"int",ptr:0},dims:[]};}
  var glob=g.globals[node.name];
  if(glob){
   g.mov(IMM(0),R(0));
   a.reloc.push({off:(a.words.length-1)*2,sym:"_"+node.name,
    pcrel:false});
   a.lines[a.lines.length-1]="\tmov\t$_"+node.name+",r0";
   return{type:glob.type,dims:glob.dims||[]};}
  throw ccErr(node.file,node.line,node.name+" undefined");
 }
 if(node.k==="unary"&&node.op==="*"){
  ccExpr(g,node.expr);
  return{type:ccElem(ccTypeOf(g,node.expr)),dims:[]};
 }
 if(node.k==="index"){
  var bt=ccTypeOf(g,node.base);
  var et=ccElem(bt);
  ccExpr(g,node.base);g.pushAcc(bt);
  ccExpr(g,node.index);
  var scale=ccLayout(prog,et,[]);
  if(scale>1){
   g.mov(R(0),R(1));
   g.mov(IMM(scale),R(0));
   a.raw(0o070000|(1<<6)|0o00,"mul\tr0,r1");}
  else g.mov(R(0),R(1));
  g.mov(AUTO(6),R(0));
  g.add(R(1),R(0));
  return{type:et,dims:[]};
 }
 if(node.k==="member"){
  var bt2=ccTypeOf(g,node.base);
  var st=node.arrow?ccElem(bt2):bt2;
  var f=ccField(prog,st,node.name);
  if(!f)throw ccErr(node.file||"cc",node.line||1,
   node.name+" is not a member");
  if(node.arrow)ccExpr(g,node.base);
  else ccAddr(g,node.base);
  if(f.off)g.add(IMM(f.off),R(0));
  return{type:f.type,dims:f.dims};
 }
 throw ccErr(node.file||"cc",node.line||1,"not an lvalue");
}
function ccLoadLvalue(g,node){
 var info=ccAddr(g,node);
 if(info.dims.length)return ccPtrTo(info.type); // array decays
 g.load(info.type);
 return ccPromote(info.type);
}
function ccCondJump(g,node,label,jumpIfTrue){
 // branch to label when node is true, or false
 var a=g.a;
 if(node.k==="unary"&&node.op==="!"){
  ccCondJump(g,node.expr,label,!jumpIfTrue);return;}
 if(node.k==="binary"&&node.op==="&&"){
  if(jumpIfTrue){
   var skip=g.label();
   ccCondJump(g,node.l,skip,false);
   ccCondJump(g,node.r,label,true);
   a.label(skip);
  }else{
   ccCondJump(g,node.l,label,false);
   ccCondJump(g,node.r,label,false);}
  return;}
 if(node.k==="binary"&&node.op==="||"){
  if(jumpIfTrue){
   ccCondJump(g,node.l,label,true);
   ccCondJump(g,node.r,label,true);
  }else{
   var skip2=g.label();
   ccCondJump(g,node.l,skip2,true);
   ccCondJump(g,node.r,label,false);
   a.label(skip2);}
  return;}
 var t=ccExpr(g,node);
 if(ccCat(t)==="double"){
  a.raw(0o170500|0o00,"tstd\tac0");
  a.raw(0o170000,"cfcc");
 }else if(ccCat(t)==="long"){
  g.mov(R(0),R(2));a.ins2("bis",0o050000,R(1),R(2));
  g.tst(R(2));
 }else g.tst(R(0));
 a.branch(jumpIfTrue?"bne":"beq",
  jumpIfTrue?0o001000:0o001400,label);
}
function ccExpr(g,node){
 var a=g.a,prog=g.prog;
 switch(node.k){
  case "num":{
   if(node.float){
    var sym="Ldbl"+(++g.labelN);
    g.dataAlign();
    var at=g.a.data.length;
    pdpFloatWords(node.v,true).forEach(function(w){
     g.dataWord(w);});
    g.a.sym(sym,"d",at);
    a.raw(0o172400|0o67,"ldd\t"+sym+",ac0");
    a.reloc.push({off:a.words.length*2,sym:sym,pcrel:true});
    a.words.push(0);
    return{base:"double",ptr:0};}
   if(node.long||node.v>32767||node.v<-32768){
    g.mov(IMM((node.v>>16)&65535),R(1));
    g.mov(IMM(node.v&65535),R(0));
    return{base:"long",ptr:0};}
   g.mov(IMM(node.v&65535),R(0));
   return{base:"int",ptr:0};}
  case "str":{
   var ssym=g.stringSym(node.v);
   g.mov(IMM(0),R(0));
   a.reloc.push({off:(a.words.length-1)*2,sym:ssym,pcrel:false});
   a.lines[a.lines.length-1]="\tmov\t$"+ssym+",r0";
   return{base:"char",ptr:1};}
  case "id":{
   if(prog.enums[node.name]!==undefined){
    g.mov(IMM(prog.enums[node.name]&65535),R(0));
    return{base:"int",ptr:0};}
   if(g.lookup(node.name)||g.globals[node.name])
    return ccLoadLvalue(g,node);
   if(node.name==="stdin"||node.name==="stdout"||
      node.name==="stderr"||node.name==="environ"){
    g.mov(IMM(0),R(0));
    a.reloc.push({off:(a.words.length-1)*2,sym:"_"+node.name,
     pcrel:false});
    a.lines[a.lines.length-1]="\tmov\t$_"+node.name+",r0";
    g.load({base:"int",ptr:0});
    return node.name==="environ"?{base:"char",ptr:2}:
     {base:"int",ptr:0};}
   // a function name is its text address
   g.mov(IMM(0),R(0));
   a.reloc.push({off:(a.words.length-1)*2,sym:"_"+node.name,
    pcrel:false});
   a.lines[a.lines.length-1]="\tmov\t$_"+node.name+",r0";
   return{base:"int",ptr:1};}
  case "paren":return ccExpr(g,node.expr);
  case "comma":
   ccExpr(g,node.l);return ccExpr(g,node.r);
  case "ternary":{
   var ct=ccCommon(ccTypeOf(g,node.then),ccTypeOf(g,node.els));
   var elseL=g.label(),endL=g.label();
   ccCondJump(g,node.cond,elseL,false);
   var tt=ccExpr(g,node.then);g.convert(tt,ct);
   a.branch("br",0o000400,endL);
   a.label(elseL);
   var et=ccExpr(g,node.els);g.convert(et,ct);
   a.label(endL);
   return ct;}
  case "cast":{
   var from=ccExpr(g,node.expr);
   var to=ccT(node.type);
   if(to.base==="void")return to;
   g.convert(from,to);
   return ccPromote(to);}
  case "sizeof":{
   var sz;
   if(node.type)sz=ccLayout(prog,node.type,node.dims);
   else if(node.expr.k==="str")sz=node.expr.v.length+1;
   else if(node.expr.k==="id"&&(g.lookup(node.expr.name)||
      g.globals[node.expr.name])){
    var e=g.lookup(node.expr.name)||g.globals[node.expr.name];
    sz=ccLayout(prog,e.type,e.dims);}
   else sz=ccLayout(prog,ccTypeOf(g,node.expr),[]);
   g.mov(IMM(sz),R(0));
   return{base:"int",ptr:0};}
  case "unary":return ccUnary(g,node);
  case "postfix":return ccIncDec(g,node.expr,node.op,true);
  case "index":case "member":return ccLoadLvalue(g,node);
  case "assign":return ccAssign(g,node);
  case "binary":return ccBinaryGen(g,node);
  case "call":return ccCallGen(g,node);
 }
 throw ccErr(node.file||"cc",node.line||1,"syntax error");
}
function ccIncDec(g,node,op,postfix){
 var a=g.a;
 var info=ccAddr(g,node);
 g.mov(R(0),DEC(6)); // address
 g.load(info.type);
 var t=ccPromote(info.type);
 if(postfix)g.pushAcc(t);
 var scale=info.type.ptr?
  ccLayout(g.prog,ccElem(info.type),[]):1;
 if(ccCat(t)==="double"){
  // ac0 += 1.0 through a constant in data
  var sym="Lone"+(++g.labelN);
  g.dataAlign();var at=g.a.data.length;
  pdpFloatWords(op==="++"?1:-1,true).forEach(function(w){
   g.dataWord(w);});
  g.a.sym(sym,"d",at);
  a.raw(0o172000|0o67,"addd\t"+sym+",ac0");
  a.reloc.push({off:a.words.length*2,sym:sym,pcrel:true});
  a.words.push(0);
 }else if(ccCat(t)==="long"){
  if(op==="++"){g.add(IMM(scale),R(0));
   a.ins1("adc",0o005500,R(1));}
  else{g.sub(IMM(scale),R(0));
   a.ins1("sbc",0o005600,R(1));}
 }else{
  if(scale===1)a.ins1(op==="++"?"inc":"dec",
   op==="++"?0o005200:0o005300,R(0));
  else if(op==="++")g.add(IMM(scale),R(0));
  else g.sub(IMM(scale),R(0));
 }
 if(postfix){
  // stack: old value, address under it. store, then old back
  var vsz=ccCat(t)==="long"?4:ccCat(t)==="double"?8:2;
  g.mov(IDX(vsz,6),ccCat(t)==="long"?R(2):R(1));
  g.store(info.type);
  g.popAcc(t);
  g.add(IMM(2),SP);
 }else{
  g.mov(AUTO(6),ccCat(t)==="long"?R(2):R(1));
  g.store(info.type);
 }
 return t;
}
function ccUnary(g,node){
 var a=g.a,op=node.op;
 if(op==="&"){
  if(node.expr.k==="id"&&!g.lookup(node.expr.name)&&
     !g.globals[node.expr.name]&&
     node.expr.name[0]!=="_")
   return ccExpr(g,node.expr); // function address
  var info=ccAddr(g,node.expr);
  return info.dims.length?ccPtrTo(ccPtrTo(info.type)):
   ccPtrTo(info.type);}
 if(op==="*"){
  var pt=ccTypeOf(g,node.expr);
  ccExpr(g,node.expr);
  var et=ccElem(pt);
  if(et.base==="struct"&&!et.ptr)return et;
  g.load(et);
  return ccPromote(et);}
 if(op==="++"||op==="--")return ccIncDec(g,node.expr,op,false);
 var t=ccExpr(g,node.expr);
 if(op==="!"){
  var trueL=g.label(),endL=g.label();
  if(ccCat(t)==="double"){
   a.raw(0o170500,"tstd\tac0");a.raw(0o170000,"cfcc");
  }else if(ccCat(t)==="long"){
   g.mov(R(0),R(2));a.ins2("bis",0o050000,R(1),R(2));
   g.tst(R(2));
  }else g.tst(R(0));
  a.branch("beq",0o001400,trueL);
  g.clr(R(0));a.branch("br",0o000400,endL);
  a.label(trueL);g.mov(IMM(1),R(0));a.label(endL);
  return{base:"int",ptr:0};}
 if(op==="~"){
  a.ins1("com",0o005100,R(0));
  if(ccCat(t)==="long")a.ins1("com",0o005100,R(1));
  return t;}
 if(op==="-"){
  if(ccCat(t)==="double")a.raw(0o170700,"negd\tac0");
  else if(ccCat(t)==="long"){
   a.ins1("neg",0o005400,R(0));
   a.ins1("adc",0o005500,R(1));
   a.ins1("neg",0o005400,R(1));
  }else a.ins1("neg",0o005400,R(0));
  return t;}
 return t; // unary plus
}
function ccBinaryGen(g,node){
 var a=g.a,op=node.op;
 if(op==="&&"||op==="||"){
  var falseL=g.label(),endL=g.label();
  ccCondJump(g,node,falseL,false);
  g.mov(IMM(1),R(0));a.branch("br",0o000400,endL);
  a.label(falseL);g.clr(R(0));a.label(endL);
  return{base:"int",ptr:0};}
 var lt=ccTypeOf(g,node.l),rt=ccTypeOf(g,node.r);
 var isCmp=["==","!=","<","<=",">",">="].indexOf(op)>=0;
 // pointer arithmetic
 if((op==="+"||op==="-")&&(lt.ptr||rt.ptr)&&!isCmp){
  if(lt.ptr&&rt.ptr){ // difference, in elements
   ccExpr(g,node.l);g.pushAcc(lt);
   ccExpr(g,node.r);g.mov(R(0),R(1));g.mov(AUTO(6),R(0));
   g.sub(R(1),R(0));
   var esz=ccLayout(g.prog,ccElem(lt),[]);
   if(esz>1){
    g.mov(IMM(esz),R(1));
    a.raw(0o071000|(0<<6)|0o01,"div\tr1,r0");}
   return{base:"int",ptr:0};}
  var ptrSide=lt.ptr?node.l:node.r;
  var intSide=lt.ptr?node.r:node.l;
  var pt=lt.ptr?lt:rt;
  ccExpr(g,ptrSide);g.pushAcc(pt);
  ccExpr(g,intSide);
  var scale=ccLayout(g.prog,ccElem(pt),[]);
  if(scale>1){
   g.mov(R(0),R(1));g.mov(IMM(scale),R(0));
   a.raw(0o070000|(1<<6)|0o00,"mul\tr0,r1");}
  else g.mov(R(0),R(1));
  g.mov(AUTO(6),R(0));
  if(op==="+")g.add(R(1),R(0));else g.sub(R(1),R(0));
  return pt;
 }
 var ct=ccCommon(lt,rt);
 ccExpr(g,node.l);g.convert(lt,ct);g.pushAcc(ct);
 ccExpr(g,node.r);g.convert(rt,ct);
 g.popSecond(ct); // right was in acc, now second; wait:
 // popSecond popped the left into second place and the right
 // is still in the accumulator. swap roles per operation:
 // left = second (r1 / r2,r3 / ac1), right = acc.
 return ccCombine(g,op,ct,node);
}
function ccCombine(g,op,ct,node){
 var a=g.a,cat=ccCat(ct);
 var isCmp=["==","!=","<","<=",">",">="].indexOf(op)>=0;
 if(cat==="double"){
  // ac1 = left, ac0 = right. move right to ac2, left to ac0
  a.raw(0o174000|(0<<6)|0o02,"std\tac0,ac2");
  a.raw(0o172400|(0<<6)|0o01,"ldd\tac1,ac0");
  if(isCmp){
   a.raw(0o173400|(0<<6)|0o02,"cmpd\tac2,ac0");
   a.raw(0o170000,"cfcc");
   return ccCmpResult(g,op,false);
  }
  var fop={"+":0o172000,"-":0o173000,"*":0o171000,
   "/":0o174400}[op];
  if(fop===undefined)
   throw ccErr(node.file,node.line,"bad operation on double");
  a.raw(fop|(0<<6)|0o02,
   {"+":"addd","-":"subd","*":"muld","/":"divd"}[op]+"\tac2,ac0");
  return ct;
 }
 if(cat==="long"){
  // left r2(low) r3(high), right r0(low) r1(high)
  if(isCmp){
   // compare high, then low unsigned
   var trueL=g.label(),falseL=g.label(),endL=g.label();
   var uns=ct.unsigned;
   if(op==="=="||op==="!="){
    g.cmp(R(1),R(3)); // cmp src,dst computes dst-src? no:
    // pdp cmp a,b sets flags for a-b. cmp r3,r1 is left-right
    a.branch("bne",0o001000,op==="=="?falseL:trueL);
    g.cmp(R(0),R(2));
    a.branch("beq",0o001400,op==="=="?trueL:falseL);
    a.branch("br",0o000400,falseL);
   }else{
    g.cmp(R(3),R(1));
    var hi=op==="<"||op==="<="?
     (uns?"blo":"blt"):(uns?"bhi":"bgt");
    var hiOp=op==="<"||op==="<="?
     (uns?0o103400:0o002400):(uns?0o101000:0o003000);
    var lo=op==="<"||op==="<="?
     (uns?"bhi":"bgt"):(uns?"blo":"blt");
    var loOp=op==="<"||op==="<="?
     (uns?0o101000:0o003000):(uns?0o103400:0o002400);
    a.branch(hi,hiOp,trueL);
    a.branch(lo,loOp,falseL);
    g.cmp(R(2),R(0));
    // the low word always compares unsigned
    var fin=op==="<"?"blo":op==="<="?"blos":
     op===">"?"bhi":"bhis";
    var finOp=op==="<"?0o103400:op==="<="?0o101400:
     op===">"?0o101000:0o103000;
    a.branch(fin,finOp,trueL);
    a.branch("br",0o000400,falseL);
   }
   a.label(trueL);g.mov(IMM(1),R(0));
   a.branch("br",0o000400,endL);
   a.label(falseL);g.clr(R(0));a.label(endL);
   return{base:"int",ptr:0};
  }
  switch(op){
   case "+":g.add(R(2),R(0));
    a.ins1("adc",0o005500,R(1));g.add(R(3),R(1));break;
   case "-":
    g.sub(R(0),R(2));
    a.ins1("sbc",0o005600,R(3));
    g.sub(R(1),R(3));
    g.mov(R(2),R(0));g.mov(R(3),R(1));break;
   case "*":case "/":case "%":case "<<":case ">>":
    // runtime helpers take ordinary stack arguments:
    // left in r2/r3, right in r0/r1, push right then left
    var helper={"*":"__lmul","/":"__ldiv","%":"__lrem",
     "<<":"__lshl",">>":ct.unsigned?"__lshr":"__lashr"}[op];
    if(op==="<<"||op===">>"){
     g.mov(R(0),DEC(6));
     g.mov(R(2),DEC(6));g.mov(R(3),DEC(6));
     a.jsr(REL("_"+helper));
     g.add(IMM(6),SP);
    }else{
     g.mov(R(0),DEC(6));g.mov(R(1),DEC(6));
     g.mov(R(2),DEC(6));g.mov(R(3),DEC(6));
     a.jsr(REL("_"+helper));
     g.add(IMM(8),SP);
    }
    g.needLibc[helper]=1;
    break;
   case "&":
    // bic src,dst clears src bits in dst: and with ~right
    a.ins1("com",0o005100,R(0));
    a.ins2("bic",0o040000,R(0),R(2));
    g.mov(R(2),R(0));
    a.ins1("com",0o005100,R(1));
    a.ins2("bic",0o040000,R(1),R(3));
    g.mov(R(3),R(1));break;
   case "|":a.ins2("bis",0o050000,R(2),R(0));
    a.ins2("bis",0o050000,R(3),R(1));break;
   case "^":a.raw(0o074000|(2<<6)|0o00,"xor\tr2,r0");
    a.raw(0o074000|(3<<6)|0o01,"xor\tr3,r1");break;
   default:throw ccErr(node.file,node.line,"bad operation");
  }
  return ct;
 }
 // word: left r1, right r0
 if(isCmp){
  g.cmp(R(1),R(0)); // flags for left - right
  return ccCmpResult(g,op,ct.unsigned||ct.ptr);
 }
 switch(op){
  case "+":g.add(R(1),R(0));break;
  case "-":g.sub(R(0),R(1));g.mov(R(1),R(0));break;
  case "*":
   a.raw(0o070000|(1<<6)|0o00,"mul\tr0,r1");
   g.mov(R(1),R(0));break;
  case "/":case "%":{
   // div src,r0: r0/r1 dividend, src divisor, quot r0 rem r1
   g.mov(R(0),R(2)); // divisor
   g.mov(R(1),R(3)); // dividend, low word
   if(ct.unsigned)g.clr(R(0));
   else{g.mov(R(1),R(0));
    a.raw(0o072000|(0<<6)|0o27,"ash\t$-15,r0");a.raw(65521);}
   g.mov(R(3),R(1));
   a.raw(0o071000|(0<<6)|0o02,"div\tr2,r0");
   if(op==="%")g.mov(R(1),R(0));
   break;}
  case "<<":case ">>":
   g.mov(R(0),R(2));
   if(op===">>"){a.ins1("neg",0o005400,R(2));}
   g.mov(R(1),R(0));
   a.raw(0o072000|(0<<6)|0o02,"ash\tr2,r0");
   break;
  case "&":
   a.ins1("com",0o005100,R(0));
   a.ins2("bic",0o040000,R(0),R(1));
   g.mov(R(1),R(0));break;
  case "|":a.ins2("bis",0o050000,R(1),R(0));break;
  case "^":a.raw(0o074000|(1<<6)|0o00,"xor\tr1,r0");break;
  default:throw ccErr(node.file,node.line,"bad operation");
 }
 return ct;
}
function ccCmpResult(g,op,unsigned){
 var a=g.a;
 var table=unsigned?
  {"==":["beq",0o001400],"!=":["bne",0o001000],
   "<":["blo",0o103400],"<=":["blos",0o101400],
   ">":["bhi",0o101000],">=":["bhis",0o103000]}:
  {"==":["beq",0o001400],"!=":["bne",0o001000],
   "<":["blt",0o002400],"<=":["ble",0o003400],
   ">":["bgt",0o003000],">=":["bge",0o002000]};
 var trueL=g.label(),endL=g.label();
 a.branch(table[op][0],table[op][1],trueL);
 g.clr(R(0));a.branch("br",0o000400,endL);
 a.label(trueL);g.mov(IMM(1),R(0));a.label(endL);
 return{base:"int",ptr:0};
}
function ccAssign(g,node){
 var a=g.a;
 var info=ccAddr(g,node.l);
 g.mov(R(0),DEC(6)); // address
 if(node.op==="="){
  var rt=ccExpr(g,node.r);
  g.convert(rt,info.type);
 }else{
  // load old, combine with right
  g.mov(IND(6),R(0));
  g.load(info.type);
  var lt=ccPromote(info.type);
  var fake={k:"binary",op:node.op.slice(0,-1),
   l:node.l,r:node.r,line:node.line,file:node.file};
  if(info.type.ptr&&(node.op==="+="||node.op==="-=")){
   g.pushAcc(lt);
   ccExpr(g,node.r);
   var scale=ccLayout(g.prog,ccElem(info.type),[]);
   if(scale>1){g.mov(R(0),R(1));g.mov(IMM(scale),R(0));
    a.raw(0o070000|(1<<6)|0o00,"mul\tr0,r1");}
   else g.mov(R(0),R(1));
   g.mov(AUTO(6),R(0));
   if(node.op==="+=")g.add(R(1),R(0));else g.sub(R(1),R(0));
  }else{
   var ct=ccCommon(lt,ccTypeOf(g,node.r));
   g.convert(lt,ct);g.pushAcc(ct);
   var rt2=ccExpr(g,node.r);g.convert(rt2,ct);
   g.popSecond(ct);
   ccCombine(g,fake.op,ct,fake);
   g.convert(ct,info.type);
  }
 }
 if(ccCat(info.type)==="long")g.mov(AUTO(6),R(2));
 else g.mov(AUTO(6),R(1));
 g.store(info.type);
 // the value of the assignment, promoted
 if(info.type.base==="char"&&!info.type.ptr){
  g.movb(R(0),R(0));
  if(info.type.unsigned)
   a.ins2("bic",0o040000,IMM(0o177400),R(0));
  }
 return ccPromote(info.type);
}
function ccCallGen(g,node){
 var a=g.a,prog=g.prog;
 var name=node.callee.k==="id"?node.callee.name:null;
 var sig=null,ret={base:"int",ptr:0};
 if(name&&prog.funcs[name]){
  var f=prog.funcs[name];
  ret=ccT(f.retType);
  sig={args:f.params.map(function(p){
   return p.dims&&p.dims.length?ccPtrTo(p.type):ccT(p.type);}),
   varargs:false};
 }else if(name&&CC_SIG[name]){
  sig=CC_SIG[name];ret=ccT(sig.ret);
  g.needLibc[name]=1;
 }else if(name&&prog.protos[name]){
  ret=ccT(prog.protos[name].type);
 }
 // arguments right to left, each pushed whole
 var total=0;
 for(var i=node.args.length-1;i>=0;i--){
  var arg=node.args[i];
  var at=ccTypeOf(g,arg);
  var want=sig&&sig.args[i]?ccT(sig.args[i]):ccPromote(at);
  var got=ccExpr(g,arg);
  g.convert(got,want);
  g.pushAcc(want);
  total+=ccCat(want)==="double"?8:
   ccCat(want)==="long"?4:
   ccCat(want)==="struct"?
    Math.ceil(ccLayout(prog,want,[])/2)*2:2;
 }
 if(name&&(prog.funcs[name]||CC_SIG[name]||prog.protos[name])){
  a.jsr(REL("_"+name));
 }else{
  // function pointer: it was under the arguments, so it had
  // to be saved before them. evaluate it into a data cell
  // is wrong for recursion; use the stack below the args by
  // shifting: simpler, callee first was not done, so take
  // the address now and call through r0 -- args are safe
  // on the stack and r0 is free.
  ccExpr(g,node.callee);
  a.jsr(IND(0));
 }
 if(total)g.add(IMM(total),SP);
 // a struct return leaves r0 pointing at the callee
 // return buffer; the caller copies it before the next call
 return ccPromote(ret);
}
// statements. locals are laid out once per function, every
// declaration its own slot, so blocks never alias.
function ccCollectLocals(g,node,slots){
 if(!node||typeof node!=="object")return;
 if(node.k==="decl"){
  node.decls.forEach(function(d){
   if(!d.name||(d.isFunc&&!d.type.ptr))return;
   if(d.type.storage==="static"){
    var sym="Lstatic"+(++g.labelN);
    var dims=d.dims||[];
    if(d.init&&d.init.k==="str"&&dims.length&&!dims[0])
     dims=[d.init.v.length+1];
    if(d.init&&d.init.k==="initlist"&&dims.length&&!dims[0])
     dims=[d.init.items.length];
    g.allocData(sym,d.type,dims,d.init,false);
    d.staticSym=sym;d.dims=dims;
    return;}
   var dims2=d.dims||[];
   if(d.init&&d.init.k==="str"&&dims2.length&&!dims2[0])
    dims2=[d.init.v.length+1];
   if(d.init&&d.init.k==="initlist"&&dims2.length&&!dims2[0])
    dims2=[d.init.items.length];
   d.dims=dims2;
   var size=Math.ceil(ccLayout(g.prog,d.type,dims2)/2)*2;
   g.localSize+=size;
   d.slot=-g.localSize;
  });}
 Object.keys(node).forEach(function(k){
  var v=node[k];
  if(Array.isArray(v))v.forEach(function(x){
   ccCollectLocals(g,x,slots);});
  else if(v&&typeof v==="object"&&v.k)
   ccCollectLocals(g,v,slots);});
}
function ccZeroLocal(g,off,size){
 var a=g.a;
 for(var i=0;i<size;i+=2)
  a.ins1("clr",0o005000,IDX(off+i,5));
}
function ccInitLocal(g,d){
 var a=g.a;
 if(d.staticSym)return; // data already holds it
 var size=Math.ceil(ccLayout(g.prog,d.type,d.dims)/2)*2;
 ccZeroLocal(g,d.slot,size);
 if(!d.init)return;
 var fakeId={k:"id",name:d.name};
 if(d.dims.length){
  if(d.init.k==="str"){
   // copy the literal bytes in
   var sym=g.stringSym(d.init.v);
   g.mov(IMM(0),R(2));
   a.reloc.push({off:(a.words.length-1)*2,sym:sym,pcrel:false});
   a.lines[a.lines.length-1]="\tmov\t$"+sym+",r2";
   g.mov(R(5),R(3));
   if(d.slot>0)g.add(IMM(d.slot),R(3));
   else g.sub(IMM(-d.slot),R(3));
   var n=Math.min(d.dims[0],d.init.v.length+1);
   for(var i=0;i<n;i++)a.ins2("movb",0o110000,AUTO(2),AUTO(3));
   return;}
  if(d.init.k==="initlist"){
   d.init.items.forEach(function(item,i){
    var elem={k:"index",base:fakeId,
     index:{k:"num",v:i}};
    if(d.dims.length>1&&item.k==="initlist"){
     item.items.forEach(function(sub,j){
      ccAssign(g,{k:"assign",op:"=",
       l:{k:"index",base:elem,index:{k:"num",v:j}},r:sub});});
    }else ccAssign(g,{k:"assign",op:"=",l:elem,r:item});
   });
   return;}
  return;}
 if(d.type.base==="struct"&&!d.type.ptr&&
    d.init.k==="initlist"){
  var def=ccStructDef(g.prog,d.type);
  d.init.items.forEach(function(item,i){
   var f=def.fields[i];if(!f)return;
   ccAssign(g,{k:"assign",op:"=",
    l:{k:"member",base:fakeId,name:f.name,arrow:false},
    r:item});});
  return;}
 ccAssign(g,{k:"assign",op:"=",l:fakeId,
  r:d.init.k==="initlist"?d.init.items[0]:d.init});
}
function ccStmt(g,node){
 var a=g.a;
 switch(node.k){
  case "empty":case "case":case "default":return;
  case "block":{
   g.pushScope();
   node.stmts.forEach(function(s){ccStmt(g,s);});
   g.popScope();return;}
  case "decl":{
   node.decls.forEach(function(d){
    if(!d.name||(d.isFunc&&!d.type.ptr))return;
    g.scopes[g.scopes.length-1][d.name]={
     off:d.slot,type:ccT(d.type),dims:d.dims||[],
     staticSym:d.staticSym};
    ccInitLocal(g,d);});
   return;}
  case "expr":ccExpr(g,node.expr);return;
  case "if":{
   var elseL=g.label(),endL=g.label();
   ccCondJump(g,node.cond,node.els?elseL:endL,false);
   ccStmt(g,node.then);
   if(node.els){
    a.branch("br",0o000400,endL);
    a.label(elseL);ccStmt(g,node.els);}
   a.label(endL);return;}
  case "while":{
   var top=g.label(),end=g.label();
   a.label(top);
   ccCondJump(g,node.cond,end,false);
   g.breaks.push(end);g.continues.push(top);
   ccStmt(g,node.body);
   g.breaks.pop();g.continues.pop();
   a.branch("br",0o000400,top);
   a.label(end);return;}
  case "do":{
   var top2=g.label(),cont=g.label(),end2=g.label();
   a.label(top2);
   g.breaks.push(end2);g.continues.push(cont);
   ccStmt(g,node.body);
   g.breaks.pop();g.continues.pop();
   a.label(cont);
   ccCondJump(g,node.cond,top2,true);
   a.label(end2);return;}
  case "for":{
   g.pushScope();
   if(node.init)ccStmt(g,node.init);
   var top3=g.label(),cont3=g.label(),end3=g.label();
   a.label(top3);
   if(node.cond)ccCondJump(g,node.cond,end3,false);
   g.breaks.push(end3);g.continues.push(cont3);
   ccStmt(g,node.body);
   g.breaks.pop();g.continues.pop();
   a.label(cont3);
   if(node.step)ccExpr(g,node.step);
   a.branch("br",0o000400,top3);
   a.label(end3);
   g.popScope();return;}
  case "switch":{
   var t=ccExpr(g,node.cond);
   g.mov(R(0),DEC(6));
   var stmts=node.body.k==="block"?node.body.stmts:[node.body];
   var end4=g.label(),defL=null,cases=[];
   stmts.forEach(function(s){
    if(s.k==="case"){
     var lab=g.label();s.genLabel=lab;
     cases.push([ccConstEval(s.value,g.prog),lab]);}
    if(s.k==="default"){defL=g.label();s.genLabel=defL;}});
   cases.forEach(function(c){
    g.cmp(IMM(c[0]&65535),IND(6));
    a.branch("beq",0o001400,c[1]);});
   a.branch("br",0o000400,defL||end4);
   g.pushScope();
   g.breaks.push(end4);
   stmts.forEach(function(s){
    if(s.genLabel)a.label(s.genLabel);
    ccStmt(g,s);});
   g.breaks.pop();
   g.popScope();
   a.label(end4);
   g.add(IMM(2),SP);
   return;}
  case "break":
   if(g.breaks.length)
    a.branch("br",0o000400,g.breaks[g.breaks.length-1]);
   return;
  case "continue":
   if(g.continues.length)
    a.branch("br",0o000400,g.continues[g.continues.length-1]);
   return;
  case "return":{
   if(node.expr){
    var rt=ccExpr(g,node.expr);
    var want=ccT(g.func.retType);
    if(want.base==="struct"&&!want.ptr){
     // copy into this function's return buffer
     var sym="Lret"+g.func.name;
     if(!g.statics[sym]){
      g.allocData(sym,want,[],null,false);
      g.statics[sym]=1;}
     g.mov(R(0),R(2));
     g.mov(IMM(0),R(1));
     a.reloc.push({off:(a.words.length-1)*2,sym:sym,pcrel:false});
     a.lines[a.lines.length-1]="\tmov\t$"+sym+",r1";
     g.mov(R(1),R(3));
     var size=ccLayout(g.prog,want,[]);
     for(var i=0;i<size;i+=2)g.mov(AUTO(2),AUTO(3));
     g.mov(R(1),R(0));
    }else g.convert(rt,want);
   }
   a.branch("br",0o000400,g.retLabel);
   return;}
 }
}
function ccFunction(g,f){
 var a=g.a;
 g.func=f;g.localSize=0;g.scopes=[{}];
 ccCollectLocals(g,f.body);
 a.sym("_"+f.name,"T",a.here());
 a.lines.push("\t.globl\t_"+f.name);
 a.label("_"+f.name);
 g.mov(R(5),DEC(6));
 g.mov(SP,R(5));
 if(g.localSize)g.sub(IMM(g.localSize),SP);
 // parameters sit above the return address
 var off=4;
 f.params.forEach(function(p){
  if(!p.name)return;
  var type=p.dims&&p.dims.length?ccPtrTo(p.type):ccT(p.type);
  g.scopes[0][p.name]={off:off,type:type,dims:[]};
  off+=ccCat(type)==="double"?8:ccCat(type)==="long"?4:
   ccCat(type)==="struct"?
    Math.ceil(ccLayout(g.prog,type,[])/2)*2:2;
 });
 g.retLabel=g.label("ret");
 ccStmt(g,f.body);
 a.label(g.retLabel);
 g.mov(R(5),SP);
 g.mov(AUTO(6),R(5));
 a.rts();
 g.func=null;
}
function ccCompileObject(prog){
 var g=ccGen(prog);
 prog.globals.forEach(function(d){
  g.globals[d.name]={type:ccT(d.type),dims:d.dims||[]};});
 prog.globals.forEach(function(d){
  var info=g.allocData("_"+d.name,d.type,d.dims,d.init,true);
  g.globals[d.name]=info;});
 Object.keys(prog.funcs).forEach(function(name){
  ccFunction(g,prog.funcs[name]);});
 g.emitStrings();
 var obj=g.a.finish();
 // undefined names the linker must find
 var defined={};
 obj.syms.forEach(function(s){defined[s.name]=1;});
 var undef={};
 obj.treloc.concat(obj.dreloc).forEach(function(r){
  if(!defined[r.sym])undef[r.sym]=1;});
 Object.keys(undef).forEach(function(n){
  obj.syms.push({name:n,type:"U",value:0});});
 obj.needLibc=g.needLibc;
 return obj;
}
function ccAsm(prog,srcName){
 var obj=ccCompileObject(prog);
 return "/ "+srcName+"\n"+obj.asm;
}
// ---- libc, written in C and compiled by cc itself, the
// way it should be. only the trap stubs and crt0 are asm.
var CC_LIBC=[
"int errno;",
"int stdin=0; int stdout=1; int stderr=2;",
"char *environ;",
"static char _obuf[512]; static int _olen;",
"static int _outfd; static char *_outstr; static int _outpos;",
"static int _unget; static int _seed=1;",
"int write(); int read(); int brk();",
"static _flush(){ if(_olen){ write(_outfd,_obuf,_olen); _olen=0; } }",
"static _putc(c) int c; {",
" if(_outstr){ _outstr[_outpos++]=c; return c; }",
" _obuf[_olen++]=c; if(_olen>=512||c=='\\n')_flush(); return c; }",
"static _puts2(s) char *s; { int n; n=0;",
" while(*s){ _putc(*s++); n++; } return n; }",
"static _pad(n,c) int n; int c; { while(n-->0)_putc(c); }",
"static _num(v,base,uns,upper) long v; int base; int uns; int upper; {",
" char buf[34]; int i; unsigned long u; int neg;",
" neg=0; if(!uns&&v<0){ neg=1; u=-v; } else u=v;",
" i=0; if(u==0)buf[i++]='0';",
" while(u){ int d; d=u%base; u=u/base;",
"  buf[i++]=d<10?'0'+d:(upper?'A':'a')+d-10; }",
" if(neg)buf[i++]='-';",
" { int n; n=i; while(i>0)_putc(buf[--i]); return n; } }",
"static _fnum(v,prec,conv) double v; int prec; int conv; {",
" int n; n=0;",
" if(v<0){ _putc('-'); n++; v=-v; }",
" if(conv=='e'||conv=='E'){ int e; e=0;",
"  if(v!=0){ while(v>=10){ v=v/10; e++; }",
"   while(v<1){ v=v*10; e--; } }",
"  n+=_fnum(v,prec,'f');",
"  _putc(conv); n++;",
"  if(e<0){ _putc('-'); e=-e; } else _putc('+'); n++;",
"  _putc('0'+e/10); _putc('0'+e%10); return n+2; }",
" if(conv=='g'||conv=='G'){",
"  if(v!=0&&(v>=1000000||v<0.0001))",
"   return n+_fnum(v,prec>0?prec-1:5,conv=='g'?'e':'E');",
"  { char buf[64]; int i; int p;",
"    p=prec>0?prec:6;",
"    /* print fixed, then trim in place is hard; use prec */",
"    return n+_fnum(v,p,'f'); } }",
" { long ip; double frac; int i;",
"   ip=v; frac=v-ip;",
"   if(prec>0){ double add; add=0.5;",
"    for(i=0;i<prec;i++)add=add/10;",
"    frac=frac+add;",
"    if(frac>=1){ ip++; frac=frac-1; } }",
"   else if(frac>=0.5)ip++;",
"   n+=_num(ip,10,0,0);",
"   if(prec>0){ _putc('.'); n++;",
"    for(i=0;i<prec;i++){ int d; frac=frac*10; d=frac;",
"     if(d>9)d=9; _putc('0'+d); n++; frac=frac-d; } }",
"   return n; } }",
"static _doprint(fmt,ap) char *fmt; int *ap; {",
" int n; n=0;",
" while(*fmt){",
"  if(*fmt!='%'){ _putc(*fmt++); n++; continue; }",
"  fmt++;",
"  if(*fmt=='%'){ _putc('%'); n++; fmt++; continue; }",
"  { int left; int zero; int plus; int space; int alt;",
"    int width; int prec; int lng; int conv;",
"    left=zero=plus=space=alt=0; width=0; prec=-1; lng=0;",
"    while(*fmt=='-'||*fmt=='+'||*fmt==' '||*fmt=='0'||*fmt=='#'){",
"     if(*fmt=='-')left=1; if(*fmt=='0')zero=1;",
"     if(*fmt=='+')plus=1; if(*fmt==' ')space=1;",
"     if(*fmt=='#')alt=1; fmt++; }",
"    if(*fmt=='*'){ width=*ap++; fmt++;",
"     if(width<0){ left=1; width=-width; } }",
"    else while(*fmt>='0'&&*fmt<='9')",
"     width=width*10+*fmt++-'0';",
"    if(*fmt=='.'){ fmt++; prec=0;",
"     if(*fmt=='*'){ prec=*ap++; fmt++; }",
"     else while(*fmt>='0'&&*fmt<='9')",
"      prec=prec*10+*fmt++-'0'; }",
"    while(*fmt=='h'||*fmt=='l'){ if(*fmt=='l')lng=1; fmt++; }",
"    conv=*fmt++;",
"    if(conv=='s'){ char *s; int len; int i;",
"     s=(char*)*ap++; if(!s)s=\"(null)\";",
"     len=0; while(s[len]&&(prec<0||len<prec))len++;",
"     if(!left)_pad(width-len,' ');",
"     for(i=0;i<len;i++)_putc(s[i]);",
"     if(left)_pad(width-len,' ');",
"     n+=width>len?width:len; continue; }",
"    if(conv=='c'){ int c; c=*ap++;",
"     if(!left)_pad(width-1,' ');",
"     _putc(c); if(left)_pad(width-1,' ');",
"     n+=width>1?width:1; continue; }",
"    if(conv=='f'||conv=='F'||conv=='e'||conv=='E'||",
"       conv=='g'||conv=='G'){ double d; int *dp; int i;",
"     dp=(int*)&d;",
"     for(i=0;i<4;i++)dp[i]=ap[i];",
"     ap+=4;",
"     /* width for floats: print, no padding bookkeeping */",
"     n+=_fnum(d,prec<0?6:prec,conv); continue; }",
"    if(conv=='d'||conv=='i'||conv=='u'||conv=='o'||",
"       conv=='x'||conv=='X'||conv=='p'){",
"     long v; int base; int uns;",
"     if(lng){ int hi; int lo; hi=*ap++; lo=*ap++;",
"      v=((long)hi<<16)|(lo&65535); }",
"     else if(conv=='u'||conv=='o'||conv=='x'||conv=='X'||conv=='p')",
"      v=*ap++&65535;",
"     else v=*ap++;",
"     base=conv=='o'?8:(conv=='x'||conv=='X'||conv=='p')?16:10;",
"     uns=conv!='d'&&conv!='i';",
"     { char tmp[40]; int savefd; char *savestr; int savepos;",
"       int len; int i;",
"       savefd=_outfd; savestr=_outstr; savepos=_outpos;",
"       _outstr=tmp; _outpos=0;",
"       if(alt&&conv=='o'&&v)_putc('0');",
"       if(alt&&(conv=='x'||conv=='X')&&v){",
"        _putc('0'); _putc(conv); }",
"       if(!uns&&v>=0&&plus)_putc('+');",
"       else if(!uns&&v>=0&&space)_putc(' ');",
"       _num(v,base,uns,conv=='X');",
"       len=_outpos;",
"       _outfd=savefd; _outstr=savestr; _outpos=savepos;",
"       if(!left&&!zero)_pad(width-len,' ');",
"       if(!left&&zero){",
"        i=0;",
"        if(tmp[0]=='-'||tmp[0]=='+'||tmp[0]==' '){",
"         _putc(tmp[0]); i=1; }",
"        _pad(width-len,'0');",
"        for(;i<len;i++)_putc(tmp[i]);",
"       }else for(i=0;i<len;i++)_putc(tmp[i]);",
"       if(left)_pad(width-len,' ');",
"       n+=width>len?width:len; }",
"     continue; }",
"    _putc('%'); _putc(conv); n+=2;",
"  }",
" }",
" return n; }",
"printf(fmt) char *fmt; { int n;",
" _outfd=1; _outstr=0; _olen=0;",
" n=_doprint(fmt,(int*)&fmt+1); _flush(); return n; }",
"fprintf(fd,fmt) int fd; char *fmt; { int n;",
" _outfd=fd; _outstr=0; _olen=0;",
" n=_doprint(fmt,(int*)&fmt+1); _flush(); return n; }",
"sprintf(s,fmt) char *s; char *fmt; { int n;",
" _outstr=s; _outpos=0;",
" n=_doprint(fmt,(int*)&fmt+1);",
" s[_outpos]=0; _outstr=0; return n; }",
"puts(s) char *s; { _outfd=1; _outstr=0; _olen=0;",
" _puts2(s); _putc('\\n'); _flush(); return 0; }",
"putchar(c) int c; { _outfd=1; _outstr=0; _olen=0;",
" _putc(c); _flush(); return c; }",
"getchar(){ char c; if(_unget){ int u; u=_unget; _unget=0;",
"  return u; }",
" if(read(0,&c,1)<=0)return -1; return c&255; }",
"static _ungetc(c) int c; { _unget=c; }",
"gets(s) char *s; { int c; int i; i=0;",
" while((c=getchar())>=0&&c!='\\n')s[i++]=c;",
" if(i==0&&c<0)return 0; s[i]=0; return s; }",
"fgets(s,n,fd) char *s; int n; int fd; { int c; int i; i=0;",
" while(i<n-1&&(c=getchar())>=0){ s[i++]=c;",
"  if(c=='\\n')break; }",
" if(i==0)return 0; s[i]=0; return s; }",
"scanf(fmt) char *fmt; { int *ap; int count; int c;",
" ap=(int*)&fmt+1; count=0;",
" while(*fmt){",
"  if(*fmt==' '||*fmt=='\\t'||*fmt=='\\n'){ fmt++;",
"   while((c=getchar())==' '||c=='\\t'||c=='\\n');",
"   if(c>=0)_ungetc(c); continue; }",
"  if(*fmt!='%'){ c=getchar();",
"   if(c!=*fmt){ if(c>=0)_ungetc(c); return count; }",
"   fmt++; continue; }",
"  fmt++;",
"  if(*fmt=='%'){ c=getchar(); fmt++; continue; }",
"  { int lng; int conv; lng=0;",
"    while(*fmt>='0'&&*fmt<='9')fmt++;",
"    while(*fmt=='h'||*fmt=='l'){ if(*fmt=='l')lng=1; fmt++; }",
"    conv=*fmt++;",
"    if(conv=='c'){ char *p; c=getchar();",
"     if(c<0)return count?count:-1;",
"     p=(char*)*ap++; *p=c; count++; continue; }",
"    while((c=getchar())==' '||c=='\\t'||c=='\\n');",
"    if(c<0)return count?count:-1;",
"    if(conv=='s'){ char *p; int i; p=(char*)*ap++; i=0;",
"     while(c>=' '){ p[i++]=c; c=getchar(); }",
"     p[i]=0; if(c>=0)_ungetc(c); count++; continue; }",
"    { int neg; int base; long v; int any;",
"      neg=0; base=10; v=0; any=0;",
"      if(c=='-'||c=='+'){ neg=c=='-'; c=getchar(); }",
"      if(conv=='x'||conv=='X'){ base=16;",
"       if(c=='0'){ c=getchar();",
"        if(c=='x'||c=='X')c=getchar(); } }",
"      if(conv=='o')base=8;",
"      if(conv=='f'||conv=='e'||conv=='g'){",
"       char buf[64]; int i; double d;",
"       i=0; if(neg)buf[i++]='-';",
"       while((c>='0'&&c<='9')||c=='.'||c=='e'||c=='E'||",
"             c=='+'||c=='-'){ buf[i++]=c; c=getchar(); }",
"       buf[i]=0; if(c>=0)_ungetc(c);",
"       d=atof(buf);",
"       if(lng){ double *p; p=(double*)*ap++; *p=d; }",
"       else{ float *p; p=(float*)*ap++; *p=d; }",
"       count++; continue; }",
"      while(1){ int d;",
"       if(c>='0'&&c<='9')d=c-'0';",
"       else if(c>='a'&&c<='f')d=c-'a'+10;",
"       else if(c>='A'&&c<='F')d=c-'A'+10;",
"       else break;",
"       if(d>=base)break;",
"       v=v*base+d; any=1; c=getchar(); }",
"      if(c>=0)_ungetc(c);",
"      if(!any)return count;",
"      if(neg)v=-v;",
"      if(lng){ long *p; p=(long*)*ap++; *p=v; }",
"      else{ int *p; p=(int*)*ap++; *p=v; }",
"      count++; }",
"  }",
" }",
" return count; }",
"atoi(s) char *s; { int neg; int v; neg=0; v=0;",
" while(*s==' '||*s=='\\t')s++;",
" if(*s=='-'||*s=='+'){ neg=*s=='-'; s++; }",
" while(*s>='0'&&*s<='9')v=v*10+*s++-'0';",
" return neg?-v:v; }",
"atol(s) char *s; { int neg; long v; neg=0; v=0;",
" while(*s==' '||*s=='\\t')s++;",
" if(*s=='-'||*s=='+'){ neg=*s=='-'; s++; }",
" while(*s>='0'&&*s<='9')v=v*10+*s++-'0';",
" return neg?-v:v; }",
"atof(s) char *s; { int neg; double v; double f;",
" neg=0; v=0; f=0.1;",
" while(*s==' '||*s=='\\t')s++;",
" if(*s=='-'||*s=='+'){ neg=*s=='-'; s++; }",
" while(*s>='0'&&*s<='9')v=v*10+*s++-'0';",
" if(*s=='.'){ s++;",
"  while(*s>='0'&&*s<='9'){ v=v+(*s++-'0')*f; f=f/10; } }",
" if(*s=='e'||*s=='E'){ int e; int en; s++; e=0; en=0;",
"  if(*s=='-'||*s=='+'){ en=*s=='-'; s++; }",
"  while(*s>='0'&&*s<='9')e=e*10+*s++-'0';",
"  while(e-->0)v=en?v/10:v*10; }",
" return neg?-v:v; }",
"abs(x) int x; { return x<0?-x:x; }",
"labs(x) long x; { return x<0?-x:x; }",
"strlen(s) char *s; { int n; n=0; while(s[n])n++; return n; }",
"strcpy(d,s) char *d; char *s; { char *r; r=d;",
" while(*d++=*s++); return r; }",
"strncpy(d,s,n) char *d; char *s; int n; { char *r; r=d;",
" while(n>0&&*s){ *d++=*s++; n--; }",
" while(n-->0)*d++=0; return r; }",
"strcat(d,s) char *d; char *s; { char *r; r=d;",
" while(*d)d++; while(*d++=*s++); return r; }",
"strcmp(a,b) char *a; char *b; {",
" while(*a&&*a==*b){ a++; b++; }",
" return (*a&255)-(*b&255); }",
"strncmp(a,b,n) char *a; char *b; int n; {",
" while(n>0&&*a&&*a==*b){ a++; b++; n--; }",
" if(n==0)return 0; return (*a&255)-(*b&255); }",
"strchr(s,c) char *s; int c; {",
" while(*s){ if(*s==c)return s; s++; }",
" return c==0?s:0; }",
"strstr(a,b) char *a; char *b; { int i; int j;",
" if(!*b)return a;",
" for(i=0;a[i];i++){",
"  for(j=0;b[j]&&a[i+j]==b[j];j++);",
"  if(!b[j])return a+i; }",
" return 0; }",
"static char *_brkcur;",
"extern int _end;",
"sbrk(n) int n; { char *old;",
" if(!_brkcur)_brkcur=(char*)&_end;",
" old=_brkcur;",
" if(brk(_brkcur+n)<0)return -1;",
" _brkcur+=n; return old; }",
"static int *_freelist;",
"malloc(n) int n; { int *p; int *prev; int want;",
" if(n<=0)n=2;",
" want=(n+5)/2*2;",
" prev=0; p=_freelist;",
" while(p){",
"  if(p[0]>=want){",
"   if(p[0]>=want+8){ int *rest;",
"    rest=(int*)((char*)p+want+4);",
"    rest[0]=p[0]-want-4; rest[1]=p[1];",
"    if(prev)prev[1]=(int)rest; else _freelist=rest;",
"    p[0]=want;",
"   }else{",
"    if(prev)prev[1]=p[1]; else _freelist=(int*)p[1]; }",
"   return (char*)p+4; }",
"  prev=p; p=(int*)p[1]; }",
" p=(int*)sbrk(want+4);",
" if(p==(int*)-1)return 0;",
" p[0]=want; return (char*)p+4; }",
"free(p) char *p; { int *b;",
" if(!p)return;",
" b=(int*)(p-4); b[1]=(int)_freelist; _freelist=b; }",
"calloc(n,m) int n; int m; { char *p; int i; int total;",
" total=n*m; p=malloc(total);",
" if(p)for(i=0;i<total;i++)p[i]=0;",
" return p; }",
"realloc(p,n) char *p; int n; { char *q; int i; int old;",
" if(!p)return malloc(n);",
" q=malloc(n); if(!q)return 0;",
" old=((int*)(p-4))[0];",
" for(i=0;i<n&&i<old;i++)q[i]=p[i];",
" free(p); return q; }",
"srand(x) int x; { _seed=x; }",
"rand(){ _seed=_seed*1103515245+12345;",
" return (_seed>>16)&32767; }",
"isalpha(c) int c; { return (c>='a'&&c<='z')||(c>='A'&&c<='Z'); }",
"isdigit(c) int c; { return c>='0'&&c<='9'; }",
"isspace(c) int c; { return c==' '||c=='\\t'||c=='\\n'||c=='\\r'; }",
"isupper(c) int c; { return c>='A'&&c<='Z'; }",
"islower(c) int c; { return c>='a'&&c<='z'; }",
"toupper(c) int c; { return islower(c)?c-32:c; }",
"tolower(c) int c; { return isupper(c)?c+32:c; }",
"perror(s) char *s; { _outfd=2; _outstr=0; _olen=0;",
" if(s&&*s){ _puts2(s); _puts2(\": \"); }",
" _puts2(\"error\"); _putc('\\n'); _flush(); }",
"isatty(fd) int fd; { return ioctl(fd,0,0)>=0; }",
"sleep(n) int n; { alarm(n); pause(); return 0; }",
"/* long helpers, called with ordinary arguments.",
"   built from words, so they never call themselves */",
"__lmul(a,b) long a; long b; {",
" int *pa; int *pb; int *pr; long r; int i; int j;",
" unsigned int carry;",
" pa=(int*)&a; pb=(int*)&b; pr=(int*)&r;",
" pr[0]=0; pr[1]=0;",
" /* byte at a time: products fit in a word */",
" { char *ca; char *cb; char *cr; int off[4];",
"   ca=(char*)&a; cb=(char*)&b; cr=(char*)&r;",
"   /* high word first, little endian words: the least",
"      significant byte sits at offset 2 */",
"   off[0]=2; off[1]=3; off[2]=0; off[3]=1;",
"   for(i=0;i<4;i++)cr[i]=0;",
"   for(i=0;i<4;i++)for(j=0;j<4-i;j++){",
"    int ai; int bj; int k; int t;",
"    ai=ca[off[i]]&255; bj=cb[off[j]]&255;",
"    if(!ai||!bj)continue;",
"    t=ai*bj; k=i+j;",
"    while(t&&k<4){ int cur;",
"     cur=(cr[off[k]]&255)+(t&255);",
"     cr[off[k]]=cur&255; t=(t>>8)+(cur>>8); k++; } } }",
" return r; }",
"static unsigned long _ldivmod(a,b,rem) unsigned long a;",
" unsigned long b; int rem; {",
" unsigned long q; unsigned long r; int i; int *pa;",
" q=0; r=0; pa=(int*)&a;",
" for(i=31;i>=0;i--){ int bit;",
"  bit=i>=16?(pa[0]>>(i-16))&1:(pa[1]>>i)&1;",
"  r=r+r+bit;",
"  if(r>=b){ int *pq; r=r-b;",
"   pq=(int*)&q;",
"   if(i>=16)pq[0]=pq[0]|(1<<(i-16));",
"   else pq[1]=pq[1]|(1<<i); } }",
" return rem?r:q; }",
"__ldiv(a,b) long a; long b; {",
" unsigned long ua; unsigned long ub; long q;",
" if(b==0){ int z; z=0; return a/z; }",
" ua=a<0?-a:a; ub=b<0?-b:b;",
" q=_ldivmod(ua,ub,0);",
" return (a<0)!=(b<0)?-q:q; }",
"__lrem(a,b) long a; long b; {",
" unsigned long ua; unsigned long ub; long r;",
" if(b==0){ int z; z=0; return a/z; }",
" ua=a<0?-a:a; ub=b<0?-b:b;",
" r=_ldivmod(ua,ub,1);",
" return a<0?-r:r; }",
"__lshl(a,n) long a; int n; {",
" while(n-->0)a=a+a; return a; }",
"__lashr(a,n) long a; int n; { int i; int *p;",
" p=(int*)&a;",
" for(i=0;i<n;i++){ int hi; int lo; hi=p[0]; lo=p[1];",
"  p[1]=((hi&1)<<15)|((lo>>1)&32767);",
"  p[0]=(hi>>1)|(hi&32768); }",
" return a; }",
"__lshr(a,n) unsigned long a; int n; { int i; int *p;",
" p=(int*)&a;",
" for(i=0;i<n;i++){ int hi; int lo; hi=p[0]; lo=p[1];",
"  p[1]=((hi&1)<<15)|((lo>>1)&32767);",
"  p[0]=(hi>>1)&32767; }",
" return a; }",
"/* mathematics */",
"fabs(x) double x; { return x<0?-x:x; }",
"floor(x) double x; { long i; i=x;",
" return x<0&&x!=i?i-1:i; }",
"ceil(x) double x; { long i; i=x;",
" return x>0&&x!=i?i+1:i; }",
"fmod(x,y) double x; double y; { long q;",
" q=x/y; return x-q*y; }",
"sqrt(x) double x; { double g; int i;",
" if(x<=0)return 0;",
" g=x>1?x:1;",
" for(i=0;i<60;i++)g=(g+x/g)/2;",
" return g; }",
"exp(x) double x; { double s; double t; int i;",
" s=1; t=1;",
" for(i=1;i<40;i++){ t=t*x/i; s=s+t; }",
" return s; }",
"log(x) double x; { double s; double t; double y; int i;",
" int e; e=0;",
" if(x<=0)return 0;",
" while(x>2){ x=x/2; e++; }",
" while(x<0.5){ x=x*2; e--; }",
" y=(x-1)/(x+1); s=0; t=y;",
" for(i=1;i<40;i+=2){ s=s+t/i; t=t*y*y; }",
" return 2*s+e*0.693147180559945; }",
"log10(x) double x; { return log(x)/2.302585092994046; }",
"pow(x,y) double x; double y; { long n; double r; int i;",
" n=y;",
" if(y==n){ r=1;",
"  if(n>=0)for(i=0;i<n;i++)r=r*x;",
"  else for(i=0;i<-n;i++)r=r/x;",
"  return r; }",
" return exp(y*log(x)); }",
"static double _reduce(x) double x; {",
" while(x>3.141592653589793)x=x-6.283185307179586;",
" while(x<-3.141592653589793)x=x+6.283185307179586;",
" return x; }",
"sin(x) double x; { double s; double t; int i;",
" x=_reduce(x); s=x; t=x;",
" for(i=3;i<30;i+=2){ t=-t*x*x/((i-1)*i); s=s+t; }",
" return s; }",
"cos(x) double x; { double s; double t; int i;",
" x=_reduce(x); s=1; t=1;",
" for(i=2;i<30;i+=2){ t=-t*x*x/((i-1)*i); s=s+t; }",
" return s; }",
"tan(x) double x; { return sin(x)/cos(x); }",
"atan(x) double x; { double s; double t; int i; int inv;",
" inv=0;",
" if(x>1){ x=1/x; inv=1; }",
" if(x<-1){ x=1/x; inv=-1; }",
" s=x; t=x;",
" for(i=3;i<60;i+=2){ t=-t*x*x; s=s+t/i; }",
" if(inv==1)return 1.570796326794897-s;",
" if(inv==-1)return -1.570796326794897-s;",
" return s; }",
"asin(x) double x; { return atan(x/sqrt(1-x*x)); }",
"acos(x) double x; { return 1.570796326794897-asin(x); }",
"sinh(x) double x; { return (exp(x)-exp(-x))/2; }",
"cosh(x) double x; { return (exp(x)+exp(-x))/2; }",
"tanh(x) double x; { double e; e=exp(2*x);",
" return (e-1)/(e+1); }"
].join("\n");
// trap stubs. r0 carries the first argument, the rest sit
// inline after the trap, reached through sys 0 and a block
// in data. carry set means error, errno in r0.
var CC_STUBS=[
 // name, trap, inline args after r0
 ["exit",1,0],["fork",2,0],["read",3,2],["write",4,2],
 ["open",5,1],["close",6,0],["wait",7,0],["creat",8,1],
 ["link",9,1],["unlink",10,0],["exec",11,1],["chdir",12,0],
 ["time",13,0],["mknod",14,2],["chmod",15,1],["chown",16,2],
 ["brk",17,0],["stat",18,1],["lseek",19,3],["getpid",20,0],
 ["mount",21,2],["umount",22,0],["setuid",23,0],
 ["getuid",24,0],["stime",25,2],["ptrace",26,3],
 ["alarm",27,0],["fstat",28,1],["pause",29,0],
 ["utime",30,1],["stty",31,1],["gtty",32,1],
 ["access",33,1],["nice",34,0],["ftime",35,0],
 ["sync",36,0],["kill",37,1],["dup",41,0],["pipe",42,0],
 ["times",43,0],["profil",44,3],["setgid",46,0],
 ["getgid",47,0],["signal",48,1],["acct",51,0],
 ["phys",52,2],["lock",53,0],["ioctl",54,2],
 ["exece",59,2],["umask",60,0],["chroot",61,0]
];
function ccStubObject(){
 var a=pdpAsm();
 // crt0 first: it is the entry, text address zero.
 a.sym("_start","T",0);
 a.label("_start");
 a.raw(0o170011,"setd");
 a.raw(0o170012,"setl");
 // stack: argc, argv..., 0, envp..., 0, strings
 a.ins2("mov",0o010000,IND(6),R(0)); // argc
 a.ins2("mov",0o010000,SP,R(1));
 a.ins2("add",0o060000,IMM(2),R(1)); // argv
 a.ins2("mov",0o010000,R(1),R(2));
 a.ins2("mov",0o010000,R(0),R(3));
 a.ins1("asl",0o006300,R(3));
 a.ins2("add",0o060000,R(3),R(2));
 a.ins2("add",0o060000,IMM(2),R(2)); // envp
 a.ins2("mov",0o010000,R(2),REL("_environ"));
 a.ins2("mov",0o010000,R(2),DEC(6));
 a.ins2("mov",0o010000,R(1),DEC(6));
 a.ins2("mov",0o010000,R(0),DEC(6));
 a.jsr(REL("_main"));
 a.ins2("mov",0o010000,R(0),DEC(6));
 a.jsr(REL("_exit"));
 a.raw(0o104401,"sys\texit");
 CC_STUBS.forEach(function(st){
  var name=st[0],num=st[1],inline=st[2];
  var block="Lsys"+name;
  a.sym("_"+name,"T",a.here());
  a.lines.push("\t.globl\t_"+name);
  a.label("_"+name);
  a.ins2("mov",0o010000,R(5),DEC(6));
  a.ins2("mov",0o010000,SP,R(5));
  if(name==="wait"||name==="pipe"||name==="time"||
     name==="fork"||name==="getpid"){
   // no r0 argument, or a pointer the stub keeps
  }else{
   a.ins2("mov",0o010000,IDX(4,5),R(0));
  }
  for(var i=0;i<inline;i++){
   var argOff=6+i*2;
   if(name==="lseek"&&i===0){
    // long offset: high word inline first, then low.
    // the caller pushed high at 6(r5), low at 8(r5),
    // whence at 10(r5), which is the order wanted.
   }
   a.ins2("mov",0o010000,IDX(argOff,5),
    {mode:6,reg:7,ext:0,sym:block+"+"+(2+i*2),
     pcrel:true,s:block+"+"+(2+i*2)});
   // the extension word needs the block address patched
   a.reloc[a.reloc.length-1]=
    {off:(a.words.length-1)*2,sym:block,pcrel:true};
   a.words[a.words.length-1]=2+i*2;
  }
  a.raw(0o104400,"sys\tindir");
  var at=a.words.length;a.words.push(0);
  a.reloc.push({off:at*2,sym:block,pcrel:false});
  a.lines.push("\t.word\t"+block);
  var ok=a.here()+4; // bcc over the error path, roughly
  a.raw(0o103000,"bcc\t1f");
  var bccAt=a.words.length-1;
  a.ins2("mov",0o010000,R(0),REL("_errno"));
  a.ins2("mov",0o010000,IMM(65535),R(0));
  var doneAt=a.words.length;
  a.raw(0o000400,"br\t2f");
  var brAt=a.words.length-1;
  a.lines.push("1:");
  var oneAt=a.here();
  if(name==="wait"){
   a.ins1("tst",0o005700,IDX(4,5));
   a.raw(0o001400,"beq\t3f");
   var beqAt=a.words.length-1;
   a.ins2("mov",0o010000,R(1),IDXD(4,5));
   a.lines.push("3:");
   a.words[beqAt]|=((a.here()-(beqAt*2+2))/2)&255;
  }
  if(name==="pipe"){
   a.ins2("mov",0o010000,R(0),IDXD(4,5));
   a.ins2("mov",0o010000,R(1),R(2));
   a.ins2("mov",0o010000,IDX(4,5),R(0));
   a.ins2("mov",0o010000,R(2),IDX(2,0));
   a.ins1("clr",0o005000,R(0));
  }
  if(name==="fork"){
   a.ins1("tst",0o005700,R(1));
   a.raw(0o001400,"beq\t3f");
   var beq2=a.words.length-1;
   a.ins1("clr",0o005000,R(0)); // the child sees zero
   a.lines.push("3:");
   a.words[beq2]|=((a.here()-(beq2*2+2))/2)&255;
  }
  if(name==="time"){
   a.ins1("tst",0o005700,IDX(4,5));
   a.raw(0o001400,"beq\t3f");
   var beq3=a.words.length-1;
   a.ins2("mov",0o010000,R(1),IDXD(4,5));
   a.ins2("mov",0o010000,IDX(4,5),R(2));
   a.ins2("mov",0o010000,R(0),IDX(2,2));
   a.lines.push("3:");
   a.words[beq3]|=((a.here()-(beq3*2+2))/2)&255;
  }
  a.lines.push("2:");
  var twoAt=a.here();
  a.words[bccAt]|=((oneAt-(bccAt*2+2))/2)&255;
  a.words[brAt]|=((twoAt-(brAt*2+2))/2)&255;
  a.ins2("mov",0o010000,R(5),SP);
  a.ins2("mov",0o010000,AUTO(6),R(5));
  a.rts();
  // the indir block lives in data, filled in above
  a.dataAlign();
  var bat=a.data.length;
  a.sym(block,"d",bat);
  var trapWord=0o104400|num;
  a.data.push(trapWord&255,(trapWord>>8)&255);
  for(var j=0;j<inline;j++)a.data.push(0,0);
 });
 // abort is a bpt, the way it was
 a.sym("_abort","T",a.here());
 a.lines.push("\t.globl\t_abort");
 a.label("_abort");
 a.raw(0o000003,"bpt");
 a.rts();
 var obj=a.finish();
 var defined={};
 obj.syms.forEach(function(s){defined[s.name]=1;});
 var undef={};
 obj.treloc.concat(obj.dreloc).forEach(function(r){
  if(!defined[r.sym])undef[r.sym]=1;});
 Object.keys(undef).forEach(function(n){
  obj.syms.push({name:n,type:"U",value:0});});
 return obj;
}
var ccLibcCache=null;
function ccLibcObject(userProg,libs){
 var prog=ccParseProgram(
  [{name:"libc.c",text:CC_LIBC}],{});
 // the user's own definitions win over the library
 Object.keys(userProg.funcs).forEach(function(n){
  delete prog.funcs[n];});
 var userGlobals={};
 userProg.globals.forEach(function(d){userGlobals[d.name]=1;});
 prog.globals=prog.globals.filter(function(d){
  return !userGlobals[d.name];});
 return ccCompileObject(prog);
}
function ccLinkProgram(prog,libs,objects){
 var objs=[ccStubObject()].concat(objects);
 objs.push(ccLibcObject(prog,libs));
 var linked=ldLink(objs);
 return linked;
}
// ---- the cpu. user mode, split i/d, 64k each. text is
// read only, data is the image, the stack grows down from
// the top. traps go to the kernel below.
function pdpMachine(obj,argv,envp,stdin,ctx){
 var m={};
 m.text=new Uint8Array(65536);
 m.data=new Uint8Array(65536);
 m.text.set(obj.text.slice(0,65536));
 m.data.set(obj.data.slice(0,65536));
 m.brk=obj.data.length+(obj.bss||0);
 m.reg=new Uint16Array(8);
 m.psw=0o140000; // user mode
 m.ac=[0,0,0,0,0,0];
 m.fps=0o140; // double and long mode
 m.stdin=stdin||"";m.inPos=0;
 m.out="";m.err="";
 m.fds={0:{kind:"stdin"},1:{kind:"stdout"},2:{kind:"stderr"}};
 m.pid=ctx&&ctx.pid?ctx.pid:nextPid++;
 m.ppid=42;
 m.children={};
 m.signals={};
 m.alarmAt=0;
 m.steps=0;
 m.obj=obj;
 m.cmdName=argv[0];
 // stack: strings at the top, then envp, argv, argc
 var sp=65536;
 function pushStr(s){
  sp-=s.length+1;
  for(var i=0;i<s.length;i++)m.data[sp+i]=s.charCodeAt(i)&255;
  m.data[sp+s.length]=0;
  return sp;}
 var envAddrs=envp.map(pushStr);
 var argAddrs=argv.map(pushStr);
 sp&=~1;
 function pushWord(v){sp-=2;m.data[sp]=v&255;
  m.data[sp+1]=(v>>8)&255;}
 pushWord(0);
 for(var i=envAddrs.length-1;i>=0;i--)pushWord(envAddrs[i]);
 var envpAt=sp;
 pushWord(0);
 for(var j=argAddrs.length-1;j>=0;j--)pushWord(argAddrs[j]);
 pushWord(argv.length);
 m.reg[6]=sp;
 m.reg[7]=obj.entry||0;
 m.stackBase=sp;
 return m;
}
function pdpTrap(sig,msg){return{pdpSig:sig,msg:msg};}
function pdpRun(m){
 var R=m.reg;
 function rdI(addr){
  if(addr&1)throw pdpTrap(10,"Bus error");
  return m.text[addr]|(m.text[addr+1]<<8);}
 function rdD(addr){
  if(addr&1)throw pdpTrap(10,"Bus error");
  if(addr>=m.brk&&addr<m.stackBase-8192)
   throw pdpTrap(11,"Segmentation fault");
  return m.data[addr]|(m.data[addr+1]<<8);}
 function wrD(addr,v){
  if(addr&1)throw pdpTrap(10,"Bus error");
  if(addr>=m.brk&&addr<m.stackBase-8192)
   throw pdpTrap(11,"Segmentation fault");
  m.data[addr]=v&255;m.data[addr+1]=(v>>8)&255;}
 function rdB(addr){
  if(addr>=m.brk&&addr<m.stackBase-8192)
   throw pdpTrap(11,"Segmentation fault");
  return m.data[addr];}
 function wrB(addr,v){
  if(addr>=m.brk&&addr<m.stackBase-8192)
   throw pdpTrap(11,"Segmentation fault");
  m.data[addr]=v&255;}
 m.rdD=rdD;m.wrD=wrD;m.rdB=rdB;m.wrB=wrB;m.rdI=rdI;
 function setNZ(v,bits){
  var mask=bits===8?255:65535;
  v&=mask;
  m.psw&=~0o17;
  if(v&(bits===8?128:32768))m.psw|=8;
  if(!v)m.psw|=4;
  return v;}
 function setFlags(n,z,v,c){
  m.psw&=~0o17;
  if(n)m.psw|=8;if(z)m.psw|=4;if(v)m.psw|=2;if(c)m.psw|=1;}
 // operand address: returns {reg} or {addr}, advancing regs
 function ea(field,byte,size){
  var mode=(field>>3)&7,reg=field&7;
  var step=size||(byte?1:2);
  if(reg===6||reg===7)step=Math.max(step,2);
  switch(mode){
   case 0:return{reg:reg};
   case 1:return{addr:R[reg]};
   case 2:{
    var a2=R[reg];R[reg]=(R[reg]+step)&65535;
    return reg===7?{imm:a2,addr:a2,isText:true}:{addr:a2};}
   case 3:{
    var p=R[reg];R[reg]=(R[reg]+2)&65535;
    var target=reg===7?rdI(p):rdD(p);
    return{addr:target};}
   case 4:R[reg]=(R[reg]-step)&65535;return{addr:R[reg]};
   case 5:R[reg]=(R[reg]-2)&65535;
    return{addr:rdD(R[reg])};
   case 6:{
    var x=rdI(R[7]);R[7]=(R[7]+2)&65535;
    return{addr:(R[reg]+x)&65535};}
   case 7:{
    var x2=rdI(R[7]);R[7]=(R[7]+2)&65535;
    return{addr:rdD((R[reg]+x2)&65535)};}
  }
 }
 function getOp(e,byte){
  if(e.reg!==undefined){
   var v=R[e.reg];
   return byte?v&255:v;}
  if(e.isText)return byte?m.text[e.addr]:rdI(e.addr);
  return byte?rdB(e.addr):rdD(e.addr);}
 function putOp(e,v,byte){
  if(e.reg!==undefined){
   if(byte){
    // movb to a register sign extends, the pdp way
    R[e.reg]=v&128?0xff00|(v&255):v&255;
   }else R[e.reg]=v&65535;
   return;}
  if(byte)wrB(e.addr,v);else wrD(e.addr,v);}
 function branch(off){
  R[7]=(R[7]+((off&128?off-256:off)*2))&65535;}
 function cond(name){
  var n=!!(m.psw&8),z=!!(m.psw&4),v=!!(m.psw&2),c=!!(m.psw&1);
  switch(name){
   case "br":return true;case "bne":return !z;
   case "beq":return z;case "bge":return n===v;
   case "blt":return n!==v;case "bgt":return !z&&n===v;
   case "ble":return z||n!==v;case "bpl":return !n;
   case "bmi":return n;case "bhi":return !c&&!z;
   case "blos":return c||z;case "bvc":return !v;
   case "bvs":return v;case "bcc":return !c;
   case "bcs":return c;}
 }
 var BRANCHES={0o000400:"br",0o001000:"bne",0o001400:"beq",
  0o002000:"bge",0o002400:"blt",0o003000:"bgt",0o003400:"ble",
  0o100000:"bpl",0o100400:"bmi",0o101000:"bhi",0o101400:"blos",
  0o102000:"bvc",0o102400:"bvs",0o103000:"bcc",0o103400:"bcs"};
 while(true){
  if(++m.steps>60000000)
   throw pdpTrap(11,"Segmentation fault");
  if(m.stopPc&&R[7]===m.stopPc)throw{pdpReturn:1};
  var pc=R[7];
  var ir=rdI(pc);R[7]=(R[7]+2)&65535;
  m.lastPc=pc;
  // floating point, 17xxxx
  if((ir&0o170000)===0o170000){
   pdpFloat(m,ir,ea,getOp,putOp,setFlags);
   continue;}
  var top=ir&0o170000;
  if(top===0o010000||top===0o020000||top===0o030000||
     top===0o040000||top===0o050000||top===0o060000||
     top===0o110000||top===0o120000||top===0o130000||
     top===0o140000||top===0o150000||top===0o160000){
   var byte=top>=0o110000&&top<=0o150000;
   var src=ea((ir>>6)&63,byte);
   var dst=ea(ir&63,byte);
   var sv=getOp(src,byte),dv=getOp(dst,byte);
   var bits=byte?8:16,mask=byte?255:65535;
   var sign=byte?128:32768,res;
   switch(top){
    case 0o010000:case 0o110000: // mov
     putOp(dst,sv,byte);setNZ(sv,bits);m.psw&=~2;break;
    case 0o020000:case 0o120000: // cmp src-dst
     res=(sv-dv)&mask;
     setFlags(!!(res&sign),!res,
      !!(((sv^dv)&(sv^res))&sign),sv<dv);
     break;
    case 0o030000:case 0o130000: // bit
     res=sv&dv;setNZ(res,bits);m.psw&=~2;break;
    case 0o040000:case 0o140000: // bic
     res=dv&~sv;putOp(dst,res,byte);
     setNZ(res,bits);m.psw&=~2;break;
    case 0o050000:case 0o150000: // bis
     res=dv|sv;putOp(dst,res,byte);
     setNZ(res,bits);m.psw&=~2;break;
    case 0o060000: // add
     res=(dv+sv)&mask;putOp(dst,res,byte);
     setFlags(!!(res&sign),!res,
      !!((~(dv^sv)&(dv^res))&sign),dv+sv>mask);
     break;
    case 0o160000: // sub
     res=(dv-sv)&mask;putOp(dst,res,byte);
     setFlags(!!(res&sign),!res,
      !!(((dv^sv)&(dv^res))&sign),dv<sv);
     break;
   }
   continue;
  }
  if(BRANCHES[ir&0o177400]){
   if(cond(BRANCHES[ir&0o177400]))branch(ir&255);
   continue;}
  // eis and register ops
  var eis=ir&0o177000;
  if(eis===0o070000||eis===0o071000||eis===0o072000||
     eis===0o073000||eis===0o074000){
   var reg=(ir>>6)&7;
   var e2=ea(ir&63,false);
   var operand=getOp(e2,false);
   var s16=function(v){return v&32768?v-65536:v;};
   if(eis===0o070000){ // mul
    var prod=s16(R[reg])*s16(operand);
    R[reg]=(prod>>16)&65535;
    R[reg|1]=prod&65535;
    setFlags(prod<0,prod===0,
     prod>32767||prod<-32768,false);
   }else if(eis===0o071000){ // div
    var dividend=((R[reg]<<16)|(R[reg|1]&65535))|0;
    var divisor=s16(operand);
    if(!divisor)throw pdpTrap(8,"Floating exception");
    var q=Math.trunc(dividend/divisor);
    var rem=dividend-q*divisor;
    if(q>32767||q<-32768){
     setFlags(q<0,false,true,false);
    }else{
     R[reg]=q&65535;R[reg|1]=rem&65535;
     setFlags(q<0,q===0,false,false);}
   }else if(eis===0o072000){ // ash
    var shift=s16(operand)&63;
    if(shift&32)shift-=64;
    var val=s16(R[reg]),out2,carry=false;
    if(shift>=0){out2=(val<<shift)&65535;
     carry=shift>0&&!!((val<<(shift-1))&32768);}
    else{out2=(val>>-shift)&65535;
     carry=!!((val>>(-shift-1))&1);}
    R[reg]=out2;
    setFlags(!!(out2&32768),!out2,false,carry);
   }else if(eis===0o073000){ // ashc
    var shift2=s16(operand)&63;
    if(shift2&32)shift2-=64;
    var pair=((R[reg]<<16)|(R[reg|1]&65535))|0;
    var out3=shift2>=0?pair<<shift2:pair>>-shift2;
    R[reg]=(out3>>16)&65535;R[reg|1]=out3&65535;
    setFlags(out3<0,out3===0,false,false);
   }else{ // xor
    var res2=(getOp(e2,false)^R[reg])&65535;
    putOp(e2,res2,false);setNZ(res2,16);m.psw&=~2;
   }
   continue;
  }
  if((ir&0o177000)===0o077000){ // sob
   var r2=(ir>>6)&7;
   R[r2]=(R[r2]-1)&65535;
   if(R[r2])R[7]=(R[7]-(ir&63)*2)&65535;
   continue;}
  if((ir&0o177000)===0o004000){ // jsr
   var r3=(ir>>6)&7;
   var target=ea(ir&63,false);
   var addr=target.reg!==undefined?R[target.reg]:target.addr;
   R[6]=(R[6]-2)&65535;wrD(R[6],R[r3]);
   R[r3]=R[7];R[7]=addr&65535;
   continue;}
  if((ir&0o177770)===0o000200){ // rts
   var r4=ir&7;
   R[7]=R[r4];
   R[r4]=rdD(R[6]);R[6]=(R[6]+2)&65535;
   continue;}
  // single operand
  var single=ir&0o177700;
  var SINGLE={0o000100:"jmp",0o000300:"swab",0o005000:"clr",
   0o005100:"com",0o005200:"inc",0o005300:"dec",
   0o005400:"neg",0o005500:"adc",0o005600:"sbc",
   0o005700:"tst",0o006000:"ror",0o006100:"rol",
   0o006200:"asr",0o006300:"asl",0o006700:"sxt",
   0o105000:"clrb",0o105100:"comb",0o105200:"incb",
   0o105300:"decb",0o105400:"negb",0o105500:"adcb",
   0o105600:"sbcb",0o105700:"tstb",0o106000:"rorb",
   0o106100:"rolb",0o106200:"asrb",0o106300:"aslb",
   0o006500:"mfpi",0o006600:"mtpi",0o106500:"mfpd",
   0o106600:"mtpd"};
  if(SINGLE[single]){
   var name=SINGLE[single];
   var byte2=name.endsWith("b")&&name!=="swab";
   var e3=ea(ir&63,byte2);
   if(name==="jmp"){
    R[7]=(e3.reg!==undefined?R[e3.reg]:e3.addr)&65535;
    continue;}
   if(name==="mfpi"||name==="mfpd"){
    var v3=e3.reg!==undefined?R[e3.reg]:rdD(e3.addr);
    R[6]=(R[6]-2)&65535;wrD(R[6],v3);setNZ(v3,16);
    continue;}
   if(name==="mtpi"||name==="mtpd"){
    var v4=rdD(R[6]);R[6]=(R[6]+2)&65535;
    putOp(e3,v4,false);setNZ(v4,16);continue;}
   var dv2=getOp(e3,byte2);
   var bits2=byte2?8:16,mask2=byte2?255:65535;
   var sign2=byte2?128:32768,res3=dv2;
   var carry2=!!(m.psw&1);
   switch(name.replace(/b$/,"")){
    case "swab":res3=((dv2&255)<<8)|((dv2>>8)&255);
     putOp(e3,res3,false);setNZ(res3&255,8);m.psw&=~3;break;
    case "clr":res3=0;putOp(e3,0,byte2);
     setFlags(false,true,false,false);break;
    case "com":res3=~dv2&mask2;putOp(e3,res3,byte2);
     setNZ(res3,bits2);m.psw=(m.psw&~2)|1;break;
    case "inc":res3=(dv2+1)&mask2;putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,dv2===sign2-1,carry2);break;
    case "dec":res3=(dv2-1)&mask2;putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,dv2===sign2,carry2);break;
    case "neg":res3=(-dv2)&mask2;putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,res3===sign2,res3!==0);break;
    case "adc":res3=(dv2+(carry2?1:0))&mask2;
     putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,
      dv2===sign2-1&&carry2,dv2===mask2&&carry2);break;
    case "sbc":res3=(dv2-(carry2?1:0))&mask2;
     putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,
      dv2===sign2&&carry2,dv2===0&&carry2);break;
    case "tst":setNZ(dv2,bits2);m.psw&=~3;break;
    case "ror":res3=((dv2>>1)|(carry2?sign2:0))&mask2;
     putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,
      !!(res3&sign2)!==(dv2&1),!!(dv2&1));break;
    case "rol":res3=((dv2<<1)|(carry2?1:0))&mask2;
     putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,
      !!(res3&sign2)!==!!(dv2&sign2),!!(dv2&sign2));break;
    case "asr":res3=((dv2>>1)|(dv2&sign2))&mask2;
     putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,
      !!(res3&sign2)!==(dv2&1),!!(dv2&1));break;
    case "asl":res3=(dv2<<1)&mask2;putOp(e3,res3,byte2);
     setFlags(!!(res3&sign2),!res3,
      !!(res3&sign2)!==!!(dv2&sign2),!!(dv2&sign2));break;
    case "sxt":res3=m.psw&8?65535:0;putOp(e3,res3,false);
     m.psw&=~4;if(!res3)m.psw|=4;break;
   }
   continue;
  }
  if(m.stopPc&&R[7]===m.stopPc)throw{pdpReturn:1};
  if((ir&0o177400)===0o104400){ // trap, a system call
   var num=ir&255,done;
   if(num===0){ // indir: inline word points at the block
    var block=rdI(R[7]);R[7]=(R[7]+2)&65535;
    var bnum=m.rdD(block)&255;
    var bargs=[];
    for(var bi=0;bi<(SYS_NARG[bnum]||0);bi++)
     bargs.push(m.rdD(block+2+bi*2));
    done=pdpSyscallInner(m,bnum,bargs);
   }else{
    var iargs=[];
    for(var ii=0;ii<(SYS_NARG[num]||0);ii++){
     iargs.push(rdI(R[7]));R[7]=(R[7]+2)&65535;}
    done=pdpSyscallInner(m,num,iargs);
   }
   if(done)return done;
   continue;}
  if((ir&0o177400)===0o104000) // emt
   throw pdpTrap(7,"Emulator trap");
  if(ir===0o000003)throw pdpTrap(6,"Abort");
  if(ir===0o000004)throw pdpTrap(5,"Trace trap");
  if(ir===0o000000)throw pdpTrap(4,"Illegal instruction");
  if(ir===0o000001){ // wait: nothing to wait for
   continue;}
  if(ir===0o000002||ir===0o000006){ // rti/rtt
   R[7]=rdD(R[6]);R[6]=(R[6]+2)&65535;
   m.psw=rdD(R[6]);R[6]=(R[6]+2)&65535;
   continue;}
  if((ir&0o177760)===0o000240){ // condition codes
   if(ir&0o000020){ // set
    if(ir&8)m.psw|=8;if(ir&4)m.psw|=4;
    if(ir&2)m.psw|=2;if(ir&1)m.psw|=1;
   }else{
    if(ir&8)m.psw&=~8;if(ir&4)m.psw&=~4;
    if(ir&2)m.psw&=~2;if(ir&1)m.psw&=~1;}
   continue;}
  if((ir&0o177700)===0o006400){ // mark
   R[6]=(R[5]+(ir&63)*2)&65535;
   R[7]=R[5];
   R[5]=rdD(R[6]);R[6]=(R[6]+2)&65535;
   continue;}
  throw pdpTrap(4,"Illegal instruction");
 }
}
function pdpFloat(m,ir,ea,getOp,putOp,setFlags){
 var R=m.reg;
 var op=ir&0o177400,ac=(ir>>6)&3,field=ir&63;
 var double=!!(m.fps&0o100),lng=!!(m.fps&0o40);
 function fsize(){return double?8:4;}
 function readFloat(e){
  if(e.reg!==undefined)return m.ac[e.reg&3];
  var words=[],n=double?4:2;
  for(var i=0;i<n;i++)
   words.push(e.isText?
    m.text[e.addr+i*2]|(m.text[e.addr+i*2+1]<<8):
    m.rdD(e.addr+i*2));
  return pdpWordsFloat(words,double);}
 function writeFloat(e,v){
  if(e.reg!==undefined){m.ac[e.reg&3]=v;return;}
  var words=pdpFloatWords(v,double);
  for(var i=0;i<words.length;i++)
   m.wrD(e.addr+i*2,words[i]);}
 function setF(v){
  m.fps&=~0o17;
  if(v<0)m.fps|=8;
  if(v===0)m.fps|=4;}
 switch(ir){
  case 0o170000: // cfcc
   m.psw=(m.psw&~0o17)|(m.fps&0o17);return;
  case 0o170001:m.fps&=~0o100;return; // setf
  case 0o170011:m.fps|=0o100;return; // setd
  case 0o170002:m.fps&=~0o40;return; // seti
  case 0o170012:m.fps|=0o40;return; // setl
 }
 if(op===0o170100){var e=ea(field,false);
  m.fps=getOp(e,false);return;}
 if(op===0o170200){var e2=ea(field,false);
  putOp(e2,m.fps,false);return;}
 if(op===0o170300){var e3=ea(field,false);
  putOp(e3,0,false);
  if(e3.addr!==undefined)m.wrD(e3.addr+2,m.lastPc||0);
  return;}
 if(op===0o170400||op===0o170500||op===0o170600||
    op===0o170700){
  var e4=ea(field,false,fsize());
  var v=readFloat(e4);
  if(op===0o170400){writeFloat(e4,0);setF(0);}
  else if(op===0o170500)setF(v);
  else if(op===0o170600){writeFloat(e4,Math.abs(v));
   setF(Math.abs(v));}
  else{writeFloat(e4,-v);setF(-v);}
  return;}
 var e5=ea(field,false,
  op===0o177000||op===0o175400?(lng?4:2):fsize());
 switch(op){
  case 0o172400: // ldf/ldd
   m.ac[ac]=readFloat(e5);setF(m.ac[ac]);return;
  case 0o174000: // stf/std
   writeFloat(e5,m.ac[ac]);return;
  case 0o172000:m.ac[ac]+=readFloat(e5);break;
  case 0o173000:m.ac[ac]-=readFloat(e5);break;
  case 0o171000:m.ac[ac]*=readFloat(e5);break;
  case 0o174400:{
   var d=readFloat(e5);
   if(d===0)throw pdpTrap(8,"Floating exception");
   m.ac[ac]/=d;break;}
  case 0o171400:{ // modf: ac = integer part, frac in ac+1
   var v2=readFloat(e5);
   var ip=Math.trunc(m.ac[ac]*v2);
   m.ac[ac+1]=m.ac[ac]*v2-ip;
   m.ac[ac]=ip;break;}
  case 0o173400:{ // cmpf: ac - operand
   var diff=m.ac[ac]-readFloat(e5);
   setF(diff);return;}
  case 0o177000:{ // ldcif/ldcld: integer to float
   var iv;
   if(e5.reg!==undefined)iv=R[e5.reg]&32768?
    R[e5.reg]-65536:R[e5.reg];
   else if(lng){
    var hi=m.rdD(e5.addr),lo=m.rdD(e5.addr+2);
    iv=((hi<<16)|lo)|0;
   }else{
    var w=m.rdD(e5.addr);
    iv=w&32768?w-65536:w;}
   m.ac[ac]=iv;setF(iv);return;}
  case 0o175400:{ // stcfi/stcdl: float to integer
   var out=Math.trunc(m.ac[ac]);
   if(e5.reg!==undefined)R[e5.reg]=out&65535;
   else if(lng){
    m.wrD(e5.addr,(out>>16)&65535);
    m.wrD(e5.addr+2,out&65535);
   }else m.wrD(e5.addr,out&65535);
   setF(m.ac[ac]);return;}
  case 0o177400: // ldcfd: float operand to double ac
   m.ac[ac]=readFloat(e5);setF(m.ac[ac]);return;
  case 0o176000: // stcfd
   writeFloat(e5,m.ac[ac]);return;
  case 0o176400: // ldexp
   m.ac[ac]=m.ac[ac]*Math.pow(2,getOp(e5,false)&32768?
    getOp(e5,false)-65536:getOp(e5,false));
   setF(m.ac[ac]);return;
  case 0o175000:{ // stexp
   var v3=m.ac[ac],e6=0;
   if(v3!==0)e6=Math.floor(Math.log2(Math.abs(v3)))+1;
   putOp(e5,e6&65535,false);return;}
 }
 setF(m.ac[ac]);
 if(!isFinite(m.ac[ac]))
  throw pdpTrap(8,"Floating exception");
}
// ---- the kernel side of the trap. numbers and shapes are
// v7: r0 first argument, the rest inline, carry for error.
var SYS_NARG={0:1,1:0,2:0,3:2,4:2,5:1,6:0,7:0,8:1,9:1,
 10:0,11:1,12:0,13:0,14:2,15:1,16:2,17:0,18:1,19:3,
 20:0,21:2,22:0,23:0,24:0,25:2,26:3,27:0,28:1,29:0,
 30:1,31:1,32:1,33:1,34:0,35:0,36:0,37:1,41:0,42:0,
 43:0,44:3,46:0,47:0,48:1,51:0,52:2,53:0,54:2,59:2,
 60:0,61:0};
function pdpSyscallInner(m,num,args){
 var R=m.reg;
 function ok(v,v1){m.psw&=~1;R[0]=v&65535;
  if(v1!==undefined)R[1]=v1&65535;return null;}
 function err(e){m.psw|=1;R[0]=e;return null;}
 function str(addr){
  var s="";
  for(var i=0;i<512;i++){
   var c=m.rdB((addr+i)&65535);
   if(!c)break;s+=String.fromCharCode(c);}
  return s;}
 function bytes(addr,n){
  var s="";
  for(var i=0;i<n;i++)s+=String.fromCharCode(m.rdB(addr+i));
  return s;}
 function putBytes(addr,s){
  for(var i=0;i<s.length;i++)m.wrB(addr+i,s.charCodeAt(i));}
 function allocFd(fd){
  for(var i=0;i<20;i++)if(!m.fds[i]){m.fds[i]=fd;return i;}
  return -1;}
 var a0=R[0];
 switch(num){
  case 1:return{status:a0&255};
  case 2:{ // fork: the child runs, then the parent goes on
   var child={};
   Object.keys(m).forEach(function(k){child[k]=m[k];});
   child.text=m.text.slice();child.data=m.data.slice();
   child.reg=m.reg.slice();child.ac=m.ac.slice();
   child.fds={};
   Object.keys(m.fds).forEach(function(k){
    child.fds[k]=Object.assign({},m.fds[k]);});
   child.children={};child.signals=
    Object.assign({},m.signals);
   child.pid=nextPid++;child.ppid=m.pid;
   child.reg[0]=m.pid;child.reg[1]=1;
   child.psw&=~1;
   var savedCwd=cwd,savedUser=env.USER;
   var status=0,sig=0;
   try{
    var res=pdpRun(child);
    status=res?res.status:0;
   }catch(e){
    if(e&&e.pdpSig){sig=e.pdpSig;status=128+sig;
     pdpCore(child,sig);}
    else throw e;
   }
   cwd=savedCwd;env.USER=savedUser;
   m.out=child.out;m.err=child.err;m.inPos=child.inPos;
   m.children[child.pid]={status:sig?sig:(status<<8),
    exited:true};
   return ok(child.pid,0);}
  case 3:case 4:{ // read, write
   var fd=m.fds[a0];
   if(!fd)return err(9);
   var buf=args[0],count=args[1];
   if(num===3){
    var data="";
    if(fd.kind==="stdin"){
     data=m.stdin.slice(m.inPos,m.inPos+count);
     m.inPos+=data.length;
    }else if(fd.kind==="file"){
     data=fd.node.content.slice(fd.off,fd.off+count);
     fd.off+=data.length;
    }else if(fd.kind==="pipe"){
     data=fd.pipe.buf.slice(0,count);
     fd.pipe.buf=fd.pipe.buf.slice(data.length);
    }else if(fd.kind==="null")data="";
    else return err(9);
    putBytes(buf,data);
    return ok(data.length);
   }
   var out=bytes(buf,count);
   if(fd.kind==="stdout")m.out+=out;
   else if(fd.kind==="stderr")m.err+=out;
   else if(fd.kind==="null"){}
   else if(fd.kind==="pipe")fd.pipe.buf+=out;
   else if(fd.kind==="file"){
    if(fd.mode===0)return err(9);
    var content=fd.node.content;
    var next=content.slice(0,fd.off)+out+
     content.slice(fd.off+out.length);
    if(fd.path&&nodeAt(fd.path)===fd.node){
     var w=writeFile(fd.path,next,false);
     if(w&&typeof w==="string"){
      // no space: what fit is in, the rest is not
      return err(28);}
    }else fd.node.content=next;
    fd.off+=out.length;
    markDirty(fd.path,1+Math.ceil(out.length/4096));
   }else return err(9);
   return ok(count);}
  case 5:case 8:{ // open, creat
   var path=str(a0),mode=args[0];
   if(path==="/dev/null"){
    var nfd=allocFd({kind:"null"});
    return nfd<0?err(24):ok(nfd);}
   if(path==="/dev/tty"||path==="/dev/tty0"||
      path==="/dev/console"){
    var tfd=allocFd({kind:mode===0?"stdin":"stdout"});
    return tfd<0?err(24):ok(tfd);}
   var node=nodeAt(path);
   if(num===8){
    if(node&&node.type==="d")return err(21);
    if(!node){
     var pp=parentOf(path);
     if(!pp||!pp.parent||pp.parent.type!=="d")
      return err(2);
     var cerr=createCheck(path,pp.parent,0);
     if(cerr)return err(28);
     node=F("",mode&0o7777&~umaskVal);
     inheritGroup(node,pp.parent);
     pp.parent.children[pp.name]=node;
     markDirty(path);
    }else{
     if(!canWrite(node))return err(13);
     node.content="";markDirty(path);}
    openNode(node);
    var cfd=allocFd({kind:"file",node:node,path:pathOf(path),
     off:0,mode:1});
    return cfd<0?err(24):ok(cfd);
   }
   if(!node)return err(2);
   if(node.type==="d"&&mode!==0)return err(21);
   if(mode===0&&!canRead(node))return err(13);
   if(mode!==0&&!canWrite(node))return err(13);
   openNode(node);
   var ofd=allocFd({kind:"file",node:node,path:pathOf(path),
    off:0,mode:mode});
   return ofd<0?err(24):ok(ofd);}
  case 6:{ // close
   var cfd2=m.fds[a0];
   if(!cfd2)return err(9);
   if(cfd2.kind==="file")closeNode(cfd2.node);
   delete m.fds[a0];
   return ok(0);}
  case 7:{ // wait
   var pids=Object.keys(m.children);
   if(!pids.length)return err(10);
   var pid=+pids[0],st=m.children[pid].status;
   delete m.children[pid];
   return ok(pid,st);}
  case 9:{ // link
   var from=str(a0),to=str(args[0]);
   var src=nodeAt(from);
   if(!src)return err(2);
   if(nodeAt(to))return err(17);
   var pp2=parentOf(to);
   if(!pp2||!pp2.parent||pp2.parent.type!=="d")return err(2);
   pp2.parent.children[pp2.name]=src;
   src.nlink=(src.nlink||1)+1;
   markDirty(to);
   return ok(0);}
  case 10:{ // unlink
   var upath=str(a0),unode=nodeAt(upath);
   if(!unode)return err(2);
   if(unode.type==="d"&&env.USER!=="root")return err(1);
   var pp3=parentOf(upath);
   if(!pp3||!canWriteDir(pp3.parent))return err(13);
   delete pp3.parent.children[pp3.name];
   if(unode.open)unode.orphan=true;
   markDirty(upath);
   return ok(0);}
  case 11:case 59:{ // exec, exece
   var epath=str(a0);
   var enode=nodeAt(epath);
   if(!enode)return err(2);
   if(!canExec(enode))return err(13);
   var eobj=aoutParse(enode.content);
   if(!eobj||!eobj.flag)return err(8);
   function ptrList(addr){
    var list=[];
    for(var i=0;i<64;i++){
     var p=m.rdD(addr+i*2);
     if(!p)break;list.push(str(p));}
    return list;}
   var eargv=ptrList(args[0]);
   var eenvp=num===59?ptrList(args[1]):[];
   if(!eargv.length)eargv=[epath];
   var fresh=pdpMachine(eobj,eargv,eenvp,"",{pid:m.pid});
   fresh.out=m.out;fresh.err=m.err;
   fresh.stdin=m.stdin;fresh.inPos=m.inPos;
   fresh.fds=m.fds;fresh.children=m.children;
   fresh.signals={};fresh.ppid=m.ppid;
   fresh.cmdName=epath;
   var oldReg=m.reg;
   Object.keys(fresh).forEach(function(k){m[k]=fresh[k];});
   m.reg=oldReg;oldReg.set(fresh.reg);
   return ok(0);}
  case 12:{ // chdir
   var dpath=str(a0),dnode=nodeAt(dpath);
   if(!dnode)return err(2);
   if(dnode.type!=="d")return err(20);
   if(!canExec(dnode))return err(13);
   oldcwd=cwd;cwd=pathOf(dpath);env.PWD=cwd;
   return ok(0);}
  case 13:{ // time
   var now=Math.floor(Date.now()/1000)+(m.timeOff||0);
   return ok(now&65535,(now>>16)&65535);}
  case 14: // mknod
   return env.USER==="root"?err(22):err(1);
  case 15:{ // chmod
   var cnode=nodeAt(str(a0));
   if(!cnode)return err(2);
   if(env.USER!=="root"&&cnode.owner!==env.USER)return err(1);
   cnode.mode=(cnode.mode&0o170000)|(args[0]&0o7777);
   return ok(0);}
  case 16:{ // chown
   if(env.USER!=="root")return err(1);
   var hnode=nodeAt(str(a0));
   if(!hnode)return err(2);
   var uid=args[0],gid=args[1];
   Object.keys(users()).forEach(function(u){
    if(users()[u].uid===uid)hnode.owner=u;
    if(users()[u].gid===gid)hnode.group=u;});
   return ok(0);}
  case 17:{ // break
   if(a0<m.obj.data.length+(m.obj.bss||0)||
      a0>m.stackBase-1024)return err(12);
   m.brk=a0;
   return ok(0);}
  case 18:case 28:{ // stat, fstat
   var snode,sbuf;
   if(num===18){snode=nodeAt(str(a0));sbuf=args[0];}
   else{
    var sfd=m.fds[a0];
    if(!sfd)return err(9);
    snode=sfd.node||{type:"c",mode:0o666,ino:1,owner:"root",
     group:"root",mtime:Date.now(),content:""};
    sbuf=args[0];}
   if(!snode)return err(2);
   var modeBits=(snode.type==="d"?0o040000:
    snode.type==="c"?0o020000:0o100000)|(snode.mode&0o7777);
   var words=[0,snode.ino||2,modeBits,snode.nlink||1,
    (users()[snode.owner]||{}).uid||0,
    (users()[snode.owner]||{}).gid||0,0,
    (size(snode)>>16)&65535,size(snode)&65535];
   var mt=Math.floor((snode.mtime||Date.now())/1000);
   words.push((mt>>16)&65535,mt&65535,
    (mt>>16)&65535,mt&65535,(mt>>16)&65535,mt&65535);
   words.forEach(function(w,i){m.wrD(sbuf+i*2,w);});
   return ok(0);}
  case 19:{ // lseek
   var lfd=m.fds[a0];
   if(!lfd||lfd.kind!=="file")return err(29);
   var off=((args[0]<<16)|args[1])|0;
   var whence=args[2];
   if(whence===0)lfd.off=off;
   else if(whence===1)lfd.off+=off;
   else lfd.off=lfd.node.content.length+off;
   if(lfd.off<0)lfd.off=0;
   return ok(lfd.off&65535,(lfd.off>>16)&65535);}
  case 20:return ok(m.pid,m.ppid);
  case 21:case 22: // mount, umount
   return env.USER==="root"?err(22):err(1);
  case 23:case 46:{ // setuid, setgid
   var me=users()[env.USER]||{};
   var cur=num===23?me.uid:me.gid;
   if(env.USER!=="root"&&a0!==cur)return err(1);
   return ok(0);}
  case 24:{var u=users()[env.USER]||{};
   return ok(u.uid||0,u.uid||0);}
  case 47:{var u2=users()[env.USER]||{};
   return ok(u2.gid||0,u2.gid||0);}
  case 25:{ // stime
   if(env.USER!=="root")return err(1);
   var want=((a0<<16)|args[0])|0;
   m.timeOff=want-Math.floor(Date.now()/1000);
   return ok(0);}
  case 26:return err(5); // ptrace
  case 27:{ // alarm
   var prev=m.alarmAt?
    Math.max(0,Math.round((m.alarmAt-Date.now())/1000)):0;
   m.alarmAt=a0?Date.now()+a0*1000:0;
   return ok(prev);}
  case 29: // pause
   if(m.alarmAt){m.alarmAt=0;return err(4);}
   return err(4);
  case 30:return ok(0); // utime
  case 31:case 32:{ // stty, gtty
   if(!m.fds[a0]||a0>2)return err(25);
   if(num===32){
    var sg=[ttyS.baud===9600?13:7,13,ttyS.erase.charCodeAt(0),
     ttyS.kill.charCodeAt(0),0o030];
    sg.forEach(function(w,i){m.wrB(args[0]+i,w);});
   }
   return ok(0);}
  case 33:{ // access
   var anode=nodeAt(str(a0));
   if(!anode)return err(2);
   var want=args[0];
   if(want&4&&!canRead(anode))return err(13);
   if(want&2&&!canWrite(anode))return err(13);
   if(want&1&&!canExec(anode))return err(13);
   return ok(0);}
  case 34: // nice
   m.nice=(m.nice||0)+(a0&32768?a0-65536:a0);
   return ok(m.nice);
  case 35:{ // ftime
   var ms=Date.now();
   var sec=Math.floor(ms/1000);
   m.wrD(a0,(sec>>16)&65535);m.wrD(a0+2,sec&65535);
   m.wrD(a0+4,ms%1000);m.wrD(a0+6,0);m.wrD(a0+8,0);
   return ok(0);}
  case 36: // sync
   clearDirty();
   return ok(0);
  case 37:{ // kill
   var pid2=a0&32768?a0-65536:a0,sig=args[0];
   if(pid2===m.pid){
    if(sig===0)return ok(0);
    var handler=m.signals[sig];
    if(handler===1)return ok(0); // ignored
    if(handler){
     // call the handler, return to a sentinel
     var saved={reg:m.reg.slice(),psw:m.psw,ac:m.ac.slice()};
     R[6]=(R[6]-2)&65535;m.wrD(R[6],sig);
     R[6]=(R[6]-2)&65535;m.wrD(R[6],0xfffe);
     R[7]=handler;
     m.stopPc=0xfffe;
     try{pdpRun(m);}catch(e){
      if(!(e&&e.pdpReturn))throw e;}
     m.stopPc=0;
     var keepOut=m.out,keepErr=m.err;
     m.reg.set(saved.reg);m.psw=saved.psw;m.ac=saved.ac;
     m.out=keepOut;m.err=keepErr;
     return ok(0);}
    throw pdpTrap(sig,SIGWORD[sig]||"Terminated");}
   if(m.children[pid2])return ok(0);
   return err(3);}
  case 41:{ // dup
   var dfd=m.fds[a0];
   if(!dfd)return err(9);
   var nd=allocFd(Object.assign({},dfd));
   if(dfd.kind==="file")openNode(dfd.node);
   return nd<0?err(24):ok(nd);}
  case 42:{ // pipe
   var pipe={buf:""};
   var rfd=allocFd({kind:"pipe",pipe:pipe,mode:0});
   var wfd=allocFd({kind:"pipe",pipe:pipe,mode:1});
   if(rfd<0||wfd<0)return err(24);
   return ok(rfd,wfd);}
  case 43:{ // times
   var ticks=Math.floor(m.steps/1000);
   [ticks,0,0,0].forEach(function(w,i){
    m.wrD(a0+i*4,(w>>16)&65535);
    m.wrD(a0+i*4+2,w&65535);});
   return ok(ticks&65535);}
  case 44: // profil
   return args[2]===0||args[2]===1?ok(0):err(22);
  case 48:{ // signal
   var sig2=a0,handler2=args[0];
   if(sig2<=0||sig2>19||sig2===9)return err(22);
   var prev2=m.signals[sig2]||0;
   m.signals[sig2]=handler2;
   return ok(prev2);}
  case 51:return env.USER==="root"?ok(0):err(1);
  case 52:return err(22);
  case 53:return env.USER==="root"?ok(0):err(1);
  case 54:{ // ioctl
   var ifd=m.fds[a0];
   if(!ifd)return err(9);
   if(a0<=2)return ok(0);
   return err(25);}
  case 60:{var old=umaskVal;umaskVal=a0&0o777;
   return ok(old);}
  case 61:return env.USER==="root"?err(22):err(1);
 }
 throw pdpTrap(12,"Bad system call");
}
// a core file: the u-area, registers in it, then the data
// image and the stack. adb reads what the cpu left.
function pdpCore(m,sig){
 var out=[];
 function word(v){out.push(v&255,(v>>8)&255);}
 // u-area, 512 bytes. registers at 0, signal at 32,
 // text/data/bss sizes at 34, command name at 64.
 for(var i=0;i<8;i++)word(m.reg[i]);
 word(m.psw);
 for(var j=0;j<7;j++)word(0);
 word(sig);
 word(m.obj.text.length);
 word(m.obj.data.length);
 word(m.obj.bss||0);
 word(m.brk);
 while(out.length<64)out.push(0);
 var name=(m.cmdName||"a.out").slice(0,14);
 for(var k=0;k<14;k++)
  out.push(k<name.length?name.charCodeAt(k):0);
 while(out.length<512)out.push(0);
 for(var d=0;d<m.brk;d++)out.push(m.data[d]);
 for(var s=m.stackBase;s<65536;s++)out.push(m.data[s]);
 var str="";
 for(var c=0;c<out.length;c+=4096)
  str+=String.fromCharCode.apply(null,out.slice(c,c+4096));
 try{writeFile("core",str,false);}catch(e){}
 return str;
}
function runAout(content,argv,stdin,cmdName){
 var obj=aoutParse(content);
 if(!obj||!obj.flag)
  return{out:"",err:cmdName+": cannot execute\n",status:1};
 var envList=Object.keys(env).filter(function(k){
  return exported[k];}).map(function(k){
  return k+"="+env[k];});
 var m=pdpMachine(obj,[cmdName].concat(argv),envList,stdin);
 try{
  var res=pdpRun(m);
  var status=res?res.status:0;
  lastStatus=status;
  return{out:m.out,err:m.err,status:status};
 }catch(e){
  if(e&&e.pdpSig){
   if(SIGCORE[e.pdpSig])pdpCore(m,e.pdpSig);
   lastStatus=128+e.pdpSig;
   return{out:m.out,
    err:m.err+(e.msg||SIGWORD[e.pdpSig]||"Terminated")+
     (SIGCORE[e.pdpSig]?" - core dumped":"")+"\n",
    status:128+e.pdpSig};}
  throw e;
 }
}
// ---- as and ld as commands, and the object tools
function runAs(args,stdin){
 var outName=null,inputs=[];
 for(var i=0;i<args.length;i++){
  if(args[i]==="-o")outName=args[++i];
  else if(args[i][0]==="-"&&args[i].length>1){
   lastStatus=1;return "as: bad flag "+args[i]+"\n";}
  else inputs.push(args[i]);}
 if(!inputs.length){lastStatus=1;
  return "usage: as [-o name] file.s ...\n";}
 var err="";
 inputs.forEach(function(inp){
  var node=nodeAt(inp);
  if(!node){err+="as: "+inp+": cannot open\n";return;}
  try{
   var obj=ccAssemble(node.content,inp);
   var out=outName&&inputs.length===1?outName:
    inp.replace(/.*\//,"").replace(/\.s$/,".o");
   var w=ccWriteOut(out,aoutBytes(obj,false),0o644&~umaskVal);
   if(w)err+=w;
  }catch(e){
   err+=(e&&e.asErr)?e.asErr:"as: "+inp+": "+e+"\n";}
 });
 lastStatus=err?1:0;
 return err;
}
function runLd(args,stdin){
 var outName="a.out",inputs=[],libs=[];
 for(var i=0;i<args.length;i++){
  var a=args[i];
  if(a==="-o")outName=args[++i];
  else if(a.indexOf("-l")===0)libs.push(a.slice(2));
  else if(a[0]==="-"&&a.length>1){
   lastStatus=1;return "ld: bad flag "+a+"\n";}
  else inputs.push(a);}
 if(!inputs.length){lastStatus=1;
  return "usage: ld [-o name] file.o ... [-lm]\n";}
 var objects=[],err="";
 inputs.forEach(function(inp){
  var node=nodeAt(inp);
  if(!node){err+="ld: "+inp+": cannot open\n";return;}
  var obj=aoutParse(node.content);
  if(!obj||obj.flag){err+="ld: "+inp+": bad magic\n";return;}
  objects.push(obj);});
 if(err){lastStatus=1;return err;}
 try{
  var prog={funcs:{},globals:[]};
  var linked=ccLinkProgram(prog,libs,objects);
  if(linked.undef){
   lastStatus=1;
   return "ld: Undefined:\n"+linked.undef.map(function(s){
    return "\t"+s;}).join("\n")+"\n";}
  var w=ccWriteOut(outName,aoutBytes(linked,true),
   0o777&~umaskVal);
  if(w){lastStatus=1;return w;}
  lastStatus=0;return "";
 }catch(e){
  if(e&&e.ldErr){lastStatus=1;return e.ldErr;}
  throw e;}
}
function runNm(args,stdin){
 var files=args.filter(function(a){return a[0]!=="-";});
 if(!files.length)files=["a.out"];
 var out="",err="";
 files.forEach(function(f){
  var node=nodeAt(f);
  if(!node){err+="nm: "+f+": cannot open\n";return;}
  var obj=aoutParse(node.content);
  if(!obj){err+="nm: "+f+": bad magic\n";return;}
  if(files.length>1)out+="\n"+f+":\n";
  obj.syms.slice().sort(function(x,y){
   return x.value-y.value;}).forEach(function(s){
   out+=(s.type==="U"?"        ":
    s.value.toString(8).padStart(6,"0")+" ")+
    s.type+" "+s.name+"\n";});});
 lastStatus=err?1:0;
 return err+out;
}
function runSize(args,stdin){
 var files=args.filter(function(a){return a[0]!=="-";});
 if(!files.length)files=["a.out"];
 var out="text\tdata\tbss\tdec\thex\n",err="";
 files.forEach(function(f){
  var node=nodeAt(f);
  if(!node){err+="size: "+f+": cannot open\n";return;}
  var obj=aoutParse(node.content);
  if(!obj){err+="size: "+f+": bad magic\n";return;}
  var total=obj.text.length+obj.data.length+(obj.bss||0);
  out+=obj.text.length+"\t"+obj.data.length+"\t"+
   (obj.bss||0)+"\t"+total+"\t"+total.toString(16)+
   (files.length>1?"\t"+f:"")+"\n";});
 lastStatus=err?1:0;
 return err+out;
}
function runStrip(args,stdin){
 var files=args.filter(function(a){return a[0]!=="-";});
 if(!files.length){lastStatus=1;
  return "usage: strip file ...\n";}
 var err="";
 files.forEach(function(f){
  var node=nodeAt(f);
  if(!node){err+="strip: "+f+": cannot open\n";return;}
  var obj=aoutParse(node.content);
  if(!obj){err+="strip: "+f+": bad magic\n";return;}
  obj.syms=[];
  var w=ccWriteOut(f,aoutBytes(obj,!!obj.flag),node.mode);
  if(w)err+=w;});
 lastStatus=err?1:0;
 return err;
}
// the disassembler adb uses. one instruction, its length.
function pdpDisasm(text,addr,syms){
 function word(at){
  return (text[at]&255)|((text[at+1]&255)<<8);}
 var ir=word(addr),len=2;
 var byValue={};
 (syms||[]).forEach(function(s){
  if(s.type==="T")byValue[s.value]=s.name;});
 function operand(field,byte){
  var mode=(field>>3)&7,reg=field&7;
  var names=["r0","r1","r2","r3","r4","r5","sp","pc"];
  switch(mode){
   case 0:return names[reg];
   case 1:return "("+names[reg]+")";
   case 2:
    if(reg===7){var v=word(addr+len);len+=2;
     return "$"+v.toString(8);}
    return "("+names[reg]+")+";
   case 3:
    if(reg===7){var v2=word(addr+len);len+=2;
     return "*$"+(byValue[v2]||v2.toString(8));}
    return "@("+names[reg]+")+";
   case 4:return "-("+names[reg]+")";
   case 5:return "@-("+names[reg]+")";
   case 6:{
    var x=word(addr+len);len+=2;
    if(reg===7){
     var target=(addr+len+x)&65535;
     if(x&32768)target=(addr+len-(65536-x))&65535;
     return byValue[target]||target.toString(8);}
    return (x&32768?x-65536:x)+"("+names[reg]+")";}
   case 7:{
    var x2=word(addr+len);len+=2;
    if(reg===7){
     var t2=(addr+len+x2)&65535;
     if(x2&32768)t2=(addr+len-(65536-x2))&65535;
     return "*"+(byValue[t2]||t2.toString(8));}
    return "@"+(x2&32768?x2-65536:x2)+"("+names[reg]+")";}
  }
 }
 var top=ir&0o170000;
 var DOUBLE={0o010000:"mov",0o020000:"cmp",0o030000:"bit",
  0o040000:"bic",0o050000:"bis",0o060000:"add",
  0o110000:"movb",0o120000:"cmpb",0o130000:"bitb",
  0o140000:"bicb",0o150000:"bisb",0o160000:"sub"};
 if(DOUBLE[top]){
  var byte=!!(ir&0o100000);
  var src=operand((ir>>6)&63,byte);
  var dst=operand(ir&63,byte);
  return{len:len,text:DOUBLE[top]+"\t"+src+","+dst};}
 var BR={0o000400:"br",0o001000:"bne",0o001400:"beq",
  0o002000:"bge",0o002400:"blt",0o003000:"bgt",0o003400:"ble",
  0o100000:"bpl",0o100400:"bmi",0o101000:"bhi",
  0o101400:"blos",0o102000:"bvc",0o102400:"bvs",
  0o103000:"bcc",0o103400:"bcs"};
 if(BR[ir&0o177400]){
  var off=ir&255;if(off&128)off-=256;
  var target2=(addr+2+off*2)&65535;
  return{len:2,text:BR[ir&0o177400]+"\t"+
   (byValue[target2]||target2.toString(8))};}
 if((ir&0o177000)===0o004000){
  var dst2=operand(ir&63,false);
  return{len:len,text:"jsr\t"+
   ["r0","r1","r2","r3","r4","r5","sp","pc"][(ir>>6)&7]+
   ","+dst2};}
 if((ir&0o177770)===0o000200)
  return{len:2,text:"rts\t"+
   ["r0","r1","r2","r3","r4","r5","sp","pc"][ir&7]};
 var EIS={0o070000:"mul",0o071000:"div",0o072000:"ash",
  0o073000:"ashc",0o074000:"xor"};
 if(EIS[ir&0o177000]){
  var src2=operand(ir&63,false);
  return{len:len,text:EIS[ir&0o177000]+"\t"+src2+",r"+
   ((ir>>6)&7)};}
 if((ir&0o177000)===0o077000)
  return{len:2,text:"sob\tr"+((ir>>6)&7)+","+
   ((addr+2-(ir&63)*2)&65535).toString(8)};
 var SINGLE={0o000100:"jmp",0o000300:"swab",0o005000:"clr",
  0o005100:"com",0o005200:"inc",0o005300:"dec",
  0o005400:"neg",0o005500:"adc",0o005600:"sbc",
  0o005700:"tst",0o006000:"ror",0o006100:"rol",
  0o006200:"asr",0o006300:"asl",0o006700:"sxt",
  0o105000:"clrb",0o105100:"comb",0o105200:"incb",
  0o105300:"decb",0o105400:"negb",0o105500:"adcb",
  0o105600:"sbcb",0o105700:"tstb",0o106000:"rorb",
  0o106100:"rolb",0o106200:"asrb",0o106300:"aslb"};
 if(SINGLE[ir&0o177700]){
  var dst3=operand(ir&63,false);
  return{len:len,text:SINGLE[ir&0o177700]+"\t"+dst3};}
 if((ir&0o177400)===0o104400)
  return{len:2,text:"sys\t"+(ir&255)};
 if((ir&0o177400)===0o104000)
  return{len:2,text:"emt\t"+(ir&255)};
 if((ir&0o170000)===0o170000){
  var FP={0o170000:"cfcc",0o170001:"setf",0o170011:"setd",
   0o170002:"seti",0o170012:"setl",0o170100:"ldfps",
   0o170200:"stfps",0o170400:"clrd",0o170500:"tstd",
   0o170600:"absd",0o170700:"negd",0o171000:"muld",
   0o171400:"modd",0o172000:"addd",0o172400:"ldd",
   0o173000:"subd",0o173400:"cmpd",0o174000:"std",
   0o174400:"divd",0o175400:"stcdl",0o177000:"ldcld"};
  var fop=FP[ir&0o177400]||FP[ir];
  if(fop){
   if(ir<0o170100)return{len:2,text:fop};
   var dst4=operand(ir&63,false);
   var ac=(ir>>6)&3;
   return{len:len,text:fop+"\t"+dst4+",ac"+ac};}
 }
 if(ir===0)return{len:2,text:"halt"};
 if(ir===3)return{len:2,text:"bpt"};
 if(ir===0o000240)return{len:2,text:"nop"};
 return{len:2,text:".word\t"+ir.toString(8)};
}
function runAdb(args,stdin){
 var files=args.filter(function(a){return a[0]!=="-";});
 var objFile=files[0]||"a.out",coreFile=files[1]||"core";
 var onode=nodeAt(objFile);
 if(!onode){lastStatus=1;
  return "adb: "+objFile+": cannot open\n";}
 var obj=aoutParse(onode.content);
 if(!obj){lastStatus=1;return "adb: bad magic\n";}
 var cnode=nodeAt(coreFile);
 var core=cnode?cnode.content:null;
 var regs=null,psw=0,sig=0;
 if(core&&core.length>=512){
  regs=[];
  for(var i=0;i<8;i++)
   regs.push((core.charCodeAt(i*2)&255)|
    ((core.charCodeAt(i*2+1)&255)<<8));
  psw=(core.charCodeAt(16)&255)|
   ((core.charCodeAt(17)&255)<<8);
  sig=(core.charCodeAt(32)&255)|
   ((core.charCodeAt(33)&255)<<8);
 }
 var symByName={};
 obj.syms.forEach(function(s){symByName[s.name]=s;});
 function resolve(expr){
  expr=expr.trim();
  if(!expr)return null;
  if(symByName[expr])return symByName[expr].value;
  if(symByName["_"+expr])return symByName["_"+expr].value;
  var m=expr.match(/^(.+?)([+-])(.+)$/);
  if(m){
   var base=resolve(m[1]);
   var off=parseInt(m[3],8);
   if(base!==null&&!isNaN(off))
    return base+(m[2]==="+"?off:-off);}
  if(/^\d+\.$/.test(expr))return parseInt(expr,10);
  if(/^[0-7]+$/.test(expr))return parseInt(expr,8);
  return null;}
 var out="";
 var lines=(stdin||"").split("\n");
 var dot=regs?regs[7]:0;
 for(var li=0;li<lines.length;li++){
  var line=lines[li].trim();
  if(!line)continue;
  if(line==="$q")break;
  if(line==="$r"){
   if(!regs){out+="no core\n";continue;}
   var names=["r0","r1","r2","r3","r4","r5","sp","pc"];
   names.forEach(function(n,i){
    out+=n+"\t"+regs[i].toString(8)+"\n";});
   out+="ps\t"+psw.toString(8)+"\n";
   if(sig)out+="signal\t"+sig+"\n";
   continue;}
  if(line==="$c"){
   if(!regs){out+="no core\n";continue;}
   // walk the r5 chain in the core stack image
   var brk=(core.charCodeAt(40)&255)|
    ((core.charCodeAt(41)&255)<<8);
   var stackAt=512+brk;
   function coreWord(addr){
    // data below brk, stack above it in the file
    var at=addr<brk?512+addr:stackAt+(addr-0);
    // stack addresses are high; the file holds them after
    // the data, in address order from the stack base, which
    // we do not know exactly. search by offset from top:
    at=core.length-(65536-addr);
    if(at<0||at+1>=core.length)return 0;
    return (core.charCodeAt(at)&255)|
     ((core.charCodeAt(at+1)&255)<<8);}
   var fp=regs[5],pc=regs[7],guard=0;
   while(guard++<32){
    var sym=null;
    obj.syms.forEach(function(s){
     if(s.type==="T"&&s.value<=pc&&
        (!sym||s.value>sym.value))sym=s;});
    out+=(sym?sym.name:pc.toString(8))+"()\n";
    if(!fp)break;
    pc=coreWord(fp+2);
    fp=coreWord(fp);
    if(!pc)break;
   }
   continue;}
  var mm=line.match(/^(.*?)([,?\/=])(.*)$/);
  if(!mm){out+="?\n";continue;}
  var addrExpr=mm[1],sep=mm[2],rest=mm[3];
  var count=1,format=rest;
  var cm=rest.match(/^(\d+)(.*)$/);
  if(sep===","||cm&&sep!=="="){
   // address,count format
  }
  var addr=addrExpr?resolve(addrExpr):dot;
  if(addr===null){out+="?\n";continue;}
  // count after comma
  if(sep===","){
   var cm2=rest.match(/^(\d+)([?\/])(.*)$/);
   if(cm2){count=+cm2[1];sep=cm2[2];format=cm2[3];}
  }
  format=format.trim()||"i";
  for(var ci=0;ci<count;ci++){
   if(format==="i"){
    var dis=pdpDisasm(obj.text,addr,obj.syms);
    out+=addr.toString(8)+":\t"+dis.text+"\n";
    addr+=dis.len;
   }else if(format==="o"||format==="d"||format==="x"){
    var w;
    if(sep==="/"){
     if(!core){out+="no core\n";break;}
     var brk2=(core.charCodeAt(40)&255)|
      ((core.charCodeAt(41)&255)<<8);
     var at2=addr<brk2?512+addr:core.length-(65536-addr);
     w=(core.charCodeAt(at2)&255)|
      ((core.charCodeAt(at2+1)&255)<<8);
    }else{
     w=(obj.text[addr]&255)|((obj.text[addr+1]&255)<<8);}
    out+=addr.toString(8)+":\t"+
     (format==="o"?w.toString(8):
      format==="d"?String(w):w.toString(16))+"\n";
    addr+=2;
   }else if(format==="s"){
    var s="";
    for(var si=addr;si<obj.data.length;si++){
     if(!obj.data[si])break;
     s+=String.fromCharCode(obj.data[si]);}
    out+=addr.toString(8)+":\t"+s+"\n";
    addr+=s.length+1;
   }else{out+="?\n";break;}
  }
  dot=addr;
 }
 lastStatus=0;
 return out;
}
// the assembler proper: the .s cc leaves, and hand written
// asm in the same dialect, becomes a relocatable object.
function ccAssemble(text,file){
 var a=pdpAsm();
 var section="text",globals={};
 var lines=text.split("\n");
 function fail(msg){throw{asErr:"as: "+file+": "+msg+"\n"};}
 function regNum(s){
  var m={r0:0,r1:1,r2:2,r3:3,r4:4,r5:5,r6:6,r7:7,sp:6,pc:7};
  return m[s.toLowerCase()];}
 function exprVal(s){
  s=s.trim();
  var m=s.match(/^([A-Za-z_.$][\w.$]*)([+-].*)?$/);
  if(m&&isNaN(+s))return{sym:m[1],
   add:m[2]?parseInt(m[2],10):0};
  var v=/^0[0-7]+$/.test(s)?parseInt(s,8):parseInt(s,10);
  if(isNaN(v))fail("bad expression "+s);
  return{v:v};}
 function operand(s){
  s=s.trim();
  var rn=regNum(s);
  if(rn!==undefined)return R(rn);
  var m;
  if(m=s.match(/^\$\s*(.+)$/)){
   var e=exprVal(m[1]);
   if(e.sym)return{mode:2,reg:7,ext:e.add||0,sym:e.sym,
    s:"$"+m[1]};
   return IMM(e.v);}
  if(m=s.match(/^\*\$([A-Za-z_.$][\w.$]*)$/))return ABS(m[1]);
  if(m=s.match(/^\*\((\w+)\)\+$/))return AUTOD(regNum(m[1]));
  if(m=s.match(/^@\((\w+)\)\+$/))return AUTOD(regNum(m[1]));
  if(m=s.match(/^\((\w+)\)\+$/))return AUTO(regNum(m[1]));
  if(m=s.match(/^\*\-\((\w+)\)$/))return DECD(regNum(m[1]));
  if(m=s.match(/^@-\((\w+)\)$/))return DECD(regNum(m[1]));
  if(m=s.match(/^-\((\w+)\)$/))return DEC(regNum(m[1]));
  if(m=s.match(/^\*\((\w+)\)$/))
   return{mode:7,reg:regNum(m[1]),ext:0,s:s};
  if(m=s.match(/^\((\w+)\)$/))return IND(regNum(m[1]));
  if(m=s.match(/^@(-?\d+)\((\w+)\)$/))
   return IDXD(parseInt(m[1],10),regNum(m[2]));
  if(m=s.match(/^(-?\d+)\((\w+)\)$/))
   return IDX(parseInt(m[1],10),regNum(m[2]));
  if(m=s.match(/^\*([A-Za-z_.$][\w.$]*)$/))return RELD(m[1]);
  if(m=s.match(/^@([A-Za-z_.$][\w.$]*)$/))return RELD(m[1]);
  if(m=s.match(/^([A-Za-z_.$][\w.$]*)$/))return REL(m[1]);
  if(/^-?\d+$/.test(s))return REL(s);
  fail("bad operand "+s);
 }
 var DOUBLE={mov:0o010000,cmp:0o020000,bit:0o030000,
  bic:0o040000,bis:0o050000,add:0o060000,sub:0o160000,
  movb:0o110000,cmpb:0o120000,bitb:0o130000,
  bicb:0o140000,bisb:0o150000};
 var SINGLE={jmp:0o000100,swab:0o000300,clr:0o005000,
  com:0o005100,inc:0o005200,dec:0o005300,neg:0o005400,
  adc:0o005500,sbc:0o005600,tst:0o005700,ror:0o006000,
  rol:0o006100,asr:0o006200,asl:0o006300,sxt:0o006700,
  clrb:0o105000,comb:0o105100,incb:0o105200,decb:0o105300,
  negb:0o105400,adcb:0o105500,sbcb:0o105600,tstb:0o105700,
  rorb:0o106000,rolb:0o106100,asrb:0o106200,aslb:0o106300,
  mfpi:0o006500,mtpi:0o006600,mfpd:0o106500,mtpd:0o106600};
 var BRANCH={br:0o000400,bne:0o001000,beq:0o001400,
  bge:0o002000,blt:0o002400,bgt:0o003000,ble:0o003400,
  bpl:0o100000,bmi:0o100400,bhi:0o101000,blos:0o101400,
  bvc:0o102000,bvs:0o102400,bcc:0o103000,bcs:0o103400,
  bhis:0o103000,blo:0o103400};
 var EIS={mul:0o070000,div:0o071000,ash:0o072000,
  ashc:0o073000,xor:0o074000};
 var FP={clrd:0o170400,tstd:0o170500,absd:0o170600,
  negd:0o170700,muld:0o171000,modd:0o171400,
  addd:0o172000,ldd:0o172400,subd:0o173000,
  cmpd:0o173400,std:0o174000,divd:0o174400,
  stcdl:0o175400,ldcld:0o177000,
  clrf:0o170400,tstf:0o170500,absf:0o170600,
  negf:0o170700,mulf:0o171000,addf:0o172000,
  ldf:0o172400,subf:0o173000,cmpf:0o173400,
  stf:0o174000,divf:0o174400};
 lines.forEach(function(raw){
  var line=raw.replace(/\/.*$/,"").trim();
  if(!line)return;
  var lm;
  while(lm=line.match(/^([A-Za-z_.$][\w.$]*):\s*(.*)$/)){
   var name=lm[1];
   if(section==="text"){
    a.label(name);
    a.sym(name,globals[name]?"T":"t",a.here());
   }else{
    a.dataAlign();
    a.sym(name,globals[name]?"D":"d",a.data.length);
    a.lines.push(name+":");
   }
   line=lm[2].trim();
   if(!line)break;
  }
  if(!line)return;
  if(line[0]==="<"){
   var end=line.lastIndexOf(">");
   var body=line.slice(1,end);
   for(var i=0;i<body.length;i++){
    if(body[i]==="\\"){
     var e=body[++i];
     a.data.push({n:10,t:9,r:13,0:0,"\\":92}[e]!==undefined?
      {n:10,t:9,r:13,0:0,"\\":92}[e]:e.charCodeAt(0));
    }else a.data.push(body.charCodeAt(i)&255);}
   return;}
  var parts=line.split(/\s+/,2);
  var mn=parts[0].toLowerCase();
  var rest=line.slice(parts[0].length).trim();
  var args=rest?rest.split(",").map(function(s){
   return s.trim();}):[];
  if(mn===".globl"){
   args.forEach(function(n){
    globals[n]=1;
    if(a.syms[n])a.syms[n].type=
     a.syms[n].type.toUpperCase();});
   a.lines.push("\t.globl\t"+rest);return;}
  if(mn===".text"){section="text";return;}
  if(mn===".data"){section="data";return;}
  if(mn===".bss"){section="bss";return;}
  if(mn===".even"){
   if(section==="data")a.dataAlign();
   else if(a.words.length%2)a.raw(0);
   return;}
  if(mn===".comm"){
   var size=parseInt(args[1],10);
   var bat=a.bss;a.bss+=Math.ceil(size/2)*2;
   a.sym(args[0],"B",bat);
   globals[args[0]]=1;
   return;}
  if(mn===".byte"){
   args.forEach(function(v){
    var e=exprVal(v);
    if(section==="data")a.data.push((e.v||0)&255);
    else a.raw(e.v||0);});
   return;}
  if(mn===".word"){
   args.forEach(function(v){
    var e=exprVal(v);
    if(section==="data"){
     a.dataAlign();
     var at=a.data.length;
     a.data.push((e.add||e.v||0)&255,
      ((e.add||e.v||0)>>8)&255);
     if(e.sym)a.dreloc.push({off:at,sym:e.sym,pcrel:false});
    }else{
     var at2=a.words.length;
     a.raw(e.add||e.v||0,".word\t"+v);
     if(e.sym)a.reloc.push({off:at2*2,sym:e.sym,
      pcrel:false});}});
   return;}
  if(mn===".blkb"||mn===".blkw"){
   var n=parseInt(rest,10)*(mn===".blkw"?2:1);
   if(section==="bss")a.bss+=n;
   else for(var j=0;j<n;j++)a.data.push(0);
   return;}
  if(mn===".ascii"||mn===".asciz"){
   var sm=rest.match(/"([^"]*)"/);
   if(sm){
    for(var k=0;k<sm[1].length;k++)
     a.data.push(sm[1].charCodeAt(k)&255);
    if(mn===".asciz")a.data.push(0);}
   return;}
  section="text";
  if(DOUBLE[mn]){
   a.ins2(mn,DOUBLE[mn],operand(args[0]),operand(args[1]));
   return;}
  if(SINGLE[mn]){
   a.ins1(mn,SINGLE[mn],operand(args[0]));return;}
  if(BRANCH[mn]){
   a.branch(mn,BRANCH[mn],args[0]);return;}
  if(EIS[mn]){
   // mul src,reg in our dialect; ash $n,reg too
   var src=operand(args[0]);
   var reg=regNum(args[1]);
   a.raw(EIS[mn]|(reg<<6)|((src.mode&7)<<3)|(src.reg&7),
    mn+"\t"+args[0]+","+args[1]);
   if(src.ext!==undefined){
    var at3=a.words.length;
    a.words.push(src.ext&65535);
    if(src.sym)a.reloc.push({off:at3*2,sym:src.sym,
     pcrel:!!src.pcrel});}
   return;}
  if(mn==="jsr"){
   var dst=operand(args[1]);
   a.raw(0o004000|(regNum(args[0])<<6)|
    ((dst.mode&7)<<3)|(dst.reg&7),
    "jsr\t"+args[0]+","+args[1]);
   if(dst.ext!==undefined){
    var at4=a.words.length;
    a.words.push(dst.ext&65535);
    if(dst.sym)a.reloc.push({off:at4*2,sym:dst.sym,
     pcrel:!!dst.pcrel});}
   return;}
  if(mn==="rts"){a.raw(0o000200|regNum(args[0]||"pc"),
   "rts\t"+(args[0]||"pc"));return;}
  if(mn==="sob"){
   // label form only in hand asm
   var at5=a.words.length;
   a.raw(0o077000|(regNum(args[0])<<6),
    "sob\t"+args[0]+","+args[1]);
   a.fix.push({at:at5,label:args[1],kind:"sob"});
   return;}
  if(mn==="sys"||mn==="trap"){
   var num=args[0]==="indir"?0:
    args[0]==="exit"?1:parseInt(args[0],10);
   a.raw(0o104400|(num&255),"sys\t"+args[0]);
   return;}
  if(mn==="emt"){a.raw(0o104000|(parseInt(args[0],10)&255),
   "emt\t"+args[0]);return;}
  if(mn==="bpt"){a.raw(3,"bpt");return;}
  if(mn==="halt"){a.raw(0,"halt");return;}
  if(mn==="nop"){a.raw(0o000240,"nop");return;}
  if(mn==="cfcc"||mn==="setf"||mn==="setd"||mn==="seti"||
     mn==="setl"){
   a.raw({cfcc:0o170000,setf:0o170001,setd:0o170011,
    seti:0o170002,setl:0o170012}[mn],mn);
   return;}
  if(FP[mn]){
   var ac=0,opnd=args[0];
   if(args[1]&&/^ac\d$/.test(args[1])){
    ac=+args[1][2];}
   if(args[0]&&/^ac\d$/.test(args[0])&&args[1]){
    ac=+args[0][2];opnd=args[1];}
   var o=operand(opnd);
   a.raw(FP[mn]|(ac<<6)|((o.mode&7)<<3)|(o.reg&7),
    mn+"\t"+rest);
   if(o.ext!==undefined){
    var at6=a.words.length;
    a.words.push(o.ext&65535);
    if(o.sym)a.reloc.push({off:at6*2,sym:o.sym,
     pcrel:!!o.pcrel});}
   return;}
  fail("bad instruction "+mn);
 });
 // sob fixups
 a.fix=a.fix.filter(function(f){
  if(f.kind!=="sob")return true;
  var target=a.labels[f.label];
  if(target===undefined)fail(f.label+" undefined");
  var off=(f.at*2+2-target)/2;
  a.words[f.at]|=off&63;
  return false;});
 var obj=a.finish();
 var defined={};
 obj.syms.forEach(function(s){defined[s.name]=1;});
 var undef={};
 obj.treloc.concat(obj.dreloc).forEach(function(r){
  if(!defined[r.sym])undef[r.sym]=1;});
 Object.keys(undef).forEach(function(n){
  obj.syms.push({name:n,type:"U",value:0});});
 return obj;
}
function ccWriteOut(path,data,mode){
 var w=writeFile(path,data,false);
 if(w&&typeof w==="string")return w;
 var n=nodeAt(path);
 if(n){n.mode=mode;n.mtime=Date.now();}
 return "";
}
function runCc(args,stdin){
 var outName=null,mode="link",libs=[],defines={},inputs=[],i;
 for(i=0;i<args.length;i++){
  var a=args[i];
  if(a==="-o"){if(i+1>=args.length){lastStatus=1;
    return "cc: -o needs a name\n";}outName=args[++i];}
  else if(a.indexOf("-o")===0&&a.length>2)outName=a.slice(2);
  else if(a==="-c")mode="compile";
  else if(a==="-S")mode="asm";
  else if(a==="-E")mode="preprocess";
  else if(a==="-O"||a==="-g"||a==="-v"||a==="-p"){}
  else if(a==="-l"){if(i+1>=args.length){lastStatus=1;
    return "cc: -l needs a library\n";}libs.push(args[++i]);}
  else if(a.indexOf("-l")===0)libs.push(a.slice(2));
  else if(a.indexOf("-D")===0){
   var dv=a.slice(2),eq=dv.indexOf("=");
   if(eq>=0)defines[dv.slice(0,eq)]=dv.slice(eq+1);
   else defines[dv]="1";}
  else if(a.indexOf("-I")===0){}
  else if(a[0]==="-"&&a.length>1){lastStatus=1;
   return "cc: bad flag "+a+"\n";}
  else inputs.push(a);
 }
 if(!inputs.length){lastStatus=1;
  return "usage: cc [-c] [-S] [-E] [-O] [-o name] file.c ... [-lm]\n";}
 var sources=[],objects=[];
 for(i=0;i<inputs.length;i++){
  var inp=inputs[i],node=nodeAt(inp);
  if(!node){lastStatus=1;
   return "cc: "+inp+": cannot open\n";}
  if(node.type!=="f"){lastStatus=1;
   return "cc: "+inp+": not a file\n";}
  if(!canRead(node)){lastStatus=1;
   return "cc: "+inp+": cannot open\n";}
  if(/\.c$/.test(inp))sources.push({name:inp,text:node.content});
  else if(/\.s$/.test(inp)){
   try{objects.push(ccAssemble(node.content,inp));}
   catch(e){lastStatus=1;
    return (e&&e.asErr)?e.asErr:"as: "+inp+": "+e+"\n";}}
  else if(/\.o$/.test(inp)){
   var obj=aoutParse(node.content);
   if(!obj||obj.flag){lastStatus=1;
    return "ld: "+inp+": bad magic\n";}
   objects.push(obj);
  }
  else if(/\.a$/.test(inp)){}
  else{lastStatus=1;
   return "cc: "+inp+": unknown file type\n";}
 }
 try{
  if(mode==="preprocess"){
   var ppOut="";
   sources.forEach(function(s){
    var defs=Object.assign({},defines);
    var text=ccPreprocess(s.text,s.name,defs,0);
    ppOut+=ccExpandDefines(text,defs).replace(/\n{3,}/g,"\n\n")+"\n";});
   lastStatus=0;return ppOut;
  }
  if(mode==="asm"){
   var asmErr="";
   sources.forEach(function(s){
    var single=ccParseProgram([s],defines);
    ccCheckProgram(single,libs,false);
    var out=outName&&sources.length===1?outName:
     s.name.replace(/.*\//,"").replace(/\.c$/,".s");
    var w=ccWriteOut(out,ccAsm(single,s.name),0o644&~umaskVal);
    if(w)asmErr+=w;});
   lastStatus=asmErr?1:0;return asmErr;
  }
  if(mode==="compile"){
   var cErr="";
   sources.forEach(function(s){
    var single=ccParseProgram([s],defines);
    ccCheckProgram(single,libs,false);
    var obj=ccCompileObject(single);
    var out=outName&&sources.length===1?outName:
     s.name.replace(/.*\//,"").replace(/\.c$/,".o");
    var w=ccWriteOut(out,aoutBytes(obj,false),0o644&~umaskVal);
    if(w)cErr+=w;});
   lastStatus=cErr?1:0;return cErr;
  }
  var prog=sources.length?
   ccParseProgram(sources,defines):
   {funcs:{},globals:[],structs:{},typedefs:{},enums:{},
    protos:{}};
  if(sources.length){
   var undefinedSyms=ccCheckProgram(prog,libs,true);
   // names the .o files bring are not undefined
   var brought={};
   objects.forEach(function(o){
    o.syms.forEach(function(s){
     if(s.type!=="U"&&s.name[0]==="_")
      brought[s.name.slice(1)]=1;});});
   undefinedSyms=undefinedSyms.filter(function(s){
    return !brought[s];});
   if(undefinedSyms.length){
    lastStatus=1;
    return "ld: Undefined:\n"+undefinedSyms.map(function(s){
     return "\t_"+s;}).join("\n")+"\n";
   }
   objects.push(ccCompileObject(prog));
  }
  var linked=ccLinkProgram(prog,libs,objects);
  if(linked.undef){
   lastStatus=1;
   return "ld: Undefined:\n"+linked.undef.map(function(s){
    return "\t"+s;}).join("\n")+"\n";}
  var werr=ccWriteOut(outName||"a.out",
   aoutBytes(linked,true),0o777&~umaskVal);
  if(werr){lastStatus=1;return werr;}
  lastStatus=0;return "";
 }catch(e){
  if(e&&e.ccCompile){lastStatus=1;return e.ccCompile;}
  if(e&&e.ldErr){lastStatus=1;return e.ldErr;}
  if(e&&e.asErr){lastStatus=1;return e.asErr;}
  throw e;
 }
}

// ---- awk, a small one ----
function awkNum(v){var n=parseFloat(v);return isNaN(n)?0:n;}
function awkStr(v){
 if(typeof v==="number"){
  if(Number.isInteger(v)&&Math.abs(v)<1e15)return String(v);
  return String(Math.round(v*1e6)/1e6);
 }
 return v===undefined||v===null?"":String(v);
}
function awkTruthy(v){
 if(typeof v==="number")return v!==0;
 if(v===undefined||v===null||v==="")return false;
 if(/^-?\d*\.?\d+$/.test(String(v).trim()))return awkNum(v)!==0;
 return true;
}
function runAwk(args,stdin){
 var fs=" ",prog=null,files=[],assigns=[],i=0;
 for(;i<args.length;i++){
  var a=args[i];
  if(a==="-F"){if(i+1>=args.length)return "usage: awk [-F c] 'program' [file ...]\n";fs=args[++i];}
  else if(a.indexOf("-F")===0&&a.length>2)fs=a.slice(2);
  else if(a==="-f"){if(i+1>=args.length)return "usage: awk -f progfile [file ...]\n";
   var pf=nodeAt(args[++i]);if(!pf||pf.type!=="f")return "awk: "+args[i]+": cannot open\n";prog=pf.content;}
  else if(a[0]==="-"&&a.length>1&&prog===null)return "awk: "+a+": unknown option\nusage: awk [-F c] 'program' [file ...]\n";
  else break;
 }
 if(prog===null){if(i>=args.length)return "usage: awk [-F c] 'program' [file ...]\n";prog=args[i++];}
 for(;i<args.length;i++){
  if(/^[A-Za-z_]\w*=/.test(args[i]))assigns.push(args[i]);
  else files.push(args[i]);
 }
 // tokenize program
 var toks=[],p=0;
 while(p<prog.length){
  var c=prog[p];
  if(/\s/.test(c)){p++;continue;}
  if(c==="#"){while(p<prog.length&&prog[p]!=="\n")p++;continue;}
  if(c==='"'){var s="";p++;
   while(p<prog.length&&prog[p]!=='"'){
    if(prog[p]==="\\"&&p+1<prog.length){var e=prog[++p];
     s+=e==="n"?"\n":e==="t"?"\t":e==="r"?"\r":e;}
    else s+=prog[p];
    p++;}
   if(p>=prog.length)return "awk: unterminated string\n";
   p++;toks.push({t:"str",v:s});continue;}
  if(c==="/"){
   // regex or divide: regex if previous token cannot end an expression
   var prev=toks[toks.length-1];
   var canDiv=prev&&(prev.t==="num"||prev.t==="str"||prev.t==="name"||prev.v===")"||prev.v==="]"||prev.v==="++"||prev.v==="--");
   if(!canDiv){var re="",inClass=false;p++;
    while(p<prog.length&&(prog[p]!=="/"||inClass)){
     if(prog[p]==="\\"&&p+1<prog.length){re+=prog[p]+prog[p+1];p+=2;continue;}
     if(prog[p]==="[")inClass=true;if(prog[p]==="]")inClass=false;
     re+=prog[p++];}
    if(p>=prog.length)return "awk: unterminated regex\n";
    p++;toks.push({t:"regex",v:re});continue;}
  }
  if(/[0-9]/.test(c)||(c==="."&&/[0-9]/.test(prog[p+1]||""))){
   var nm=prog.slice(p).match(/^\d*\.?\d+([eE][+-]?\d+)?/)[0];
   toks.push({t:"num",v:parseFloat(nm)});p+=nm.length;continue;}
  if(/[A-Za-z_]/.test(c)){
   var id=prog.slice(p).match(/^[A-Za-z_]\w*/)[0];
   toks.push({t:"name",v:id});p+=id.length;continue;}
  var two=prog.slice(p,p+2);
  if(["++","--","+=","-=","*=","/=","%=","==","!=","<=",">=","&&","||","!~","^="].indexOf(two)>=0){
   toks.push({t:"op",v:two});p+=2;continue;}
  if("{}()[];,?:+-*/%^<>!=~$".indexOf(c)>=0){toks.push({t:"op",v:c});p++;continue;}
  return "awk: syntax error near "+c+"\n";
 }
 toks.push({t:"eof",v:""});
 var ti=0;
 function peek(){return toks[ti];}
 function next(){return toks[ti++];}
 function expect(v){if(peek().v!==v)throw "awk: syntax error, expected "+v+"\n";ti++;}
 function isOp(v){return peek().t==="op"&&peek().v===v;}
 // expression parser, builds little trees
 function parseExpr(){return parseAssign();}
 function parseAssign(){
  var left=parseTernary();
  if(peek().t==="op"&&["=","+=","-=","*=","/=","%=","^="].indexOf(peek().v)>=0){
   var op=next().v;return{kind:"assign",op:op,left:left,right:parseAssign()};}
  return left;
 }
 function parseTernary(){
  var c=parseOr();
  if(isOp("?")){next();var a=parseExpr();expect(":");return{kind:"tern",c:c,a:a,b:parseTernary()};}
  return c;
 }
 function binLevel(sub,ops){
  var l=sub();
  while(peek().t==="op"&&ops.indexOf(peek().v)>=0){
   var op=next().v;l={kind:"bin",op:op,l:l,r:sub()};}
  return l;
 }
 function parseOr(){return binLevel(parseAnd,["||"]);}
 function parseAnd(){return binLevel(parseMatch,["&&"]);}
 function parseMatch(){return binLevel(parseCmp,["~","!~"]);}
 function parseCmp(){return binLevel(parseConcat,["==","!=","<","<=",">",">="]);}
 function startsPrimary(tk){
  return tk.t==="num"||tk.t==="str"||tk.t==="name"||tk.t==="regex"||
   (tk.t==="op"&&["(","$","++","--","!","-","+"].indexOf(tk.v)>=0);
 }
 function parseConcat(){
  var l=parseAdd();
  while(startsPrimary(peek())&&!(peek().t==="name"&&["in"].indexOf(peek().v)>=0))
   l={kind:"bin",op:"cat",l:l,r:parseAdd()};
  return l;
 }
 function parseAdd(){return binLevel(parseMul,["+","-"]);}
 function parseMul(){return binLevel(parsePow,["*","/","%"]);}
 function parsePow(){
  var l=parseUnary();
  if(isOp("^")){next();return{kind:"bin",op:"^",l:l,r:parsePow()};}
  return l;
 }
 function parseUnary(){
  if(peek().t==="op"&&["!","-","+"].indexOf(peek().v)>=0)
   return{kind:"un",op:next().v,e:parseUnary()};
  if(peek().t==="op"&&(peek().v==="++"||peek().v==="--"))
   return{kind:"pre",op:next().v,e:parseUnary()};
  var e=parsePrimary();
  if(peek().t==="op"&&(peek().v==="++"||peek().v==="--"))
   e={kind:"post",op:next().v,e:e};
  return e;
 }
 function parsePrimary(){
  var tk=next();
  if(tk.t==="num")return{kind:"num",v:tk.v};
  if(tk.t==="str")return{kind:"str",v:tk.v};
  if(tk.t==="regex")return{kind:"regex",v:tk.v};
  if(tk.t==="op"&&tk.v==="$")return{kind:"field",e:parseUnary()};
  if(tk.t==="op"&&tk.v==="("){
   var e=parseExpr();
   if(peek().t==="name"&&peek().v==="in"){next();var arr=next();
    if(arr.t!=="name")throw "awk: syntax error\n";
    expect(")");return{kind:"in",e:e,arr:arr.v};}
   expect(")");return e;}
  if(tk.t==="name"){
   if(isOp("(")){next();var callArgs=[];
    if(!isOp(")")){callArgs.push(parseExpr());
     while(isOp(",")){next();callArgs.push(parseExpr());}}
    expect(")");return{kind:"call",name:tk.v,args:callArgs};}
   if(isOp("[")){next();var idx=parseExpr();expect("]");
    return{kind:"elem",name:tk.v,idx:idx};}
   return{kind:"var",name:tk.v};
  }
  throw "awk: syntax error\n";
 }
 function parseStmt(){
  var tk=peek();
  if(tk.t==="op"&&tk.v==="{"){next();var body=[];
   while(!isOp("}")&&peek().t!=="eof"){body.push(parseStmt());
    while(isOp(";"))next();}
   expect("}");return{kind:"block",body:body};}
  if(tk.t==="name"&&tk.v==="if"){next();expect("(");var c=parseExpr();expect(")");
   var then=parseStmt(),els=null;
   while(isOp(";"))next();
   if(peek().t==="name"&&peek().v==="else"){next();els=parseStmt();}
   return{kind:"if",c:c,then:then,els:els};}
  if(tk.t==="name"&&tk.v==="while"){next();expect("(");var wc=parseExpr();expect(")");
   return{kind:"while",c:wc,body:parseStmt()};}
  if(tk.t==="name"&&tk.v==="for"){next();expect("(");
   // for (k in a) or for (init; cond; step)
   var save=ti,first=null;
   try{first=parseExpr();}catch(e){first=null;}
   if(first&&first.kind==="var"&&peek().t==="name"&&peek().v==="in"){
    next();var arrTok=next();expect(")");
    return{kind:"forin",name:first.name,arr:arrTok.v,body:parseStmt()};}
   ti=save;
   var init=isOp(";")?null:parseExpr();expect(";");
   var cond=isOp(";")?null:parseExpr();expect(";");
   var step=isOp(")")?null:parseExpr();expect(")");
   return{kind:"for",init:init,cond:cond,step:step,body:parseStmt()};}
  if(tk.t==="name"&&(tk.v==="print"||tk.v==="printf")){
   var which=next().v,pargs=[];
   if(startsPrimary(peek())&&!isOp("}")){
    pargs.push(parseExpr());
    while(isOp(",")){next();pargs.push(parseExpr());}}
   return{kind:which,args:pargs};}
  if(tk.t==="name"&&tk.v==="next"){next();return{kind:"next"};}
  if(tk.t==="name"&&tk.v==="exit"){next();
   var code=startsPrimary(peek())&&!isOp("}")?parseExpr():null;
   return{kind:"exit",code:code};}
  if(tk.t==="name"&&tk.v==="delete"){next();var nm=next();
   if(nm.t!=="name")throw "awk: syntax error\n";
   if(isOp("[")){next();var ix=parseExpr();expect("]");
    return{kind:"delete",name:nm.v,idx:ix};}
   return{kind:"delete",name:nm.v,idx:null};}
  if(tk.t==="name"&&tk.v==="break"){next();return{kind:"break"};}
  if(tk.t==="name"&&tk.v==="continue"){next();return{kind:"continue"};}
  if(isOp(";")){next();return{kind:"empty"};}
  return{kind:"expr",e:parseExpr()};
 }
 var rules=[];
 try{
  while(peek().t!=="eof"){
   while(isOp(";"))next();
   if(peek().t==="eof")break;
   var pat=null,pat2=null;
   if(peek().t==="name"&&(peek().v==="BEGIN"||peek().v==="END"))pat=next().v;
   else if(!isOp("{")){
    pat=parseExpr();
    if(isOp(",")){next();pat2=parseExpr();}
   }
   var action=null;
   if(isOp("{"))action=parseStmt();
   rules.push({pat:pat,pat2:pat2,action:action,inRange:false});
   while(isOp(";"))next();
  }
 }catch(e){lastStatus=1;return typeof e==="string"?e:"awk: syntax error\n";}
 // runtime
 var vars={FS:fs,OFS:" ",ORS:"\n",NR:0,NF:0,FILENAME:"-"},arrays={};
 assigns.forEach(function(kv){var j=kv.indexOf("=");vars[kv.slice(0,j)]=kv.slice(j+1);});
 var fields=[],record="",out="",exitCode=null,stop=false;
 function setRecord(line){
  record=line;
  var sep=awkStr(vars.FS);
  if(sep===" "){var t=line.replace(/^\s+|\s+$/g,"");fields=t?t.split(/\s+/):[];}
  else if(sep===""){fields=line.split("");}
  else{
   var re;try{re=new RegExp(sep);}catch(e){re=new RegExp(sep.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));}
   fields=line.split(re);}
  vars.NF=fields.length;
 }
 function rebuild(){record=fields.join(awkStr(vars.OFS));vars.NF=fields.length;}
 function getVar(name){
  if(name==="NF")return fields.length;
  if(name==="NR")return vars.NR;
  return vars[name]===undefined?"":vars[name];
 }
 function setVar(name,v){
  if(name==="NF"){var n=awkNum(v)|0;
   while(fields.length<n)fields.push("");fields.length=Math.max(0,n);rebuild();return;}
  vars[name]=v;
 }
 function lvalue(node){
  if(node.kind==="var")return{
   get:function(){return getVar(node.name);},
   set:function(v){setVar(node.name,v);}};
  if(node.kind==="elem"){
   var key=awkStr(evalE(node.idx));
   if(!arrays[node.name])arrays[node.name]={};
   return{get:function(){var v=arrays[node.name][key];return v===undefined?"":v;},
          set:function(v){arrays[node.name][key]=v;}};}
  if(node.kind==="field"){
   var idx=awkNum(evalE(node.e))|0;
   return{get:function(){return idx===0?record:(fields[idx-1]===undefined?"":fields[idx-1]);},
          set:function(v){
           if(idx===0){setRecord(awkStr(v));return;}
           if(idx<0)throw "awk: negative field\n";
           while(fields.length<idx)fields.push("");
           fields[idx-1]=awkStr(v);rebuild();}};}
  throw "awk: cannot assign\n";
 }
 function evalE(node){
  var l,r;
  switch(node.kind){
   case "num":return node.v;
   case "str":return node.v;
   case "regex":return new RegExp(node.v).test(record)?1:0;
   case "var":return getVar(node.name);
   case "elem":case "field":return lvalue(node).get();
   case "in":return arrays[node.arr]&&
     Object.prototype.hasOwnProperty.call(arrays[node.arr],awkStr(evalE(node.e)))?1:0;
   case "pre":l=lvalue(node.e);r=awkNum(l.get())+(node.op==="++"?1:-1);l.set(r);return r;
   case "post":l=lvalue(node.e);r=awkNum(l.get());l.set(r+(node.op==="++"?1:-1));return r;
   case "un":r=evalE(node.e);
    return node.op==="!"?(awkTruthy(r)?0:1):node.op==="-"?-awkNum(r):awkNum(r);
   case "tern":return awkTruthy(evalE(node.c))?evalE(node.a):evalE(node.b);
   case "assign":l=lvalue(node.left);r=evalE(node.right);
    if(node.op!=="="){var cur=awkNum(l.get()),rv=awkNum(r);
     r=node.op==="+="?cur+rv:node.op==="-="?cur-rv:node.op==="*="?cur*rv:
       node.op==="/="?(rv===0?0:cur/rv):node.op==="%="?(rv===0?0:cur%rv):Math.pow(cur,rv);}
    l.set(r);return r;
   case "call":return awkCall(node);
   case "bin":
    if(node.op==="&&")return awkTruthy(evalE(node.l))&&awkTruthy(evalE(node.r))?1:0;
    if(node.op==="||")return awkTruthy(evalE(node.l))||awkTruthy(evalE(node.r))?1:0;
    l=evalE(node.l);r=evalE(node.r);
    if(node.op==="cat")return awkStr(l)+awkStr(r);
    if(node.op==="~"||node.op==="!~"){
     var pat=node.r.kind==="regex"?node.r.v:awkStr(r),hit;
     try{hit=new RegExp(pat).test(awkStr(l));}catch(e){hit=false;}
     return (node.op==="~"?hit:!hit)?1:0;}
    if(["==","!=","<","<=",">",">="].indexOf(node.op)>=0){
     var bothNum=(typeof l==="number"||/^-?\d*\.?\d+$/.test(awkStr(l)))&&
                 (typeof r==="number"||/^-?\d*\.?\d+$/.test(awkStr(r)));
     var a=bothNum?awkNum(l):awkStr(l),b=bothNum?awkNum(r):awkStr(r);
     return (node.op==="=="?a===b:node.op==="!="?a!==b:node.op==="<"?a<b:
             node.op==="<="?a<=b:node.op===">"?a>b:a>=b)?1:0;}
    var x=awkNum(l),y=awkNum(r);
    return node.op==="+"?x+y:node.op==="-"?x-y:node.op==="*"?x*y:
     node.op==="/"? (y===0?0:x/y):node.op==="%"?(y===0?0:x%y):Math.pow(x,y);
  }
  return "";
 }
 function awkCall(node){
  var a=node.args.map(evalE),name=node.name;
  switch(name){
   case "length":return awkStr(a.length?a[0]:record).length;
   case "substr":return awkStr(a[0]).substr(Math.max(0,(awkNum(a[1])|0)-1),
     a.length>2?awkNum(a[2])|0:undefined);
   case "index":return awkStr(a[0]).indexOf(awkStr(a[1]))+1;
   case "split":{
    if(node.args.length<2||node.args[1].kind!=="var")throw "awk: split needs an array\n";
    var sep=a.length>2?awkStr(a[2]):awkStr(vars.FS),parts;
    if(sep===" "){var t=awkStr(a[0]).replace(/^\s+|\s+$/g,"");parts=t?t.split(/\s+/):[];}
    else parts=awkStr(a[0]).split(new RegExp(sep));
    var arr={};parts.forEach(function(v,ix){arr[ix+1]=v;});
    arrays[node.args[1].name]=arr;return parts.length;}
   case "sprintf":return awkPrintf(awkStr(a[0]),a.slice(1));
   case "int":return Math.trunc(awkNum(a[0]));
   case "sqrt":return Math.sqrt(awkNum(a[0]));
   case "exp":return Math.exp(awkNum(a[0]));
   case "log":return Math.log(awkNum(a[0]));
   case "sin":return Math.sin(awkNum(a[0]));
   case "cos":return Math.cos(awkNum(a[0]));
   case "atan2":return Math.atan2(awkNum(a[0]),awkNum(a[1]));
   case "rand":return Math.random();
   case "srand":return 0;
   case "sub":case "gsub":{
    if(node.args.length<2)throw "awk: "+name+" needs arguments\n";
    var pat=node.args[0].kind==="regex"?node.args[0].v:awkStr(a[0]);
    var repl=awkStr(a[1]).replace(/&/g,"\u0001");
    var target=node.args.length>2?lvalue(node.args[2]):
      {get:function(){return record;},set:function(v){setRecord(v);}};
    var count=0,re2;
    try{re2=new RegExp(pat,name==="gsub"?"g":"");}catch(e){return 0;}
    var newVal=awkStr(target.get()).replace(re2,function(m){
     count++;return repl.replace(/\u0001/g,m);});
    target.set(newVal);return count;}
  }
  throw "awk: unknown function "+name+"\n";
 }
 function awkPrintf(fmt,vals){
  var vi=0;
  return fmt.replace(/%([-+ 0#]*)(\d+)?(?:\.(\d+))?([dsfcoxXeEgG%])/g,
   function(m,fl,w,prec,conv){
    if(conv==="%")return "%";
    var v=vals[vi++];
    var s;
    if(conv==="d"||conv==="i")s=String(Math.trunc(awkNum(v)));
    else if(conv==="f")s=awkNum(v).toFixed(prec===undefined?6:+prec);
    else if(conv==="e"||conv==="E")s=awkNum(v).toExponential(prec===undefined?6:+prec);
    else if(conv==="g"||conv==="G")s=String(awkNum(v));
    else if(conv==="c")s=typeof v==="number"?String.fromCharCode(v):awkStr(v).charAt(0);
    else if(conv==="x"||conv==="X")s=(Math.trunc(awkNum(v))>>>0).toString(16);
    else if(conv==="o")s=(Math.trunc(awkNum(v))>>>0).toString(8);
    else{s=awkStr(v);if(prec!==undefined)s=s.slice(0,+prec);}
    if(conv==="X")s=s.toUpperCase();
    if(w&&s.length<+w)
     s=fl.indexOf("-")>=0?s.padEnd(+w):s.padStart(+w,fl.indexOf("0")>=0&&conv!=="s"?"0":" ");
    return s;});
 }
 function execStmt(node){
  var guard=0;
  switch(node.kind){
   case "empty":return;
   case "block":for(var i=0;i<node.body.length;i++)execStmt(node.body[i]);return;
   case "print":
    out+=(node.args.length?node.args.map(function(e){return awkStr(evalE(e));})
      .join(awkStr(vars.OFS)):record)+awkStr(vars.ORS);return;
   case "printf":
    if(node.args.length)out+=awkPrintf(awkStr(evalE(node.args[0])),
      node.args.slice(1).map(evalE));return;
   case "expr":evalE(node.e);return;
   case "if":if(awkTruthy(evalE(node.c)))execStmt(node.then);
    else if(node.els)execStmt(node.els);return;
   case "while":while(awkTruthy(evalE(node.c))){
     if(++guard>100000)throw "awk: loop too long\n";
     try{execStmt(node.body);}catch(e){
      if(e&&e.awkBreak)break;if(e&&e.awkContinue)continue;throw e;}}return;
   case "for":
    if(node.init)evalE(node.init);
    while(!node.cond||awkTruthy(evalE(node.cond))){
     if(++guard>100000)throw "awk: loop too long\n";
     try{execStmt(node.body);}catch(e){
      if(e&&e.awkBreak)break;if(!(e&&e.awkContinue))throw e;}
     if(node.step)evalE(node.step);}
    return;
   case "forin":{
    var keys=Object.keys(arrays[node.arr]||{});
    for(var ki=0;ki<keys.length;ki++){
     setVar(node.name,keys[ki]);
     try{execStmt(node.body);}catch(e){
      if(e&&e.awkBreak)break;if(!(e&&e.awkContinue))throw e;}}
    return;}
   case "next":throw{awkNext:true};
   case "exit":exitCode=node.code?awkNum(evalE(node.code))|0:0;
    throw{awkExit:true};
   case "delete":
    if(node.idx===null)arrays[node.name]={};
    else if(arrays[node.name])delete arrays[node.name][awkStr(evalE(node.idx))];
    return;
   case "break":throw{awkBreak:true};
   case "continue":throw{awkContinue:true};
  }
 }
 function runRules(kind){
  for(var ri=0;ri<rules.length;ri++){
   var rule=rules[ri];
   if(kind==="BEGIN"||kind==="END"){
    if(rule.pat===kind&&rule.action)execStmt(rule.action);
    continue;}
   if(rule.pat==="BEGIN"||rule.pat==="END")continue;
   var match;
   if(rule.pat===null)match=true;
   else if(rule.pat2){
    if(!rule.inRange){match=awkTruthy(evalE(rule.pat));if(match)rule.inRange=true;}
    else{match=true;if(awkTruthy(evalE(rule.pat2)))rule.inRange=false;}
   }else match=awkTruthy(evalE(rule.pat));
   if(match){
    if(rule.action)execStmt(rule.action);
    else out+=record+awkStr(vars.ORS);
   }
  }
 }
 try{
  runRules("BEGIN");
  if(!stop){
   var inputs=files.length?files:[null];
   for(var fi=0;fi<inputs.length&&exitCode===null;fi++){
    var text=stdin||"",fname="-";
    if(inputs[fi]){
     var fn=nodeAt(inputs[fi]);
     if(!fn||fn.type!=="f"||!canRead(fn)){out+="awk: "+inputs[fi]+": cannot open\n";lastStatus=1;continue;}
     text=fn.content;fname=inputs[fi];}
    vars.FILENAME=fname;
    var ls=linesOf(text);
    for(var li=0;li<ls.length;li++){
     vars.NR++;setRecord(ls[li]);
     try{runRules("main");}
     catch(e){if(e&&e.awkNext)continue;throw e;}
     if(exitCode!==null)break;
    }
   }
  }
  try{runRules("END");}catch(e){if(!(e&&e.awkExit))throw e;}
 }catch(e){
  if(e&&e.awkExit){/* fall through */}
  else if(typeof e==="string"){lastStatus=1;return out+e;}
  else throw e;
 }
 lastStatus=exitCode===null?(lastStatus===1?1:0):exitCode;
 return out;
}

// ---- sed, a small one ----
function runSed(args,stdin){
 var quiet=false,scripts=[],files=[],i=0;
 for(;i<args.length;i++){
  var a=args[i];
  if(a==="-n")quiet=true;
  else if(a==="-e"){if(i+1>=args.length)return "usage: sed [-n] script [file ...]\n";scripts.push(args[++i]);}
  else if(a==="-f"){if(i+1>=args.length)return "usage: sed -f scriptfile [file ...]\n";
   var sf=nodeAt(args[++i]);if(!sf||sf.type!=="f"||!canRead(sf))return "sed: "+args[i]+": cannot open\n";scripts.push(sf.content);}
  else if(a[0]==="-"&&a.length>1&&!scripts.length)
   return "sed: "+a+": unknown option\nusage: sed [-n] script [file ...]\n";
  else break;
 }
 if(!scripts.length){
  if(i>=args.length)return "usage: sed [-n] script [file ...]\n";
  scripts.push(args[i++]);}
 files=args.slice(i);
 var src=scripts.join("\n");
 // parse commands
 var cmds=[],labels={},pos=0;
 function skipSpace(){while(pos<src.length&&/[ \t]/.test(src[pos]))pos++;}
 function parseAddr(){
  skipSpace();
  if(pos>=src.length)return null;
  var c=src[pos];
  if(/[0-9]/.test(c)){var n=src.slice(pos).match(/^\d+/)[0];pos+=n.length;return{num:+n};}
  if(c==="$"){pos++;return{last:true};}
  if(c==="/"){pos++;var re="";
   while(pos<src.length&&src[pos]!=="/"){
    if(src[pos]==="\\"&&pos+1<src.length){re+=src[pos]+src[pos+1];pos+=2;}
    else re+=src[pos++];}
   if(pos>=src.length)throw "sed: unterminated address\n";
   pos++;return{regex:re};}
  return null;
 }
 function parseDelimited(delim){
  if(delim===undefined)delim=src[pos++];
  var s="";
  while(pos<src.length&&src[pos]!==delim){
   if(src[pos]==="\\"&&pos+1<src.length){
    if(src[pos+1]===delim){s+=delim;pos+=2;}
    else{s+=src[pos]+src[pos+1];pos+=2;}}
   else s+=src[pos++];}
  if(pos>=src.length)throw "sed: unterminated substitute\n";
  pos++;return s;
 }
 function parseCmds(endBrace){
  while(pos<src.length){
   skipSpace();
   if(pos>=src.length)break;
   if(src[pos]==="\n"||src[pos]===";"){pos++;continue;}
   if(src[pos]==="#"){while(pos<src.length&&src[pos]!=="\n")pos++;continue;}
   if(src[pos]==="}"){
    if(endBrace){pos++;return;}
    throw "sed: unexpected }\n";}
   var a1=parseAddr(),a2=null;
   skipSpace();
   if(a1&&src[pos]===","){pos++;a2=parseAddr();
    if(!a2)throw "sed: bad address\n";}
   skipSpace();
   var neg=false;
   if(src[pos]==="!"){neg=true;pos++;skipSpace();}
   if(pos>=src.length)throw "sed: missing command\n";
   var c=src[pos++];
   if(c==="{"){
    var start=cmds.length;
    cmds.push({cmd:"{",a1:a1,a2:a2,neg:neg,inRange:false});
    parseCmds(true);
    cmds.push({cmd:"}",jump:start});
    cmds[start].jump=cmds.length-1;
    continue;}
   if(c===":"){skipSpace();var lab="";
    while(pos<src.length&&/[A-Za-z0-9_]/.test(src[pos]))lab+=src[pos++];
    labels[lab]=cmds.length;continue;}
   if(c==="s"){
    if(pos>=src.length)throw "sed: bad substitute\n";
    var sdelim=src[pos],pat=parseDelimited(),rep=parseDelimited(sdelim),flags="";
    while(pos<src.length&&/[a-z0-9]/.test(src[pos]))flags+=src[pos++];
    cmds.push({cmd:"s",a1:a1,a2:a2,neg:neg,pat:pat,rep:rep,flags:flags,inRange:false});
    continue;}
   if(c==="y"){
    var ydelim=src[pos],from=parseDelimited(),to=parseDelimited(ydelim);
    cmds.push({cmd:"y",a1:a1,a2:a2,neg:neg,from:from,to:to,inRange:false});
    continue;}
   if(c==="a"||c==="i"||c==="c"){
    if(src[pos]==="\\")pos++;
    var text="";
    if(src[pos]==="\n")pos++;
    while(pos<src.length&&src[pos]!=="\n")text+=src[pos++];
    cmds.push({cmd:c,a1:a1,a2:a2,neg:neg,text:text,inRange:false});
    continue;}
   if(c==="b"||c==="t"){
    skipSpace();var lab2="";
    while(pos<src.length&&/[A-Za-z0-9_]/.test(src[pos]))lab2+=src[pos++];
    cmds.push({cmd:c,a1:a1,a2:a2,neg:neg,label:lab2,inRange:false});
    continue;}
   if("dpnqNhHgGx=".indexOf(c)>=0){
    cmds.push({cmd:c,a1:a1,a2:a2,neg:neg,inRange:false});continue;}
   throw "sed: unknown command: "+c+"\n";
  }
  if(endBrace)throw "sed: missing }\n";
 }
 try{parseCmds(false);}
 catch(e){lastStatus=1;return typeof e==="string"?e:"sed: syntax error\n";}
 function bre(pat){
  var out2="";
  for(var bi=0;bi<pat.length;bi++){
   var bc=pat[bi];
   if(bc==="\\"&&bi+1<pat.length){
    var bn=pat[++bi];
    if("(){}+?|".indexOf(bn)>=0)out2+=bn;
    else if(bn==="n")out2+="\n";
    else if(bn==="t")out2+="\t";
    else out2+="\\"+bn;
   }else if("+?|(){}".indexOf(bc)>=0)out2+="\\"+bc;
   else out2+=bc;
  }
  return out2;
 }
 var inputs=files.length?files:[null],out="";
 for(var fi=0;fi<inputs.length;fi++){
  var text=stdin||"";
  if(inputs[fi]){
   var fn=nodeAt(inputs[fi]);
   if(!fn||fn.type!=="f"||!canRead(fn)){out+="sed: "+inputs[fi]+": cannot open\n";lastStatus=1;continue;}
   text=fn.content;}
  var ls=linesOf(text),hold="",quit=false;
  cmds.forEach(function(cm){cm.inRange=false;});
  for(var li=0;li<ls.length&&!quit;li++){
   var pattern=ls[li],deleted=false,subbed=false,appendix=[];
   function addrHit(addr){
    if(!addr)return true;
    if(addr.num!==undefined)return li+1===addr.num;
    if(addr.last)return li===ls.length-1;
    try{return new RegExp(bre(addr.regex)).test(pattern);}catch(e){return false;}
   }
   function selected(cm){
    var hit;
    if(cm.a1&&cm.a2){
     if(!cm.inRange){hit=addrHit(cm.a1);if(hit)cm.inRange=true;}
     else{hit=true;if(addrHit(cm.a2))cm.inRange=false;}
    }else hit=addrHit(cm.a1);
    return cm.neg?!hit:hit;
   }
   var ci=0,guard=0;
   while(ci<cmds.length){
    if(++guard>10000)break;
    var cm=cmds[ci];
    if(cm.cmd==="}"){ci++;continue;}
    if(!selected(cm)){
     ci=cm.cmd==="{"?cm.jump+1:ci+1;continue;}
    switch(cm.cmd){
     case "{":ci++;break;
     case "d":deleted=true;ci=cmds.length;break;
     case "p":out+=pattern+"\n";ci++;break;
     case "=":out+=(li+1)+"\n";ci++;break;
     case "q":
      if(!quiet&&!deleted)out+=pattern+"\n";
      appendix.forEach(function(t){out+=t+"\n";});
      quit=true;deleted=true;ci=cmds.length;break;
     case "n":
      if(!quiet)out+=pattern+"\n";
      appendix.forEach(function(t){out+=t+"\n";});appendix=[];
      if(li+1<ls.length){li++;pattern=ls[li];subbed=false;}
      else{deleted=true;ci=cmds.length;break;}
      ci++;break;
     case "N":
      if(li+1<ls.length){li++;pattern+="\n"+ls[li];}
      ci++;break;
     case "h":hold=pattern;ci++;break;
     case "H":hold=hold?hold+"\n"+pattern:pattern;ci++;break;
     case "g":pattern=hold;ci++;break;
     case "G":pattern=pattern+"\n"+hold;ci++;break;
     case "x":var tmp=pattern;pattern=hold;hold=tmp;ci++;break;
     case "a":appendix.push(cm.text);ci++;break;
     case "i":out+=cm.text+"\n";ci++;break;
     case "c":
      if(!cm.a2||!cm.inRange)out+=cm.text+"\n";
      deleted=true;ci=cmds.length;break;
     case "y":
      pattern=pattern.split("").map(function(ch){
       var ix=cm.from.indexOf(ch);return ix>=0?(cm.to[ix]||ch):ch;}).join("");
      ci++;break;
     case "b":
      ci=cm.label&&labels[cm.label]!==undefined?labels[cm.label]:cmds.length;break;
     case "t":
      if(subbed){subbed=false;
       ci=cm.label&&labels[cm.label]!==undefined?labels[cm.label]:cmds.length;}
      else ci++;break;
     case "s":{
      var re;
      try{re=new RegExp(bre(cm.pat),(cm.flags.indexOf("g")>=0||/\d/.test(cm.flags))?"g":"");}
      catch(e){re=null;}
      if(re){
       var nth=/\d/.test(cm.flags)?+cm.flags.match(/\d/)[0]:0,seen=0;
       var before=pattern;
       pattern=pattern.replace(re,function(){
        var m=arguments[0],groups=[].slice.call(arguments,1,-2);
        seen++;
        if(nth&&seen!==nth)return m;
        var rep=cm.rep.replace(/&/g,"\u0001")
          .replace(/\\([1-9])/g,function(_,d){return groups[+d-1]||"";})
          .replace(/\u0001/g,m)
          .replace(/\\n/g,"\n").replace(/\\t/g,"\t");
        return rep;});
       if(pattern!==before){
        subbed=true;
        if(cm.flags.indexOf("p")>=0)out+=pattern+"\n";
       }
      }
      ci++;break;}
     default:ci++;
    }
   }
   if(!deleted&&!quiet)out+=pattern+"\n";
   appendix.forEach(function(t){out+=t+"\n";});
  }
 }
 if(lastStatus!==1)lastStatus=0;
 return out;
}

// ---- sh, Bourne 1979 style. no bash, no fish ----
var exported={HOME:1,PATH:1,USER:1,LOGNAME:1,SHELL:1,TERM:1,PWD:1};
var shFuncs={},shPos=[],shName="sh",shPid=42,bgPid="",scriptDepth=0,funcDepth=0;
var xtrace=false,errexit=false,readonlyVars={},trap0=null,loopDepth=0;
function shErr(m){return "sh: "+m+"\n";}
function globMatch(pat,str){
 var re="^";
 for(var i=0;i<pat.length;i++){
  var c=pat[i];
  if(c==="*")re+=".*";
  else if(c==="?")re+=".";
  else if(c==="["){
   var j=i+1;if(pat[j]==="!"||pat[j]==="^")j++;
   if(pat[j]==="]")j++;
   while(j<pat.length&&pat[j]!=="]")j++;
   if(j>=pat.length)re+="\\[";
   else{var cls=pat.slice(i+1,j);
    if(cls[0]==="!")cls="^"+cls.slice(1);
    re+="["+cls.replace(/\\/g,"\\\\")+"]";i=j;}
  }
  else re+=c.replace(/[.+^${}()|\\]/g,"\\$&");
 }
 try{return new RegExp(re+"$").test(str);}catch(e){return false;}
}
function globExpand(pat){
 var absolute=pat[0]==="/";
 var comps=pat.split("/").filter(function(x){return x!=="";});
 var cur=[{path:absolute?"/":".",node:nodeAt(absolute?"/":".")}];
 for(var ci=0;ci<comps.length;ci++){
  var comp=comps[ci],nextCur=[];
  cur.forEach(function(ent){
   if(!ent.node||ent.node.type!=="d")return;
   if(/[*?[]/.test(comp)){
    if(!canRead(ent.node))return;
    Object.keys(ent.node.children).sort().forEach(function(name){
     if(name[0]==="."&&comp[0]!==".")return;
     if(globMatch(comp,name))
      nextCur.push({path:ent.path==="."?name:(ent.path==="/" ?"/"+name:ent.path+"/"+name),
        node:ent.node.children[name]});
    });
   }else{
    var child=comp==="."?ent.node:comp===".."?(nodeAt(ent.path+"/..")||ent.node):ent.node.children[comp];
    if(child)nextCur.push({path:ent.path==="."?comp:(ent.path==="/" ?"/"+comp:ent.path+"/"+comp),node:child});
   }
  });
  cur=nextCur;
  if(!cur.length)return null;
 }
 return cur.map(function(e){return e.path;});
}
// tokenizer. a word is segments: {s, q} q:0 bare 1 'x' 2 "x" 3 \x 4 `x`
function shTokenize(text){
 var toks=[],i=0,pendingHeredocs=[];
 function isBlank(c){return c===" "||c==="\t"||c==="\r";}
 while(i<text.length){
  var c=text[i];
  if(isBlank(c)){i++;continue;}
  if(c==="#"){while(i<text.length&&text[i]!=="\n")i++;continue;}
  if(c==="\\"&&text[i+1]==="\n"){i+=2;continue;}
  if(c==="\n"){
   i++;toks.push({t:"\n"});
   pendingHeredocs.forEach(function(hd){
    var body="";
    while(i<text.length){
     var eol=text.indexOf("\n",i);
     if(eol<0)eol=text.length;
     var line=text.slice(i,eol);
     i=eol<text.length?eol+1:eol;
     var cmp=hd.stripTabs?line.replace(/^\t+/,""):line;
     if(cmp===hd.delim)break;
     body+=(hd.stripTabs?line.replace(/^\t+/,""):line)+"\n";
    }
    hd.token.body=body;
   });
   pendingHeredocs=[];
   continue;}
  if(c===";"&&text[i+1]===";"){toks.push({t:";;"});i+=2;continue;}
  if(c==="&"&&text[i+1]==="&"){toks.push({t:"&&"});i+=2;continue;}
  if(c==="|"&&text[i+1]==="|"){toks.push({t:"||"});i+=2;continue;}
  if(c===";"||c==="&"||c==="|"||c==="("||c===")"){toks.push({t:c});i++;continue;}
  if((c==="{"||c==="}")&&(i+1>=text.length||/[\s;|&()]/.test(text[i+1]))){
   toks.push({t:c});i++;continue;}
  // redirections, with optional fd digit
  var rm=text.slice(i).match(/^(\d)?(<<-|<<|>>|>&|<&|<>|>|<)(\d|-|&)?/);
  if(rm&&(c==="<"||c===">"||/\d/.test(c))){
   var op=rm[2],fd=rm[1]!==undefined?+rm[1]:(op[0]==="<"?0:1);
   i+=rm[0].length;
   if(op===">&"||op==="<&"){
    toks.push({t:"redir",fd:fd,op:op,dup:rm[3]||""});continue;}
   var tok={t:"redir",fd:fd,op:op};
   toks.push(tok);
   if(op==="<<"||op==="<<-"){
    while(i<text.length&&isBlank(text[i]))i++;
    var delim="",quoted=false;
    while(i<text.length&&!/[\s;|&()<>]/.test(text[i])){
     if(text[i]==="'"||text[i]==='"'){quoted=true;var q=text[i++];
      while(i<text.length&&text[i]!==q)delim+=text[i++];
      i++;}
     else if(text[i]==="\\"){quoted=true;delim+=text[++i];i++;}
     else delim+=text[i++];
    }
    tok.heredoc=true;tok.quoted=quoted;
    pendingHeredocs.push({delim:delim,stripTabs:op==="<<-",token:tok});
   }
   continue;
  }
  // a word
  var segs=[],cur="";
  function flushCur(){if(cur){segs.push({s:cur,q:0});cur="";}}
  while(i<text.length){
   c=text[i];
   if(isBlank(c)||c==="\n"||c===";"||c==="&"||c==="|"||c==="("||c===")"||c==="<"||c===">")break;
   if(c==="'"){flushCur();i++;var sq="";
    while(i<text.length&&text[i]!=="'")sq+=text[i++];
    if(i>=text.length)throw{syntax:"unterminated quote"};
    i++;segs.push({s:sq,q:1});continue;}
   if(c==='"'){flushCur();i++;var dq="";
    while(i<text.length&&text[i]!=='"'){
     if(text[i]==="`"&&dq){segs.push({s:dq,q:2});dq="";}
     if(text[i]==="`"){i++;var bt="";
      while(i<text.length&&text[i]!=="`")bt+=text[i++];
      i++;segs.push({s:bt,q:4});continue;}
     if(text[i]==="\\"&&(text[i+1]==='"'||text[i+1]==="$"||text[i+1]==="`"||text[i+1]==="\\")){
      if(dq){segs.push({s:dq,q:2});dq="";}
      segs.push({s:text[i+1],q:3});i+=2;continue;}
     if(text[i]==="\\"&&text[i+1]==="\n"){i+=2;continue;}
     dq+=text[i++];}
    if(i>=text.length)throw{syntax:"unterminated quote"};
    i++;segs.push({s:dq,q:2});continue;}
   if(c==="`"){flushCur();i++;var bt2="";
    while(i<text.length&&text[i]!=="`")bt2+=text[i++];
    if(i>=text.length)throw{syntax:"unterminated `"};
    i++;segs.push({s:bt2,q:4});continue;}
   if(c==="\\"){
    if(text[i+1]==="\n"){i+=2;continue;}
    flushCur();segs.push({s:text[i+1]||"",q:3});i+=2;continue;}
   cur+=c;i++;
  }
  flushCur();
  if(!segs.length)segs.push({s:"",q:0});
  toks.push({t:"word",segs:segs});
 }
 // heredocs with no trailing newline in the source
 pendingHeredocs.forEach(function(hd){hd.token.body="";});
 toks.push({t:"eof"});
 return toks;
}
function wordRaw(w){
 return w.segs.map(function(s){return s.s;}).join("");
}
function isBare(w,text){
 return w&&w.t==="word"&&w.segs.length===1&&w.segs[0].q===0&&w.segs[0].s===text;
}
// parser
function shParse(text){
 var toks=shTokenize(text),ti=0;
 function peek(){return toks[ti];}
 function next(){return toks[ti++];}
 function syntax(m){throw{syntax:m||"syntax error"};}
 function skipSeps(){while(peek().t===";"||peek().t==="\n")ti++;}
 function atStop(stops){
  var tk=peek();
  if(tk.t==="eof"||tk.t===")"||tk.t==="}"||tk.t===";;")return true;
  if(tk.t==="word"&&tk.segs.length===1&&tk.segs[0].q===0&&
     stops.indexOf(tk.segs[0].s)>=0)return true;
  return false;
 }
 function parseList(stops){
  var items=[];
  skipSeps();
  while(!atStop(stops)){
   var node=parseAndOr();
   var bg=false;
   if(peek().t==="&"){next();bg=true;}
   items.push({node:node,bg:bg});
   if(bg)skipSeps();
   else if(peek().t===";"||peek().t==="\n")skipSeps();
   else if(!atStop(stops))syntax();
  }
  return{kind:"list",items:items};
 }
 function parseAndOr(){
  var left=parsePipeline();
  while(peek().t==="&&"||peek().t==="||"){
   var op=next().t;
   while(peek().t==="\n")ti++;
   left={kind:"andor",op:op,left:left,right:parsePipeline()};}
  return left;
 }
 function parsePipeline(){
  var stages=[parseCommand()];
  while(peek().t==="|"){
   next();while(peek().t==="\n")ti++;
   stages.push(parseCommand());}
  return stages.length===1?stages[0]:{kind:"pipe",stages:stages};
 }
 function parseRedirs(){
  var redirs=[];
  while(peek().t==="redir"){
   var r=next();
   if(r.dup!==undefined){redirs.push(r);continue;}
   if(r.heredoc){redirs.push(r);continue;}
   if(peek().t!=="word")syntax();
   r.target=next();redirs.push(r);}
  return redirs;
 }
 function expectWord(w){
  if(!isBare(peek(),w))syntax();
  ti++;
 }
 function parseCommand(){
  var tk=peek();
  if(tk.t==="("){
   next();var body=parseList([]);
   if(peek().t!==")")syntax();
   next();return{kind:"subshell",body:body,redirs:parseRedirs()};}
  if(tk.t==="{"){
   next();var bbody=parseList([]);
   if(peek().t!=="}")syntax();
   next();return{kind:"brace",body:bbody,redirs:parseRedirs()};}
  if(tk.t==="word"&&tk.segs.length===1&&tk.segs[0].q===0){
   var kw=tk.segs[0].s;
   if(kw==="if"){
    next();var cond=parseList(["then"]);expectWord("then");
    var then=parseList(["elif","else","fi"]),els=null;
    while(isBare(peek(),"elif")){
     next();var c2=parseList(["then"]);expectWord("then");
     var t2=parseList(["elif","else","fi"]);
     els={kind:"list",items:[{node:{kind:"if",cond:c2,then:t2,els:null},bg:false}]};
     // chain further elif/else into the nested if
     var tail=els.items[0].node;
     while(isBare(peek(),"elif")){
      next();var c3=parseList(["then"]);expectWord("then");
      var t3=parseList(["elif","else","fi"]);
      tail.els={kind:"list",items:[{node:{kind:"if",cond:c3,then:t3,els:null},bg:false}]};
      tail=tail.els.items[0].node;}
     if(isBare(peek(),"else")){next();tail.els=parseList(["fi"]);}
     break;
    }
    if(!els&&isBare(peek(),"else")){next();els=parseList(["fi"]);}
    expectWord("fi");
    return{kind:"if",cond:cond,then:then,els:els,redirs:parseRedirs()};}
   if(kw==="while"||kw==="until"){
    next();var wcond=parseList(["do"]);expectWord("do");
    var wbody=parseList(["done"]);expectWord("done");
    return{kind:kw,cond:wcond,body:wbody,redirs:parseRedirs()};}
   if(kw==="for"){
    next();
    var nameTok=next();
    if(!nameTok||nameTok.t!=="word"||!/^[A-Za-z_]\w*$/.test(wordRaw(nameTok)))syntax();
    var words=null;
    skipSeps();
    if(isBare(peek(),"in")){
     next();words=[];
     while(peek().t==="word")words.push(next());
    }
    skipSeps();expectWord("do");
    var fbody=parseList(["done"]);expectWord("done");
    return{kind:"for",name:wordRaw(nameTok),words:words,body:fbody,redirs:parseRedirs()};}
   if(kw==="case"){
    next();
    if(peek().t!=="word")syntax();
    var subject=next();
    skipSeps();expectWord("in");skipSeps();
    var arms=[];
    while(!isBare(peek(),"esac")){
     if(peek().t==="(")next();
     var pats=[];
     while(true){
      if(peek().t!=="word")syntax();
      pats.push(next());
      if(peek().t==="|"){next();continue;}
      break;}
     if(peek().t!==")")syntax();
     next();
     var abody=parseList(["esac"]);
     arms.push({pats:pats,body:abody});
     if(peek().t===";;"){next();skipSeps();}
     else break;
    }
    skipSeps();expectWord("esac");
    return{kind:"case",subject:subject,arms:arms,redirs:parseRedirs()};}
   if(["then","else","elif","fi","do","done","esac","in"].indexOf(kw)>=0)syntax();
   // function definition: name ( ) command
   if(/^[A-Za-z_]\w*$/.test(kw)&&toks[ti+1]&&toks[ti+1].t==="("&&
      toks[ti+2]&&toks[ti+2].t===")"){
    ti+=3;skipSeps();
    var fdef=parseCommand();
    return{kind:"funcdef",name:kw,body:fdef};}
  }
  // simple command
  var assigns=[],words=[],redirs=[],seenWord=false;
  while(true){
   var t2=peek();
   if(t2.t==="redir"){redirs=redirs.concat(parseRedirs());continue;}
   if(t2.t!=="word")break;
   var raw=wordRaw(t2);
   if(!seenWord&&t2.segs[0].q===0&&/^[A-Za-z_]\w*=/.test(raw)){
    assigns.push(next());continue;}
   seenWord=true;words.push(next());
  }
  if(!assigns.length&&!words.length&&!redirs.length)syntax();
  return{kind:"simple",assigns:assigns,words:words,redirs:redirs};
 }
 var tree=parseList([]);
 if(peek().t!=="eof")syntax();
 return tree;
}
// expansion
function paramValue(name){
 if(name==="?")return String(lastStatus);
 if(name==="$")return String(shPid);
 if(name==="#")return String(shPos.length);
 if(name==="!")return bgPid;
 if(name==="-")return (xtrace?"x":"")+(errexit?"e":"")+"s";
 if(name==="0")return shName;
 if(name==="*"||name==="@")return shPos.join(" ");
 if(/^[1-9]$/.test(name))return shPos[+name-1]||"";
 if(name==="PWD")return cwd;
 return env[name]===undefined?"":env[name];
}
function expandDollar(s,i){
 // s[i] is $, returns {text, next} or null
 var rest=s.slice(i+1);
 var m=rest.match(/^([A-Za-z_]\w*|[0-9?#$!*-])/);
 if(rest[0]==="{"){
  var depth=0,j=0;
  for(;j<rest.length;j++){
   if(rest[j]==="{")depth++;
   if(rest[j]==="}"){depth--;if(!depth)break;}}
  if(j>=rest.length)return{text:"$",next:i+1};
  var inner=rest.slice(1,j);
  var mm=inner.match(/^([A-Za-z_]\w*|[0-9?#$!*-])(:=|:\?|:\+|:-|=|\?|\+|-)?([\s\S]*)$/);
  if(!mm)return{text:"",next:i+2+j};
  var val=paramValue(mm[1]),op=mm[2],word=mm[3]||"";
  var isSet=mm[1] in env||/^[0-9?#$!*-]$/.test(mm[1]);
  if(op){
   var colon=op[0]===":",kind=op[op.length-1];
   var empty=!isSet||(colon&&val==="");
   if(kind==="-")val=empty?expandPlain(word):val;
   else if(kind==="="){if(empty){val=expandPlain(word);
     if(/^[A-Za-z_]\w*$/.test(mm[1]))env[mm[1]]=val;}}
   else if(kind==="+")val=empty?"":expandPlain(word);
   else if(kind==="?"){if(empty)throw{shFatal:(word?expandPlain(word):mm[1]+": parameter null or not set")+"\n"};}
  }
  return{text:val,next:i+2+j};
 }
 if(!m)return null;
 return{text:paramValue(m[1]),next:i+1+m[1].length};
}
function runSubst(cmd){
 var saved=saveShellState();
 var out="",status=0;
 captureDepth++;
 try{
  var tree=shParse(cmd);
  out=execNode(tree,{stdin:""}).out;
  status=lastStatus;
 }catch(e){
  if(e&&e.sentinel)out=e.sentinel;
  else if(e&&e.exitNow)status=e.status||0;
  else if(e&&e.syntax)out="syntax error\n";
  else{captureDepth--;throw e;}
 }
 captureDepth--;
 restoreShellState(saved);
 lastStatus=status;
 return out.replace(/\n+$/,"");
}
function expandPlain(s){
 // parameter and backtick expansion in a plain string (heredocs, ${..:-word})
 var out="",i=0;
 while(i<s.length){
  if(s[i]==="\\"&&(s[i+1]==="$"||s[i+1]==="`"||s[i+1]==="\\")){
   out+=s[i+1];i+=2;continue;}
  if(s[i]==="`"){
   var j=s.indexOf("`",i+1);
   if(j<0){out+=s.slice(i);break;}
   out+=runSubst(s.slice(i+1,j));i=j+1;continue;}
  if(s[i]==="$"){
   var d=expandDollar(s,i);
   if(d){out+=d.text;i=d.next;continue;}}
  out+=s[i++];
 }
 return out;
}
function expandWordFields(w){
 // returns array of fields, with globbing and splitting applied
 var fields=[{s:"",started:false,glob:false}];
 function cur(){return fields[fields.length-1];}
 function addText(text,quoted,globEligible){
  if(quoted){
   cur().s+=text;cur().started=true;
   if(globEligible)cur().glob=true;
   return;}
  var parts=text.split(/([ \t\n]+)/);
  parts.forEach(function(part,ix){
   if(ix%2===1){ // separator
    if(cur().started)fields.push({s:"",started:false,glob:false});
   }else if(part!==""){
    cur().s+=part;cur().started=true;
    if(globEligible)cur().glob=true;
   }});
 }
 w.segs.forEach(function(seg){
  if(seg.q===1||seg.q===3){addText(seg.s,true,false);return;}
  if(seg.q===4){addText(runSubst(seg.s),false,true);return;}
  if(seg.q===2){
   // double quotes: $ and ` still work, no splitting. $@ is special
   var s=seg.s,i=0,buf="";
   function flush(){if(buf){addText(buf,true,false);buf="";}else if(!cur().started){cur().started=true;}}
   while(i<s.length){
    if(s[i]==="$"&&(s[i+1]==="@"||s[i+1]==="*")){
     flush();
     if(s[i+1]==="*"){addText(shPos.join(" "),true,false);}
     else{
      shPos.forEach(function(arg,ix){
       if(ix>0)fields.push({s:"",started:false,glob:false});
       addText(arg,true,false);});
      if(!shPos.length)cur().started=false;
     }
     i+=2;continue;}
    if(s[i]==="`"){
     var j=s.indexOf("`",i+1);
     if(j>=0){flush();addText(runSubst(s.slice(i+1,j)),true,false);i=j+1;continue;}}
    if(s[i]==="$"){
     var d=expandDollar(s,i);
     if(d){buf+=d.text;i=d.next;continue;}}
    buf+=s[i++];
   }
   flush();
   if(!s.length)cur().started=true;
   return;
  }
  // bare segment
  var s2=seg.s,i2=0,buf2="";
  function flush2(){if(buf2){addText(buf2,true,true);buf2="";}}
  while(i2<s2.length){
   if(s2[i2]==="$"){
    var d2=expandDollar(s2,i2);
    if(d2){flush2();addText(d2.text,false,true);i2=d2.next;continue;}}
   buf2+=s2[i2++];
  }
  flush2();
 });
 var result=[];
 fields.forEach(function(f){
  if(!f.started)return;
  if(f.glob&&/[*?[]/.test(f.s)){
   var hits=globExpand(f.s);
   if(hits){result=result.concat(hits);return;}}
  result.push(f.s);
 });
 return result;
}
function expandWordNoSplit(w){
 var f=expandWordFields(w);
 return f.length?f.join(" "):"";
}
function assignParts(w){
 var raw=wordRaw(w),eq=raw.indexOf("=");
 var name=raw.slice(0,eq);
 // rebuild value word from segments after the =
 var segs=[],skip=eq+1;
 w.segs.forEach(function(seg){
  if(skip>=seg.s.length){skip-=seg.s.length;return;}
  if(skip>0){segs.push({s:seg.s.slice(skip),q:seg.q});skip=0;}
  else segs.push(seg);});
 if(!segs.length)segs.push({s:"",q:2});
 var fields=expandWordFields({t:"word",segs:segs});
 return{name:name,value:fields.join(" ")};
}
function saveShellState(){
 return{cwd:cwd,oldcwd:oldcwd,env:Object.assign({},env),
  exported:Object.assign({},exported),funcs:Object.assign({},shFuncs),
  pos:shPos.slice(),name:shName,umask:umaskVal,xtrace:xtrace,
  errexit:errexit,readonly:Object.assign({},readonlyVars),trap0:trap0,
  traps:Object.assign({},traps),bgPid:bgPid};
}
function restoreShellState(s){
 cwd=s.cwd;oldcwd=s.oldcwd;env=s.env;exported=s.exported;shFuncs=s.funcs;
 shPos=s.pos;shName=s.name;umaskVal=s.umask;xtrace=s.xtrace;
 errexit=s.errexit;readonlyVars=s.readonly;trap0=s.trap0;
 traps=s.traps||{};bgPid=s.bgPid||"";
 env.PWD=cwd;
}
function setVar(name,value){
 if(readonlyVars[name])throw{shFatal:name+": is read only\n"};
 env[name]=value;
 if(name==="PWD")cwd=value;
}
// redirections: returns {stdin, outTarget, errTarget, dupErrToOut, dupOutToErr, error}
function prepRedirs(redirs,ctx){
 var r={stdin:ctx.stdin,outFile:null,outAppend:false,errFile:null,
        errAppend:false,errToOut:false,outToErr:false,error:null};
 for(var i=0;i<redirs.length;i++){
  var rd=redirs[i];
  if(rd.dup!==undefined){
   if(rd.fd===2&&rd.dup==="1")r.errToOut=true;
   else if(rd.fd===1&&rd.dup==="2")r.outToErr=true;
   else if(rd.dup==="-"){}
   else r.error="sh: bad redirection\n";
   continue;}
  if(rd.heredoc){
   r.stdin=rd.quoted?(rd.body||""):expandPlain(rd.body||"");
   continue;}
  var target=expandWordNoSplit(rd.target);
  if(rd.op==="<"||rd.op==="<>"&&rd.fd===0){
   if(pathOf(target)==="/dev/mt0"){
    var tr2=tapeRead("sh",null);
    if(tr2.error){r.error=tr2.error;return r;}
    r.stdin=tapeRaw(tr2.file);continue;}
   var n=nodeAt(target);
   if(!n||n.type==="d"||(n.type==="f"&&!canRead(n))){
    r.error=target+": cannot open\n";return r;}
   r.stdin=n.type==="f"?n.content:"";
  }else if(rd.fd===2){
   r.errFile=target;r.errAppend=rd.op===">>";
   if(pathOf(target)!=="/dev/mt0"){
    var ew=writeFile(target,"",r.errAppend);
    if(ew&&typeof ew==="string"){r.error=ew;return r;}}
  }else{
   r.outFile=target;r.outAppend=rd.op===">>";
   if(pathOf(target)!=="/dev/mt0"){
    var werr=writeFile(target,"",r.outAppend);
    if(werr&&typeof werr==="string"){r.error=werr;return r;}
   }
  }
 }
 return r;
}
function writeFile(path,data,append){
 if(pathOf(path)==="/dev/null")return null;
 if(pathOf(path)==="/dev/mt0"){
  var tbad=tapeCheck("sh");if(tbad)return tbad;
  var tw3=tapeWrite({kind:"raw",data:data});
  return tw3?"sh: "+tw3:null;}
 if(pathOf(path)==="/dev/tty"||pathOf(path)==="/dev/tty0"||
    pathOf(path)==="/dev/console")
  return{tty:data};
 if(dead)return path+": cannot create\n";
 var pp=parentOf(path);
 if(!pp||!pp.parent||pp.parent.type!=="d")
  return path+": cannot create\n";
 var ex=pp.parent.children[pp.name];
 if(ex&&ex.type==="d")return path+": is a directory\n";
 if(ex&&ex.type==="c")return null; // a device swallows it
 if(ex){
  if(!canWrite(ex))return path+": permission denied\n";
  markDirty(path,1+Math.ceil(data.length/4096));
  var u=fsUsage(diskOfPath(path));
  var room=append?ex.content.length+u.freeBlocks*512
   :(u.freeBlocks+nodeBlocks(ex))*512;
  var want=append?ex.content+data:data;
  if(want.length>room){
   ex.content=want.slice(0,room);
   ex.mtime=Date.now();
   return path+": no space left on device\n";}
  ex.content=want;
  ex.mtime=Date.now();
  return null;}
 if(!canWriteDir(pp.parent))return path+": cannot create\n";
 var cc=createCheck(path,pp.parent,0);
 if(cc)return cc;
 markDirty(path,1+Math.ceil(data.length/4096));
 var nf=F("",0o666&~umaskVal);nf.mtime=Date.now();
 inheritGroup(nf,pp.parent);
 pp.parent.children[pp.name]=nf;
 var u2=fsUsage(diskOfPath(path));
 if(data.length>u2.freeBlocks*512){
  nf.content=data.slice(0,u2.freeBlocks*512);
  return path+": no space left on device\n";}
 nf.content=data;
 return null;
}
function applyRedirs(r,result){
 var out=result.out||"",err=result.err||"";
 if(r.errToOut){out+=err;err="";}
 if(r.outToErr){err+=out;out="";}
 var shown="";
 if(r.outFile){
  var w=writeFile(r.outFile,out,r.outAppend);
  if(w&&w.tty)shown+=w.tty;
  else if(w)err+=w;
 }else shown+=out;
 if(r.errFile){
  var w2=writeFile(r.errFile,err,r.errAppend);
  if(w2&&w2.tty)shown+=w2.tty;
 }else shown+=err;
 return{out:shown,status:result.status};
}
function looksLikeError(text){
 return /: not found|: permission denied|: cannot|: no such|: unknown|: is a directory|: not a directory|: bad |^usage:|^syntax error|^sh: |: file exists|: directory not empty|: not owner|: must be|: already mounted|: no mail|: unknown user|: offline|end of tape|read error|not a tar|not a dump|cannot append|not in archive|unknown command|unknown key|: operation not permitted|: no such process|: no space left|: no inodes|: cross-device|: bad signal|, line \d+:|^ld: |Undefined:|: not a file system|is mounted|refusing|not mounted|bad size|must be superuser|no space left|no inodes|cross-device/.test(text);
}
var SH_BUILTINS=["cd","pwd","echo","set","umask","exit","logout","export",
 "readonly","shift","break","continue","return",":",".","eval","read",
 "exec","trap","wait","jobs","true","false","env"];
function execSimple(node,ctx){
 var assigns=node.assigns.map(assignParts);
 var argv=[];
 node.words.forEach(function(w){argv=argv.concat(expandWordFields(w));});
 var r=prepRedirs(node.redirs,ctx);
 if(r.error){lastStatus=1;return{out:r.error,status:1};}
 if(!argv.length){
  try{assigns.forEach(function(a){setVar(a.name,a.value);});}
  catch(e){
   if(e&&e.shFatal){lastStatus=1;return applyRedirs(r,{out:"",err:e.shFatal,status:1});}
   throw e;}
  var hadSubst=node.assigns.some(function(w){
   return w.segs.some(function(s){return s.q===4;});});
  if(!hadSubst)lastStatus=0;
  return applyRedirs(r,{out:"",status:lastStatus});
 }
 if(xtrace)ctx.trace=(ctx.trace||"")+"+ "+argv.join(" ")+"\n";
 var savedAssign=[];
 assigns.forEach(function(a){
  savedAssign.push([a.name,env[a.name],exported[a.name]]);
  env[a.name]=a.value;exported[a.name]=1;});
 function restoreAssigns(){
  savedAssign.forEach(function(s){
   if(s[1]===undefined)delete env[s[0]];else env[s[0]]=s[1];
   if(s[2]===undefined)delete exported[s[0]];else exported[s[0]]=s[2];});
 }
 var result,cmdCtx={stdin:r.stdin,outFile:r.outFile};
 var savedCtx=dispatchCtx;dispatchCtx=cmdCtx;
 try{result=dispatch(argv,r.stdin,cmdCtx);ctx.stdin=cmdCtx.stdin;}
 finally{dispatchCtx=savedCtx;restoreAssigns();}
 if(result.sentinel)throw{sentinel:result.sentinel};
 lastStatus=result.status;
 var res=applyRedirs(r,result);
 if(ctx.trace){res.out=ctx.trace+res.out;ctx.trace="";}
 return res;
}
function dispatch(argv,stdin,ctx){
 var cmd=argv[0],args=argv.slice(1);
 if(cmd==="["){
  if(args[args.length-1]!=="]")return{out:"",err:"[: missing ]\n",status:1};
  return dispatch(["test"].concat(args.slice(0,-1)),stdin,ctx);}
 if(SH_BUILTINS.indexOf(cmd)>=0)return shBuiltin(cmd,args,stdin,ctx);
 if((cmd==="nohup"||cmd==="nice")&&binOk(cmd)){
  if(cmd==="nice"){
   var ni=0,inc=10;
   if(args[ni]&&/^[+-]\d+$/.test(args[ni]))inc=+args[ni++];
   else if(args[ni]==="-n"&&/^-?\d+$/.test(args[ni+1]||"")){inc=+args[ni+1];ni+=2;}
   if(ni>=args.length)return{out:"",err:"usage: nice [-number] command\n",status:1};
   if(inc<0&&env.USER!=="root")
    return{out:"",err:"nice: permission denied\n",status:1};
   return dispatch(args.slice(ni),stdin,ctx);
  }
  if(!args.length)return{out:"",err:"usage: nohup command\n",status:1};
  var nres=dispatch(args,stdin,ctx);
  if(nres.sentinel)return nres;
  if(dispatchCtx&&dispatchCtx.outFile)return nres;
  var ntext=(nres.out||"")+(nres.err||"");
  if(ntext)writeFile("nohup.out",ntext,true);
  return{out:"",err:"",status:nres.status};
 }
 if(shFuncs[cmd]){
  if(funcDepth>60)return{out:"",err:shErr("function recursion too deep"),status:1};
  var savedPos=shPos,savedName=shName;
  shPos=args;funcDepth++;
  try{
   var fres=execNode(shFuncs[cmd],{stdin:stdin});
   return{out:fres.out,status:lastStatus};
  }catch(e){
   if(e&&e.returnNow)return{out:e.out||"",status:e.status};
   throw e;
  }finally{shPos=savedPos;shName=savedName;funcDepth--;}
 }
 // find the file
 var exe=null,exePath=null,denied=false;
 if(cmd.indexOf("/")>=0){
  exe=nodeAt(cmd);exePath=cmd;
  if(exe&&exe.type==="d")return{out:"",err:cmd+": permission denied\n",status:1};
  if(exe&&!canExec(exe))denied=true;
 }else{
  var dirs=(env.PATH||"").split(":");
  for(var di=0;di<dirs.length;di++){
   var candPath=(dirs[di]||".")+"/"+cmd;
   var cand=nodeAt(candPath);
   if(!cand)continue;
   if(cand.type==="f"&&canExec(cand)){exe=cand;exePath=candPath;break;}
   denied=true;
  }
 }
 if(!exe||denied)
  return{out:"",err:cmd+(denied?": permission denied\n":": not found\n"),status:1};
 // setuid/setgid: the program runs as its owner/group
 if((exe.mode&0o6000)&&env.USER!=="root"){
  var savedUser=env.USER,savedOwner=curOwner,savedGroup=effGroup;
  if(exe.mode&0o4000){env.USER=exe.owner;curOwner=exe.owner;}
  if(exe.mode&0o2000)effGroup=exe.group;
  try{return dispatchExec(argv,stdin,ctx,exe,exePath);}
  finally{env.USER=savedUser;curOwner=savedOwner;effGroup=savedGroup;}
 }
 return dispatchExec(argv,stdin,ctx,exe,exePath);
}
function dispatchExec(argv,stdin,ctx,exe,exePath){
 var cmd=argv[0],args=argv.slice(1);
 var base=exePath.split("/").filter(Boolean).pop();
 if(CMDS.indexOf(base)>=0&&exe.content===""){
  if(base==="sh")return runShCommand(args,stdin);
  var prevStatus=lastStatus;
  var out=runOne(argv,stdin);
  if(out.indexOf("__ED__")===0||out.indexOf("__SL__")===0||
     out.indexOf("__MORE__\u0001")===0||
     out.indexOf("__EXIT__")===0||out.indexOf("__PANIC__")===0)
   return{sentinel:out,status:0};
  var status;
  if(out==="__FAIL__"){out="";status=1;}
  else if(["diff","expr","awk","sed","mt","tar","dump","restor","kill","cc","fsck","mkfs","mount","umount","crypt","more","as","ld","nm","size","strip","adb","mail","uucp","uux","uustat","at","atrun","uucico"].indexOf(base)>=0)status=lastStatus;
  else status=statusOf(out,base);
  lastStatus=status;
  if(looksLikeError(out)&&status!==0)return{out:"",err:out,status:status};
  return{out:out,status:status};
 }
 if(exe.type==="f"&&ccFileKind(exe.content)==="pdp-11 executable")
  return runAout(exe.content,args,stdin,cmd);
 // a script file: sh must read it, so r as well as x
 if(!canRead(exe))
  return{out:"",err:cmd+": permission denied\n",status:1};
 if(exe.content===""&&pathOf(exePath).indexOf("/usr/bin/")===0)
  return{out:"",err:cmd+": cannot execute\n",status:1};
 if(exe.type!=="f")return{out:"",err:cmd+": cannot execute\n",status:1};
 var content=exe.content;
 if(content.indexOf("\u0000")>=0)
  return{out:"",err:cmd+": cannot execute\n",status:1};
 if(content.indexOf("#!")===0){
  var firstLine=content.split("\n")[0];
  if(firstLine.indexOf("sh")<0)
   return{out:"",err:cmd+": cannot execute\n",status:1};
 }
 return runScript(content,cmd,args,stdin);
}
function runScript(text,name,args,stdin){
 if(scriptDepth>40)return{out:"",err:shErr("script recursion too deep"),status:1};
 var saved=saveShellState();
 // a child shell sees only exported variables
 var childEnv={};
 Object.keys(exported).forEach(function(k){
  if(env[k]!==undefined)childEnv[k]=env[k];});
 env=childEnv;shFuncs={};readonlyVars={};traps=ignoredTraps();trap0=null;
 shPos=args;shName=name;scriptDepth++;
 var out="",status=0;
 try{
  var tree=shParse(text);
  out=execNode(tree,{stdin:stdin||""}).out;
  status=lastStatus;
 }catch(e){
  if(e&&e.exitNow){status=e.status;out=e.out||"";}
  else if(e&&e.sentinel){restoreShellState(saved);scriptDepth--;throw e;}
  else if(e&&e.syntax){out="syntax error\n";status=1;}
  else if(e&&e.shFatal){out=e.shFatal;status=1;}
  else if(e&&(e.breakNow||e.continueNow||e.returnNow)){
   out=shErr("bad break/return");status=1;}
  else{restoreShellState(saved);scriptDepth--;throw e;}
 }
 if(trap0){
  var t=trap0;trap0=null;delete traps[0];
  try{out+=execNode(shParse(t),{stdin:""}).out;}catch(e2){}
 }
 scriptDepth--;
 restoreShellState(saved);
 lastStatus=status;
 return{out:out,status:status};
}
function runShCommand(args,stdin){
 var i=0;
 while(i<args.length&&args[i][0]==="-"&&args[i].length>1){
  if(args[i]==="-c"){
   if(i+1>=args.length)return{out:"",err:"usage: sh -c command\n",status:1};
   var name=args[i+2]||"sh",rest=args.slice(i+3);
   return runScript(args[i+1],name,rest,stdin);}
  if(args[i]==="-x"){xtrace=true;i++;continue;}
  if(args[i]==="-e"){errexit=true;i++;continue;}
  if(args[i]==="-v"||args[i]==="-s"){i++;continue;}
  return{out:"",err:"sh: "+args[i]+": bad option\n",status:1};
 }
 if(i>=args.length)return runScript(stdin||"","sh",[],"");
 var file=args[i],n=nodeAt(file);
 if(!n||n.type!=="f"||!canRead(n))
  return{out:"",err:"sh: "+file+": cannot open\n",status:1};
 return runScript(n.content,file,args.slice(i+1),stdin);
}
function shBuiltin(cmd,args,stdin,ctx){
 switch(cmd){
  case ":":case "true":return{out:"",status:0};
  case "false":return{out:"",status:1};
  case "pwd":case "echo":case "umask":{
   var o=runOne([cmd].concat(args),stdin);
   var st=statusOf(o,cmd);lastStatus=st;
   return looksLikeError(o)&&st?{out:"",err:o,status:st}:{out:o,status:st};}
  case "cd":{
   var o2=runOne(["cd"].concat(args),stdin);
   var st2=statusOf(o2,"cd");lastStatus=st2;
   if(!st2)env.PWD=cwd;
   return looksLikeError(o2)&&st2?{out:"",err:o2,status:st2}:{out:o2,status:st2};}
  case "set":{
   if(!args.length){
    var names=Object.keys(env).sort();
    return{out:names.map(function(k){return k+"="+env[k];}).join("\n")+"\n",status:0};}
   var si=0;
   while(si<args.length&&/^[+-][a-z]+$/.test(args[si])){
    var sign=args[si][0]==="-";
    args[si].slice(1).split("").forEach(function(f){
     if(f==="x")xtrace=sign;
     if(f==="e")errexit=sign;});
    si++;}
   if(si<args.length){
    if(args[si]==="--")si++;
    shPos=args.slice(si);}
   return{out:"",status:0};}
  case "export":case "readonly":{
   if(!args.length){
    var table=cmd==="export"?exported:readonlyVars;
    var ks=Object.keys(table).filter(function(k){return env[k]!==undefined;}).sort();
    return{out:ks.map(function(k){return k+"="+env[k];}).join("\n")+(ks.length?"\n":""),status:0};}
   var err="";
   args.forEach(function(a){
    var m=a.match(/^([A-Za-z_]\w*)(=(.*))?$/);
    if(!m){err+=cmd+": "+a+": bad name\n";return;}
    if(m[3]!==undefined)env[m[1]]=m[3];
    if(cmd==="export")exported[m[1]]=1;else readonlyVars[m[1]]=1;});
   return{out:"",err:err,status:err?1:0};}
  case "shift":{
   var n=args.length?parseInt(args[0],10):1;
   if(isNaN(n)||n<0||n>shPos.length)
    return{out:"",err:shErr("shift: bad number"),status:1};
   shPos=shPos.slice(n);return{out:"",status:0};}
  case "break":case "continue":{
   var bn=args.length?parseInt(args[0],10):1;
   if(!loopDepth)return{out:"",err:shErr(cmd+": only meaningful in a loop"),status:1};
   throw cmd==="break"?{breakNow:bn}:{continueNow:bn};}
  case "return":{
   var rn=args.length?parseInt(args[0],10):lastStatus;
   if(!funcDepth&&!scriptDepth)
    return{out:"",err:shErr("return: only meaningful in a function"),status:1};
   throw{returnNow:true,status:isNaN(rn)?0:rn};}
  case "exit":case "logout":{
   if(cmd==="logout"&&args.length)
    return{out:"",err:"usage: logout\n",status:1};
   if(args.length>1)return{out:"",err:"usage: exit [n]\n",status:1};
   if(args.length&&!/^-?\d+$/.test(args[0]))
    return{out:"",err:"sh: exit: "+args[0]+": bad number\n",status:1};
   var code=args.length?+args[0]:lastStatus;
   if(scriptDepth>0||funcDepth>0)throw{exitNow:true,status:code};
   var pre="";
   if(trap0){var t=trap0;trap0=null;delete traps[0];
    try{pre=execNode(shParse(t),{stdin:""}).out;}catch(e){}}
   return{sentinel:pre+"__EXIT__",status:code};}
  case "read":{
   if(!args.length)return{out:"",err:"usage: read name ...\n",status:1};
   var data=ctx.stdin||"";
   if(!data)return{out:"",status:1};
   var eol=data.indexOf("\n");
   var line=eol<0?data:data.slice(0,eol);
   ctx.stdin=eol<0?"":data.slice(eol+1);
   var words=line.trim()?line.trim().split(/\s+/):[];
   args.forEach(function(name,ix){
    env[name]=ix===args.length-1?words.slice(ix).join(" "):(words[ix]||"");});
   return{out:"",status:0};}
  case "eval":{
   if(!args.length)return{out:"",status:0};
   var res=execNode(shParse(args.join(" ")),ctx);
   return{out:res.out,status:lastStatus};}
  case ".":
   if(!args.length)return{out:"",err:"usage: . file\n",status:1};
   var dn=nodeAt(args[0]);
   if(!dn){
    var dirs=(env.PATH||"").split(":");
    for(var di=0;di<dirs.length&&!dn;di++)dn=nodeAt((dirs[di]||".")+"/"+args[0]);}
   if(!dn||dn.type!=="f"||!canRead(dn))
    return{out:"",err:args[0]+": cannot open\n",status:1};
   scriptDepth++;
   try{
    var sres=execNode(shParse(dn.content),ctx);
    return{out:sres.out,status:lastStatus};}
   catch(e){
    if(e&&e.returnNow)return{out:"",status:e.status};
    throw e;}
   finally{scriptDepth--;}
  case "exec":{
   if(!args.length)return{out:"",status:0};
   var eres=dispatch(args,stdin,ctx);
   if(eres.sentinel)return eres;
   if(scriptDepth>0)throw{exitNow:true,status:eres.status,out:eres.out+(eres.err||"")};
   return{sentinel:(eres.out||"")+(eres.err||"")+"__EXIT__",status:eres.status};}
  case "trap":{
   if(!args.length){
    var tout="";
    Object.keys(traps).map(Number).sort(function(a,b){return a-b;})
     .forEach(function(n){
      tout+="trap -- '"+traps[n]+"' "+(n===0?"EXIT":SIGNALS[n])+"\n";});
    return{out:tout,status:0};}
   if(args.length<2)
    return{out:"",err:"usage: trap command signal ...\n",status:1};
   var tcmd=args[0],tsigs=[];
   for(var ti2=1;ti2<args.length;ti2++){
    var tn=sigNum(args[ti2]);
    if(tn===null)
     return{out:"",err:"trap: "+args[ti2]+": bad signal\n",status:1};
    if((tn===9||tn===20)&&tcmd!=="-")
     return{out:"",err:"trap: "+SIGNALS[tn]+": cannot trap\n",status:1};
    tsigs.push(tn);
   }
   tsigs.forEach(function(n){
    if(tcmd==="-")delete traps[n];
    else traps[n]=tcmd;
    if(n===0)trap0=tcmd==="-"||tcmd===""?null:tcmd;
   });
   return{out:"",status:0};}
  case "wait":{
   // interactive wait is async, handled before this; here we reap
   // what is done. inside a script a running job cannot block us.
   if(!args.length){
    sessionJobs().forEach(function(p){
     if(p.state==="Z"){p.waited=true;reapProc(p);}});
    return{out:"",status:0};}
   var werr="",wstatus=0;
   args.forEach(function(a){
    var p=/^\d+$/.test(a)?procByPid(+a):null;
    if(!p||!p.bg){werr+="wait: "+a+": no such process\n";wstatus=127;return;}
    if(p.state==="Z"){wstatus=p.status;p.waited=true;reapProc(p);}
    else p.waited=true;
   });
   return{out:"",err:werr,status:wstatus};}
  case "jobs":{
   var jargs=args.filter(function(a){return a!=="-l"&&a!=="-p";});
   if(jargs.length)return{out:"",err:"usage: jobs [-l]\n",status:1};
   var jout=sessionJobs().map(function(p){
    return "["+p.jobNo+"] "+p.pid+" "+procWord(p).padEnd(10)+" "+p.cmd;
   }).join("\n");
   return{out:jout?jout+"\n":"",status:0};}
  case "env":{
   var ei=0,temp=[];
   while(ei<args.length&&/^[A-Za-z_]\w*=/.test(args[ei])){
    var kv=args[ei++].split("=");
    temp.push([kv[0],env[kv[0]],exported[kv[0]]]);
    env[kv[0]]=kv.slice(1).join("=");exported[kv[0]]=1;}
   var eres;
   if(ei>=args.length){
    var ks=Object.keys(exported).filter(function(k){return env[k]!==undefined;}).sort();
    eres={out:ks.map(function(k){return k+"="+env[k];}).join("\n")+"\n",status:0};
   }else eres=dispatch(args.slice(ei),stdin,ctx);
   temp.forEach(function(t){
    if(t[1]===undefined)delete env[t[0]];else env[t[0]]=t[1];
    if(t[2]===undefined)delete exported[t[0]];else exported[t[0]]=t[2];});
   return eres;}
 }
 return{out:"",status:0};
}
function execNode(node,ctx){
 switch(node.kind){
  case "list":{
   var out="";
   for(var i=0;i<node.items.length;i++){
    var item=node.items[i];
    if(item.bg){
     out+=launchBg(item.node,ctx);
    }else{
     var res;
     try{res=execNode(item.node,ctx);}
     catch(e){
      if(e&&(e.exitNow||e.returnNow))e.out=out+(e.out||"");
      throw e;}
     out+=res.out;
     if(errexit&&lastStatus!==0&&scriptDepth>0)
      throw{exitNow:true,status:lastStatus,out:out};
    }
   }
   return{out:out};}
  case "andor":{
   var left=execNode(node.left,ctx);
   var go=node.op==="&&"?lastStatus===0:lastStatus!==0;
   if(!go)return left;
   var right=execNode(node.right,ctx);
   return{out:left.out+right.out};}
  case "pipe":{
   var data=ctx.stdin,out2="";
   for(var pi=0;pi<node.stages.length;pi++){
    var saved=saveShellState();
    var pres,cap=pi<node.stages.length-1;
    if(cap)captureDepth++;
    try{pres=execNode(node.stages[pi],{stdin:data});}
    finally{if(cap)captureDepth--;restoreShellState(saved);}
    data=pres.out;
   }
   return{out:data};}
  case "simple":return execSimple(node,ctx);
  case "funcdef":shFuncs[node.name]=node.body;lastStatus=0;return{out:""};
  case "subshell":case "brace":{
   var r=prepRedirs(node.redirs||[],ctx);
   if(r.error){lastStatus=1;return{out:r.error};}
   var subCtx={stdin:r.stdin};
   var saved2=node.kind==="subshell"?saveShellState():null;
   var sres;
   try{sres=execNode(node.body,subCtx);}
   finally{if(saved2)restoreShellState(saved2);}
   var applied=applyRedirs(r,{out:sres.out,status:lastStatus});
   return{out:applied.out};}
  case "if":{
   var r2=prepRedirs(node.redirs||[],ctx);
   if(r2.error){lastStatus=1;return{out:r2.error};}
   var ictx={stdin:r2.stdin};
   var cout=execNode(node.cond,ictx).out;
   var branch=lastStatus===0?node.then:node.els;
   var bout="";
   if(branch)bout=execNode(branch,ictx).out;
   else lastStatus=0;
   var ap=applyRedirs(r2,{out:cout+bout,status:lastStatus});
   return{out:ap.out};}
  case "while":case "until":{
   var r3=prepRedirs(node.redirs||[],ctx);
   if(r3.error){lastStatus=1;return{out:r3.error};}
   var wctx={stdin:r3.stdin},wout="",guard=0,ran=false;
   loopDepth++;
   try{
    while(true){
     if(++guard>10000){wout+=shErr("loop too long");lastStatus=1;break;}
     var cres=execNode(node.cond,wctx);
     wout+=cres.out;
     var go2=node.kind==="while"?lastStatus===0:lastStatus!==0;
     if(!go2)break;
     ran=true;
     try{wout+=execNode(node.body,wctx).out;}
     catch(e){
      if(e&&e.breakNow){if(e.breakNow>1){e.breakNow--;throw e;}break;}
      if(e&&e.continueNow){if(e.continueNow>1){e.continueNow--;throw e;}continue;}
      throw e;}
    }
   }finally{loopDepth--;}
   if(!ran)lastStatus=0;
   var ap2=applyRedirs(r3,{out:wout,status:lastStatus});
   return{out:ap2.out};}
  case "for":{
   var r4=prepRedirs(node.redirs||[],ctx);
   if(r4.error){lastStatus=1;return{out:r4.error};}
   var values=[];
   if(node.words)node.words.forEach(function(w){
    values=values.concat(expandWordFields(w));});
   else values=shPos.slice();
   var fctx={stdin:r4.stdin},fout="";
   loopDepth++;
   try{
    for(var vi=0;vi<values.length;vi++){
     setVar(node.name,values[vi]);
     try{fout+=execNode(node.body,fctx).out;}
     catch(e){
      if(e&&e.breakNow){if(e.breakNow>1){e.breakNow--;throw e;}break;}
      if(e&&e.continueNow){if(e.continueNow>1){e.continueNow--;throw e;}continue;}
      throw e;}
    }
   }finally{loopDepth--;}
   if(!values.length)lastStatus=0;
   var ap3=applyRedirs(r4,{out:fout,status:lastStatus});
   return{out:ap3.out};}
  case "case":{
   var r5=prepRedirs(node.redirs||[],ctx);
   if(r5.error){lastStatus=1;return{out:r5.error};}
   var subject=expandWordNoSplit(node.subject),kout="",matched=false;
   for(var ai=0;ai<node.arms.length;ai++){
    var arm=node.arms[ai],hit=false;
    for(var pj=0;pj<arm.pats.length;pj++){
     var pat=arm.pats[pj].segs.map(function(seg){
      return seg.q===1||seg.q===3?seg.s:expandPlain(seg.s);}).join("");
     if(globMatch(pat,subject)){hit=true;break;}}
    if(hit){matched=true;
     kout=execNode(arm.body,{stdin:r5.stdin}).out;break;}
   }
   if(!matched)lastStatus=0;
   var ap4=applyRedirs(r5,{out:kout,status:lastStatus});
   return{out:ap4.out};}
 }
 return{out:""};
}
function exec(line){
 if(phase==="panic")return "";
 try{
  var tree=shParse(line);
  return execNode(tree,{stdin:""}).out;
 }catch(e){
  if(e&&e.sentinel)return e.sentinel;
  if(e&&e.syntax){lastStatus=1;return "syntax error\n";}
  if(e&&e.shFatal){lastStatus=1;return e.shFatal;}
  if(e&&e.exitNow){lastStatus=e.status;return e.out||"";}
  if(e&&(e.breakNow||e.continueNow||e.returnNow)){
   lastStatus=1;return shErr("bad break/return");}
  throw e;
 }
}

// telnet. the far machine is not this machine: it has its
// own login, its own files, and it answers only if it is up.
// the line is slow, as lines were.
function telnetPrint(text,done){
 phase="wait";setPrompt();
 var ms=Math.min(2500,Math.max(250,text.length*1000/120));
 setTimeout(function(){
  if(text)print(text);
  phase="shell";setPrompt();focusTerm();
  if(done)done();
 },ms);}
function startTelnet(host){
 var up=telnetUp.indexOf(host)>=0;
 print("Trying "+host+"...");
 phase="wait";setPrompt();
 setTimeout(function(){
  if(!up){
   print("telnet: connect: Connection timed out");
   lastStatus=1;phase="shell";setPrompt();focusTerm();return;}
  telnet={host:host,stage:"login",user:"",cwd:"/usr/guest",
   tries:0};
  telnetPrint("Connected to "+host+".\n"+
   "Escape character is '^]'.\n\n"+
   TELNET_HOSTS[host].machine+" UNIX");
 },up?900+Math.random()*1500:3500);}
function telnetClose(msg){
 telnet=null;ttyS.echo=true;
 print(msg||"Connection closed by foreign host.");
 phase="shell";setPrompt();focusTerm();}
function telnetShell(line){
 var h=TELNET_HOSTS[telnet.host];
 var parts=line.trim().split(/\s+/).filter(Boolean);
 if(!parts.length)return "";
 var cmd=parts[0],arg=parts[1]||"";
 function path(a){
  if(!a)return telnet.cwd;
  var p=a[0]==="/"?a:telnet.cwd+"/"+a,o=[];
  p.split("/").forEach(function(x){
   if(!x||x===".")return;
   if(x==="..")o.pop();else o.push(x);});
  return "/"+o.join("/");}
 if(cmd==="exit"||cmd==="logout")return null;
 if(cmd==="pwd")return telnet.cwd+"\n";
 if(cmd==="whoami")return telnet.user+"\n";
 if(cmd==="uname")return h.machine+"\n";
 if(cmd==="date")return new Date().toString()+"\n";
 if(cmd==="echo")return parts.slice(1).join(" ")+"\n";
 if(cmd==="who")return telnet.user+"  tty0\n";
 if(cmd==="cd"){
  var d=path(arg||"/usr/guest");
  var dirs={"/":1,"/usr":1,"/usr/guest":1,"/etc":1,"/bin":1};
  if(!dirs[d])return "cd: "+arg+": no such directory\n";
  telnet.cwd=d;return "";}
 if(cmd==="ls"){
  var lp=path(arg),names={};
  Object.keys(h.files).forEach(function(f){
   if(f.indexOf(lp+"/")===0){
    var rest=f.slice(lp.length+1);
    if(rest)names[rest.split("/")[0]]=1;}});
  if(lp==="/")["bin","etc","usr"].forEach(function(x){names[x]=1;});
  if(lp==="/usr")names.guest=1;
  var list=Object.keys(names).sort();
  return list.length?list.join("\n")+"\n":
   "ls: "+(arg||lp)+": no such file or directory\n";}
 if(cmd==="cat"){
  if(!arg)return "usage: cat file\n";
  var f=h.files[path(arg)];
  return f===undefined?
   "cat: "+arg+": no such file or directory\n":f;}
 return "sh: "+cmd+": not found\n";}
function telnetCmd(line){
 var h=TELNET_HOSTS[telnet.host];
 if(telnet.stage==="escape"){
  var c=line.trim();
  if(c==="close"||c==="quit"){telnetClose(
   "Connection closed.");return;}
  if(c==="status"){
   telnetPrint("Connected to "+telnet.host+".");return;}
  if(c===""){
   telnet.stage=telnet.back||"shell";setPrompt();return;}
  telnetPrint("?Invalid command");return;}
 if(telnet.stage==="login"){
  var name=line.trim();
  if(h.users.indexOf(name)<0||name==="root"){
   telnet.tries++;
   telnetPrint("login incorrect",function(){
    if(telnet&&telnet.tries>=3)
     telnetClose("Connection closed by foreign host.");});
   return;}
  telnet.user=name;
  if(name==="guest"){
   telnet.stage="shell";
   telnetPrint(h.motd);return;}
  telnet.stage="pass";ttyS.echo=false;setPrompt();return;}
 if(telnet.stage==="pass"){
  ttyS.echo=true;telnet.tries++;
  telnet.stage="login";telnet.user="";
  telnetPrint("login incorrect",function(){
   if(telnet&&telnet.tries>=3)
    telnetClose("Connection closed by foreign host.");});
  return;}
 var out=telnetShell(line);
 if(out===null){
  telnetPrint("",function(){
   telnetClose("Connection closed by foreign host.");});
  return;}
 if(out)telnetPrint(out.replace(/\n$/,""));
 else setPrompt();}

// ed
function startEd(file){
 var content="",exists=false;
 if(file){var n=nodeAt(file);
  if(n&&n.type==="f"&&canRead(n)){content=n.content;exists=true;}
  else if(n){print("?");ed={file:file,lines:[],cur:0,mode:null,
   dirty:false,err:"permission denied"};setPrompt();return;}}
 ed={file:file||"",lines:linesOf(content),cur:linesOf(content).length,mode:null,dirty:false,err:""};
 if(file&&exists){var en=nodeAt(file);if(en){openNode(en);ed.node=en;}}
 if(file&&exists)print(String(content.length));
 if(file&&!exists){print("?");ed.err="cannot open file";}
 setPrompt();
}
function edCmd(line){
 function fail(msg){ed.err=msg||"error";print("?");}
 if(ed.mode){
  if(line==="."){ed.mode=null;setPrompt();return;}
  var at=ed.mode==="a"?ed.cur:(ed.mode==="i"?Math.max(0,ed.cur-1):ed.cur);
  if(ed.mode==="c"&&!ed.changed){ed.lines.splice(ed.cur-1,1);ed.changed=true;at=ed.cur-1;}
  ed.lines.splice(at,0,line);ed.cur=at+1;ed.dirty=true;return;
 }
 if(line[0]==="!"){
  var res=exec(line.slice(1));
  var mpi=res.indexOf("__MORE__\u0001");
  if(mpi>=0){
   if(mpi>0)print(res.slice(0,mpi));
   try{startMore(JSON.parse(res.slice(mpi+9)),function(){
    print("!");setPrompt();});}
   catch(e){print("more: internal error");print("!");}
   return;}
  if(res.indexOf("__SL__")>=0)res="sl: not in ed\n";
  if(res.indexOf("__EXIT__")>=0)res="exit: not in ed\n";
  if(res.indexOf("__TELNET__")>=0)res="telnet: not in ed\n";
  var pani2=res.indexOf("__PANIC__");
  if(pani2>=0)res=res.slice(pani2+9);
  if(res)print(res);
  print("!");return;
 }
 var m=line.match(/^(\d+|\$|\.|%)?(,(\d+|\$|\.))?\s*([a-zA-Z?!=])?\s*(.*)$/);
 if(!m){fail("bad command");return;}
 function addr(a,def){if(!a)return def;if(a==="$")return ed.lines.length;if(a===".")return ed.cur;if(a==="%")return 1;return +a;}
 var cmd=m[4]||"p",arg=(m[5]||"").trim();
 var a1=m[1]==="%"?1:addr(m[1],ed.cur),a2=m[1]==="%"?ed.lines.length:(m[3]?addr(m[3],ed.cur):a1);
 if(cmd==="h"){print(ed.err||"no error");return;}
 if(cmd==="Q"){if(ed.node)closeNode(ed.node);ed=null;if(moreState&&moreState.suspended)resumeMore();else setPrompt();return;}
 if(cmd==="q"){if(ed.dirty&&arg!=="!"){fail("buffer modified");ed.dirty=false;return;}if(ed.node)closeNode(ed.node);ed=null;if(moreState&&moreState.suspended)resumeMore();else setPrompt();return;}
 if(cmd==="="){print(String(m[1]?a1:ed.lines.length));return;}
 if(cmd==="f"){if(arg)ed.file=arg;print(ed.file||"?");return;}
 if(cmd==="a"||cmd==="i"||cmd==="c"){ed.cur=a1;ed.mode=cmd;ed.changed=false;setPrompt();return;}
 if(cmd==="d"){
  if(!ed.lines.length||a1<1||a2>ed.lines.length){fail("invalid address");return;}
  ed.lines.splice(a1-1,a2-a1+1);ed.cur=Math.min(a1,ed.lines.length);ed.dirty=true;return;}
 if(cmd==="m"){
  var dest=parseInt(arg,10);
  if(isNaN(dest)||a1<1||a2>ed.lines.length){fail("invalid address");return;}
  var moved=ed.lines.splice(a1-1,a2-a1+1);
  ed.lines.splice(dest,0,...moved);ed.cur=dest+moved.length;ed.dirty=true;return;}
 if(cmd==="s"){
  var sm=arg.match(/^\/(.*?)\/(.*?)\/(g?)$/);
  if(!sm){fail("bad substitution");return;}
  var re;try{re=new RegExp(sm[1],sm[3]?"g":"");}catch(e){fail("bad pattern");return;}
  var hit=false;
  for(var i=a1;i<=a2;i++){
   if(ed.lines[i-1]===undefined)continue;
   if(re.test(ed.lines[i-1])){hit=true;ed.lines[i-1]=ed.lines[i-1].replace(re,sm[2]);ed.cur=i;}
   re.lastIndex=0;
  }
  if(!hit){fail("no match");return;}
  ed.dirty=true;print(ed.lines[ed.cur-1]);return;}
 if(cmd==="p"||cmd==="n"){
  if(!ed.lines.length){fail("invalid address");return;}
  for(var i2=a1;i2<=a2;i2++){
   if(ed.lines[i2-1]===undefined){fail("invalid address");break;}
   print((cmd==="n"?i2+"\t":"")+ed.lines[i2-1]);ed.cur=i2;}
  return;}
 if(cmd==="r"){
  var file2=arg||ed.file;if(!file2){fail("no file");return;}
  var rn=nodeAt(file2);
  if(!rn||rn.type!=="f"||!canRead(rn)){fail("cannot open file");return;}
  var add=linesOf(rn.content);
  ed.lines.splice(ed.cur,0,...add);ed.cur+=add.length;ed.dirty=true;
  print(String(rn.content.length));return;}
 if(cmd==="w"){
  var file=arg||ed.file;if(!file){fail("no file");return;}
  if(pathOf(file)==="/dev/null"){ed.dirty=false;print(String(ed.lines.join("\n").length));return;}
  if(pathOf(file)==="/dev/mt0"){
   var tcontent=ed.lines.join("\n")+(ed.lines.length?"\n":"");
   var tw=writeFile(file,tcontent,false);
   if(tw){fail("cannot create file");return;}
   ed.dirty=false;print(String(tcontent.length));return;}
  var content=ed.lines.join("\n")+(ed.lines.length?"\n":"");
  var wres=writeFile(file,content,false);
  if(wres&&typeof wres==="string"){fail("cannot create file");return;}
  ed.file=file;ed.dirty=false;print(String(content.length));return;}
 if(cmd==="e"){if(ed.node)closeNode(ed.node);startEd(arg);return;}
 fail("unknown command");
}
// more, the pager. Halbert wrote it in 1978, at Berkeley;
// less came later, in 1983, and is not here. one screen at a
// time, --More--(xx%) at the bottom, space for the next page,
// return for one more line, q to quit, / to search.
function moreExpandTabs(s){
 var out="",col=0;
 for(var i=0;i<s.length;i++){
  if(s[i]==="\t"){var n=8-(col%8);out+=" ".repeat(n);col+=n;}
  else{out+=s[i];col++;}
 }
 return out;
}
function moreLineRows(line,opts){
 if(opts&&opts.fold===false)return 1;
 var len=moreExpandTabs(line).length;
 return Math.max(1,Math.ceil(len/Math.max(20,termCols())));
}
function morePageRows(opts){
 if(opts&&opts.page>0)return opts.page;
 return Math.max(5,termRows()-1); // one row is the prompt itself
}
function morePrepare(sources,opts,errors,status){
 var files=sources.map(function(src){
  var lines=linesOf(src.text||"");
  if(opts.squeeze){
   var squeezed=[],blank=false;
   lines.forEach(function(l){
    if(l===""){if(blank)return;blank=true;}
    else blank=false;
    squeezed.push(l);});
   lines=squeezed;
  }
  return{name:src.name,lines:lines};
 });
 var pos=0,msg="";
 if(opts.start>0&&files.length)
  pos=Math.min(opts.start-1,files[0].lines.length);
 if(opts.search&&files.length){
  var re=null;
  try{re=new RegExp(opts.search);}catch(e){}
  if(!re){msg="more: bad pattern";status=1;}
  else{
   var hit=-1;
   for(var i=pos;i<files[0].lines.length;i++)
    if(re.test(files[0].lines[i])){hit=i;break;}
   if(hit<0)msg="Pattern not found";
   else pos=hit;
  }
 }
 return{files:files,errors:errors||"",status:status||0,opts:opts,
  startPos:pos,msg:msg};
}
function moreHeader(name){
 return "::::::::::::::\n"+name+"\n::::::::::::::\n";
}
function morePlainText(payload){
 var out=payload.errors||"",multi=payload.files.length>1;
 payload.files.forEach(function(f,fi){
  if(multi)out+=moreHeader(f.name||"-");
  var lines=fi===0?f.lines.slice(payload.startPos||0):f.lines;
  if(lines.length)out+=lines.join("\n")+"\n";
 });
 return out;
}
function moreFits(payload){
 var budget=morePageRows(payload.opts),rows=0,multi=payload.files.length>1;
 for(var fi=0;fi<payload.files.length;fi++){
  var f=payload.files[fi];
  if(multi)rows+=3;
  var start=fi===0?(payload.startPos||0):0;
  for(var i=start;i<f.lines.length;i++){
   rows+=moreLineRows(f.lines[i],payload.opts);
   if(rows>budget)return false;
  }
 }
 return true;
}
function morePromptText(){
 var st=moreState;if(!st)return "";
 if(st.searching)return "/"+st.searchBuf+"\u2588";
 if(st.shelling)return "!"+st.shellBuf+"\u2588";
 if(st.coloning)return ":"+st.colonBuf+"\u2588";
 var f=st.files[st.fi],prompt;
 if(st.pos>=f.lines.length&&st.fi<st.files.length-1)
  prompt="--More--(Next file: "+(st.files[st.fi+1].name||"-")+")";
 else if(st.opts.helpPrompt&&!st.msg)
  prompt="[Press space to continue, 'q' to quit.]";
 else{
  var pct=f.lines.length?Math.floor(st.pos/f.lines.length*100):100;
  prompt="--More--("+pct+"%)";
 }
 return (st.msg?st.msg+"  ":"")+prompt;
}
function startMore(payload,onDone){
 moreState={files:payload.files,errors:payload.errors||"",
  status:payload.status||0,opts:payload.opts||{},fi:0,
  pos:payload.startPos||0,starts:[],headerShown:{},
  searching:false,searchBuf:"",lastSearch:(payload.opts||{}).search||"",
  shelling:false,shellBuf:"",coloning:false,colonBuf:"",
  countBuf:"",msg:payload.msg||"",lastCmd:" ",
  suspended:false,onDone:onDone||null,
  ttyPrev:{raw:ttyS.raw,cbreak:ttyS.cbreak}};
 ttyS.raw=false;ttyS.cbreak=true; // more reads a char at a time
 if(moreState.errors)print(moreState.errors);
 if(!moreState.files.length){finishMore(moreState.status);return;}
 if(moreState.opts.clear)clearScreen();
 moreShow(morePageRows(moreState.opts),true);
}
function finishMore(status,msg){
 var st=moreState;moreState=null;lastStatus=status;
 if(st&&st.ttyPrev){ttyS.raw=st.ttyPrev.raw;
  ttyS.cbreak=st.ttyPrev.cbreak;}
 if(msg)print(msg);
 setPrompt();flushNotices();
 if(st&&st.onDone)st.onDone(status);
}
function moreAtEnd(){
 var st=moreState;
 return st.fi>=st.files.length-1&&
  st.pos>=st.files[st.fi].lines.length;
}
function moreShow(budget,push){
 var st=moreState;if(!st)return;
 if(push!==false)
  st.starts.push({fi:st.fi,pos:st.pos});
 var f=st.files[st.fi];
 if(st.files.length>1&&st.pos===0&&!st.headerShown[st.fi]){
  print(moreHeader(f.name||"-").replace(/\n$/,""));
  st.headerShown[st.fi]=true;
  budget-=3;
 }
 var shown=0;
 while(st.pos<f.lines.length){
  var rows=moreLineRows(f.lines[st.pos],st.opts);
  if(shown>0&&shown+rows>budget)break;
  print(moreExpandTabs(f.lines[st.pos]));
  st.pos++;shown+=rows;
  if(shown>=budget)break;
 }
 if(moreAtEnd()){finishMore(st.status);return;}
 setPrompt();
}
function moreNextFile(){
 var st=moreState;
 if(st.fi>=st.files.length-1){st.msg="No next file";setPrompt();return;}
 st.fi++;st.pos=0;
 if(st.opts.clear)clearScreen();
 moreShow(morePageRows(st.opts),true);
}
function moreSearch(pattern){
 var st=moreState,f=st.files[st.fi],re=null;
 try{re=new RegExp(pattern);}catch(e){}
 if(!re){st.msg="more: bad pattern";setPrompt();return;}
 st.lastSearch=pattern;
 for(var i=st.pos;i<f.lines.length;i++){
  if(re.test(f.lines[i])){
   st.pos=i;
   if(st.opts.clear)clearScreen();
   moreShow(morePageRows(st.opts),true);
   return;
  }
 }
 st.msg="Pattern not found";
 setPrompt();
}
function moreRedraw(){
 var st=moreState;if(!st)return;
 var start=st.starts.length?st.starts[st.starts.length-1]:
  {fi:st.fi,pos:0};
 var f=st.files[start.fi];
 if(st.files.length>1&&start.pos===0)
  print(moreHeader(f.name||"-").replace(/\n$/,""));
 for(var i=start.pos;i<Math.min(st.pos,f.lines.length);i++)
  print(moreExpandTabs(f.lines[i]));
 setPrompt();
}
function resumeMore(){
 var st=moreState;if(!st)return;
 st.suspended=false;ttyS.raw=false;ttyS.cbreak=true;
 // the file may have changed under ed; read it again
 var f=st.files[st.fi];
 if(f.name&&f.name!=="-"){
  var n=nodeAt(f.name);
  if(n&&n.type==="f"&&canRead(n)){
   f.lines=linesOf(n.content);
   if(st.pos>f.lines.length)st.pos=f.lines.length;
  }
 }
 moreRedraw();
 if(moreAtEnd())finishMore(st.status);
}
function moreHelp(){
 print("space  next page     return  one line");
 print("q      quit          b       back a page");
 print("d      half page     f       skip a page");
 print("/pat   search        n       search again");
 print("=      line number   :f      file and line");
 print(":n     next file     :p      previous file");
 print("v      edit with ed  !cmd    shell command");
 print("h      this help     ^C      quit");
}
function moreKey(key,ctrl){
 var st=moreState;
 if(!st||st.suspended)return;
 if(st.searching){
  if(ctrl&&key==="c"){st.searching=false;st.searchBuf="";setPrompt();return;}
  if(ctrl&&key==="u"){st.searchBuf="";setPrompt();return;}
  if(key==="Enter"){
   var pat=st.searchBuf;st.searching=false;st.searchBuf="";
   st.msg="";
   if(pat)moreSearch(pat);else setPrompt();
   return;}
  if(key==="Backspace"){st.searchBuf=st.searchBuf.slice(0,-1);setPrompt();return;}
  if(key==="Escape"){st.searching=false;st.searchBuf="";setPrompt();return;}
  if(key.length===1){st.searchBuf+=key;setPrompt();}
  return;
 }
 if(st.shelling){
  if(ctrl&&key==="c"){st.shelling=false;st.shellBuf="";setPrompt();return;}
  if(ctrl&&key==="u"){st.shellBuf="";setPrompt();return;}
  if(key==="Enter"){
   var cmd=st.shellBuf;st.shelling=false;st.shellBuf="";st.msg="";
   print("!"+cmd);
   var res=exec(cmd),mpi=res.indexOf("__MORE__\u0001");
   if(mpi>=0){
    try{print(morePlainText(JSON.parse(res.slice(mpi+9))));}
    catch(e){}
   }else if(res.indexOf("__SL__")>=0)print("sl: not in more");
   else if(res.indexOf("__ED__")===0)print("ed: use v");
   else if(res.indexOf("__TELNET__")>=0)print("telnet: not in more");
   else if(res.indexOf("__PANIC__")>=0)
    print(res.slice(res.indexOf("__PANIC__")+9));
   else if(res)print(res);
   print("!");
   if(moreState)setPrompt();
   return;}
  if(key==="Backspace"){st.shellBuf=st.shellBuf.slice(0,-1);setPrompt();return;}
  if(key==="Escape"){st.shelling=false;st.shellBuf="";setPrompt();return;}
  if(key.length===1){st.shellBuf+=key;setPrompt();}
  return;
 }
 if(st.coloning){
  st.coloning=false;st.colonBuf="";
  if(key==="n"){st.msg="";moreNextFile();}
  else if(key==="p"){
   if(st.fi===0){st.msg="No previous file";setPrompt();}
   else{st.fi--;st.pos=0;st.headerShown[st.fi]=false;st.msg="";
    if(st.opts.clear)clearScreen();
    moreShow(morePageRows(st.opts),true);}}
  else if(key==="f"){
   var cf=st.files[st.fi];
   st.msg="\""+(cf.name||"stdin")+"\" line "+st.pos+
    " of "+cf.lines.length;
   setPrompt();}
  else if(key==="q")finishMore(st.status);
  else setPrompt();
  return;
 }
 if(ctrl){
  if(key==="c"){finishMore(130,"^C");return;}
  if(key==="d"){st.msg="";st.lastCmd="d";
   moreShow(Math.max(1,Math.floor(morePageRows(st.opts)/2)),true);return;}
  if(key==="b"){moreKey("b");return;}
  if(key==="l"){clearScreen();moreRedraw();return;}
  return;
 }
 if(/^[0-9]$/.test(key)){st.countBuf+=key;return;}
 var count=st.countBuf?parseInt(st.countBuf,10):0;
 st.countBuf="";
 if(key!=="="&&key!==":")st.msg="";
 switch(key){
  case " ":
   st.lastCmd=" ";
   if(st.pos>=st.files[st.fi].lines.length&&
      st.fi<st.files.length-1){moreNextFile();return;}
   moreShow(count||morePageRows(st.opts),true);return;
  case "Enter":
   st.lastCmd="Enter";
   if(st.pos>=st.files[st.fi].lines.length&&
      st.fi<st.files.length-1){moreNextFile();return;}
   moreShow(count||1,true);return;
  case "q":case "Q":
   finishMore(st.status);return;
  case "d":
   st.lastCmd="d";
   moreShow(count||Math.max(1,
    Math.floor(morePageRows(st.opts)/2)),true);return;
  case "b":
   st.lastCmd="b";
   if(st.starts.length<2){st.msg="Can't go back";setPrompt();return;}
   var back=count||1,prev=null;
   while(back-->0&&st.starts.length>1){
    st.starts.pop();
    prev=st.starts[st.starts.length-1];
   }
   st.fi=prev.fi;st.pos=prev.pos;
   if(st.pos===0)st.headerShown[st.fi]=false;
   if(st.opts.clear)clearScreen();
   moreShow(morePageRows(st.opts),false);return;
  case "f":
   st.lastCmd="f";
   st.pos=Math.min(st.files[st.fi].lines.length,
    st.pos+morePageRows(st.opts)*(count||1));
   if(moreAtEnd()){finishMore(st.status);return;}
   if(st.pos>=st.files[st.fi].lines.length){setPrompt();return;}
   moreShow(morePageRows(st.opts),true);return;
  case "s":
   st.lastCmd="s";
   st.pos=Math.min(st.files[st.fi].lines.length,
    st.pos+(count||1));
   if(moreAtEnd()){finishMore(st.status);return;}
   if(st.pos>=st.files[st.fi].lines.length){setPrompt();return;}
   moreShow(morePageRows(st.opts),true);return;
  case "/":
   st.searching=true;st.searchBuf="";setPrompt();return;
  case "n":
   if(!st.lastSearch){st.msg="No previous pattern";setPrompt();return;}
   moreSearch(st.lastSearch);return;
  case "=":
   st.msg=String(st.pos);setPrompt();return;
  case ":":
   st.coloning=true;st.colonBuf="";setPrompt();return;
  case "h":case "?":
   moreHelp();setPrompt();return;
  case "v":{
   var vf=st.files[st.fi];
   if(!vf.name||vf.name==="-"){
    st.msg="more: no file to edit";setPrompt();return;}
   st.suspended=true;
   if(st.ttyPrev){ttyS.raw=st.ttyPrev.raw;
    ttyS.cbreak=st.ttyPrev.cbreak;} // ed gets the cooked tty
   startEd(vf.name);
   return;}
  case "!":
   st.shelling=true;st.shellBuf="";setPrompt();return;
  case ".":
   if(st.lastCmd&&st.lastCmd!==".")moreKey(st.lastCmd);
   return;
  default:
   setPrompt();return;
 }
}
// sl, the classic typo
var slTimer=null,slEl=null;
function slArt(tick,f){
 if(f.indexOf("l")>=0)return [
  tick%2?"   O  o":"    o  O",
  "  _  ___",
  " |_|___|__",
  " | yayix  |",
  "  O  O  O"];
 var a=[
  tick%2?"          O   o    O":"             o   O    o",
  tick%2?"       o":"          o",
  "     _   ____   ____________   __________",
  "    | | /    / |            | |          |",
  "  __|_|/  o   /|   yayix    |-|   coal   |",
  " |________________________________________|",
  "   O   O     O     O     O     O     O"];
 if(f.indexOf("a")>=0)a.push("    o/    o/     help!      o/");
 return a;
}
function slFrame(x,cols,tick,f){
 f=f||"";
 var art=slArt(tick,f),lines=art.map(function(line){
  var t=x>=0?(" ".repeat(x)+line):line.slice(-x);
  return t.slice(0,cols);
 });
 if(f.indexOf("F")>=0){ // it flies, a little
  var up=Math.max(0,Math.min(3,Math.floor((cols-x)/18)));
  while(lines.length<art.length+3)lines.unshift("");
  for(var i=0;i<up;i++){lines.shift();lines.push("");}
 }
 return lines;
}
function stopSl(hit){
 if(slTimer)clearInterval(slTimer);
 slTimer=null;
 if(slEl&&slEl.parentNode)slEl.parentNode.removeChild(slEl);
 slEl=null;
 if(hit)print("^C");
 setPrompt();
}
function startSl(f){
 var fs=16;try{fs=parseFloat(getComputedStyle(term).fontSize)||16;}catch(e){}
 var cols=Math.max(32,Math.min(88,Math.floor(((term.clientWidth||640)-38)/(fs*0.6))));
 var art=slArt(0,f),w=Math.max.apply(null,art.map(function(l){return l.length;}));
 var x=cols-4,tick=0; // nose first
 slEl=document.createElement("div");
 slEl.style.whiteSpace="pre";slEl.style.overflow="hidden";
 out.appendChild(slEl);
 lineEl.textContent="";
 function draw(){slEl.textContent=slFrame(x,cols,tick,f).join("\n");term.scrollTop=term.scrollHeight;}
 draw();
 slTimer=setInterval(function(){
  x-=2;tick++;
  if(x<-w){stopSl(false);return;}
  draw();
 },65);
}

function doLogout(){
 // session ends, the fake disk stays. getty resets the tty
 // sane, so a raw or -echo shell cannot trap the next login
 ttyS=ttyDefaults();ttyHeld="";
 singleUser=false;
 buf="";ed=null;telnet=null;moreState=null;history=[];hpos=0;lastStatus=0;umaskVal=0o022;
 cwd="/";oldcwd="/";curOwner="";
 env={HOME:"/",PATH:"/bin:/usr/bin",USER:"",LOGNAME:"",SHELL:"/bin/sh",TERM:"vt100",PWD:"/"};
 exported={HOME:1,PATH:1,USER:1,LOGNAME:1,SHELL:1,TERM:1,PWD:1};
 shFuncs={};shPos=[];shName="sh";xtrace=false;errexit=false;readonlyVars={};trap0=null;
 traps={};hupJobs();
 if(shProc){reapProc(shProc);shProc=null;}
 spawnGetty();
 phase="login";print("\n");setPrompt();focusTerm();
}
function submitLogin(){
 var name=buf.trim();buf="";print("login: "+(ttyS.echo?name:""));
 var u=users()[name];
 phase="wait";setPrompt();
 // login reads the password file, the motd and the mail
 // spool, then execs the shell. the heads seek and sh
 // loads: a pause, as it was, not an instant prompt.
 var wait=420+diskSeekMs("rk0","/etc/passwd")+
  diskSeekMs("rk0","/etc/motd")+
  diskSeekMs("rk0",u?u.home:"/")+
  diskSeekMs("rk0","/bin/sh");
 setTimeout(function(){
  if(!u){print("login incorrect");
   setTimeout(function(){phase="login";setPrompt();focusTerm();},600);
   return;}
  env.USER=name;env.LOGNAME=name;curOwner=name;
  env.HOME=u.home;env.SHELL=u.shell;
  if(gettyProc){reapProc(gettyProc);gettyProc=null;}
  spawnSh(name);
  cwd=(nodeAt(u.home)&&nodeAt(u.home).type==="d")?pathOf(u.home):"/";
  oldcwd=cwd;env.PWD=cwd;
  var motd=nodeAt("/etc/motd");
  if(motd&&motd.content)print(motd.content);
  var mail=nodeAt("/usr/spool/mail/"+name);
  if(mail&&mail.content)print("You have mail.");
  setTimeout(function(){
   phase="shell";flushNotices();setPrompt();focusTerm();
  },220);
 },wait);
}
// boot, the 1979 way: the console sits at # until the operator
// types boot, the bootstrap asks Boot :, the operator names the
// kernel on its disk, the kernel prints mem = and init gives a
// single-user shell. ^D (or exit) runs /etc/rc and getty/login.
// no banner, no percentages: silence, prompts, one number.
function boot(){
 phase="console";singleUser=false;buf="";
 setPrompt();focusTerm();
}
function submitConsole(){
 var line=buf.trim();buf="";print("# "+line);
 if(line!=="boot"){setPrompt();return;} // wrong word, silence, # again
 phase="bootdev";print("Boot");setPrompt();focusTerm();
}
function submitBootDev(){
 var line=buf.trim();buf="";print(": "+line);
 if(line.replace(/\s+/g,"")!=="rk(0,0)yayix"&&
    line.replace(/\s+/g,"")!=="rk(0,0)/yayix"){
  // no such kernel there: the bootstrap just asks again
  phase="wait";setPrompt();
  bootTimer=setTimeout(function(){
   phase="bootdev";print("Boot");setPrompt();focusTerm();},900);
  return;}
 phase="wait";setPrompt();
 // rk05 seek, spin, load /yayix: a second of disk, then mem =
 disks.rk0.spinning=true;disks.rk0.cyl=cylOfPath("/yayix");
 bootTimer=setTimeout(function(){
  bootTimer=null;
  print("mem = 478208");
  env.USER="root";env.LOGNAME="root";curOwner="root";
  env.HOME="/";env.SHELL="/bin/sh";env.PWD="/";
  cwd="/";oldcwd="/";singleUser=true;phase="shell";
  if(!initProc||initProc.state==="Z")
   initProc=mkProc({pid:1,ppid:0,user:"root",uid:0,cmd:"init",
    daemon:true,tty:"?",state:"S",cwd:"/",ignore:{1:1,2:1,3:1}});
  spawnSh("root");startScheduler();
  setPrompt();focusTerm();
 },1200);
}
function goMulti(){
 // ^D in single-user: init runs /etc/rc, then getty and login
 singleUser=false;buf="";contBuf="";phase="wait";setPrompt();
 var rc=nodeAt("/etc/rc");
 function toLogin(){
  spawnGetty();
  phase="login";print("\n");setPrompt();focusTerm();}
 if(!rc||rc.type!=="f"){toLogin();return;}
 try{
  execAsyncTop("sh /etc/rc",function(res){
   var clean=res.replace(/__EXIT__/g,"").replace(/__PANIC__[\s\S]*/,"");
   if(clean)print(clean);
   toLogin();});
 }catch(e){toLogin();}
}
function submit(){
 var line=buf;buf="";setPrompt();
 print((ed?"":(contBuf?"> ":promptStr()))+(ttyS.echo?line:""));
 if(telnet){telnetCmd(line);return;}
 if(ed){edCmd(line);setPrompt();return;}
 if(!contBuf&&!line.trim()){setPrompt();return;}
 var full=contBuf?contBuf+line:line;
 if(incompleteInput(full)){contBuf=full+"\n";setPrompt();return;}
 contBuf="";
 line=full;
 if(line.trim()){history.push(line);hpos=history.length;}
 finishSubmit(line);
}
function printBaud(text,done){
 // the console is 9600 baud, about 960 characters a second:
 // large output arrives line by line, ls entries one by one,
 // cat a line at a time, not all at once. small output is
 // instant to the eye, as it was. ^C stops the stream.
 // small output is instant to the eye at 9600; at 300 baud
 // even a line takes its time, and ^S holds it all
 if(!text||(!ttyS.stopped&&
   text.length<=Math.max(8,Math.floor(ttyS.baud/80)))){
  if(text)print(text);done();return;}
 var lines=text.replace(/\n$/,"").split("\n");
 var perTick=(ttyS.baud/10)*0.04; // characters per 40ms tick, at the real rate
 var budget=0,li=0,shown=0;
 var p={pid:nextPid++,ppid:42,user:env.USER,
  uid:(users()[env.USER]||{}).uid||0,cmd:"tty0",
  bg:false,jobNo:null,state:"R",nice:0,nohup:false,
  ignore:ignoredTraps(),cwd:cwd,timer:null,kind:"io",
  remaining:0,status:0,sig:0,tty:"co",trapOut:""};
 procs.push(p);fgProc=p;phase="run";setPrompt();
 function finish(interrupted){
  if(p.timer)clearInterval(p.timer);
  reapProc(p);
  if(fgProc===p)fgProc=null;
  if(phase==="run")phase="shell";
  done(interrupted);
 }
 p.cb=function(d){finish(!!d.sig);};
 p.timer=setInterval(function(){
  if(ttyS.stopped)return; // ^S: held until ^Q
  budget+=perTick;
  while(li<lines.length){
   var line=lines[li],cost=line.length+1-shown;
   if(budget<cost){
    // a long line still streams, character by character
    if(shown===0&&budget>=1){
     shown=Math.floor(budget);budget-=shown;
     var part=document.createElement("div");
     part.textContent=line.slice(0,shown);
     part.setAttribute("data-partial","1");
     out.appendChild(part);scroll();
    }else if(budget>=1){
     var add=Math.floor(budget);shown+=add;budget-=add;
     var last=out.children[out.children.length-1];
     if(last)last.textContent=line.slice(0,shown);
     scroll();
    }
    break;
   }
   budget-=cost;
   if(shown>0){
    var last2=out.children[out.children.length-1];
    if(last2)last2.textContent=line;
   }else{
    var d=document.createElement("div");
    d.textContent=line;out.appendChild(d);
   }
   li++;shown=0;scroll();
  }
  if(li>=lines.length)finish(false);
 },40);
}
function finishSubmit(line){
 try{
  execAsyncTop(line,function(res){
   var mpi=res.indexOf("__MORE__\u0001");
   if(mpi>=0){
    if(mpi>0)print(res.slice(0,mpi));
    try{startMore(JSON.parse(res.slice(mpi+9)));}
    catch(e){print("more: internal error\n");setPrompt();}
    return;}
   var tli=res.indexOf("__TELNET__");
   if(tli>=0){if(tli>0)print(res.slice(0,tli));
    startTelnet(res.slice(tli+10));return;}
   if(res.indexOf("__ED__")===0){startEd(res.slice(6));return;}
   var sli=res.indexOf("__SL__");
   if(sli>=0){if(sli>0)print(res.slice(0,sli));startSl(res.slice(sli+6));return;}
   var pani=res.indexOf("__PANIC__");
   if(pani>=0){if(pani>0)print(res.slice(0,pani));showPanic(res.slice(pani+9));return;}
   if(phase==="panic"||dead&&root&&Object.keys(root.children).length===0&&res===""){showPanic("");return;}
   var exi=res.indexOf("__EXIT__");
   if(exi>=0){if(exi>0)print(res.slice(0,exi));if(singleUser)goMulti();else doLogout();return;}
   printBaud(res,function(){
    if(dead&&root&&Object.keys(root.children).length===0)print("sh: /bin/sh: not found\n(reload to reboot)");
    flushNotices();
    setPrompt();
   });
  });
 }catch(e){print("sh: internal error\n");setPrompt();}
}
// keys, no input element (password managers kept grabbing it)
// input goes through the tty line discipline, like 1979:
// cooked mode edits with erase/kill chars, intr/quit/eof
// are signals, ^S/^Q hold and release output, raw turns
// editing and signals off, cbreak keeps only the signals.
var coarse=window.matchMedia&&window.matchMedia("(pointer:coarse)").matches;
if(!coarse)lineEl.removeAttribute("contenteditable");
function focusTerm(){var t=coarse?lineEl:term;try{t.focus({preventScroll:true});}catch(e){t.focus();}}
function promptPrefix(){return ed?"":(contBuf&&!telnet?"> ":promptStr());}
function ttyKillLine(prefix){
 if(ttyS.echo)print(prefix+(ttyS.echo?buf:"")+ttyCharName(ttyS.kill));
 buf="";setPrompt();}
function ttyAddChar(ch,prefix){
 if(ttyS.raw||ttyS.cbreak){buf+=ch;setPrompt();return;}
 var escaped=buf.endsWith("\\")&&!buf.endsWith("\\\\");
 if(ttyS.erase&&ch===ttyS.erase){
  // \# is a literal #, the 1979 escape
  buf=escaped?buf.slice(0,-1)+ch:buf.slice(0,-1);
  setPrompt();return;}
 if(ttyS.kill&&ch===ttyS.kill){
  if(escaped){buf=buf.slice(0,-1)+ch;setPrompt();return;}
  ttyKillLine(prefix);return;}
 buf+=ch;setPrompt();}
function ttyCtrlCode(e){
 if(!(e.ctrlKey||e.metaKey)||!e.key||e.key.length!==1)return "";
 var n=e.key.toUpperCase().charCodeAt(0)-64;
 return n>=0&&n<32?String.fromCharCode(n):"";}
function ttyFlow(code){
 // ^S/^Q are flow control, not signals; raw turns them off
 if(ttyS.raw)return false;
 if(code&&code===ttyS.stop){ttyS.stopped=true;return true;}
 if(code&&code===ttyS.start){
  ttyS.stopped=false;
  if(ttyHeld){var held=ttyHeld;ttyHeld="";print(held);}
  return true;}
 return false;}
function shellIntr(){
 if(ttyS.echo)print(promptPrefix()+buf+ttyCharName(ttyS.intr));
 buf="";contBuf="";
 if(ed)ed.mode=null;
 else if(traps[2]){var tc=runTrapCmd(2);if(tc.out)print(tc.out);}
 setPrompt();}
function shellQuit(){
 if(ttyS.echo)print(promptPrefix()+buf+ttyCharName(ttyS.quit));
 buf="";
 if(!ed&&traps[3]){var tq=runTrapCmd(3);if(tq.out)print(tq.out);}
 setPrompt();}
term.addEventListener("keydown",function(e){
 if(phase==="boot"||phase==="wait"||phase==="panic"){e.preventDefault();return;}
 var code=ttyCtrlCode(e);
 if(phase==="run"){
  e.preventDefault();
  if(ttyFlow(code))return;
  if(!ttyS.raw&&code&&code===ttyS.intr)fgInterrupt(2);
  else if(!ttyS.raw&&code&&code===ttyS.quit)fgInterrupt(3);
  // ^Z does nothing: no job control in 1979
  return;
 }
 if(phase==="login"||phase==="console"||phase==="bootdev"){
  e.preventDefault();
  if(e.key==="Enter"){
   if(phase==="login")submitLogin();
   else if(phase==="console")submitConsole();
   else submitBootDev();}
  else if(e.key==="Backspace"){buf=buf.slice(0,-1);setPrompt();}
  else if(code){
   if(ttyFlow(code))return;
   if(phase==="login"&&!ttyS.raw&&code===ttyS.intr){
    if(ttyS.echo)print("login: "+buf+ttyCharName(ttyS.intr));
    buf="";setPrompt();}
   else if(phase==="login"&&!ttyS.raw&&code===ttyS.eof&&!buf){
    if(ttyS.echo)print("login: "+ttyCharName(ttyS.eof));
    setPrompt();}}
  else if(e.key.length===1&&!e.altKey){
   // the console monitor and bootstrap are not the tty:
   // no #/@ editing there, just the word. getty/login is.
   if(phase==="login")ttyAddChar(e.key,"login: ");
   else{buf+=e.key;setPrompt();}}
  return;
 }
 if(moreState&&!moreState.suspended){
  e.preventDefault();
  if(code&&ttyFlow(code))return;
  if(ttyS.stopped)return; // output held, pager waits too
  if(e.ctrlKey||e.metaKey){
   var mk=e.key.toLowerCase();
   if(mk==="c")moreKey("c",true);
   else if(mk==="d")moreKey("d",true);
   else if(mk==="b")moreKey("b",true);
   else if(mk==="l")moreKey("l",true);
   else if(mk==="u")moreKey("u",true);
   // ^Z does nothing: no job control in 1979
   return;}
  if(e.key==="Enter")moreKey("Enter");
  else if(e.key==="Backspace")moreKey("Backspace");
  else if(e.key==="Escape")moreKey("Escape");
  else if(e.key.length===1&&!e.altKey)moreKey(e.key);
  return;}
 if(slTimer){e.preventDefault();
  if(code&&ttyFlow(code))return;
  if(!ttyS.raw&&code&&code===ttyS.intr)stopSl(true);return;}
 if(e.isComposing||e.key==="Unidentified")return;
 if(code||e.ctrlKey||e.metaKey){
  e.preventDefault();
  if(ttyFlow(code))return;
  if(ttyS.raw)return; // raw: no signals, no editing
  if(telnet&&code==="\x1d"){ // ^] the telnet escape
   if(ttyS.echo)print(promptPrefix()+buf+"^]");
   buf="";telnet.back=telnet.stage==="escape"?
    (telnet.back||"shell"):telnet.stage;
   telnet.stage="escape";ttyS.echo=true;setPrompt();return;}
  if(telnet&&code&&code===ttyS.intr){
   print(promptPrefix()+buf+"^C");buf="";setPrompt();return;}
  if(telnet&&code&&code===ttyS.eof&&!buf){
   print(promptPrefix()+"^D");
   telnetClose("Connection closed by foreign host.");return;}
  if(code&&code===ttyS.intr)shellIntr();
  else if(code&&code===ttyS.quit)shellQuit();
  else if(code&&ttyS.kill&&code===ttyS.kill)
   ttyKillLine(promptPrefix());
  else if(code&&ttyS.erase&&code===ttyS.erase){
   buf=buf.slice(0,-1);setPrompt();}
  else if(code&&code===ttyS.eof){
   if(ed&&ed.mode){ed.mode=null;setPrompt();}
   else if(!ed&&buf)submit(); // ^D flushes the line as-is
   else if(!ed){
    if(ttyS.echo)print(promptPrefix()+ttyCharName(ttyS.eof));
    if(singleUser)goMulti();else doLogout();}}
  else if(code==="\x0c"){clearScreen();setPrompt();} // ^L redraw
  // ^Z, ^U and friends do nothing unless stty says so
  return;
 }
 if(e.key==="Enter"){e.preventDefault();submit();}
 else if(e.key==="Backspace"){
  // a glass tty sends DEL; it erases too, # is the default
  e.preventDefault();buf=buf.slice(0,-1);setPrompt();}
 else if(e.key==="ArrowUp"){e.preventDefault();if(telnet)return;if(hpos>0){hpos--;buf=history[hpos]||"";setPrompt();}}
 else if(e.key==="ArrowDown"){e.preventDefault();if(telnet)return;if(hpos<history.length){hpos++;buf=history[hpos]||"";setPrompt();}}
 else if(e.key==="Tab"||e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();}
 else if(e.key.length===1&&!e.altKey){
  e.preventDefault();ttyAddChar(e.key,promptPrefix());}
});
// mobile keyboards that skip keydown: same discipline, so
// # and @ edit on the phone too, backspace still erases
lineEl.addEventListener("beforeinput",function(e){
 e.preventDefault();
 if(phase==="boot"||phase==="wait"||phase==="panic"||phase==="run")return;
 if(ttyS.stopped&&moreState)return;
 if(phase==="login"||phase==="console"||phase==="bootdev"){
  if(e.inputType==="insertText"&&e.data)
   for(var i=0;i<e.data.length;i++){
    if(phase==="login")ttyAddChar(e.data[i],"login: ");
    else{buf+=e.data[i];setPrompt();}}
  else if(e.inputType==="deleteContentBackward"){
   buf=buf.slice(0,-1);setPrompt();}
  else if(e.inputType==="insertParagraph"||e.inputType==="insertLineBreak"){
   if(phase==="login")submitLogin();
   else if(phase==="console")submitConsole();
   else submitBootDev();}
  return;
 }
 if(moreState&&!moreState.suspended){
  if(e.inputType==="insertText"&&e.data)
   for(var mii=0;mii<e.data.length;mii++)moreKey(e.data[mii]);
  else if(e.inputType==="deleteContentBackward")moreKey("Backspace");
  else if(e.inputType==="insertParagraph"||e.inputType==="insertLineBreak")
   moreKey("Enter");
  return;}
 if(slTimer)return;
 if(e.inputType==="insertText"&&e.data)
  for(var j=0;j<e.data.length;j++)
   ttyAddChar(e.data[j],promptPrefix());
 else if(e.inputType==="deleteContentBackward"){
  buf=buf.slice(0,-1);setPrompt();}
 else if(e.inputType==="insertParagraph"||e.inputType==="insertLineBreak")
  submit();
});
term.addEventListener("paste",function(e){
 e.preventDefault();
 if((phase!=="shell"&&phase!=="console"&&phase!=="bootdev")||slTimer||moreState)return;
 var t=(e.clipboardData||window.clipboardData).getData("text");
 t=t.replace(/[\r\n]+/g," ");
 // paste goes through the discipline too, like typing fast
 if(phase==="shell")
  for(var i=0;i<t.length;i++)ttyAddChar(t[i],promptPrefix());
 else{buf+=t;setPrompt();}
});
term.addEventListener("click",focusTerm);
boot();
if(!coarse)focusTerm();
window.__unixTest={exec:exec,startMore:startMore,moreKey:moreKey,
 getMore:function(){return moreState?{fi:moreState.fi,pos:moreState.pos,
  files:moreState.files.length,msg:moreState.msg,
  searching:moreState.searching,suspended:!!moreState.suspended,
  prompt:morePromptText()}:null;},nodeAt:nodeAt,startEd:startEd,edCmd:edCmd,getEd:function(){return ed;},getCwd:function(){return cwd;},getEnv:function(){return env;},isDead:function(){return dead;},slFrame:slFrame,startSl:startSl,stopSl:stopSl,isSl:function(){return !!slTimer;},getPhase:function(){return phase;},isSingle:function(){return singleUser;},submitConsole:submitConsole,submitBootDev:submitBootDev,goMulti:goMulti,submitLogin:submitLogin,submit:submit,doLogout:doLogout,setBuf:function(v){buf=v;setPrompt();},incompleteInput:incompleteInput,getCont:function(){return contBuf;},getTape:function(){return tape;},
 getDisks:function(){return disks;},
 tapeInfo:function(){return{online:tape.online,pos:tape.pos,
  files:tape.files.length,feet:tapeFeet(),
  totalFeet:tapeFeet(tape.files.length)};},
 getProcs:function(){return procs.map(function(p){ensureProc(p);
  return{pid:p.pid,ppid:p.ppid,user:p.user,cmd:p.cmd,state:p.state,
  jobNo:p.jobNo,nice:p.nice,nohup:p.nohup,status:p.status,sig:p.sig,
  bg:p.bg,size:p.size,resident:p.resident,cpuMs:p.cpuMs};});},
 cronCheck:cronCheck,uucpTick:uucpTick,uucpJobs:uucpJobs,atJobs:atJobs,atrunDue:atrunDue,
 memInfo:function(){return{mem:MEM_USER,resident:residentBytes(),
  total:totalProcBytes(),load:loadAvg};},
 fgInterrupt:fgInterrupt,execAsync:execAsyncTop,
 getTelnet:function(){return telnet?{host:telnet.host,stage:telnet.stage,user:telnet.user,cwd:telnet.cwd}:null;},telnetUp:function(){return telnetUp.slice();},startTelnet:startTelnet,telnetCmd:telnetCmd,getTty:function(){return Object.assign({},ttyS);},ttyAddChar:ttyAddChar,
 ioDelay:function(line){return ioDelayForNode(shParse(line));},access:access,
 flushNotices:flushNotices,getTraps:function(){return Object.assign({},traps);}};
})();
