(function(){
 var SUPA="https://myanlehtftniumeemlhr.supabase.co";
 var ANON="sb_publishable_j8B1tHtioL7o3Xrv3AYsdw_KFp3y8Qb";
 var vid=localStorage.getItem("mfm_chat_visitor");
 if(!vid){vid=(crypto.randomUUID?crypto.randomUUID():"v-"+Date.now()+"-"+Math.random().toString(36).slice(2));localStorage.setItem("mfm_chat_visitor",vid);}

 var modal=document.getElementById("videoModal");
 var modalVideo=document.getElementById("videoPlayer");
 var modalTitle=document.getElementById("videoTitle");
 var states=[];

 function makeState(video,bar,label,id){
   if(!video)return null;
   var state={video:video,bar:bar||null,label:label||null,id:id||null,percent:0,
     maxContiguous:0,completed:false,lastSent:0,seekGuard:false,baselineDone:false,resumeDone:false};
   states.push(state);
   return state;
 }
 // Embedded inline players (hero Step One, lower Step One, Step Two).
 var inlineStates=[];
 document.querySelectorAll("video[data-inline-video-id]").forEach(function(video){
   var wrap=video.closest(".inline-video,.hero-video")||video.parentElement;
   var state=makeState(video,
     wrap?wrap.querySelector("[data-progress-bar]"):null,
     wrap?wrap.querySelector("[data-progress-label]"):null,
     video.getAttribute("data-inline-video-id"));
   if(state)inlineStates.push(state);
 });
 // Modal player remains only where a page still provides one.
 var modalState=makeState(modalVideo,document.getElementById("videoProgressBar"),
   document.getElementById("videoProgressLabel"));

 function render(state){
   if(!state)return;
   if(state.bar)state.bar.style.width=Math.min(100,state.percent)+"%";
   if(state.label){
     var fallback=state.label.getAttribute("data-default-label")||
       "Watch in full: your progress is tracked";
     state.label.textContent=state.completed?("✓ Completed: "+state.percent+"% watched")
       :(state.percent>0?state.percent+"% watched. Watch in full to complete":fallback);
   }
 }
 function applyResult(state,j){
   if(state&&j&&j.ok){
     state.percent=j.percent||0;
     state.maxContiguous=j.max_contiguous_seconds||0;
     state.completed=!!j.completed;
     render(state);
     // Duplicate inline Step One players (hero + lower section) stay in sync.
     states.forEach(function(other){
       if(other!==state&&other.id&&other.id===state.id){
         other.percent=state.percent;other.maxContiguous=state.maxContiguous;
         other.completed=state.completed;render(other);
       }
     });
   }
 }
 function post(state,action){
   if(!state||!state.id)return Promise.resolve(null);
   return fetch(SUPA+"/functions/v1/video-progress",{method:"POST",
     headers:{"Content-Type":"application/json",apikey:ANON,Authorization:"Bearer "+ANON},
     body:JSON.stringify({visitor_id:vid,video_id:state.id,action:action,
       duration:state.video.duration||0,position:state.video.currentTime||0})})
     .then(function(r){return r.json()}).then(function(j){applyResult(state,j);return j;})
     .catch(function(){return null});
 }
 function resume(state,j){
   if(!state||state.resumeDone||!j||!j.ok)return;
   state.resumeDone=true;
   if(j.max_contiguous_seconds>5&&!j.completed){
     try{state.video.currentTime=Math.max(0,j.max_contiguous_seconds-2)}catch(_){}
   }
 }
 function attach(state){
   if(!state)return;
   var v=state.video;
   v.addEventListener("play",function(){
     // Only one embedded player sounds at a time.
     states.forEach(function(other){
       if(other!==state&&!other.video.paused){
         other.video.pause();post(other,"heartbeat");
       }
     });
     if(!state.baselineDone){
       state.baselineDone=true;
       post(state,"status").then(function(j){resume(state,j);post(state,"baseline");});
     }
   });
   // Anti-skip: seeking beyond watched contiguous + 5s buffer snaps back.
   v.addEventListener("seeking",function(){
     if(state.seekGuard||state.completed||!state.id)return;
     var limit=state.maxContiguous+5;
     if(v.currentTime>limit&&v.duration&&limit<v.duration-2){
       state.seekGuard=true;v.currentTime=Math.max(0,state.maxContiguous);
       if(state.label)state.label.textContent="Please watch in order. Skipping ahead doesn't count toward completion.";
       setTimeout(function(){state.seekGuard=false},300);
     }
   });
   v.addEventListener("timeupdate",function(){
     if(v.currentTime>state.maxContiguous&&v.currentTime<=state.maxContiguous+6)
       state.maxContiguous=v.currentTime;
     var now=Date.now();
     if(now-state.lastSent>=5000){state.lastSent=now;post(state,"heartbeat");}
   });
   ["pause","ended"].forEach(function(ev){
     v.addEventListener(ev,function(){post(state,"heartbeat");});
   });
 }
 states.forEach(attach);

 // Toggleable captions, shared preference across every player.
 var ccButtons=Array.prototype.slice.call(document.querySelectorAll("[data-cc-toggle]"));
 var modalCC=document.getElementById("videoCC");
 if(modalCC&&ccButtons.indexOf(modalCC)===-1)ccButtons.push(modalCC);
 function ccOff(){return localStorage.getItem("mfm_cc")==="off";}
 function applyCC(){
   states.forEach(function(state){
     try{if(state.video.textTracks[0])state.video.textTracks[0].mode=ccOff()?"hidden":"showing";}catch(_){}
   });
   ccButtons.forEach(function(btn){
     btn.textContent=ccOff()?"CC: Off":"CC: On";
     btn.setAttribute("aria-pressed",ccOff()?"false":"true");
   });
 }
 ccButtons.forEach(function(btn){
   btn.addEventListener("click",function(){
     localStorage.setItem("mfm_cc",ccOff()?"on":"off");
     applyCC();
   });
 });
 inlineStates.forEach(function(state){
   var track=state.video.querySelector("track");
   if(track)track.addEventListener("load",applyCC);
   render(state);
   // Existing progress/resume point, without autoplay or scrolling.
   post(state,"status").then(function(j){
     if(state.video.readyState>=1)resume(state,j);
     else state.video.addEventListener("loadedmetadata",function(){resume(state,j);},{once:true});
   });
 });
 setTimeout(applyCC,300);
 applyCC();

 // Legacy modal triggers (main page is fully inline).
 if(modal&&modalVideo&&modalState){
   document.querySelectorAll("[data-video]").forEach(function(a){
     a.addEventListener("click",function(e){
       e.preventDefault();
       inlineStates.forEach(function(state){
         if(!state.video.paused){state.video.pause();post(state,"heartbeat");}
       });
       modalState.id=a.getAttribute("data-video-id")||
         (a.getAttribute("data-title")==="Step Two"?"step-two":"step-one");
       modalState.percent=0;modalState.maxContiguous=0;modalState.completed=false;
       modalState.baselineDone=false;modalState.resumeDone=false;render(modalState);
       if(modalTitle)modalTitle.textContent=a.getAttribute("data-title")||"Watch";
       modalVideo.src=a.getAttribute("data-video");
       modal.style.display="flex";
       document.body.style.overflow="hidden";
       Array.prototype.slice.call(modalVideo.querySelectorAll("track"))
         .forEach(function(t){t.remove();});
       var cap=a.getAttribute("data-captions");
       if(cap){
         var tr=document.createElement("track");
         tr.kind="captions";tr.label="English";tr.srclang="en";tr.src=cap;tr.default=true;
         modalVideo.appendChild(tr);
         tr.addEventListener("load",applyCC);
         setTimeout(applyCC,300);
       }
       applyCC();
       post(modalState,"status").then(function(j){
         resume(modalState,j);
         modalState.baselineDone=true;
         post(modalState,"baseline");
         modalVideo.play().catch(function(){});
       });
     });
   });
   function close(){
     post(modalState,"heartbeat");
     modalVideo.pause();modalVideo.removeAttribute("src");modalVideo.load();
     modal.style.display="none";document.body.style.overflow="";
     modalState.id=null;modalState.baselineDone=false;modalState.resumeDone=false;
   }
   var closeBtn=document.getElementById("videoClose");
   if(closeBtn)closeBtn.addEventListener("click",close);
   modal.addEventListener("click",function(e){if(e.target===modal)close();});
   document.addEventListener("keydown",function(e){
     if(e.key==="Escape"&&modal.style.display==="flex")close();
   });
 }

 window.MFMVideoProgress={status:function(id){
   var state=states.filter(function(s){return s.id===id;})[0]||inlineStates[0]||modalState;
   if(state&&id)state.id=id;
   return post(state,"status");
 }};
})();
