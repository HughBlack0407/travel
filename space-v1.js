window.YantuSpace=(()=>{
 const key='yantu.space.v1',enc=s=>new TextEncoder().encode(s)
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
 const hash=async s=>hex(await crypto.subtle.digest('SHA-256',enc(s)))
 function read(){try{return localStorage.getItem(key)||''}catch{return ''}}
 const root=read()
 const check=()=>{if(read()!==root)location.reload()}
 addEventListener('storage',check)
 addEventListener('pageshow',check)
 async function derive(pass){
  const k=await crypto.subtle.importKey('raw',enc(pass),'PBKDF2',false,['deriveBits'])
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc('yantu/spaces/v1'),iterations:600000,hash:'SHA-256'},k,256))
 }
 async function connect(secret,create){
  const token=await hash('space-access/'+secret), marker=await hash('space-check/'+secret)
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000)
  try{
   const res=await fetch('https://yantu-trip-sync.pages.dev/trip',{method:create?'PUT':'GET',headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',signal:ctrl.signal,body:create?JSON.stringify({rev:0,body:marker}):undefined})
   if(create&&res.status===409)return connect(secret,false)
   if(!res.ok)throw Error()
   const r=await res.json()
   if(!create&&r.rev===0)return false
   if(!(r.rev>0)||(!create&&r.body!==marker))throw Error()
   return true
  }finally{clearTimeout(timer)}
 }
 const box=document.createElement('dialog')
 box.id='spaceDialog'
 box.innerHTML=`<style>
 #spaceDialog{box-sizing:border-box;width:min(406px,94vw);max-height:90dvh;margin:auto;padding:24px;border:0;border-radius:22px;background:#fffefa;color:#153a35;box-shadow:0 20px 80px #05252133;font:15px/1.65 system-ui;text-align:left}
 #spaceDialog::backdrop{background:#0d26265c;backdrop-filter:blur(4px)}
 #spaceDialog h2{margin:0 0 14px;font-size:20px}#spaceDialog p{color:#50645f;font-size:14px;margin:10px 0}
 #spaceDialog input,#spaceDialog button,#spaceEntry{box-sizing:border-box;font:inherit;border-radius:12px;padding:11px 14px;width:100%}
 #spaceDialog input{font-size:16px;border:1px solid #cbd9d5;margin:6px 0;background:white;color:#163932}
 #spaceDialog button,#spaceEntry{cursor:pointer;border:0;background:#106858;color:white;font-weight:600}
 #spaceDialog button:disabled{opacity:.6}#spaceDialog [hidden]{display:none!important}
 #spaceDialog .cancel,#spaceEntry{background:#e5f1ec;color:#106858;margin-top:9px}
 #spaceEntry{width:auto;font-size:13px;margin:0;border-radius:30px}
 #spaceDialog [role=status]{color:#934719}
 </style><h2>我的旅行空间</h2><div id="spaceFields">
 <p>所有攻略共用一个口令。换设备时输入原口令，首次使用请设置至少 16 位的独立随机口令。</p>
 <label>空间口令<input type=password autocomplete=off maxlength=256 id=spacePass></label>
 <label hidden id=spaceAgain>再次输入以新建空间<input type=password autocomplete=off maxlength=256 id=spaceConfirm></label>
 <p>浏览器会记住连接。请自行保存口令，遗失后无法找回。持有者可读写全部攻略。</p></div>
 <p role=status aria-live=polite></p><button id=spaceGo>连接我的旅行空间</button><button class=cancel>取消</button>`
 document.body.append(box)
 const q=s=>box.querySelector(s),pass=q('#spacePass'),again=q('#spaceAgain'),verify=q('#spaceConfirm'),go=q('#spaceGo'),msg=q('[role=status]')
 function reset(){again.hidden=true;verify.value='';go.textContent='连接我的旅行空间';msg.textContent=''}
 pass.oninput=reset
 q('.cancel').onclick=()=>box.close()
 box.onclose=()=>{pass.value='';reset()}
 let attempt=0
 box.addEventListener('close',()=>{attempt++;go.disabled=pass.disabled=verify.disabled=false})
 function open(){
  if(root){
   q('#spaceFields').hidden=true
   msg.textContent='此浏览器已连接。断开后将回到本机模式，云端数据不变。请先确认各攻略已同步并保存好口令。'
   go.textContent='断开此浏览器'
  }
  box.showModal()
 }
 go.onclick=async()=>{
  if(root){if(read()===root)localStorage.removeItem(key);location.reload();return}
  const p=pass.value,creating=!again.hidden
  if([...p].length<16||p.trim()!==p||new Set(p).size<5){msg.textContent='请使用至少 16 位的随机口令，避免重复字符和首尾空格。';return}
  if(creating&&p!==verify.value){msg.textContent='两次口令不同，请重新核对。';return}
  const id=++attempt
  go.disabled=pass.disabled=verify.disabled=true;msg.textContent='正在连接…'
  try{
   const secret=await derive(p)
   if(id!==attempt)return
   const ok=await connect(secret,creating)
   if(id!==attempt||read()!==root)return
   if(!ok){
    msg.textContent='未找到空间。已有空间请核对原口令，首次使用才需确认新建。新空间从默认攻略开始，不导入本机修改。'
    again.hidden=false;go.textContent='确认新建空间';return
   }
   localStorage.setItem(key,secret);location.reload()
  }catch{if(id===attempt)msg.textContent='连接失败，请检查网络和浏览器存储后重试。'}
  finally{if(id===attempt)go.disabled=pass.disabled=verify.disabled=false}
 }
 box.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){e.preventDefault();go.click()}}
 const entry=document.getElementById('spaceEntry')
 if(root)hash('display/'+root).then(id=>q('h2').textContent='我的旅行空间 · '+id.slice(0,8).toUpperCase())
 if(entry){entry.textContent=root?'我的空间 · 已连接':'连接我的旅行空间';entry.onclick=open}
 return {root,open,trip:id=>hash('yantu/trip/'+id+'/'+root)}
})()
