// Passes one thing to the demo: the tag on the link, or the name of the site that sent you. Nothing is stored here.
(()=>{const own=location.hostname,tag=(new URLSearchParams(location.search).get("from")||"").toLowerCase().replace(/[^a-z0-9.-]/g,"").slice(0,40);let ref="";try{ref=new URL(document.referrer).hostname.replace(/^www\./,"")}catch(e){}
const to="https://se-door.taila0c073.ts.net/?from="+(tag||(ref&&ref!==own?ref:ref?"matchburnlux":"direct"));document.getElementById("go").href=to;setTimeout(()=>location.replace(to),900)})();
