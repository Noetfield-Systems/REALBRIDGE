"use strict";
const form=document.querySelector("#feedback-form"),response=document.querySelector("#response"),reply=document.querySelector("#reply"),status=document.querySelector("#form-status");
for(const a of document.querySelectorAll("[data-track]"))a.addEventListener("click",()=>{document.querySelector("#track").value=a.dataset.track;});
const allowed=new Set(["funding","partner","investor","issuer","other"]);
const cohort=new URLSearchParams(location.search).get("audience");
if(allowed.has(cohort))document.querySelector("#track").value=cohort;
form.addEventListener("submit",e=>{e.preventDefault();if(!form.reportValidity())return;const label=document.querySelector("#track").selectedOptions[0].textContent;const fit=document.querySelector("#fit").value,priority=document.querySelector("#priority").value,comment=document.querySelector("#comment").value.trim();reply.value=["REALBRIDGE — Market preview feedback","Perspective: "+label,"Relevance: "+fit,"Priority: "+priority,comment?"Additional feedback: "+comment:"","Preview: https://realbridge-showcase.vercel.app/briefing.html"].filter(Boolean).join("\n");response.hidden=false;status.textContent="Feedback prepared locally. It has not been transmitted. Copy it and reply to the original invitation.";reply.focus();});
document.querySelector("#copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(reply.value);status.textContent="Copied. Paste into your reply to the original invitation.";}catch{reply.focus();reply.select();status.textContent="Select and copy the prepared message, then reply to your invitation.";}});


/* Photos are illustrative, never evidence of a listed issuer. */
for(const img of document.querySelectorAll(".photo-frame img")){const fallback=()=>{img.hidden=true;img.closest(".photo-frame").classList.add("photo-unavailable");};img.addEventListener("error",fallback,{once:true});if(img.complete&&img.naturalWidth===0)fallback();}
