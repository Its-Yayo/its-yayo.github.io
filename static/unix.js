// yayix, all in memory
(function(){
"use strict";
var term=document.getElementById("unix-term"); if(!term) return;
var out=document.getElementById("unix-out");
var buf="";
var lineEl=document.getElementById("unix-line");
var promptEl=document.getElementById("unix-prompt");
function F(content,mode){return{type:"f",content:content||"",mode:mode||0o644,owner:"root",mtime:"Jan  1  1979"};}
function D(children,mode){return{type:"d",children:children||{},mode:mode||0o755,owner:"root",mtime:"Jan  1  1979"};}
function DEV(name){return{type:"c",content:"",mode:0o666,owner:"root",mtime:"Jan  1  1979",dev:name};}
function bin(names){var o={};names.forEach(function(n){o[n]=F("",0o755);});return D(o);}
var CMDS=["ls","ll","cd","pwd","cat","cp","mv","rm","mkdir","rmdir","echo","whoami","uname","ps","date","ed","chmod","chown","df","du","grep","wc","head","tail","clear","man","touch","help","lsblk","sync","true","false"];
// fake fs
function freshFS(){return D({
 bin:bin(CMDS),
 dev:D({console:DEV("0, 0"),tty:DEV("2, 0"),null:DEV("1, 3"),rk0:DEV("0, 0"),rk1:DEV("0, 1"),mt0:DEV("3, 0")}),
 etc:D({
  passwd:F("root::0:0::/:/bin/sh\ndaemon::1:1::/:/bin/sh\nsys::2:2::/:/bin/sh\nbin::3:3::/bin:/bin/sh\nuucp::4:4::/usr/spool/uucppublic:/bin/sh\n"),
  group:F("root::0:\nother::1:\nbin::3:\n"),
  motd:F("A toy PDP-11/70, circa 1979. Nothing here is real.\nman lists commands. Reload to reboot.\n"),
  rc:F("echo 'booting yayix'\ndate\n")
 }),
 tmp:D({}),
 usr:D({
  bin:bin(["cc","ld","as","ar","nroff","troff","lint","yacc","lex"]),
  lib:D({"libc.a":F("!<arch>\n",0o644)}),
  man:D({man1:D({ls:F("LS(1)\n\nls - list contents of directory\n"),ed:F("ED(1)\n\ned - text editor\n")})}),
  spool:D({uucppublic:D({})}),
  src:D({README:F("small tools, sharp edges.\n")})
 }),
 "README":F("This is a simulation. No command leaves your browser.\nTry: ls -l /  |  cat /etc/motd  |  ed notes\n"),
 notes:F("observacion\npresencia\nintencion\ncalma\n")
});}
var root=freshFS(), cwd="/", history=[], hpos=0, dead=false, ed=null;
function parts(p){var a=(p&&p[0]==="/"?p:(cwd==="/"?"/"+(p||""):cwd+"/"+(p||""))).split("/"),o=[];a.forEach(function(x){if(!x||x===".")return;if(x==="..")o.pop();else o.push(x);});return o;}
function pathOf(p){return "/"+parts(p).join("/");}
function nodeAt(p){var a=parts(p),n=root;for(var i=0;i<a.length;i++){if(!n||n.type!=="d"||!(a[i] in n.children))return null;n=n.children[a[i]];}return n;}
function parentOf(p){var a=parts(p);if(!a.length)return null;var name=a.pop(),par=root;for(var i=0;i<a.length;i++){if(!par||par.type!=="d")return null;par=par.children[a[i]];}return{parent:par,name:name};}
function clone(n){return JSON.parse(JSON.stringify(n));}
function size(n){if(n.type==="f")return n.content.length;if(n.type==="d")return 512;return 0;}
function perm(n){var s=n.type==="d"?"d":(n.type==="c"?"c":"-"),m=n.mode;["r","w","x"].forEach(function(c,i){});for(var i=8;i>=0;i--){s+=(m>>i&1)?"rwxrwxrwx"[8-i]:"-";}return s;}
function print(s){if(s===undefined||s==="")return;var d=document.createElement("div");d.textContent=String(s).replace(/\n$/,"");out.appendChild(d);scroll();}
function scroll(){term.scrollTop=out.children.length?term.scrollHeight:0;}
function clearScreen(){out.innerHTML="";term.scrollTop=0;}
function setPrompt(){promptEl.textContent=ed?"":(dead?"":"# ");lineEl.textContent=buf;scroll();}
function tokenize(s){var o=[],cur="",q=null;for(var i=0;i<s.length;i++){var c=s[i];if(q){if(c===q)q=null;else cur+=c;}else if(c==="'"||c==='"')q=c;else if(/\s/.test(c)){if(cur){o.push(cur);cur="";}}else cur+=c;}if(cur)o.push(cur);return o;}
function splitOutside(s,sep){var o=[],cur="",q=null;for(var i=0;i<s.length;i++){var c=s[i];if(q){cur+=c;if(c===q)q=null;}else if(c==="'"||c==='"'){q=c;cur+=c;}else if(c===sep){o.push(cur);cur="";}else cur+=c;}o.push(cur);return o;}
var MAN={
 ls:"ls [-la] [file ...]  list directory contents",ll:"ll  long listing (ls -l)",cd:"cd [dir]  change directory",pwd:"pwd  print working directory",
 cat:"cat [file ...]  concatenate and print",cp:"cp file1 file2  copy",mv:"mv file1 file2  move or rename",rm:"rm [-rf] file ...  remove",
 mkdir:"mkdir dir ...  make directories",rmdir:"rmdir dir ...  remove empty directories",echo:"echo [args]  print arguments; echo text > file writes",
 whoami:"whoami  print effective user",uname:"uname [-a]  print system name",ps:"ps  process status",date:"date  print date and time",
 ed:"ed [file]  line editor: a i d p n w q, . = current, $ = last",chmod:"chmod mode file  change mode (octal)",chown:"chown owner file  change owner",
 df:"df  free disk blocks",du:"du [dir]  disk usage",grep:"grep pattern [file]  search lines",wc:"wc [file]  count lines words chars",
 head:"head [-n] [file]  first lines",tail:"tail [-n] [file]  last lines",clear:"clear  clear screen",man:"man [command]  manual",
 touch:"touch file ...  create empty file",lsblk:"lsblk  list block devices (simulated)",
 help:"help  list commands",sync:"sync  flush buffers (simulated)"};
function linesOf(s){return s===""?[]:s.replace(/\n$/,"").split("\n");}
function runOne(argv,stdin){
 if(!argv.length)return stdin||"";
 var cmd=argv[0],args=argv.slice(1);
 if(dead)return cmd+": not found\n";
 if(CMDS.indexOf(cmd)<0 && !nodeAt("/bin/"+cmd))return cmd+": not found\n";
 function err(m){return cmd+": "+m+"\n";}
 switch(cmd){
 case "help":return CMDS.join("  ")+"\n";
 case "man":if(!args.length)return "man: what manual page do you want?\n"+Object.keys(MAN).join(" ")+"\n";return (MAN[args[0]]||("No manual entry for "+args[0]))+"\n";
 case "pwd":return cwd+"\n";
 case "whoami":return "root\n";
 case "uname":return args.indexOf("-a")>=0?"Yayix yayo 7.0 PDP-11/70\n":"Yayix\n";
 case "date":var d=new Date();return d.toString().replace(/ GMT.*$/,"")+"\n";
 case "clear":clearScreen();return "";
 case "sync":case "true":return "";
 case "false":return "";
 case "echo":return args.join(" ")+"\n";
 case "ps":return "  PID TTY TIME CMD\n    1 ?   0:01 init\n   42 co  0:00 sh\n   87 co  0:00 ps\n";
 case "df":return "Filesystem  kbytes    used   avail capacity  Mounted on\n/dev/rk0      4096    1873    2223    46%    /\n";
 case "lsblk":return "NAME MAJ:MIN RM  SIZE RO TYPE MOUNTPOINT\nrk0    0:0    0  2.5M  0 disk /\nrk1    0:1    0  2.5M  0 disk\nmt0    3:0    1    0B  0 tape\n";
 case "cd":var t=args[0]||"/";var n=nodeAt(t);if(!n)return err(t+": no such file or directory");if(n.type!=="d")return err(t+": not a directory");cwd=pathOf(t);return "";
 // ls
 case "ls":case "ll":{
   var flags=args.filter(function(a){return a[0]==="-";}).join(""),targets=args.filter(function(a){return a[0]!=="-";});
   if(cmd==="ll")flags+="l";if(!targets.length)targets=["."];
   var res="";
   targets.forEach(function(t){var n=nodeAt(t);if(!n){res+=err(t+": no such file or directory");return;}
     if(n.type!=="d"){res+=flags.indexOf("l")>=0?longLine(t.split("/").pop(),n)+"\n":t+"\n";return;}
     var names=Object.keys(n.children).sort();if(flags.indexOf("a")>=0)names=[".",".."].concat(names);
     if(targets.length>1)res+=t+":\n";
     if(flags.indexOf("l")>=0){res+="total "+names.length+"\n";names.forEach(function(name){var c=name==="."?n:(name===".."?nodeAt(pathOf(t+"/..")):n.children[name]);res+=longLine(name,c)+"\n";});}
     else res+=names.join("  ")+(names.length?"\n":"");
   });return res;}
 case "cat":{if(!args.length)return stdin||"";var r="";args.forEach(function(a){var n=nodeAt(a);if(!n)r+=err(a+": no such file or directory");else if(n.type==="d")r+=err(a+": is a directory");else r+=n.content;});return r;}
 case "touch":{var r2="";args.forEach(function(a){if(nodeAt(a))return;var p=parentOf(a);if(!p||!p.parent||p.parent.type!=="d")r2+=err(a+": no such file or directory");else p.parent.children[p.name]=F("");});return r2;}
 case "mkdir":{var r3="";args.forEach(function(a){if(nodeAt(a)){r3+=err(a+": file exists");return;}var p=parentOf(a);if(!p||!p.parent||p.parent.type!=="d")r3+=err(a+": no such file or directory");else p.parent.children[p.name]=D({});});return r3;}
 case "rmdir":{var r4="";args.forEach(function(a){var n=nodeAt(a);if(!n)r4+=err(a+": no such file or directory");else if(n.type!=="d")r4+=err(a+": not a directory");else if(Object.keys(n.children).length)r4+=err(a+": directory not empty");else{var p=parentOf(a);delete p.parent.children[p.name];}});return r4;}
 case "rm":{
   var fl=args.filter(function(a){return a[0]==="-";}).join(""),tg=args.filter(function(a){return a[0]!=="-";}),r5="";
   if(!tg.length)return "usage: rm [-rf] file ...\n";
   tg.forEach(function(a){
     if(pathOf(a)==="/"){if(fl.indexOf("r")>=0){root=D({});cwd="/";dead=true;r5+="";}else r5+=err("/: is a directory");return;}
     var n=nodeAt(a);if(!n){if(fl.indexOf("f")<0)r5+=err(a+": no such file or directory");return;}
     if(n.type==="d"&&fl.indexOf("r")<0){r5+=err(a+": is a directory");return;}
     var p=parentOf(a);delete p.parent.children[p.name];
   });return r5;}
 case "cp":case "mv":{
   if(args.length<2)return "usage: "+cmd+" file1 file2\n";
   var src=nodeAt(args[0]);if(!src)return err(args[0]+": no such file or directory");
   var dest=args[1],dn=nodeAt(dest),dp;
   if(dn&&dn.type==="d"){dp={parent:dn,name:args[0].split("/").filter(Boolean).pop()};}
   else{dp=parentOf(dest);if(!dp||!dp.parent||dp.parent.type!=="d")return err(dest+": no such file or directory");}
   dp.parent.children[dp.name]=clone(src);
   if(cmd==="mv"){var sp=parentOf(args[0]);if(sp&&sp.parent)delete sp.parent.children[sp.name];}
   return "";}
 case "chmod":{if(args.length<2)return "usage: chmod mode file\n";var n2=nodeAt(args[1]);if(!n2)return err(args[1]+": no such file or directory");var m=parseInt(args[0],8);if(isNaN(m))return err("bad mode");n2.mode=m&0o7777;return "";}
 case "chown":{if(args.length<2)return "usage: chown owner file\n";var n3=nodeAt(args[1]);if(!n3)return err(args[1]+": no such file or directory");n3.owner=args[0];return "";}
 case "du":{var t2=args[0]||".",n4=nodeAt(t2);if(!n4)return err(t2+": no such file or directory");return Math.max(1,Math.ceil(totalSize(n4)/512))+"\t"+pathOf(t2)+"\n";}
 case "grep":{if(!args.length)return "usage: grep pattern [file]\n";var pat=args[0],text=stdin||"";if(args[1]){var gn=nodeAt(args[1]);if(!gn)return err(args[1]+": no such file or directory");text=gn.content;}var re;try{re=new RegExp(pat);}catch(e){re=null;}return linesOf(text).filter(function(l){return re?re.test(l):l.indexOf(pat)>=0;}).join("\n")+(text?"\n":"");}
 case "wc":{var text2=stdin||"",name="";if(args[0]){var wn=nodeAt(args[0]);if(!wn)return err(args[0]+": no such file or directory");text2=wn.content;name=" "+args[0];}var ls2=linesOf(text2).length,ws=text2.trim()?text2.trim().split(/\s+/).length:0;return ls2+" "+ws+" "+text2.length+name+"\n";}
 case "head":case "tail":{var num=10,rest=[];args.forEach(function(a){if(/^-\d+$/.test(a))num=+a.slice(1);else rest.push(a);});var text3=stdin||"";if(rest[0]){var hn=nodeAt(rest[0]);if(!hn)return err(rest[0]+": no such file or directory");text3=hn.content;}var arr=linesOf(text3);arr=cmd==="head"?arr.slice(0,num):arr.slice(-num);return arr.join("\n")+(arr.length?"\n":"");}
 case "ed":return "__ED__"+(args[0]||"");
 }
 return cmd+": not found\n";
}
function longLine(name,n){if(!n)return name;var sz=n.type==="c"?n.dev:size(n);return perm(n)+"  1 "+(n.owner||"root").padEnd(8)+" "+String(sz).padStart(6)+" "+n.mtime+" "+name;}
function totalSize(n){if(n.type!=="d")return size(n);var s=512;Object.keys(n.children).forEach(function(k){s+=totalSize(n.children[k]);});return s;}
// pipes and >
function exec(line){
 var redir=null,append=false;
 var m=line.match(/^(.*?)\s*(>>|>)\s*(\S+)\s*$/);
 if(m&&line.indexOf("|")<0){line=m[1];append=m[2]===">>";redir=m[3];}
 var stages=splitOutside(line,"|"),data="";
 for(var i=0;i<stages.length;i++){
   var argv=tokenize(stages[i].trim());
   var res=runOne(argv,data);
   if(res.indexOf("__ED__")===0)return res;
   data=res;
 }
 if(redir){
   if(dead)return redir+": cannot create\n";
   var p=parentOf(redir);if(!p||!p.parent||p.parent.type!=="d")return redir+": cannot create\n";
   var ex=p.parent.children[p.name];
   if(ex&&ex.type==="d")return redir+": is a directory\n";
   if(append&&ex)ex.content+=data;else p.parent.children[p.name]=F(data);
   return "";
 }
 return data;
}
// ed
function startEd(file){
 var content="",exists=false;
 if(file){var n=nodeAt(file);if(n&&n.type==="f"){content=n.content;exists=true;}else if(n){print("?");return;}}
 ed={file:file||"",lines:linesOf(content),cur:linesOf(content).length,mode:null,dirty:false};
 if(file)print(String(content.length));
 setPrompt();
}
function edCmd(line){
 if(ed.mode){
   if(line==="."){ed.mode=null;setPrompt();return;}
   var at=ed.mode==="a"?ed.cur:(ed.mode==="i"?Math.max(0,ed.cur-1):ed.cur);
   ed.lines.splice(at,0,line);ed.cur=at+1;ed.dirty=true;return;
 }
 var m=line.match(/^(\d+|\$|\.)?(,(\d+|\$|\.))?\s*([a-z?])?\s*(.*)$/);
 if(!m){print("?");return;}
 function addr(a,def){if(!a)return def;if(a==="$")return ed.lines.length;if(a===".")return ed.cur;return +a;}
 var cmd=m[5]||"p",arg=(m[6]||"").trim();
 var a1=addr(m[1],ed.cur),a2=m[3]?addr(m[3],ed.cur):a1;
 if(cmd==="q"){if(ed.dirty&&arg!=="!"){print("?");ed.dirty=false;return;}ed=null;setPrompt();return;}
 if(cmd==="a"||cmd==="i"){ed.cur=a1;ed.mode=cmd;setPrompt();return;}
 if(cmd==="d"){if(!ed.lines.length){print("?");return;}ed.lines.splice(a1-1,a2-a1+1);ed.cur=Math.min(a1,ed.lines.length);ed.dirty=true;return;}
 if(cmd==="p"||cmd==="n"){for(var i=a1;i<=a2;i++){if(ed.lines[i-1]===undefined){print("?");break;}print((cmd==="n"?i+"\t":"")+ed.lines[i-1]);ed.cur=i;}return;}
 if(cmd==="w"){var file=arg||ed.file;if(!file){print("?");return;}var p=parentOf(file);if(!p||!p.parent||p.parent.type!=="d"){print("?");return;}var content=ed.lines.join("\n")+(ed.lines.length?"\n":"");p.parent.children[p.name]=F(content);ed.file=file;ed.dirty=false;print(String(content.length));return;}
 if(cmd==="e"){startEd(arg);return;}
 print("?");
}
function submit(){
 var line=buf;buf="";setPrompt();
 print((ed?"":"# ")+line);
 if(ed){edCmd(line);setPrompt();return;}
 if(line.trim()){history.push(line);hpos=history.length;}
 if(!line.trim()){setPrompt();return;}
 var res=exec(line);
 if(res.indexOf("__ED__")===0){startEd(res.slice(6));return;}
 if(res)print(res);
 if(dead&&root&&Object.keys(root.children).length===0)print("sh: /bin/sh: not found\n(reload to reboot)");
 setPrompt();
}
// keys, no input element (password managers kept grabbing it)
function focusTerm(){try{lineEl.focus({preventScroll:true});}catch(e){lineEl.focus();}}
term.addEventListener("keydown",function(e){
 if(e.isComposing||e.key==="Unidentified")return;
 if(e.ctrlKey||e.metaKey){
  var k=e.key.toLowerCase();
  if(k==="c"){e.preventDefault();print((ed?"":"# ")+buf+"^C");buf="";if(ed)ed.mode=null;setPrompt();}
  else if(k==="l"){e.preventDefault();clearScreen();setPrompt();}
  else if(k==="u"){e.preventDefault();buf="";setPrompt();}
  return;
 }
 if(e.key==="Enter"){e.preventDefault();submit();}
 else if(e.key==="Backspace"){e.preventDefault();buf=buf.slice(0,-1);setPrompt();}
 else if(e.key==="ArrowUp"){e.preventDefault();if(hpos>0){hpos--;buf=history[hpos]||"";setPrompt();}}
 else if(e.key==="ArrowDown"){e.preventDefault();if(hpos<history.length){hpos++;buf=history[hpos]||"";setPrompt();}}
 else if(e.key==="Tab"||e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();}
 else if(e.key.length===1&&!e.altKey){e.preventDefault();buf+=e.key;setPrompt();}
});
// mobile keyboards that skip keydown
lineEl.addEventListener("beforeinput",function(e){
 e.preventDefault();
 if(e.inputType==="insertText"&&e.data){buf+=e.data;setPrompt();}
 else if(e.inputType==="deleteContentBackward"){buf=buf.slice(0,-1);setPrompt();}
 else if(e.inputType==="insertParagraph"||e.inputType==="insertLineBreak"){submit();}
});
term.addEventListener("paste",function(e){
 e.preventDefault();
 var t=(e.clipboardData||window.clipboardData).getData("text");
 buf+=t.replace(/[\r\n]+/g," ");setPrompt();
});
term.addEventListener("click",focusTerm);
print("Yayix 1.0 -- a small system, simulated");
print("login: root");
var motd=nodeAt("/etc/motd");if(motd)print(motd.content);
setPrompt();
if(window.matchMedia&&window.matchMedia("(pointer:fine)").matches)focusTerm();
window.__unixTest={exec:exec,nodeAt:nodeAt,getCwd:function(){return cwd;},isDead:function(){return dead;}};
})();
