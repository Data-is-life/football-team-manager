const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const {JSDOM} = require('jsdom');
const base = 'http://127.0.0.1:8767';
// Fresh careers use the new rules; explicit legacy queries remain untouched.
const fetch=(input,init)=>{
 const url=new URL(input,base);
 if(/^\/api\/(team|season|playoffs)\//.test(url.pathname)&&!url.searchParams.has('lineup_rules'))url.searchParams.set('lineup_rules','4');
 return globalThis.fetch(url,init);
};
async function until(check) {
  for (let i=0;i<300;i++) { if(check()) return; await new Promise(r=>setTimeout(r,10)); }
  throw new Error('Expected UI state did not arrive');
}
const fixtureSeed=1234;
async function checkUI() {
 for(const endpoint of ['/api/team/seattle','/api/season/seattle/week/1','/api/playoffs/seattle/round/0']) {
  for(const bad of ['-1','4294967296','abc']) assert.equal((await fetch(base+endpoint+'?run_seed='+bad)).status,422);
 }
 const finished=await (await fetch(base+'/api/playoffs/seattle/round/4?run_seed='+fixtureSeed)).json();
 const teams=(await (await fetch(base+'/api/teams')).json()).teams;
 const ratingsByTeam=new Map(await Promise.all(teams.map(async team=>[team.id,(await (await fetch(base+`/api/team/${team.id}?run_seed=${fixtureSeed}`)).json()).ratings])));
 const field=finished.field;
 const firstLoser=finished.rounds[0].games[0];
 const loserId=firstLoser.winner.team.id===firstLoser.home.team.id ? firstLoser.away.team.id : firstLoser.home.team.id;
 const cases=[field[0].team.id, loserId, finished.champion.team.id, teams.find(t=>!field.some(f=>f.team.id===t.id)).id];
 for(const [index,id] of cases.entries()) {
  const dom=new JSDOM(await (await fetch(base)).text(),{url:base,runScripts:'outside-only'});
  const w=dom.window, d=w.document;
  // jsdom does not implement native dialog opening/closing or focus trapping.
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  let fail=false,randomCalls=0;
  const usedSeeds=[];
  Object.defineProperty(w.crypto,'getRandomValues',{value:array=>{array[0]=fixtureSeed+1+randomCalls++;return array}});
  w.fetch=path=>{
   const url=new URL(path,base);
   if(/^\/api\/(season|playoffs)\//.test(url.pathname)) usedSeeds.push(Number(url.searchParams.get('run_seed')));
   return fail && path.startsWith('/api/playoffs/') ? Promise.resolve({ok:false}) : fetch(url);
  };
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  const menuMedia=new w.EventTarget();
  menuMedia.matches=false;
  w.matchMedia=()=>menuMedia;
  // Restore pre-rebuild careers to retain explicit bye/elimination/champion coverage.
  w.localStorage.setItem('arcade-league-save',JSON.stringify({version:7,teamId:id,runSeed:fixtureSeed,season:1,week:0,lineupRules:4,developmentStart:1,priorStandings:{},history:[],draftChoices:null,dropped:[],career:[],playoffRound:null}));
  w.eval(require('./historical-save-fixtures.cjs').allowHistoricalFixtures(fs.readFileSync(path.join(root,'app/static/app.js'),'utf8')));
  await until(()=>d.querySelector('#team-select').options.length===31);
  await until(()=>/restored/.test(d.querySelector('#save-status').textContent));
  await until(()=>!d.querySelector('#schedule-section').hidden);
  const helpTopics=['team-ratings','career-records','player-development','roster-limits','roster-cuts','starter-selection','playoff-format','draft-format','career-guide','contract','schedule-rules','tiebreakers'];
  assert.equal(d.querySelectorAll('.info-control,.info-body').length,0,'No contextual help buttons or preview surfaces remain');
  const beforeHelp=w.localStorage.getItem('arcade-league-save');
  for(const topic of helpTopics){
   const help=d.getElementById(topic+'-info');
   assert.equal(help.tagName,'SECTION');assert.equal(help.closest('[role="tabpanel"]').id,'panel-help');
   assert.ok(help.querySelector('h3').textContent.trim());
   assert.equal(help.querySelector('summary,button'),null,'Instructions are directly readable, without disclosure controls');
  }
  assert.equal(d.querySelector('#view-help').textContent,'How to Play');
  assert.equal(w.localStorage.getItem('arcade-league-save'),beforeHelp,'Reading instructions cannot alter progress');
  for(const selector of ['[role="status"]','[role="alert"]','#cut-count','#cut-confirmation','#qualification-status','#gm-legacy-note']){
   for(const node of d.querySelectorAll(selector))assert.equal(node.closest('#panel-help'),null,'Progress, warnings and action timing stay beside their actions');
  }
  assert.equal(d.querySelector('#rating-method').closest('#panel-help').id,'panel-help');
  assert.equal(d.querySelector('#development-note').closest('#panel-help').id,'panel-help');
  assert.match(d.querySelector('#rating-method').textContent,/80% starters/);
  assert.match(d.querySelector('#development-note').textContent,/Ratings change once each offseason/);
  const scheduleList=d.querySelector('#schedule');
  assert.equal(scheduleList.tagName,'OL');
  assert.equal(scheduleList.getAttribute('aria-label'),'Regular season schedule');
  assert.equal(scheduleList.children.length,17);
  [...scheduleList.children].forEach((row,i)=>{
   assert.equal(row.tagName,'LI');
   assert.equal(row.querySelector('.week').textContent,`Week ${i+1}`);
   assert.ok(row.querySelector('.schedule-matchup strong').textContent);
   assert.match(row.querySelector('.venue').getAttribute('title'),/^(Home|Away)$/);
   assert.ok(row.querySelector('.reason').textContent);
  });
  assert.equal(d.querySelectorAll('#schedule .opponent-record').length,17);
  for(const record of d.querySelectorAll('#schedule .opponent-record')) assert.equal(record.textContent,'Record: 0–0');
  assert.equal(d.querySelectorAll('.roster-player').length,38);
  assert.equal(d.querySelectorAll('.roster-group').length,10);
  const expected={QB:[2,1],WR:[4,2],TE:[2,1],RB:[2,1],OL:[8,5],K:[2,1],DL:[6,4],LB:[5,3],CB:[4,2],S:[3,2]};
  for(const [position,[count,min]] of Object.entries(expected)) {
   const group=d.querySelector(`[data-position="${position}"]`);
   assert.equal(group.querySelectorAll('.roster-player').length,count);
   assert.equal(group.querySelector('summary').textContent,`${position} · ${count} players · minimum ${min}`);
   group.open=false; assert.equal(group.open,false); group.open=true;
  }
  const api=await (await fetch(base+`/api/team/${id}?run_seed=${fixtureSeed}`)).json();
  assert.deepEqual([...d.querySelectorAll('.roster-player')].map(row=>row.dataset.playerId),api.roster.map(player=>player.id));
  function checkRatings(profile) {
   for (const rule of profile.roster_rules) {
    const group=d.querySelector(`#roster-groups .roster-group[data-position="${rule.position}"]`);
    const headings=[...group.querySelectorAll('.roster-rating-wrap th:not(.roster-cut-action)')].map(cell=>cell.textContent);
    assert.deepEqual(headings,['Depth','Player','Age','Current','Potential',...(profile.lineup_rules>=15?['Salary / term']:[])]);
    for(const player of profile.roster.filter(player=>player.position===rule.position)) {
     const cells=[...group.querySelector(`.roster-player[data-player-id="${player.id}"]`).children].filter(cell=>!cell.classList.contains('roster-cut-action'));
     assert.deepEqual([...cells].map((cell,index)=>index===1?cell.firstChild.textContent:cell.textContent),[`${player.position}${player.depth}`,player.name,String(player.age),String(player.current_rating),String(player.potential_rating),...(player.contract?[`$${(player.contract.annual_salary/1000000).toFixed(2)}M/yr · ${player.contract.years_remaining} ${player.contract.years_remaining===1?'yr':'yrs'} left`]:[])]);
     assert.equal(group.querySelector(`.roster-player[data-player-id="${player.id}"]`).dataset.starter,String(player.depth<=rule.minimum));
     assert.equal(player.current_rating,player.rating);
     assert.ok(player.potential_rating>=player.current_rating);
     assert.equal(player.rating_change,0,'Fresh careers have no prior offseason change');
    }
   }
   assert.equal(d.querySelector('#attribute-guide-list'),null);
   assert.doesNotMatch(d.querySelector('#roster-groups').textContent,/Scouting rating|Football IQ|Clutch Factor/);
  }
  checkRatings(api);
  function checkRankings(entries, managedTeam) {
   const expected=[...entries].sort((a,b)=>(b.ratings.offense+b.ratings.defense)-(a.ratings.offense+a.ratings.defense)||a.team.city.localeCompare(b.team.city)||a.team.id.localeCompare(b.team.id));
   assert.deepEqual([...d.querySelectorAll('.rankings-table th')].map(c=>c.textContent),['#','Team','Overall','Offense','Defense']);
   const rows=[...d.querySelectorAll('#rankings-rows tr')];assert.equal(rows.length,30);
   rows.forEach((row,i)=>{
    const entry=expected[i];assert.equal(row.dataset.teamId,entry.team.id);
    assert.deepEqual([...row.children].map(c=>c.textContent),[String(i+1),entry.team.city,...[((entry.ratings.offense+entry.ratings.defense)/2),entry.ratings.offense,entry.ratings.defense].map(v=>String(Math.round(v)))]);
    assert.equal(row.classList.contains('selected-team'),entry.team.id===managedTeam);
    assert.equal(row.querySelector('.team-roster-link').dataset.teamId,entry.team.id);
   });
   assert.equal(d.querySelector('#overall-rating').textContent,String(Math.round((entries.find(e=>e.team.id===managedTeam).ratings.offense+entries.find(e=>e.team.id===managedTeam).ratings.defense)/2)));
  }
  checkRankings(api.rankings,id);
  const views=['roster','gm','schedule','game','playoffs','standings','rankings','league','help'];
  assert.deepEqual([...d.querySelectorAll('.view-tab:not([hidden])')].map(tab=>tab.id),views.map(view=>`view-${view}`));
  let requests=0;
  const originalFetch=w.fetch;
  w.fetch=(...args)=>{requests++;return originalFetch(...args)};
  function checkView(id) {
   assert.equal(d.querySelectorAll('.view-tab[aria-selected="true"]').length,1);
   const section=d.querySelector(`#view-${id}`).dataset.section;
   const activeMenu=d.querySelectorAll('[data-menu-section][aria-pressed="true"]');
   assert.equal(activeMenu.length,1);
   assert.equal(activeMenu[0].dataset.menuSection,section);
   for(const tab of d.querySelectorAll('.view-tab')){
    assert.equal(tab.hasAttribute('data-outside-section'),tab.dataset.section!==section);
   }
   assert.equal(d.querySelectorAll('.view-panel:not([hidden])').length,1);
   for (const name of views) {
    const button=d.querySelector(`#view-${name}`),panel=d.querySelector(`#panel-${name}`);
    assert.equal(button.tabIndex,name===id?0:-1);
    assert.equal(button.getAttribute('aria-controls'),panel.id);
    assert.equal(panel.getAttribute('aria-labelledby'),button.id);
    assert.equal(panel.hidden,name!==id);
   }
   const controls=d.querySelector('#simulate-button').closest('.week-control');
   assert.equal(controls.closest('[hidden]'),null);
   assert.equal(controls.closest('[role="tabpanel"]'),null);
   const topMenu=d.querySelector('.topbar .career-menu');
   assert.ok(topMenu.compareDocumentPosition(controls)&w.Node.DOCUMENT_POSITION_FOLLOWING);
   const sideMenu=d.querySelector('#career-pages');
   assert.equal(sideMenu.nextElementSibling,controls.closest('.career-content'));
   assert.equal(d.querySelector('#career-pages-toggle').getAttribute('aria-controls'),sideMenu.id);
   assert.equal(d.querySelector('#overall-rating').closest('[role="tabpanel"]').id,'panel-roster');
   assert.equal(d.querySelector('#playoff-simulate').closest('[role="tabpanel"]'),null);
  }
  function go(id) {
   const tab=d.querySelector(`#view-${id}`);
   if(tab.hasAttribute('data-outside-section')){
    d.querySelector(`[data-menu-section="${tab.dataset.section}"]`).click();
    assert.equal(tab.hasAttribute('data-outside-section'),false);
   }
   tab.click();
   checkView(id);
  }
  checkView('roster');
  const pages=d.querySelector('#career-pages-toggle');
  const sideMenu=d.querySelector('#career-pages');
  menuMedia.matches=true;
  menuMedia.dispatchEvent(new w.Event('change'));
  assert.equal(pages.getAttribute('aria-expanded'),'false');
  pages.click();
  assert.equal(pages.getAttribute('aria-expanded'),'true');
  assert.equal(d.activeElement.id,'view-roster');
  d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(sideMenu.hasAttribute('data-open'),false);
  assert.equal(d.activeElement,pages);
  pages.click();
  d.querySelector('#team-name').click();
  assert.equal(pages.getAttribute('aria-expanded'),'false');
  assert.equal(d.activeElement,pages);
  pages.click();
  const franchiseMenu=d.querySelector('[data-menu-section="franchise"]');
  franchiseMenu.focus();
  franchiseMenu.click();
  assert.equal(pages.getAttribute('aria-expanded'),'false');
  assert.equal(d.activeElement,franchiseMenu);
  pages.click();
  go('gm');
  assert.equal(pages.getAttribute('aria-expanded'),'false');
  assert.equal(d.activeElement.id,'panel-gm');
  menuMedia.matches=false;
  menuMedia.dispatchEvent(new w.Event('change'));
  for(const view of views) go(view);
  assert.equal(requests,0,'Switching views must not fetch or reset the season');
  const rankingsSave=w.localStorage.getItem('arcade-league-save');
  w.renderRankings([{team:{id:'z',city:'Zulu'},ratings:{offense:75,defense:76}},{team:{id:'a',city:'Alpha'},ratings:{offense:76,defense:75}}]);
  assert.deepEqual([...d.querySelectorAll('#rankings-rows tr')].map(row=>[row.children[1].textContent,row.children[2].textContent]),[['Alpha','76'],['Zulu','76']]);
  assert.equal(w.localStorage.getItem('arcade-league-save'),rankingsSave);
  w.renderRankings(api.rankings);checkRankings(api.rankings,id);
  for(const view of ['game','league','standings','playoffs']) assert.equal(d.querySelector(`#${view}-empty`).hidden,false);
  function key(from,key,to) {
   const button=d.querySelector(`#view-${from}`);button.focus();
   button.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
   checkView(to);assert.equal(d.activeElement.id,`view-${to}`);
  }
  go('roster');
  key('roster','ArrowUp','gm');
  key('gm','Home','roster');
  go('schedule');
  key('schedule','End','playoffs');
  key('playoffs','ArrowDown','schedule');
  key('schedule','ArrowDown','game');
  go('standings');
  key('standings','ArrowUp','league');
  d.querySelector('[data-menu-section="franchise"]').click();
  checkView('roster');
  d.querySelector('[data-menu-section="help"]').click();
  checkView('help');
  assert.equal(requests,0,'Switching menu sections does not fetch');
  const rosterGroup=d.querySelector('.roster-group');rosterGroup.open=false;
  go('schedule');go('roster');assert.equal(rosterGroup.open,false);
  go('league');
  d.querySelector('#change-team-button').click();d.querySelector('#cancel-team-change').click();checkView('league');
  function checkLeagueContent() {
   for(const [buttonId,contentId] of [['league-results-toggle','league-results'],['standings-toggle','group-standings'],['league-standings-toggle','league-standings-rows']]) {
    assert.equal(d.getElementById(buttonId),null);
    assert.equal(d.getElementById(contentId).hidden,false);
   }
  }
  checkLeagueContent();
  function checkEfficiency(root,box) {
   const sections=root.querySelectorAll('.stat-section');
   assert.deepEqual([...sections].map(section => {
    const scroll = section.querySelector('.table-wrap');
    assert.equal(scroll.tabIndex, 0);
    assert.equal(scroll.getAttribute('role'), 'region');
    return scroll.getAttribute('aria-label');
   }), ['Passing stats', 'Rushing stats', 'Receiving stats', 'Kicking stats']);
   const fields=[['completion_percentage','yards_per_attempt','passer_rating'],['yards_per_carry'],['yards_per_reception']];
   const indexes=[[3,5,8],[3],[3]];
   ['passing','rushing','receiving'].forEach((key,i)=>{
    const rows=sections[i].querySelectorAll('tbody tr');
    box[key].forEach((row,j)=>fields[i].forEach((field,k)=>{
     const value=row[field];
     assert.equal(rows[j].children[indexes[i][k]].textContent,value==null?'—':value.toFixed(1)+(field==='completion_percentage'?'%':''));
    }));
   });
  }
  function checkKicking(root,box) {
   const table=root.querySelectorAll('.stat-section')[3];
   assert.deepEqual([...table.querySelectorAll('th')].map(cell=>cell.textContent),['Player','FGM','FGA','FG%','Long FG','XPM','XPA','Pts']);
   const rows=table.querySelectorAll('tbody tr');
   box.kicking.forEach((row,index)=>{
    const values=[row.player,String(row.field_goals_made),String(row.field_goals_attempted),row.field_goal_percentage==null?'—':`${row.field_goal_percentage.toFixed(1)}%`,row.longest_field_goal==null?'—':`${row.longest_field_goal} yd`,String(row.extra_points_made),String(row.extra_points_attempted),String(row.kicking_points)];
    assert.deepEqual([...rows[index].children].map(cell=>cell.textContent),values);
   });
  }
  function checkRoster(snapshot,competition) {
   const before=[...d.querySelectorAll('.roster-group')].map(group=>group.open);
   const mode=d.querySelector('#roster-stats-button'),filter=d.querySelector('#roster-competition');
   mode.click();filter.value=competition;filter.dispatchEvent(new w.Event('change'));
   assert.equal(mode.getAttribute('aria-pressed'),'true');
   assert.equal(d.querySelector('#roster-ratings-button').getAttribute('aria-pressed'),'false');
   assert.equal(d.querySelector('#roster-competition-control').hidden,false);
   assert.match(d.querySelector('#roster-stats-status').textContent,new RegExp(`${snapshot.games} team game`));
   const schemas={
    OL:[['blocking','pass_block_snaps'],['blocking','run_block_snaps'],['blocking','sacks_allowed']],
    ...Object.fromEntries(['DL','LB','CB','S'].map(position=>[position,[['defense','snaps'],['defense','tackles'],['defense','sacks'],['defense','interceptions']]])),
    QB:[['passing','completions'],['passing','attempts'],['passing','completion_percentage'],['passing','yards'],['passing','touchdowns'],['passing','interceptions'],['passing','yards_per_attempt'],['passing','passer_rating']],
    RB:[['rushing','attempts'],['rushing','yards'],['rushing','yards_per_carry'],['rushing','touchdowns'],['receiving','receptions'],['receiving','yards'],['receiving','yards_per_reception'],['receiving','touchdowns']],
    WR:[['receiving','receptions'],['receiving','yards'],['receiving','yards_per_reception'],['receiving','touchdowns']],
    TE:[['receiving','receptions'],['receiving','yards'],['receiving','yards_per_reception'],['receiving','touchdowns']],
    K:[['kicking','field_goals_made'],['kicking','field_goals_attempted'],['kicking','field_goal_percentage'],['kicking','longest_field_goal'],['kicking','extra_points_made'],['kicking','extra_points_attempted'],['kicking','kicking_points']]
   };
   for(const player of api.roster) {
    const group=d.querySelector(`.roster-group[data-position="${player.position}"]`);
    const schema=schemas[player.position];
    if(!schema) {
     assert.equal(group.querySelector('.roster-rating-wrap').hidden,false);
     assert.equal(group.querySelector('.roster-untracked-note').hidden,false);
     assert.equal(group.querySelector('.roster-stats-wrap').hidden,true);
     continue;
    }
    assert.equal(group.querySelector('.roster-rating-wrap').hidden,true);
    assert.equal(group.querySelector('.roster-untracked-note').hidden,true);
    assert.equal(group.querySelector('.roster-stats-wrap').hidden,false);
    const total=snapshot.players.find(row=>row.player_id===player.id);
    const cells=group.querySelector(`.roster-season-player[data-player-id="${player.id}"]`).children;
    assert.equal(cells[0].textContent,String(player.depth));assert.equal(cells[1].textContent,player.name);
    assert.equal(cells[2].textContent,String(player.age));
    assert.equal(group.querySelectorAll('.roster-season-table th')[2].textContent,'Age');
    schema.forEach(([category,field],i)=>{
     const value=total[category][field];
     const expected=value==null?'—':field.includes('percentage')?`${value.toFixed(1)}%`:field==='longest_field_goal'?`${value} yd`:field.startsWith('yards_per_')||field==='passer_rating'?value.toFixed(1):String(value);
     assert.equal(cells[i+3].textContent,expected,`${player.id} ${category}.${field}`);
    });
   }
   assert.equal(d.querySelectorAll('#roster-groups .roster-season-player').length,38);
   assert.equal(d.querySelector('#roster-stats-note').hidden,false);
   assert.deepEqual([...d.querySelectorAll('.roster-group')].map(group=>group.open),before);
  }
  const initialRequests=requests;
  go('roster');checkRoster(api.roster_stats,'regular');checkRoster(api.roster_stats,'playoffs');
  assert.equal(requests,initialRequests,'Roster controls must not fetch or simulate games');
  d.querySelector('#roster-ratings-button').click();
  assert.equal(d.querySelector('#roster-competition-control').hidden,true);
  assert.equal(d.querySelector('#roster-stats-status').hidden,true);
  go('schedule');
  const start=d.querySelector('#playoffs-start'), advance=d.querySelector('#playoff-simulate');
  assert.equal(start.hidden,true);
  assert.equal(d.querySelector('#simulate-button').hidden,false);assert.equal(d.querySelector('#simulate-season').hidden,false);assert.equal(advance.hidden,true);assert.equal(d.querySelector('#draft-button').hidden,true);
  let invalidCalls=0;const phaseFetch=w.fetch;w.fetch=(...args)=>{invalidCalls++;return phaseFetch(...args)};await w.loadPlayoffRound(0);assert.equal(invalidCalls,0,'Playoffs cannot start before Week 17');w.fetch=phaseFetch;
  for(let week=1;week<=17;week++) {
   const selected=views[(week-1)%views.length];go(selected);
   if (week===1 && index===0) {
    const previous=w.fetch;w.fetch=()=>Promise.resolve({ok:false});
    d.querySelector('#simulate-button').click();
    await until(()=>!d.querySelector('#error').hidden && !d.querySelector('#simulate-button').disabled);
    checkView(selected);assert.equal(d.querySelectorAll('#schedule .completed').length,0);
    w.fetch=previous;
   }
   d.querySelector('#simulate-button').click();
   await until(()=>d.querySelector('#simulate-button').textContent===(week===17?'Regular season complete':`Simulate Week ${week+1}`));
   assert.equal(start.hidden,week!==17);
   assert.equal(d.querySelector('#simulate-button').hidden,week===17);assert.equal(d.querySelector('#simulate-season').hidden,week===17);
   assert.equal(d.querySelector('#draft-button').hidden,true);
   checkView(selected);
   assert.match(d.querySelector('#season-status').textContent,new RegExp(`Week ${week} final:`));
   for(const name of ['game','league','standings']) assert.equal(d.querySelector(`#${name}-empty`).hidden,true);
   checkLeagueContent();
   assert.equal(d.querySelectorAll('#league-results article').length,14);
   assert.equal(d.querySelectorAll('#group-standings article').length,6);
   assert.match(d.querySelector('#league-results-title').textContent,new RegExp(`Week ${week}$`));
   const weekData=await (await fetch(base+`/api/season/${id}/week/${week}?season=1&run_seed=${fixtureSeed}`)).json();
   const leagueRows = [...d.querySelectorAll('#league-standings-rows tr')];
   assert.equal(leagueRows.length, 30);
   const seedByTeam = new Map(weekData.standings.playoff_race.map(row => [row.team.id, row]));
   const recordByTeam = new Map(weekData.standings.groups.flatMap(group => group.teams)
    .map(row => [row.team.id, row.record]));
   assert.equal(d.querySelector('#league-seed-heading').textContent, week === 17 ? 'Playoff seed' : 'Projected seed');
   assert.equal(d.querySelectorAll('#league-standings-rows .bye-pill').length, 2);
   leagueRows.forEach((row, index) => {
    const teamId = row.querySelector('button').dataset.teamId;
    const seed = seedByTeam.get(teamId);
    assert.equal(teamId, weekData.standings.league_order[index]);
    assert.equal(row.cells[0].textContent, String(index + 1));
    assert.equal(row.cells[3].textContent, recordByTeam.get(teamId));
    assert.equal(row.cells[5].textContent.trim(), seed
     ? `${seed.seed} · ${seed.qualification}${seed.bye ? ' Bye' : ''}` : '—');
    assert.equal(row.classList.contains('selected-team'), teamId === id);
   });
   if(index===0 && week===1) {
    go('standings');
    const links=[...d.querySelectorAll('#group-standings .team-roster-link')];
    assert.equal(links.length,30);
    assert.deepEqual(new Set(links.map(button=>button.dataset.teamId)),new Set(teams.map(team=>team.id)));
    const before={roster:d.querySelector('#roster-groups').innerHTML,team:d.querySelector('#team-name').textContent,record:d.querySelector('#season-record').textContent,week:d.querySelector('#simulate-button').textContent,seedCalls:randomCalls};
    const dialog=d.querySelector('#team-roster-dialog');
    const target=links.find(button=>button.dataset.teamId!==id && !seedByTeam.has(button.dataset.teamId));
    target.click();
    await until(()=>d.querySelectorAll('#scout-groups .roster-player').length===38);
    assert.equal(dialog.open,true);
    checkView('standings');
    const profile=await (await fetch(base+`/api/team/${target.dataset.teamId}?run_seed=${fixtureSeed}`)).json();
    assert.equal(d.querySelector('#scout-title').textContent,`${profile.team.city} roster`);
    assert.match(d.querySelector('#scout-status').textContent,new RegExp(`Offense ${Math.round(profile.ratings.offense)} · Defense ${Math.round(profile.ratings.defense)}`));
    for(const player of profile.roster) {
     const row=d.querySelector(`#scout-groups [data-player-id="${player.id}"]`);
     assert.ok(row);
     const rule=profile.roster_rules.find(rule=>rule.position===player.position);
     assert.deepEqual([...row.children].map(cell=>cell.textContent),[`${player.position}${player.depth}`,player.name,String(player.age),String(player.current_rating),String(player.potential_rating),...(player.contract?[`$${(player.contract.annual_salary/1000000).toFixed(2)}M/yr · ${player.contract.years_remaining} ${player.contract.years_remaining===1?'yr':'yrs'} left`]:[])]);
    }
    d.querySelector('#scout-close').click();
    assert.equal(dialog.open,false);
    assert.equal(d.querySelector('#scout-groups').children.length,0);
    const beforeLeagueScout = w.localStorage.getItem('arcade-league-save');
    const leagueLink = d.querySelector(`#league-standings-rows button[data-team-id="${profile.team.id}"]`);
    assert.ok(leagueLink, 'Teams outside the playoff field can be scouted from league standings');
    leagueLink.click();
    assert.equal(dialog.open, true);
    await until(() => d.querySelectorAll('#scout-groups .roster-player').length === profile.roster.length);
    assert.equal(d.querySelector('#scout-title').textContent, `${profile.team.city} roster`);
    assert.deepEqual([...d.querySelectorAll('#scout-groups .roster-player')].map(row => row.dataset.playerId),
     profile.roster.map(player => player.id));
    d.querySelector('#scout-close').click();
    checkView('standings');
    assert.equal(w.localStorage.getItem('arcade-league-save'), beforeLeagueScout);
    go('rankings');
    const beforeRankingsScout=w.localStorage.getItem('arcade-league-save');
    d.querySelector(`#rankings-rows button[data-team-id="${target.dataset.teamId}"]`).click();
    await until(()=>d.querySelectorAll('#scout-groups .roster-player').length===38);
    checkView('rankings');
    assert.ok(d.querySelector('#scout-status').textContent.includes(`Overall ${Math.round((profile.ratings.offense+profile.ratings.defense)/2)}`));
    d.querySelector('#scout-close').click();assert.equal(w.localStorage.getItem('arcade-league-save'),beforeRankingsScout);go('standings');
    // Failed inspection can retry without disturbing the managed team.
    const realFetch=w.fetch;
    w.fetch=url=>url.startsWith(`/api/team/${target.dataset.teamId}?run_seed=${fixtureSeed}&`)?Promise.resolve({ok:false}):realFetch(url);
    target.click();await until(()=>!d.querySelector('#scout-retry').hidden);
    assert.equal(dialog.open,true);
    w.fetch=realFetch;d.querySelector('#scout-retry').click();
    await until(()=>d.querySelectorAll('#scout-groups .roster-player').length===38);
    d.querySelector('#scout-close').click();
    // A late response from a closed inspection must not replace the next roster.
    let release;
    w.fetch=url=>url.startsWith(`/api/team/${target.dataset.teamId}?run_seed=${fixtureSeed}&`)?Promise.resolve({ok:true,json:()=>new Promise(resolve=>{release=()=>resolve(profile);})}):realFetch(url);
    target.click();await until(()=>Boolean(release));d.querySelector('#scout-close').click();
    const ownLink=links.find(button=>button.dataset.teamId===id);
    ownLink.click();await until(()=>d.querySelectorAll('#scout-groups .roster-player').length===38);
    release();await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual([...d.querySelectorAll('#scout-groups .roster-player')].map(row=>row.dataset.playerId),api.roster.map(player=>player.id));
    d.querySelector('#scout-close').click();w.fetch=realFetch;
    assert.deepEqual({roster:d.querySelector('#roster-groups').innerHTML,team:d.querySelector('#team-name').textContent,record:d.querySelector('#season-record').textContent,week:d.querySelector('#simulate-button').textContent,seedCalls:randomCalls},before);
    go(selected);
   }
   assert.equal(d.querySelector('#gm-regular').textContent,`${weekData.record.wins}–${weekData.record.losses}–${weekData.record.ties}`);
   assert.equal(d.querySelector('#gm-appearances').textContent,String(week===17&&weekData.standings.playoff_race.some(entry=>entry.team.id===id)?1:0));
   assert.equal(d.querySelector('#gm-playoffs').textContent,'0–0');assert.equal(d.querySelector('#gm-championships').textContent,'0');
   const qualification=d.querySelector('#qualification-status');
   assert.equal(qualification.hidden,week<17,'Qualification is only announced after the regular season');
   assert.equal(qualification.getAttribute('role'),'status');
   if(week<17){assert.equal(qualification.textContent,'');assert.equal(qualification.dataset.outcome,'neutral');}
   else{
    const seed=weekData.standings.playoff_race.find(entry=>entry.team.id===id);
    assert.equal(qualification.dataset.outcome,seed?'win':'loss');
    assert.match(qualification.textContent,seed?/Congratulations!.*qualified/:/missed/);
    assert.doesNotMatch(qualification.textContent,/Sorry/);
    assert.match(qualification.textContent,new RegExp(`Final record: ${weekData.record.wins}–${weekData.record.losses}${weekData.record.ties?'–'+weekData.record.ties:''}`));
    if(seed){assert.ok(qualification.textContent.includes(`seed #${seed.seed} (${seed.qualification})`));assert.equal(qualification.textContent.includes('first-round bye'),seed.bye);}
   }
   checkRankings(weekData.standings.groups.flatMap(group=>group.teams),id);
   const groupCards=d.querySelectorAll('#group-standings .standings-card');
   weekData.standings.groups.forEach((group,i)=>{
    assert.deepEqual([...groupCards[i].querySelectorAll('th')].map(cell=>cell.textContent),['#','Team','W','L','T','PF','PA','Diff','Home','Away','Streak']);
    const rows=groupCards[i].querySelectorAll('tbody tr');
    assert.equal(rows.length,5);
    group.teams.forEach((team,j)=>{
     const ratings=ratingsByTeam.get(team.team.id),cells=rows[j].children;
     assert.equal(cells[1].querySelector('.team-roster-link').dataset.teamId,team.team.id);
     assert.ok(cells[1].textContent.startsWith(team.team.city));
     assert.equal(cells[1].querySelector('.standings-team-ratings').textContent,`OVR ${Math.round((ratings.offense+ratings.defense)/2)} · O ${Math.round(ratings.offense)} · D ${Math.round(ratings.defense)}`);
     const differential = team.points_for - team.points_against;
     const signedDifferential = differential > 0 ? `+${differential}` : String(differential);
     assert.deepEqual([...cells].slice(2).map(cell=>cell.textContent),
      [team.wins,team.losses,team.ties,team.points_for,team.points_against,signedDifferential,team.home_record,team.away_record,team.streak].map(String));
     const scroll=groupCards[i].querySelector('.mini-table-wrap');
     assert.equal(scroll.tabIndex,0);assert.equal(scroll.getAttribute('aria-label'),`${group.group} standings`);
     assert.equal(groupCards[i].querySelectorAll('th[scope="col"]').length,11);
     assert.equal(rows[j].classList.contains('selected-team'),team.team.id===id);
    });
   });
   const history=weekData.game_results;
   go('roster');checkRoster(weekData.roster_stats,'regular');checkRoster(api.roster_stats,'playoffs');go(selected);
   const cards=d.querySelectorAll('#schedule .schedule-row');
   const opponentRows=new Map(weekData.standings.groups.flatMap(group=>group.teams).map(row=>[row.team.id,row]));
   cards.forEach(card=>{
    const row=opponentRows.get(card.dataset.opponentId);
    assert.ok(row,'Schedule opponents must match real standings teams');
    assert.equal(card.querySelector('.opponent-record').textContent,`Record: ${row.wins}–${row.losses}${row.ties?`–${row.ties}`:''}`);
    assert.equal(row.wins+row.losses+row.ties,week);
   });
   assert.equal(d.querySelectorAll('#schedule .completed').length,week);
   history.forEach((game,i)=> {
    assert.equal(cards[i].querySelector('.game-final').textContent,`${game.outcome} · ${game.team_score}–${game.opponent_score}${game.overtime ? ' · OT' : ''}`);
    assert.match(cards[i].querySelector('.game-final').getAttribute('aria-label'),/Win|Loss|Tie/);
   });
   for(let i=week;i<17;i++) assert.equal(cards[i].querySelector('.game-final').textContent,'Not played');
   assert.match(d.querySelector('#team-comparison').textContent,/Total plays/);
   const result=weekData.result;
   for (const side of ['away','home']) {
    d.querySelector(`#${side}-tab`).click();
    checkEfficiency(d.querySelector('#player-stats'),result[side]);
    checkKicking(d.querySelector('#player-stats'),result[side]);
    assert.equal(d.querySelector(`#${side}-tab`).getAttribute('aria-pressed'),'true');
   }
   checkRatings(api);
   const tables=d.querySelectorAll('#player-stats tbody');
   assert.equal(tables[1].children.length,2);
   assert.equal(tables[2].children.length,8);
  }
  const regularFinal=(await (await fetch(base+`/api/season/${id}/week/17?season=1&run_seed=${fixtureSeed}`)).json()).roster_stats;
  const record=d.querySelector('#season-record').textContent;
  const qualificationText=d.querySelector('#qualification-status').textContent;
  assert.match(d.querySelector('#playoffs-empty p').textContent,/field is set/);
  go('roster');
  if(index===0) {
   fail=true;start.click();
   await until(()=>!d.querySelector('#error').hidden && !start.disabled);
   assert.equal(start.hidden,false);
   assert.equal(d.querySelector('#postseason-section').hidden,true);
   fail=false;
  }
  start.click();
  await until(()=>!d.querySelector('#postseason-section').hidden);
  assert.equal(start.hidden,true);
  const checkpointBeforeReplay=w.localStorage.getItem('arcade-league-save');let replayCalls=0;const afterFieldFetch=w.fetch;w.fetch=(...args)=>{replayCalls++;return afterFieldFetch(...args)};
  start.hidden=false;start.click();start.hidden=true;await w.loadPlayoffRound(0);assert.equal(replayCalls,0,'A hidden reveal action cannot rewind the bracket');assert.equal(w.localStorage.getItem('arcade-league-save'),checkpointBeforeReplay);w.fetch=afterFieldFetch;
  assert.equal(advance.textContent,'Simulate Wild Card');
  checkView('playoffs');assert.equal(advance.hidden,false);
  assert.equal(d.querySelector('#playoffs-empty').hidden,true);
  if(index===0) assert.match(d.querySelector('#postseason-status').textContent,/bye/);
  if(index===3) assert.match(d.querySelector('#postseason-status').textContent,/missed/);
  assert.equal(d.querySelector('#postseason-status').dataset.outcome,'neutral');
  function checkPlayoffHighlight(state) {
   function checkGames(selector,games) {
    const cards=d.querySelectorAll(`${selector} .playoff-game-card`);
    assert.equal(cards.length,games.length);
    games.forEach((game,i)=>{
     const rows=cards[i].querySelectorAll('.league-team');
     ['away','home'].forEach((side,j)=>{
      const selected=game[side].team.id===id;
      assert.equal(rows[j].classList.contains('playoff-team-selected'),selected);
      assert.equal(rows[j].querySelector('.playoff-team-name').dataset.teamId,game[side].team.id);
      assert.equal(rows[j].querySelectorAll('.your-team-badge').length,selected?1:0);
      assert.equal(rows[j].classList.contains('winner'),Boolean(game.result && game.winner.team.id===game[side].team.id));
      assert.equal(rows[j].querySelector('strong').textContent,game.result?String(game.result[side].score):'');
     });
     assert.match(cards[i].querySelector('.control-label').textContent,game.result?(game.result.overtime?/Final · OT/:/Final/):game.neutral_site?/Neutral-site championship/:/Higher seed hosts/);
    });
   }
   const columns=d.querySelectorAll('#playoff-bracket .bracket-round');
   assert.equal(columns.length,4);
   assert.deepEqual([...columns].map(column=>column.querySelector('h3').textContent),['Wild Card','Quarterfinals','Semifinals','Championship']);
   assert.equal(d.querySelector('.bracket-scroll').tabIndex,0);
   assert.match(d.querySelector('#bracket-format').textContent,/Reseeded after every round/);
   columns.forEach((column,i)=>{
    const number=i+1, completed=state.rounds.find(round=>round.number===number);
    const upcoming=state.upcoming?.number===number?state.upcoming:null;
    const known=completed||upcoming;
    checkGames(`#playoff-bracket [data-round="${number}"]`,known?.games??[]);
    assert.equal(column.querySelector('.bracket-round-status').textContent,completed?'Complete':upcoming?'Up next':'Awaiting reseeding');
    const placeholders=column.querySelectorAll('.bracket-placeholder');
    assert.equal(placeholders.length,known?0:[6,4,2,1][i]);
    placeholders.forEach(card=>assert.equal(card.querySelectorAll('[data-team-id]').length,0,'Future opponents must not be predicted before reseeding'));
   });
   const latestOwn=state.rounds.flatMap(round=>round.games)
    .filter(game=>game.home.team.id===id||game.away.team.id===id).at(-1);
   if(latestOwn) checkGames('#your-playoff-game',[latestOwn]);
   const byes=d.querySelectorAll('#playoff-bracket .bracket-bye .playoff-team-name');
   const expectedByes=state.field.filter(entry=>entry.bye);
   assert.equal(byes.length,2);
   byes.forEach((row,i)=>{
    assert.equal(row.dataset.teamId,expectedByes[i].team.id);
    assert.equal(row.querySelectorAll('.your-team-badge').length,row.dataset.teamId===id?1:0);
   });
  }
  checkPlayoffHighlight(await (await fetch(base+`/api/playoffs/${id}/round/0?run_seed=${fixtureSeed}`)).json());
  let previousOwnRound=0, previousBoxOpen=false;
  for(let round=1;round<=4;round++) {
   if(index===0 && round===2) {
    fail=true;advance.click();
    await until(()=>!d.querySelector('#error').hidden && !advance.disabled);
    assert.equal(advance.textContent,'Simulate Quarterfinals');
    fail=false;
   }
   go('schedule');advance.click();
   const labels=['','Simulate Quarterfinals','Simulate Semifinals','Simulate Championship','Postseason complete'];
   await until(()=>advance.textContent===labels[round]);
   checkView('playoffs');
   const state=await (await fetch(base+`/api/playoffs/${id}/round/${round}?run_seed=${fixtureSeed}`)).json();
   checkPlayoffHighlight(state);
   assert.equal(advance.hidden,state.postseason_complete);assert.equal(start.hidden,true);
   assert.equal(d.querySelector('#simulate-button').hidden,true);assert.equal(d.querySelector('#simulate-season').hidden,true);
   assert.equal(d.querySelector('#draft-button').hidden,!state.postseason_complete);
   assert.equal(d.querySelector('#starter-editor'),null);assert.equal(d.querySelector('#auto-starters'),null);
   go('roster');checkRoster(state.roster_stats,'playoffs');checkRoster(regularFinal,'regular');checkRoster(state.roster_stats,'playoffs');go('playoffs');
   const ownRound=state.rounds.findLast(r=>r.games.some(g=>g.home.team.id===id||g.away.team.id===id));
   const latestOwn=ownRound?.games.find(g=>g.home.team.id===id||g.away.team.id===id);
   const outcome=d.querySelector('#postseason-status');
   const expectedOutcome=!state.qualified?'neutral':latestOwn?(latestOwn.winner.team.id===id?'win':'loss'):'neutral';
   assert.equal(outcome.dataset.outcome,expectedOutcome);
   if(expectedOutcome==='win') assert.match(outcome.textContent,/Congratulations!/);
   if(expectedOutcome==='loss') assert.match(outcome.textContent,/Sorry!.*eliminated/);
   if(expectedOutcome==='neutral') assert.doesNotMatch(outcome.textContent,/Congratulations!|Sorry!/);
   const holder=d.querySelector('#your-playoff-game');
   assert.equal(holder.hidden,!latestOwn,'Keep the last team game visible as later rounds finish');
   assert.equal(d.querySelectorAll('#playoff-bracket .playoff-game-card').length,state.rounds.reduce((sum,r)=>sum+r.games.length,0)+(state.upcoming?.games.length??0));
   if(latestOwn) {
    assert.equal(holder.querySelector('h3').textContent,`Your ${ownRound.name} game · ${expectedOutcome==='win'?'Win':'Loss'}`);
    const box=holder.querySelector('details');
    assert.equal(box.open,ownRound.number===previousOwnRound && previousBoxOpen,
     'Keep the box score disclosure state when advancing without a new team game');
    box.open=round!==3;
    previousOwnRound=ownRound.number;
    previousBoxOpen=box.open;
    const stats=holder.querySelector('.player-stats');
    const teamResult=latestOwn.result[latestOwn.home.team.id===id?'home':'away'];
    checkEfficiency(stats,teamResult);
    checkKicking(stats,teamResult);
   }
   if(state.eliminated) assert.match(d.querySelector('#postseason-status').textContent,/eliminated/);
   assert.equal(d.querySelector('#season-record').textContent,record);
   assert.equal(d.querySelector('#franchise-setup').hidden,true);
  }
  assert.equal(advance.disabled,true);assert.equal(d.querySelector('#qualification-status').textContent,qualificationText,'Regular-season qualification remains accurate through the playoffs');
  assert.match(d.querySelector('#champion-banner').textContent,new RegExp(finished.champion.team.city));
  if(index===2) assert.match(d.querySelector('#postseason-status').textContent,/champions/);
  go('standings');
  d.querySelector('#change-team-button').click();
  d.querySelector('#cancel-team-change').click();
  checkView('standings');
  assert.equal(d.querySelector('#roster-stats-button').getAttribute('aria-pressed'),'true');
  assert.equal(d.querySelector('#roster-competition').value,'playoffs');
  assert.equal(advance.textContent,'Postseason complete');
  checkLeagueContent();
  d.querySelector('#change-team-button').click();
  assert.equal(randomCalls,0,'Tab changes, weeks, rounds, retries and cancel must retain the run seed');
  assert.ok(usedSeeds.length>0 && usedSeeds.every(seed=>seed===fixtureSeed));
  d.querySelector('#team-select').value='seattle';
  const realFetch=w.fetch;
  const previousRoster=d.querySelector('#roster-groups').innerHTML;
  w.fetch=()=>Promise.resolve({ok:false});
  d.querySelector('#team-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
  await until(()=>!d.querySelector('#error').hidden && !d.querySelector('#team-form button[type=submit]').disabled);
  assert.equal(randomCalls,1,'A failed start can draw a candidate seed without replacing the active run');
  assert.equal(d.querySelector('#roster-groups').innerHTML,previousRoster);
  assert.equal(d.querySelector('#season-record').textContent,record);
  w.fetch=realFetch;
  d.querySelector('#team-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
  await until(()=>!d.querySelector('#schedule-section').hidden);
  assert.equal(d.querySelector('#postseason-section').hidden,true);
  assert.equal(d.querySelectorAll('#schedule .completed').length,16);
  assert.equal(d.querySelector('#postseason-status').dataset.outcome,'neutral');
  assert.equal(d.querySelector('#postseason-status').textContent,'');
  assert.equal(d.querySelector('#gm-regular').textContent,'0–0–0');
  assert.equal(d.querySelector('#roster-ratings-button').getAttribute('aria-pressed'),'true');
  assert.equal(d.querySelector('#roster-competition').value,'regular');
  const freshProfile=await (await fetch(base+`/api/team/seattle?run_seed=${fixtureSeed+2}&lineup_rules=60&rebuild_team=seattle`)).json();
  const oldSeattle=await (await fetch(base+`/api/team/seattle?run_seed=${fixtureSeed}`)).json();
  assert.match(d.querySelector('#team-rating-guide').textContent,/Missing slots contribute zero.*Offense.*Defense/);
  checkRatings(freshProfile);
  checkRankings(freshProfile.rankings,'seattle');
  assert.equal(freshProfile.roster.reduce((total,p)=>total+p.contract.annual_salary,0),freshProfile.payroll.total);
  assert.ok(freshProfile.payroll.total>=freshProfile.payroll.floor&&freshProfile.payroll.total<=freshProfile.payroll.cap);
  assert.equal(freshProfile.payroll.below_floor,0);
  const badDeals=freshProfile.roster.filter(p=>p.contract.category==='inherited_bad');
  assert.equal(badDeals.length,3);assert.ok(badDeals.every(p=>p.current_rating<70&&p.contract.fully_guaranteed));
  assert.ok(badDeals.every(p=>p.contract.years===2&&p.contract.expires_after_season===2));
  assert.ok(d.querySelector('#payroll-status').textContent.includes('Season 1 payroll $'+(freshProfile.payroll.total/1e6).toFixed(2)+'M'));

  assert.notDeepEqual(freshProfile.roster.map(player=>player.name),oldSeattle.roster.map(player=>player.name));
  assert.deepEqual([...d.querySelectorAll('#roster-groups .roster-player')].map(row=>row.children[1].firstChild.textContent),freshProfile.roster.map(player=>player.name));
  assert.equal(d.querySelector('#offense-rating').textContent,String(Math.round(freshProfile.ratings.offense)));
  assert.equal(d.querySelector('#defense-rating').textContent,String(Math.round(freshProfile.ratings.defense)));
  go('roster');
  // The new roster has Seattle IDs, so inspect zero totals directly after switching teams.
  d.querySelector('#roster-stats-button').click();
  assert.match(d.querySelector('#roster-stats-status').textContent,/16 team games/);
  assert.equal(d.querySelector('#career-start-note').hidden,false);
  go('schedule');
  checkView('schedule');
  assert.equal(advance.hidden,true);
  for(const view of ['playoffs']) assert.equal(d.querySelector(`#${view}-empty`).hidden,false);
  assert.match(d.querySelector('#season-status').textContent,/before Week 17/);assert.equal(d.querySelector('#qualification-status').hidden,true);assert.equal(d.querySelector('#qualification-status').textContent,'');
  checkLeagueContent();
  assert.equal(d.querySelectorAll('#schedule .game-final').length,17);
  assert.equal(start.hidden,true);
  assert.equal(d.querySelectorAll('.roster-player').length,35);
  assert.equal(d.querySelectorAll('.roster-group').length,10);
  assert.equal(randomCalls,2,'Starting another season gets a fresh seed');
  d.querySelector('#simulate-button').click();
  await until(()=>d.querySelector('#simulate-button').textContent==='Regular season complete');
  assert.equal(usedSeeds.at(-1),fixtureSeed+2);
  const freshGame=await (await fetch(base+`/api/season/seattle/week/17?run_seed=${fixtureSeed+2}&lineup_rules=60&rebuild_team=seattle`)).json();
  assert.equal(d.querySelector('#season-record').textContent,`${freshGame.record.wins}–${freshGame.record.losses}${freshGame.record.ties?`–${freshGame.record.ties}`:''}`);
  assert.equal(d.querySelector('#schedule .game-final').textContent,`${freshGame.game_results[0].outcome} · ${freshGame.game_results[0].team_score}–${freshGame.game_results[0].opponent_score}${freshGame.game_results[0].overtime?' · OT':''}`);
  if(index===0) {
   d.querySelector('#change-team-button').click();d.querySelector('#team-select').value='seattle';d.querySelector('#team-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
   await until(()=>!d.querySelector('#schedule-section').hidden && d.querySelector('#simulate-button').textContent==='Simulate Week 17');
   const oldData=await (await fetch(base+`/api/season/seattle/week/17?run_seed=${fixtureSeed+3}&lineup_rules=6&rebuild_team=seattle`)).json();
   const live=w.fetch;let release;
   w.fetch=path=>path.startsWith('/api/season/') && new URL(path,base).pathname.endsWith('/17') ? Promise.resolve({ok:true,json:()=>new Promise(resolve=>{release=()=>resolve(oldData)})}) : live(path);
   d.querySelector('#simulate-button').click();await until(()=>Boolean(release));
   d.querySelector('#change-team-button').click();
   d.querySelector('#team-select').value='seattle';
   d.querySelector('#team-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
   await until(()=>!d.querySelector('#schedule-section').hidden && d.querySelector('#simulate-button').textContent==='Simulate Week 17');
   release();await new Promise(resolve=>setImmediate(resolve));
   assert.equal(d.querySelector('#simulate-button').textContent,'Simulate Week 17','A late response from the old run must not overwrite the new run');
   assert.equal(d.querySelector('#gm-regular').textContent,'0–0–0');
   assert.equal(d.querySelectorAll('#schedule .completed').length,16);
   w.fetch=live;
  }
  const zero={passing:[{player:'QB',completions:0,attempts:0,yards:0,touchdowns:0,interceptions:0,completion_percentage:null,yards_per_attempt:null,passer_rating:null}],rushing:[{player:'RB',attempts:0,yards:0,touchdowns:0,yards_per_carry:null}],receiving:[{player:'WR',receptions:0,yards:0,touchdowns:0,yards_per_reception:null}],kicking:[{player:'K',field_goals_made:0,field_goals_attempted:0,field_goal_percentage:null,longest_field_goal:null,extra_points_made:3,extra_points_attempted:3,kicking_points:3}]};
  const fixture=d.createElement('div'); fixture.innerHTML=w.playerStatsMarkup(zero);
  checkEfficiency(fixture,zero);
  checkKicking(fixture,zero);
  zero.kicking[0].field_goals_attempted=1;zero.kicking[0].field_goal_percentage=0;
  fixture.innerHTML=w.playerStatsMarkup(zero);checkKicking(fixture,zero);
  assert.equal(fixture.querySelectorAll('.stat-section')[3].querySelectorAll('td')[3].textContent,'0.0%');
  assert.doesNotMatch(fixture.textContent,/NaN|Infinity|null|undefined/);
  dom.window.close();
 }
 console.log('UI checks passed: ten tabs, keyboard navigation, empty states, unchanged views across weeks, roster collapse state, always-expanded league content, efficiency/kicking/roster season stats, full seasons/playoffs, retry, team reset/cancel, phase-correct simulation/draft/starter actions and playoff replay guards, and consolidated How to Play guidance, unchanged saves, live rules and visible statuses.');
 }
(async()=>{
 const server=spawn(process.env.PYTHON || 'python',['-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8767'],{cwd:root,stdio:['ignore','pipe','pipe']});
 let logs='';
 server.stdout.on('data',data=>{logs+=data});server.stderr.on('data',data=>{logs+=data});
 let spawnError;
 server.on('error',error=>{spawnError=error});
 try {
  let ready=false;
  for(let i=0;i<100;i++) {
   if(spawnError) throw spawnError;
   if(server.exitCode!==null) throw new Error(`Test server exited: ${logs}`);
   try {const response=await fetch(base+'/api/teams');if(response.ok){ready=true;break}} catch {}
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  if(!ready) throw new Error(`Test server did not start: ${logs}`);
  await checkUI();
 } finally {server.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
