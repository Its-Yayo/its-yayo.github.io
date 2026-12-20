// yayix, all in memory
(function(){
"use strict";
var term=document.getElementById("unix-term"); if(!term) return;
var out=document.getElementById("unix-out");
var buf="";
var lineEl=document.getElementById("unix-line");
var nextIno=2,epoch79=Date.UTC(1979,0,1,0,0,0),curOwner="root";
function F(content,mode){return{type:"f",content:content||"",mode:mode||0o644,owner:curOwner,mtime:epoch79,ino:nextIno++};}
function D(children,mode){return{type:"d",children:children||{},mode:mode||0o755,owner:curOwner,mtime:epoch79,ino:nextIno++};}
function DEV(name){return{type:"c",content:"",mode:0o666,owner:curOwner,mtime:epoch79,ino:nextIno++,dev:name};}
function bin(names){var o={};names.forEach(function(n){o[n]=F("",0o755);});return D(o);}
var CMDS=["ls","ll","cd","pwd","cat","cp","mv","rm","mkdir","rmdir","echo","whoami","uname","ps","date","ed","chmod","chown","df","du","grep","wc","head","tail","clear","man","touch","help","lsblk","sync","true","false","tty","who","env","set","ln","file","sleep","kill","test","cal","stty","od","strings","sort","uniq","tee","diff","find","mount","wall","mail","passwd","su","expr","umask","ioctl","sl","exit","logout"];
var BUILTINS=["cd","pwd","echo","set","umask","exit","logout"]; // these live in sh, the rest live in /bin
// fake fs
function freshFS(){return D({
 bin:bin(CMDS.filter(function(c){return BUILTINS.indexOf(c)<0;})), // builtins have no file, they are sh itself
 dev:D({console:DEV("0, 0"),tty:DEV("2, 0"),tty0:DEV("2, 0"),null:DEV("1, 3"),rk0:DEV("0, 0"),rk1:DEV("0, 1"),mt0:DEV("3, 0")}),
 etc:D({
  passwd:F("root::0:0:the superuser:/:/bin/sh\ndaemon::1:1:system daemons:/:/bin/sh\nbin::2:2:binary owner:/bin:/bin/sh\nsys::3:3:system:/usr/sys:/bin/sh\nadm::4:4:accounting:/usr/adm:/bin/sh\nuucp::5:5:unix to unix copy:/usr/spool/uucppublic:/bin/sh\nnobody::32767:32767:unprivileged user:/nonexistent:/bin/sh\nyayo::1000:1000:Yayo:/usr/yayo:/bin/sh\n"),
  group:F("root::0:\ndaemon::1:\nbin::2:\nsys::3:\nadm::4:\nuucp::5:\nyayo::1000:\n"),
  motd:F("a toy system, simulated. nothing here is real.\nman lists commands. reload to reboot.\n"),
  rc:F("echo 'booting yayix'\ndate\n")
 }),
 tmp:D({}),
 usr:D({
  bin:bin(["cc","ld","as","ar","nroff","troff","lint","yacc","lex"]),
  lib:D({"libc.a":F("!<arch>\n",0o644)}),
  man:D({man1:D({ls:F("LS(1)\n\nls - list contents of directory\n"),ed:F("ED(1)\n\ned - text editor\n")})}),
  spool:D({uucppublic:D({}),mail:D({})}),
  yayo:D({notes:F("observacion\npresencia\nintencion\ncalma\n")}),
  adm:D({}),sys:D({}),
  src:D({README:F("small tools, sharp edges.\n")})
 }),
 "README":F("This is a simulation. No command leaves your browser.\nTry: ls -l /  |  cat /etc/motd  |  ed notes\n"),
 notes:F("observacion\npresencia\nintencion\ncalma\n")
});}
var root=freshFS(), cwd="/", oldcwd="/", history=[], hpos=0, dead=false, ed=null;
(function(){var y=nodeAt("/usr/yayo");if(y){y.owner="yayo";y.children.notes.owner="yayo";}})();
var phase="boot", bootTimer=null;
var lastStatus=0, nextPid=88, grepHit=false, umaskVal=0o022, mounts=[["/dev/rk0","/"]];
var env={HOME:"/",PATH:"/bin:/usr/bin",USER:"root",LOGNAME:"root",SHELL:"/bin/sh",TERM:"vt100",PWD:"/"};
var ttyS={baud:9600,echo:true,raw:false}, tapeOnline=false; // console state, stty and ioctl share it
function ttyMode(a){
 if(a==="sane"){ttyS={baud:9600,echo:true,raw:false};return true;}
 if(a==="echo")ttyS.echo=true;
 else if(a==="-echo")ttyS.echo=false;
 else if(a==="raw")ttyS.raw=true;
 else if(a==="-raw"||a==="cooked")ttyS.raw=false;
 else if(a==="-cooked")ttyS.raw=true;
 else if(["110","300","1200","2400","4800","9600"].indexOf(a)>=0)ttyS.baud=+a;
 else return false;
 return true;
}
function promptStr(){return env.USER==="root"?"# ":"$ ";}
function users(){var n=nodeAt("/etc/passwd"),o={};if(!n||n.type!=="f")return o;n.content.split("\n").forEach(function(l){if(!l)return;var f=l.split(":");o[f[0]]={name:f[0],uid:+f[2],gid:+f[3],gecos:f[4],home:f[5],shell:f[6]};});return o;}
function canWriteDir(n){return env.USER==="root"||n.owner===env.USER||(n.mode&0o002);}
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
function setPrompt(){lineEl.textContent=phase==="boot"||phase==="wait"?"":phase==="login"?"login: "+buf+"\u2588":(ed||dead?"":promptStr())+buf+"\u2588";scroll();}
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
 var n=nodeAt(dir);if(!n||n.type!=="d")return null;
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
 ls:"LS(1)\n\nls [-ladrFist] [file ...]\nlist contents of directory. -l long, -a all, -d directory itself,\n-r reverse, -F mark / and *, -i inode, -s blocks, -t by time",
 ll:"ll  long listing (ls -l)",
 cd:"CD(1)\n\ncd [dir]\nchange working directory. no arg: $HOME. cd - : previous",
 pwd:"pwd  print working directory",
 cat:"CAT(1)\n\ncat [file ...]\nconcatenate files to stdout. no file: stdin",
 cp:"cp [-r] file1 file2  copy. -r copies directories",
 mv:"mv file1 file2  move or rename",
 rm:"rm [-rf] file ...  remove. -r directories, -f force",
 mkdir:"mkdir dir ...  make directories",
 rmdir:"rmdir dir ...  remove empty directories",
 echo:"echo [-n] [args]\nprint arguments. escapes: \\n \\t \\c \\\\",
 whoami:"whoami  print effective user",
 uname:"UNAME(1)\n\nuname [-asnrvm]\n-s system, -n node, -r release, -v version, -m machine, -a all",
 ps:"ps [-auxl]  process status",
 date:"date [+format]  print date and time",
 ed:"ED(1)\n\ned [file]\nline editor. a i c d m p n s w e f r q Q, . current, $ last, % all.\n? means error. h explains. !cmd runs shell",
 chmod:"chmod mode file ...\nmode is octal (644) or symbolic (u+x, go-w)",
 chown:"chown owner[.group] file ...  change owner",
 df:"df [file]  free blocks on filesystem",
 du:"du [-as] [file ...]  disk usage in 512-byte blocks",
 grep:"grep [-nivcl] pattern [file ...]\nprint lines matching pattern. exit 1 if none",
 wc:"wc [-lwc] [file ...]  lines, words, characters",
 head:"head [-n] [file]  first n lines, default 10",
 tail:"tail [-n | +n] [file]  last n lines, or from line n",
 clear:"clear  clear screen",
 man:"man [command]  manual",
 touch:"touch file ...  create empty file, update time",
 lsblk:"lsblk  list block devices (simulated)",
 tty:"tty  print terminal name",
 who:"who  who is logged in",
 env:"env  print environment",
 set:"set  print shell variables",
 ln:"ln file1 file2  make a hard link",
 file:"file file ...  guess file type",
 sleep:"sleep seconds  suspend execution",
 kill:"kill pid ...  send signal to process",
 test:"test expr  evaluate expression: -f -d -e -z -n, s1 = s2",
 help:"help  list commands",
 sync:"sync  flush buffers (simulated)",
 cal:"CAL(1)\n\ncal [month] year\nprint a calendar. month 1-12, year 1-9999",
 stty:"stty [modes]\nprint or set terminal modes: sane, echo, -echo, raw, -raw",
 od:"OD(1)\n\nod [-bcdox] [file]\ndump file. -b bytes octal, -c chars, -d decimal, -o octal, -x hex",
 strings:"strings [file ...]  print printable strings in a file",
 sort:"SORT(1)\n\nsort [-rnu] [file ...]\nsort lines. -r reverse, -n numeric, -u unique",
 uniq:"uniq [-cdu] [file]  report or omit repeated adjacent lines",
 tee:"tee [-a] [file ...]  copy stdin to stdout and files. -a append",
 diff:"diff file1 file2  normal-format differences. exit 1 if different",
 find:"FIND(1)\n\nfind path ... [-name pattern] [-type f|d] [-print]\nwalk a file tree",
 mount:"mount [device dir]  list mounted filesystems, or mount one",
 wall:"wall  write a message to all terminals (reads stdin)",
 mail:"mail [user]  read your mail, or send stdin to user",
 passwd:"passwd [user]  change a password (simulated)",
 su:"su [-] [user]  become another user. - sets HOME and directory",
 expr:"EXPR(1)\n\nexpr arg ...\nevaluate: + - * / %, = != < <= > >=, length, substr, index, match",
 umask:"umask [mask]  shell builtin: print or set file creation mask (octal)",
 ioctl:"IOCTL(2)\n\nioctl device request [args]\ncontrol a device, simulated. tty: TIOCGETP, TIOCSETP [echo -echo\nraw -raw sane baud], TIOCGWINSZ, FIONREAD. disk: DKIOCINFO,\nDKIOCGSIZE. tape: MTIOCGET, MTIOCONL, MTIOCOFFL, MTIOCREW",
 exit:"exit [n]  shell builtin: end the session, back to login",
 logout:"logout  shell builtin: end the session, back to login",
 sl:"SL(1)\n\nsl [-alFe]\nsteam locomotive. you meant ls, didn't you?\n-a accident, -l little, -F fly, -e ctrl-c stops it"};
function linesOf(s){return s===""?[]:s.replace(/\n$/,"").split("\n");}
function runOne(argv,stdin){
 if(!argv.length)return stdin||"";
 var cmd=argv[0],args=argv.slice(1);
 if(dead)return cmd+": not found\n";
 // resolve like sh: builtins, else look the file up in $PATH
 if(BUILTINS.indexOf(cmd)<0){
  var exe=null,base=cmd,denied=false;
  if(cmd.indexOf("/")>=0){
   exe=nodeAt(cmd);base=cmd.split("/").filter(Boolean).pop()||cmd;
   if(exe&&(exe.type!=="f"||!(exe.mode&0o111)))denied=true,exe=null;
  }else{
   var dirs=(env.PATH||"").split(":");
   for(var di=0;di<dirs.length;di++){
    var cand=nodeAt((dirs[di]||".")+"/"+cmd);
    if(!cand)continue;
    if(cand.type==="f"&&(cand.mode&0o111)){exe=cand;break;}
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
 case "help":if(args.length)return usage("help");return CMDS.filter(function(c){return BUILTINS.indexOf(c)>=0||nodeAt("/bin/"+c);}).join("  ")+"\n";
 case "man":
  if(args.length>1)return usage("man [command]");
  if(!args.length)return "man: what manual page do you want?\n"+Object.keys(MAN).join(" ")+"\n";
  return MAN[args[0]]?MAN[args[0]]+"\n":("No manual entry for "+args[0])+"\n";
 case "pwd":if(args.length)return usage("pwd");return cwd+"\n";
 case "whoami":if(args.length)return usage("whoami");return env.USER+"\n";
 case "uname":{
  bad=badOpt("asnrvm","uname [-asnrvm]");if(bad)return bad;
  if(rest().length)return usage("uname [-asnrvm]");
  var f=flags(),fields={s:"Yayix",n:"yayo",r:"1.0",v:"#1",m:"PDP-11/70"},pick=[];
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
 case "sync":case "true":case "false":return "";
 case "echo":{
  var nl="\n";if(args[0]==="-n"){nl="";args=args.slice(1);}
  var txt=args.join(" ").replace(/\\(n|t|c|r|\\)/g,function(m,c){
   if(c==="n")return "\n";if(c==="t")return "\t";if(c==="r")return "\r";
   if(c==="c"){nl="";return "";}return "\\";});
  return txt+nl;}
 case "ps":
  bad=badOpt("auxl","ps [-auxl]");if(bad)return bad;
  if(rest().length)return usage("ps [-auxl]");
  return "  PID TTY TIME CMD\n    1 ?   0:01 init\n   42 co  0:00 sh\n   87 co  0:00 ps\n";
 case "df":{
  bad=badOpt("","df [file]");if(bad)return bad;
  if(args.length>1)return usage("df [file]");
  if(args.length&&!nodeAt(args[0]))return err(args[0]+": no such file or directory");
  var used=Math.ceil(totalSize(root)/512);
  return "/dev/rk0    "+Math.max(0,5120-used)+"\n";}
 case "lsblk":
  bad=badOpt("","lsblk");if(bad)return bad;
  if(args.length)return usage("lsblk");
  return "NAME MAJ:MIN RM  SIZE RO TYPE MOUNTPOINT\nrk0    0:0    0  2.5M  0 disk /\nrk1    0:1    0  2.5M  0 disk\nmt0    3:0    1    0B  0 tape\n";
 case "cd":{
  if(args.length>1)return usage("cd [dir]");
  var t=args[0]||env.HOME||"/";
  if(t==="-"){var tmp=cwd;cwd=oldcwd;oldcwd=tmp;env.PWD=cwd;return cwd+"\n";}
  var n=nodeAt(t);
  if(!n)return err(t+": no such file or directory");
  if(n.type!=="d")return err(t+": not a directory");
  oldcwd=cwd;cwd=pathOf(t);env.PWD=cwd;return "";}
 // ls
 case "ls":case "ll":{
  bad=badOpt("ladrFist","ls [-ladrFist] [file ...]");if(bad)return bad;
  var fl=flags(),targets=rest();
  if(cmd==="ll")fl+="l";if(!targets.length)targets=["."];
  var res="";
  targets.forEach(function(t){var n=nodeAt(t);if(!n){res+=err(t+": no such file or directory");return;}
   if(n.type!=="d"||fl.indexOf("d")>=0){res+=lsLine(t.split("/").pop()||"/",n,fl,t)+"\n";return;}
   var names=Object.keys(n.children).sort();
   if(fl.indexOf("t")>=0)names.sort(function(a,b){return (n.children[b].mtime||0)-(n.children[a].mtime||0);});
   if(fl.indexOf("r")>=0)names.reverse();
   if(fl.indexOf("a")>=0)names=[".",".."].concat(names);
   if(targets.length>1)res+=t+":\n";
   if(fl.indexOf("l")>=0)res+="total "+names.reduce(function(a,name){var c=name==="."?n:(name===".."?(nodeAt(pathOf(t+"/.."))||n):n.children[name]);return a+Math.max(1,Math.ceil(size(c)/512));},0)+"\n";
   if(fl.indexOf("l")>=0||fl.indexOf("i")>=0||fl.indexOf("s")>=0)names.forEach(function(name){var c=name==="."?n:(name===".."?(nodeAt(pathOf(t+"/.."))||n):n.children[name]);res+=lsLine(name,c,fl)+"\n";});
   else res+=names.map(function(name){return lsLine(name,n.children[name],fl);}).join("  ")+(names.length?"\n":"");
  });return res;}
 case "cat":{
  bad=badOpt("u","cat [-u] [file ...]");if(bad)return bad;
  var files=rest();if(!files.length)return stdin||"";
  var r="";files.forEach(function(a){if(a==="-"){r+=stdin||"";return;}var n=nodeAt(a);if(!n)r+=err(a+": no such file or directory");else if(n.type==="d")r+=err(a+": is a directory");else r+=n.content;});return r;}
 case "touch":case "mkdir":case "rmdir":{
  bad=badOpt("",cmd+" file ...");if(bad)return bad;
  if(!args.length)return usage(cmd+" file ...");
  var r2="";
  args.forEach(function(a){
   if(cmd==="touch"){var ex=nodeAt(a);if(ex){ex.mtime=Date.now();return;}var p=parentOf(a);if(!p||!p.parent||p.parent.type!=="d")r2+=err(a+": no such file or directory");else if(!canWriteDir(p.parent))r2+=err(a+": permission denied");else{var nf=F("",0o666&~umaskVal);nf.mtime=Date.now();p.parent.children[p.name]=nf;}}
   else if(cmd==="mkdir"){if(nodeAt(a)){r2+=err(a+": file exists");return;}var p2=parentOf(a);if(!p2||!p2.parent||p2.parent.type!=="d")r2+=err(a+": no such file or directory");else if(!canWriteDir(p2.parent))r2+=err(a+": permission denied");else{var nd=D({},0o777&~umaskVal);nd.mtime=Date.now();p2.parent.children[p2.name]=nd;p2.parent.mtime=Date.now();}}
   else{var n=nodeAt(a);if(!n)r2+=err(a+": no such file or directory");else if(n.type!=="d")r2+=err(a+": not a directory");else if(Object.keys(n.children).length)r2+=err(a+": directory not empty");else{var p3=parentOf(a);delete p3.parent.children[p3.name];}}
  });return r2;}
 case "rm":{
  bad=badOpt("rf","rm [-rf] file ...");if(bad)return bad;
  var fl2=flags(),tg=rest(),r5="";
  if(!tg.length)return usage("rm [-rf] file ...");
  tg.forEach(function(a){
   if(a==="."||a===".."){r5+=err("cannot remove \'"+a+"\'");return;}
   if(pathOf(a)==="/"){if(fl2.indexOf("r")>=0){root=D({});cwd="/";dead=true;}else r5+=err("/: is a directory");return;}
   var n=nodeAt(a);if(!n){if(fl2.indexOf("f")<0)r5+=err(a+": no such file or directory");return;}
   if(n.type==="d"&&fl2.indexOf("r")<0){r5+=err(a+": is a directory");return;}
   var p=parentOf(a);if(!canWriteDir(p.parent)){r5+=err(a+": permission denied");return;}delete p.parent.children[p.name];
  });return r5;}
 case "cp":case "mv":{
  bad=badOpt(cmd==="cp"?"r":"f",cmd+" file1 file2");if(bad)return bad;
  var srcs=rest();
  if(srcs.length<2)return usage(cmd+" file1 file2");
  var dest=srcs[srcs.length-1],dn=nodeAt(dest),r6="";
  if(srcs.length>2&&!(dn&&dn.type==="d"))return err(dest+": not a directory");
  if(pathOf(dest)==="/dev/null"||pathOf(dest)==="/dev/tty"||pathOf(dest)==="/dev/tty0"){
   if(cmd==="mv")srcs.slice(0,-1).forEach(function(sp2){var q=parentOf(sp2);if(q&&q.parent)delete q.parent.children[q.name];});
   return "";}
  srcs.slice(0,-1).forEach(function(srcPath){
   var src=nodeAt(srcPath);if(!src){r6+=err(srcPath+": no such file or directory");return;}
   if(pathOf(srcPath)===pathOf(dest)&&!(dn&&dn.type==="d")){r6+=err(srcPath+" and "+dest+" are identical");return;}
   if(cmd==="cp"&&src.type==="d"&&flags().indexOf("r")<0){r6+=err(srcPath+": is a directory");return;}
   var dp;
   if(dn&&dn.type==="d")dp={parent:dn,name:srcPath.split("/").filter(Boolean).pop()};
   else{dp=parentOf(dest);if(!dp||!dp.parent||dp.parent.type!=="d"){r6+=err(dest+": no such file or directory");return;}}
   if(src.type==="c"){var ef=F("");ef.mtime=Date.now();dp.parent.children[dp.name]=ef;}else if(!canWriteDir(dp.parent)){r6+=err(dest+": permission denied");return;}else dp.parent.children[dp.name]=clone(src);
   if(cmd==="mv"){var sp=parentOf(srcPath);if(sp&&sp.parent&&!(dp.parent===sp.parent&&dp.name===sp.name))delete sp.parent.children[sp.name];}
  });return r6;}
 case "chmod":{
  if(args.length<2)return usage("chmod mode file ...");
  var sym=args[0].match(/^([ugoa]*)([+-=])([rwx]+)$/);
  if(!/^[0-7]{3,4}$/.test(args[0])&&!sym)return err("bad mode: "+args[0]);
  var r7="";args.slice(1).forEach(function(a){var n=nodeAt(a);if(!n){r7+=err(a+": no such file or directory");return;}if(env.USER!=="root"&&n.owner!==env.USER){r7+=err(a+": not owner");return;}
   if(!sym){n.mode=parseInt(args[0],8)&0o7777;return;}
   var who=sym[1]||"a",bits=0;
   sym[3].split("").forEach(function(c){bits|={r:4,w:2,x:1}[c];});
   var mask=0;
   if(who.indexOf("u")>=0||who.indexOf("a")>=0)mask|=bits<<6;
   if(who.indexOf("g")>=0||who.indexOf("a")>=0)mask|=bits<<3;
   if(who.indexOf("o")>=0||who.indexOf("a")>=0)mask|=bits;
   if(sym[2]==="+")n.mode|=mask;else if(sym[2]==="-")n.mode&=~mask;else n.mode=(n.mode&0o7000)|mask;
  });return r7;}
 case "chown":{
  if(args.length<2)return usage("chown owner file ...");
  var own=args[0].split(/[:.]/)[0];
  if(!users()[own])return err("unknown user: "+own); if(env.USER!=="root")return err("not owner");
  var r8="";args.slice(1).forEach(function(a){var n=nodeAt(a);if(!n)r8+=err(a+": no such file or directory");else n.owner=own;});return r8;}
 case "du":{
  bad=badOpt("as","du [-as] [file ...]");if(bad)return bad;
  var dfl=flags(),tg2=rest();if(!tg2.length)tg2=["."];
  var r9="";
  function blocks(n){return Math.max(1,Math.ceil(totalSize(n)/512));}
  function walk(n,path){
   if(n.type==="d")Object.keys(n.children).sort().forEach(function(k){walk(n.children[k],path==="/" ?"/"+k:path+"/"+k);});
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
   if(file){var gn=nodeAt(file);if(!gn){out2+=err(file+": no such file or directory");return;}if(gn.type==="d"){out2+=err(file+": is a directory");return;}text=gn.content;}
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
  wfiles.forEach(function(a){var n=nodeAt(a);if(!n)out3+=err(a+": no such file or directory");else if(n.type==="d")out3+=err(a+": is a directory");else out3+=count(n.content,a);});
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
  if(rest2[0]){var hn=nodeAt(rest2[0]);if(!hn)return err(rest2[0]+": no such file or directory");if(hn.type==="d")return err(rest2[0]+": is a directory");text3=hn.content;}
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
  if(ldn&&ldn.type==="d")lp={parent:ldn,name:args[0].split("/").filter(Boolean).pop()};
  else{lp=parentOf(args[1]);if(!lp||!lp.parent||lp.parent.type!=="d")return err(args[1]+": no such file or directory");}
  if(lp.parent.children[lp.name])return err(args[1]+": file exists");
  lp.parent.children[lp.name]=lsrc;return "";}
 case "file":{
  bad=badOpt("","file file ...");if(bad)return bad;
  if(!args.length)return usage("file file ...");
  var rf="";args.forEach(function(a){var n=nodeAt(a);
   if(!n)rf+=a+": cannot open\n";
   else if(n.type==="d")rf+=a+": directory\n";
   else if(n.type==="c")rf+=a+": character special ("+n.dev+")\n";
   else if(n.mode&0o111)rf+=a+": executable\n";
   else if(!n.content)rf+=a+": empty\n";
   else rf+=a+": ascii text\n";});
  return rf;}
 case "sleep":
  if(args.length!==1||!/^\d+$/.test(args[0]))return usage("sleep seconds");
  return "";
 case "kill":{
  bad=badOpt("9","kill [-9] pid ...");if(bad)return bad;
  var kp=rest();if(!kp.length)return usage("kill [-9] pid ...");
  var rk="";kp.forEach(function(a){
   if(a==="1")rk+=err("1: operation not permitted");
   else if(["42","87"].indexOf(a)<0&&!(+a>=88&&+a<nextPid))rk+=err(a+": no such process");
  });return rk;}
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
   return (env.USER==="root"||(pn.mode&(pn.owner===env.USER?bit<<6:bit)))&&pn.type!=="d"||(pn.mode&(pn.owner===env.USER?bit<<6:bit))?"":"__FAIL__";}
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
  if(!args.length)return "speed "+ttyS.baud+" baud; erase = ^?; kill = ^U; intr = ^C"+(ttyS.echo?"":"; -echo")+(ttyS.raw?"; raw":"")+"\n";
  var okM=["sane","echo","-echo","raw","-raw","cooked","-cooked","110","300","1200","2400","4800","9600"];
  for(var si=0;si<args.length;si++)if(okM.indexOf(args[si])<0)return err(args[si]+": unknown mode");
  args.forEach(ttyMode);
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
    return "ispeed "+ttyS.baud+" ospeed "+ttyS.baud+" erase ^? kill ^U flags "+(ttyS.echo?"echo":"-echo")+(ttyS.raw?" raw":" crmod")+"\n";}
   if(!rargs.length)return einval();
   var okI=["sane","echo","-echo","raw","-raw","cooked","-cooked","110","300","1200","2400","4800","9600"];
   for(var ii=0;ii<rargs.length;ii++)if(okI.indexOf(rargs[ii])<0)return err(rargs[ii]+": invalid argument");
   rargs.forEach(ttyMode);
   return "";}
  if(req==="DKIOCINFO"||req==="DKIOCGSIZE"){
   if(!isDisk)return err(req+": inappropriate ioctl for device");
   if(rargs.length)return einval();
   if(req==="DKIOCGSIZE")return "4872 sectors\n";
   var mnt="";
   mounts.forEach(function(m){if(m[0]==="/dev/"+dname)mnt=", mounted on "+m[1];});
   return dname+": 203 cylinders 2 heads 12 sectors/track, 4872 sectors, 512 bytes/sector"+mnt+"\n";}
  if(req.indexOf("MTIOC")===0){
   if(!isTape)return err(req+": inappropriate ioctl for device");
   if(rargs.length)return einval();
   if(req==="MTIOCGET")return "mt0: tape "+(tapeOnline?"online, at load point":"offline")+"\n";
   if(req==="MTIOCONL"){tapeOnline=true;return "";}
   if(req==="MTIOCOFFL"){tapeOnline=false;return "";}
   if(req==="MTIOCREW")return tapeOnline?"":err("mt0: no tape");
   return einval();}
  return einval();}
 case "od":{
  bad=badOpt("bcdox","od [-bcdox] [file]");if(bad)return bad;
  var of=rest();if(of.length>1)return usage("od [-bcdox] [file]");
  var otext=stdin||"";
  if(of[0]){var on=nodeAt(of[0]);if(!on)return err(of[0]+": no such file or directory");if(on.type==="d")return err(of[0]+": is a directory");otext=on.content;}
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
  sfiles.forEach(function(a){var n=nodeAt(a);if(!n)sout+=err(a+": no such file or directory");else if(n.type==="d")sout+=err(a+": is a directory");else sout+=scan(n.content);});
  return sout;}
 case "sort":{
  bad=badOpt("rnu","sort [-rnu] [file ...]");if(bad)return bad;
  var sf=flags(),sfiles2=rest(),stext=stdin||"",serr="";
  if(sfiles2.length){stext="";sfiles2.forEach(function(a){var n=nodeAt(a);if(!n)serr+=err(a+": no such file or directory");else if(n.type==="d")serr+=err(a+": is a directory");else stext+=n.content;});}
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
  if(uf[0]){var un=nodeAt(uf[0]);if(!un)return err(uf[0]+": no such file or directory");if(un.type==="d")return err(uf[0]+": is a directory");utext=un.content;}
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
   var ex=nodeAt(a);
   if(ex&&ex.type==="d"){terr+=err(a+": is a directory");return;}
   var pp2=parentOf(a);
   if(!pp2||!pp2.parent||pp2.parent.type!=="d"||!canWriteDir(pp2.parent)){terr+=err(a+": cannot create");return;}
   if(flags().indexOf("a")>=0&&ex&&ex.type==="f"){ex.content+=tdata;ex.mtime=Date.now();}
   else{var tn=F(tdata);tn.mtime=Date.now();if(ex)tn.mode=ex.mode;pp2.parent.children[pp2.name]=tn;}
  });
  return terr+tdata;}
 case "diff":{
  bad=badOpt("","diff file1 file2");if(bad)return bad;
  if(args.length!==2)return usage("diff file1 file2");
  function dtext(a){if(a==="-")return stdin||"";var n=nodeAt(a);return n&&n.type==="f"?n.content:null;}
  var d1=dtext(args[0]),d2=dtext(args[1]);
  if(d1===null)return err(args[0]+": no such file or directory");
  if(d2===null)return err(args[1]+": no such file or directory");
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
   if(node.type==="d")Object.keys(node.children).sort().forEach(function(k){
    fwalk(path==="/" ?"/"+k:path+"/"+k,node.children[k]);});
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
  if(mounts.some(function(m){return m[1]===pathOf(args[1]);}))return err(args[1]+": already mounted");
  mounts.push([pathOf(args[0]),pathOf(args[1])]);return "";}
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
   if(spool){var mf=spool.children[args[0]];
    var entry="From "+env.USER+" "+new Date().toDateString()+"\n"+(body||"(no message)")+"\n";
    if(mf)mf.content+=entry;else spool.children[args[0]]=F(entry,0o600);}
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
 var sz=n.type==="c"?n.dev:size(n);
 var links=n.type==="d"?2+Object.keys(n.children).filter(function(k){return n.children[k].type==="d";}).length:1;
 return perm(n)+" "+String(links).padStart(2)+" "+(n.owner||"root").padEnd(8)+" "+String(sz).padStart(6)+" "+fmtDate(n.mtime)+" "+name;
}
function lsLine(name,n,fl,display){
 var label=display||name;
 if(fl.indexOf("F")>=0&&n){if(n.type==="d"&&label.slice(-1)!=="/")label+="/";else if(n.type==="f"&&(n.mode&0o111))label+="*";}
 var pre="";
 if(fl.indexOf("i")>=0)pre+=String(n?n.ino||0:0).padStart(5)+" ";
 if(fl.indexOf("s")>=0)pre+=String(Math.max(1,Math.ceil(size(n)/512))).padStart(4)+" ";
 if(fl.indexOf("l")>=0)return pre+longLine(label,n);
 return pre+label;
}
function totalSize(n){if(n.type!=="d")return size(n);var s=512;Object.keys(n.children).forEach(function(k){s+=totalSize(n.children[k]);});return s;}
// shell: ; & | > >> < $vars *glob*
function statusOf(res,cmd){
 if(res==="__FAIL__")return 1;
 if(cmd==="false")return 1;
 if(cmd==="grep")return grepHit?0:1;
 if(/: not found|: permission denied|: cannot execute|: no such|: unknown option|: is a directory|: not a directory|: bad |: cannot|: unknown user|^usage:|^syntax error/.test(res))return 1;
 return 0;
}
function execOne(line){
 var redir=null,append=false,infile=null;
 var m=line.match(/^(.*?)\s*(>>|>)\s*(\S+)\s*$/);
 if(m&&line.indexOf("|")<0){line=m[1];append=m[2]===">>";redir=m[3];}
 var mi=line.match(/^(.*?)\s*<\s*(\S+)\s*$/);
 if(mi&&line.indexOf("|")<0){line=mi[1];infile=mi[2];}
 var stages=splitOutside(line,"|"),data="";
 if(infile){
  var inn=nodeAt(infile);
  if(!inn){lastStatus=1;return "sh: "+infile+": cannot open\n";}
  data=inn.type==="f"?inn.content:"";
 }
 for(var i=0;i<stages.length;i++){
  var argv=tokenize(stages[i].trim());
  if(argv[0]==="["){
   if(argv[argv.length-1]!=="]"){lastStatus=1;return "[: missing ]\n";}
   argv=["test"].concat(argv.slice(1,-1));
  }
  var res=runOne(argv,data);
  if(res.indexOf("__ED__")===0||res.indexOf("__SL__")===0||res.indexOf("__EXIT__")===0)return res;
  var prevStatus=lastStatus;lastStatus=statusOf(res,argv[0]);if((argv[0]==="diff"||argv[0]==="expr")&&prevStatus===1)lastStatus=1;
  data=res==="__FAIL__"?"":res;
 }
 if(redir){
  if(redir==="/dev/null")return "";
  if(redir==="/dev/tty"||redir==="/dev/tty0"||redir==="/dev/console")return data;
  if(dead){lastStatus=1;return redir+": cannot create\n";}
  var pp=parentOf(redir);
  if(!pp||!pp.parent||pp.parent.type!=="d"){lastStatus=1;return redir+": cannot create\n";}
  var ex=pp.parent.children[pp.name];
  if(ex&&ex.type==="d"){lastStatus=1;return redir+": is a directory\n";}
  if(append&&ex&&ex.type==="f"){ex.content+=data;ex.mtime=Date.now();}
  else{var nf=F(data);nf.mtime=Date.now();if(ex)nf.mode=ex.mode;pp.parent.children[pp.name]=nf;}
  return "";
 }
 return data;
}
function exec(line){
 if(/(^|\s)(>>|>|<|\|)\s*$/.test(line)||/^\s*\|/.test(line)){lastStatus=1;return "syntax error\n";}
 // split on ; and & outside quotes
 var parts=[],cur="",q=null;
 for(var i=0;i<line.length;i++){var c=line[i];
  if(q){cur+=c;if(c===q)q=null;}
  else if(c==="\\"&&i+1<line.length)cur+=c+line[++i];
  else if(c==="'"||c==='"'){q=c;cur+=c;}
  else if(c===";"){parts.push({text:cur,bg:false});cur="";}
  else if(c==="&"&&line[i+1]!=="&"){parts.push({text:cur,bg:true});cur="";}
  else cur+=c;
 }
 parts.push({text:cur,bg:false});
 var outAll="";
 for(var j=0;j<parts.length;j++){
  var text=parts[j].text.trim();
  if(!text)continue;
  var assign=text.match(/^([A-Za-z_]\w*)=(\S*)$/);
  if(assign){env[assign[1]]=expandVars(assign[2].replace(/^["']|["']$/g,""));lastStatus=0;continue;}
  if(parts[j].bg)outAll+=(nextPid++)+"\n";
  var res=execOne(text);
  if(res.indexOf("__ED__")===0||res.indexOf("__SL__")===0||res.indexOf("__EXIT__")===0)return outAll+res;
  outAll+=res;
 }
 return outAll;
}
// ed
function startEd(file){
 var content="",exists=false;
 if(file){var n=nodeAt(file);if(n&&n.type==="f"){content=n.content;exists=true;}else if(n){print("?");return;}}
 ed={file:file||"",lines:linesOf(content),cur:linesOf(content).length,mode:null,dirty:false,err:""};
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
  if(res.indexOf("__SL__")>=0)res="sl: not in ed\n";
  if(res.indexOf("__EXIT__")>=0)res="exit: not in ed\n";
  if(res)print(res);
  print("!");return;
 }
 var m=line.match(/^(\d+|\$|\.|%)?(,(\d+|\$|\.))?\s*([a-zA-Z?!=])?\s*(.*)$/);
 if(!m){fail("bad command");return;}
 function addr(a,def){if(!a)return def;if(a==="$")return ed.lines.length;if(a===".")return ed.cur;if(a==="%")return 1;return +a;}
 var cmd=m[4]||"p",arg=(m[5]||"").trim();
 var a1=m[1]==="%"?1:addr(m[1],ed.cur),a2=m[1]==="%"?ed.lines.length:(m[3]?addr(m[3],ed.cur):a1);
 if(cmd==="h"){print(ed.err||"no error");return;}
 if(cmd==="Q"){ed=null;setPrompt();return;}
 if(cmd==="q"){if(ed.dirty&&arg!=="!"){fail("buffer modified");ed.dirty=false;return;}ed=null;setPrompt();return;}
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
  var rn=nodeAt(file2);if(!rn||rn.type!=="f"){fail("cannot open file");return;}
  var add=linesOf(rn.content);
  ed.lines.splice(ed.cur,0,...add);ed.cur+=add.length;ed.dirty=true;
  print(String(rn.content.length));return;}
 if(cmd==="w"){
  var file=arg||ed.file;if(!file){fail("no file");return;}
  if(pathOf(file)==="/dev/null"){ed.dirty=false;print(String(ed.lines.join("\n").length));return;}
  var p=parentOf(file);if(!p||!p.parent||p.parent.type!=="d"||!canWriteDir(p.parent)){fail("cannot create file");return;}
  var content=ed.lines.join("\n")+(ed.lines.length?"\n":"");
  var wf=F(content);wf.mtime=Date.now();p.parent.children[p.name]=wf;
  ed.file=file;ed.dirty=false;print(String(content.length));return;}
 if(cmd==="e"){startEd(arg);return;}
 fail("unknown command");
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
 // session ends, the fake disk stays
 buf="";ed=null;history=[];hpos=0;lastStatus=0;umaskVal=0o022;
 cwd="/";oldcwd="/";curOwner="";
 env={HOME:"/",PATH:"/bin:/usr/bin",USER:"",LOGNAME:"",SHELL:"/bin/sh",TERM:"vt100",PWD:"/"};
 phase="login";print("\n");setPrompt();focusTerm();
}
function submitLogin(){
 var name=buf.trim();buf="";print("login: "+name);
 var u=users()[name];
 if(!u){phase="wait";setPrompt();print("login incorrect");
  setTimeout(function(){phase="login";setPrompt();focusTerm();},1000);return;}
 env.USER=name;env.LOGNAME=name;curOwner=name;env.HOME=u.home;env.SHELL=u.shell;
 cwd=(nodeAt(u.home)&&nodeAt(u.home).type==="d")?pathOf(u.home):"/";oldcwd=cwd;env.PWD=cwd;
 phase="shell";
 var motd=nodeAt("/etc/motd");if(motd)print(motd.content);
 setPrompt();focusTerm();
}
function boot(){
 var lines=["yayix 1.0 -- a small system, simulated","cpu0: pdp-11/70, 64k core, fpu","rk0: 2.5m disk, root on /dev/rk0","rk1: 2.5m disk, not mounted","mt0: tape, offline","tty0: console, 9600 baud"],i=0;
 setPrompt();
 (function next(){
  if(i<lines.length){print(lines[i++]);bootTimer=setTimeout(next,2000);return;}
  phase="login";bootTimer=null;setPrompt();focusTerm();
 })();
}
function submit(){
 var line=buf;buf="";setPrompt();
 print((ed?"":promptStr())+line);
 if(ed){edCmd(line);setPrompt();return;}
 if(line.trim()){history.push(line);hpos=history.length;}
 if(!line.trim()){setPrompt();return;}
 var res;try{res=exec(line);}catch(e){res="sh: internal error\n";}
 if(res.indexOf("__ED__")===0){startEd(res.slice(6));return;}
 var sli=res.indexOf("__SL__");
 if(sli>=0){if(sli>0)print(res.slice(0,sli));startSl(res.slice(sli+6));return;}
 var exi=res.indexOf("__EXIT__");
 if(exi>=0){if(exi>0)print(res.slice(0,exi));doLogout();return;}
 if(res)print(res);
 if(dead&&root&&Object.keys(root.children).length===0)print("sh: /bin/sh: not found\n(reload to reboot)");
 setPrompt();
}
// keys, no input element (password managers kept grabbing it)
var coarse=window.matchMedia&&window.matchMedia("(pointer:coarse)").matches;
if(!coarse)lineEl.removeAttribute("contenteditable");
function focusTerm(){var t=coarse?lineEl:term;try{t.focus({preventScroll:true});}catch(e){t.focus();}}
term.addEventListener("keydown",function(e){
 if(phase==="boot"||phase==="wait"){e.preventDefault();return;}
 if(phase==="login"){
  e.preventDefault();
  if(e.key==="Enter")submitLogin();
  else if(e.key==="Backspace"){buf=buf.slice(0,-1);setPrompt();}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="u"){buf="";setPrompt();}
  else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){buf+=e.key;setPrompt();}
  return;
 }
 if(slTimer){e.preventDefault();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="c")stopSl(true);return;}
 if(e.isComposing||e.key==="Unidentified")return;
 if(e.ctrlKey||e.metaKey){
  var k=e.key.toLowerCase();
  if(k==="c"){e.preventDefault();print((ed?"":promptStr())+buf+"^C");buf="";if(ed)ed.mode=null;setPrompt();}
  else if(k==="l"){e.preventDefault();clearScreen();setPrompt();}
  else if(k==="u"){e.preventDefault();buf="";setPrompt();}
  else if(k==="d"&&!ed&&!buf){e.preventDefault();print(promptStr()+"^D");doLogout();}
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
 if(phase==="boot"||phase==="wait")return;
 if(phase==="login"){
  if(e.inputType==="insertText"&&e.data){buf+=e.data;setPrompt();}
  else if(e.inputType==="deleteContentBackward"){buf=buf.slice(0,-1);setPrompt();}
  else if(e.inputType==="insertParagraph"||e.inputType==="insertLineBreak")submitLogin();
  return;
 }
 if(slTimer)return;
 if(e.inputType==="insertText"&&e.data){buf+=e.data;setPrompt();}
 else if(e.inputType==="deleteContentBackward"){buf=buf.slice(0,-1);setPrompt();}
 else if(e.inputType==="insertParagraph"||e.inputType==="insertLineBreak"){submit();}
});
term.addEventListener("paste",function(e){
 e.preventDefault();
 if(phase!=="shell"||slTimer)return;
 var t=(e.clipboardData||window.clipboardData).getData("text");
 buf+=t.replace(/[\r\n]+/g," ");setPrompt();
});
term.addEventListener("click",focusTerm);
boot();
if(!coarse)focusTerm();
window.__unixTest={exec:exec,nodeAt:nodeAt,startEd:startEd,edCmd:edCmd,getEd:function(){return ed;},getCwd:function(){return cwd;},getEnv:function(){return env;},isDead:function(){return dead;},slFrame:slFrame,startSl:startSl,stopSl:stopSl,isSl:function(){return !!slTimer;},getPhase:function(){return phase;},submitLogin:submitLogin,submit:submit,doLogout:doLogout,setBuf:function(v){buf=v;setPrompt();}};
})();
