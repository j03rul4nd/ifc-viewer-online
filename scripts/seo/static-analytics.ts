// Shared pieces of the static pages' inline PostHog snippets.
import { BOT_UA_RE } from '../../src/lib/bot-ua'

/** `bot()` for an inline script: the same rule as isBotTraffic in src/lib/analytics.ts. */
export const BOT_JS = `function bot(){return navigator.webdriver===true||!navigator.userAgent||${BOT_UA_RE}.test(navigator.userAgent)}`

/** Where the event happened. Without $host, filtering by site in PostHog hides the event. */
export const PAGE_PROPS_JS = '$current_url:location.origin+location.pathname,$host:location.hostname,$pathname:location.pathname'

/**
 * `track(event, props)` for an inline script that already has `LANG`: posts to
 * PostHog EU with no cookies and no storage, a random id per page view, skipped
 * on opt-out, GPC, DNT, localhost and for bots.
 */
export const trackerJs = (surface: string): string => `var PH_KEY='phc_mAs9WpD6z8RTQbqR8ZVvqbxhF8QUz59Yz4ZmDRjByXwr',PH_HOST='https://eu.i.posthog.com';
// One id per page view, in memory only (no cookie, no storage): the distinct id
// and PostHog's session id, a UUIDv7 so the events group into one session.
function uuid7(){var h=Date.now().toString(16);while(h.length<12)h='0'+h;var r='';for(var i=0;i<20;i++)r+=Math.floor(Math.random()*16).toString(16);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-7'+r.slice(0,3)+'-'+'89ab'[Math.floor(Math.random()*4)]+r.slice(3,6)+'-'+r.slice(6,18)}
var visit=uuid7();
var LOCAL=/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|0\\.0\\.0\\.0|.*\\.localhost|.*\\.local)$/i;
function optedOut(){try{var s=localStorage.getItem('ifc-analytics-optout:v1');if(s==='1')return true;if(s==='0')return false}catch(e){}
  if(navigator.globalPrivacyControl===true)return true;var d=navigator.doNotTrack||window.doNotTrack;return d==='1'||d==='yes'}
function local(){if(LOCAL.test(location.hostname))return true;try{return!!document.referrer&&LOCAL.test(new URL(document.referrer).hostname)}catch(e){return false}}
${BOT_JS}
function ref(){try{return document.referrer?new URL(document.referrer).origin:'$direct'}catch(e){return'$direct'}}
function track(n,p){if(optedOut()||local()||bot())return;var q={${PAGE_PROPS_JS},$referrer:ref(),$process_person_profile:false,$session_id:visit,visit_id:visit,surface:'${surface}',lang:LANG};
  for(var k in p||{})q[k]=p[k];try{fetch(PH_HOST+'/i/v0/e/',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:PH_KEY,event:n,distinct_id:visit,properties:q})}).catch(function(){})}catch(e){}}`
