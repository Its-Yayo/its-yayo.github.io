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
var CMDS=["ls","ll","cd","pwd","cat","cp","mv","rm","mkdir","rmdir","echo","whoami","uname","ps","date","ed","chmod","chown","df","du","grep","wc","head","tail","clear","man","more","touch","help","sync","true","false","tty","who","env","set","ln","file","sleep","kill","test","cal","stty","od","strings","sort","uniq","tee","diff","find","mount","wall","mail","passwd","su","expr","umask","ioctl","sl","exit","logout","sh","awk","sed","mt","tar","dump","restor","jobs","nohup","nice","cc","fsck","mkfs","umount","crypt","yes","cron","update"];
var BUILTINS=["cd","pwd","echo","set","umask","exit","logout","export","readonly","shift","break","continue","return","read","eval","trap","wait","jobs",":","."]; // these live in sh, the rest live in /bin
// fake fs
function freshFS(){return D({
 bin:bin(CMDS.filter(function(c){return BUILTINS.indexOf(c)<0;})), // builtins have no file, they are sh itself
 dev:D({console:DEV("0, 0"),tty:DEV("2, 0"),tty0:DEV("2, 0"),null:DEV("1, 3"),rk0:DEV("0, 0"),rk1:DEV("0, 1"),mt0:DEV("3, 0")}),
 etc:D({
  passwd:F("root::0:0:the superuser:/:/bin/sh\ndaemon::1:1:system daemons:/:/bin/sh\nbin::2:2:binary owner:/bin:/bin/sh\nsys::3:3:system:/usr/sys:/bin/sh\nadm::4:4:accounting:/usr/adm:/bin/sh\nuucp::5:5:unix to unix copy:/usr/spool/uucppublic:/bin/sh\nnobody::32767:32767:unprivileged user:/nonexistent:/bin/sh\nyayo::1000:1000:Yayo:/usr/yayo:/bin/sh\n"),
  group:F("root::0:\ndaemon::1:\nbin::2:\nsys::3:\nadm::4:\nuucp::5:\nyayo::1000:\n"),
  motd:F("Welcome to Yayix 1.0.1.\nIt is a toy system, simulated.\nNothing here is real.\nRead README. Type help for\ncommands. Reload to reboot.\nBe careful as root.\n"),
  rc:F("echo 'booting yayix'\ndate\ncron\nupdate\n")
 }),
 tmp:D({},0o1777),
 usr:D({
  bin:bin(["ld","as","ar","nroff","troff","lint","yacc","lex"]),
  lib:D({"libc.a":F("!<arch>\n",0o644),crontab:F("# minute hour day month weekday command\n# cron reads this file every minute, as root.\n")}),
  man:D({man1:D({ls:F("LS(1)\n\nls - list contents of directory\n"),ed:F("ED(1)\n\ned - text editor\n")})}),
  spool:D({uucppublic:D({}),mail:D({})}),
  yayo:D({notes:F("observacion\npresencia\nintencion\ncalma\n")}),
  adm:D({}),sys:D({}),
  src:D({README:F("small tools, sharp edges.\n")})
 }),
 yayix:F("yayix kernel, pdp-11/70, text+data 64k\n"+"\u0000".repeat(4096),0o755),
 "README":F("yayix 1.0.1\n\nIt is a small system. It runs\nin your browser, and it does not\nleave it. I made it as a toy.\n\nIt has a shell, an editor, and\nsmall tools. It has a disk, a\ntape, and a console. You can\nbreak it. Reload, and it boots\nagain.\n\nBoot it:\n  boot\n  rk(0,0)yayix\n  ^D (or exit)\n\nTry:\n  ls -l /\n  cat /etc/motd\n  ed notes\n  help\n\nI built it with plain HTML, CSS,\nand JavaScript. It runs in your\nbrowser, and it has no server.\nIts files live in memory, and a\nreload resets it.\n\n--\n\nCopyright (c) Yayo.\n\nIt is NOT UNIX V7. It is a toy\nkernel, and I call it Yayix. I\nmade it inspired by UNIX V7.\n\nI had the idea to put it inside\nmy personal blog, Yayo's Mind,\nbecause I am a big fan of the\nhistory of C, UNIX, BSD, SunOS,\nSolaris, IRIX, and Unix in\ngeneral.\n\nI made it between an LLM and me,\nwith my instructions and my\nknowledge of JavaScript. I will\nchange things in it myself in\nthe future, when I can. It is\nnot my number one priority now,\nbecause of my studies.\n\n-- Yayo\n"),
 notes:F("observacion\npresencia\nintencion\ncalma\n")
});}
var root=freshFS(), cwd="/", oldcwd="/", history=[], hpos=0, dead=false, ed=null;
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
var disks={rk0:{size:4872,isize:304,dirty:false,formatted:true,orphans:[],
  spinning:true,cyl:0},
 rk1:{size:4872,isize:304,dirty:false,formatted:false,fs:null,
  mountPoint:null,saved:null,orphans:[],spinning:false,cyl:0}};
