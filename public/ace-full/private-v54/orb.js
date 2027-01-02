'use strict';
// Actual ACE entrance: neutral welcome; home results stay hidden until requested.
const $=id=>document.getElementById(id),frame=$('aceFrame'),welcome=$('welcome'),workspace=$('workspace'),results=$('results'),status=$('orbStatus'),orb=$('chatOrb');
const welcomeOrb=$('welcomeOrb'),tap=$('tapHere'),welcomeKey=document.body.dataset.ownerGoogleVoice==='1'?'ace-welcome-seen-wavenet-j-v1':'ace-welcome-seen-public-v1';
const ownerQa=document.body.dataset.ownerQa==='1';
const betaQa=document.body.dataset.betaQa==='1',productionLive=document.body.dataset.productionLive==='1',testerQa=ownerQa||betaQa||productionLive;
const ownerGoogleVoice=testerQa&&document.body.dataset.ownerGoogleVoice==='1';
const WELCOME_AUDIO=ownerGoogleVoice?'/ask-ace/full/api/voice':'/ace-full/ace-full-welcome-v51-cache.mp3';
const WELCOME_FALLBACK='Hi, I’m ACE with Ay Dee Tee Realty Arizona. Ask me anything about real estate. Looking to buy? You can search for homes here. Thinking of selling? We can help you understand your home’s value. Or just ask your real estate question, and I’ll do my best to answer.';
let publicMode=productionLive?'chat':'voice';
let pending=null,observer=null,attempt=0,greetingPlayed=false,greetingActive=false,greetingEpoch=0,greetingAudio=null,greetingWatch=null,frameReady=true,welcomePlayedThisPage=false;
try{greetingPlayed=localStorage.getItem(welcomeKey)==='1'}catch{}
function rememberWelcome(){greetingPlayed=true;try{localStorage.setItem(welcomeKey,'1')}catch{}}
function sendEvent(type,data={}){frame.contentWindow.postMessage({type,...data},location.origin)}
function stopGreeting(){if(!greetingActive)return;greetingActive=false;greetingEpoch++;clearTimeout(greetingWatch);greetingWatch=null;if(greetingAudio){const a=greetingAudio;greetingAudio=null;a.onended=a.onerror=a.onplaying=a.onwaiting=a.onpause=a.onstalled=a.ontimeupdate=null;a.pause();}if(window.speechSynthesis)speechSynthesis.cancel();welcomeOrb.dataset.state='ready';tap.textContent='Tap here to talk to ACE';sendEvent('ace-widget-greeting-end')}
let firstTurnStaged=false,firstTurnObserver=null,firstTurnMirror=false,firstTurnManual=false;
function mobileFirstTurn(){return testerQa&&window.matchMedia?.('(max-width:720px)').matches===true&&!welcome.hidden;}
function syncFirstQuestion(text){if(firstTurnStaged&&firstTurnMirror&&!firstTurnManual&&!faqOpen&&!welcome.hidden&&typeof text==='string'&&text.length<=2000){const input=$('firstQuestion');input.value=text;input.scrollLeft=input.scrollWidth;}}
function clearFirstTurnStage(){firstTurnStaged=false;firstTurnMirror=false;firstTurnManual=false;firstTurnObserver?.disconnect();firstTurnObserver=null;workspace.removeAttribute('style');workspace.removeAttribute('aria-hidden');}
function stageFirstTurn(){
 if(firstTurnStaged)return;firstTurnStaged=true;
 // Keep the existing, same-origin conversation iframe attached and rendered,
 // without taking the visitor away from the welcome face or focusing offscreen.
 workspace.hidden=false;workspace.setAttribute('style','position:fixed;left:-200vw;top:0;width:100vw;opacity:0;pointer-events:none;');workspace.setAttribute('aria-hidden','true');
}
function showChat(smooth=false){
 window.ADTTracking?.track('ace_started');
 const from=smooth?welcomeOrb.getBoundingClientRect?.():null;
 const state=welcomeOrb.dataset.state;
 if(firstTurnStaged)clearFirstTurnStage();
 welcome.hidden=true;workspace.hidden=false;$('reset').hidden=false;document.body.classList.add('active');
 if(!smooth)return;
 orb.dataset.state=state;
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const to=orb.getBoundingClientRect?.();
 if(from&&to&&from.width>0&&to.width>0&&orb.animate){
  const x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2,scale=from.width/to.width;
  if([x,y,scale].every(Number.isFinite))orb.animate([{transform:'translate('+x+'px,'+y+'px) scale('+scale+')',opacity:0.9},{transform:'translate(0,0) scale(1)',opacity:1}],{duration:340,easing:'cubic-bezier(.22,.78,.22,1)'});
 }
 workspace.animate?.([{opacity:.28},{opacity:1}],{duration:280,easing:'ease-out'});
}
function firstAnswerReady(){
 if(!firstTurnStaged||!frameReady||faqOpen)return false;
 let rows;try{rows=frame.contentDocument?.getElementById('conversation')?.querySelectorAll?.('.message')}catch{return false;}
 let visitor=false;
 for(const row of rows||[]){if(row.classList.contains('you'))visitor=true;else if(visitor&&row.querySelector('.bubble > p')?.textContent?.trim()){showChat(true);return true;}}
 return false;
}
function observeFirstAnswer(doc){
 if(!firstTurnStaged)return;
 firstTurnObserver?.disconnect();const convo=doc?.getElementById('conversation');if(!convo)return;
 firstTurnObserver=new MutationObserver(firstAnswerReady);firstTurnObserver.observe(convo,{subtree:true,childList:true,characterData:true});firstAnswerReady();
}
function selectPublicMode(mode,notify=true){
 if(!productionLive)return;
 publicMode=mode==='voice'?'voice':'chat';
 if(notify)sendEvent('ace-widget-mode',{mode:publicMode});
 if(publicMode==='chat'){stopGreeting();stopPublicFaqVoice();orb.dataset.state='ready';status.textContent='Chat mode · silent';}
}
function enterSilentChat(){
 if(!productionLive)return;
 const draft=$('firstQuestion').value.trim();
 selectPublicMode('chat');if(pending?.voice||pending?.preset)pending=null;
 showChat();attempt=0;pending={chatOnly:true,draft};forward();
}
function begin(prompt='',voice=false,preset=false){
 if(productionLive&&voice)selectPublicMode('voice');
 rememberWelcome();stopGreeting();
 if(mobileFirstTurn()){if(!voice&&firstTurnStaged){const ctl=frame.contentDocument?.getElementById('handsFree');if(ctl?.getAttribute?.('aria-pressed')==='true')ctl.click();}stageFirstTurn();firstTurnMirror=voice;firstTurnManual=false;if(!voice&&prompt)$('firstQuestion').value=prompt;welcomeOrb.dataset.state=voice?'ready':'thinking';tap.textContent=voice?'Opening microphone…':'Thinking…';observeFirstAnswer(frame.contentDocument);}
 else showChat();
 if(testerQa){attempt=0;if(voice)status.textContent='Opening microphone…';}
 pending={prompt,voice,preset};forward()
}
function greetAndTalk(){
 if(productionLive)selectPublicMode('voice');
 if(firstTurnStaged){if(pending?.preset)return;if(pending?.voice){pending=null;welcomeOrb.dataset.state='ready';tap.textContent='Tap here to talk to ACE';return;}const ctl=frame.contentDocument?.getElementById('handsFree');if(ctl)ctl.click();else begin('',true);return;}
 if(greetingActive){stopGreeting();begin('',true);return}
 if(greetingPlayed&&(!ownerGoogleVoice||welcomePlayedThisPage)){begin('',true);return}
 const returning=ownerGoogleVoice&&greetingPlayed;welcomePlayedThisPage=true;rememberWelcome();greetingActive=true;const epoch=++greetingEpoch;sendEvent('ace-widget-greeting-start');
 let fallbackStarted=false,lastStage=null;
 const current=()=>greetingActive&&epoch===greetingEpoch;
 const stage=(playing)=>{if(!current()||lastStage===playing)return;lastStage=playing;welcomeOrb.dataset.state=playing?'speaking':'thinking';tap.textContent=playing?'ACE is speaking… Tap to skip':'Getting voice ready… Tap to skip';sendEvent(playing?'ace-widget-greeting-playing':'ace-widget-greeting-buffering');};
 stage(false);
 const finish=()=>{if(current()){stopGreeting();begin('',true)}};
 const watch=(fn,ms)=>{clearTimeout(greetingWatch);greetingWatch=setTimeout(()=>{if(current())fn()},ms);};
 const fallback=()=>{
  if(!current()||fallbackStarted)return;fallbackStarted=true;
  if(greetingAudio){const a=greetingAudio;greetingAudio=null;a.onended=a.onerror=a.onplaying=a.onwaiting=a.onpause=a.onstalled=a.ontimeupdate=null;a.pause();}
  stage(false);
  if(ownerGoogleVoice||!window.speechSynthesis){finish();return}
  try{const u=new SpeechSynthesisUtterance(WELCOME_FALLBACK);u.lang='en-US';u.onstart=()=>{if(!current())return;stage(true);watch(finish,32000);};u.onpause=()=>{if(current()){stage(false);watch(finish,10000);}};u.onresume=u.onstart;u.onend=u.onerror=finish;watch(finish,10000);speechSynthesis.speak(u);}catch{finish()}
 };
 // The original cached intro is only loaded on visitor tap; no additional provider call.
 try{
  const a=new Audio(WELCOME_AUDIO+(returning?'?welcome=returning':''));greetingAudio=a;a.preload='auto';
  const valid=()=>current()&&greetingAudio===a;let lastPosition=0;
  a.onended=()=>{if(valid())finish()};a.onerror=()=>{if(valid())fallback()};
  a.onplaying=()=>{if(valid()){stage(true);watch(fallback,10000);}};
  a.onwaiting=a.onstalled=a.onpause=()=>{if(valid()&&!a.ended){stage(false);watch(fallback,10000);}};
  a.ontimeupdate=()=>{if(!valid())return;if(a.ended){finish();return;}if(!a.paused&&Number.isFinite(a.currentTime)&&a.currentTime>lastPosition+0.05){lastPosition=a.currentTime;stage(true);watch(fallback,10000);}};
  watch(fallback,10000);
  Promise.resolve(a.play()).catch(()=>{if(valid())fallback()});
 }catch{fallback()}
}
const ACEAI_FAQ_LINKS=[{"id":"what","question":"What is AceAI?","answer":"I’m AceAI, your AI-powered real estate concierge provided by ADT Realty Arizona. ACE stands for Ask, Connect, Explore. I’m here to answer questions and help you explore your options without obligation."},{"id":"person","question":"Is AceAI a real person?","answer":"No, I’m artificial intelligence, not a real person or a licensed real estate agent. I’m a tool ADT Realty provides to help you get real estate information."},{"id":"capabilities","question":"What can AceAI do?","answer":"I can help you search for homes and find a starting estimate of your home’s value. I can answer questions about buying, selling or financing, and help you prepare a showing or market analysis request. During this preview, requests are not sent. Think of me as your first stop for real estate information. When you’re ready, you can connect with a real ADT Realty agent."},{"id":"mistakes","question":"Can AceAI make mistakes?","answer":"Yes. I can misunderstand you or give information that is incomplete or inaccurate. Please verify important details with a qualified professional. If something doesn’t sound right, tell me and I’ll do my best to regroup."},{"id":"realtor","question":"Can AceAI replace my Realtor?","answer":"No. I can help you get informed, but I’m not a substitute for a licensed real estate professional. Your agent can provide personalized guidance, representation, negotiation and help throughout a transaction. My job is to help you explore, not replace your agent."},{"id":"limits","question":"What can AceAI not do?","answer":"I can provide general information and estimates, but I can’t give legal advice, approve a loan, guarantee a home’s value, negotiate on your behalf, or confirm an appointment. A licensed agent, lender, appraiser or attorney can help with those matters."},{"id":"showing","question":"Does AceAI confirm my showing appointment?","answer":"No. I can help you prepare a showing request. During this preview, no request is sent and no appointment is booked. Outside the preview, an agent must check availability and confirm the appointment with you."},{"id":"agent","question":"When do I need to talk to an agent?","answer":"You can explore here and ask questions at your own pace. When you’re ready for personalized guidance or to take the next step, a real ADT Realty agent can help. Real estate information without obligation."}];
if(productionLive){ACEAI_FAQ_LINKS.find(x=>x.id==='capabilities').answer="I can help you search for homes and find a starting estimate of your home’s value. I can answer questions about buying, selling or financing, and help you submit a showing, market analysis, or agent contact request when you choose. Think of me as your first stop for real estate information. When you’re ready, I can connect you with a real ADT Realty agent.";ACEAI_FAQ_LINKS.find(x=>x.id==='showing').answer="No. I can help you prepare and submit a showing request after you review it. An ADT Realty agent must check availability and confirm the appointment with you. A request is not a confirmed appointment.";}
let faqDialog=null,faqAnswer=null,faqStatus=null,faqButtons=[],faqOpen=false,faqSelected='';
let faqAudio=null,faqUtterance=null,faqEpoch=0,faqTimer=null,faqRetry=null,faqListen=null;
function stopPublicFaqVoice(){
 ++faqEpoch;clearTimeout(faqTimer);faqTimer=null;
 if(faqAudio){const a=faqAudio;faqAudio=null;a.onended=a.onerror=a.onplaying=a.onwaiting=a.onstalled=null;try{a.pause()}catch{}}
 if(faqUtterance){faqUtterance=null;try{window.speechSynthesis?.cancel()}catch{}}
 if(faqRetry)faqRetry.hidden=true;
 if(faqListen)faqListen.hidden=true;
}
function playPublicFaq(item,deviceOnly=false){
 stopPublicFaqVoice();const epoch=faqEpoch;const current=()=>faqOpen&&faqSelected===item.id&&epoch===faqEpoch;
 let fallbackStarted=false;
 const label=(v)=>{if(current()&&faqStatus)faqStatus.textContent=v;};
 const retry=()=>{if(!current())return;label('Voice unavailable. You can read the answer or tap to try the device voice.');if(faqRetry)faqRetry.hidden=false;};
 const timeout=(fn,ms)=>{clearTimeout(faqTimer);faqTimer=setTimeout(()=>{if(current())fn()},ms)};
 const fallback=()=>{if(!current()||fallbackStarted)return;fallbackStarted=true;clearTimeout(faqTimer);
  if(faqAudio){const a=faqAudio;faqAudio=null;a.onended=a.onerror=a.onplaying=a.onwaiting=a.onstalled=null;try{a.pause()}catch{}}
  if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined'){retry();return;}
  try{const u=new SpeechSynthesisUtterance(item.answer.replace(/\bAceAI\b/g,'Ace AI').replace(/\bADT\b/g,'A D T'));faqUtterance=u;u.lang='en-US';
   const valid=()=>current()&&faqUtterance===u;
   const v=(speechSynthesis.getVoices?.()||[]).find(v=>v.localService===true&&v.lang?.toLowerCase().startsWith('en-us'));if(v)u.voice=v;
   u.onstart=()=>{if(valid()){label('Speaking with your device voice…');timeout(retry,Math.max(25000,item.answer.length*160));}};
   u.onend=()=>{if(valid()){faqUtterance=null;clearTimeout(faqTimer);label(publicMode==='chat'?'Chat mode · silent':'Ready to help');if(publicMode==='chat'&&faqListen)faqListen.hidden=false;}};
   u.onerror=()=>{if(valid()){faqUtterance=null;clearTimeout(faqTimer);retry();}};
   label('Opening your device voice…');timeout(retry,6000);speechSynthesis.speak(u);
  }catch{retry();}
 };
 if(deviceOnly){fallback();return;}
 // A direct top-level audio play begins during the visitor's actual tap.
 // Fixed public Q&A never needs the private chat's session or microphone.
 label('Getting voice ready…');
 try{const a=new Audio('/ask-ace/full/api/voice?faq='+encodeURIComponent(item.id));faqAudio=a;a.preload='auto';const valid=()=>current()&&faqAudio===a;
  a.onplaying=()=>{if(valid()){label('Speaking…');timeout(fallback,Math.max(25000,item.answer.length*160));}};
  a.onwaiting=a.onstalled=()=>{if(valid()){label('Getting voice ready…');timeout(fallback,12000);}};
  a.onended=()=>{if(valid()){faqAudio=null;clearTimeout(faqTimer);label(publicMode==='chat'?'Chat mode · silent':'Ready to help');if(publicMode==='chat'&&faqListen)faqListen.hidden=false;}};
  a.onerror=()=>{if(valid())fallback()};
  timeout(fallback,12000);Promise.resolve(a.play()).catch(()=>{if(valid())fallback()});
 }catch{fallback();}
}
function closeFaq(){
 if(!faqOpen)return;if(productionLive)stopPublicFaqVoice();faqOpen=false;faqSelected='';if(pending?.faqId)pending=null;
 sendEvent('ace-widget-faq-close');if(faqDialog?.open)faqDialog.close();else faqDialog?.removeAttribute?.('open');
 if(firstTurnStaged)firstAnswerReady();
}
function openFaq(){
 if(!testerQa)return;
 if(!faqOpen){window.ADTTracking?.track('faq_opened');faqOpen=true;faqSelected='';if(pending?.voice)pending=null;stopGreeting();sendEvent('ace-widget-faq-open');
  if(faqAnswer)faqAnswer.textContent='Choose any question. You can listen to AceAI and read the answer here.';
  if(faqStatus)faqStatus.textContent='Select a question';
  for(const b of faqButtons)b.setAttribute('aria-pressed','false');
  if(faqDialog)try{faqDialog.showModal()}catch{faqDialog.setAttribute('open','');}
 }
}
function beginFaq(id){
 const item=ACEAI_FAQ_LINKS.find(q=>q.id===id);if(!testerQa||!item)return;
 openFaq();faqSelected=id;if(faqAnswer)faqAnswer.textContent=item.answer;if(faqStatus)faqStatus.textContent='Getting voice ready…';
 for(const b of faqButtons)b.setAttribute('aria-pressed',b.dataset.faqId===id?'true':'false');
 if(productionLive){if(publicMode==='voice'){playPublicFaq(item);}else{stopPublicFaqVoice();if(faqStatus)faqStatus.textContent='Chat mode · silent';if(faqListen)faqListen.hidden=false;}return;}attempt=0;pending={faqId:id};forward();
}
function installFaqDialog(){
 if(!testerQa||!document.createElement||!document.body.append)return;
 const d=document.createElement('dialog');faqDialog=d;d.className='aceai-faq-dialog';
 d.setAttribute('aria-label','Get to know AceAI');d.style.cssText='width:min(94vw,580px);max-height:88dvh;overflow:auto;box-sizing:border-box;border:1px solid #81a8dc;border-radius:18px;padding:18px;background:#081c3a;color:white;box-shadow:0 20px 60px #0008;';
 const header=document.createElement('div');header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px;';const title=document.createElement('h2');title.textContent='Get to know AceAI';title.style.cssText='font-size:20px;margin:0;';
 const close=document.createElement('button');close.type='button';close.textContent='Back';close.style.cssText='border:1px solid #80a6d8;border-radius:9px;background:#163865;color:white;padding:8px 14px;font:inherit;cursor:pointer;';close.onclick=closeFaq;header.append(title,close);
 const intro=document.createElement('p');intro.textContent=productionLive?'Real estate information without obligation. Tap a question to read the answer, or listen when you choose.':'Real estate information without obligation. Tap a question to hear AceAI answer.';intro.style.cssText='font-size:14px;line-height:1.5;color:#d3e3ff;margin:10px 0;';
 const list=document.createElement('div');list.style.cssText='display:grid;gap:6px;';
 const answer=document.createElement('div');faqAnswer=answer;answer.setAttribute('aria-live','polite');answer.style.cssText='margin:10px 0;padding:14px;border-radius:10px;background:#15325a;color:white;font-size:15px;line-height:1.55;';
 const statusLine=document.createElement('p');faqStatus=statusLine;statusLine.setAttribute('aria-live','polite');statusLine.style.cssText='font-size:12px;color:#adc9f2;margin:5px 0 10px;';
 for(const row of ACEAI_FAQ_LINKS){const b=document.createElement('button');b.type='button';b.textContent=row.question;b.dataset.faqId=row.id;b.setAttribute('aria-pressed','false');b.style.cssText='text-align:left;background:#102e5d;color:white;border:1px solid #4978b7;border-radius:8px;padding:11px 12px;font:inherit;font-size:14px;cursor:pointer;';b.onclick=()=>beginFaq(row.id);faqButtons.push(b);list.append(b);}
 const retry=document.createElement('button');faqRetry=retry;retry.type='button';retry.hidden=true;retry.textContent='Play with device voice';retry.style.cssText='margin:0 0 10px;padding:9px 12px;color:white;background:#163865;border:1px solid #80a6d8;border-radius:9px;font:inherit;';retry.onclick=()=>{const item=ACEAI_FAQ_LINKS.find(q=>q.id===faqSelected);if(item)playPublicFaq(item,true);};
 const listen=document.createElement('button');faqListen=listen;listen.type='button';listen.hidden=true;listen.textContent='Listen to this answer';listen.style.cssText='margin:0 0 10px;padding:9px 12px;color:white;background:#163865;border:1px solid #80a6d8;border-radius:9px;font:inherit;';listen.onclick=()=>{const item=ACEAI_FAQ_LINKS.find(q=>q.id===faqSelected);if(item)playPublicFaq(item);};
 d.append(header,intro,answer,statusLine,listen,retry,list);d.addEventListener('cancel',e=>{e.preventDefault();closeFaq()});d.addEventListener('close',closeFaq);document.body.append(d);
}
function addFaqPanel(root,anchor=null){
 if(!testerQa||!root||!document.createElement||!root.append)return;
 const b=document.createElement('button');b.type='button';b.textContent='Get to know AceAI · Q&A';b.style.cssText='max-width:100%;margin:8px auto;padding:10px 16px;border:1px solid #6b91ca;border-radius:10px;background:#081c3a;color:white;font:inherit;font-size:14px;font-weight:700;cursor:pointer;';b.onclick=openFaq;
 if(anchor?.after)anchor.after(b);else root.append(b);
}
if(testerQa&&document.createElement){installFaqDialog();addFaqPanel(welcome,$('askForm'));addFaqPanel(workspace.querySelector?.('.aside'));}
function forward(){
 if(!pending)return;let doc;try{doc=frame.contentDocument}catch{return}
 if(testerQa&&!frameReady||!doc||!doc.getElementById('composer')||doc.getElementById('aiBadge')?.textContent.includes('Checking')){if(++attempt<65)setTimeout(forward,120);return}
 const p=pending;pending=null;attempt=0;
 if(p.faqId){if(faqOpen){sendEvent('ace-widget-faq-open');sendEvent('ace-widget-faq',{id:p.faqId});}return;}
 if(p.chatOnly){sendEvent('ace-widget-mode',{mode:'chat'});const input=doc.getElementById('prompt');if(p.draft&&!input.value)input.value=p.draft;input.focus();return;}
 if(p.voice){sendEvent('ace-widget-start-voice',{skipGreeting:true});return}
 if(p.preset&&testerQa){sendEvent('ace-widget-preset',{prompt:p.prompt,mode:productionLive?publicMode:'voice'});return;}
 if(productionLive&&publicMode==='chat')sendEvent('ace-widget-mode',{mode:'chat'});
 const input=doc.getElementById('prompt');input.value=p.prompt;doc.getElementById('composer').requestSubmit();if(!firstTurnStaged)input.focus();
}
const ownerVoiceStatus=(text)=>{
 if(/^(?:ACE is )?(?:preparing|buffering)/i.test(text))return ["thinking","Getting voice ready…"];
 if(/^(?:ACE is )?thinking/i.test(text))return ["thinking","Thinking…"];
 if(/^(?:ACE is )?(?:speaking|welcoming)/i.test(text))return ["speaking","Speaking…"];
 if(/^Listening(?: now|\u2026|\.{3})/i.test(text))return ["listening","Listening…"];
 if(/^(?:Starting|Opening) microphone/i.test(text)||/^Still listening/i.test(text))return ["ready","Opening microphone…"];
 if(/(?:private voice test limit is reached|voice limit is reached|voice test limit reached)/i.test(text))return ["ready",productionLive?"Voice limit reached — type instead.":"Voice test limit reached — type instead."];
 if(/chat mode|silent chat/i.test(text))return ["ready","Chat mode · silent"];
 if(/voice capacity is temporarily busy/i.test(text))return ["ready","Voice temporarily busy — type or retry later."];
 if(/voice access unavailable/i.test(text))return ["ready","Voice access unavailable — type instead."];
 if(/voice service unavailable/i.test(text))return ["ready","Voice service unavailable — tap to retry or type."];
 if(/voice playback blocked/i.test(text))return ["ready","Browser blocked audio — tap to retry or type."];
 if(/(?:ACE voice is (?:temporarily )?unavailable|voice playback unavailable|voice test limit)/i.test(text))return ["ready","Voice unavailable — type or tap to retry."];
 if(/no speech (?:received|detected)/i.test(text))return ["ready","I didn’t hear words — tap to retry or type."];
 if(/(?:microphone permission is blocked|microphone could not start|no microphone|voice paused|voice recognition interrupted|not supported|does not support dictation)/i.test(text))return ["ready",/blocked|not supported|does not support/i.test(text)?"Voice unavailable — type instead.":"Voice paused — tap the orb to retry or type."];
 return ["ready","Ready to help"];
};
function monitor(){
 observer?.disconnect();const doc=frame.contentDocument,el=doc?.getElementById('voiceStatus');if(!el)return;frameReady=true;
 const update=()=>{const text=el.textContent||'';if(testerQa){const [st,label]=ownerVoiceStatus(text);orb.dataset.state=st;status.textContent=productionLive&&publicMode==='chat'&&st==='ready'?'Chat mode · silent':label;if(!productionLive&&faqOpen&&faqSelected&&faqStatus)faqStatus.textContent=label;if(firstTurnStaged){welcomeOrb.dataset.state=st;tap.textContent=st==='ready'&&label==='Ready to help'?'Tap here to talk to ACE':label;const draft=doc.getElementById('prompt')?.value;if(st==='listening'&&draft)syncFirstQuestion(draft);firstAnswerReady();}$('chatVoice').setAttribute?.('aria-label',st==='speaking'||/^ACE is (?:preparing|buffering)/i.test(text)?'Interrupt ACE':'Start or stop ACE voice');return;}const st=/thinking|preparing/i.test(text)?'thinking':/listening|microphone/i.test(text)&&!/blocked|paused/i.test(text)?'listening':/speaking|welcoming/i.test(text)?'speaking':'ready';orb.dataset.state=st;status.textContent=st==='thinking'?'Thinking…':st==='listening'?'Listening…':st==='speaking'?'Speaking…':'Ready to help'};
 observer=new MutationObserver(update);observer.observe(el,{subtree:true,childList:true,characterData:true});observeFirstAnswer(doc);update();forward();
}
frame.addEventListener('load',monitor);$('firstQuestion').addEventListener('input',()=>{if(firstTurnStaged)firstTurnManual=true;});$('askForm').addEventListener('submit',e=>{e.preventDefault();const t=$('firstQuestion').value.trim();if(t)begin(t)});
$('orbVoice').onclick=greetAndTalk;$('startVoice').onclick=greetAndTalk;$('chatVoice').onclick=()=>frame.contentDocument?.getElementById('handsFree')?.click();
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>begin(b.dataset.prompt,false,true));
if(productionLive){const t=$('publicTalkChoice'),c=$('publicChatChoice');if(t)t.onclick=greetAndTalk;if(c)c.onclick=enterSilentChat;}
function reset(){if(productionLive)selectPublicMode('chat');if(faqOpen)closeFaq();if(firstTurnStaged)clearFirstTurnStage();if(testerQa&&$('aceCopyReview')?.open)$('aceCopyReview').close();++ownerShowingFillSequence;ownerShowingSelection=null;ownerShowingFormKey='';ownerShowingNear=null;$('mobileExpandChat').checked=false;workspace.classList.remove('copy-review');workspace.classList.remove('contact-chat');stopGreeting();pending=null;if(testerQa){attempt=0;frameReady=false;observer?.disconnect();}sendEvent('ace-widget-close');frame.src='/ask-ace/full/chat?widget=1&session='+Date.now();$('homesFrame').removeAttribute('src');results.hidden=true;workspace.classList.remove('has-results');document.body.classList.remove('results-active');workspace.hidden=true;welcome.hidden=false;$('reset').hidden=true;document.body.classList.remove('active');$('firstQuestion').value='';window.scrollTo({top:0,behavior:'instant'})}
$('reset').onclick=$('returnWelcome').onclick=reset;
// In private tests, keep transcript review and clipboard activation in the
// top-level page, not inside the embedded conversation. No network transfer.
function openAceCopyReview(){
 if(!testerQa)return;
 const el=$('aceCopyReview'),field=$('aceCopyText'),status=$('aceCopyStatus');
 const doc=frame.contentDocument,conversation=doc?.getElementById('conversation');
 if(!el||!field||!conversation){$('orbStatus').textContent='Chat is still loading. Please try Copy chat again.';return;}
 const lines=[...conversation.querySelectorAll('.message')].map(row=>{const body=row.querySelector('.bubble > p');return body?(row.classList.contains('you')?'You: ':'ACE: ')+body.textContent.trim():'';}).filter(Boolean);
 field.value=['Ask ACE conversation (visible replies only).',...lines].join('\n\n');
 status.textContent=lines.length?'Review the current '+lines.length+' messages before sharing.':'No conversation messages yet.';
 el.showModal();
}
if(testerQa){
 $('aceCopyClose').onclick=()=>$('aceCopyReview').close();
 $('aceCopyReview').addEventListener('close',()=>{$('aceCopyText').value='';$('aceCopyStatus').textContent='';});
 $('aceCopySelect').onclick=()=>{const field=$('aceCopyText');field.focus();field.select();$('aceCopyStatus').textContent='Text selected. Use your device’s Copy action, or download the transcript.';};
 $('aceCopyNow').onclick=async()=>{
  const field=$('aceCopyText'),status=$('aceCopyStatus'),snapshot=field.value;
  if(!snapshot)return;
  let written=false,verified=false;
  try{await navigator.clipboard.writeText(snapshot);written=true;}catch{field.focus();field.select();try{written=document.execCommand('copy')===true;}catch{}}
  if(written){try{
    // Avoid a permission prompt. Read back only if this browser already grants it.
    const permission=await navigator.permissions?.query?.({name:'clipboard-read'});
    if(permission?.state==='granted')verified=(await navigator.clipboard.readText())===snapshot;
   }catch{}}
  status.textContent=verified?'Copied and verified. Paste the current conversation.':written?'Copy requested. If your phone pastes an older chat, use Download transcript.':'Could not copy. Use Download transcript or Select text.';
 };
 $('aceCopyDownload').onclick=()=>{
  const field=$('aceCopyText'),status=$('aceCopyStatus');if(!field.value)return;
  const blob=new Blob([field.value],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='Ask-ACE-conversation-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  status.textContent='Transcript download requested. You can attach the text file to your message.';
 };
}
$('mobileCopyChat').onclick=()=>{
 const copy=frame.contentDocument?.getElementById('copyTestChat'),dialog=frame.contentDocument?.getElementById('testChatDialog');
 if(!copy||!dialog||copy.hidden){$('orbStatus').textContent='Chat is still loading. Please try Copy chat again.';return;}
 if(testerQa){copy.click();return;}
 $('mobileExpandChat').checked=true;
 workspace.classList.add('copy-review');
 // Run the existing local review dialog, never copy or send transcript automatically.
 dialog.addEventListener('close',()=>{workspace.classList.remove('copy-review');$('mobileCopyChat').focus();},{once:true});
 copy.click();
};
$('mobileExpandChat').addEventListener('change',()=>{
 if(!$('mobileExpandChat').checked){
  const dialog=frame.contentDocument?.getElementById('testChatDialog');
  if(dialog?.open)dialog.close();
  workspace.classList.remove('copy-review');workspace.classList.remove('contact-chat');const compact=document.querySelector?.('.chat-close-text');if(testerQa&&compact)compact.textContent='Compact chat';
 }
});

document.addEventListener('visibilitychange',()=>{if(document.hidden&&greetingActive)stopGreeting();if(document.hidden&&productionLive&&faqOpen){stopPublicFaqVoice();if(faqStatus)faqStatus.textContent='Voice paused. Tap a question to listen again.';}});
// Owner-only comparison of a user-supplied full street address against
// the authorized property-card address field. No listing information is returned.
function normalizeOwnerStreet(raw){
 if(typeof raw!=='string'||raw.length>180)return '';
 const s=raw.split(',')[0].trim().toLowerCase().replace(/\./g,'').replace(/\s+/g,' ');
 if(!/^[a-z0-9#'’ -]+$/.test(s)||!/(?:street|st|drive|dr|road|rd|avenue|ave|lane|ln|court|ct|circle|cir|way|place|pl|trail|trl|boulevard|blvd|terrace|ter|parkway|pkwy)(?:\s+(?:n|s|e|w|north|south|east|west))?(?:\s+(?:unit|apt|#)\s*[a-z0-9-]+)?$/i.test(s))return '';
 const aliases={north:'n',south:'s',east:'e',west:'w',street:'st',drive:'dr',road:'rd',avenue:'ave',lane:'ln',court:'ct',circle:'cir',place:'pl',trail:'trl',boulevard:'blvd',terrace:'ter',parkway:'pkwy',apartment:'unit',apt:'unit'};
 return s.replace(/#\s*/g,'unit ').split(' ').map(x=>aliases[x]||x).join(' ');
}
function authorizedHomesView(uri){return uri.origin===location.origin&&uri.pathname==='/homes'&&uri.searchParams.getAll('embed').length===1&&uri.searchParams.get('embed')==='ace'&&(productionLive?uri.searchParams.getAll('aceContact').length===1&&uri.searchParams.get('aceContact')==='1':uri.searchParams.getAll('qa').length===1&&uri.searchParams.get('qa')==='1');}
function ownerHomesLink(uri){
 if(!authorizedHomesView(uri))return null;
 const ids=uri.searchParams.getAll('listing');
 return ids.length===1&&/^\d{20,32}$/.test(ids[0])?ids[0]:null;
}
function matchesOwnerStreet(address,requested){
 const norm=normalizeOwnerStreet(address);if(!norm||!requested)return false;
 if(/^[1-9]\d{0,7}\s/.test(requested))return norm===requested;
 // Street-only references are permissible only if one displayed card matches
 // exactly, after removing a house number and optional directional prefix.
 const strip=x=>x.replace(/^\d+\s+/,'').replace(/^(?:n|s|e|w)\s+/,'').replace(/\s+(?:n|s|e|w)$/,'');
 return strip(norm)===strip(requested);
}
let ownerShowingLastReference="",ownerShowingFormKey="",ownerShowingNear=null,ownerShowingSelection=null,ownerShowingFillSequence=0;
function ownerShowingPanel(visible){results.hidden=!visible;if(visible){workspace.classList.remove("contact-chat");workspace.classList.add("has-results");document.body.classList.add("results-active");}else{workspace.classList.remove("has-results");document.body.classList.remove("results-active");}}
function cancelOwnerShowing(){++ownerShowingFillSequence;const selected=ownerShowingSelection;ownerShowingSelection=null;ownerShowingFormKey="";ownerShowingNear=null;ownerShowingLastReference="";if(selected?.loading){$("homesFrame").src=selected.source;$("resultTitle").textContent="Homes matching your search";$("resultSummary").textContent="Live ARMLS results on ADT Realty Arizona";ownerShowingPanel(true);}}
function nearOwnerStreet(address,requested){
 const a=normalizeOwnerStreet(address),b=requested;
 if(!a||!b||a===b)return false;
 const aa=a.split(' '),bb=b.split(' ');
 // Only exact house number and exact direction/street type, with a single
 // edit in street spelling. Never guess a different number or unidentified street.
 if(!/^\d+$/.test(aa[0])||aa[0]!==bb[0]||aa.length!==bb.length||aa.at(-1)!==bb.at(-1))return false;
 const dir=/^(?:n|s|e|w)$/;if(dir.test(aa[1])||dir.test(bb[1])){if(aa[1]!==bb[1])return false;}
 const x=aa.slice(dir.test(aa[1])?2:1,-1).join(' '),y=bb.slice(dir.test(bb[1])?2:1,-1).join(' ');
 if(!x||!y||Math.abs(x.length-y.length)>1||Math.min(x.length,y.length)<4)return false;
 let i=0,j=0,errors=0;while(i<x.length&&j<y.length){if(x[i]===y[j]){i++;j++;continue;}if(++errors>1)return false;if(x.length>y.length)i++;else if(y.length>x.length)j++;else{i++;j++;}}return errors+(x.length-i)+(y.length-j)===1;
}
function ownerShowingConfirmNear(nonce){
 if(!ownerQa&&!productionLive||!ownerShowingNear||!Number.isSafeInteger(nonce))return;
 const near=ownerShowingNear;ownerShowingNear=null;ownerShowingOpen(nonce,near);
}

function ownerShowingOpen(nonce,reference){
 if(!ownerQa&&!productionLive||!Number.isSafeInteger(nonce)||nonce<1||nonce>1e9)return;
 if(reference!==undefined&&(typeof reference!=='string'||reference.length>120))return;
 const requested=reference?normalizeOwnerStreet(reference):'';
 ownerShowingNear=null;let nearAddress='',selectedAddress='',status='select';
 if(!results.hidden){
  try{
   const f=$('homesFrame'),u=new URL(f.contentWindow.location.href);
   const one=(key,value)=>u.searchParams.getAll(key).length===1&&u.searchParams.get(key)===value;
   const ids=u.searchParams.getAll('listing');
   let selected=null,returnTo=null;
   if(u.origin===location.origin&&u.pathname==='/ask-ace/showing'&&one('embed','ace')&&ids.length===1&&/^\d{20,32}$/.test(ids[0])){status=!requested||requested===ownerShowingLastReference?'already':'not_found';if(status==='already'){
    ownerShowingFormKey=ids[0];
    if(!ownerShowingSelection){
      let from=new URL(u.searchParams.get('returnTo')||'/homes',location.origin);
      if(from.origin!==location.origin||from.pathname!=='/homes')from=new URL('/homes?embed=ace&qa=1',location.origin);
      ownerShowingSelection={key:ids[0],source:from.pathname+from.search,form:u.pathname+u.search,loading:true,review:false};
      ownerShowingPanel(false);
    }
   }}
   else if(authorizedHomesView(u)){
    // Verify the actual live document is the expected same-origin URL. Read
    // ONLY card address/anchor (or selected detail address), never full DOM.
    const doc=f.contentDocument;
    if(!doc||new URL(doc.URL).href!==u.href)throw Error('unverified frame');
    if(ownerHomesLink(u)){
     const detailAddress=doc.querySelector('article.detail #overview p.address')?.textContent;
     if(!requested||matchesOwnerStreet(detailAddress,requested)){selected=ids[0];returnTo=u.pathname+u.search;selectedAddress=detailAddress||'';}
     else if(nearOwnerStreet(detailAddress,requested)){nearAddress=detailAddress;status='near_match';}
     else status='not_found';
    }else if(ids.length===0&&requested){
     const matches=[],nearMatches=[];
     for(const a of doc.querySelectorAll('article.card > a.propertyLink')){
      const href=a.getAttribute('href'),address=a.querySelector('p')?.textContent;
      if(!href)continue;
      const url=new URL(href,u),key=ownerHomesLink(url);
      if(key&&matchesOwnerStreet(address,requested))matches.push({key,path:url.pathname+url.search,address});
      else if(key&&nearOwnerStreet(address,requested))nearMatches.push(address);
     }
     if(matches.length===1){selected=matches[0].key;returnTo=matches[0].path;selectedAddress=matches[0].address||'';}
     else if(!matches.length&&nearMatches.length===1){nearAddress=nearMatches[0];status='near_match';}
     else status=matches.length>1||nearMatches.length>1?'ambiguous':'not_found';
    }
    if(selected){
     // Select the home but leave the browsing frame alone until the chat
     // has captured every field. No partial form replaces the listing.
     ++ownerShowingFillSequence;
     ownerShowingSelection={key:selected,source:u.pathname+u.search,form:'/ask-ace/showing?listing='+encodeURIComponent(selected)+'&embed=ace&returnTo='+encodeURIComponent(returnTo),loading:false,review:false};
     ownerShowingLastReference=requested;ownerShowingFormKey=selected;status='opened';
    }
   }
  }catch{/* Opaque, navigating, or foreign frame: no selection verified. */}
 }
 if(status==='near_match'&&typeof nearAddress==='string'&&nearAddress.length<=180){ownerShowingNear=normalizeOwnerStreet(nearAddress);sendEvent('ace-widget-owner-showing-result',{nonce,status,address:nearAddress});}else sendEvent('ace-widget-owner-showing-result',{nonce,status,...(selectedAddress&&selectedAddress.length<=180?{address:selectedAddress}:{}),...(productionLive&&status==='opened'&&ownerShowingSelection?.key?{listingKey:ownerShowingSelection.key}:{})});
}
// Owner-only local readback of specific visible, licensed IDX facts.
// No raw MLS record, DOM dump, property ID or fact enters the model or cloud TTS.
const OWNER_READBACK_FIELDS={
 dom:{label:'Days on market',valid:/^(?:\d{1,5}|\d{1,2},\d{3})$/},
 onmarket:{label:'On market date',valid:/^\d{4}-\d{2}-\d{2}$/},
 price:{label:'List price',selector:'article.detail #overview h1.price',valid:/^\$[\d,]{1,14}$/},
 beds:{label:'Bedrooms',quick:'beds',valid:/^\d{1,3}$/},
 baths:{label:'Bathrooms',quick:'baths',valid:/^\d{1,3}(?:\.\d{1,2})?$/},
 sqft:{label:'Living area',quick:'sq ft',valid:/^[\d,]{1,12}(?: sq ft)?$/},
 year:{label:'Year built',valid:/^\d{4}$/},
 pool:{label:'Private pool',valid:/^(?:Yes|No)$/},
 garage:{label:'Garage spaces',valid:/^\d{1,3}(?:\.\d{1,2})?$/},
 hoa:{label:'HOA fee',valid:/^\$[\d,]{1,12}(?:\.\d{1,2})?$/},
 hoafreq:{label:'HOA billing frequency',valid:/^(?:Monthly|Quarterly|Semi-Annually|Semiannually|Annually|Yearly|Weekly)$/i},
 taxes:{label:'Annual property taxes',valid:/^\$[\d,]{1,12}(?:\.\d{1,2})?$/}
};
function ownerVisibleListingFacts(doc,keys){
 const facts=[];
 for(const key of keys){
  const spec=OWNER_READBACK_FIELDS[key];if(!spec)continue;
  let values=[];
  if(spec.selector){const v=doc.querySelector(spec.selector)?.textContent?.trim();if(v)values.push(v);}
  if(spec.quick){for(const row of doc.querySelectorAll('article.detail #overview .quickFact'))if(row.querySelector('span')?.textContent?.trim()===spec.quick){const v=row.querySelector('strong')?.textContent?.trim();if(v)values.push(v);}}
  if(!values.length)for(const row of doc.querySelectorAll('article.detail #facts .infoRow'))if(row.querySelector('dt')?.textContent?.trim()===spec.label){const v=row.querySelector('dd')?.textContent?.trim();if(v)values.push(v);}
  values=[...new Set(values)];if(values.length!==1||!spec.valid.test(values[0]))continue;
  facts.push({key,value:values[0]});
 }
 return facts;
}
let ownerReadbackSequence=0,propertyStatusTarget=null;
function ownerListingReadback(nonce,keys,reference='',awaited=false){
 if(!testerQa||!Number.isSafeInteger(nonce)||nonce<1||nonce>1e9||!Array.isArray(keys)||!keys.length||keys.length>4||keys.some(k=>!Object.hasOwn(OWNER_READBACK_FIELDS,k))||typeof reference!=='string'||reference.length>120)return;
 const sequence=++ownerReadbackSequence;
 // A voice question can arrive while the selected property detail is loading.
 // Await the exact target once; never read an old frame as the new property.
 if(propertyStatusTarget&&!awaited){
  const target=propertyStatusTarget,f=$('homesFrame');let ready=false;
  try{ready=new URL(f.contentWindow.location.href).href===target&&new URL(f.contentDocument.URL).href===target&&!!f.contentDocument.querySelector('article.detail #overview p.address');}catch{}
  if(!ready&&new URL(f.src,location.origin).href===target){f.addEventListener('load',()=>{if(sequence===ownerReadbackSequence&&propertyStatusTarget===target)ownerListingReadback(nonce,keys,reference,true);},{once:true});return;}
 }
 const reply=(status,facts=[],detail=null)=>{if(sequence!==ownerReadbackSequence)return;const key=detail&&ownerHomesLink(detail);const listingUrl=key?location.origin+'/homes?listing='+encodeURIComponent(key):undefined;sendEvent('ace-widget-owner-listing-facts-result',{nonce,status,facts,...(listingUrl?{listingUrl}:{})});};
 if(results.hidden){reply('select');return;}
 try{
  const f=$('homesFrame'),u=new URL(f.contentWindow.location.href),doc=f.contentDocument;
  if(!authorizedHomesView(u)||!doc||new URL(doc.URL).href!==u.href){reply('select');return;}
  const requested=reference?normalizeOwnerStreet(reference):'';
  if(reference&&!requested){reply('select');return;}
  if(ownerHomesLink(u)){
   const address=doc.querySelector('article.detail #overview p.address')?.textContent;
   if(requested&&!matchesOwnerStreet(address,requested)){reply('not_found');return;}
   const facts=ownerVisibleListingFacts(doc,keys);reply(facts.length?'ok':'missing',facts,u);return;
  }
  if(u.searchParams.has('listing')||!requested){reply('select');return;}
  // A spoken street reference must uniquely match a displayed card. Never
  // choose a nearby listing or infer a listing from arbitrary search results.
  const matches=[];
  for(const a of doc.querySelectorAll('article.card > a.propertyLink')){
   const href=a.getAttribute('href'),address=a.querySelector('p')?.textContent;
   if(!href)continue;const url=new URL(href,u);if(ownerHomesLink(url)&&matchesOwnerStreet(address,requested))matches.push(url);
  }
  if(matches.length!==1){reply('not_found');return;}
  const target=matches[0];
  f.addEventListener('load',()=>{if(sequence!==ownerReadbackSequence)return;try{
   const next=new URL(f.contentWindow.location.href),view=f.contentDocument;
   if(next.href!==target.href||!view||new URL(view.URL).href!==next.href||!matchesOwnerStreet(view.querySelector('article.detail #overview p.address')?.textContent,requested)){reply('not_found');return;}
   const facts=ownerVisibleListingFacts(view,keys);reply(facts.length?'ok':'missing',facts,next);
  }catch{reply('missing');}},{once:true});
  f.src=target.pathname+target.search;
 }catch{reply('missing');}
}
// Local same-origin form bridge. Never send listing/contact details to the AI.
// Only an explicit reviewed user request can submit; the existing server still
// validates the signed ticket, consent, test contact and representation.
function ownerShowingFill(nonce,fields,submit,attempt=0,sequence=null){
 if(!ownerQa||!Number.isSafeInteger(nonce)||nonce<1||nonce>1e9||!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).some(k=>!['date','time','representation','name','contact','phone'].includes(k)))return;
 const valid={date:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),time:v=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v),representation:v=>['unrepresented','unsure'].includes(v),name:v=>/^[\p{L}][\p{L}'’. -]{1,90}$/u.test(v),contact:v=>['email','call','text'].includes(v),phone:v=>/^20255501\d{2}$/.test(v)};
 if(Object.entries(fields).some(([k,v])=>typeof v!=='string'||!valid[k](v)))return;
 const reply=(status,data={})=>sendEvent('ace-widget-owner-showing-fill-result',{nonce,status,...data});
 if(sequence===null)sequence=++ownerShowingFillSequence;
 if(sequence!==ownerShowingFillSequence)return;
 const selected=ownerShowingSelection,complete=Boolean(fields.date&&fields.time&&fields.name&&fields.contact&&fields.representation&&(fields.contact==='email'||fields.phone));
 try{
  const f=$('homesFrame');
  let u=new URL(f.contentWindow.location.href);
  if(!selected||selected.key!==ownerShowingFormKey||u.origin!==location.origin)throw Error('selection changed');
  const formLocation=new URL(selected.form,location.origin);
  if(!selected.loading){
   if(u.pathname+u.search!==selected.source)throw Error('selection changed');
   if(submit)throw Error('review required');
   if(!complete){reply('filled');return;}
   selected.loading=true;selected.review=false;ownerShowingPanel(false);
   f.src=selected.form;u=new URL(f.contentWindow.location.href);
  }
  if(submit&&!selected.review)throw Error('review required');
  const doc=f.contentDocument,form=doc?.getElementById?.('showingForm');
  // Browsers keep the previous document during navigation. Retry only the
  // selected, trusted URL while it loads, never write to another document.
  if(u.href!==formLocation.href||!form||new URL(doc.URL).href!==u.href){
   if(!submit&&attempt<30&&(u.href===formLocation.href||u.pathname+u.search===selected.source)){setTimeout(()=>ownerShowingFill(nonce,fields,submit,attempt+1,sequence),180);return;}
   throw Error('form not ready');
  }
  if(u.searchParams.getAll('listing').length!==1||u.searchParams.get('listing')!==ownerShowingFormKey)throw Error('wrong form');
  if(form.querySelector('[name=listing]')?.value!==ownerShowingFormKey)throw Error('wrong listing');
  const consent=form.querySelector('[name=consent]'),rep=form.querySelector('[name=representation]'),email=form.querySelector('[name=email]');
  const reviewKeys=['date','time','representation','name','contact','phone'];
  const snapshot=()=>Object.fromEntries(reviewKeys.map(k=>[k,form.querySelector('[name='+k+']')?.value??'']));
  const normalizeReview=raw=>{
   if(email?.value!=='nigeltest@example.invalid'||!consent||raw.representation==='represented')return null;
   const v={date:raw.date,time:raw.time,representation:raw.representation,name:raw.name,contact:raw.contact};
   if(raw.contact!=='email')v.phone=raw.phone.replace(/\D/g,'');else if(raw.phone)return null;
   return Object.entries(v).every(([k,value])=>typeof value==='string'&&valid[k](value))?v:null;
  };
  const actual=snapshot();
  if(selected.review&&actual.representation==='represented'){if(consent)consent.checked=false;reply('represented');return;}
  if(selected.review&&(!selected.reviewSnapshot||JSON.stringify(selected.reviewSnapshot)!==JSON.stringify(actual)||!normalizeReview(actual))){
   // Touch edits belong to the visitor, not the chat draft. Never overwrite
   // or submit them. Ask for fresh approval of the exact current review.
   if(consent)consent.checked=false;
   const current=normalizeReview(actual);
   if(!current){selected.reviewSnapshot=null;reply('review_incomplete');return;}
   selected.reviewSnapshot=actual;reply('review_changed',{fields:current});return;
  }
  if(!submit){
   for(const [k,v] of Object.entries(fields)){const input=form.querySelector('[name='+k+']');if(!input)throw Error('field missing');input.value=v;input.dispatchEvent(new Event('change',{bubbles:true}));if(input.value!==v)throw Error('field rejected');}
   if(fields.contact==='email'){const phone=form.querySelector('[name=phone]');if(phone){phone.value='';phone.dispatchEvent(new Event('change',{bubbles:true}));}}
   if(consent)consent.checked=false;
   // At complete review, show the actual confirmation control, not the top of an already-filled form.
   if(complete){
    selected.review=true;selected.reviewSnapshot=snapshot();$('resultTitle').textContent='Review your showing request';$('resultSummary').textContent='Verify the completed details · not confirmed';ownerShowingPanel(true);
    const button=form.querySelector('button[type=submit]'),consent=form.querySelector('[name=consent]');
    if(button?.scrollIntoView)button.scrollIntoView({block:'end',behavior:'smooth'});
    else consent?.scrollIntoView?.({block:'center',behavior:'smooth'});
   }
   reply('filled');return;
  }
  // No assignments to input values on submit. Only the exact reviewed
  // current snapshot and the browser-local approved draft may be sent.
  const current=normalizeReview(actual);
  if(!current||!selected.reviewSnapshot||JSON.stringify(selected.reviewSnapshot)!==JSON.stringify(actual)||!complete||Object.keys(current).some(k=>current[k]!==fields[k]))throw Error('not complete');
  consent.checked=true;if(!form.checkValidity()){consent.checked=false;throw Error('invalid form');}
  let sent=false;
  const onload=()=>{if(sent)return;sent=true;try{const page=f.contentDocument;const header=page?.querySelector('h1')?.textContent?.trim();if(header==='Test showing request recorded')reply('recorded');else if(header==='Showing-request preview')reply('preview');else reply('not_confirmed');}catch{reply('not_confirmed');}};
  f.addEventListener('load',onload,{once:true});form.requestSubmit();
 }catch{if(!submit&&selected?.loading&&!selected.review)cancelOwnerShowing();reply('not_ready');}
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
 if(productionLive&&e.data?.type==='ace-widget-mode-changed'&&['chat','voice'].includes(e.data.mode)){selectPublicMode(e.data.mode,false);return;}
 if(e.data?.type==='ace-widget-live-accepted-receipt'&&productionLive){window.ADTTracking?.receipt(e.data.receipt);return;}
 if(e.data?.type==='ace-widget-measurement'&&productionLive){if(['estimate_started','request_reviewed'].includes(e.data.event))window.ADTTracking?.track(e.data.event);return;}
 if(e.data?.type==='ace-widget-first-question-draft'){
  syncFirstQuestion(e.data.text);
  return;
 }
 if(e.data?.type==='ace-widget-copy-review'&&testerQa){openAceCopyReview();return;}
 if(e.data?.type==='ace-widget-selected-property-reference'&&testerQa&&Number.isSafeInteger(e.data.nonce)&&e.data.nonce>0&&e.data.nonce<=1e9){
  let address='';try{const f=$('homesFrame'),u=new URL(f.contentWindow.location.href),doc=f.contentDocument;if(!results.hidden&&ownerHomesLink(u)&&doc&&new URL(doc.URL).href===u.href){const visible=doc.querySelector('article.detail #overview p.address')?.textContent?.trim();if(typeof visible==='string'&&visible.length<=180&&normalizeOwnerStreet(visible))address=visible;}}catch{/* no verified displayed property */}
  sendEvent('ace-widget-selected-property-reference-result',{nonce:e.data.nonce,address});return;
 }
 if(e.data?.type==='ace-widget-property-status-link'&&testerQa&&typeof e.data.key==='string'&&/^\d{20,32}$/.test(e.data.key)){
  ++ownerReadbackSequence;++ownerShowingFillSequence;ownerShowingSelection=null;ownerShowingFormKey='';ownerShowingNear=null;
  const u=new URL('/homes',location.origin);u.searchParams.set('listing',e.data.key);
 u.searchParams.set('embed','ace');if(ownerQa)u.searchParams.set('qa','1');u.searchParams.set('aceContact','1');propertyStatusTarget=u.href;$('homesFrame').src=u.pathname+u.search;
  $('resultTitle').textContent='Property you asked about';$('resultSummary').textContent='Live ARMLS listing on ADT Realty Arizona';ownerShowingPanel(true);frame.contentDocument?.body?.classList.add('owner-mobile-results');return;
 }
 if(e.data?.type==='ace-widget-owner-listing-facts'){ownerListingReadback(e.data.nonce,e.data.keys,e.data.reference);return;}
 if(e.data?.type==='ace-widget-owner-showing-open'){ownerShowingOpen(e.data.nonce,e.data.reference);return;}
 if(e.data?.type==='ace-widget-owner-showing-confirm-near'){ownerShowingConfirmNear(e.data.nonce);return;}
 if(e.data?.type==='ace-widget-owner-showing-cancel'){cancelOwnerShowing();return;}
 if(e.data?.type==='ace-widget-owner-showing-invalidate-review'&&ownerQa){++ownerShowingFillSequence;if(ownerShowingSelection){ownerShowingSelection.review=false;ownerShowingSelection.reviewSnapshot=null;try{const consent=$('homesFrame').contentDocument?.getElementById('showingForm')?.querySelector('[name=consent]');if(consent)consent.checked=false;}catch{}ownerShowingPanel(false);}return;}
 if(e.data?.type==='ace-widget-owner-showing-fill'){ownerShowingFill(e.data.nonce,e.data.fields,e.data.submit===true);return;}
 if(e.data?.type==='ace-widget-cancel-greeting'){stopGreeting();return}
 if(e.data?.type!=='ace-widget-idx-link')return;
 if(firstTurnStaged)firstAnswerReady();
 ++ownerReadbackSequence;++ownerShowingFillSequence;ownerShowingSelection=null;ownerShowingFormKey='';ownerShowingNear=null;propertyStatusTarget=null;const r=globalThis.ACE_IDX_LINK.link(e.data.criteria);if(r.error)return;
 const u=new URL(r.url);if(u.origin!==location.origin||u.pathname!=='/homes')return;
 window.ADTTracking?.track('search_started');
 u.searchParams.set('embed','ace');if(ownerQa)u.searchParams.set('qa','1');if(testerQa)u.searchParams.set('aceContact','1');workspace.classList.remove('contact-chat');$('homesFrame').src=u.pathname+u.search;
 // Public listings iframe stays opaque; private selection reads only its URL.
 $('resultTitle').textContent='Homes matching your search';$('resultSummary').textContent='Live ARMLS results on ADT Realty Arizona';const first=results.hidden;results.hidden=false;workspace.classList.add('has-results');document.body.classList.add('results-active');
 // Never hide or reload the active owner conversation when listings arrive.
 // It owns ongoing playback, microphone state and the local transcript.
 if(testerQa){
  frame.contentDocument?.body?.classList.add('owner-mobile-results');
  const compact=document.querySelector?.('.chat-close-text');if(compact)compact.textContent='Compact chat';
  if(first&&window.matchMedia('(max-width:720px)').matches)window.requestAnimationFrame?.(()=>frame.contentWindow?.scrollLatest?.());
 }
 if(first&&!window.matchMedia('(max-width:720px)').matches)results.scrollIntoView({block:'start',behavior:'smooth'});
});

// Count only coarse browse activities from the active first-party results
// frame. No listing keys, addresses, photos, form values or search criteria
// leave the application.
$('homesFrame').addEventListener('load',()=>{if(!productionLive||results.hidden)return;try{const f=$('homesFrame'),u=new URL(f.contentWindow.location.href);if(u.origin===location.origin&&u.pathname==='/homes'&&f.contentDocument)window.ADTTracking?.observeBrowse(f.contentDocument);}catch{}});
// The existing signed fragment grant is minted and verified by the brokerage.
// This script never decides QA access; the server supplies the owner-only flag.
const fragment=new URLSearchParams(location.hash.slice(1));
const betaGrant=fragment.get('beta');
if(betaGrant)history.replaceState(null,'',location.pathname+location.search);
if(betaGrant&&!testerQa&&/^[0-9]{13}\.[a-f0-9]{24}\.[A-Za-z0-9_-]+$/.test(betaGrant)){
 const form=new FormData();form.set('betaGrant',betaGrant);
 fetch('/ask-ace',{method:'POST',body:form,credentials:'same-origin',redirect:'follow'}).then(r=>{if(r.ok)location.replace('/ask-ace');else $('orbStatus').textContent='Beta invitation expired. Ask Mike for a new link.'}).catch(()=>{$('orbStatus').textContent='Beta access could not be verified.'});
}
const grant=fragment.get('qa');
if(grant)history.replaceState(null,'',location.pathname+location.search);
if(grant&&!ownerQa&&/^[0-9]{13}\.[a-f0-9]{24}\.[A-Za-z0-9_-]+$/.test(grant)){
 const form=new FormData();form.set('grant',grant);
 fetch('/ask-ace',{method:'POST',body:form,credentials:'same-origin',redirect:'follow'}).then(r=>{if(r.ok)location.replace('/ask-ace');else $('orbStatus').textContent='Private invitation expired. Public conversation remains available.'}).catch(()=>{$('orbStatus').textContent='Private test access could not be verified.'});
}

// A contact click from the exact active first-party IDX detail starts the
// normal ACE contact conversation, not a dialog in the shrunken listing frame.
window.addEventListener('message',e=>{
 if(!testerQa||e.origin!==location.origin||e.source!==$('homesFrame').contentWindow||e.data?.type!=='adt-idx-agent-contact-open'||results.hidden||!frameReady)return;
 let address='';try{const f=$('homesFrame'),u=new URL(f.contentWindow.location.href),doc=f.contentDocument,ids=u.searchParams.getAll('listing');if(u.origin!==location.origin||u.pathname!=='/homes'||u.searchParams.get('embed')!=='ace'||u.searchParams.get('aceContact')!=='1'||ids.length!==1||!/^\d{20,32}$/.test(ids[0])||!doc||new URL(doc.URL).href!==u.href)return;const visible=doc.querySelector('article.detail #overview p.address')?.textContent?.trim();if(typeof visible==='string'&&visible.length<=180)address=visible;}catch{return;}
 if(!address)return;if(faqOpen)closeFaq();stopGreeting();$('mobileExpandChat').checked=true;workspace.classList.add('contact-chat');const compact=document.querySelector?.('.chat-close-text');if(compact)compact.textContent='View property';
 sendEvent('ace-widget-agent-contact-open',{property:address});
});

// The opaque first-party listing frame cannot send a same-origin form request.
// Relay ONLY the existing opt-in property inquiry from that exact frame; never
// read listing DOM, forward listing data to ACE chat/model, or change other forms.
let idxInquiryInFlight=false;
window.addEventListener('message',async e=>{
 if(e.source!==$('homesFrame').contentWindow||!(e.origin==='null'||e.origin===location.origin)||e.data?.type!=='adt-idx-inquiry-submit'||e.ports?.length!==1)return;
 const port=e.ports[0],reply=(status,ok=false)=>{try{port.postMessage({status,ok});port.close()}catch{}};
 const src=$('homesFrame').getAttribute('src')||'';let uri;try{uri=new URL(src,location.origin)}catch{return reply(400)};
 if(uri.origin!==location.origin||uri.pathname!=='/homes'||uri.searchParams.get('embed')!=='ace'||results.hidden)return reply(400);
 const f=e.data.fields,limits={leadType:100,property:500,mlsNumber:100,name:120,email:254,message:1000,website:100};
 if(!f||typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(k=>!Object.hasOwn(limits,k))||f.leadType!=='IDX Property Inquiry')return reply(400);
 const body=new FormData();for(const [k,max] of Object.entries(limits)){if(f[k]===undefined)continue;if(typeof f[k]!=='string'||f[k].length>max)return reply(400);body.set(k,f[k]);}
 if(!f.name?.trim()||!f.email?.trim()||!f.property?.trim()||!f.message?.trim())return reply(400);
 if(testerQa)return reply(412);if(idxInquiryInFlight)return reply(409);idxInquiryInFlight=true;
 try{const r=await fetch('/api/leads',{method:'POST',body,credentials:'same-origin',redirect:'error'});const j=await r.json().catch(()=>null);reply(r.status,r.ok&&j?.ok===true);}
 catch{reply(503)}finally{idxInquiryInFlight=false}
});

