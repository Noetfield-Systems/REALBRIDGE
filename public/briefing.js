import {inquiryAttempt} from "./inquiry-attempt.js";
"use strict";
const form=document.querySelector("#feedback-form"),response=document.querySelector("#response"),reply=document.querySelector("#reply"),status=document.querySelector("#form-status");
for(const a of document.querySelectorAll("[data-track]"))a.addEventListener("click",()=>{document.querySelector("#track").value=a.dataset.track;});
const allowed=new Set(["funding","partner","investor","issuer","other"]);
const cohort=new URLSearchParams(location.search).get("audience");
if(allowed.has(cohort))document.querySelector("#track").value=cohort;
form.addEventListener("submit",e=>{e.preventDefault();if(!form.reportValidity())return;const label=document.querySelector("#track").selectedOptions[0].textContent;const fit=document.querySelector("#fit").value,priority=document.querySelector("#priority").value,comment=document.querySelector("#comment").value.trim();reply.value=["REALBRIDGE — Market preview feedback","Perspective: "+label,"Relevance: "+fit,"Priority: "+priority,comment?"Additional feedback: "+comment:"","Preview: "+location.origin+"/briefing.html"].filter(Boolean).join("\n");response.hidden=false;status.textContent="Feedback prepared locally. It has not been transmitted. Copy it and reply to the original invitation.";reply.focus();});
document.querySelector("#copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(reply.value);status.textContent="Copied. Paste into your reply to the original invitation.";}catch{reply.focus();reply.select();status.textContent="Select and copy the prepared message, then reply to your invitation.";}});

const sendFeedback=document.querySelector("#send-feedback");
let feedbackReady=false;
fetch("/api/health",{headers:{"accept":"application/json"}}).then(r=>r.ok?r.json():null).then(x=>{feedbackReady=x?.feedback_ready===true;sendFeedback.hidden=!feedbackReady;}).catch(()=>{});
sendFeedback.addEventListener("click",async()=>{
 if(!feedbackReady||!form.reportValidity())return;
 sendFeedback.disabled=true;
 try{
 const payload={audience:document.querySelector("#track").value,relevance:document.querySelector("#fit").value,priority:document.querySelector("#priority").value};
 const r=await fetch("/api/feedback",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(attempt.prepare(payload))});
 const x=await r.json();
 if(r.status!==201||x.status!=="received"||typeof x.id!=="string")throw Error("Not received");
 status.textContent="Selection answers received. Reference: "+x.id+". Written comments were not sent; copy them into your invitation reply.";
 }catch{status.textContent="Feedback not received. Copy your prepared response and reply to your original invitation.";sendFeedback.disabled=false;}
});
form.addEventListener("input",()=>{sendFeedback.disabled=false;response.hidden=true;});

/* Maintain the existing Cloudflare feedback route; the Vercel inquiry adapter is separate from the investment runtime. */
for(const img of document.querySelectorAll(".photo-frame img")){const fallback=()=>{img.hidden=true;img.closest(".photo-frame").classList.add("photo-unavailable");if(img.classList.contains("hero-image")){const caption=document.querySelector(".gulf-location span:last-child");if(caption)caption.textContent="REALBRIDGE · Concept illustration";}};img.addEventListener("error",fallback,{once:true});if(img.complete&&img.naturalWidth===0)fallback();}
const inquiry=document.querySelector("#inquiry-form"),inquiryStatus=document.querySelector("#inquiry-status"),inquiryButton=document.querySelector("#inquiry-submit");
for(const a of document.querySelectorAll("[data-inquiry]"))a.addEventListener("click",()=>{document.querySelector("#inquiry-audience").value=a.dataset.inquiry;});
if(allowed.has(cohort))document.querySelector("#inquiry-audience").value=cohort;
let inquiryReady=false;inquiryButton.disabled=true;inquiryStatus.textContent="Checking inquiry availability…";
fetch("/api/p0-inquiry",{headers:{accept:"application/json"},cache:"no-store"}).then(r=>r.ok?r.json():null).then(x=>{inquiryReady=x?.ready===true;inquiryButton.disabled=!inquiryReady;inquiryStatus.textContent=inquiryReady?"Your details will be used to respond to this inquiry.":"Online inquiries are not available here. Please reply to your original invitation.";}).catch(()=>{inquiryStatus.textContent="Online inquiries are not available here. Please reply to your original invitation.";});
const attempt=inquiryAttempt();
inquiry.addEventListener("submit",async e=>{e.preventDefault();if(!inquiryReady||inquiryButton.disabled||!inquiry.reportValidity())return;const payload=Object.fromEntries(new FormData(inquiry));payload.consent=payload.consent==="on";payload.source=allowed.has(cohort)?cohort:"direct";inquiryButton.disabled=true;inquiryStatus.textContent="Sending your request…";try{const r=await fetch("/api/p0-inquiry",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});const x=await r.json();if(r.status!==201||x.status!=="received"||typeof x.id!=="string")throw Error(x.error||"Not received");inquiry.reset();attempt.clear();inquiryStatus.textContent="Your request has been received. Reference: "+x.id+". Thank you."; }catch(e){inquiryStatus.textContent="Your request was not confirmed. Please retry or reply to your invitation."; }finally{inquiryButton.disabled=false;}});