function markDirty(path){
 var abs=path?pathOf(path):cwd;
 if(disks.rk1.mountPoint&&(abs===disks.rk1.mountPoint||
   abs.indexOf(disks.rk1.mountPoint+"/")===0))disks.rk1.dirty=true;
 else disks.rk0.dirty=true;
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
function promptStr(){return env.USER==="root"?"# ":"$ ";}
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
function print(s){if(s===undefined||s==="")return;var d=document.createElement("div");d.textContent=String(s).replace(/\n$/,"");out.appendChild(d);scroll();}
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
 mail:"MAIL(1)\n\nmail [user]\n\nWith no argument, read your mail.\nWith a user name, send the standard\ninput to that user as mail.",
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
// a panic is never silent: one line at a time, scrolled into
// view, keyboard dead until reload. era style, no prompt after.
function showPanic(text){
 dead=true;phase="panic";moreState=null;ed=null;
 var body=String(text||"").replace(/^\n+/,"").replace(/\n+$/,"");
 if(body.indexOf("panic:")<0)
  body="panic: root file system gone\nsyncing disks... done\n\nhalted. reload to reboot.";
 print("");
 body.split("\n").forEach(function(l){print(l||" ");});
 lineEl.textContent="";
 scroll();
 if(window.requestAnimationFrame)
  requestAnimationFrame(function(){scroll();});
 setTimeout(scroll,60);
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
var initProc=null,shProc=null,gettyProc=null,cronProc=null,updateProc=null;
var schedTimer=null,loadAvg=0,lastCronMinute=-1,lastUpdateAt=0;
var PROC_SIZE={init:16384,sh:49152,getty:16384,login:24576,cron:24576,
 update:8192,yes:8192,sleep:24576,ps:24576,ed:32768,awk:65536,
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
 if(updateProc&&updateProc.state!=="Z"&&now-lastUpdateAt>=30000){
  lastUpdateAt=now;
  disks.rk0.dirty=false;disks.rk1.dirty=false;}}
function startScheduler(){
 if(schedTimer)return;
 schedTimer=setInterval(schedTick,100);}
function startDaemon(name){
 if(name==="cron"&&cronProc&&cronProc.state!=="Z")return cronProc;
 if(name==="update"&&updateProc&&updateProc.state!=="Z")return updateProc;
 var p=mkProc({ppid:1,user:"root",uid:0,cmd:name,daemon:true,
  tty:"?",state:"S",cwd:"/",ignore:{1:1,2:1,3:1}});
 if(name==="cron"){cronProc=p;lastCronMinute=-1;}
 if(name==="update"){updateProc=p;lastUpdateAt=Date.now();}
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
  if(out){
   var savedU=env.USER,savedO=curOwner;
   env.USER="root";curOwner="root";
   writeFile("/usr/spool/mail/root",
    "From cron "+new Date().toDateString()+"\n"+out,true);
   var spool=nodeAt("/usr/spool/mail");
   if(spool&&spool.children.root){
    spool.children.root.mode=0o600;
    spool.children.root.owner="root";}
   env.USER=savedU;curOwner=savedO;}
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
  case "cc":{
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
  var f=flags(),fields={s:"Yayix",n:"yayo",r:"1.0.1",v:"#1",m:"PDP-11/70"},pick=[];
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
 case "sync":disks.rk0.dirty=false;disks.rk1.dirty=false;return "";
 case "yes":{
  // foreground, background and piped yes are real processes,
  // handled before this. in a script or command substitution
  // the shell runs synchronously, so one chunk stands in.
  var yline=(args[0]!==undefined?args[0]:"y")+"\n";
  return yline.repeat(Math.ceil(8192/yline.length));}
 case "cron":case "update":{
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
   disks.rk1.dirty=false;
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
  disks.rk1.size=blocks;disks.rk1.formatted=true;disks.rk1.dirty=false;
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
   disk.dirty=false;
   fout+="** File system was modified\n";
  }
  lastStatus=0;return fout;}
 case "wall":{
  var wmsg=args.length?args.join(" ")+"\n":(stdin||"");
  if(!wmsg)return usage("wall");
  return "\nBroadcast message from "+env.USER+" (tty0) ...\n\n"+wmsg;}
 case "mail":{
  bad=badOpt("","mail [user]");if(bad)return bad;
  if(args.length>1)return usage("mail [user]");
  var spool=nodeAt("/usr/spool/mail");
  if(args.length){
   if(!users()[args[0]])return err(args[0]+": no such user");
   var body=stdin||"";
   if(spool){var entry="From "+env.USER+" "+new Date().toDateString()+"\n"+(body||"(no message)")+"\n";
    var mw=writeFile("/usr/spool/mail/"+args[0],entry,true);
    if(mw&&typeof mw==="string")return mw;
    var nm=spool.children[args[0]];
    if(nm){nm.mode=0o600;nm.owner=args[0];nm.group=primaryGroup(args[0]);}}
   return "";
  }
  var mine=spool&&spool.children[env.USER];
  if(!mine||!mine.content)return "No mail.\n";
  var mtext=mine.content;mine.content="";return mtext;}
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
// ---- cc, a small C compiler, 1979 style. it does not make real
// pdp-11 code; a.out carries the program and the shell runs it.
// the experience is the point: cc hello.c, ./a.out, errors and all.
var CC_BUILTINS=["printf","fprintf","sprintf","puts","putchar","getchar",
 "scanf","gets","fgets","exit","abort","atoi","atol","atof","abs","labs",
 "strlen","strcpy","strncpy","strcat","strcmp","strncmp","strchr","strstr",
 "malloc","calloc","realloc","free","rand","srand","time",
 "isalpha","isdigit","isspace","isupper","islower","toupper","tolower"];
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
     var sz=fields.reduce(function(a,f){
      return a+ccTypeSize(f.type)*(f.dims&&f.dims[0]?f.dims[0]:1);},0);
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
    if(prog.funcs[name]||CC_BUILTINS.indexOf(name)>=0)return;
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
// the a.out interpreter
function ccScope(parent){return{vars:{},parent:parent||null};}
function ccLookup(scope,name){
 for(var s=scope;s;s=s.parent)
  if(Object.prototype.hasOwnProperty.call(s.vars,name))return s.vars[name];
 return null;
}
function ccZeroValue(type,dims,prog){
 if(dims&&dims.length){
  var n=dims[0]||0,arr=[];
  for(var i=0;i<n;i++)
   arr.push(dims.length>1?ccZeroValue(type,dims.slice(1),prog):
    type.base==="struct"&&!type.ptr?ccZeroStruct(type,prog):0);
  return{__ptr:1,arr:arr,off:0,et:type,isArray:true,len:n};
 }
 if(type.base==="struct"&&!type.ptr)return ccZeroStruct(type,prog);
 return 0;
}
function ccZeroStruct(type,prog){
 var def=prog.structs[type.structName]||{fields:[]},fields={},types={};
 def.fields.forEach(function(f){
  fields[f.name]=ccZeroValue(f.type,f.dims,prog);types[f.name]=f.type;});
 return{__struct:1,fields:fields,types:types};
}
function ccInitValue(state,scope,decl){
 var type=decl.type,dims=decl.dims||[];
 if(decl.init&&decl.init.k==="str"&&dims.length){
  var s=decl.init.v,arr=[];
  for(var i=0;i<s.length;i++)arr.push(s.charCodeAt(i));
  if(!dims[0]||arr.length<dims[0])arr.push(0);
  while(dims[0]&&arr.length<dims[0])arr.push(0);
  return{__ptr:1,arr:arr,off:0,et:type,isArray:true,len:arr.length};
 }
 if(dims.length){
  var v=ccZeroValue(type,dims,state.prog);
  if(decl.init&&decl.init.k==="initlist"){
   var items=decl.init.items;
   if(!dims[0]){v.len=items.length;
    while(v.arr.length<items.length)v.arr.push(0);}
   items.forEach(function(it,i){
    v.arr[i]=dims.length>1?
     ccInitValue(state,scope,{type:type,dims:dims.slice(1),init:it}):
     ccWrap(ccEval(state,scope,it),type);});
  }
  return v;
 }
 if(decl.init){
  if(decl.init.k==="initlist"){
   if(type.base==="struct"&&!type.ptr){
    var sv=ccZeroStruct(type,state.prog);
    var def=state.prog.structs[type.structName]||{fields:[]};
    decl.init.items.forEach(function(it,i){
     var f=def.fields[i];if(!f)return;
     sv.fields[f.name]=ccInitValue(state,scope,
      {type:f.type,dims:f.dims,init:it});});
    return sv;
   }
   return ccWrap(ccEval(state,scope,decl.init.items[0]),type);
  }
  var val=ccEval(state,scope,decl.init);
  return ccIsPtr(val)||(val&&val.__struct)?val:ccWrap(val,type);
 }
 return ccZeroValue(type,dims,state.prog);
}
function ccRef(state,scope,node){
 if(node.k==="paren")return ccRef(state,scope,node.expr);
 if(node.k==="id"){
  var entry=ccLookup(scope,node.name);
  if(!entry)throw ccErr(node.file,node.line,node.name+" undefined");
  return{type:entry.type,
   get:function(){return entry.v;},
   set:function(v){entry.v=ccIsPtr(v)||(v&&v.__struct)?v:
    ccWrap(v,entry.type);}};
 }
 if(node.k==="unary"&&node.op==="*"){
  var p=ccEval(state,scope,node.expr);
  return ccPtrRef(state,p,node);
 }
 if(node.k==="index"){
  var base=ccEval(state,scope,node.base);
  var idx=ccNum(ccEval(state,scope,node.index));
  if(ccIsPtr(base))
   return ccPtrRef(state,{__ptr:1,arr:base.arr,off:base.off+idx,
    et:base.et},node);
  if(typeof base==="string")
   return{type:{base:"char"},get:function(){
    return base.charCodeAt(idx)||0;},set:function(){}};
  throw{ccTrap:"Segmentation fault",sig:11};
 }
 if(node.k==="member"){
  var obj=ccEval(state,scope,node.base);
  if(node.arrow){
   if(ccIsPtr(obj)&&obj.ref)obj=obj.ref.get();
   else if(ccIsPtr(obj)&&obj.arr)obj=obj.arr[obj.off];
  }
  if(!obj||!obj.__struct)throw{ccTrap:"Segmentation fault",sig:11};
  return{type:obj.types[node.name]||{base:"int"},
   get:function(){return obj.fields[node.name];},
   set:function(v){obj.fields[node.name]=
    ccIsPtr(v)||(v&&v.__struct)?v:ccWrap(v,obj.types[node.name]);}};
 }
 throw ccErr(node.file||"cc",node.line||1,"not an lvalue");
}
function ccPtrRef(state,p,node){
 if(!p||p===0||!ccIsPtr(p))throw{ccTrap:"Segmentation fault",sig:11};
 if(p.ref)return p.ref;
 if(!p.arr)throw{ccTrap:"Segmentation fault",sig:11};
 return{type:p.et||{base:"int"},
  get:function(){
   var v=p.arr[p.off];
   return v===undefined?0:v;},
  set:function(v){
   while(p.arr.length<=p.off)p.arr.push(0);
   p.arr[p.off]=ccIsPtr(v)||(v&&v.__struct)?v:ccWrap(v,p.et);}};
}
function ccStep(state){
 if(++state.steps>8000000)
  throw{ccTrap:"Segmentation fault",sig:11,msg:"loop too long"};
}
function ccEval(state,scope,node){
 ccStep(state);
 switch(node.k){
  case "num":return node.v;
  case "str":{
   if(!node.cached)node.cached=ccStrArr(node.v);
   // fresh copy so writes do not corrupt the literal for next run
   return{__ptr:1,arr:node.cached.arr.slice(),off:0,et:{base:"char"}};}
  case "id":{
   var entry=ccLookup(scope,node.name);
   if(entry)return entry.v;
   if(state.prog.funcs[node.name])return{__func:node.name};
   throw ccErr(node.file,node.line,node.name+" undefined");}
  case "paren":return ccEval(state,scope,node.expr);
  case "comma":
   ccEval(state,scope,node.l);return ccEval(state,scope,node.r);
  case "ternary":
   return ccTruthy(ccEval(state,scope,node.cond))?
    ccEval(state,scope,node.then):ccEval(state,scope,node.els);
  case "cast":{
   var cv=ccEval(state,scope,node.expr);
   if(node.type.ptr)return ccIsPtr(cv)?cv:
    (ccNum(cv)===0?0:{__ptr:1,arr:[ccNum(cv)],off:0,et:node.type});
   if(ccIsPtr(cv))return ccNum(cv);
   return ccWrap(ccNum(cv),node.type);}
  case "sizeof":{
   if(node.type){
    var sz=ccTypeSize(node.type);
    if(node.dims)node.dims.forEach(function(d){sz*=d||0;});
    return sz;}
   if(node.expr.k==="str")return node.expr.v.length+1;
   if(node.expr.k==="id"){
    var e2=ccLookup(scope,node.expr.name);
    if(e2&&ccIsPtr(e2.v)&&e2.v.isArray)
     return (e2.v.len||e2.v.arr.length)*ccTypeSize(e2.type);
    if(e2)return ccTypeSize(e2.type);}
   return 2;}
  case "unary":{
   var op=node.op;
   if(op==="&"){
    if(node.expr.k==="id"&&state.prog.funcs[node.expr.name]&&
       !ccLookup(scope,node.expr.name))
     return{__func:node.expr.name};
    var r=ccRef(state,scope,node.expr);
    // array element address: keep arr+off when possible
    if(node.expr.k==="index"){
     var b=ccEval(state,scope,node.expr.base);
     var ix=ccNum(ccEval(state,scope,node.expr.index));
     if(ccIsPtr(b))return{__ptr:1,arr:b.arr,off:b.off+ix,et:b.et};}
    if(node.expr.k==="id"){
     var en=ccLookup(scope,node.expr.name);
     if(en&&ccIsPtr(en.v)&&en.v.isArray)return en.v;}
    return{__ptr:1,ref:r,et:r.type};}
   if(op==="*")return ccRef(state,scope,node).get();
   if(op==="++"||op==="--"){
    var r2=ccRef(state,scope,node.expr),old=r2.get();
    var nv=ccIsPtr(old)?{__ptr:1,arr:old.arr,
     off:old.off+(op==="++"?1:-1),et:old.et}:
     ccNum(old)+(op==="++"?1:-1);
    r2.set(nv);return r2.get();}
   var v=ccEval(state,scope,node.expr);
   if(op==="!")return ccTruthy(v)?0:1;
   if(op==="~")return ~ccNum(v);
   if(op==="-")return -ccNum(v);
   if(op==="+")return ccNum(v);
   return v;}
  case "postfix":{
   var r3=ccRef(state,scope,node.expr),o=r3.get();
   var nv2=ccIsPtr(o)?{__ptr:1,arr:o.arr,
    off:o.off+(node.op==="++"?1:-1),et:o.et}:
    ccNum(o)+(node.op==="++"?1:-1);
   r3.set(nv2);return o;}
  case "index":case "member":
   return ccRef(state,scope,node).get();
  case "assign":{
   var ref=ccRef(state,scope,node.l);
   var rv=ccEval(state,scope,node.r);
   if(node.op==="="){ref.set(rv);return ref.get();}
   var cur=ref.get(),res;
   if(ccIsPtr(cur)&&(node.op==="+="||node.op==="-=")){
    res={__ptr:1,arr:cur.arr,
     off:cur.off+(node.op==="+="?ccNum(rv):-ccNum(rv)),et:cur.et};
   }else{
    res=ccBinary(state,node.op.slice(0,-1),cur,rv,node);
   }
   ref.set(res);return ref.get();}
  case "binary":{
   if(node.op==="&&")
    return ccTruthy(ccEval(state,scope,node.l))&&
     ccTruthy(ccEval(state,scope,node.r))?1:0;
   if(node.op==="||")
    return ccTruthy(ccEval(state,scope,node.l))||
     ccTruthy(ccEval(state,scope,node.r))?1:0;
   var l=ccEval(state,scope,node.l),r=ccEval(state,scope,node.r);
   return ccBinary(state,node.op,l,r,node);}
  case "call":return ccCall(state,scope,node);
 }
 throw ccErr(node.file||"cc",node.line||1,"syntax error");
}
function ccBinary(state,op,l,r,node){
 if(op==="+"||op==="-"){
  if(ccIsPtr(l)&&typeof r==="number")
   return{__ptr:1,arr:l.arr,off:l.off+(op==="+"?r:-r),et:l.et,ref:l.ref};
  if(op==="+"&&typeof l==="number"&&ccIsPtr(r))
   return{__ptr:1,arr:r.arr,off:r.off+l,et:r.et,ref:r.ref};
  if(op==="-"&&ccIsPtr(l)&&ccIsPtr(r))
   return (l.off||0)-(r.off||0);
 }
 var a=ccNum(l),b=ccNum(r);
 var bothInt=Number.isInteger(a)&&Number.isInteger(b);
 switch(op){
  case "+":return a+b;case "-":return a-b;case "*":return a*b;
  case "/":
   if(b===0)throw{ccTrap:"Floating exception",sig:8};
   return bothInt?Math.trunc(a/b):a/b;
  case "%":
   if(b===0)throw{ccTrap:"Floating exception",sig:8};
   return bothInt?a%b:a-Math.trunc(a/b)*b;
  case "<<":return a<<b;case ">>":return a>>b;
  case "&":return a&b;case "|":return a|b;case "^":return a^b;
  case "==":
   if(ccIsPtr(l)||ccIsPtr(r)){
    if(ccIsPtr(l)&&ccIsPtr(r))
     return l.arr===r.arr&&l.off===r.off?1:0;
    return ccNum(l)===ccNum(r)&&
     (l===0||r===0)?(l===0&&r===0?1:0):0;}
   return a===b?1:0;
  case "!=":return ccBinary(state,"==",l,r,node)?0:1;
  case "<":return a<b?1:0;case "<=":return a<=b?1:0;
  case ">":return a>b?1:0;case ">=":return a>=b?1:0;
 }
 return 0;
}
function ccFormat(fmt,args){
 var ai=0,out="",i=0;
 while(i<fmt.length){
  if(fmt[i]!=="%"){out+=fmt[i++];continue;}
  i++;
  if(fmt[i]==="%"){out+="%";i++;continue;}
  var flags="";
  while(i<fmt.length&&"-+ 0#".indexOf(fmt[i])>=0)flags+=fmt[i++];
  var width="";
  while(i<fmt.length&&/[0-9]/.test(fmt[i]))width+=fmt[i++];
  if(fmt[i]==="*"){width=String(ccNum(args[ai++]));i++;}
  var prec=null;
  if(fmt[i]==="."){i++;prec="";
   while(i<fmt.length&&/[0-9]/.test(fmt[i]))prec+=fmt[i++];
   if(fmt[i]==="*"){prec=String(ccNum(args[ai++]));i++;}}
  var lng=false;
  while(i<fmt.length&&"hl".indexOf(fmt[i])>=0){
   if(fmt[i]==="l")lng=true;i++;}
  var conv=fmt[i++]||"",arg=args[ai++],s="";
  var w=parseInt(width||"0",10),pr=prec===null?null:parseInt(prec||"0",10);
  if(conv==="s"){
   s=ccPtrStr(arg);
   if(pr!==null)s=s.slice(0,pr);
  }else if(conv==="c"){
   s=String.fromCharCode(ccNum(arg)&255);
  }else if("diuoxX".indexOf(conv)>=0){
   var n=ccNum(arg);
   if(conv==="u"||conv==="o"||conv==="x"||conv==="X")
    n=lng?(n>>>0):(n&65535);
   else n=lng?(n|0):ccWrap(n,{base:"int"});
   if(conv==="d"||conv==="i")s=String(n);
   else if(conv==="u")s=String(n>>>0);
   else if(conv==="o")s=(flags.indexOf("#")>=0?"0":"")+(n>>>0).toString(8);
   else s=(flags.indexOf("#")>=0?(conv==="x"?"0x":"0X"):"")+
    (n>>>0).toString(16);
   if(conv==="X")s=s.toUpperCase();
   if(pr!==null&&conv!=="d"&&conv!=="i")
    s=s.padStart(pr,"0");
   if((conv==="d"||conv==="i")&&n>=0){
    if(flags.indexOf("+")>=0)s="+"+s;
    else if(flags.indexOf(" ")>=0)s=" "+s;}
  }else if("fFeEgG".indexOf(conv)>=0){
   var fv=ccNum(arg),p2=pr===null?6:pr;
   if(conv==="f"||conv==="F")s=fv.toFixed(p2);
   else if(conv==="e"||conv==="E")s=fv.toExponential(p2);
   else s=String(parseFloat(fv.toPrecision(p2===0?1:p2)));
   if(conv==="E"||conv==="G")s=s.toUpperCase();
  }else if(conv==="p"){
   s=ccNum(arg).toString(8);
  }else s="%"+conv;
  if(s.length<w){
   if(flags.indexOf("-")>=0)s=s.padEnd(w);
   else if(flags.indexOf("0")>=0&&"diuoxXfFeEgG".indexOf(conv)>=0){
    var sign=s[0]==="-"||s[0]==="+"||s[0]===" "?s[0]:"";
    s=sign+s.slice(sign.length).padStart(w-sign.length,"0");
   }else s=s.padStart(w);
  }
  out+=s;
 }
 return out;
}
function ccWriteStr(ptr,s){
 if(!ccIsPtr(ptr)||!ptr.arr)return;
 for(var i=0;i<s.length;i++)ptr.arr[ptr.off+i]=s.charCodeAt(i)&255;
 ptr.arr[ptr.off+s.length]=0;
}
function ccCall(state,scope,node){
 var name=null;
 if(node.callee.k==="id")name=node.callee.name;
 var args=node.args.map(function(a){return ccEval(state,scope,a);});
 if(!name){
  var callee=ccEval(state,scope,node.callee);
  if(callee&&callee.__func)name=callee.__func;
  else throw{ccTrap:"Segmentation fault",sig:11};
 }
 if(CC_BUILTINS.indexOf(name)>=0||CC_MATH.indexOf(name)>=0)
  return ccBuiltin(state,name,args,node);
 var f=state.prog.funcs[name];
 if(!f)throw{ccTrap:"Segmentation fault",sig:11};
 return ccCallFunc(state,f,args);
}
function ccCallFunc(state,f,args){
 if(++state.depth>500){state.depth--;
  throw{ccTrap:"Segmentation fault",sig:11};}
 var scope=ccScope(state.globals);
 f.params.forEach(function(pr,i){
  if(!pr.name)return;
  var v=args[i]===undefined?0:args[i];
  if(pr.dims&&pr.dims.length&&!ccIsPtr(v))v=ccStrArr(String(v));
  scope.vars[pr.name]={v:ccIsPtr(v)||(v&&v.__struct)?v:
   ccWrap(v,pr.type),type:pr.type};
 });
 state.curFunc=f.name;
 var result=0;
 try{ccExec(state,scope,f.body);}
 catch(e){
  if(e&&e.ccReturn!==undefined)result=e.ccReturn;
  else{state.depth--;throw e;}
 }
 state.depth--;
 return f.retType&&f.retType.base==="void"?0:
  ccIsPtr(result)||(result&&result.__struct)?result:
  ccWrap(result,f.retType);
}
function ccExec(state,scope,node){
 ccStep(state);
 switch(node.k){
  case "empty":case "case":case "default":return;
  case "block":{
   var inner=ccScope(scope);
   node.stmts.forEach(function(s){ccExec(state,inner,s);});
   return;}
  case "decl":
   node.decls.forEach(function(d){
    if(!d.name||d.isFunc)return;
    if(d.type.storage==="static"){
     var key=state.curFunc+":"+d.name;
     if(!state.statics[key])
      state.statics[key]={v:ccInitValue(state,scope,d),type:d.type};
     scope.vars[d.name]=state.statics[key];
    }else{
     scope.vars[d.name]={v:ccInitValue(state,scope,d),type:d.type};
    }});
   return;
  case "expr":ccEval(state,scope,node.expr);return;
  case "if":
   if(ccTruthy(ccEval(state,scope,node.cond)))
    ccExec(state,scope,node.then);
   else if(node.els)ccExec(state,scope,node.els);
   return;
  case "while":
   while(ccTruthy(ccEval(state,scope,node.cond))){
    try{ccExec(state,scope,node.body);}
    catch(e){
     if(e&&e.ccBreak)break;
     if(e&&e.ccContinue)continue;
     throw e;}
    ccStep(state);}
   return;
  case "do":
   do{
    try{ccExec(state,scope,node.body);}
    catch(e){
     if(e&&e.ccBreak)break;
     if(e&&e.ccContinue){/* fall to cond */}
     else throw e;}
    ccStep(state);
   }while(ccTruthy(ccEval(state,scope,node.cond)));
   return;
  case "for":{
   var fscope=ccScope(scope);
   if(node.init)ccExec(state,fscope,node.init);
   while(!node.cond||ccTruthy(ccEval(state,fscope,node.cond))){
    try{ccExec(state,fscope,node.body);}
    catch(e){
     if(e&&e.ccBreak)break;
     if(!(e&&e.ccContinue))throw e;}
    if(node.step)ccEval(state,fscope,node.step);
    ccStep(state);}
   return;}
  case "switch":{
   var val=ccNum(ccEval(state,scope,node.cond));
   var stmts=node.body.k==="block"?node.body.stmts:[node.body];
   var start=-1,def=-1;
   stmts.forEach(function(s,i){
    if(s.k==="case"&&ccConstEval(s.value,state.prog)===val&&start<0)
     start=i;
    if(s.k==="default")def=i;});
   if(start<0)start=def;
   if(start<0)return;
   var sscope=ccScope(scope);
   try{
    for(var i=start;i<stmts.length;i++)ccExec(state,sscope,stmts[i]);
   }catch(e){if(!(e&&e.ccBreak))throw e;}
   return;}
  case "break":throw{ccBreak:1};
  case "continue":throw{ccContinue:1};
  case "return":
   throw{ccReturn:node.expr?ccEval(state,scope,node.expr):0};
 }
}
function ccBuiltin(state,name,args,node){
 var a=args;
 switch(name){
  case "printf":case "fprintf":{
   var fmt=name==="printf"?ccPtrStr(a[0]):ccPtrStr(a[1]);
   var rest=name==="printf"?a.slice(1):a.slice(2);
   var s=ccFormat(fmt,rest);state.out+=s;return s.length;}
  case "sprintf":{
   var s2=ccFormat(ccPtrStr(a[1]),a.slice(2));
   ccWriteStr(a[0],s2);return s2.length;}
  case "puts":state.out+=ccPtrStr(a[0])+"\n";return 0;
  case "putchar":{
   var c=ccNum(a[0])&255;state.out+=String.fromCharCode(c);return c;}
  case "getchar":{
   if(state.inPos>=state.stdin.length)return -1;
   return state.stdin.charCodeAt(state.inPos++);}
  case "gets":case "fgets":{
   if(state.inPos>=state.stdin.length)return 0;
   var nl=state.stdin.indexOf("\n",state.inPos);
   var end=nl<0?state.stdin.length:nl;
   var line=state.stdin.slice(state.inPos,end);
   if(name==="fgets"){
    var max=ccNum(a[1])-1;
    if(line.length>max){line=line.slice(0,max);state.inPos+=max;}
    else{state.inPos=nl<0?end:end+1;line+="\n";}
   }else state.inPos=nl<0?end:end+1;
   ccWriteStr(a[0],line.replace(/\n$/,"")+(name==="fgets"&&line.endsWith("\n")?"\n":""));
   return a[0];}
  case "scanf":return ccScanf(state,ccPtrStr(a[0]),a.slice(1));
  case "exit":throw{ccExit:ccNum(a[0])};
  case "abort":throw{ccTrap:"Abort",sig:6};
  case "atoi":return parseInt(ccPtrStr(a[0]),10)||0;
  case "atol":return parseInt(ccPtrStr(a[0]),10)||0;
  case "atof":return parseFloat(ccPtrStr(a[0]))||0;
  case "abs":case "labs":return Math.abs(ccNum(a[0]));
  case "strlen":return ccPtrStr(a[0]).length;
  case "strcpy":ccWriteStr(a[0],ccPtrStr(a[1]));return a[0];
  case "strncpy":{
   var src=ccPtrStr(a[1]).slice(0,ccNum(a[2]));
   ccWriteStr(a[0],src);return a[0];}
  case "strcat":ccWriteStr(a[0],ccPtrStr(a[0])+ccPtrStr(a[1]));
   return a[0];
  case "strcmp":{
   var x=ccPtrStr(a[0]),y=ccPtrStr(a[1]);
   return x<y?-1:x>y?1:0;}
  case "strncmp":{
   var x2=ccPtrStr(a[0]).slice(0,ccNum(a[2])),
       y2=ccPtrStr(a[1]).slice(0,ccNum(a[2]));
   return x2<y2?-1:x2>y2?1:0;}
  case "strchr":{
   var hay=ccPtrStr(a[0]),ix=hay.indexOf(String.fromCharCode(ccNum(a[1])));
   if(ix<0)return 0;
   return ccIsPtr(a[0])?{__ptr:1,arr:a[0].arr,off:a[0].off+ix,et:a[0].et}:
    ccStrArr(hay.slice(ix));}
  case "strstr":{
   var h2=ccPtrStr(a[0]),ix2=h2.indexOf(ccPtrStr(a[1]));
   if(ix2<0)return 0;
   return ccIsPtr(a[0])?{__ptr:1,arr:a[0].arr,off:a[0].off+ix2,et:a[0].et}:
    ccStrArr(h2.slice(ix2));}
  case "malloc":case "calloc":{
   var n=name==="malloc"?ccNum(a[0]):ccNum(a[0])*ccNum(a[1]);
   if(n<0)return 0;
   var arr=new Array(Math.max(1,n)).fill(0);
   return{__ptr:1,arr:arr,off:0,et:{base:"char"}};}
  case "realloc":{
   var n2=ccNum(a[1]),arr2=new Array(Math.max(1,n2)).fill(0);
   if(ccIsPtr(a[0])&&a[0].arr)
    for(var i=0;i<Math.min(n2,a[0].arr.length-a[0].off);i++)
     arr2[i]=a[0].arr[a[0].off+i];
   return{__ptr:1,arr:arr2,off:0,et:{base:"char"}};}
  case "free":return 0;
  case "rand":
   state.seed=(state.seed*1103515245+12345)&0x7fffffff;
   return (state.seed>>16)&0x7fff;
  case "srand":state.seed=ccNum(a[0])||1;return 0;
  case "time":return Math.floor(Date.now()/1000);
  case "isalpha":return /[A-Za-z]/.test(String.fromCharCode(ccNum(a[0])))?1:0;
  case "isdigit":return /[0-9]/.test(String.fromCharCode(ccNum(a[0])))?1:0;
  case "isspace":return /\s/.test(String.fromCharCode(ccNum(a[0])))?1:0;
  case "isupper":return /[A-Z]/.test(String.fromCharCode(ccNum(a[0])))?1:0;
  case "islower":return /[a-z]/.test(String.fromCharCode(ccNum(a[0])))?1:0;
  case "toupper":return String.fromCharCode(ccNum(a[0])).toUpperCase().charCodeAt(0);
  case "tolower":return String.fromCharCode(ccNum(a[0])).toLowerCase().charCodeAt(0);
 }
 if(CC_MATH.indexOf(name)>=0){
  var x3=ccNum(a[0]),y3=ccNum(a[1]);
  switch(name){
   case "sqrt":return Math.sqrt(x3);case "sin":return Math.sin(x3);
   case "cos":return Math.cos(x3);case "tan":return Math.tan(x3);
   case "asin":return Math.asin(x3);case "acos":return Math.acos(x3);
   case "atan":return Math.atan(x3);case "exp":return Math.exp(x3);
   case "log":return Math.log(x3);case "log10":return Math.log10(x3);
   case "pow":return Math.pow(x3,y3);case "floor":return Math.floor(x3);
   case "ceil":return Math.ceil(x3);case "fabs":return Math.abs(x3);
   case "fmod":return x3%y3;case "sinh":return Math.sinh(x3);
   case "cosh":return Math.cosh(x3);case "tanh":return Math.tanh(x3);
  }
 }
 return 0;
}
function ccScanf(state,fmt,args){
 var ai=0,count=0,i=0;
 function skipWs(){
  while(state.inPos<state.stdin.length&&
   /\s/.test(state.stdin[state.inPos]))state.inPos++;}
 while(i<fmt.length){
  if(/\s/.test(fmt[i])){skipWs();i++;continue;}
  if(fmt[i]!=="%"){
   skipWs();
   if(state.stdin[state.inPos]===fmt[i])state.inPos++;
   i++;continue;}
  i++;
  if(fmt[i]==="%"){skipWs();
   if(state.stdin[state.inPos]==="%")state.inPos++;i++;continue;}
  while(i<fmt.length&&/[0-9hl]/.test(fmt[i]))i++;
  var conv=fmt[i++],target=args[ai++];
  if(conv==="c"){
   if(state.inPos>=state.stdin.length)return count||-1;
   var ch=state.stdin.charCodeAt(state.inPos++);
   if(ccIsPtr(target)&&target.arr)target.arr[target.off]=ch;
   else if(ccIsPtr(target)&&target.ref)target.ref.set(ch);
   count++;continue;}
  skipWs();
  if(state.inPos>=state.stdin.length)return count||-1;
  var rest=state.stdin.slice(state.inPos),m=null;
  if(conv==="s")m=rest.match(/^\S+/);
  else if(conv==="d"||conv==="i")m=rest.match(/^[+-]?\d+/);
  else if(conv==="u")m=rest.match(/^\d+/);
  else if(conv==="x")m=rest.match(/^[+-]?(0[xX])?[0-9a-fA-F]+/);
  else if(conv==="o")m=rest.match(/^[+-]?[0-7]+/);
  else if("fFeEgG".indexOf(conv)>=0)
   m=rest.match(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
  if(!m)return count;
  state.inPos+=m[0].length;
  if(conv==="s")ccWriteStr(target,m[0]);
  else{
   var val=conv==="x"?parseInt(m[0],16):
    conv==="o"?parseInt(m[0],8):
    "fFeEgG".indexOf(conv)>=0?parseFloat(m[0]):parseInt(m[0],10);
   if(ccIsPtr(target)&&target.arr)target.arr[target.off]=val;
   else if(ccIsPtr(target)&&target.ref)target.ref.set(val);
  }
  count++;
 }
 return count;
}
function ccRunProgram(prog,libs,argv,stdin){
 var state={prog:prog,out:"",stdin:stdin||"",inPos:0,steps:0,depth:0,
  seed:1,statics:{},curFunc:"",globals:ccScope(null)};
 Object.keys(prog.enums).forEach(function(e){
  state.globals.vars[e]={v:prog.enums[e],type:{base:"int"}};});
 prog.globals.forEach(function(g){
  state.globals.vars[g.name]=
   {v:ccInitValue(state,state.globals,g),type:g.type};});
 var argvArr=argv.map(function(s){return ccStrArr(s);});
 var argvPtr={__ptr:1,arr:argvArr,off:0,et:{base:"char",ptr:1}};
 var status=0;
 try{
  var main=prog.funcs.main;
  var margs=[];
  if(main.params.length>=1)margs.push(argv.length);
  if(main.params.length>=2)margs.push(argvPtr);
  if(main.params.length>=3)margs.push(0);
  status=ccCallFunc(state,main,margs);
 }catch(e){
  if(e&&e.ccExit!==undefined)status=e.ccExit;
  else throw e;
 }
 return{out:state.out,status:status&255};
}
// a.out file format: pdp-11 header, magic 0407, then the program
function ccEncodePayload(payload){
 var json=JSON.stringify(payload),s="";
 for(var i=0;i<json.length;i++)
  s+=String.fromCharCode((json.charCodeAt(i)^0x5a)&255);
 return s;
}
function ccDecodePayload(content){
 if(!content||content.length<20)return null;
 if((content.charCodeAt(0)&255)!==0x07||
    (content.charCodeAt(1)&255)!==0x01)return null;
 var len=(content.charCodeAt(16)&255)|
  ((content.charCodeAt(17)&255)<<8)|
  ((content.charCodeAt(18)&255)<<16)|
  ((content.charCodeAt(19)&255)<<24);
 if(len<=0||20+len>content.length)return null;
 var json="";
 for(var i=0;i<len;i++)
  json+=String.fromCharCode((content.charCodeAt(20+i)&255)^0x5a);
 try{return JSON.parse(json);}catch(e){return null;}
}
function ccMakeAout(payload,srcLen){
 var enc=ccEncodePayload(payload);
 var textSize=Math.max(64,Math.min(8192,srcLen*2));
 function word(n){return String.fromCharCode(n&255,(n>>8)&255);}
 var header=word(0o407)+word(textSize)+word(64)+word(0)+
  word(0)+word(0)+word(0)+word(0);
 var len=enc.length;
 var lenBytes=String.fromCharCode(len&255,(len>>8)&255,
  (len>>16)&255,(len>>24)&255);
 // fake text segment after the payload, so od sees a real-ish file
 var seed=srcLen+7,text="";
 for(var i=0;i<textSize;i++){
  seed=(seed*1103515245+12345)&0x7fffffff;
  text+=String.fromCharCode((seed>>8)&255);}
 return header+lenBytes+enc+text;
}
function ccAsm(prog,srcName){
 var out="/ "+srcName+"\n",labels=[],ln=0;
 function collectStrings(node){
  ccWalk(node,function(n){
   if(n.k==="str"&&labels.indexOf(n.v)<0)labels.push(n.v);});}
 Object.keys(prog.funcs).forEach(function(fname){
  var f=prog.funcs[fname];
  collectStrings(f.body);
  out+="\t.globl\t_"+fname+"\n_"+fname+":\n";
  out+="\tmov\tr5,-(sp)\n\tmov\tsp,r5\n";
  var calls=[];
  ccWalk(f.body,function(n){
   if(n.k==="call"&&n.callee.k==="id")calls.push(n.callee.name);});
  calls.forEach(function(c){out+="\tjsr\tpc,_"+c+"\n";});
  out+="\tmov\t(sp)+,r5\n\trts\tpc\n";
 });
 prog.globals.forEach(function(g){
  out+="\t.globl\t_"+g.name+"\n_"+g.name+":\n";
  if(g.dims&&g.dims.length)
   out+="\t.blkb\t"+((g.dims[0]||1)*ccTypeSize(g.type))+"\n";
  else out+="\t.word\t0\n";
 });
 labels.forEach(function(s){
  ln++;
  var esc=s.replace(/\\/g,"\\\\").replace(/\n/g,"\\n")
   .replace(/\t/g,"\\t").replace(/>/g,"\\>");
  out+="L"+ln+":\t<"+esc+"\\0>\n\t.even\n";
 });
 return out;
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
  else if(/\.o$/.test(inp)){
   var payload=ccDecodePayload(node.content);
   if(!payload||payload.kind!=="obj"){lastStatus=1;
    return "ld: "+inp+": bad magic\n";}
   objects.push(payload);
   payload.sources.forEach(function(s){sources.push(s);});
   payload.libs.forEach(function(l){
    if(libs.indexOf(l)<0)libs.push(l);});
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
  var prog=ccParseProgram(sources,defines);
  var undefinedSyms=ccCheckProgram(prog,libs,mode==="link");
  if(mode==="asm"){
   var asmErr="";
   sources.forEach(function(s){
    var single=ccParseProgram([s],defines);
    var out=outName&&sources.length===1?outName:
     s.name.replace(/.*\//,"").replace(/\.c$/,".s");
    var w=ccWriteOut(out,ccAsm(single,s.name),0o644&~umaskVal);
    if(w)asmErr+=w;});
   lastStatus=asmErr?1:0;return asmErr;
  }
  if(mode==="compile"){
   var cErr="";
   sources.forEach(function(s){
    var out=outName&&sources.length===1?outName:
     s.name.replace(/.*\//,"").replace(/\.c$/,".o");
    var payload={kind:"obj",sources:[s],libs:libs};
    var w=ccWriteOut(out,ccMakeAout(payload,s.text.length),
     0o644&~umaskVal);
    if(w)cErr+=w;});
   lastStatus=cErr?1:0;return cErr;
  }
  if(undefinedSyms.length){
   lastStatus=1;
   return "ld: Undefined:\n"+undefinedSyms.map(function(s){
    return "\t_"+s;}).join("\n")+"\n";
  }
  var srcLen=sources.reduce(function(a,s){return a+s.text.length;},0);
  var payload2={kind:"exe",sources:sources,libs:libs,defines:defines};
  var werr=ccWriteOut(outName||"a.out",ccMakeAout(payload2,srcLen),
   0o777&~umaskVal);
  if(werr){lastStatus=1;return werr;}
  lastStatus=0;return "";
 }catch(e){
  if(e&&e.ccCompile){lastStatus=1;return e.ccCompile;}
  throw e;
 }
}
function runAout(content,argv,stdin,cmdName){
 var payload=ccDecodePayload(content);
 if(!payload||payload.kind!=="exe")
  return{out:"",err:cmdName+": cannot execute\n",status:1};
 try{
  var prog=ccParseProgram(payload.sources,payload.defines||{});
  var res=ccRunProgram(prog,payload.libs||[],
   [cmdName].concat(argv),stdin);
  lastStatus=res.status;
  return{out:res.out,status:res.status};
 }catch(e){
  if(e&&e.ccTrap){
   try{writeFile("core","core dump: "+cmdName+
    " signal "+e.sig+"\n",false);}catch(e2){}
   lastStatus=128+e.sig;
   return{out:"",err:e.ccTrap+" - core dumped\n",
    status:128+e.sig};
  }
  if(e&&e.ccCompile){
   lastStatus=1;return{out:"",err:e.ccCompile,status:1};}
  throw e;
 }
}
function ccFileKind(content){
 var p=ccDecodePayload(content);
 if(!p)return null;
 return p.kind==="obj"?"pdp-11 relocatable":"pdp-11 executable";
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
  markDirty(path);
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
 markDirty(path);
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
  else if(["diff","expr","awk","sed","mt","tar","dump","restor","kill","cc","fsck","mkfs","mount","umount","crypt","more"].indexOf(base)>=0)status=lastStatus;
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
 buf="";ed=null;moreState=null;history=[];hpos=0;lastStatus=0;umaskVal=0o022;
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
 if(!u){phase="wait";setPrompt();print("login incorrect");
  setTimeout(function(){phase="login";setPrompt();focusTerm();},1000);return;}
 env.USER=name;env.LOGNAME=name;curOwner=name;env.HOME=u.home;env.SHELL=u.shell;
 if(gettyProc){reapProc(gettyProc);gettyProc=null;}
 spawnSh(name);
 cwd=(nodeAt(u.home)&&nodeAt(u.home).type==="d")?pathOf(u.home):"/";oldcwd=cwd;env.PWD=cwd;
 phase="shell";
 var motd=nodeAt("/etc/motd");if(motd)print(motd.content);
 flushNotices();
 setPrompt();focusTerm();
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
function promptPrefix(){return ed?"":(contBuf?"> ":promptStr());}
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
 else if(e.key==="ArrowUp"){e.preventDefault();if(hpos>0){hpos--;buf=history[hpos]||"";setPrompt();}}
 else if(e.key==="ArrowDown"){e.preventDefault();if(hpos<history.length){hpos++;buf=history[hpos]||"";setPrompt();}}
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
 cronCheck:cronCheck,
 memInfo:function(){return{mem:MEM_USER,resident:residentBytes(),
  total:totalProcBytes(),load:loadAvg};},
 fgInterrupt:fgInterrupt,execAsync:execAsyncTop,
 getTty:function(){return Object.assign({},ttyS);},ttyAddChar:ttyAddChar,
 ioDelay:function(line){return ioDelayForNode(shParse(line));},access:access,
 flushNotices:flushNotices,getTraps:function(){return Object.assign({},traps);}};
})();
