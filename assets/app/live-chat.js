(function(){
 if(window.__mfmChat)return; window.__mfmChat=true;
 var VERSION="15";
 var PAGEKIND=/checkout[-/]success/.test(location.pathname)?"success":(/^\/course(\/|$)/.test(location.pathname)?"course":"");
 var MEMBER=PAGEKIND!==""||window.MFM_CHAT_MODE==="member";
 var HK="mfm_chat_hist"+(MEMBER?"_member":""),BK="mfm_chat_btns"+(MEMBER?"_member":"");
 var AVATAR="data:image/webp;base64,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";
 var SUPA="https://myanlehtftniumeemlhr.supabase.co";
 var ANON="sb_publishable_j8B1tHtioL7o3Xrv3AYsdw_KFp3y8Qb";
 var vid=localStorage.getItem("mfm_chat_visitor");
 if(!vid){vid=(crypto.randomUUID?crypto.randomUUID():"v-"+Date.now()+"-"+Math.random().toString(36).slice(2));localStorage.setItem("mfm_chat_visitor",vid);}
 var fresh=localStorage.getItem("mfm_chat_v")!==VERSION;
 if(fresh){localStorage.removeItem(HK);localStorage.removeItem(BK);localStorage.setItem("mfm_chat_v",VERSION);}
 var css="#mfm-chat-btn{position:fixed;right:18px;bottom:18px;z-index:99999;background:#c49a2c;color:#1a1200;border:0;border-radius:999px;padding:14px 20px;font:800 15px system-ui;box-shadow:0 10px 30px rgba(0,0,0,.35);cursor:pointer}"
 +"#mfm-chat{position:fixed;right:18px;bottom:78px;z-index:99999;width:min(390px,calc(100vw - 20px));height:min(600px,calc(100dvh - 96px));background:#fff;color:#1a2332;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.4);display:none;flex-direction:column;overflow:hidden;font-family:system-ui}"
 +"@media(max-width:520px){#mfm-chat{right:10px;left:10px;width:auto;bottom:74px;height:min(78dvh,620px)}#mfm-chat-btn{right:12px;bottom:12px}}"
 +"#mfm-chat.open{display:flex}.mfm-h{background:#12233d;color:#fff;padding:13px 16px;display:flex;align-items:center;gap:10px}.mfm-av{width:36px;height:36px;border-radius:50%;background:#c49a2c;color:#1a1200;display:flex;align-items:center;justify-content:center;font-weight:900}.mfm-h b{display:block;font-size:15px}.mfm-h span{font-size:12px;color:#9fe8b1}.mfm-h button{margin-left:auto;background:none;border:0;color:#b9c7da;font-size:17px;cursor:pointer;padding:4px}"
 +"#mfm-msgs{flex:1;overflow:auto;padding:14px;background:#f7f5ef;scroll-behavior:smooth}.mfm-m{max-width:86%;padding:10px 13px;border-radius:16px;margin:0 0 8px;white-space:pre-wrap;line-height:1.45;font-size:14.5px;animation:mfmIn .25s ease}"
 +"@keyframes mfmIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}"
 +".mfm-bot{background:#fff;border:1px solid #e3ddcf;border-bottom-left-radius:5px}.mfm-me{background:#12233d;color:#fff;margin-left:auto;border-bottom-right-radius:5px}.mfm-m a{color:#8a6d1f;font-weight:700;word-break:break-all}.mfm-me a{color:#ffd970}"
 +".mfm-typing{display:inline-flex;gap:4px;padding:13px}.mfm-typing i{width:7px;height:7px;border-radius:50%;background:#b6a77e;animation:mfmB 1s infinite}.mfm-typing i:nth-child(2){animation-delay:.15s}.mfm-typing i:nth-child(3){animation-delay:.3s}@keyframes mfmB{0%,100%{transform:none;opacity:.5}50%{transform:translateY(-4px);opacity:1}}"
 +"#mfm-btns{padding:8px 12px 4px;display:flex;gap:7px;flex-wrap:wrap;background:#f7f5ef;max-height:132px;overflow:auto}"
 +"#mfm-btns button{border:1.5px solid #c49a2c;background:#fff;color:#7a5f14;border-radius:999px;padding:8px 13px;cursor:pointer;font:600 13.5px system-ui;transition:.15s}"
 +"#mfm-btns button:hover{background:#c49a2c;color:#1a1200}#mfm-btns button:disabled{opacity:.45;cursor:default}"
 +".mfm-f{display:flex;gap:8px;padding:10px;background:#fff;border-top:1px solid #e3ddcf}.mfm-f input{flex:1;padding:12px;border:1px solid #ccc;border-radius:999px;font:inherit;font-size:16px;min-width:0}.mfm-f button{background:#c49a2c;border:0;border-radius:999px;padding:0 18px;font-weight:800;cursor:pointer}.mfm-f button:disabled{opacity:.5}"
 +".mfm-priv{font-size:10.5px;color:#778;padding:0 14px 9px;background:#fff;text-align:center}"
+"#mfm-teaser{position:fixed;right:18px;bottom:78px;z-index:99998;background:#fff;color:#1a2332;border:1px solid #e3ddcf;border-radius:16px;border-bottom-right-radius:5px;box-shadow:0 14px 40px rgba(0,0,0,.28);padding:13px 34px 13px 15px;font:500 14.5px system-ui;cursor:pointer;display:none;max-width:min(300px,calc(100vw - 40px));animation:mfmIn .35s ease}"
+"#mfm-teaser.show{display:flex}#mfm-teaser b{display:block;font-size:14.5px}#mfm-teaser span{color:#5a6a80;font-size:13px}"
 +".mfm-avimg{width:38px;height:38px;border-radius:50%;object-fit:cover;flex:none;border:2px solid #c49a2c}" +".mfm-row{display:flex;gap:7px;align-items:flex-end;margin:0 0 8px}.mfm-row .mfm-m{margin:0}.mfm-row img{width:28px;height:28px;border-radius:50%;object-fit:cover;flex:none}" +"#mfm-chat-btn{display:flex;align-items:center;gap:9px}#mfm-chat-btn img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:2px solid #fff}" +"#mfm-teaser{gap:11px;align-items:center}#mfm-teaser img{width:46px;height:46px;border-radius:50%;object-fit:cover;flex:none}"
+"#mfm-teaser-x{position:absolute;top:5px;right:8px;background:none;border:0;color:#98a2b3;font-size:15px;cursor:pointer;padding:3px}"+"#mfm-chat-btn,#mfm-chat button,#mfm-teaser button{width:auto!important;margin:0;text-transform:none!important;letter-spacing:normal!important}"+"#mfm-chat-btn{margin:0!important}#mfm-chat .mfm-h button{margin-left:auto}#mfm-chat .mfm-h button+button{margin-left:0}"+"#mfm-btns button{width:auto!important}#mfm-teaser-x{position:absolute!important}"+"#mfm-chat input{width:auto;margin:0}#mfm-chat .mfm-f input{flex:1}"+"#mfm-chat img{max-width:none}";
 var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
 var btn=document.createElement("button");btn.id="mfm-chat-btn";btn.innerHTML='<img src="'+AVATAR+'" alt="'+(MEMBER?'Debra':'Debra, Larry\'s assistant')+'"> Live Chat';document.body.appendChild(btn);
 var teaser=document.createElement("div");teaser.id="mfm-teaser";teaser.setAttribute("role","button");teaser.setAttribute("aria-label","Open live chat");
 teaser.innerHTML='<button id="mfm-teaser-x" aria-label="Dismiss">✕</button><img src="'+AVATAR+'" alt="Debra"><div>'+(PAGEKIND==='success'?'<b>🎉 Congratulations, you\'re in!</b><span>Welcome! Tap me and I\'ll walk you through your first steps.</span>':MEMBER?'<b>Hi, I\'m Debra 👋</b><span>Member support: need help with your training?</span>':'<b>Hi, I\'m Debra 👋</b><span>Larry\'s assistant: questions about getting started?</span>')+'</div>';
 if(PAGEKIND==='success'){teaser.style.maxWidth='min(340px,calc(100vw - 40px))';teaser.style.border='2px solid #c49a2c';teaser.style.padding='16px 38px 16px 16px';}
 document.body.appendChild(teaser);
 var box=document.createElement("div");box.id="mfm-chat";box.setAttribute("role","dialog");box.setAttribute("aria-label","Mortgage Free Movement live chat");
 box.innerHTML='<div class="mfm-h"><img class="mfm-avimg" src="'+AVATAR+'" alt="Debra"><div><b>'+(MEMBER?'Debra':'Debra, Larry\'s assistant')+'</b><span>● Online · '+(MEMBER?'member support':'replies right away')+'</span></div><button id="mfm-restart" title="Restart chat" aria-label="Restart chat">↺</button><button id="mfm-close" aria-label="Close chat">✕</button></div>'
 +'<div id="mfm-msgs"></div><div id="mfm-btns"></div>'
 +'<form class="mfm-f"><input id="mfm-in" maxlength="2000" placeholder="Type a message…" autocomplete="off"><input id="mfm-hp" tabindex="-1" autocomplete="off" style="display:none"><button type="submit" id="mfm-send">Send</button></form>'
 +'<div class="mfm-priv">Chat is logged to help you. Don’t share card details here. <a href="/privacy/">Privacy</a> · Education only; no income guaranteed.</div>';
 document.body.appendChild(box);
 var msgs=box.querySelector("#mfm-msgs"),input=box.querySelector("#mfm-in"),btns=box.querySelector("#mfm-btns"),sendBtn=box.querySelector("#mfm-send");
 var busy=false,started=false;
 var hist=[];try{hist=JSON.parse(localStorage.getItem(HK)||"[]")}catch(e){}
 function esc(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;");}
 function add(text,me){var d=document.createElement("div");d.className="mfm-m "+(me?"mfm-me":"mfm-bot");
   d.innerHTML=esc(text).replace(/(https?:\/\/[^\s]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>');
   if(me){msgs.appendChild(d);}
   else{var row=document.createElement("div");row.className="mfm-row";
     var im=document.createElement("img");im.src=AVATAR;im.alt="Debra";row.appendChild(im);row.appendChild(d);msgs.appendChild(row);}
   msgs.scrollTop=msgs.scrollHeight;return d;}
 function save(t,me){hist.push({t:t,me:me});hist=hist.slice(-60);localStorage.setItem(HK,JSON.stringify(hist));}
 hist.forEach(function(h){add(h.t,h.me)});
 function setButtons(list){
   btns.innerHTML="";localStorage.setItem(BK,JSON.stringify(list||[]));
   (list||[]).forEach(function(b){
     var el=document.createElement("button");el.type="button";el.textContent=b.label;
     el.onclick=function(){
       if(busy)return;
       if(b.action==="url"&&b.url){if(/checkout/.test(location.pathname)&&/checkout/.test(b.url)){box.classList.remove("open");var f=document.getElementById("checkout-form")||document.getElementById("first");if(f){f.scrollIntoView({behavior:"smooth",block:"center"});var inp=document.getElementById("first");if(inp)setTimeout(function(){inp.focus()},500);}return;}window.open(b.url,"_blank","noopener");return;}
       if(b.action==="scroll"){var t=document.getElementById(b.target||"inside");
         if(t){box.classList.remove("open");t.scrollIntoView({behavior:"smooth"});}
         else location.href="/step-one/";
         return;}
       send(b.value||b.label,b.label);
     };
     btns.appendChild(el);
   });
   msgs.scrollTop=msgs.scrollHeight;
 }
 try{setButtons(JSON.parse(localStorage.getItem(BK)||"[]"))}catch(e){}
 function sleep(ms){return new Promise(function(r){setTimeout(r,ms)});}
 async function deliver(j){
   var replies=j.replies&&j.replies.length?j.replies:[j.reply||"Sorry, chat hit a snag. Email hello@mortgagefreemovement.com and we'll help."];
   for(var i=0;i<replies.length;i++){
     var t=add("",false);t.className+=" mfm-typing";t.innerHTML="<i></i><i></i><i></i>";msgs.scrollTop=msgs.scrollHeight;
     await sleep(Math.min(500+replies[i].length*7,1400));
     (t.parentNode&&t.parentNode.className==='mfm-row'?t.parentNode:t).remove();add(replies[i],false);save(replies[i],false);
   }
   setButtons(j.buttons||[]);
 }
 async function post(payload){
   var token=ANON,lesson="";
   if(MEMBER){try{var sess=window.MFMAuth&&window.MFMAuth.session&&window.MFMAuth.session();if(sess&&sess.access_token)token=sess.access_token;}catch(e){}
     var act=document.querySelector(".les-btn.active");if(act)lesson=(act.textContent||"").trim().slice(0,160);}
   var r=await fetch(SUPA+"/functions/v1/chat",{method:"POST",headers:{"Content-Type":"application/json",apikey:ANON,Authorization:"Bearer "+token},
     body:JSON.stringify(Object.assign({visitor_id:vid,page:location.href,mode:MEMBER?'member':'sales',page_kind:PAGEKIND,current_lesson:lesson,website:box.querySelector("#mfm-hp").value},payload))});
   return r.json();
 }
 async function send(text,label){
   text=(text||"").trim();if(!text||busy)return;busy=true;sendBtn.disabled=true;
   btns.querySelectorAll("button").forEach(function(b){b.disabled=true});
   add(label||text,true);save(label||text,true);input.value="";
   try{await deliver(await post({message:text}));}
   catch(e){add("Sorry, chat hit a snag. Email hello@mortgagefreemovement.com and we'll help.",false);}
   busy=false;sendBtn.disabled=false;btns.querySelectorAll("button").forEach(function(b){b.disabled=false});input.focus();
 }
 async function start(reset){
   if(busy)return;busy=true;started=true;
   try{await deliver(await post({action:"start",reset:!!reset}));}
   catch(e){if(MEMBER){add(PAGEKIND==='success'?"🎉 Congratulations, you're in! Welcome! Check your email for the set-password link, then open your course and start Orientation.":"Welcome 👋 I'm Debra, member support here. What do you need help with?",false);
     setButtons([{label:"🔑 Set my password",value:"How do I set my password?"},{label:"🎓 Open my course",value:"Open my course",action:"url",url:"https://mortgagesmoke.com/course/"},{label:"🚀 Start Orientation",value:"Where do I start? Orientation"},{label:"🆘 Tech help",value:"I need tech help"}]);}
     else{add("Hey 👋 I'm Debra, Larry's assistant. Questions before you decide, or ready to get started?",false);
     setButtons([{label:"❓ I have questions",value:"I have questions"},{label:"💡 How does it work?",value:"How does it work?"},{label:"✅ I'm ready: checkout",value:"I'm ready, send checkout"}]);}}
   busy=false;
 }
 function openChat(){teaser.classList.remove("show");sessionStorage.setItem("mfm_teaser_done","1");box.classList.add("open");
   if(!started&&!hist.length){start(fresh);}
   else if(!started){started=true;}
   setTimeout(function(){input.focus()},60);}
 btn.onclick=function(){box.classList.contains("open")?box.classList.remove("open"):openChat();};
 box.querySelector("#mfm-close").onclick=function(){box.classList.remove("open");};
 box.querySelector("#mfm-restart").onclick=function(){if(busy)return;hist=[];localStorage.removeItem(HK);msgs.innerHTML="";setButtons([]);start(true);};
 document.addEventListener("click",function(e){
   var el=e.target.closest?e.target.closest("[data-mfm-chat-open]"):null;
   if(!el)return;
   e.preventDefault();
   var m=el.getAttribute("data-mfm-chat-message");
   if(!started&&!hist.length){box.classList.add("open");started=true;
     busy=true;
     post({action:"start",reset:fresh}).then(function(){busy=false;return send(m||"I have questions");})
       .catch(function(){busy=false;send(m||"I have questions");});
   }else{openChat();if(m&&!el.dataset.mfmChatSent){el.dataset.mfmChatSent="1";setTimeout(function(){send(m);},300);}}
 });
 teaser.onclick=function(){sessionStorage.setItem("mfm_teaser_done","1");teaser.classList.remove("show");openChat();};
 teaser.querySelector("#mfm-teaser-x").onclick=function(e){e.stopPropagation();sessionStorage.setItem("mfm_teaser_done","1");teaser.classList.remove("show");};
 if(PAGEKIND==='success'&&!hist.length&&!sessionStorage.getItem("mfm_member_greeted")){
   // Debra welcomes first on the congratulations page: prominent teaser, then greeting opens.
   setTimeout(function(){if(!box.classList.contains("open"))teaser.classList.add("show");},900);
   setTimeout(function(){sessionStorage.setItem("mfm_member_greeted","1");teaser.classList.remove("show");if(!box.classList.contains("open"))openChat();},3200);
 }else if(!sessionStorage.getItem("mfm_teaser_done")&&!hist.length){
   setTimeout(function(){if(!box.classList.contains("open")&&!sessionStorage.getItem("mfm_teaser_done"))teaser.classList.add("show");},6000);
   setTimeout(function(){teaser.classList.remove("show");},30000);
 }
 box.querySelector("form").onsubmit=function(e){e.preventDefault();send(input.value);};
})();
