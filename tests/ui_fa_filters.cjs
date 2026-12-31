const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom'),root=path.resolve(__dirname,'..');
const dom=new JSDOM(fs.readFileSync(path.join(root,'app/static/index.html'),'utf8'),{url:'http://localhost',runScripts:'outside-only'}),w=dom.window,d=w.document;
let requests=0;w.fetch=async()=>{requests++;return {ok:true,json:async()=>({teams:[]})};};
const players=[
 {id:'young',name:'Young',position:'QB',age:21,current_rating:80,potential_rating:90,annual_salary:1000000,years:2,affordable:true},
 {id:'edge',name:'Exact cap',position:'QB',age:25,current_rating:85,potential_rating:88,annual_salary:2000000,years:2,affordable:true},
 {id:'over',name:'Over cap',position:'QB',age:29,current_rating:90,potential_rating:92,annual_salary:2000001,years:2,affordable:false},
 {id:'other',name:'Other position',position:'WR',age:25,current_rating:75,potential_rating:95,annual_salary:1500000,years:2,affordable:false},
 {id:'old',name:'Veteran',position:'QB',age:35,current_rating:70,potential_rating:70,annual_salary:500000,years:1,affordable:true}
];
w.eval(fs.readFileSync(path.join(root,'app/static/app.js'),'utf8')+`
freeAgencyState=${JSON.stringify({available:players,profile:{payroll:{cap_space:2000000},roster:[]},order:[],transactions:[],complete:false})};window.setTestRules=value=>{activeLineupRules=value;renderFreeAgency();};window.setTestCap=value=>{freeAgencyState.profile.payroll.cap_space=value;renderFreeAgency();};window.emptyTestMarket=()=>{freeAgencyState.available=[];renderFreeAgency();};renderFreeAgency();`);
const q=s=>d.querySelector(s),ids=()=>[...d.querySelectorAll('[data-fa-id]')].map(b=>b.dataset.faId);
q('#schedule-section').hidden=false;q('#panel-free-agency').hidden=false;
const change=(id,value)=>{q(id).value=value;q(id).dispatchEvent(new w.Event(id.includes('age-')?'input':'change'));};
assert.deepEqual(ids(),['over','edge','young','other','old']);
assert.equal(q('#fa-clear-filters').disabled,true);
const unavailable = () => q('[data-fa-id="over"]');
w.setTestRules(30);
assert.match(unavailable().title, /open roster spot/);
for (const rules of [31, 50]) {
  w.setTestRules(rules);
  assert.equal(unavailable().disabled, true);
  assert.equal(unavailable().title, 'Requires enough cap space for this contract and required roster minimums');
}
const before=w.localStorage.getItem('arcade-league-save'),calls=requests;
for(const [id,value] of [['#fa-age-min','17'],['#fa-age-max','25.5']]) {
 change(id,value);
 assert.deepEqual(ids(),[]);
 assert.equal(q('#fa-empty').hidden,false);
 assert.match(q('#fa-empty').textContent,/whole-number age of 18 or older/);
 assert.equal(q(id).getAttribute('aria-invalid'),'true');
 assert.equal(q(id).getAttribute('aria-describedby'),'fa-empty');
 q('#fa-clear-filters').click();
 assert.equal(q(id).hasAttribute('aria-invalid'),false);
 assert.equal(q(id).hasAttribute('aria-describedby'),false);
 assert.equal(q('#fa-empty').hidden,true);
 assert.deepEqual(ids(),['over','edge','young','other','old']);
}
change('#fa-age-min','25');assert.deepEqual(ids(),['over','edge','other','old']);
change('#fa-age-max','29');assert.deepEqual(ids(),['over','edge','other']);
change('#fa-position','QB');assert.deepEqual(ids(),['over','edge']);
change('#fa-cap-space','fits');assert.deepEqual(ids(),['edge'],'Exact cap fits; one dollar over does not');
change('#fa-age-max','25');assert.deepEqual(ids(),['edge'],'Age endpoints are inclusive');
change('#fa-age-min','26');assert.deepEqual(ids(),[]);assert.equal(q('#fa-empty').hidden,false);
assert.match(q('#fa-empty').textContent,/Age to must be at least Age from/);
assert.equal(q('#fa-age-max').getAttribute('aria-invalid'),'true');
assert.equal(q('#fa-age-max').getAttribute('aria-describedby'),'fa-empty');
change('#fa-age-min','');change('#fa-age-max','');change('#fa-position','');
assert.deepEqual(ids(),['edge','young','other','old']);
assert.equal(q('#fa-empty').hidden,true);
assert.equal(q('#fa-age-max').hasAttribute('aria-invalid'),false);
assert.equal(q('[data-fa-id="other"]').disabled,true,'Cap fit does not bypass other signing restrictions');
change('#fa-sort','annual_salary');assert.deepEqual(ids(),['old','young','other','edge'],'Salary sort shows the cheapest cap-fitting offers first');
change('#fa-cap-space','');assert.deepEqual(ids(),['old','young','other','edge','over'],'Salary sort uses the exact asking price');
change('#fa-cap-space','fits');
change('#fa-sort','potential_rating');assert.deepEqual(ids(),['other','young','edge','old']);
w.setTestCap(1000000);assert.deepEqual(ids(),['young','old'],'Active filter refreshes when cap space changes');
w.setTestCap(-1);assert.deepEqual(ids(),[]);
assert.match(q('#fa-empty').textContent,/match these filters/);
change('#fa-position','QB');change('#fa-age-min','22');change('#fa-age-max','30');
q('#fa-clear-filters').click();
for(const id of ['fa-position','fa-age-min','fa-age-max','fa-cap-space'])assert.equal(q('#'+id).value,'');
assert.equal(q('#fa-clear-filters').disabled,true);
assert.equal(d.activeElement,q('#fa-position'));
assert.deepEqual(ids(),['other','over','young','edge','old'],'Clearing filters preserves the sort order');
change('#fa-age-max','21');assert.deepEqual(ids(),['young']);change('#fa-age-max','');assert.equal(ids().length,5);
w.emptyTestMarket();assert.equal(q('#fa-empty').hidden,false);
assert.match(q('#fa-empty').textContent,/no free agents available/);
assert.equal(requests,calls,'Filtering never sends a request');assert.equal(w.localStorage.getItem('arcade-league-save'),before);
for(const id of ['fa-age-min','fa-age-max','fa-cap-space'])assert.ok(d.querySelector(`label[for="${id}"]`));
w.close();console.log('Free-agent filters UI passed: age bounds, combined position/cap filters, exact cap, empty/reset, sort, cap refresh, signing eligibility, labels, and no requests/save changes.');
