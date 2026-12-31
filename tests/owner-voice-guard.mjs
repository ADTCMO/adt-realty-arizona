import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
let src=readFileSync(new URL('../lib/ace-full/owner-voice.ts',import.meta.url),'utf8');
const staticPhrases=JSON.parse(readFileSync(new URL('../lib/ace-full/owner-voice-phrases.json',import.meta.url),'utf8'));
src=src.replace(/import \{ conversationalAceCookie[^\n]+\n/,"const PRIVATE_ACE_COOKIE='owner', BETA_ACE_COOKIE='beta'; const conversationalAceCookie=(req)=> req.cookies.get('owner').value==='verified'&&req.nextUrl.origin==='https://www.adtrealtyaz.com'&&req.headers.get('host')==='www.adtrealtyaz.com';\n")
.replace(/import \{ modelStatus,privateText \}[^\n]+\n/,"const modelStatus=req=>req.model; const privateText=text=>/@|\\b\\d+ .+ Drive/i.test(text);\n")
.replace(/import phrases from[^\n]+\n/, 'const phrases='+JSON.stringify(staticPhrases)+';\n');
const code=stripTypeScriptTypes(src);
const mod=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const req=(owner='verified',model=true,host='www.adtrealtyaz.com')=>({model,cookies:{get:()=>({value:owner})},nextUrl:{origin:'https://'+host},headers:{get:()=>host}});
process.env.ACE_UNIFIED_OWNER_QA_ENABLED='1';process.env.ACE_OWNER_GOOGLE_VOICE_ENABLED='1';process.env.ACE_OWNER_GOOGLE_VOICE_EXPIRES_AT=new Date(Date.now()+600000).toISOString();process.env.ACE_PUBLIC_SESSION_SECRET='synthetic-test-only-hmac-secret-safe-12345678';
test('only active owner QA, expired gate stops, no public voice',()=>{assert.equal(mod.ownerVoiceEnabled(req()),true);assert.equal(mod.ownerVoiceEnabled(req('no')),false);assert.equal(mod.ownerVoiceEnabled(req('verified',false)),false);assert.equal(mod.ownerVoiceEnabled(req('verified',true,'example.com')),false);const old=process.env.ACE_OWNER_GOOGLE_VOICE_EXPIRES_AT;process.env.ACE_OWNER_GOOGLE_VOICE_EXPIRES_AT=new Date(Date.now()-1000).toISOString();assert.equal(mod.ownerVoiceEnabled(req()),false);process.env.ACE_OWNER_GOOGLE_VOICE_EXPIRES_AT=old;});
test('fixed script or matching signed education reply only',()=>{const t='An inspection can identify issues before closing.';const tok=mod.ownerSpeechTicket(req(),t);assert.ok(tok);assert.equal(mod.allowedOwnerSpeech(req(),{text:t,ticket:tok}),t);assert.equal(mod.allowedOwnerSpeech(req(),{text:t+' altered',ticket:tok}),null);assert.equal(mod.allowedOwnerSpeech(req(),{text:t}),null);assert.equal(mod.allowedOwnerSpeech(req('no'),{text:t,ticket:tok}),null);assert.equal(mod.allowedOwnerSpeech(req(),{text:'What city are you thinking?'}),'What city are you thinking?');assert.equal(mod.ownerSpeechTicket(req(),'My email is test@example.invalid'),undefined);assert.equal(mod.ownerSpeechTicket(req(),'2779 E Balsam Drive'),undefined);});
test('mock provider exchanges scoped identity, uses J with no permanent credentials',async()=>{let n=0;const mock=async(url,options)=>{n++;assert.equal(options.redirect,'error');if(url.includes('sts.googleapis.com')){assert.equal(options.body.get('audience'),'//iam.googleapis.com/projects/415062955031/locations/global/workloadIdentityPools/ace-vercel/providers/ace-production');assert.equal(options.body.get('subject_token'),'synthetic-jwt');return Response.json({access_token:'synthetic-federated'});}if(url.includes('iamcredentials.googleapis.com')){assert.equal(options.headers.Authorization,'Bearer synthetic-federated');return Response.json({accessToken:'synthetic-access',expireTime:new Date(Date.now()+600000).toISOString()});}assert.equal(url,'https://texttospeech.googleapis.com/v1/text:synthesize');const body=JSON.parse(options.body);assert.equal(body.voice.name,'en-US-Wavenet-J');assert.equal(body.input.ssml,'<speak><phoneme alphabet="ipa" ph="ˌeɪdiːˈtiː">ADT</phoneme> Realty.</speak>');assert.equal(body.audioConfig.speakingRate,0.99);assert.equal(options.headers.Authorization,'Bearer synthetic-access');return Response.json({audioContent:Buffer.from([73,68,51,1,2]).toString('base64')});};const r=await mod.renderOwnerSpeech('ADT Realty.',mock,async()=>'synthetic-jwt');assert.equal(r.headers.get('cache-control'),'private,no-store');assert.equal(n,3);assert.deepEqual(Array.from(new Uint8Array(await r.arrayBuffer())),[73,68,51,1,2]);await mod.renderOwnerSpeech('ADT Realty.',mock,async()=>{throw Error('should cache')});assert.equal(n,4);});
test('welcome fixed phrase and owner-only spending gate',()=>{assert.equal(mod.allowedOwnerSpeech(req(),{text:mod.WELCOME}),mod.WELCOME);assert.equal(mod.allowedOwnerSpeech(req('no'),{text:mod.WELCOME}),null);for(let i=0;i<25;i++)assert.equal(mod.takeOwnerSpeech(req(),'Hi'),true);assert.equal(mod.takeOwnerSpeech(req(),'Hi'),false);});

test('safe budget readback is spoken, private or arbitrary text stays denied',()=>{const p='I heard a home price range of $500,000 to $600,000. Is that correct?';assert.equal(mod.allowedOwnerSpeech(req(),{text:p}),p);assert.equal(mod.allowedOwnerSpeech(req(),{text:p+' call 5555555555'}),null);assert.equal(mod.allowedOwnerSpeech(req('no'),{text:p}),null);assert.equal(mod.allowedOwnerSpeech(req(),{text:'I heard a home price maximum of $5,000. Is that correct?'}),null);assert.equal(mod.pronunciation('ADT & <anything>','letters'),' <speak><say-as interpret-as="characters">A</say-as><break time="100ms"/><say-as interpret-as="characters">D</say-as><break time="100ms"/><say-as interpret-as="characters">T</say-as> &amp; &lt;anything&gt;</speak>'.trim());});
test('new private clarification voice only accepts constrained, non-identifying phrases',()=>{for(const text of ['Did you mean 1 AM or PM Arizona time?','Did you mean 11:30 AM or PM Arizona time?','Please confirm the address shown, or tell me what needs correcting.','I have the address shown in chat. Is that correct?']){assert.equal(mod.allowedOwnerSpeech(req(),{text}),text);assert.equal(mod.allowedOwnerSpeech(req('no'),{text}),null)}
for(const text of ['Did you mean 39 AM or PM Arizona time?','Did you mean 1 AM or PM Arizona time? 123 Fictional Drive','Did you mean 12:66 AM or PM Arizona time?','Did you mean 1 AM or PM Arizona time? name@example.invalid'])assert.equal(mod.allowedOwnerSpeech(req(),{text}),null)});
test('private pronunciation samples use a strict variant enum and fixed speech',()=>{assert.equal(mod.BROKER_PRONUNCIATION_SAMPLE,'I work for ADT Realty Arizona.');for(const variant of ['ipa','letters','spaced','phonetic'])assert.equal(mod.brokerPronunciationVariant(variant),variant);for(const v of ['<speak>arbitrary input</speak>','other','',null,{}])assert.equal(mod.brokerPronunciationVariant(v),null);assert.match(mod.pronunciation(mod.BROKER_PRONUNCIATION_SAMPLE,'letters'),/<say-as interpret-as="characters">A<\/say-as>.*<say-as interpret-as="characters">T<\/say-as>/);assert.equal(mod.pronunciation(mod.BROKER_PRONUNCIATION_SAMPLE,'spaced'),'<speak>I work for A, D, T Realty Arizona.</speak>')});

test('feature-value education uses the same private voice with no address needed',()=>{const phrase='Features and condition matter. An agent compares similar nearby homes with and without the feature, along with condition, layout and recent sales. It is not a fixed dollar adjustment.';assert.equal(mod.allowedOwnerSpeech(req(),{text:phrase}),phrase);assert.equal(mod.allowedOwnerSpeech(req('no'),{text:phrase}),null);});
test('volunteered-fact and pending-lookup replies keep the private J voice path',()=>{
 for(const phrase of [
  'I’ve noted those details. What’s the property address?',
  'I’ve noted those details. Would you like to start with your home’s value or talk through the selling process?',
  'How old are the roof and AC, if you know?',
  'I’m still waiting for the estimate. You can change subjects or ask me to stop the lookup.',
  'No problem. I’ve paused the home-value lookup.'
 ]) {assert.equal(mod.allowedOwnerSpeech(req(),{text:phrase}),phrase);assert.equal(mod.allowedOwnerSpeech(req('no'),{text:phrase}),null);}
});
test('calculator narration remains fixed and does not share private figures',()=>{
 for(const phrase of [
 'Did you mean a percentage down or a dollar amount?',
 'Is that your target monthly housing payment, or would you like to calculate the payment on a specific purchase price?',
 'I’ve put your estimated monthly principal and interest payment in the conversation. Taxes, insurance and other housing costs are separate.',
 'Please confirm the purchase price shown in our conversation.',
 'What purchase price are you considering?',
 'How much were you thinking of putting down?',
 'Would you like me to illustrate zero down for an eligible VA loan?',
 'Are you familiar with current mortgage rates?',
 'Would you like to use the national example shown, or your own quoted rate?',
 'What interest rate should we use for the example?',
 'Shall we use a 30-year fixed term?',
 'Got it. That’s your monthly housing target, not a purchase price. Would you like to explore affordability?',
 'Possibly. ADT can help negotiate a seller credit toward closing costs, subject to the seller agreeing and your lender’s program limits. Would you like to explore those costs?'
 ]){assert.equal(mod.allowedOwnerSpeech(req(),{text:phrase}),phrase);assert.equal(mod.allowedOwnerSpeech(req('no'),{text:phrase}),null);}
 assert.equal(mod.allowedOwnerSpeech(req(),{text:'Your personal down payment is $29,000.'}),null);
});
test('brief distraction responses are fixed, private, and non-identifying',()=>{for(const text of ['Take your time. We can pick up where we left off.','Welcome back. The previous question is still in our conversation.']){assert.equal(mod.allowedOwnerSpeech(req(),{text}),text);assert.equal(mod.allowedOwnerSpeech(req('no'),{text}),null);assert.equal(mod.allowedOwnerSpeech(req(),{text:text+' 123 Main Drive'}),null);}});

test('clarification and loop recovery use fixed private, non-identifying speech',()=>{for(const text of ["Sorry, I didn’t understand that. Could you say it again?","I’m sorry, I’m caught in a loop. Let me regroup. You can type your answer or ask me to switch topics."]){assert.equal(mod.allowedOwnerSpeech(req(),{text}),text);assert.equal(mod.allowedOwnerSpeech(req('no'),{text}),null);assert.equal(mod.allowedOwnerSpeech(req(),{text:text+' 123 Main Drive'}),null);}});

test('Mike pronunciation rule applies to actual speech, leaving text intact',()=>{assert.equal(mod.pronunciation('ADT Realty and SPDS. S-P-D-S. SPSD.'),'<speak><phoneme alphabet="ipa" ph="ˌeɪdiːˈtiː">ADT</phoneme> Realty and spuds. spuds. spuds.</speak>');for(const variant of ['letters','ipa','spaced','phonetic'])assert.match(mod.pronunciation('SPDS',variant),/spuds/);});
