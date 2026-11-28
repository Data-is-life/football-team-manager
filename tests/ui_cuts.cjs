const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..'),base='http://127.0.0.1:8772',key='arcade-league-save';
const html=fs.readFileSync(path.join(root,'app/static/index.html'),'utf8'),script=require('./historical-save-fixtures.cjs').allowHistoricalFixtures(fs.readFileSync(path.join(root,'app/static/app.js'),'utf8'));
async function until(check){for(let i=0;i<1500;i++){if(check())return;await new Promise(r=>setTimeout(r,10))}throw new Error('UI state timed out')}
async function json(url,body){const r=await fetch(base+url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);assert.equal(r.ok,true,await r.clone().text());return r.json()}
const q=(p,s)=>p.d.querySelector(s),raw=p=>p.w.localStorage.getItem(key),save=p=>JSON.parse(raw(p));
function page(checkpoint){
 const dom=new JSDOM(html,{url:base,runScripts:'outside-only'}),w=dom.window,d=w.document;
 w.localStorage.setItem(key,checkpoint);
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 const state={failCut:false,failProfile:false,cutCalls:0,urls:[],holdCut:false,releaseCut:null,y:0,scrolls:[]};
 Object.defineProperty(w,'scrollY',{get:()=>state.y});
 w.scrollTo=options=>{state.y=options.top;state.scrolls.push(options)};
 w.HTMLElement.prototype.getBoundingClientRect=function(){
  const group=this.closest('.roster-group');
  const groups=[...d.querySelectorAll('#roster-groups .roster-group')];
  const rows=group?[...group.querySelectorAll('tr')]:[];
  return {top:(groups.indexOf(group)+1)*500+Math.max(0,rows.indexOf(this))*40-state.y};
 };
 w.fetch=async(url,init)=>{
  state.urls.push(url);
  if(state.failProfile && url.startsWith('/api/career/') && JSON.parse(init.body).action==='profile')return {ok:false,json:async()=>({detail:'Profile load failed'})};
  if(url.startsWith('/api/career/') && JSON.parse(init.body).action==='cuts'){
   state.cutCalls++;if(state.holdCut)await new Promise(resolve=>{state.releaseCut=resolve});if(state.failCut)return {ok:false,json:async()=>({detail:'Simulated cut failure'})};
  }
  return fetch(new URL(url,base),init);
 };
 w.eval(script);return {dom,w,d,state};
}
async function restore(raw){const p=page(raw);await until(()=>/restored|could not/.test(q(p,'#save-status').textContent));assert.match(q(p,'#save-status').textContent,/restored/);return p}
async function checks(){
 const owner='seattle',choices=[];
 for(const position of ['QB','WR','RB','OL']){
  const draft=await json('/api/draft/'+owner,{season:1,run_seed:1234,lineup_rules:6,rebuild_team:owner,manual_picks:choices});
  const prospect=draft.available.find(p=>p.position===position);assert.ok(prospect,position);choices.push(prospect.id);
 }
 const checkpoint=JSON.stringify({version:11,rebuildTeam:owner,teamId:owner,runSeed:1234,lineupRules:6,developmentStart:1,season:1,week:17,playoffRound:4,priorStandings:{},history:[],draftChoices:choices,dropped:[],career:[]});
 let p=await restore(checkpoint);assert.equal(q(p,'#manage-roster').hidden,false);assert.equal(p.d.querySelectorAll('#roster-groups .roster-player').length,42);
 q(p,'#view-roster').click();assert.equal(q(p,'#panel-roster').hidden,false);assert.equal(q(p,'#roster-management').hidden,false);assert.equal(q(p,'#cut-dialog'),null);assert.equal(p.d.querySelectorAll('#roster-groups [data-drop-id]').length,42);assert.match(q(p,'#cut-count').textContent,/42\/38/);assert.match(q(p,'#cut-count').textContent,/Drop 4 more players to continue/);assert.match(q(p,'#draft-summary').textContent,/Drop 4 more players to continue/);
 const confirmation=q(p,'#cut-confirmation');confirmation.getBoundingClientRect=()=>({bottom:p.w.innerHeight+80});
 q(p,`[data-drop-id="${owner}-qb1"]`).click();assert.equal(p.state.y,96,'A below-fold confirmation only reveals the nearby controls');
 delete confirmation.getBoundingClientRect;
 q(p,'#cut-cancel').click();assert.equal(raw(p),checkpoint);assert.equal(p.d.activeElement.dataset.dropId,`${owner}-qb1`);
 // Releasing the last row keeps the preceding player in place, including
 // keyboard fallback to the position summary when its minimum is reached.
 const lastPage=await restore(checkpoint);q(lastPage,'#view-roster').click();lastPage.state.y=1800;
 const kickers=[...lastPage.d.querySelectorAll('[data-position="K"] .roster-player')];
 const previousTop=kickers[0].getBoundingClientRect().top;
 const released=kickers.at(-1).dataset.playerId,remaining=kickers[0].dataset.playerId;
 kickers.at(-1).querySelector('[data-drop-id]').click();q(lastPage,'#cut-confirm').click();
 await until(()=>save(lastPage).dropped.length===1);
 const kept=q(lastPage,`#roster-groups [data-player-id="${remaining}"]`);
 assert.equal(q(lastPage,`#roster-groups [data-player-id="${released}"]`),null);
 assert.equal(kept.getBoundingClientRect().top,previousTop);
 assert.equal(lastPage.d.activeElement,kept.closest('.roster-group').querySelector('summary'));
 lastPage.dom.window.close();
 q(p,'#roster-stats-button').click();q(p,'#view-schedule').click();q(p,'#manage-roster').click();assert.equal(q(p,'#panel-roster').hidden,false);assert.equal(q(p,'#roster-ratings-button').getAttribute('aria-pressed'),'true');
 q(p,'#roster-groups [data-position="OL"]').open=false;
 const cuts=[`${owner}-qb1`,`${owner}-qb2`,`${owner}-rb1`,`${owner}-rb2`];
 for(const [index,id] of cuts.entries()){
  p.state.y=600;
  const selected=q(p,`#roster-groups [data-player-id="${id}"]`),group=selected.closest('.roster-group');
  const peers=[...group.querySelectorAll('.roster-player')],i=peers.indexOf(selected);
  const neighbor=peers[i+1]??peers[i-1];
  const expectedTop=(peers[i+1]?selected:neighbor).getBoundingClientRect().top;
  const neighborId=neighbor.dataset.playerId;
  group.querySelector('.roster-rating-wrap').scrollLeft=120;
  q(p,`[data-drop-id="${id}"]`).click();assert.equal(q(p,'#cut-confirmation').hidden,false);
  assert.equal(selected.nextElementSibling.className,'cut-confirmation-row');
  assert.equal(selected.nextElementSibling.contains(q(p,'#cut-confirm')),true);
  assert.equal(p.state.y,600,'Opening inline confirmation must not jump the viewport');
  if(index===0){const old=raw(p);p.state.failCut=true;q(p,'#cut-confirm').click();await until(()=>!q(p,'#cut-error').hidden);assert.equal(raw(p),old);assert.equal(p.d.querySelectorAll('#roster-groups .roster-player').length,42);assert.equal(p.d.activeElement.id,'cut-confirm');assert.match(q(p,'#cut-count').textContent,/Drop 4 more players to continue/);assert.equal(q(p,'#cut-error').closest('.cut-confirmation-row')!==null,true);p.state.failCut=false;}
  if(index===2)p.state.holdCut=true;
  const calls=p.state.cutCalls;q(p,'#cut-confirm').click();q(p,'#cut-confirm').click();assert.equal(p.state.cutCalls,calls+1);
  if(index===2){await until(()=>p.state.releaseCut);q(p,'#view-schedule').click();p.state.releaseCut();}
  await until(()=>save(p).dropped?.length===index+1);
  if(index===2){assert.equal(q(p,'#panel-schedule').hidden,false,'A delayed cut must not navigate back to Roster');q(p,'#view-roster').click();}
  assert.equal(p.d.querySelectorAll('#roster-groups .roster-player').length,41-index);assert.match(q(p,'#cut-count').textContent,new RegExp(`${41-index}/38`));assert.equal(q(p,'#panel-roster').hidden,false);
  if(index===0)assert.equal(q(p,'#roster-groups [data-position="OL"]').open,false,'Cuts preserve collapsed groups');
  assert.equal(q(p,`#roster-groups [data-player-id="${id}"]`),null);
  const nearby=q(p,`#roster-groups [data-player-id="${neighborId}"]`);
  if(index!==2)assert.equal(nearby.getBoundingClientRect().top,expectedTop,'Remaining row stays at the release location');
  assert.equal(nearby.closest('.roster-group').querySelector('.roster-rating-wrap').scrollLeft,120);
  const nextDrop=nearby.querySelector('[data-drop-id]');
  if(index===2)assert.equal(p.d.activeElement,q(p,'#roster-title'),'Explicit page navigation focuses the roster heading');
  else assert.equal(p.d.activeElement,nextDrop.disabled?nearby.closest('.roster-group').querySelector('summary'):nextDrop);
  assert.equal(p.d.querySelectorAll('.cut-confirmation-row').length,0);
  const remaining=3-index;
  const message=remaining?`Drop ${remaining} more ${remaining===1?'player':'players'} to continue.`:'No more cuts needed. Ready for next season.';
  assert.ok(q(p,'#cut-count').textContent.endsWith(message));assert.ok(q(p,'#draft-summary').textContent.includes(message));

  assert.equal(q(p,'#next-season').disabled,index<3);assert.equal(q(p,'#next-season').hidden,index<3);assert.equal(q(p,'#manage-roster').hidden,false);assert.equal(q(p,'#playoff-simulate').hidden,true);assert.equal(q(p,'#simulate-season').hidden,true);
  if(index===1){
   const qb=p.d.querySelectorAll('#roster-groups [data-position="QB"] .roster-player');assert.equal(qb.length,1);assert.equal(qb[0].querySelector('[data-drop-id]').disabled,true);assert.equal(qb[0].querySelector('[data-drop-id]').textContent,'Minimum reached');
   const blocked=await fetch(base+'/api/career/'+owner,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'cuts',season:1,run_seed:1234,lineup_rules:6,rebuild_team:owner,manual_picks:choices,dropped:[...save(p).dropped,choices[0]]})});assert.equal(blocked.status,422);
  }
  const saved=raw(p);p.dom.window.close();p=await restore(saved);q(p,'#manage-roster').click();assert.equal(p.d.querySelectorAll('#roster-groups [data-drop-id]').length,41-index);assert.equal(q(p,'#next-season').hidden,index<3);assert.ok(q(p,'#cut-count').textContent.endsWith(message),'Reload preserves the exact remaining count');
 }
 const retained=[...p.d.querySelectorAll('#roster-groups .roster-player')].map(row=>row.dataset.playerId);
 for(const id of choices)assert.ok(retained.includes(id),'Rookie retained');
 q(p,'#view-standings').click();
 const other=[...p.d.querySelectorAll('.team-roster-link')].find(button=>button.dataset.teamId!==owner);
 other.click();await until(()=>q(p,'#scout-status').textContent.includes('38 players'));
 assert.equal(p.d.querySelectorAll('#scout-groups .roster-player').length,38);assert.equal(p.d.querySelectorAll('#scout-groups [data-drop-id]').length,0,'Other teams remain read-only');q(p,'#scout-close').click();
 const beforeAdvance=raw(p);p.state.failProfile=true;q(p,'#next-season').click();
 assert.equal(q(p,'#manage-roster').disabled,true);assert.ok([...p.d.querySelectorAll('#roster-groups [data-drop-id]')].every(button=>button.disabled),'Inline cuts locked during season advance');assert.equal(q(p,'#draft-button').disabled,true);
 await until(()=>!q(p,'#error').hidden);assert.equal(raw(p),beforeAdvance);assert.equal(q(p,'#season-display').textContent,'1');
 p.state.failProfile=false;q(p,'#next-season').click();await until(()=>save(p).season===2);
 assert.equal(p.d.querySelectorAll('#roster-groups .roster-rating-wrap .rookie-badge').length,4,'All retained rookies keep R in their first season');
 assert.equal(q(p,'#roster-management').hidden,true);assert.equal(p.d.querySelectorAll('#roster-groups [data-drop-id]').length,0,'No cuts during regular season');assert.equal(save(p).rebuildTeam,owner);assert.equal(save(p).lineupRules,10);assert.equal(save(p).career[0].lineup_rules,6);assert.equal(save(p).career.length,1);assert.deepEqual(save(p).career[0].dropped,cuts);assert.equal(save(p).draftChoices,null);assert.deepEqual(save(p).dropped,[]);
 assert.deepEqual([...p.d.querySelectorAll('#roster-groups .roster-player')].map(row=>row.dataset.playerId).sort(),[...retained].sort());
 let saved=raw(p);p.dom.window.close();p=await restore(saved);assert.equal(q(p,'#season-display').textContent,'2');assert.deepEqual([...p.d.querySelectorAll('#roster-groups .roster-player')].map(row=>row.dataset.playerId).sort(),[...retained].sort());
 for(let week=1;week<=17;week++){
  q(p,'#simulate-button').click();await until(()=>save(p).week===week);
  if(week===1){assert.match(q(p,'#player-stats').textContent,/Passing/);const body={action:'week',season:2,run_seed:1234,lineup_rules:10,development_start:1,rebuild_team:owner,week:1,prior_standings:save(p).priorStandings,career:save(p).career};const data=await json('/api/career/'+owner,body);const box=data.result.home.team.id===owner?data.result.home:data.result.away;assert.equal(box.passing[0].player_id,choices[0]);assert.equal(box.rushing.length,1);assert.equal(box.rushing[0].player_id,choices[2]);for(const category of ['passing','rushing','receiving','kicking','blocking','defense'])for(const row of box[category])assert.ok(retained.includes(row.player_id));q(p,'#view-roster').click();q(p,'#roster-stats-button').click();
   for(const entry of data.roster_stats.players){const row=q(p,`#roster-groups .roster-season-player[data-player-id="${entry.player_id}"]`);assert.equal(row.children[3].textContent,String(entry.snaps));if(entry.receiving){const group=row.closest('.roster-group');const headings=[...group.querySelectorAll('.roster-season-table th')].map(cell=>cell.textContent);assert.equal(row.children[headings.indexOf('Targets')].textContent,String(entry.receiving.targets));}}
   const receiving=[...p.d.querySelectorAll('#player-stats .stat-section')].find(section=>section.querySelector('h3').textContent==='Receiving');assert.equal(receiving.querySelectorAll('th')[1].textContent,'Targets');assert.equal([...receiving.querySelectorAll('tbody tr')].reduce((sum,row)=>sum+Number(row.children[1].textContent),0),box.team_stats.pass_attempts);
   q(p,'#roster-ratings-button').click();}
  if(week===8){saved=raw(p);p.dom.window.close();p=await restore(saved);assert.equal(q(p,'#simulate-button').textContent,'Simulate Week 9');}
 }
 q(p,'#playoffs-start').click();await until(()=>save(p).playoffRound===0);for(let round=1;round<=4;round++){q(p,'#playoff-simulate').click();await until(()=>save(p).playoffRound===round)}
 // A second offseason must draft from the already modified league, then preserve that career on another rollover.
 q(p,'#draft-button').click();await until(()=>save(p).draftChoices?.length===0);
 q(p,'#draft-prospects [data-draft-id]').click();await until(()=>save(p).draftChoices.length===1);
 const manualPick=save(p).draftChoices[0];while(save(p).draftChoices.length<save(p).draftRounds){const count=save(p).draftChoices.length;q(p,'#draft-prospects [data-draft-id]:not([disabled])').click();await until(()=>save(p).draftChoices.length===count+1);}assert.equal(save(p).draftChoices[0],manualPick,'Manual drafting preserves the earlier pick');
 q(p,'#draft-roster').click();q(p,'#manage-roster').click();
 for(let count=1;count<=save(p).draftRounds;count++){q(p,'#roster-groups [data-drop-id]:not([disabled])').click();q(p,'#cut-confirm').click();await until(()=>save(p).dropped.length===count)}
 q(p,'#next-season').click();await until(()=>save(p).season===3);
 assert.equal(save(p).rebuildTeam,owner);assert.equal(save(p).lineupRules,10);assert.equal(save(p).career.length,2);assert.equal(save(p).draftRounds,6);assert.deepEqual(save(p).career.map(step=>step.draft_rounds),[4,6]);saved=raw(p);p.dom.window.close();p=await restore(saved);assert.equal(p.d.querySelectorAll('#roster-groups .roster-player').length,38);assert.equal(save(p).career.length,2);
 for(const row of p.d.querySelectorAll('#roster-groups .roster-player')){const entry=Number(row.dataset.playerId.split('-').at(-2));assert.equal(Boolean(row.querySelector('.rookie-badge')),row.dataset.playerId.startsWith('rookie-')&&entry===3);}
 p.dom.window.close();
 console.log('Inline roster-cut UI checks passed: direct Roster controls, Manage roster navigation, no dialog, collapsed groups, in-season cut controls removed, confirmation/cancel/retry, server and UI minimum protection, duplicate clicks, saved cuts, 42 to 38, retained rookie QB/RB in game stats, full next season/playoffs, second draft/cuts, and Season 3 restore.');
}
(async()=>{const server=spawn(process.env.PYTHON||'python',['-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8772'],{cwd:root,stdio:['ignore','pipe','pipe']});let logs='';server.stdout.on('data',d=>logs+=d);server.stderr.on('data',d=>logs+=d);try{for(let i=0;;i++){if(server.exitCode!==null)throw new Error(logs);try{if((await fetch(base+'/api/teams')).ok)break}catch{}if(i===100)throw new Error(logs);await new Promise(r=>setTimeout(r,100))}await checks()}finally{server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
