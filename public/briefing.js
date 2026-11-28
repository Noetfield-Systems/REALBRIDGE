"use strict";
const form=document.querySelector("#feedback-form"),response=document.querySelector("#response"),reply=document.querySelector("#reply"),status=document.querySelector("#form-status");
for(const a of document.querySelectorAll("[data-track]"))a.addEventListener("click",()=>{document.querySelector("#track").value=a.dataset.track;});
const allowed=new Set(["funding","partner","investor","issuer","other"]);
const cohort=new URLSearchParams(location.search).get("audience");
if(allowed.has(cohort))document.querySelector("#track").value=cohort;
form.addEventListener("submit",e=>{e.preventDefault();if(!form.reportValidity())return;const label=document.querySelector("#track").selectedOptions[0].textContent;const fit=document.querySelector("#fit").value,priority=document.querySelector("#priority").value,comment=document.querySelector("#comment").value.trim();reply.value=["REALBRIDGE — Market preview feedback","Perspective: "+label,"Relevance: "+fit,"Priority: "+priority,comment?"Additional feedback: "+comment:"","Preview: https://realbridge-showcase.vercel.app/briefing.html"].filter(Boolean).join("\n");response.hidden=false;status.textContent="Feedback prepared locally. It has not been transmitted. Copy it and reply to the original invitation.";reply.focus();});
document.querySelector("#copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(reply.value);status.textContent="Copied. Paste into your reply to the original invitation.";}catch{reply.focus();reply.select();status.textContent="Select and copy the prepared message, then reply to your invitation.";}});

const sendFeedback=document.querySelector("#send-feedback");
let feedbackReady=false;
fetch("/api/health",{headers:{"accept":"application/json"}}).then(r=>r.ok?r.json():null).then(x=>{feedbackReady=x?.feedback_ready===true;sendFeedback.hidden=!feedbackReady;}).catch(()=>{});
sendFeedback.addEventListener("click",async()=>{
 if(!feedbackReady||!form.reportValidity())return;
 sendFeedback.disabled=true;
 try{
 const payload={audience:document.querySelector("#track").value,relevance:document.querySelector("#fit").value,priority:document.querySelector("#priority").value};
 const r=await fetch("/api/feedback",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
 const x=await r.json();
 if(r.status!==201||x.status!=="received"||typeof x.id!=="string")throw Error("Not received");
 status.textContent="Selection answers received. Reference: "+x.id+". Written comments were not sent; copy them into your invitation reply.";
 }catch{status.textContent="Feedback not received. Copy your prepared response and reply to your original invitation.";sendFeedback.disabled=false;}
});
form.addEventListener("input",()=>{sendFeedback.disabled=false;response.hidden=true;});
/* Progressive, bounded cinematic motion. No third-party JS or video requests. */
const stage=document.querySelector("#cinema-stage"),motionToggle=document.querySelector("#motion-toggle"),reduced=matchMedia("(prefers-reduced-motion: reduce)"),fine=matchMedia("(pointer: fine)");
if(stage&&motionToggle){let paused=reduced.matches,raf=0,coords=[0,0],visible=true,scrollObserver;
 const paint=()=>{raf=0;stage.style.setProperty("--pointer-x",coords[0]+"px");stage.style.setProperty("--pointer-y",coords[1]+"px");};
 const reset=()=>{coords=[0,0];if(raf)cancelAnimationFrame(raf);paint();};
 const apply=()=>{stage.classList.toggle("motion-paused",paused||reduced.matches);motionToggle.setAttribute("aria-pressed",String(paused||reduced.matches));motionToggle.textContent=paused?"Resume motion":"Pause motion";if(paused||reduced.matches){reset();document.querySelectorAll(".motion-enter").forEach(el=>el.classList.remove("motion-enter"));}};
 motionToggle.addEventListener("click",()=>{paused=!paused;apply();});reduced.addEventListener?.("change",apply);apply();
 stage.addEventListener("pointermove",e=>{if(paused||reduced.matches||!fine.matches||!visible)return;const r=stage.getBoundingClientRect();coords=[Math.max(-8,Math.min(8,(e.clientX-r.left-r.width/2)/r.width*16)),Math.max(-6,Math.min(6,(e.clientY-r.top-r.height/2)/r.height*12))];if(!raf)raf=requestAnimationFrame(paint);},{passive:true});
 stage.addEventListener("pointerleave",reset);
 if("IntersectionObserver" in window){const sceneObserver=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(!visible)reset();},{threshold:0});sceneObserver.observe(stage);scrollObserver=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting){if(!paused&&!reduced.matches)e.target.classList.add("motion-enter");scrollObserver.unobserve(e.target);}}},{threshold:.12});document.querySelectorAll(".journey,.product-snapshot,.audience-grid,.progress-grid").forEach(el=>scrollObserver.observe(el));}
}
