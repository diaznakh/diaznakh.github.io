const tracker = document.querySelector("#linkedin-posts");

const mobileNav = document.querySelector(".mobile-nav");
mobileNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => { mobileNav.open = false; });
});

function isSafeLinkedInPost(post) {
  if (!post || typeof post !== "object" || typeof post.url !== "string") return false;
  try {
    if (new URL(post.url).protocol !== "https:") return false;
  } catch { return false; }
  return typeof post.title === "string" && typeof post.date === "string" &&
    typeof post.displayDate === "string" && typeof post.type === "string" &&
    Array.isArray(post.topics) && post.topics.every((topic) => typeof topic === "string");
}

function createPost(post, index) {
  const link = document.createElement("a");
  link.className = "linkedin-post";
  link.href = post.url;
  link.target = "_blank";
  link.rel = "noreferrer";

  const meta = document.createElement("div");
  const type = document.createElement("span");
  type.textContent = `${String(index + 1).padStart(2, "0")} · ${post.type}`;
  const date = document.createElement("time");
  date.dateTime = post.date;
  date.textContent = post.displayDate;
  meta.append(type, date);

  const title = document.createElement("h4");
  title.textContent = post.title;
  const topics = document.createElement("p");
  topics.textContent = post.topics.join(" · ");
  const arrow = document.createElement("b");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";

  link.append(meta, title, topics, arrow);
  return link;
}

if (tracker) {
  fetch("data/linkedin-posts.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Could not load LinkedIn posts");
      return response.json();
    })
    .then((data) => {
      if (!Array.isArray(data)) throw new Error("Invalid LinkedIn post data");
      const posts = data.filter(isSafeLinkedInPost);
      tracker.replaceChildren();
      posts
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5)
        .forEach((post, index) => tracker.append(createPost(post, index)));

      if (!posts.length) {
        const empty = document.createElement("div");
        empty.className = "tracker-message";
        empty.textContent = "No LinkedIn posts added yet.";
        tracker.append(empty);
      }
    })
    .catch(() => {
      // Keep any prerendered posts in the HTML when the fetch fails.
      if (!tracker.querySelector(".linkedin-post")) {
        const message = document.createElement("div");
        message.className = "tracker-message";
        message.textContent = "Posts could not be loaded.";
        tracker.replaceChildren(message);
      }
    });
}



// Portfolio motion effects: one-time reveals and desktop writing-card spotlight.
(() => {
  const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
  if(reducedMotion.matches)return;
  // Late boot: hiding already-painted cards would flash and block the main thread.
  if(document.readyState==="complete")return;

  const revealTargets=Array.from(document.querySelectorAll("[data-reveal]"));
  document.documentElement.classList.add("motion-ready");
  revealTargets.forEach(element=>element.style.setProperty("--reveal-delay",(element.dataset.revealDelay||0)+"ms"));

  if("IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        entry.target.classList.toggle("is-visible",entry.isIntersecting);
      });
    },{threshold:.12,rootMargin:"0px 0px -10%"});
    revealTargets.forEach(element=>observer.observe(element));
  }else{
    revealTargets.forEach(element=>element.classList.add("is-visible"));
  }

  if(!window.matchMedia("(hover: hover) and (pointer: fine)").matches)return;
  document.querySelectorAll("[data-spotlight]").forEach(card=>{
    let pendingFrame=0,pointerX=0,pointerY=0;
    card.addEventListener("pointermove",event=>{
      pointerX=event.clientX;
      pointerY=event.clientY;
      if(pendingFrame)return;
      pendingFrame=requestAnimationFrame(()=>{
        const bounds=card.getBoundingClientRect();
        card.style.setProperty("--spot-x",(pointerX-bounds.left)+"px");
        card.style.setProperty("--spot-y",(pointerY-bounds.top)+"px");
        pendingFrame=0;
      });
    });
    card.addEventListener("pointerenter",()=>card.classList.add("spotlight-active"));
    card.addEventListener("pointerleave",()=>{
      card.classList.remove("spotlight-active");
      if(pendingFrame){cancelAnimationFrame(pendingFrame);pendingFrame=0;}
    });
  });
})();

// Horizontal blog carousel: one article per view with buttons, swipe, and keyboard support.
(() => {
  const root=document.querySelector("[data-blog-carousel]");
  if(!root)return;
  const list=root.querySelector(".blog-list");
  const cards=Array.from(list?.querySelectorAll(".featured-post")||[]);
  const previous=root.querySelector("[data-blog-prev]");
  const next=root.querySelector("[data-blog-next]");
  const count=root.querySelector("[data-blog-count]");
  if(!list||!previous||!next||!count||!cards.length)return;

  let active=0,scrollFrame=0;
  const format=value=>String(value).padStart(2,"0");
  const update=()=>{
    count.textContent=format(active+1)+" / "+format(cards.length);
    previous.disabled=active===0;
    next.disabled=active===cards.length-1;
  };
  const goTo=(index,smooth=true)=>{
    active=Math.max(0,Math.min(cards.length-1,index));
    list.scrollTo({left:active*list.clientWidth,behavior:smooth&&!matchMedia("(prefers-reduced-motion: reduce)").matches?"smooth":"auto"});
    update();
  };

  previous.addEventListener("click",()=>goTo(active-1));
  next.addEventListener("click",()=>goTo(active+1));
  list.addEventListener("keydown",event=>{
    if(event.key==="ArrowLeft"){event.preventDefault();goTo(active-1);}
    if(event.key==="ArrowRight"){event.preventDefault();goTo(active+1);}
  });
  list.addEventListener("scroll",()=>{
    if(scrollFrame)return;
    scrollFrame=requestAnimationFrame(()=>{
      const width=Math.max(1,list.clientWidth);
      active=Math.max(0,Math.min(cards.length-1,Math.round(list.scrollLeft/width)));
      update();
      scrollFrame=0;
    });
  },{passive:true});
  window.addEventListener("resize",()=>goTo(active,false),{passive:true});
  update();
})();
