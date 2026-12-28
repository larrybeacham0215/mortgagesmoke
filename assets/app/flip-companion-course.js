(function(){
  var lessons = [
  {
    "n": 1,
    "title": "Why So Many Homeowners Feel Stuck",
    "goes_with": "Introduction and Chapter 1",
    "seconds": 122,
    "play": "/assets/flip-companion-course/lesson-01.mp4",
    "sheet": "/assets/flip-companion-course/lesson-01-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-01.jpg"
  },
  {
    "n": 2,
    "title": "The Page Most People Skip",
    "goes_with": "Chapters 2 and 3",
    "seconds": 452,
    "play": "/assets/flip-companion-course/lesson-02.mp4",
    "sheet": "/assets/flip-companion-course/lesson-02-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-02.jpg"
  },
  {
    "n": 3,
    "title": "Two Mindsets That Keep People Stuck",
    "goes_with": "Chapters 4 and 5",
    "seconds": 177,
    "play": "/assets/flip-companion-course/lesson-03.mp4",
    "sheet": "/assets/flip-companion-course/lesson-03-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-03.jpg"
  },
  {
    "n": 4,
    "title": "The Usual Ways Out, and How Far They Go",
    "goes_with": "Chapter 6",
    "seconds": 220,
    "play": "/assets/flip-companion-course/lesson-04.mp4",
    "sheet": "/assets/flip-companion-course/lesson-04-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-04.jpg"
  },
  {
    "n": 5,
    "title": "The Tool Most Homeowners Never Hear Explained",
    "goes_with": "Chapter 7",
    "seconds": 192,
    "play": "/assets/flip-companion-course/lesson-05.mp4",
    "sheet": "/assets/flip-companion-course/lesson-05-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-05.jpg"
  },
  {
    "n": 6,
    "title": "Why Your Paycheck Timing Matters",
    "goes_with": "Chapter 8",
    "seconds": 335,
    "play": "/assets/flip-companion-course/lesson-06.mp4",
    "sheet": "/assets/flip-companion-course/lesson-06-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-06.jpg"
  },
  {
    "n": 7,
    "title": "The Skeptic's Question",
    "goes_with": "Chapter 9",
    "seconds": 171,
    "play": "/assets/flip-companion-course/lesson-07.mp4",
    "sheet": "/assets/flip-companion-course/lesson-07-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-07.jpg"
  },
  {
    "n": 8,
    "title": "Variable Rates and Freezes, Honestly",
    "goes_with": "Chapter 10",
    "seconds": 300,
    "play": "/assets/flip-companion-course/lesson-08.mp4",
    "sheet": "/assets/flip-companion-course/lesson-08-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-08.jpg"
  },
  {
    "n": 9,
    "title": "Your Top Questions, Answered",
    "goes_with": "Chapter 11",
    "seconds": 147,
    "play": "/assets/flip-companion-course/lesson-09.mp4",
    "sheet": "/assets/flip-companion-course/lesson-09-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-09.jpg"
  },
  {
    "n": 10,
    "title": "Who This Fits, and Who It Doesn't",
    "goes_with": "Chapter 12",
    "seconds": 155,
    "play": "/assets/flip-companion-course/lesson-10.mp4",
    "sheet": "/assets/flip-companion-course/lesson-10-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-10.jpg"
  },
  {
    "n": 11,
    "title": "Your Next Steps",
    "goes_with": "Chapters 13 to 15",
    "seconds": 221,
    "play": "/assets/flip-companion-course/lesson-11.mp4",
    "sheet": "/assets/flip-companion-course/lesson-11-worksheet.pdf",
    "poster": "/assets/flip-companion-course/lesson-11.jpg"
  }
];
  function esc(s){return String(s || "").replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function dur(n){var m=Math.floor(n/60),s=n%60;return m+":"+(s<10?"0":"")+s;}
  var current=lessons;
  window.MPSCompanion={
    render:function(d){
      var signed=d.course && d.course.lessons;
      current=lessons.map(function(l){
        var match=signed && signed.find(function(x){return Number(x.n)===l.n;});
        return Object.assign({},l,match && match.play ? {play:match.play,sheet:match.sheet || l.sheet} : {});
      });
      var first=current[0];
      return '<section class="card" id="course"><div class="card-head"><div><span class="step-tag">Included in Your MPS Insider Kit</span><h2>The FLIP Method Companion Video Course</h2></div><span class="pill">11 Video Lessons</span></div>'
        +'<div class="card-body"><p class="cc-intro">Watch the actual homeowner education course specialists use. Choose any lesson below. Each lesson includes a printable worksheet.</p>'
        +'<div class="cc-layout"><div class="cc-main"><div class="video-wrap"><video id="companion-video" controls playsinline preload="metadata" poster="'+esc(first.poster)+'" src="'+esc(first.play)+'"></video></div>'
        +'<div class="cc-current"><div><span class="qs-tag" id="companion-number">Lesson 1 of 11</span><h3 id="companion-title">'+esc(first.title)+'</h3><p id="companion-goes">Goes with: '+esc(first.goes_with)+'</p></div>'
        +'<a class="btn btn-outline" id="companion-sheet" href="'+esc(first.sheet)+'" target="_blank" rel="noopener">Open Lesson Worksheet</a></div>'
        +'<p id="companion-error" class="cc-error" role="alert" hidden>This video could not load. Please select the lesson again or refresh the page.</p>'
        +'<div class="cc-controls"><button type="button" class="btn btn-outline" id="companion-prev" disabled>Previous Lesson</button><button type="button" class="btn btn-navy" id="companion-next">Next Lesson</button></div></div>'
        +'<ol class="cc-list" aria-label="Companion Video Course lessons">'+current.map(function(l,i){
          return '<li><button type="button" class="cc-lesson'+(i===0?' active':'')+'" data-lesson="'+i+'"'+(i===0?' aria-current="true"':'')+'><span class="cc-n">'+l.n+'</span><span class="cc-text"><strong>'+esc(l.title)+'</strong><small>'+dur(l.seconds)+'</small></span></button></li>';
        }).join("")+'</ol></div></div></section>';
    },
    wire:function(){
      var video=document.getElementById("companion-video");
      if(!video)return;
      var index=0;
      var prev=document.getElementById("companion-prev");
      var next=document.getElementById("companion-next");
      var error=document.getElementById("companion-error");
      function select(i,play){
        if(i<0 || i>=current.length)return;
        index=i;
        var l=current[i];
        video.pause();
        error.hidden=true;
        video.src=l.play;
        video.poster=l.poster;
        video.load();
        document.getElementById("companion-number").textContent="Lesson "+l.n+" of "+current.length;
        document.getElementById("companion-title").textContent=l.title;
        document.getElementById("companion-goes").textContent="Goes with: "+l.goes_with;
        document.getElementById("companion-sheet").href=l.sheet;
        document.querySelectorAll(".cc-lesson").forEach(function(b){
          var active=Number(b.getAttribute("data-lesson"))===i;
          b.classList.toggle("active",active);
          if(active)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current");
        });
        prev.disabled=i===0;
        next.disabled=i===current.length-1;
        if(play)video.play().catch(function(){});
      }
      document.querySelectorAll(".cc-lesson").forEach(function(b){b.addEventListener("click",function(){select(Number(b.getAttribute("data-lesson")),true);});});
      prev.addEventListener("click",function(){select(index-1,false);});
      next.addEventListener("click",function(){select(index+1,false);});
      video.addEventListener("error",function(){error.hidden=false;});
      document.querySelectorAll("audio,video").forEach(function(media){
        media.addEventListener("play",function(){
          document.querySelectorAll("audio,video").forEach(function(other){if(other!==media)other.pause();});
        });
      });
    }
  };
})();
