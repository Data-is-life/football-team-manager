const form = document.querySelector("#team-form");
const select = document.querySelector("#team-select");
const scheduleSection = document.querySelector("#schedule-section");
const scheduleList = document.querySelector("#schedule");
const errorBox = document.querySelector("#error");
const simulateButton = document.querySelector("#simulate-button");
const simulateSeasonButton = document.querySelector("#simulate-season");
const simulationMore = document.querySelector("#simulation-more");
const seasonConfirmDialog = document.querySelector("#season-confirm-dialog");
let pendingSeasonSimulation = null;
const stopSeasonButton = document.querySelector("#stop-season");
const seasonSimulationStatus = document.querySelector("#season-simulation-status");
let weekSimulationBusy = false;
let seasonSimulationActive = false;
let stopSeasonRequested = false;
const resultPanel = document.querySelector("#result-panel");
const leagueResultsSection = document.querySelector("#league-results-section");
const standingsSection = document.querySelector("#standings-section");
const leagueStandingsSection = document.querySelector("#league-standings-section");
const franchiseSetup = document.querySelector("#franchise-setup");
const rosterSection = document.querySelector("#roster-section");
const cancelTeamChange = document.querySelector("#cancel-team-change");
let activeTeamId = null;
let activeRunSeed = 0;
let activeSeason = 1;
let activeCareerStartWeek = 1;
let activeGmExtensionRules = 2;
const NEW_CAREER_RULES = 60;
const CURRENT_SAVE_VERSION = 61;
let activeLineupRules = NEW_CAREER_RULES;
const legacySalaryGuide=document.querySelector("#salary-growth-guide").textContent;
const legacyPlayerSalaryGuide = document.querySelector("#player-salary-guide").textContent;
const legacyCampGuide=document.querySelector("#training-camp-guide").textContent;
const legacyContractGuides = Object.fromEntries(["re-signing-guide", "salary-demand-guide", "salary-curve-guide"].map(id => [id, document.getElementById(id).textContent]));
let activeDevelopmentStart = 1;
let activeRebuildTeam = null;
let activePriorStandings = {};
let careerHistory = [];
let activeContracts = true;
let welcomeDismissed = true;
let ownerUpdateDismissed = 0;
let regularSnapshot = null;
let activeDraftChoices = null;
let activeDraftRounds = 6;
let draftState = null;
let draftSort = "value";
let draftSortDirection = "desc";
const draftSortDefault = key => ["name", "position", "age"].includes(key) ? "asc" : "desc";
let activePreCampActions = [];
let activeCampActions = [];
let activeFreeAgency = null;
let freeAgencyState = null;
let activeSeasonDrops = [];
let activeOwnActions = [], ownSigningState = null;
let activeTradeActions = [], tradingState = null, tradePreview = null, tradeBusy = false;
let freeAgencyBusy = false;
let pendingFreeAgent = null;
const faConfirmation = document.querySelector("#fa-confirmation");
let activeTrainingCamp = false;
let campBusy = false;
const campButton = document.querySelector("#training-camp-button");
let activeDropped = [];
let activeRosterActions = [];
let activeCareer = [];
let activeLineupChanges = [];
let playoffBusy = false;
let cutBusy = false;
let advancingSeason = false;
let nextSchedule = null;
let pendingCut = null;
let pendingRosterKind = "drop";
const rosterManagement = document.querySelector("#roster-management");
const cutConfirmation = document.querySelector("#cut-confirmation");
const manageRoster = document.querySelector("#manage-roster");
let draftBusy = false;
let draftPendingChoice = null;
let draftPendingAuto = false;
const draftButton = document.querySelector("#draft-button");
const draftPanel = document.querySelector("#panel-draft");
let draftScrollPending = false;
// Retained for a future opt-in return; manual drafting is the current UI.
const AUTO_DRAFT_ENABLED = false;
const autoDraftButton = document.querySelector("#auto-draft");
const nextSeasonButton = document.querySelector("#next-season");
let currentWeek = 0;
let latestResult = null;
let completedPlayoffRound = 0;
let playoffState = null;
const playoffsStart = document.querySelector('#playoffs-start');
const playoffSimulate = document.querySelector('#playoff-simulate');
const postseasonSection = document.querySelector('#postseason-section');
const careerMenu = [...document.querySelectorAll("[data-menu-section]")];
const sideMenu = document.querySelector(".view-tabs");
const sideMenuToggle = document.querySelector("#career-pages-toggle");
const narrowMenu = window.matchMedia?.("(max-width: 720px)");

function setSideMenu(open) {
  sideMenu.toggleAttribute("data-open", open);
  sideMenuToggle.setAttribute("aria-expanded", String(open));
}

sideMenuToggle.addEventListener("click", () => {
  const open = !sideMenu.hasAttribute("data-open");
  setSideMenu(open);
  if (open) sideMenu.querySelector('[tabindex="0"]')?.focus();
});
document.addEventListener("click", event => {
  if (!sideMenu.hasAttribute("data-open") ||
      sideMenu.contains(event.target) || sideMenuToggle.contains(event.target)) return;
  const focused = document.activeElement;
  setSideMenu(false);
  if (focused === document.body || sideMenu.contains(focused)) {
    sideMenuToggle.focus({ preventScroll: true });
  }
});
sideMenu.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !narrowMenu?.matches) return;
  event.preventDefault();
  setSideMenu(false);
  sideMenuToggle.focus();
});
narrowMenu?.addEventListener("change", () => {
  const focusInMenu = sideMenu.contains(document.activeElement);
  setSideMenu(false);
  if (narrowMenu.matches && focusInMenu) sideMenuToggle.focus();
});
const viewTabs = [...document.querySelectorAll(".view-tab")];
const rosterCompetition = document.querySelector("#roster-competition");
let rosterProfile = null;
let seasonRetirees = [];
let rookieSeason = 1;
let teamRankings = [];
let developmentRecap = null;
const developmentDialog = document.querySelector("#development-dialog");
const playerOverview = document.querySelector("#player-overview");
let playerContractHistory = [];
let rosterMode = "ratings";
let rosterTotals = null;
const rosterDialog = document.querySelector("#team-roster-dialog");
// Retained for later: set true to restore the League Leaders launcher in Standings.
const LEAGUE_LEADERS_ENABLED = false;
const leadersDialog = document.querySelector("#leaders-dialog");
const leadersButton = document.querySelector("#league-leaders-button");
leadersButton.hidden = !LEAGUE_LEADERS_ENABLED;
leadersDialog.hidden = !LEAGUE_LEADERS_ENABLED;
let leadersRequest = 0;
let leadersBusy = false;
let scoutingRequest = 0;
let scoutingTeamId = null;
let scoutingCity = "";

const SAVE_KEY = "arcade-league-save";
const CHECKPOINT_KEY = "arcade-league-checkpoint";
const saveStatus = document.querySelector("#save-status");
const resumeButton = document.querySelector("#resume-save");
let restoring = false;

function rebuildQuery(team = activeRebuildTeam) {
  return team ? `&rebuild_team=${encodeURIComponent(team)}` : "";
}
function rebuildOrigin(context) {
  return context ? context.rebuildTeam : activeRebuildTeam;
}

function savedLeagueCheckpoint(save) {
  try {
    const stored = JSON.parse(localStorage.getItem(CHECKPOINT_KEY));
    if (stored?.teamId === save.teamId && stored.runSeed === save.runSeed
        && stored.season === save.season && typeof stored.token === "string") return stored.token;
  } catch {
    // The decision log still restores the career if the optional cache is unavailable.
  }
  return null;
}

function storeLeagueCheckpoint(token) {
  if (typeof token !== "string") return;
  try {
    localStorage.setItem(CHECKPOINT_KEY, JSON.stringify({
      teamId: activeTeamId, runSeed: activeRunSeed, season: activeSeason, token,
    }));
  } catch {
    // A full cache must never block progress or overwrite the decision log.
  }
}

function saveProgress() {
  if (!activeTeamId || restoring) return;
  const save = { version: activeLineupRules>=60 ? 61 : activeLineupRules>=59 ? 60 : activeLineupRules>=58 ? 59 : activeLineupRules>=57 ? 58 : activeLineupRules>=56 ? 57 : activeLineupRules>=55 ? 56 : activeLineupRules>=54 ? 55 : activeLineupRules>=53 ? 54 : activeLineupRules>=52 ? 53 : activeLineupRules>=51 ? 52 : activeLineupRules>=50 ? 51 : activeLineupRules>=49 ? 50 : activeLineupRules>=48 ? 49 : activeLineupRules>=47 ? 48 : activeLineupRules>=46 ? 47 : activeLineupRules>=45 ? 46 : activeLineupRules>=44 ? 45 : activeLineupRules>=43 ? 44 : activeLineupRules>=42 ? 43 : activeLineupRules>=41 ? 42 : 41, welcomeDismissed, ownerUpdateDismissed, draftRounds: activeDraftRounds, careerStartWeek: activeCareerStartWeek, lineupChanges: activeLineupChanges, contracts: activeContracts, teamId: activeTeamId, runSeed: activeRunSeed,
    ...(activeGmExtensionRules >= 2 ? {gmExtensionRules:activeGmExtensionRules} : {}),
    season: activeSeason, week: currentWeek, lineupRules: activeLineupRules, developmentStart: activeDevelopmentStart, rebuildTeam: activeRebuildTeam,
    ...(activeSeasonDrops.length ? {seasonDrops:activeSeasonDrops} : {}),
    priorStandings: activePriorStandings, history: careerHistory,
    ...(playerContractHistory.length ? { playerContractHistory } : {}),
    draftChoices: activeDraftChoices,
    ...(activeLineupRules>=42 && activeFreeAgency!==null ? {ownActions:activeOwnActions} : {}),
    ...(activeTradeActions.length ? {tradeActions:activeTradeActions} : {}),
    ...(activePreCampActions.length ? {preCampActions:activePreCampActions} : {}),
    ...(activeCampActions.length ? {campActions:activeCampActions} : {}),
    ...(activeFreeAgency !== null ? { freeAgency: activeFreeAgency } : {}),
    ...(activeTrainingCamp ? { trainingCamp: true } : {}),
    dropped: activeDropped, career: activeCareer,
    ...(activeRosterActions.length ? { rosterActions: activeRosterActions } : {}),
    ...(activeDraftChoices !== null && draftSort !== (activeLineupRules >= 30 ? "value" : "current") ? {draftSort} : {}),
    ...(activeDraftChoices !== null && draftSortDirection !== draftSortDefault(draftSort) ? {draftSortDirection} : {}),
    ...(document.querySelector("#draft-position").value ? { draftPosition: document.querySelector("#draft-position").value } : {}),
    playoffRound: playoffState ? completedPlayoffRound : null };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    saveStatus.textContent = "Progress saved in this browser.";
    resumeButton.hidden = true;
  } catch {
    saveStatus.textContent = "Progress could not be saved. Browser storage may be unavailable or full. Keep this page open to continue.";
  }
}

function supportsCareerSave(save) {
  return save?.version === CURRENT_SAVE_VERSION
    && save.lineupRules === NEW_CAREER_RULES
    && Array.isArray(save.career)
    && save.career.every(step => step?.lineup_rules === NEW_CAREER_RULES);
}

function readSave() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  const save = JSON.parse(raw);
  if (!supportsCareerSave(save)) {
    throw new Error("Unsupported career save version");
  }
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if (!save || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61].includes(save.version) || typeof save.teamId !== "string"
      || ![...select.options].some(option => option.value && option.value === save.teamId)
      || !integer(save.runSeed, 0, 4294967295) || !integer(save.season, 1, 999)
      || !integer(save.week, 0, 17)
      || !(save.playoffRound === null || (save.week === 17 && integer(save.playoffRound, 0, 4)))) {
    throw new Error("Invalid save");
  }
  if (save.ownerUpdateDismissed === undefined) save.ownerUpdateDismissed = 0;
  if (!integer(save.ownerUpdateDismissed, 0, save.season)) throw new Error("Invalid owner update state");
  if (save.version < 19) save.welcomeDismissed = true;
  if (typeof save.welcomeDismissed !== "boolean") throw new Error("Invalid welcome state");
  if (save.version === 1) {
    // PR #31 only created first-season saves. Upgrade without changing its seed or results.
    if (save.season !== 1) throw new Error("Invalid legacy save");
    save.priorStandings = {};
    save.history = [];
  }
  if (save.version < 3) save.draftChoices = null;
  if (save.version < 16) {
    save.draftRounds = save.draftChoices === null ? 6 : 4;
    for (const step of save.career ?? []) step.draft_rounds = 4;
  }
  if (![4, 6].includes(save.draftRounds)) throw new Error("Invalid draft rounds");
  if (!(save.draftChoices === null || (save.week === 17 && save.playoffRound === 4
      && save.season < 999 && Array.isArray(save.draftChoices) && save.draftChoices.length <= save.draftRounds
      && save.draftChoices.every(id => typeof id === "string" && id.length < 100)
      && new Set(save.draftChoices).size === save.draftChoices.length))) throw new Error("Invalid draft save");
  if (save.version < 4) { save.dropped = []; save.career = []; }
  const ids = values => Array.isArray(values) && values.length <= 44
    && values.every(id => typeof id === "string" && id.length < 100)
    && new Set(values).size === values.length;
  if (!ids(save.dropped) || (save.dropped.length && save.draftChoices?.length !== save.draftRounds)
      || !Array.isArray(save.career) || save.career.length > 998
      || !save.career.every((step, index) => step && integer(step.season, 1, save.season - 1)
        && (!index || step.season > save.career[index - 1].season)
        && ids(step.manual_picks) && [4, 6].includes(step.draft_rounds) && step.manual_picks.length === step.draft_rounds && ids(step.dropped)
        && validPriorStandings(step.prior_standings ?? {}, step.season))) throw new Error("Invalid roster save");
  const validMarket = (actions,rules) => Array.isArray(actions) && actions.length <= (rules>=31 ? 256 : 24) && actions.every((a,i) => a && (rules>=48 ? ['sign','finish','drop','raise'] : rules>=31 ? ['sign','pass','finish','drop','resign'] : ['sign','pass','finish']).includes(a.kind) && typeof a.player_id === 'string' && a.player_id.length <= 100 && ['sign','drop','resign','raise'].includes(a.kind) === Boolean(a.player_id) && (rules>=48 || a.kind !== 'finish' || i === actions.length-1));
  const phaseActions = (actions,final=false) => Array.isArray(actions) && actions.length<=128 && actions.every(a=>a && (final ? ['drop'] : ['drop','raise']).includes(a.kind) && typeof a.player_id==='string' && a.player_id.length>0 && a.player_id.length<=100);
  if (save.freeAgency !== undefined && (save.lineupRules < 29 || (save.lineupRules<31 && !save.trainingCamp) || !validMarket(save.freeAgency,save.lineupRules))) throw new Error("Invalid free agency save");
  const validTrades = (actions,rules,closed=false) => Array.isArray(actions) && actions.length<=65
    && (!actions.length || rules>=41) && actions.every((a,i)=>a && ['swap','finish'].includes(a.kind)
      && ['other_team','give_id','receive_id'].every(k=>typeof a[k]==='string' && a[k].length<=100)
      && (a.kind==='finish' ? !a.other_team&&!a.give_id&&!a.receive_id&&i===actions.length-1 : Boolean(a.other_team&&a.give_id&&a.receive_id)))
    && (!closed || rules<41 || actions.at(-1)?.kind==='finish');
  const validOwn=(actions,rules,closed=false)=>Array.isArray(actions)&&actions.length<=256&&(!actions.length||rules>=42)
    && actions.every((a,i)=>a&&['sign','resign','drop','finish'].includes(a.kind)&&typeof a.player_id==='string'&&a.player_id.length<=100
      && (a.kind==='finish'?!a.player_id&&i===actions.length-1:Boolean(a.player_id)))
    && (!closed||rules<42||actions.at(-1)?.kind==='finish');
  save.ownActions??=[];
  if(!validOwn(save.ownActions,save.lineupRules)||!save.career.every(step=>validOwn(step.own_actions??[],step.lineup_rules??1,true)))throw new Error('Invalid own-player signing history');
  if(save.lineupRules>=42 && ((save.freeAgency??[]).some(a=>!(save.lineupRules>=48?['sign','finish','drop','raise']:['sign','finish']).includes(a.kind))
    || ((save.freeAgency??[]).length&&save.ownActions.at(-1)?.kind!=='finish')))throw new Error('Invalid simplified offseason order');
  save.tradeActions ??= [];
  if (!validTrades(save.tradeActions,save.lineupRules) || (save.tradeActions.length&&!save.trainingCamp)
      || !save.career.every(step=>validTrades(step.trade_actions??[],step.lineup_rules??1,true))) throw new Error('Invalid trade history');
  save.preCampActions ??= []; save.campActions ??= [];
  if (!phaseActions(save.preCampActions) || !phaseActions(save.campActions,true) || ((save.preCampActions.length||save.campActions.length) && (save.lineupRules<31 || !Array.isArray(save.freeAgency))) || (save.campActions.length&&!save.trainingCamp)) throw new Error("Invalid camp decisions");
  if (!save.career.every(step => (step.free_agency === undefined || ((step.lineup_rules ?? 1)>=29 && validMarket(step.free_agency,step.lineup_rules))) && phaseActions(step.pre_camp_actions??[]) && phaseActions(step.camp_actions??[],true) && ((step.lineup_rules??1)>=31 || (!(step.pre_camp_actions??[]).length && !(step.camp_actions??[]).length)))) throw new Error("Invalid free agency history");
  if (save.draftSort !== undefined && !['value','current','potential','name','position','age'].includes(save.draftSort)) throw new Error("Invalid draft sort");
  if (save.draftSortDirection !== undefined && !["asc","desc"].includes(save.draftSortDirection)) throw new Error("Invalid draft sort direction");
  if (save.draftPosition !== undefined && ![...document.querySelector("#draft-position").options].some(option => option.value === save.draftPosition)) throw new Error("Invalid draft filter");
  if (save.version < 5) save.lineupRules = 1;
  if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60].includes(save.lineupRules)) throw new Error("Invalid lineup rules");
  if (save.trainingCamp !== undefined && typeof save.trainingCamp !== "boolean") throw new Error("Invalid camp save");
  if (save.trainingCamp && (save.lineupRules < 18 || save.draftChoices?.length !== save.draftRounds || save.week !== 17 || save.playoffRound !== 4)) throw new Error("Invalid camp checkpoint");
  if ([15, 16, 17, 18].includes(save.lineupRules) && save.draftChoices === null) save.lineupRules = 20;
  if (save.lineupRules === 17 && save.dropped.length === 0) save.lineupRules = 18;
  if (save.lineupRules === 19) {
    save.lineupRules = 20;
    save.rosterActions = save.dropped.map(player_id => ({ kind: "drop", player_id }));
  }
  // Inherited deals and completed history retain their original prices. An
  // accepted current-camp renewal must replay under its original market too.
  if (save.lineupRules === 20 && !(save.rosterActions ?? []).some(a => a?.kind === "resign")) save.lineupRules = 21;
  // Never add guarantees retroactively to a current camp's accepted decisions.
  if (save.lineupRules === 22 && !(save.rosterActions ?? []).length) save.lineupRules = 23;
  // Keep accepted camp cuts on their original refill/minimum policy.
  if (save.lineupRules === 23 && !(save.rosterActions ?? []).length) save.lineupRules = 24;
  // Accepted current-camp renewals must replay at the price already agreed.
  if (save.lineupRules === 25 && !(save.rosterActions ?? []).some(a => a?.kind === "resign")) save.lineupRules = 26;
  // Keep any accepted renewal on its original curve until the next season.
  if (save.lineupRules === 26 && !(save.rosterActions ?? []).some(a => a?.kind === "resign")) save.lineupRules = 27;
  // CPU contract strategy changes only at the next untouched season. Preserve
  // the replay of any offseason that is already in progress.
  if (save.lineupRules === 27 && save.draftChoices === null) save.lineupRules = 31;
  const validActions = (actions, dropped, rules) => Array.isArray(actions) && actions.length <= 132
    && (!actions.length || rules >= 20) && actions.every(a => a && ["drop", "resign"].includes(a.kind) && typeof a.player_id === "string" && a.player_id.length > 0 && a.player_id.length <= 100)
    && (rules < 20 || JSON.stringify(actions.filter(a => a.kind === "drop").map(a => a.player_id)) === JSON.stringify(dropped));
  // A market that has not started can adopt free agency without changing games.
  // Accepted drafts/camp decisions keep their original offseason rules.
  if (save.version < 39 && save.lineupRules === 28 && save.draftChoices === null) save.lineupRules = 31;
  if (save.version < 40 && save.lineupRules === 29 && save.draftChoices === null) save.lineupRules = 31;
  if (save.version < 41 && save.lineupRules === 30 && save.draftChoices === null) save.lineupRules = 31;
  save.rosterActions ??= [];
  if (!validActions(save.rosterActions,save.dropped,save.lineupRules) || (save.rosterActions.length && !save.trainingCamp)
      || !save.career.every(step => validActions(step.roster_actions ?? [],step.dropped,step.lineup_rules ?? 1))) throw new Error("Invalid roster decisions");
  if (save.lineupRules >= 18 && save.dropped.length && !save.trainingCamp) throw new Error("Cuts require a camp checkpoint");
  if (save.lineupRules < 3) save.developmentStart = null;
  if (save.lineupRules >= 3 && !integer(save.developmentStart, 1, save.season)) throw new Error("Invalid development start");
  if (save.version < 8) save.rebuildTeam = null;
  if (!(save.rebuildTeam === null || (save.rebuildTeam === save.teamId && save.lineupRules >= 4 && save.developmentStart === 1))) throw new Error("Invalid rebuild origin");
  const allowedFinishes = ["Champions", "Missed playoffs", "Lost in Wild Card", "Lost in Quarterfinals", "Lost in Semifinals", "Lost in Championship"];
  const knownTeam = id => [...select.options].some(option => option.value && option.value === id);
  if (!Array.isArray(save.history) || save.history.length !== save.season - 1
      || !save.history.every((entry, index) => entry && entry.season === index + 1
        && [entry.wins, entry.losses, entry.ties].every(value => integer(value, 0, 17))
        && entry.wins + entry.losses + entry.ties === 17
        && knownTeam(entry.championId) && allowedFinishes.includes(entry.playoffFinish)
        && validPlayoffSummary(entry))
      || !validPriorStandings(save.priorStandings, save.season)) throw new Error("Invalid career save");
  if (save.gmExtensionRules === undefined) save.gmExtensionRules = 1;
  if (![1, 2].includes(save.gmExtensionRules)
      || !save.history.every(entry => entry.gmExtensionRules === undefined || [1, 2].includes(entry.gmExtensionRules))) throw new Error("Invalid GM extension rules");
  if (save.version < 12) save.contracts = false;
  if (typeof save.contracts !== "boolean") throw new Error("Invalid contract save");
  if (save.version < 13) save.lineupChanges = [];
  const validChanges = changes => Array.isArray(changes) && changes.length <= 21
    && changes.every((entry, i) => entry && integer(entry.week, 1, 21)
      && (!i || entry.week > changes[i-1].week) && Array.isArray(entry.starters)
      && [0, 22].includes(entry.starters.length) && ids(entry.starters));
  const nextWeek = save.week < 17 ? save.week + 1 : 18 + (save.playoffRound ?? 0);
  if (!validChanges(save.lineupChanges) || save.lineupChanges.some(entry => entry.week > nextWeek)
      || !save.career.every(step => validChanges(step.lineup_changes ?? []))) throw new Error("Invalid starter save");
  const validDrops = drops => Array.isArray(drops) && drops.length <= 44
    && drops.every((drop, i) => drop && integer(drop.week, 1, 22)
      && typeof drop.player_id === "string" && drop.player_id.length > 0
      && (!i || drop.week >= drops[i - 1].week));
  save.seasonDrops ??= [];
  if (!validDrops(save.seasonDrops) || save.seasonDrops.some(drop => drop.week > nextWeek)
      || !save.career.every(step => validDrops(step.season_drops ?? []))) throw new Error("Invalid release history");
  if (save.version < 14) save.careerStartWeek = 1;
  if (![1, 17].includes(save.careerStartWeek) || (save.careerStartWeek === 17 && save.season === 1 && save.week < 16)) throw new Error("Invalid career start");
  const oneGame = record => record && [record.wins, record.losses, record.ties].every(value => integer(value, 0, 1))
    && record.wins + record.losses + record.ties === 1;
  if (!save.history.every(entry => save.careerStartWeek === 17 && entry.season === 1 ? oneGame(entry.gmRecord) : entry.gmRecord === undefined)
      || (save.careerStartWeek === 17 && (save.season === 1 ? save.lineupChanges : save.career.find(step => step.season === 1)?.lineup_changes ?? []).some(entry => entry.week < 17))) throw new Error("Invalid managed history");
  // Rules 12→13 change future roster decisions only. Historical seasons and
  // unfinished drafts keep their original rules and release replay.
  if (save.lineupRules === 12 && save.draftChoices === null) save.lineupRules = 13;
  // Upgrade unsigned-budget rules before the market opens. A recorded market
  // keeps its original CPU decisions until the next season, preserving signings.
  if (save.lineupRules === 44 && (save.draftChoices === null
      || (!(save.ownActions ?? []).some(action => action.kind === "finish")
          && !(save.freeAgency ?? []).length))) save.lineupRules = 45;
  return save;
}

function validPriorStandings(ranks, season) {
  if (!ranks || typeof ranks !== "object" || Array.isArray(ranks)) return false;
  if (season === 1) return Object.keys(ranks).length === 0;
  if (Object.keys(ranks).length !== 30) return false;
  return [...select.querySelectorAll("optgroup")].every(group => {
    const positions = [...group.children].map(option => ranks[option.value]);
    return positions.every(Number.isInteger) && positions.sort((a, b) => a - b).join(",") === "1,2,3,4,5";
  });
}

function priorStandingsQuery(ranks = activePriorStandings) {
  return Object.keys(ranks).length ? `&prior_standings=${encodeURIComponent(JSON.stringify(ranks))}` : "";
}

function legacyPlayoffRecord(entry) {
  const bounds = {
    "Missed playoffs": [0, 0, 0], "Lost in Wild Card": [0, 0, 1],
    "Lost in Quarterfinals": [0, 1, 1], "Lost in Semifinals": [1, 2, 1],
    "Lost in Championship": [2, 3, 1], "Champions": [3, 4, 0],
  };
  const [minimum, maximum, losses] = bounds[entry.playoffFinish];
  return { minimum, maximum, losses };
}

function validPlayoffSummary(entry) {
  if (entry.playoffWins === undefined && entry.playoffLosses === undefined) return true;
  const bounds = legacyPlayoffRecord(entry);
  return Number.isInteger(entry.playoffWins) && entry.playoffWins >= bounds.minimum
    && entry.playoffWins <= bounds.maximum && entry.playoffLosses === bounds.losses;
}

function historicalPlayoffRecord(entry) {
  return entry.playoffWins === undefined ? legacyPlayoffRecord(entry)
    : { minimum: entry.playoffWins, maximum: entry.playoffWins, losses: entry.playoffLosses };
}

function formatPlayoffRecord(record) {
  return record.minimum === record.maximum ? `${record.minimum}–${record.losses}`
    : `${record.minimum}–${record.maximum} W / ${record.losses} L`;
}

function currentPlayoffRecord() {
  let wins = 0, losses = 0;
  for (const round of playoffState?.rounds ?? []) {
    for (const game of round.games) {
      if (game.home.team.id !== activeTeamId && game.away.team.id !== activeTeamId) continue;
      if (game.winner.team.id === activeTeamId) wins++; else losses++;
    }
  }
  return { wins, losses };
}

function playoffRoundReached(postseason, teamId) {
  const entry = postseason?.field?.find(row => row.team.id === teamId);
  if (!entry) return 0;
  // A bye reaches the quarterfinals without requiring a Wild Card victory.
  let reached = entry.seed <= 2 ? 2 : 1;
  for (const round of postseason.rounds ?? []) {
    const game = round.games.find(game => game.home.team.id === teamId || game.away.team.id === teamId);
    if (game) reached = Math.max(reached, Math.min(4, round.number + (game.winner.team.id === teamId ? 1 : 0)));
  }
  return reached;
}

function gmExtensionReward(entry) {
  const qualified = entry.qualified ?? entry.playoffFinish !== "Missed playoffs";
  const champion = entry.champion ?? entry.playoffFinish === "Champions";
  if (champion) return 5;
  if (!qualified) return entry.wins > entry.losses ? 1 : 0;
  if ((entry.gmExtensionRules ?? 1) === 1) return 2;
  const milestones = {"Lost in Wild Card":1, "Lost in Quarterfinals":2,
    "Lost in Semifinals":3, "Lost in Championship":4};
  return Math.max(1, entry.playoffRoundReached ?? milestones[entry.playoffFinish] ?? 1);
}

// Contract state is derived from completed seasons, never incremented by a render or reload.
function contractStatus(history, season, current = null, startSeason = 1, gmExtensionRules = 1) {
  let end = startSeason + 3, reward = 0, last = null;
  const completed = [...history];
  if (current?.complete) completed.push({ season, ...current, gmExtensionRules });
  for (const entry of completed) {
    if (entry.season < startSeason) continue;
    reward = gmExtensionReward(entry);
    end += reward;
    last = entry;
    if (end <= entry.season) return { end, remaining: 0, fired: true, reason: "expired", reward, last };
  }
  const consumed = Math.max(startSeason - 1, current?.complete ? season : season - 1);
  return { end, remaining: Math.max(0, end - consumed), fired: false, reward, last };
}

function currentContract() {
  if (!activeContracts) return null;
  const complete = Boolean(regularSnapshot?.season_complete);
  const qualified = complete && regularSnapshot.standings.playoff_race.some(row => row.team.id === activeTeamId);
  return contractStatus(careerHistory, activeSeason, complete ? {
    complete, qualified, champion: playoffState?.champion?.team.id === activeTeamId,
    playoffRoundReached: playoffRoundReached(playoffState ?? {field:regularSnapshot.standings.playoff_race}, activeTeamId),
    ...regularSnapshot.record,
  } : null, activeCareerStartWeek === 17 ? 2 : 1, activeGmExtensionRules);
}

function careerEnded() { return Boolean(currentContract()?.fired); }

function renderContract() {
  const panel = document.querySelector("#gm-contract");
  panel.hidden = !activeContracts;
  document.querySelector("#owner-update").hidden = true;
  if (!activeContracts) return;
  const state = currentContract();
  const intro = activeCareerStartWeek === 17 && activeSeason === 1;
  const initialTerm = activeCareerStartWeek === 17
    ? "Your four-year contract starts in Season 2. Season 1 uses no contract year and earns no extension."
    : "Your contract starts with four years.";
  const awards = activeGmExtensionRules >= 2
    ? "Highest extension per season: winning record or playoffs +1 year; quarterfinals +2; semifinals +3; final +4; championship +5."
    : "Highest extension per season: winning record +1 year; playoffs +2; championship +5.";
  document.querySelector("#contract-rules").textContent =
    `${initialTerm} ${awards} Your career ends when the contract expires, including any earned extensions.`;
  const status = document.querySelector("#contract-status");
  const feedback = document.querySelector("#owner-feedback");
  status.textContent = state.fired ? "Fired · Career over"
    : `${intro ? "Introductory season · " : ""}${state.remaining} ${state.remaining === 1 ? "year" : "years"} remaining · Contract through Season ${state.end}${regularSnapshot?.season_complete ? " (after this season)" : ""}`;
  panel.dataset.outcome = state.fired ? "loss" : state.last && !(state.last.qualified ?? state.last.playoffFinish !== "Missed playoffs") ? "warning" : "neutral";
  if (intro) {
    feedback.textContent = "You're hired as General Manager on a four-year contract covering Seasons 2–5! This introductory season uses no contract year and earns no extension. Learn your team in Week 17, then build through your first draft. The owner will evaluate your four full seasons starting next year.";
  } else if (state.fired) {
    feedback.textContent = "The owner has not renewed your contract. You have been fired and your career is over. You can review your team and records or start a new career.";
    simulateButton.disabled = true;
    simulateButton.textContent = "Career over";
    playoffsStart.hidden = true;
    playoffSimulate.disabled = true;
    playoffSimulate.textContent = "Career over";
    draftButton.hidden = true;
    nextSeasonButton.hidden = true;
    manageRoster.hidden = true;
  } else if (!state.last) {
    feedback.textContent = activeCareerStartWeek === 17
      ? "Your first full contract season begins. Winning seasons and playoff runs earn more time on your contract."
      : "You're hired as General Manager on a four-year contract! Winning seasons and playoff runs earn more time on your contract.";
  } else {
    const qualified = state.last.qualified ?? state.last.playoffFinish !== "Missed playoffs";
    const champion = state.last.champion ?? state.last.playoffFinish === "Champions";
    const achievement = champion ? "championship" : !qualified ? "winning record"
      : (state.last.gmExtensionRules ?? 1) >= 2
        ? ({2:"quarterfinal appearance",3:"semifinal appearance",4:"final appearance"}[state.reward] ?? "playoff appearance") : "playoff appearance";
    const reward = state.reward ? ` Your ${achievement} earned a ${state.reward}-year extension.` : " No contract extension was earned.";
    feedback.textContent = qualified
      ? `The owner is ${champion ? "delighted with the championship!" : "pleased you reached the playoffs."}${reward}`
      : `The owner is disappointed you missed the playoffs in Season ${state.last.season}. You will be monitored closely: do better next year.${reward}`;
    if (regularSnapshot?.season_complete && qualified && !playoffState?.eliminated && !playoffState?.postseason_complete) {
      feedback.textContent += activeGmExtensionRules >= 2 ? " Further playoff progress can increase this season's extension." : " A championship would upgrade this season's extension to five years total.";
    }
  }
  renderOwnerUpdate(state, intro);
}

function renderOwnerUpdate(state, intro) {
  const update = document.querySelector("#owner-update");
  const qualified = regularSnapshot?.season_complete && regularSnapshot.standings.playoff_race.some(row => row.team.id === activeTeamId);
  const finished = Boolean(regularSnapshot?.season_complete && (!qualified || playoffState?.eliminated || playoffState?.postseason_complete));
  update.hidden = !state.fired && (activeDraftChoices !== null || !finished || ownerUpdateDismissed === activeSeason);
  if (update.hidden) return;
  const champion = playoffState?.champion?.team.id === activeTeamId;
  const reward = state.reward ? ` ${state.reward}-year extension.` : " No extension.";
  document.querySelector("#owner-update-text").textContent = state.fired
    ? "The owner has ended your contract. You have been fired; your career is over. Review GM Records or start a new career."
    : intro ? `Season ${activeSeason} complete. Your introductory season earns no extension; your four full contract seasons begin next year.`
    : `Season ${activeSeason}: ${champion ? "the owner is delighted with your championship!" : qualified ? "the owner is pleased you reached the playoffs." : "the owner is disappointed you missed the playoffs."}${reward} Contract through Season ${state.end}.`;
  update.dataset.outcome = state.fired ? "loss" : intro ? "neutral" : qualified ? "win" : "warning";
  document.querySelector("#owner-update-dismiss").hidden = state.fired;
}

document.querySelector("#owner-update-details").addEventListener("click", () => activateView("gm", { focus: true }));
document.querySelector("#owner-update-dismiss").addEventListener("click", () => {
  if (!activeContracts || careerEnded() || document.querySelector("#owner-update").hidden) return;
  ownerUpdateDismissed = activeSeason;
  document.querySelector("#owner-update").hidden = true;
  focusAfterNoticeDismissal();
  saveProgress();
});

function managedRecord(snapshot, season = activeSeason) {
  const result = { wins: 0, losses: 0, ties: 0 };
  if (!snapshot) return result;
  if (activeCareerStartWeek !== 17 || season !== 1) return { ...snapshot.record };
  for (const game of snapshot.game_results) {
    if (game.week < 17) continue;
    result[game.outcome === "W" ? "wins" : game.outcome === "L" ? "losses" : "ties"]++;
  }
  return result;
}

function renderGMRecords() {
  renderContract();
  renderCurrentSeasonRow();
  const current = currentPlayoffRecord();
  const record = { minimum: current.wins, maximum: current.wins, losses: current.losses };
  const regular = managedRecord(regularSnapshot);
  let appearances = regularSnapshot?.season_complete
    && regularSnapshot.standings.playoff_race.some(row => row.team.id === activeTeamId) ? 1 : 0;
  let championships = playoffState?.champion?.team.id === activeTeamId ? 1 : 0;
  for (const entry of careerHistory) {
    for (const key of ["wins", "losses", "ties"]) regular[key] += (entry.gmRecord ?? entry)[key];
    if (entry.playoffFinish !== "Missed playoffs") appearances++;
    if (entry.playoffFinish === "Champions") championships++;
    const past = historicalPlayoffRecord(entry);
    record.minimum += past.minimum; record.maximum += past.maximum; record.losses += past.losses;
  }
  const city = [...select.options].find(option => option.value === activeTeamId)?.textContent ?? "";
  document.querySelector("#gm-tenure-note").hidden = activeCareerStartWeek !== 17;
  document.querySelector("#gm-team").textContent = `${city} · Season ${activeSeason}`;
  document.querySelector("#gm-regular").textContent = `${regular.wins}–${regular.losses}–${regular.ties}`;
  document.querySelector("#gm-appearances").textContent = appearances;
  document.querySelector("#gm-playoffs").textContent = formatPlayoffRecord(record);
  document.querySelector("#gm-championships").textContent = championships;
  document.querySelector("#gm-legacy-note").hidden = record.minimum === record.maximum;
}

function renderCurrentSeasonRow() {
  const section = document.querySelector("#season-history");
  section.hidden = !activeTeamId;
  const currentRows = [];
  if (activeTeamId) {
    const row = document.createElement("tr");
    row.dataset.season = activeSeason;
    row.dataset.current = "true";
    const managed = managedRecord(regularSnapshot);
    const team = regularSnapshot?.record;
    const result = record => `${record.wins}–${record.losses}–${record.ties}`;
    const ownRecord = team && activeCareerStartWeek === 17 && activeSeason === 1
      ? `${result(managed)} (team ${result(team)})` : result(managed);
    const qualified = regularSnapshot?.season_complete && regularSnapshot.standings.playoff_race.some(entry => entry.team.id === activeTeamId);
    const lastOwn = (playoffState?.rounds ?? []).flatMap(round => round.games.map(game => ({ round, game })))
      .filter(({game}) => game.home.team.id === activeTeamId || game.away.team.id === activeTeamId).at(-1);
    let finish = `Regular season · Week ${regularSnapshot?.week ?? 0}`;
    if (regularSnapshot?.season_complete) {
      finish = !qualified ? "Missed playoffs" : !playoffState ? "Qualified · awaiting playoffs" : "Playoffs in progress";
      if (qualified && lastOwn && lastOwn.game.winner.team.id !== activeTeamId) finish = `Lost in ${lastOwn.round.name}`;
      if (playoffState?.champion?.team.id === activeTeamId) finish = "Champions";
    }
    const champion = playoffState?.champion?.team.city ?? "—";
    const playoff = currentPlayoffRecord();
    for (const value of [`${activeSeason} (current)`, ownRecord, finish, `${playoff.wins}–${playoff.losses}`, champion]) {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    }
    currentRows.push(row);
  }
  document.querySelector("#current-season-row").replaceChildren(...currentRows);
}

function renderSeasonHistory() {
  renderCurrentSeasonRow();
  const rows = careerHistory.map(entry => {
    const row = document.createElement("tr");
    const champion = [...select.options].find(option => option.value === entry.championId)?.textContent;
    const managed = entry.gmRecord ?? entry;
    const record = `${managed.wins}–${managed.losses}${managed.ties ? `–${managed.ties}` : ""}${entry.gmRecord ? ` (team ${entry.wins}–${entry.losses}${entry.ties ? `–${entry.ties}` : ""})` : ""}`;
    for (const value of [entry.season, record, entry.playoffFinish, formatPlayoffRecord(historicalPlayoffRecord(entry)), champion]) {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    }
    return row;
  });
  document.querySelector("#season-history-rows").replaceChildren(...rows);
}

function automaticFutureLineups(save) {
  const week = save.week < 17 ? save.week + 1 : 18 + (save.playoffRound ?? 0);
  if (week > 21 || !save.lineupChanges.at(-1)?.starters.length) return save.lineupChanges;
  return [...save.lineupChanges.filter(entry => entry.week < week), { week, starters: [] }];
}

async function resumeProgress() {
  if (restoring || weekSimulationBusy) return;
  let save;
  try { save = readSave(); }
  catch {
    saveStatus.textContent = "Saved progress could not be read or uses an unsupported format. Starting a new game will replace it.";
    return;
  }
  if (!save) return;
  save.restoreId = globalThis.crypto?.randomUUID?.();
  save.lineupChanges = automaticFutureLineups(save);
  restoring = true;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  select.disabled = true;
  resumeButton.disabled = true;
  saveStatus.textContent = "Restoring saved progress…";
  try {
    const requests = [
      `/api/schedule/${save.teamId}?season=${save.season}&lineup_rules=${save.lineupRules}${priorStandingsQuery(save.priorStandings)}`,
      `/api/team/${save.teamId}?run_seed=${save.runSeed}&lineup_rules=${save.lineupRules}&season=${save.season}&development_start=${save.developmentStart ?? 1}${rebuildQuery(save.rebuildTeam)}`,
    ];
    if (save.week) requests.push(`/api/season/${save.teamId}/week/${save.week}?season=${save.season}&run_seed=${save.runSeed}${priorStandingsQuery(save.priorStandings)}&lineup_rules=${save.lineupRules}&development_start=${save.developmentStart ?? 1}${rebuildQuery(save.rebuildTeam)}`);
    if (save.playoffRound !== null) requests.push(`/api/playoffs/${save.teamId}/round/${save.playoffRound}?season=${save.season}&run_seed=${save.runSeed}${priorStandingsQuery(save.priorStandings)}&lineup_rules=${save.lineupRules}&development_start=${save.developmentStart ?? 1}${rebuildQuery(save.rebuildTeam)}`);
    // Warm the shared career replay once before dependent endpoints request it.
    // lru_cache does not coalesce simultaneous misses in FastAPI's worker threads.
    const checkpointOptions = save.lineupRules >= 42 && save.career.length
      ? { checkpoint: savedLeagueCheckpoint(save), save_checkpoint: true } : {};
    const profileRequest = hasLineupContext(save) ? careerRequest("profile", checkpointOptions, save) : null;
    const payloadsRequest = Promise.all(requests.map(async url => {
      if (profileRequest) {
        if (url.startsWith("/api/team/")) return profileRequest;
        if (url.startsWith("/api/season/")) {
          await profileRequest;
          return careerRequest("week", { week: save.week }, save);
        }
        if (url.startsWith("/api/playoffs/")) {
          await profileRequest;
          return careerRequest("playoffs", { round_number: save.playoffRound }, save);
        }
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error("Restore failed");
      return response.json();
    }));
    // Share the initial replay, then load independent views together. Commit only
    // after every saved phase has been validated, including failed restores.
    const savedPhaseRequest = (async () => {
      if (profileRequest) await profileRequest;
      const savedDraft = save.draftChoices === null ? null : await fetchDraft(save.draftChoices, save);
      const savedMarket = save.lineupRules>=31 || save.freeAgency === undefined ? null : await careerRequest("free_agency", {manual_picks:save.draftChoices, dropped:save.dropped, free_agency:save.freeAgency}, save);
      return [savedDraft, savedMarket];
    })();
    const [payloads, [savedDraft, savedMarket]] = await Promise.all([payloadsRequest, savedPhaseRequest]);
    const [schedule, profile, regular, postseason] = payloads;
    if (profile.team.id !== save.teamId || profile.run_seed !== save.runSeed
        || schedule.team.id !== save.teamId || schedule.season !== save.season
        || (regular && (regular.team.id !== save.teamId || regular.week !== save.week || regular.season !== save.season))
        || (postseason && (postseason.team.id !== save.teamId || postseason.completed_round !== save.playoffRound || postseason.season !== save.season))) {
      throw new Error("Restore failed");
    }
    renderTeamProfile(profile, save.season);
    renderSchedule(schedule, save.runSeed, { priorStandings: save.priorStandings, history: save.history, career: save.career, lineupRules: save.lineupRules, developmentStart: save.developmentStart, rebuildTeam: save.rebuildTeam, contracts: save.contracts, gmExtensionRules:save.gmExtensionRules, lineupChanges: save.lineupChanges, careerStartWeek: save.careerStartWeek, draftRounds: save.draftRounds, seasonDrops: save.seasonDrops, contractHistory: readPlayerContractHistory(save) });
    ownerUpdateDismissed = save.ownerUpdateDismissed;
    welcomeDismissed = save.welcomeDismissed;
    renderWelcome();
    setDevelopmentRecap(profile, save.season);
    if (regular) { renderResult(regular); activateView("schedule"); }
    if (postseason) { renderPostseason(postseason); activateView("playoffs"); }
    if (savedDraft) { draftSort = save.draftSort ?? (save.lineupRules >= 30 ? "value" : "current"); draftSortDirection = save.draftSortDirection ?? draftSortDefault(draftSort); document.querySelector("#draft-position").value = save.draftPosition ?? ""; applyDraft(savedDraft); }
    if (savedMarket) applyFreeAgency(savedMarket);
    if (freeAgencyState && !freeAgencyState.complete) activateView("free-agency");
    if (tradingState) activateView("roster");
    else if(ownSigningState&&!ownSigningState.complete)activateView("roster");
    restoreCareerLocation();
    select.value = save.teamId;
    storeLeagueCheckpoint(profile.checkpoint);
    saveStatus.textContent = "Saved progress restored. Autosave is on in this browser.";
    resumeButton.hidden = true;
  } catch {
    saveStatus.textContent = "Saved progress could not be loaded. Retry to resume, or start a new game to replace it. Your save has been kept.";
    resumeButton.hidden = false;
  } finally {
    restoring = false;
    updateSimulationControls();
    submit.disabled = false;
    select.disabled = false;
    resumeButton.disabled = false;
    submit.textContent = activeTeamId ? "Start new career" : "Start season";
  }
}
resumeButton.addEventListener("click", resumeProgress);

async function loadScoutingRoster(teamId, city) {
  const request = ++scoutingRequest;
  const owner = activeTeamId;
  const runSeed = activeRunSeed;
  const season = activeSeason;
  scoutingTeamId = teamId;
  scoutingCity = city;
  document.querySelector("#scout-title").textContent = `${city} roster`;
  const status = document.querySelector("#scout-status");
  status.textContent = "Loading roster…";
  document.querySelector("#scout-retry").hidden = true;
  document.querySelector("#scout-groups").replaceChildren();
  if (!rosterDialog.open) rosterDialog.showModal();
  const isCurrent = () => request === scoutingRequest && rosterDialog.open
    && owner === activeTeamId && runSeed === activeRunSeed && season === activeSeason;
  try {
    let profile;
    if (activeLineupRules>=31 && activeFreeAgency!==null) {
      profile = (await careerRequest("free_agency", { view_team:teamId, manual_picks:activeDraftChoices, free_agency:activeFreeAgency })).profile;
    } else if (activeTrainingCamp) {
      profile = (await careerRequest(activeFreeAgency !== null ? "free_agency" : "camp", { view_team: teamId, manual_picks: activeDraftChoices, dropped: activeDropped, ...(activeFreeAgency !== null ? {free_agency:activeFreeAgency} : {}) })).profile;
    } else if (activeDropped.length && draftState?.complete) {
      profile = (await careerRequest("cuts", { view_team: teamId, manual_picks: activeDraftChoices, dropped: activeDropped })).profile;
    } else if (draftState) {
      profile = (await careerRequest("draft", { view_team:teamId, manual_picks:activeDraftChoices ?? [] })).profile;
    } else if (hasLineupContext()) profile = await careerRequest("profile", { view_team: teamId });
    else {
      const response = await fetch(`/api/team/${teamId}?run_seed=${runSeed}&lineup_rules=${activeLineupRules}&season=${activeSeason}&development_start=${activeDevelopmentStart ?? 1}${rebuildQuery()}`);
      if (!response.ok) throw new Error("Roster could not be loaded. Please try again.");
      profile = await response.json();
    }
    if (!isCurrent()) return;
    if (profile.team.id !== teamId || profile.run_seed !== runSeed) throw new Error("Roster could not be loaded. Please try again.");
    document.querySelector("#scout-groups").replaceChildren(...createRosterGroups(profile, false));
    status.textContent = `${profile.team.group} · ${profile.roster.length} players · Overall ${ratingLabel(overallRating(profile.ratings))} · Offense ${ratingLabel(profile.ratings.offense)} · Defense ${ratingLabel(profile.ratings.defense)} · Ratings out of 99`;
  } catch (error) {
    if (!isCurrent()) return;
    status.textContent = "Roster could not be loaded. Please try again.";
    document.querySelector("#scout-retry").hidden = false;
  }
}

document.querySelector("#panel-standings").addEventListener("click", event => {
  const button = event.target.closest(".team-roster-link");
  if (button) loadScoutingRoster(button.dataset.teamId, button.textContent);
});
document.querySelector("#rankings-rows").addEventListener("click", event => {
  const button = event.target.closest(".team-roster-link");
  if (button) loadScoutingRoster(button.dataset.teamId, button.textContent);
});
document.querySelector("#scout-close").addEventListener("click", () => rosterDialog.close());
document.querySelector("#scout-retry").addEventListener("click", () => loadScoutingRoster(scoutingTeamId, scoutingCity));
rosterDialog.addEventListener("close", () => {
  ++scoutingRequest;
  document.querySelector("#scout-groups").replaceChildren();
});

function clearLeaders() {
  ++leadersRequest;
  leadersBusy = false;
  if (leadersDialog.open) leadersDialog.close();
  document.querySelector("#leaders-lists").replaceChildren();
  document.querySelector("#leaders-status").textContent = "";
  document.querySelector("#leaders-retry").hidden = true;
}

function renderLeaders(data) {
  const sections = data.categories.map(category => {
    const section = document.createElement("section"); section.className = "leaders-category";
    const heading = document.createElement("h3"); heading.id = `leaders-${category.id}`; heading.textContent = category.label; section.append(heading);
    if (category.leaders.length) {
      const wrap = document.createElement("div"); wrap.className = "table-wrap"; wrap.tabIndex = 0;
      wrap.setAttribute("role", "region"); wrap.setAttribute("aria-labelledby", heading.id);
      const table = document.createElement("table"); table.className = "league-leaders-table"; table.setAttribute("aria-labelledby", heading.id);
      const head = document.createElement("thead"), header = document.createElement("tr");
      for (const label of ["Rank", "Player", "Team", "Total"]) {
        const cell = document.createElement("th"); cell.scope = "col"; cell.textContent = label; header.append(cell);
      }
      head.append(header); table.append(head);
      const body = document.createElement("tbody");
      for (const leader of category.leaders) {
        const row = document.createElement("tr"); row.dataset.playerId = leader.player_id;
        if (leader.team.id === activeTeamId) row.className = "leader-own";
        for (const value of [leader.rank, `${leader.player} · ${leader.position}`, leader.team.city, leader.value]) {
          const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
        }
        if (leader.team.id === activeTeamId) {
          const badge = document.createElement("span"); badge.className = "your-team-badge"; badge.textContent = "Your team"; row.cells[2].append(" ", badge);
        }
        body.append(row);
      }
      table.append(body); wrap.append(table); section.append(wrap);
    } else {
      const empty = document.createElement("p"); empty.className = "roster-note"; empty.textContent = `No recorded ${category.label.toLowerCase()} yet.`; section.append(empty);
    }
    const best = category.your_best;
    if (best && !category.leaders.some(row => row.player_id === best.player_id)) {
      const own = document.createElement("p"); own.className = "leaders-your-best leader-own"; own.dataset.playerId = best.player_id;
      own.textContent = `Your best: #${best.rank} · ${best.player} · ${best.position} · ${best.team.city} · ${best.value}`; section.append(own);
    } else if (!best) {
      const empty = document.createElement("p"); empty.className = "roster-note"; empty.textContent = "Your team has no recorded total in this category yet."; section.append(empty);
    }
    return section;
  });
  document.querySelector("#leaders-lists").replaceChildren(...sections);
}

async function loadLeaders() {
  if (!LEAGUE_LEADERS_ENABLED) return;
  if (!activeTeamId || weekSimulationBusy || advancingSeason || restoring || leadersBusy) return;
  leadersBusy = true;
  const request = ++leadersRequest;
  const team = activeTeamId, seed = activeRunSeed, season = activeSeason, week = currentWeek;
  const isCurrent = () => request === leadersRequest && leadersDialog.open && team === activeTeamId
    && seed === activeRunSeed && season === activeSeason && week === currentWeek;
  if (!leadersDialog.open) leadersDialog.showModal();
  document.querySelector("#leaders-lists").replaceChildren();
  document.querySelector("#leaders-retry").hidden = true;
  const status = document.querySelector("#leaders-status");
  if (!week) { leadersBusy = false; status.textContent = `Season ${season} · Regular season · Play Week 1 to see league leaders.`; return; }
  status.textContent = `Loading Season ${season} leaders through Week ${week}…`;
  try {
    const data = await careerRequest("leaders", { week });
    if (!isCurrent()) return;
    if (data.team?.id !== team || data.run_seed !== seed || data.season !== season || data.week !== week
        || !Array.isArray(data.categories) || data.categories.map(item => item.id).join(",") !== "passing,rushing,receiving,sacks,interceptions") throw new Error("Leader response did not match this career.");
    renderLeaders(data);
    status.textContent = `Season ${season} · Regular season through Week ${week}`;
  } catch {
    if (!isCurrent()) return;
    status.textContent = "League leaders could not be loaded. Your progress is unchanged. Try again.";
    document.querySelector("#leaders-retry").hidden = false;
  } finally {
    if (request === leadersRequest) leadersBusy = false;
  }
}

leadersButton.addEventListener("click", loadLeaders);
document.querySelector("#leaders-retry").addEventListener("click", loadLeaders);
document.querySelector("#leaders-close").addEventListener("click", () => leadersDialog.close());
leadersDialog.addEventListener("close", () => { ++leadersRequest; leadersBusy = false; });

function renderWelcome() {
  document.querySelector("#career-welcome").hidden = !activeTeamId || welcomeDismissed;
}
document.querySelector("#welcome-dismiss").addEventListener("click", () => {
  welcomeDismissed = true;
  renderWelcome();
  focusAfterNoticeDismissal();
  saveProgress();
});
document.querySelector("#welcome-help").addEventListener("click", () => activateView("help", { focus: true }));

function renderHelp() {
  const teamRatingGuide = document.querySelector("#team-rating-guide");
  teamRatingGuide.hidden = activeLineupRules < 38;
  teamRatingGuide.textContent = "Position ratings use current ability in fixed depth slots. QB: 95/5%; WR: 40/30/20/10%; RB and TE: 75/25%; OL: starters average 85%, sixth 10%, seventh 5%; DL and LB: starters average 75%, next backup 20%, last backup 5%; CB: first two average 75%, third 20%, fourth 5%; S: first two average 75%, third 25%. Missing slots contribute zero, with no redistribution. Offense = (QB×1.20 + WR×0.90 + RB×0.90 + TE×0.80 + OL×1.20) ÷ 5. Defense = (CB + DL + LB + S) ÷ 4. Overall = (Offense + Defense) ÷ 2. K1 sets the separate kicking position rating. Games and ranking order use full precision; displayed team ratings round to the nearest whole number. Positional interactions are reserved for the future drive engine.";
  const playerSalaryGuide = document.querySelector("#player-salary-guide");
  playerSalaryGuide.hidden = activeLineupRules < 15;
  playerSalaryGuide.textContent = activeLineupRules >= 45
    ? "Signed salaries are fixed for the contract term. Unsigned rookie offers and expired contracts do not count toward the salary cap or payroll floor. Guaranteed salary owed to released players counts as dead cap through the end of the contract. In Roster, open Payroll breakdown to see signed salaries and dead cap, and use the release preview to see how a cut affects cap space."
    : legacyPlayerSalaryGuide;
  document.querySelector("#salary-growth-guide").hidden = activeLineupRules < 17;
  document.querySelector("#salary-growth-guide").textContent=activeLineupRules>=31 ? "The payroll minimum is exactly 60% of the salary cap. Both limits are hard and must be resolved before training camp. Signed salaries plus retained rookie commitments count toward the minimum; dead cap only counts against the maximum. New free agents must fit remaining cap space even while the roster is above 38. Signed salaries and voluntary increases are guaranteed." : legacySalaryGuide;
  if (activeLineupRules >= 45) {
    const signingRule = activeLineupRules >= 48
      ? "Free-agent signings must fit available cap space and can temporarily put the roster above 38."
      : "Free-agent signings require available cap space and an open roster spot.";
    document.querySelector("#salary-growth-guide").textContent =
      `Clear any cap overage before opening free agency. Only signed, unexpired salaries count toward the 60% payroll floor, which you must meet before starting the season. Dead cap counts against the cap. ${signingRule} Signed salaries and voluntary increases are guaranteed.`;
  }
  if (activeLineupRules>=35) document.querySelector("#salary-growth-guide").textContent += " Each offseason, the league cap rises 2–10%, usually near 6%. New salary demands, rookie pay and minimum salaries follow the same cap growth. Signed salaries stay fixed. Reloading preserves the announced cap.";
  if (activeLineupRules>=36) document.querySelector("#salary-growth-guide").textContent += " Normal veteran demands use each position's best league-wide current/potential average: QB 21%, WR 14%, RB 7.5%, TE 6%, OL 10%, DL 12%, LB 16%, CB 11%, S 8%, K 2.5% of the cap. Anchors refresh before offseason renewals and remain fixed through the market and camp. Wave pricing and destination premiums apply afterward.";
  for (const [id, text] of Object.entries(legacyContractGuides)) document.getElementById(id).textContent = text;
  if (activeLineupRules>=37) {
    document.querySelector("#re-signing-guide").textContent = "Renew or release expired players during the pre-camp market. Review annual pay and term before confirming. Both use (current + potential) ÷ 2: below 70 = 2 years; 70–79.5 = 3; 80–89.5 = 4; 90+ = 5. Age does not set the term. Signed salaries are fully guaranteed and renewals must fit the cap.";
    document.querySelector("#salary-demand-guide").textContent = "Normal veteran demands use the exact (current + potential) ÷ 2, including half points. Offers use pre-camp ratings; development does not change agreed contracts. Signed salaries, inherited deals and rookie draft-slot pay stay fixed.";
    document.querySelector("#salary-curve-guide").textContent = "Veteran salaries interpolate between doubling tiers at 60, 70, 80, 90 and 100, with relative amounts 2, 4, 8, 16 and 32. A rating of 69 has weight 3.8; 71 has 4.4; 85 has 12. Amounts taper below 60 and minimum salaries still apply. Each position's leader sets the dollar scale using its cap share; wave pricing and team premiums apply afterward. Player ratings stop at 99; 100 is the curve endpoint.";
  }
  document.querySelector("#training-camp-guide").textContent=activeLineupRules>=31 ? "After the championship, draft first, then sign free agents and renew or release current players before development. Finish the market, resolve initial cuts and the hard 60% payroll minimum and salary cap, then start training camp. Development happens once; final cuts must preserve both financial limits before the season." : legacyCampGuide;
  if(activeLineupRules>=42){
    for(const id of ['salary-growth-guide','salary-demand-guide','salary-curve-guide','re-signing-guide']){
      const el=document.getElementById(id);el.textContent=el.textContent.replaceAll('before training camp','before the season').replaceAll('pre-camp market','own-player signing stage').replaceAll('pre-camp ratings','preseason ratings').replaceAll('market and camp','market').replaceAll('Wave pricing and destination premiums','Destination premiums').replaceAll('wave pricing and team premiums','team premiums').replaceAll('even while the roster is above 38','with an open roster spot');
    }
    const rookiePay = activeLineupRules >= 45
      ? "Drafted rookies receive a draft-slot salary offer."
      : "Drafted rookies reserve their draft-slot salary.";
    document.querySelector('#rookie-contract-guide').textContent = `${rookiePay} Sign or release each rookie during own-player signing before free agency. Signed contracts are fully guaranteed. Rookie outcomes are revealed when the season starts.`;
    document.querySelector('#training-camp-guide').textContent=`Season ends → Draft → Sign your own players and drafted rookies → Free agency → Roster review → Start season. Aging, development and rookie outcomes happen automatically once at the start of the new season. Rookie outcomes: ${activeLineupRules>=50?'your rookies have 25% boom, 5% bust, 70% regular development; CPU rookies have 25% boom, 25% bust, 50% regular development':'25% boom, 25% bust, 50% regular development'}. Free-agent prices are fixed. An unsigned player can return for one more season, then leaves the pool.`;
  }
  document.querySelector("#training-camp-guide").hidden = activeLineupRules < 18;
  document.querySelector("#rookie-contract-guide").hidden = activeLineupRules < 19;
  document.querySelector("#re-signing-guide").hidden = activeLineupRules < 20;
  document.querySelector("#salary-demand-guide").hidden = activeLineupRules < 26;
  document.querySelector("#salary-curve-guide").hidden = activeLineupRules < 27;
  document.querySelector("#roster-limit-note").textContent = `${activeLineupRules >= 14 ? "Every team starts with 35 players. " : ""}${rosterMinimum() ? `Regular-season roster: ${rosterLimitText()} players.` : `Regular-season maximum: ${rosterLimit()} players.`} Offseason draft picks may temporarily increase the roster. Position minimums appear above each group.`;
  if(activeLineupRules>=48)document.querySelector("#roster-limit-note").textContent += " Roster and position minimums apply before season start.";
  if (activeLineupRules>=39) document.querySelector("#roster-limit-note").textContent += " CPU teams retain at least one backup at every position except kicker.";
  if (activeLineupRules>=40) document.querySelector("#roster-limit-note").textContent += " New draft prospects enter at ages 21–23.";
  document.querySelector("#contract-info").hidden = !activeContracts;
  document.querySelector("#draft-format").textContent = `${activeDraftRounds} rounds · Same order each round · CPU teams balance player quality and position needs. Rookies join your roster without replacing anyone. The regular-season ${rosterMinimum() ? "roster range" : "limit"} is ${rosterLimitText()}.`;
}

function ratingLabel(value) {
  return Math.round(value);
}

function overallRating(ratings) {
  return (ratings.offense + ratings.defense) / 2;
}

function renderRankings(rows = teamRankings) {
  teamRankings = [...rows].sort((a,b) => overallRating(b.ratings)-overallRating(a.ratings)
    || a.team.city.localeCompare(b.team.city) || a.team.id.localeCompare(b.team.id));
  document.querySelector("#rankings-rows").replaceChildren(...teamRankings.map((entry,index) => {
    const row = document.createElement("tr");
    row.dataset.teamId = entry.team.id;
    row.classList.toggle("selected-team", entry.team.id === activeTeamId);
    for (const value of [index+1, entry.team.city, ratingLabel(overallRating(entry.ratings)), ratingLabel(entry.ratings.offense), ratingLabel(entry.ratings.defense)]) {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    }
    const button = document.createElement("button"); button.type = "button";
    button.className = "team-roster-link"; button.dataset.teamId = entry.team.id;
    button.textContent = entry.team.city; button.setAttribute("aria-label", `View ${entry.team.city} roster`);
    row.children[1].replaceChildren(button);
    return row;
  }));
}

const careerPagePaths = { schedule: "/schedule", roster: "/roster" };
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

function setCareerLocation(view, { navigation, playerId, fromRoster }) {
  // Keep existing views in browser history until they get dedicated URLs.
  const path = view === "player" ? playerProfilePath(playerId) : careerPagePaths[view] ?? "/";
  if (location.pathname === path && history.state?.careerView === view) return;
  const state = { careerView: view, ...(fromRoster ? { fromRoster: true } : {}) };
  if (navigation === "push") history.pushState(state, "", path);
  else history.replaceState(state, "", path);
}

function restoreCareerLocation({ popped = false } = {}) {
  const dedicatedView = Object.keys(careerPagePaths).find(view => careerPagePaths[view] === location.pathname);
  const player = /^\/players\/([a-z0-9-]+)$/i.exec(location.pathname);
  const savedView = history.state?.careerView;
  const otherView = popped && viewTabs.some(tab => tab.id === `view-${savedView}` && !tab.hidden)
    ? savedView : null;
  const view = player ? "player" : dedicatedView ?? otherView
    ?? (popped ? "roster" : scheduleSection.dataset.view);
  if (!view) return;
  activateView(view, { playerId: player?.[1], navigation: popped ? "pop" : "replace" });
  if (popped || player) focusCareerPage();
}

function focusAfterNoticeDismissal() {
  if (narrowMenu?.matches && !sideMenu.hasAttribute("data-open")) {
    sideMenuToggle.focus({ preventScroll: true });
    return;
  }
  const target = document.querySelector('.view-tab[aria-selected="true"]')
    ?? document.querySelector("#player-overview:not([hidden]) #player-overview-name");
  target?.focus({ preventScroll: true });
}

function focusCareerPage() {
  const view = scheduleSection.dataset.view;
  const returnId = view === "roster" && history.state?.rosterPlayer;
  const link = returnId && [...document.querySelectorAll("#roster-groups .player-profile-link")]
    .find(item => item.pathname === playerProfilePath(returnId)
      && !item.closest("[hidden]") && item.closest("details").open);
  const heading = document.getElementById(view === "player" ? "player-overview-name" : `${view}-title`);
  (link || heading || document.getElementById(`view-${view}`))?.focus({ preventScroll: true });
  const top = view === "roster" ? history.state?.rosterScroll ?? 0 : 0;
  if (window.scrollY !== top) window.scrollTo({ top, behavior: "instant" });
}

window.addEventListener("popstate", () => {
  if (activeTeamId && !restoring) restoreCareerLocation({ popped: true });
});

function activateView(id, { focus = false, navigation = "auto", playerId, fromRoster } = {}) {
  if (id === "draft" && !draftNavigationAvailable()) return;
  if (id === "free-agency" && (!freeAgencyState || (freeAgencyState.complete && activeLineupRules<48))) return;
  if (id === "trades") return; // Trading is temporarily paused in the interface.
  if (id === "help") renderHelp();
  scheduleSection.dataset.view = id;
  playerOverview.hidden = id !== "player";
  if (id === "player") renderPlayerOverview(playerId);
  const pageName = id === "player" ? document.querySelector("#player-overview-name").textContent
    : document.getElementById(`view-${id}`).textContent;
  document.title = `${pageName} · Arcade League`;
  const menuView = document.getElementById(id === "player" ? "view-roster" : `view-${id}`);
  const section = menuView.dataset.section;
  for (const entry of careerMenu) {
    const selected = entry.dataset.menuSection === section;
    entry.setAttribute("aria-pressed", String(selected));
    if (selected) sideMenu.setAttribute("aria-label", `${entry.textContent} pages`);
  }
  for (const tab of viewTabs) {
    const selected = tab.id === `view-${id}`;
    tab.toggleAttribute("data-outside-section", tab.dataset.section !== section);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected || (id === "player" && tab.id === "view-roster") ? 0 : -1;
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    panel.hidden = !selected;
    if (selected && focus) {
      const target = narrowMenu?.matches && !sideMenu.hasAttribute("data-open") ? panel : tab;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
  if (navigation !== "pop" && !(navigation === "auto" && restoring)) {
    setCareerLocation(id, { navigation, playerId, fromRoster });
  }
  if (id === "draft") {
    if (!draftState && !draftBusy) loadDraft();
    else if (draftScrollPending) returnToDraftTop();
  }
}

for (const entry of careerMenu) {
  entry.addEventListener("click", () => {
    if (entry.getAttribute("aria-pressed") === "true") return;
    activateView(entry.dataset.menuView, { navigation: "push" });
  });
}

viewTabs.forEach(tab => {
  const view = tab.id.slice(5);
  tab.addEventListener("click", event => {
    if (!followCareerLink(event)) return;
    activateView(view, { navigation: "push" });
    if (narrowMenu?.matches) {
      setSideMenu(false);
      document.getElementById(tab.getAttribute("aria-controls")).focus();
    } else if (careerPagePaths[view]) {
      focusCareerPage();
    }
  });
  tab.addEventListener("keydown", event => {
    const tabs = viewTabs.filter(item => !item.hidden && item.dataset.section === tab.dataset.section);
    const index = tabs.indexOf(tab);
    let next;
    if (event.key === " " && tab.matches("a")) next = index;
    else if (["ArrowDown", "ArrowRight"].includes(event.key)) next = (index + 1) % tabs.length;
    else if (["ArrowUp", "ArrowLeft"].includes(event.key)) next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    activateView(tabs[next].id.slice(5), { focus: true, navigation: "push" });
  });
});
function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function renderTeamOptions(teams) {
  const grouped = teams.reduce((groups, team) => {
    groups[team.group] ??= [];
    groups[team.group].push(team);
    return groups;
  }, {});
  select.replaceChildren(new Option("Select a city", ""));

  for (const [group, groupTeams] of Object.entries(grouped)) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = group;
    for (const team of groupTeams) {
      optgroup.append(new Option(team.city, team.id));
    }
    select.append(optgroup);
  }
}

function updateRetirementBadge(badge, ended) {
  const label = ended ? "Retired" : "Retiring after this season";
  const summary = document.createElement("summary");
  summary.textContent = ended ? "Retired" : "*";
  summary.title = label;
  summary.setAttribute("aria-label", label);
  const explanation = document.createElement("span");
  explanation.className = "retirement-explanation";
  explanation.textContent = label;
  badge.replaceChildren(summary, explanation);
}

function addRetirementBadge(cell, player) {
  if (!player.retiring_after_season) return;
  const badge = document.createElement("details");
  badge.className = "retirement-badge";
  updateRetirementBadge(badge, playoffState?.postseason_complete && !activeTrainingCamp);
  cell.append(document.createTextNode(" "), badge);
}

function renderRetirements() {
  const section = document.querySelector("#retirement-summary");
  const ended = activeLineupRules >= 10 && playoffState?.postseason_complete;
  section.hidden = !ended || !seasonRetirees.length || Boolean(draftState?.complete);
  const list = document.querySelector("#retirement-list");
  list.replaceChildren();
  for (const player of seasonRetirees) {
    const item = document.createElement("li");
    item.textContent = `${player.name} · ${player.position} · Age ${player.age} · Current ${player.current_rating}`;
    list.append(item);
  }
  const retiredIds = new Set(ended ? seasonRetirees.map(p => p.id) : []);
  for (const row of document.querySelectorAll("#roster-groups .roster-rating-wrap .roster-player")) row.hidden = retiredIds.has(row.dataset.playerId);
  for (const badge of document.querySelectorAll("#roster-groups .retirement-badge")) updateRetirementBadge(badge, ended && !activeTrainingCamp);
  const count = rosterProfile?.roster.filter(p => !retiredIds.has(p.id)).length ?? 0;
  if (rosterProfile) document.querySelector("#roster-title").textContent = `Roster · ${count} players`;
  for (const group of document.querySelectorAll("#roster-groups .roster-group")) {
    const rule = rosterProfile.roster_rules.find(r => r.position === group.dataset.position);
    const remaining = rosterProfile.roster.filter(p => p.position === rule.position && !retiredIds.has(p.id)).length;
    group.querySelector("summary").textContent = `${rule.position} · ${remaining} players · minimum ${rule.minimum}`;
  }
}

function addRookieBadge(cell, player) {
  const match = /^rookie-\d+-(\d+)-\d+$/.exec(player.id);
  if (!match || Number(match[1]) !== rookieSeason) return;
  const badge = document.createElement("span");
  badge.className = "rookie-badge";
  const undrafted = player.rookie_origin === "undrafted";
  badge.textContent = undrafted ? "UDFA" : "R";
  badge.title = undrafted ? "Undrafted rookie free agent" : "Rookie · most recent draft class";
  badge.setAttribute("aria-label", undrafted ? "Undrafted rookie free agent" : "Rookie");
  cell.append(document.createTextNode(" "), badge);
}

function addFreeAgentBadge(cell, player) {
  if (player.contract?.category !== "free_agent") return;
  const match = /^rookie-\d+-(\d+)-\d+$/.exec(player.id);
  if (match && Number(match[1]) === rookieSeason && player.rookie_origin === "undrafted") return;
  const badge = document.createElement("span");
  badge.className = "free-agent-badge";
  badge.textContent = "F";
  badge.title = "Free-agent signing · current contract";
  badge.setAttribute("aria-label", "Free-agent signing");
  cell.append(document.createTextNode(" "), badge);
}

function addPotentialArrow(cell, player) {
  const delta = player.potential_change ?? 0;
  if (!delta) return;
  const trend = document.createElement("span");
  trend.className = `potential-change ${delta > 0 ? "improved" : "declined"}`;
  trend.textContent = ` ${delta > 0 ? "↑ +" : "↓ "}${delta}`;
  const origin = player.rookie_outcome ? "draft estimate" : "previous season";
  trend.title = `Potential change from ${origin}`;
  trend.setAttribute("aria-label", `Potential ${delta > 0 ? "increased" : "decreased"} by ${Math.abs(delta)}, from ${player.potential_rating-delta} to ${player.potential_rating}`);
  cell.append(trend);
}

function salaryLabel(contract) {
  if (contract.status === "provisional") return `$${(contract.annual_salary / 1000000).toFixed(2)}M/yr · ${contract.years} ${contract.years === 1 ? "yr" : "yrs"} · Provisional`;
  const term = ["renewal_due", "expired"].includes(contract.status) ? "Contract expired"
    : `${contract.years_remaining} ${contract.years_remaining === 1 ? "yr" : "yrs"}${contract.status === "active" ? " left" : ""}`;
  return `$${(contract.annual_salary / 1000000).toFixed(2)}M/yr · ${term}`;
}

function addSalaryCell(row, contract) {
  const cell = document.createElement("td");
  cell.className = "salary-cell";
  cell.textContent = contract ? salaryLabel(contract) : "—";
  if (contract) cell.title = contract.status === "provisional" ? `Expected ${contract.years}-year deal starting Season ${contract.starts_season}; unsigned until retained past ${activeLineupRules >= 29 ? "the offseason" : "training camp"}` : `${contract.years}-year contract · Season ${contract.signed_season} through ${contract.expires_after_season}`;
  row.append(cell);
}

function addMobilePlayerDetails(cell, player, contract) {
  cell.classList.add("player-row-name");
  const details = document.createElement("span");
  details.className = "mobile-player-details";
  details.setAttribute("role", "group");
  const fields = [player.position, player.age, player.current_rating, player.potential_rating];
  const labels = [player.position, `Age ${player.age}`, `Current rating ${player.current_rating}`,
    `Potential rating ${player.potential_rating}`];
  if (contract) {
    const salary = faMoney(contract.annual_salary).replace(/\.?0+M$/, "M");
    const years = contract.years_remaining ?? contract.years;
    const expired = ["renewal_due", "expired"].includes(contract.status);
    fields.push(salary, expired ? "Expired" : `${years}\u00a0y`);
    labels.push(`${salary} per year`, expired ? "Contract expired"
      : `${years} ${years === 1 ? "year" : "years"}${contract.status === "active" ? " remaining" : ""}`);
  }
  details.setAttribute("aria-label", labels.join(", "));
  const text = document.createElement("span");
  text.setAttribute("aria-hidden", "true");
  text.textContent = ` · ${fields.join(" · ")}`;
  details.append(text);
  cell.append(details);
}

function followCareerLink(event) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey
      || event.shiftKey || event.altKey) return false;
  event.preventDefault();
  return true;
}

function playerProfilePath(id) {
  return `/players/${encodeURIComponent(id)}`;
}

function addPlayerProfileLink(cell, player) {
  const link = document.createElement("a");
  link.className = "player-profile-link";
  link.href = playerProfilePath(player.id);
  link.textContent = player.name;
  link.addEventListener("click", event => {
    if (!followCareerLink(event)) return;
    history.replaceState({
      careerView: "roster", rosterPlayer: player.id, rosterScroll: window.scrollY,
    }, "", careerPagePaths.roster);
    activateView("player", { navigation: "push", playerId: player.id, fromRoster: true });
    focusCareerPage();
  });
  cell.replaceChildren(link);
}

function readPlayerContractHistory(save) {
  if (!Array.isArray(save.playerContractHistory)) return [];
  const validYears = new Map();
  for (const year of save.playerContractHistory) {
    if (!Number.isInteger(year?.season) || year.season < 1 || year.season > save.season
        || !Array.isArray(year.contracts) || year.contracts.length > 44) continue;
    const contracts = year.contracts.filter(contract => typeof contract?.playerId === "string"
      && Number.isSafeInteger(contract.annualSalary) && contract.annualSalary > 0
      && Number.isInteger(contract.start) && contract.start >= 1 && contract.start <= year.season
      && Number.isInteger(contract.end) && contract.end >= year.season);
    if (contracts.length) validYears.set(year.season, { season: year.season, contracts });
  }
  return [...validYears.values()];
}

function recordSeasonContracts(season, history) {
  // The season roster is still intact here, before applying restored offseason actions.
  if (history.some(year => year.season === season)) return history;
  const contracts = rosterProfile.roster
    .filter(({ contract }) => contract && contract.signed_season <= season
      && contract.expires_after_season >= season)
    .map(({ id, contract }) => ({
      playerId: id,
      annualSalary: contract.annual_salary,
      start: contract.signed_season,
      end: contract.expires_after_season,
    }));
  return contracts.length ? [...history, { season, contracts }] : history;
}

function renderPlayerAttributes(player) {
  const definitions = rosterProfile.roster_rules
    .find(rule => rule.position === player.position)?.attributes ?? [];
  const general = [];
  const position = [];
  for (const { key, label } of definitions) {
    const value = player.attributes?.[key];
    if (!Number.isFinite(value)) continue;
    const row = document.createElement("div");
    const name = document.createElement("dt");
    name.textContent = label;
    const rating = document.createElement("dd");
    rating.textContent = value;
    row.append(name, rating);
    const group = ["iq", "speed", "durability"].includes(key) ? general : position;
    group.push(row);
  }
  for (const [id, rows] of [["general", general], ["position", position]]) {
    const group = document.querySelector(`#player-attributes-${id}`);
    group.querySelector("dl").replaceChildren(...rows);
    group.hidden = rows.length === 0;
  }
  document.querySelector("#player-attributes").hidden = !general.length && !position.length;
}

function renderPlayerOverview(playerId) {
  const player = rosterProfile.roster.find(item => item.id === playerId)
    ?? seasonRetirees.find(item => item.id === playerId);
  document.querySelector("#player-overview-unavailable").hidden = Boolean(player);
  document.querySelector("#player-overview-content").hidden = !player;
  if (!player) {
    document.querySelector("#player-overview-name").textContent = "Player unavailable";
    return;
  }
  const terms = player.contract ?? player.contract_offer;
  const pick = player.draft_pick ?? terms?.overall_pick;
  const draftPosition = pick ? `Round ${Math.ceil(pick / 30)} · #${pick} overall`
    : player.rookie_origin === "undrafted" ? "Undrafted"
    : player.id.startsWith("rookie-") ? "Pick unavailable"
    : player.id.startsWith("replacement-") ? "Replacement player"
    : "Before this career";
  const details = {
    name: player.name,
    position: player.position,
    age: player.age,
    height: player.height_inches ? `${Math.floor(player.height_inches / 12)}′ ${player.height_inches % 12}″` : "—",
    weight: player.weight_lbs ? `${player.weight_lbs} lb` : "—",
    current: player.current_rating,
    potential: player.potential_rating,
    draft: draftPosition,
  };
  for (const [field, value] of Object.entries(details)) {
    document.querySelector(`#player-overview-${field}`).textContent = value;
  }
  renderPlayerAttributes(player);

  const rows = [];
  for (const { season, contracts } of playerContractHistory) {
    if (season >= rookieSeason) continue;
    const archived = contracts.find(contract => contract.playerId === player.id);
    if (archived) rows.push([season, "Past", archived.start, archived.end, archived.annualSalary]);
  }
  let summary = "No signed contract or pending offer.";
  if (terms) {
    const provisional = terms.status === "provisional";
    const start = terms.signed_season ?? terms.starts_season;
    const end = terms.expires_after_season ?? start + terms.years - 1;
    const term = terms.years === 1 ? "1 year" : `${terms.years} years`;
    summary = `${salaryLabel(terms)} · ${term} · Season ${start}${end === start ? "" : `–${end}`}`;
    if (terms.fully_guaranteed) summary += " · Fully guaranteed";
    for (let season = Math.max(start, rookieSeason); season <= end; season++) {
      const status = provisional ? "Provisional" : season === activeSeason ? "Current" : "Scheduled";
      rows.push([season, status, start, end, terms.annual_salary]);
    }
  }
  const body = document.querySelector("#player-contract-rows");
  body.replaceChildren();
  for (const [season, status, start, end, salary] of rows.sort((a, b) => a[0] - b[0])) {
    const row = body.insertRow();
    row.insertCell().textContent = season;
    row.insertCell().textContent = status;
    row.insertCell().textContent = start === end ? start : `${start}–${end}`;
    row.insertCell().textContent = faMoney(salary);
  }
  document.querySelector("#player-contract-summary").textContent = summary;
  document.querySelector("#player-contract-table").hidden = rows.length === 0;
}

document.querySelector("#player-overview-return").addEventListener("click", event => {
  if (!followCareerLink(event)) return;
  if (history.state?.fromRoster) history.back();
  else {
    activateView("roster");
    focusCareerPage();
  }
});

function createRosterGroups(profile, includeStats = true) {
  return profile.roster_rules.map((rule) => {
    const players = profile.roster.filter(player => player.position === rule.position);
    const group = document.createElement("details");
    group.className = "roster-group";
    group.dataset.position = rule.position;
    group.open = true;
    const summary = document.createElement("summary");
    summary.textContent = `${rule.position} · ${rule.count} players · minimum ${rule.minimum}`;
    const wrap = document.createElement("div");
    wrap.className = "table-wrap roster-rating-wrap";
    const table = document.createElement("table");
    table.className = "roster-table";
    const head = document.createElement("thead");
    const headings = document.createElement("tr");
    for (const label of ["Depth", "Player", "Age", "Current", "Potential", ...(profile.lineup_rules >= 15 ? ["Salary / term"] : [])]) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      headings.append(cell);
    }
    head.append(headings);
    const body = document.createElement("tbody");
    for (const player of players) {
      const row = document.createElement("tr");
      row.className = "roster-player";
      row.classList.toggle("is-starter", player.depth <= rule.minimum);
      row.dataset.starter = String(player.depth <= rule.minimum);
      row.dataset.playerId = player.id;
      for (const value of [`${player.position}${player.depth}`, player.name, player.age, player.current_rating, player.potential_rating]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      if (includeStats) addPlayerProfileLink(row.children[1], player);
      const contract = profile.lineup_rules >= 15 ? player.contract ?? player.contract_offer : null;
      if (profile.lineup_rules >= 15) addSalaryCell(row, contract);
      addRookieBadge(row.children[1], player);
      addFreeAgentBadge(row.children[1], player);
      addRetirementBadge(row.children[1], player);
      if (includeStats) addMobilePlayerDetails(row.children[1], player, contract);
      addPotentialArrow(row.children[4], player);
      const delta = player.rating_change ?? 0;
      if (delta) {
        const trend = document.createElement("span");
        trend.className = `rating-change ${delta > 0 ? "improved" : "declined"}`;
        trend.textContent = ` ${delta > 0 ? "↑ +" : "↓ "}${delta}`;
        trend.title = player.rookie_outcome ? "Current rating change from draft estimate" : "Change since last offseason";
        row.children[3].append(trend);
      }
      body.append(row);
    }
    table.append(head, body);
    wrap.append(table);
    const statsWrap = document.createElement("div");
    statsWrap.className = "table-wrap roster-stats-wrap";
    const untracked = document.createElement("p");
    untracked.className = "roster-note roster-untracked-note";
    untracked.textContent = "Season production isn't tracked for this position yet. Ratings are shown below.";
    if (includeStats) group.append(summary, untracked, wrap, statsWrap);
    else group.append(summary, wrap);
    return group;
  });
}

function clearDevelopmentRecap() {
  developmentRecap = null;
  if (developmentDialog.open) developmentDialog.close();
  document.querySelector("#development-recap-rows").replaceChildren();
  document.querySelector("#development-recap-summary").textContent = "";
  document.querySelector("#development-show-unchanged").checked = false;
}

function developmentRecapAvailable() {
  if (!developmentRecap) return false;
  return activeTrainingCamp ? developmentRecap.season === activeSeason + 1
    : developmentRecap.season === activeSeason && currentWeek === 0;
}

function updateDevelopmentRecapVisibility() {
  const available = developmentRecapAvailable();
  if (!available && developmentDialog.open) developmentDialog.close();
}

function setDevelopmentRecap(profile, season) {
  if (season < 2 || profile.lineup_rules < 3) return;
  // Capture the season-start profile before draft additions/cuts or scouting.
  // Restore already fetches this same profile before replaying the current draft.
  developmentRecap = { season, players: profile.roster.map(player => ({ ...player })) };
  renderDevelopmentRecap();
  updateDevelopmentRecapVisibility();
}

function renderDevelopmentRecap() {
  if (!developmentRecap) return;
  const players = developmentRecap.players;
  const improved = players.filter(p => p.rating_change > 0).length;
  const declined = players.filter(p => p.rating_change < 0).length;
  const booms = players.filter(p => p.rookie_outcome === "boom").length;
  const busts = players.filter(p => p.rookie_outcome === "bust").length;
  const changed = p => Boolean(p.rating_change || p.potential_change);
  const unchanged = players.filter(p => !changed(p)).length;
  const potentialOnly = players.filter(p => !p.rating_change && p.potential_change).length;
  const knownPotential = players.every(p => Number.isFinite(p.potential_change));
  document.querySelector("#development-recap-title").textContent = `Season ${developmentRecap.season} player development`;
  document.querySelector("#development-recap-summary").textContent =
    `${improved} improved · ${declined} declined in current rating · ${potentialOnly} potential-only changes · ${unchanged} ${knownPotential ? "unchanged in both ratings" : "with no recorded change"}. Rookies: ${booms} boom · ${busts} bust.`;
  document.querySelector("#development-recap-legacy").hidden = knownPotential;
  const showUnchanged = document.querySelector("#development-show-unchanged").checked;
  const rows = players.filter(p => showUnchanged || changed(p) || ["boom", "bust"].includes(p.rookie_outcome)).map(player => {
    const row = document.createElement("tr"); row.dataset.playerId = player.id;
    const current = player.rating_change ?? 0, potential = player.potential_change;
    const outcome = player.rookie_outcome === "boom" ? "Boom" : player.rookie_outcome === "bust" ? "Bust"
      : current > 0 ? "Improved" : current < 0 ? "Declined" : potential > 0 ? "Potential increased"
      : potential < 0 ? "Potential decreased" : player.rookie_outcome === "normal" ? "Rookie · Unchanged" : "Unchanged";
    for (const value of [player.name, player.position, outcome]) {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    }
    for (const [value, delta] of [[player.current_rating, current], [player.potential_rating, potential]]) {
      const cell = document.createElement("td");
      cell.textContent = Number.isFinite(delta)
        ? `${value - delta} → ${value} (${delta > 0 ? "+" : ""}${delta})` : `${value} (change unavailable)`;
      if (delta) cell.className = delta > 0 ? "development-improved" : "development-declined";
      row.append(cell);
    }
    return row;
  });
  document.querySelector("#development-recap-rows").replaceChildren(...rows);
  document.querySelector("#development-recap-empty").hidden = rows.length > 0;
  document.querySelector("#development-recap-scroll").hidden = rows.length === 0;
}

document.querySelector("#development-close").addEventListener("click", () => developmentDialog.close());
document.querySelector("#development-show-unchanged").addEventListener("change", renderDevelopmentRecap);

function renderTeamProfile(profile, latestDraftSeason = activeSeason, { preserveStats = false } = {}) {
  rookieSeason = latestDraftSeason;
  rosterProfile = profile;
  renderPayroll();
  if (!preserveStats) {
    rosterMode = "ratings";
    rosterCompetition.value = "regular";
    rosterTotals = { regular: profile.roster_stats, playoffs: profile.roster_stats };
  }
  document.querySelector("#overall-rating").textContent = ratingLabel(overallRating(profile.ratings));
  renderRankings(profile.rankings ?? []);
  document.querySelector("#offense-rating").textContent = ratingLabel(profile.ratings.offense);
  document.querySelector("#defense-rating").textContent = ratingLabel(profile.ratings.defense);
  // Keep the shared inline confirmation alive when replacing roster rows.
  rosterManagement.append(cutConfirmation);
  const groups = createRosterGroups(profile);
  document.querySelector("#roster-groups").replaceChildren(...groups);
  document.querySelector("#development-note").textContent = profile.lineup_rules >= 3
    ? "Ratings change once each offseason by position and age. Potential is a possible ceiling; arrows show last offseason’s actual change. Longevity varies by player."
    : "This saved season keeps its original ratings. Position-specific development and aging begin next season.";
  document.querySelector("#roster-title").textContent = `Roster · ${profile.roster.length} players`;
  if (profile.lineup_rules >= 5) document.querySelector("#development-note").textContent += " Under-25 players outside QB/K can earn +1 from a regular rotation role, within potential.";
  if (profile.lineup_rules >= 10) document.querySelector("#development-note").textContent += " Retirement plans use position, age, current rating and hidden longevity. Retiring players leave after the postseason. After the draft, unfilled roster spots receive low-rated replacements.";
  if (profile.lineup_rules >= 9) document.querySelector("#development-note").textContent += " Rookies have a 20% boom / 5% bust / 75% normal preseason reassessment and up to 1–2 current rating growth within potential. Young kickers develop toward potential; seasonal form varies by up to 4 around underlying ability. Older kickers decline. Ratings stay fixed during weekly play.";
  else if (profile.lineup_rules >= 8) document.querySelector("#development-note").textContent += " At their first preseason, rookies have a 20% boom / 5% bust / 75% normal reassessment. Non-kickers then gain up to 1–2 current rating within potential; kickers keep their seasonal-form model. Ratings stay fixed during weekly play. Arrows include the combined preseason change.";
  else if (profile.lineup_rules >= 7) document.querySelector("#development-note").textContent += " At their first season start, rookies have a 15% boom / 15% bust / 70% normal reassessment. Potential arrows show changes from draft estimates or the previous season.";
  if(profile.lineup_rules>=42)document.querySelector('#development-note').textContent='Ratings change automatically once at season start. Rookie outcomes are 25% boom, 25% bust and 50% regular development. Potential is a possible ceiling; arrows show the actual change.';
  if(profile.lineup_rules>=50)document.querySelector('#development-note').textContent='Ratings change automatically once at season start. Your rookies: 25% boom, 5% bust, 70% regular development. CPU rookies: 25% boom, 25% bust, 50% regular development. Potential is a possible ceiling; arrows show the actual change.';
  rosterSection.hidden = false;
  renderRosterStats();
  renderRetirements();

}

function renderRosterStats() {
  if (!rosterProfile) return;
  const showStats = rosterMode === "stats";
  rosterSection.classList.toggle("stats-view", showStats);
  document.querySelector("#roster-ratings-button").setAttribute("aria-pressed", String(!showStats));
  document.querySelector("#roster-stats-button").setAttribute("aria-pressed", String(showStats));
  document.querySelector("#roster-competition-control").hidden = !showStats;
  const status = document.querySelector("#roster-stats-status");
  status.hidden = !showStats;
  const snapshot = rosterTotals[rosterCompetition.value];
  const competition = rosterCompetition.value === "regular" ? "Regular season" : "Playoffs";
  status.textContent = `${competition} · ${snapshot.games} team game${snapshot.games === 1 ? "" : "s"} recorded.${snapshot.games ? "" : " No completed games in this competition."}`;
  const totals = new Map(snapshot.players.map(player => [player.player_id, player]));
  const decimal = value => value == null ? "—" : value.toFixed(1);
  const percentage = value => value == null ? "—" : `${value.toFixed(1)}%`;
  const column = (category, key, label, format) => ({ category, key, label, format });
  const modern = rosterProfile.lineup_rules >= 5;
  document.querySelector("#roster-stats-note").textContent = modern
    ? "Snaps and defense/line stats are aggregate estimates. Under-25 reserves outside QB/K get development roles. Tackles include sacks; pass snaps include sacks."
    : "Defense and line stats are aggregate estimates. Tackles include sacks; pass snaps include sacks.";
  const receiving = [...(modern ? [column("receiving", "targets", "Targets")] : []), column("receiving", "receptions", "Rec"), column("receiving", "yards", "Rec Yds"),
    column("receiving", "yards_per_reception", "Y/Rec", decimal), column("receiving", "touchdowns", "Rec TD")];
  const defense = [
    ...(modern ? [] : [column("defense", "snaps", "Snaps")]),
    column("defense", "tackles", "Tackles"),
    column("defense", "sacks", "Sacks"),
    column("defense", "interceptions", "INT"),
  ];
  const columns = {
    DL: defense, LB: defense, CB: defense, S: defense,
    OL: [column("blocking", "pass_block_snaps", "Pass snaps"),
      column("blocking", "run_block_snaps", "Run snaps"), column("blocking", "sacks_allowed", "Sacks allowed")],
    QB: [column("passing", "completions", "Cmp"), column("passing", "attempts", "Att"),
      column("passing", "completion_percentage", "Cmp%", percentage), column("passing", "yards", "Pass Yds"),
      column("passing", "touchdowns", "TD"), column("passing", "interceptions", "INT"),
      column("passing", "yards_per_attempt", "Y/A", decimal), column("passing", "passer_rating", "Passer rating", decimal)],
    RB: [column("rushing", "attempts", "Carries"), column("rushing", "yards", "Rush Yds"),
      column("rushing", "yards_per_carry", "Y/Carry", decimal), column("rushing", "touchdowns", "Rush TD"), ...receiving],
    WR: receiving, TE: receiving,
    K: [column("kicking", "field_goals_made", "FGM"), column("kicking", "field_goals_attempted", "FGA"),
      column("kicking", "field_goal_percentage", "FG%", percentage),
      column("kicking", "longest_field_goal", "Long FG", value => value == null ? "—" : `${value} yd`),
      column("kicking", "extra_points_made", "XPM"), column("kicking", "extra_points_attempted", "XPA"),
      column("kicking", "kicking_points", "Pts")],
  };
  for (const group of document.querySelectorAll("#roster-groups .roster-group")) {
    const position = group.dataset.position;
    const tracked = Boolean(columns[position]);
    group.querySelector(".roster-rating-wrap").hidden = showStats && tracked;
    group.querySelector(".roster-untracked-note").hidden = !showStats || tracked;
    const wrap = group.querySelector(".roster-stats-wrap");
    wrap.hidden = !showStats || !tracked;
    if (!showStats || !tracked) continue;
    const table = document.createElement("table");
    table.className = "roster-table roster-season-table";
    const caption = document.createElement("caption");
    caption.textContent = `${position} · ${competition}`;
    const head = document.createElement("thead");
    const headings = document.createElement("tr");
    for (const label of ["Depth", "Player", "Age", ...(modern ? ["Snaps"] : []), ...columns[position].map(item => item.label)]) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      headings.append(cell);
    }
    head.append(headings);
    const body = document.createElement("tbody");
    const retired = seasonRetirees.filter(p => !rosterProfile.roster.some(current => current.id === p.id));
    for (const player of [...rosterProfile.roster,...retired].filter(player => player.position === position)) {
      const row = document.createElement("tr");
      row.className = "roster-season-player";
      row.dataset.playerId = player.id;
      const entry = totals.get(player.id);
      const values = [player.depth, player.name, player.age, ...(modern ? [entry.snaps ?? 0] : []), ...columns[position].map(item => {
        const value = entry[item.category][item.key] ?? (item.key === "targets" ? 0 : null);
        return item.format ? item.format(value) : value;
      })];
      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      addPlayerProfileLink(row.children[1], player);
      addRookieBadge(row.children[1], player);
      addFreeAgentBadge(row.children[1], player);
      addRetirementBadge(row.children[1], player);
      body.append(row);
    }
    table.append(caption, head, body);
    wrap.replaceChildren(table);
  }
}

document.querySelector("#roster-ratings-button").addEventListener("click", () => {
  rosterMode = "ratings";
  renderRosterStats();
});
document.querySelector("#roster-stats-button").addEventListener("click", () => {
  rosterMode = "stats";
  renderRosterStats();
});
rosterCompetition.addEventListener("change", renderRosterStats);

function hasLineupContext(context = null) {
  return Boolean((context?.career ?? activeCareer).length || (context?.lineupChanges ?? activeLineupChanges).length || (context?.seasonDrops ?? activeSeasonDrops).length);
}

function draftNavigationAvailable() {
  return Boolean(activeTeamId) && !careerEnded() && Boolean(playoffState?.postseason_complete)
    && activeSeason < 999 && !activeTrainingCamp && freeAgencyState === null;
}

function updatePhaseActions() {
  document.querySelector("#career-week").textContent = currentWeek < 17
    ? `Week ${currentWeek + 1}`
    : playoffState?.postseason_complete ? "Offseason" : "Postseason";
  leadersButton.hidden = !LEAGUE_LEADERS_ENABLED;
  leadersButton.disabled = !LEAGUE_LEADERS_ENABLED || !activeTeamId || weekSimulationBusy || advancingSeason || restoring;
  const draftingStarted = activeDraftChoices !== null;
  document.querySelector("#season-status").hidden = draftingStarted;
  if (draftingStarted) {
    renderQualification(null);
    seasonSimulationStatus.hidden = true;
    if (!careerEnded()) document.querySelector("#owner-update").hidden = true;
  }
  const live = Boolean(activeTeamId) && !careerEnded();
  const regular = live && currentWeek < 17;
  simulateButton.hidden = !regular || seasonSimulationActive;
  simulateSeasonButton.hidden = !regular || seasonSimulationActive;
  simulationMore.hidden = !regular || seasonSimulationActive;
  if (simulationMore.hidden) {
    simulationMore.open = false;
    closeSeasonConfirmation(false);
  }
  stopSeasonButton.hidden = !regular || !seasonSimulationActive;
  playoffsStart.hidden = !live || currentWeek !== 17 || playoffState !== null;
  playoffSimulate.hidden = !live || !playoffState || playoffState.postseason_complete;
  const offseason = live && Boolean(playoffState?.postseason_complete) && activeSeason < 999;
  const drafted = Boolean(draftState?.complete) && activeDraftChoices?.length === activeDraftRounds;
  const draftAvailable = draftNavigationAvailable();
  draftButton.hidden = !draftAvailable;
  document.querySelector("#view-draft").hidden = !draftAvailable;
  document.querySelector("#roster-draft-return").hidden = !draftAvailable;
  document.querySelector("#roster-draft-return").textContent = draftState ? "Back to draft" : "Open draft";
  const campRequired = activeLineupRules >= 18 && !activeTrainingCamp;
  campButton.hidden = !offseason || !drafted || !campRequired;
  campButton.disabled = campBusy || draftBusy || cutBusy || advancingSeason;
  manageRoster.hidden = activeFreeAgency !== null || !offseason || !drafted || campRequired;
  nextSeasonButton.hidden = (activeFreeAgency !== null && !freeAgencyState?.complete) || !offseason || !drafted || campRequired || !rosterReady();
  document.querySelector("#training-camp-status").hidden = !activeTrainingCamp || activeFreeAgency !== null;
  document.querySelector("#training-camp-status").textContent = activeTrainingCamp ? `Training camp · Season ${activeSeason + 1} development complete. Finalize your roster before continuing.` : "";
  if (activeLineupRules>=31) {
    const closed=Boolean(freeAgencyState?.complete);
    campButton.hidden=!offseason||!drafted||!closed||activeTrainingCamp;
    campButton.disabled=campBusy||cutBusy||draftBusy||freeAgencyBusy||advancingSeason||!rosterReady();
    manageRoster.hidden=!offseason||!drafted||activeFreeAgency===null;
    nextSeasonButton.hidden=!offseason||!drafted||(activeFreeAgency!==null&&!activeTrainingCamp);
    document.querySelector("#training-camp-status").hidden=!closed;
    document.querySelector("#training-camp-status").textContent=activeTrainingCamp ? "Development is complete. Make any final cuts while preserving roster and payroll limits." : "Free agency is complete. Resolve initial cuts and both payroll limits, then start training camp.";
    renderFloorControls();
  }
  if(activeLineupRules>=42){
    renderOwnSigning();campButton.hidden=true;document.querySelector('#training-camp-status').hidden=true;
    manageRoster.hidden=!offseason||!drafted||activeFreeAgency===null||Boolean(activeLineupRules<48&&ownSigningState?.complete&&!freeAgencyState?.complete);
    nextSeasonButton.hidden=!offseason||!drafted||Boolean(activeLineupRules<48&&ownSigningState?.complete&&!freeAgencyState?.complete);
  }

}

function createRunSeed() {
  const candidate = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  return candidate === activeRunSeed ? (candidate % 4294967295) + 1 : candidate;
}

function renderSchedule(data, runSeed, { priorStandings = {}, history = [], career = [], lineupRules = NEW_CAREER_RULES, developmentStart = 1, rebuildTeam = null, contracts = true, gmExtensionRules = 2, lineupChanges = [], careerStartWeek = 1, draftRounds = 6, seasonDrops = [], contractHistory = [] } = {}) {
  closeSeasonConfirmation(false);
  simulationMore.open = false;
  clearLeaders();
  if (rosterDialog.open) rosterDialog.close();
  weekSimulationBusy = false;
  seasonSimulationActive = false;
  stopSeasonRequested = false;
  activeTeamId = data.team.id;
  renderRankings();
  activeRunSeed = runSeed;
  activeSeason = data.season;
  playerContractHistory = recordSeasonContracts(activeSeason, contractHistory);
  clearDevelopmentRecap();
  activeCareerStartWeek = careerStartWeek;
  activeDraftRounds = draftRounds;
  document.querySelector("#career-start-note").hidden = careerStartWeek !== 17 || activeSeason !== 1;
  activeLineupRules = lineupRules;
  seasonRetirees = lineupRules >= 10 ? rosterProfile.roster.filter(p => p.retiring_after_season) : [];
  activeDevelopmentStart = developmentStart;
  activeRebuildTeam = rebuildTeam;
  document.querySelector("#rebuild-note").hidden = !rebuildTeam || activeSeason !== 1;
  document.querySelector("#rating-method").textContent = lineupRules >= 2
    ? "Team ratings: 80% starters + 20% bench, using current ability. Kickers are separate. Highlighted players are starters."
    : "This saved season keeps its original rating formula. Automatic starters and 80%/20% team ratings apply next season.";
  activePriorStandings = priorStandings;
  careerHistory = history;
  activeContracts = contracts;
  activeGmExtensionRules = gmExtensionRules;
  renderHelp();
  regularSnapshot = null;
  nextSchedule = null;
  activeDraftChoices = null;
  draftState = null;
  activeTrainingCamp = false;
  activePreCampActions = []; activeCampActions = [];
  activeFreeAgency = null;
  freeAgencyState = null;
  pendingFreeAgent = null;
  faConfirmation.hidden = true;
  activeOwnActions=[];ownSigningState=null;document.querySelector("#own-signing").hidden=true;
  activeTradeActions=[];tradingState=null;tradePreview=null;document.querySelector("#view-trades").hidden=true;
  document.querySelector("#free-agency").hidden = true;
  document.querySelector("#view-free-agency").hidden = true;
  document.querySelector("#roster-fa-return").hidden = true;
  document.querySelector("#floor-confirmation").hidden=true;
  document.querySelector("#meet-payroll-floor").hidden=true;
  activeDropped = [];
  activeRosterActions = [];
  activeCareer = career;
  activeLineupChanges = lineupChanges;
  activeSeasonDrops = seasonDrops;
  manageRoster.hidden = true;
  rosterManagement.hidden = true;
  document.querySelector("#cut-confirmation").hidden = true;
  document.querySelector("#cut-error").hidden = true;
  pendingCut = null;
  renderCuts();
  draftPendingChoice = null;
  draftPendingAuto = false;
  draftButton.hidden = true;
  draftButton.textContent = "Start draft";
  document.querySelector("#draft-error").hidden = true;
  document.querySelector("#draft-retry").hidden = true;
  document.querySelector("#draft-board").hidden = true;
  document.querySelector("#draft-prospects").replaceChildren();
  document.querySelector("#draft-picks").replaceChildren();
  document.querySelector("#draft-recap").hidden = true;
  document.querySelector("#draft-recap-rows").replaceChildren();
  document.querySelector("#draft-recap-caption").textContent = "";
  document.querySelector("#draft-grades").hidden = true;
  document.querySelector("#draft-grades-rows").replaceChildren();
  document.querySelector("#draft-title").textContent = "Rookie draft";
  document.querySelector("#draft-status").textContent = "";
  document.querySelector("#draft-position").value = "";
  draftSort = lineupRules >= 30 ? "value" : "current";
  draftSortDirection = draftSortDefault(draftSort);
  draftScrollPending = false;
  nextSeasonButton.hidden = true;
  renderSeasonHistory();
  document.querySelector("#season-display").textContent = activeSeason;
  currentWeek = 0;
  latestResult = null;
  completedPlayoffRound = 0;
  playoffState = null;
  playoffsStart.hidden = true;
  playoffSimulate.hidden = true;
  postseasonSection.hidden = true;
  document.querySelector("#season-status").textContent = "Ready for Week 1.";
  renderQualification(null);
  renderGMRecords();
  renderRetirements();
  for (const id of ["game", "league", "standings", "playoffs"]) {
    document.querySelector(`#${id}-empty`).hidden = false;
  }
  document.querySelector("#playoffs-empty p").textContent = "Playoffs begin after Week 17.";
  document.querySelector("#postseason-status").textContent = "";
  document.querySelector("#postseason-status").dataset.outcome = "neutral";
  activateView("roster");
  document.querySelector("#team-group").textContent = data.team.group;
  document.querySelector("#team-name").textContent = data.team.city;
  document.querySelector("#rotation-note").textContent =
    `Season ${data.season} rotation: ${data.rotating_group} · Scores show your team first. Opponent records reflect the latest completed week.`;

  scheduleList.replaceChildren();
  for (const game of data.games) {
    const row = document.createElement("li");
    row.className = "schedule-row";
    row.dataset.opponentId = game.opponent_id;
    row.innerHTML = `
      <span class="week">Week ${game.week}</span>
      <span class="schedule-matchup">
        <span class="venue ${game.venue.toLowerCase()}" title="${game.venue}">${game.venue === "Home" ? "vs" : "at"}</span>
        <strong>${game.opponent}</strong>
        <span class="reason">${game.reason}</span>
      </span>
      <span class="opponent-record">Record: 0–0</span>
      <span class="game-final">Not played</span>
    `;
    scheduleList.append(row);
  }
  document.querySelector("#season-record").textContent = "0–0";
  simulateButton.textContent = "Simulate Week 1";
  simulateButton.disabled = careerEnded();
  resultPanel.hidden = true;
  leagueResultsSection.hidden = true;
  standingsSection.hidden = true;
  leagueStandingsSection.hidden = true;
  franchiseSetup.hidden = true;
  scheduleSection.hidden = false;
  document.querySelector("#team-name").focus({ preventScroll: true });
  scheduleSection.scrollIntoView({ behavior: "smooth", block: "start" });
  seasonSimulationStatus.textContent = "";
  seasonSimulationStatus.hidden = true;
  updateSimulationControls();
}

function statTable(title, rows, columns) {
  const headings = columns.map((column) => `<th>${column.label}</th>`).join("");
  const body = rows.map((row) => `
    <tr>${columns.map((column) => `<td>${column.format ? column.format(row[column.key]) : row[column.key]}</td>`).join("")}</tr>
  `).join("");
  return `
    <section class="stat-section">
      <h3>${title}</h3>
      <div class="table-wrap" tabindex="0" role="region" aria-label="${title} stats"><table><thead><tr>${headings}</tr></thead><tbody>${body}</tbody></table></div>
    </section>
  `;
}

function playerStatsMarkup(box) {
  const playerColumn = { key: "player", label: "Player" };
  const decimal = value => value == null ? "—" : value.toFixed(1);
  const percentage = value => value == null ? "—" : `${value.toFixed(1)}%`;
  return [
    statTable("Passing", box.passing, [playerColumn, { key: "completions", label: "Cmp" }, { key: "attempts", label: "Att" }, { key: "completion_percentage", label: "Cmp%", format: percentage }, { key: "yards", label: "Yds" }, { key: "yards_per_attempt", label: "Y/A", format: decimal }, { key: "touchdowns", label: "TD" }, { key: "interceptions", label: "INT" }, { key: "passer_rating", label: "Passer rating", format: decimal }]),
    statTable("Rushing", box.rushing, [playerColumn, { key: "attempts", label: "Att" }, { key: "yards", label: "Yds" }, { key: "yards_per_carry", label: "Y/Carry", format: decimal }, { key: "touchdowns", label: "TD" }]),
    statTable("Receiving", box.receiving, [playerColumn, ...(box.participation ? [{ key: "targets", label: "Targets" }] : []), { key: "receptions", label: "Rec" }, { key: "yards", label: "Yds" }, { key: "yards_per_reception", label: "Y/Rec", format: decimal }, { key: "touchdowns", label: "TD" }]),
    statTable("Kicking", box.kicking, [playerColumn, { key: "field_goals_made", label: "FGM" }, { key: "field_goals_attempted", label: "FGA" }, { key: "field_goal_percentage", label: "FG%", format: percentage }, { key: "longest_field_goal", label: "Long FG", format: value => value == null ? "—" : `${value} yd` }, { key: "extra_points_made", label: "XPM" }, { key: "extra_points_attempted", label: "XPA" }, { key: "kicking_points", label: "Pts" }]),
  ].join("");
}

function renderPlayerStats(box) {
  document.querySelector("#player-stats").innerHTML = playerStatsMarkup(box);
}

function selectBoxScore(side) {
  const awayTab = document.querySelector("#away-tab");
  const homeTab = document.querySelector("#home-tab");
  awayTab.classList.toggle("active", side === "away");
  homeTab.classList.toggle("active", side === "home");
  awayTab.setAttribute("aria-pressed", String(side === "away"));
  homeTab.setAttribute("aria-pressed", String(side === "home"));
  renderPlayerStats(latestResult[side]);
}

function renderQualification(data) {
  const status = document.querySelector("#qualification-status");
  status.hidden = !data?.season_complete || activeDraftChoices !== null;
  status.textContent = "";
  status.dataset.outcome = "neutral";
  if (status.hidden) return;
  const entry = data.standings.playoff_race.find(row => row.team.id === data.team.id);
  const { wins, losses, ties } = data.record;
  const record = `${wins}–${losses}${ties ? `–${ties}` : ""}`;
  status.dataset.outcome = entry ? "win" : "loss";
  status.textContent = entry
    ? `Congratulations! ${data.team.city} qualified for the Season ${data.season} playoffs as seed #${entry.seed} (${entry.qualification}). Final record: ${record}.${entry.bye ? " You earned a first-round bye." : ""}`
    : `${data.team.city} missed the Season ${data.season} playoffs. Final record: ${record}.`;
}

function renderResult(data) {
  clearLeaders();
  regularSnapshot = data;
  renderRankings(data.standings.groups.flatMap(group => group.teams));
  rosterTotals.regular = data.roster_stats;
  renderRosterStats();
  latestResult = data.result;
  const { away, home } = latestResult;
  document.querySelector("#away-name").textContent = away.team.city;
  document.querySelector("#away-score").textContent = away.score;
  document.querySelector("#home-name").textContent = home.team.city;
  document.querySelector("#home-score").textContent = home.score;
  document.querySelector("#result-week").textContent = `Week ${data.week} final${activeCareerStartWeek === 17 && activeSeason === 1 && data.week < 17 ? " · Before your hiring" : ""}${latestResult.overtime ? " · OT" : ""}`;
  const badge = document.querySelector("#result-badge");
  badge.textContent = latestResult.outcome === "W" ? "WIN" : latestResult.outcome === "L" ? "LOSS" : "TIE";
  badge.dataset.outcome = latestResult.outcome;

  const record = `${data.record.wins}–${data.record.losses}${data.record.ties ? `–${data.record.ties}` : ""}`;
  document.querySelector("#season-record").textContent = record;
  document.querySelector("#team-comparison").innerHTML = [
    ["Total plays", away.team_stats.total_plays, home.team_stats.total_plays],
    ["Total yards", away.team_stats.total_yards, home.team_stats.total_yards],
    ["Passing", away.team_stats.passing_yards, home.team_stats.passing_yards],
    ["Rushing", away.team_stats.rushing_yards, home.team_stats.rushing_yards],
    ["Turnovers", away.team_stats.turnovers, home.team_stats.turnovers],
    ["Sacks allowed", away.team_stats.sacks_allowed, home.team_stats.sacks_allowed],
    ["Possession", away.team_stats.time_of_possession, home.team_stats.time_of_possession],
  ].map(([label, awayValue, homeValue]) => `
    <div><strong>${awayValue}</strong><span>${label}</span><strong>${homeValue}</strong></div>
  `).join("");

  const awayTab = document.querySelector("#away-tab");
  const homeTab = document.querySelector("#home-tab");
  awayTab.textContent = away.team.city;
  homeTab.textContent = home.team.city;
  selectBoxScore(latestResult.selected_team_id === away.team.id ? "away" : "home");
  resultPanel.hidden = false;

  document.querySelector("#league-results-title").textContent = `League Results — Week ${data.week}`;
  const leagueResults = document.querySelector("#league-results");
  leagueResults.innerHTML = data.league_results.map((game) => {
    const awayWon = game.away_score > game.home_score;
    const homeWon = game.home_score > game.away_score;
    return `
      <article class="league-result-card">
        ${game.overtime ? '<span class="overtime-label">Overtime</span>' : ""}
        <div class="league-team ${awayWon ? "winner" : ""}">
          <span>${game.away.city}</span><strong>${game.away_score}</strong>
        </div>
        <div class="league-team ${homeWon ? "winner" : ""}">
          <span>${game.home.city}</span><strong>${game.home_score}</strong>
        </div>
      </article>
    `;
  }).join("");
  leagueResultsSection.hidden = false;

  document.querySelector("#standings-title").textContent = `Group Standings — Week ${data.week}`;
  document.querySelector("#group-standings").innerHTML = data.standings.groups.map((group) => `
    <article class="standings-card">
      <h4>${group.group}</h4>
      <div class="mini-table-wrap" role="region" aria-label="${group.group} standings" tabindex="0">
        <table class="mini-table">
          <thead><tr><th scope="col">#</th><th scope="col">Team</th><th scope="col" title="Wins">W</th><th scope="col" title="Losses">L</th><th scope="col" title="Ties">T</th><th scope="col" title="Points for">PF</th><th scope="col" title="Points against">PA</th><th scope="col" title="Point differential">Diff</th><th scope="col" title="Home record: wins–losses–ties">Home</th><th scope="col" title="Away record: wins–losses–ties">Away</th><th scope="col" title="Current consecutive wins, losses or ties">Streak</th></tr></thead>
          <tbody>
            ${group.teams.map((row) => `
              <tr class="${row.team.id === activeTeamId ? "selected-team" : ""}">
                <td>${row.rank}</td>
                <td><span class="team-cell"><button class="team-roster-link" type="button" data-team-id="${row.team.id}" aria-label="View ${row.team.city} roster">${row.team.city}</button>${row.rank === 1 ? '<b class="leader-mark">L</b>' : ""}</span><span class="standings-team-ratings" aria-label="Overall ${ratingLabel(overallRating(row.ratings))}, Offense ${ratingLabel(row.ratings.offense)}, Defense ${ratingLabel(row.ratings.defense)}">OVR ${ratingLabel(overallRating(row.ratings))} · O ${ratingLabel(row.ratings.offense)} · D ${ratingLabel(row.ratings.defense)}</span></td>
                <td>${row.wins}</td>
                <td>${row.losses}</td>
                <td>${row.ties}</td>
                <td>${row.points_for}</td>
                <td>${row.points_against}</td>
                <td>${row.point_differential > 0 ? "+" : ""}${row.point_differential}</td>
                <td>${row.home_record}</td>
                <td>${row.away_record}</td>
                <td>${row.streak}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </article>
  `).join("");
  standingsSection.hidden = false;

  const standingsByTeam = new Map(data.standings.groups.flatMap(group => group.teams)
    .map(row => [row.team.id, row]));
  const seedsByTeam = new Map(data.standings.playoff_race.map(row => [row.team.id, row]));
  document.querySelector("#league-standings-title").textContent = `League Standings — Week ${data.week}`;
  document.querySelector("#league-seed-heading").textContent = data.season_complete ? "Playoff seed" : "Projected seed";
  document.querySelector("#league-standings-rows").innerHTML = data.standings.league_order.map((teamId, index) => {
    const { team, record, point_differential: differential } = standingsByTeam.get(teamId);
    const seed = seedsByTeam.get(teamId);
    const playoff = seed ? `${seed.seed} · ${seed.qualification}${seed.bye ? ' <span class="bye-pill">Bye</span>' : ""}` : "—";
    return `
      <tr class="${teamId === activeTeamId ? "selected-team" : ""}">
        <td>${index + 1}</td>
        <td><button class="team-roster-link" type="button" data-team-id="${teamId}" aria-label="View ${team.city} roster">${team.city}</button></td>
        <td>${team.group}</td>
        <td>${record}</td>
        <td>${differential > 0 ? "+" : ""}${differential}</td>
        <td>${playoff}</td>
      </tr>
    `;
  }).join("");
  document.querySelector("#tiebreaker-note").textContent =
    `Tiebreakers: ${data.standings.tiebreakers.join(" → ")}`;
  leagueStandingsSection.hidden = false;

  const opponentRecords = new Map([...standingsByTeam].map(([teamId, row]) =>
    [teamId, `${row.wins}–${row.losses}${row.ties ? `–${row.ties}` : ""}`]));
  for (const row of scheduleList.children) {
    row.querySelector(".opponent-record").textContent = `Record: ${opponentRecords.get(row.dataset.opponentId)}`;
  }
  for (const game of data.game_results) {
    const row = scheduleList.children[game.week - 1];
    if (!row) continue;
    row.classList.add("completed");
    row.dataset.outcome = game.outcome;
    const final = row.querySelector(".game-final");
    final.textContent = `${game.outcome} · ${game.team_score}–${game.opponent_score}${game.overtime ? " · OT" : ""}`;
    const outcome = game.outcome === "W" ? "Win" : game.outcome === "L" ? "Loss" : "Tie";
    final.setAttribute("aria-label",
      `${outcome}: ${data.team.city} ${game.team_score}, ${game.opponent} ${game.opponent_score}${game.overtime ? ", overtime" : ""}`);
  }

  playoffsStart.hidden = !data.season_complete || playoffState !== null;
  currentWeek = data.week;
  updateDevelopmentRecapVisibility();
  simulateButton.disabled = data.season_complete;
  simulateButton.textContent = data.season_complete ? "Regular season complete" : `Simulate Week ${data.next_week}`;
  for (const id of ["game", "league", "standings"]) {
    document.querySelector(`#${id}-empty`).hidden = true;
  }
  const own = latestResult.selected_team_id === home.team.id ? home : away;
  const opponent = own === home ? away : home;
  document.querySelector("#season-status").textContent =
    `Week ${data.week} final: ${own.team.city} ${own.score}–${opponent.score} ${opponent.team.city}${latestResult.overtime ? " · OT" : ""}.`;
  if (activeCareerStartWeek === 17 && activeSeason === 1 && data.week === 16) {
    document.querySelector("#season-status").textContent = "You take over before Week 17. One regular-season game remains before your first offseason.";
  }
  renderQualification(data);
  renderGMRecords();
  updateSimulationControls();
  if (data.season_complete) {
    document.querySelector("#playoffs-empty p").textContent =
      "The playoff field is set. Choose View playoffs above to reveal the bracket.";
  }
}

async function loadTeams() {
  try {
    const response = await fetch("/api/teams");
    if (!response.ok) throw new Error("Teams could not be loaded.");
    const data = await response.json();
    renderTeamOptions(data.teams);
    await resumeProgress();
  } catch (error) {
    select.replaceChildren(new Option("Unavailable", ""));
    showError(error.message);
  }
}

document.querySelector("#change-team-button").addEventListener("click", () => {
  if (playoffBusy || seasonSimulationActive || restoring) return;
  closeSeasonConfirmation(false);
  simulationMore.open = false;
  setSideMenu(false);
  scheduleSection.hidden = true;
  franchiseSetup.hidden = false;
  cancelTeamChange.hidden = false;
  document.querySelector("#new-season-note").hidden = false;
  form.querySelector('button[type="submit"]').textContent = "Start new career";
  errorBox.hidden = true;
  select.focus();
});

cancelTeamChange.addEventListener("click", () => {
  franchiseSetup.hidden = true;
  scheduleSection.hidden = false;
  errorBox.hidden = true;
  document.querySelector("#change-team-button").focus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (playoffBusy || seasonSimulationActive || restoring || !select.value) return;
  const submit = form.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  resumeButton.disabled = true;
  submit.textContent = "Loading team…";
  select.disabled = true;
  cancelTeamChange.disabled = true;
  errorBox.hidden = true;
  try {
    const teamId = select.value;
    const runSeed = createRunSeed();
    const [scheduleResponse, profileResponse, regularResponse] = await Promise.all([
      fetch(`/api/schedule/${teamId}?season=1&lineup_rules=${NEW_CAREER_RULES}`),
      fetch(`/api/team/${teamId}?run_seed=${runSeed}&lineup_rules=${NEW_CAREER_RULES}&season=1&development_start=1${rebuildQuery(teamId)}`),
      fetch(`/api/season/${teamId}/week/16?run_seed=${runSeed}&lineup_rules=${NEW_CAREER_RULES}&season=1&development_start=1${rebuildQuery(teamId)}`),
    ]);
    if (!scheduleResponse.ok || !profileResponse.ok || !regularResponse.ok) {
      throw new Error("Your team could not be loaded. Please try again.");
    }
    const [schedule, profile, regular] = await Promise.all([
      scheduleResponse.json(), profileResponse.json(), regularResponse.json(),
    ]);
    if (profile.run_seed !== runSeed || profile.team.id !== teamId || profile.lineup_rules !== NEW_CAREER_RULES || profile.rebuild_team !== teamId
        || schedule.team?.id !== teamId || schedule.season !== 1 || regular.team?.id !== teamId
        || regular.season !== 1 || regular.week !== 16 || regular.run_seed !== runSeed) {
      throw new Error("Your team could not be loaded. Please try again.");
    }
    renderTeamProfile(profile, 1);
    renderSchedule(schedule, runSeed, { rebuildTeam: teamId, careerStartWeek: 17 });
    renderResult(regular);
    ownerUpdateDismissed = 0;
    welcomeDismissed = false;
    renderWelcome();
    saveProgress();
  } catch (error) {
    showError(error.message);
  } finally {
    submit.disabled = false;
    submit.textContent = activeTeamId ? "Start new career" : "Start season";
    select.disabled = false;
    cancelTeamChange.disabled = false;
    resumeButton.disabled = false;
  }
});

function updateSimulationControls() {
  const focused = document.activeElement;
  const ended = careerEnded();
  const complete = currentWeek >= 17;
  const disabled = cutBusy || weekSimulationBusy || restoring || !activeTeamId || complete || ended;
  simulateButton.disabled = disabled;
  simulateSeasonButton.disabled = disabled;
  simulateButton.textContent = ended ? "Career over" : complete ? "Regular season complete"
    : weekSimulationBusy ? "Simulating…" : `Simulate Week ${currentWeek + 1}`;
  simulateSeasonButton.textContent = "Simulate Season";
  stopSeasonButton.hidden = !seasonSimulationActive;
  stopSeasonButton.disabled = stopSeasonRequested;
  document.querySelector("#change-team-button").disabled = seasonSimulationActive;
  updatePhaseActions();
  if (stopSeasonButton.hidden && (focused === stopSeasonButton
      || (!seasonSimulationActive && focused === seasonSimulationStatus))) {
    const next = !simulateButton.hidden && !simulateButton.disabled ? simulateButton
      : !playoffsStart.hidden ? playoffsStart : document.querySelector("#view-gm");
    next.focus({ preventScroll: true });
  }
  if(seasonDropsAvailable())renderCuts();
}

function canSimulate() {
  return !cutBusy && !weekSimulationBusy && !restoring && !advancingSeason && !careerEnded() && activeTeamId && currentWeek < 17
    && !form.querySelector('button[type="submit"]').disabled;
}

function closeSeasonConfirmation(returnFocus = true) {
  pendingSeasonSimulation = null;
  if (!seasonConfirmDialog.open) return;
  seasonConfirmDialog.close();
  if (returnFocus && !simulationMore.hidden) simulationMore.querySelector("summary").focus({ preventScroll: true });
}

function openSeasonConfirmation() {
  if (!canSimulate() || seasonConfirmDialog.open || !franchiseSetup.hidden) return;
  const count = 17 - currentWeek;
  pendingSeasonSimulation = { teamId: activeTeamId, runSeed: activeRunSeed, season: activeSeason, week: currentWeek };
  document.querySelector("#season-confirm-message").textContent =
    `This will simulate ${count} regular-season ${count === 1 ? "game" : "games"} (${count === 1 ? "Week 17" : `Weeks ${currentWeek + 1}–17`}). Each completed week is saved. Playoffs and the draft wait for you.`;
  document.querySelector("#season-confirm-start").textContent = `Simulate ${count} ${count === 1 ? "game" : "games"}`;
  simulationMore.open = false;
  seasonConfirmDialog.showModal();
  document.querySelector("#season-confirm-cancel").focus({ preventScroll: true });
}

async function simulateWeeks(wholeSeason = false) {
  if (!canSimulate() || seasonConfirmDialog.open) return;
  weekSimulationBusy = true;
  seasonSimulationActive = wholeSeason;
  stopSeasonRequested = false;
  seasonSimulationStatus.textContent = "";
  seasonSimulationStatus.hidden = !wholeSeason;
  errorBox.hidden = true;
  const teamId = activeTeamId, runSeed = activeRunSeed, season = activeSeason;
  const sameCareer = () => teamId === activeTeamId && runSeed === activeRunSeed && season === activeSeason;
  try {
    do {
      if (!sameCareer() || careerEnded() || stopSeasonRequested || currentWeek >= 17) break;
      const nextWeek = currentWeek + 1;
      updateSimulationControls();
      if (wholeSeason) seasonSimulationStatus.textContent = `Simulating Week ${nextWeek} of 17… Each completed week is saved.`;
      let data;
      if (hasLineupContext()) data = await careerRequest("week", { week: nextWeek });
      else {
        const response = await fetch(`/api/season/${teamId}/week/${nextWeek}?season=${season}&run_seed=${runSeed}${priorStandingsQuery()}&lineup_rules=${activeLineupRules}&development_start=${activeDevelopmentStart ?? 1}${rebuildQuery()}`);
        if (!response.ok) throw new Error("The week could not be simulated.");
        data = await response.json();
      }
      if (!sameCareer()) return;
      if (data.team?.id !== teamId || data.run_seed !== runSeed || data.season !== season || data.week !== nextWeek) {
        throw new Error("The week could not be loaded correctly. Please try again.");
      }
      renderResult(data);
      saveProgress();
    } while (wholeSeason);
    if (wholeSeason && sameCareer()) seasonSimulationStatus.textContent = careerEnded()
      ? "Regular season complete. Your GM career has ended; you can review your results and records."
      : currentWeek === 17 ? "Regular season complete. Review your results, then choose View playoffs to continue."
      : `Stopped after Week ${currentWeek}. Continue one week at a time or simulate the remaining season.`;
  } catch (error) {
    if (!sameCareer()) return;
    if (wholeSeason) seasonSimulationStatus.textContent = `Stopped after Week ${currentWeek}. Your completed weeks are kept. Try again to continue with Week ${currentWeek + 1}.`;
    showError(error.message);
  } finally {
    if (sameCareer()) {
      weekSimulationBusy = false;
      seasonSimulationActive = false;
      stopSeasonRequested = false;
      updateSimulationControls();
    }
  }
}

simulateButton.addEventListener("click", () => simulateWeeks());
simulateSeasonButton.addEventListener("click", openSeasonConfirmation);
document.querySelector("#season-confirm-cancel").addEventListener("click", () => closeSeasonConfirmation());
seasonConfirmDialog.addEventListener("cancel", event => {
  event.preventDefault();
  closeSeasonConfirmation();
});
seasonConfirmDialog.addEventListener("close", () => {
  if (!seasonConfirmDialog.open) pendingSeasonSimulation = null;
});
document.querySelector("#season-confirm-start").addEventListener("click", () => {
  const pending = pendingSeasonSimulation;
  if (!seasonConfirmDialog.open || !pending) return;
  const current = pending.teamId === activeTeamId && pending.runSeed === activeRunSeed
    && pending.season === activeSeason && pending.week === currentWeek;
  const ready = current && canSimulate() && franchiseSetup.hidden;
  closeSeasonConfirmation(false);
  if (ready) {
    simulateWeeks(true);
    if (!stopSeasonButton.hidden) stopSeasonButton.focus({ preventScroll: true });
  }
});
stopSeasonButton.addEventListener("click", () => {
  if (!seasonSimulationActive || currentWeek >= 17 || careerEnded()) return;
  stopSeasonRequested = true;
  seasonSimulationStatus.textContent = "Stopping after the current week finishes…";
  if (document.activeElement === stopSeasonButton) {
    seasonSimulationStatus.focus({ preventScroll: true });
  }
  stopSeasonButton.disabled = true;
});

document.querySelector("#away-tab").addEventListener("click", () => selectBoxScore("away"));
document.querySelector("#home-tab").addEventListener("click", () => selectBoxScore("home"));


function playoffTeamName(entry) {
  const selected = entry.team.id === activeTeamId;
  return `<span class="playoff-team-name ${selected ? "playoff-team-selected" : ""}" data-team-id="${entry.team.id}">#${entry.seed} ${entry.team.city}${selected ? ' <span class="your-team-badge">Your team</span>' : ""}</span>`;
}

function playoffGameCard(game) {
  const result = game.result;
  const venue = game.neutral_site ? "Neutral-site championship" : "Higher seed hosts";
  const label = result ? `Final${result.overtime ? " · OT" : ""}` : venue;
  const row = (side) => {
    const entry = game[side];
    const won = result && game.winner.team.id === entry.team.id;
    return `<div class="league-team ${won ? "winner" : ""} ${entry.team.id === activeTeamId ? "playoff-team-selected" : ""}">${playoffTeamName(entry)}<strong>${result ? result[side].score : ""}</strong></div>`;
  };
  return `<article class="league-result-card playoff-game-card"><span class="control-label">${label}</span>${row("away")}${row("home")}</article>`;
}

function renderPlayoffBracket(data) {
  const rounds = [
    { name: "Wild Card", games: 6 },
    { name: "Quarterfinals", games: 4 },
    { name: "Semifinals", games: 2 },
    { name: "Championship", games: 1 },
  ];
  document.querySelector("#playoff-bracket").innerHTML = rounds.map((round, index) => {
    const number = index + 1;
    const completed = data.rounds.find(item => item.number === number);
    const upcoming = data.upcoming?.number === number ? data.upcoming : null;
    const known = completed || upcoming;
    const status = completed ? "Complete" : upcoming ? "Up next" : "Awaiting reseeding";
    const byes = number === 1 ? data.field.filter(entry => entry.bye).map(entry =>
      `<article class="league-result-card bracket-bye"><span class="control-label">First-round bye</span>${playoffTeamName(entry)}<p>Advances to Quarterfinals</p></article>`).join("") : "";
    const games = known ? known.games.map(playoffGameCard).join("")
      : Array.from({ length: round.games }, () =>
        '<article class="league-result-card bracket-placeholder"><span class="control-label">Matchup to be determined</span><p>Awaiting previous round</p></article>').join("");
    return `<section class="bracket-round ${completed ? "round-complete" : upcoming ? "round-upcoming" : "round-pending"}" data-round="${number}" aria-labelledby="bracket-round-${number}">
      <header><h3 id="bracket-round-${number}">${round.name}</h3><p class="bracket-round-status">${status}</p></header>
      <div class="bracket-games">${byes}${games}</div>
    </section>`;
  }).join("");
}

function rosterLimit() {
  return activeLineupRules >= 13 ? 38 : activeLineupRules >= 11 ? 31 : 38;
}

function rosterMinimum() {
  return activeLineupRules >= 24 ? 31 : activeLineupRules >= 14 ? 35 : activeLineupRules >= 13 ? 31 : 0;
}

function replacementPay() {
  return `$${((rosterProfile?.payroll?.minimum_salary ?? 1000000) / 1000000).toFixed(2)}M`;
}

function capOverage() {
  return rosterProfile?.payroll?.over_cap ?? 0;
}

function renderPayroll() {
  const status = document.querySelector("#payroll-status"), pay = rosterProfile?.payroll;
  status.hidden = !pay;
  renderPayrollBreakdown();
  if (!pay) { status.textContent = ""; return; }
  const money = amount => `$${(amount / 1000000).toFixed(2)}M`;
  status.textContent = `${pay.season ? `Season ${pay.season} payroll` : "Payroll"} ${money(pay.total)} / ${money(pay.cap)} cap${pay.rookie_holds || pay.expired_holds ? ` (${money(pay.committed)} signed${pay.rookie_holds ? ` + ${money(pay.rookie_holds)} rookie holds` : ""}${pay.expired_holds ? ` + ${money(pay.expired_holds)} expired holds` : ""})` : ""}${pay.dead_cap ? ` · ${money(pay.dead_cap)} dead cap` : ""} · ${pay.over_cap ? `${money(pay.over_cap)} over cap; clear space before next season` : `${money(pay.cap_space)} available`}${pay.below_floor ? ` · ${money(pay.below_floor)} below payroll floor (${pay.floor_enforced ? "hard minimum" : "warning only"})` : ""}`;
  if (pay.cap_growth_percent>0) status.textContent += ` · Cap growth +${pay.cap_growth_percent.toFixed(2)}%`;
}

function renderPayrollBreakdown() {
  const panel = document.querySelector("#payroll-breakdown");
  const content = document.querySelector("#payroll-breakdown-content");
  const detail = rosterProfile?.payroll_breakdown, pay = rosterProfile?.payroll;
  const owner = rosterProfile?.team.id;
  const sameOwner = panel.dataset.owner === owner;
  const openGroups = sameOwner ? new Set([...content.querySelectorAll("details[open]")].map(group => group.dataset.kind)) : new Set();
  if (!sameOwner) panel.open = false;
  panel.dataset.owner = owner ?? "";
  content.replaceChildren();
  panel.hidden = !detail || !pay;
  if (panel.hidden) { panel.open = false; return; }
  panel.querySelector("summary").textContent = `Payroll breakdown · Season ${detail.season}`;
  const money = amount => `${amount < 0 ? "−" : ""}$${(Math.abs(amount)/1e6).toFixed(2)}M`;
  const budget = document.createElement("dl"); budget.className = "payroll-budget";
  for (const [label, amount] of [["Salary cap",pay.cap],["Total cap usage",pay.total],
    [pay.cap_space < 0 ? "Over cap" : "Cap space available",Math.abs(pay.cap_space)],
    ["Payroll floor",pay.floor],[activeLineupRules>=45 ? "Signed payroll" : activeLineupRules>=31 && !activeTrainingCamp ? "Projected signed payroll" : "Floor-eligible payroll",detail.floor_payroll]]) {
    const pair = document.createElement("div"); const term = document.createElement("dt"), value = document.createElement("dd");
    term.textContent = label; value.textContent = money(amount); pair.append(term,value); budget.append(pair);
  }
  content.append(budget);
  const note = document.createElement("p"); note.className = "roster-note";
  note.textContent = pay.below_floor ? `${money(pay.below_floor)} below the floor${pay.floor_enforced ? " · must be resolved before training camp." : " · warning only."}` : "Payroll floor met.";
  content.append(note);
  const labels = {signed:"Signed salaries",rookie_holds:activeLineupRules >= 29 ? "Unsigned player holds" : "Unsigned rookie holds",expired_holds:"Expired-contract holds",dead_cap:"Dead cap"};
  for (const category of detail.categories) {
    const group = document.createElement("details"); group.dataset.kind = category.kind;
    group.open = openGroups.has(category.kind);
    const summary = document.createElement("summary");
    summary.textContent = `${labels[category.kind]} · ${category.players.length} ${category.kind === "dead_cap" ? "charges" : "players"} · ${money(category.total)}`;
    group.append(summary);
    if (!category.players.length) {
      const empty = document.createElement("p"); empty.textContent = "None this season."; group.append(empty);
    } else {
      const wrap = document.createElement("div"); wrap.className = "payroll-table-wrap";
      wrap.tabIndex = 0; wrap.setAttribute("role","region"); wrap.setAttribute("aria-label",`${labels[category.kind]} player details`);
      const table = document.createElement("table");
      table.createCaption().textContent = `${labels[category.kind]} · Season ${detail.season} cap amounts`;
      const header = table.createTHead().insertRow();
      for (const label of ["Player","Position","Cap amount",category.kind === "expired_holds" ? "Contract ended" : "Through season"]) {
        const th = document.createElement("th"); th.scope = "col"; th.textContent = label; header.append(th);
      }
      const body = table.createTBody();
      for (const player of category.players) {
        const row = body.insertRow(); row.dataset.payrollPlayerId = player.player_id;
        for (const value of [player.name,player.position ?? "—",money(player.amount),`Season ${player.expires_after_season}`]) row.insertCell().textContent = value;
      }
      wrap.append(table); group.append(wrap);
    }
    content.append(group);
  }
}

function pendingRenewals() {
  return activeLineupRules >= 20 && activeTrainingCamp ? rosterProfile?.roster.filter(p => p.renewal_offer).length ?? 0 : 0;
}

function rosterReady() {
  const count = rosterProfile?.roster.length ?? 0;
  const positionsReady = activeLineupRules < 48 || (rosterProfile?.roster_rules ?? []).every(rule => rosterProfile.roster.filter(p=>p.position===rule.position).length >= rule.minimum);
  return positionsReady && count >= rosterMinimum() && count <= rosterLimit() && !capOverage() && !pendingRenewals() && !(rosterProfile?.payroll?.floor_enforced && rosterProfile.payroll.below_floor);
}

function rosterLimitText() {
  return rosterMinimum() ? `${rosterMinimum()}–${rosterLimit()}` : String(rosterLimit());
}

function rosterCutStatus(count) {
  if (activeLineupRules>=48) {
    if (count < rosterMinimum()) return `Sign ${rosterMinimum()-count} more players before starting the season.`;
    const missing = rosterProfile?.roster_rules.filter(rule=>rosterProfile.roster.filter(p=>p.position===rule.position).length<rule.minimum) ?? [];
    if (missing.length) return `Fill required positions before starting the season: ${missing.map(r=>r.position).join(", ")}.`;
  }
  if (activeLineupRules >= 31 && !freeAgencyState?.complete) {
    if (activeLineupRules >= 42) {
      return ownSigningState?.complete
        ? "Finish free agency before starting the season."
        : "Finish own-player signing before opening free agency.";
    }
    return "Complete free agency and renew or release expired players before training camp.";
  }
  if (activeLineupRules>=31 && rosterProfile?.payroll?.below_floor) return `Add ${faMoney(rosterProfile.payroll.below_floor)} to meet the hard payroll minimum.`;
  if (activeLineupRules>=31 && !activeTrainingCamp && rosterReady()) return "Roster and payroll ready for training camp.";
  if (activeLineupRules >= 18 && activeLineupRules<31 && !activeTrainingCamp) return "Start training camp before final cuts and next season.";
  if (count < rosterMinimum()) return `Need ${rosterMinimum() - count} more players to continue.`;
  const remaining = Math.max(0, count - rosterLimit());
  if (pendingRenewals()) return `${remaining ? `Drop ${remaining} more players. ` : ""}${capOverage() ? `Clear $${(capOverage()/1000000).toFixed(2)}M in cap space. ` : ""}Re-sign or release ${pendingRenewals()} ${pendingRenewals() === 1 ? "player" : "players"} with expired contracts.`;
  if (capOverage()) return `${remaining ? `Drop ${remaining} more players and clear` : "Clear"} $${(capOverage() / 1000000).toFixed(2)}M in cap space to continue.`;
  return remaining ? `Drop ${remaining} more ${remaining === 1 ? "player" : "players"} to continue.`
    : "No more cuts needed. Ready for next season.";
}

function updateOffseasonActions() {
  const finished = !careerEnded() && Boolean(playoffState?.postseason_complete) && activeSeason < 999;
  const drafted = Boolean(draftState?.complete) && activeDraftChoices?.length === activeDraftRounds;
  const invalidRoster = !rosterReady() || (activeLineupRules >= 18 && activeLineupRules<31 && !activeTrainingCamp);
  updatePhaseActions();
  nextSeasonButton.disabled = freeAgencyBusy || !finished || !drafted || invalidRoster || draftBusy || cutBusy || campBusy || advancingSeason;
  if(activeLineupRules>=42){
    nextSeasonButton.disabled=freeAgencyBusy||campBusy||cutBusy||draftBusy||advancingSeason||!finished||!drafted
      || Boolean(ownSigningState&&!ownSigningState.complete&&pendingOwnSigningDecisions())
      || Boolean(freeAgencyState?.complete&&!rosterReady());
    nextSeasonButton.textContent=!ownSigningState?'Sign your own players':!ownSigningState.complete?'Finish own-player signing':
      !freeAgencyState?.complete?'Open free agency':'Start season';
    return;
  }
  if (activeLineupRules>=31) {
    nextSeasonButton.disabled=freeAgencyBusy||campBusy||cutBusy||draftBusy||advancingSeason||!finished||!drafted||(activeTrainingCamp&&!rosterReady());
    nextSeasonButton.textContent=activeTrainingCamp?"Start season":"Open free agency";
    return;
  }
  nextSeasonButton.textContent = activeLineupRules >= 29 && drafted && !invalidRoster && !freeAgencyState?.complete ? "Open free agency" : !drafted ? "Finish rookie draft" : invalidRoster ? rosterCutStatus(rosterProfile.roster.length) : `Continue to Season ${activeSeason + 1}`;
}

function renderPostseason(data) {
  const previousRound = completedPlayoffRound;
  rosterTotals.playoffs = data.roster_stats;
  renderRosterStats();
  playoffState = data;
  completedPlayoffRound = data.completed_round;
  renderGMRecords();
  playoffsStart.hidden = true;
  playoffSimulate.hidden = false;
  document.querySelector("#playoffs-empty").hidden = true;
  postseasonSection.hidden = false;
  const champion = data.champion;
  const selectedChampion = champion && champion.team.id === activeTeamId;
  const latestOwn = data.rounds.flatMap(round => round.games.map(game => ({ round, game })))
    .filter(({ game }) => game.home.team.id === activeTeamId || game.away.team.id === activeTeamId).at(-1);
  const won = latestOwn && latestOwn.game.winner.team.id === activeTeamId;
  const ownSide = latestOwn?.game.home.team.id === activeTeamId ? "home" : "away";
  const otherSide = ownSide === "home" ? "away" : "home";
  const score = latestOwn ? `${latestOwn.game.result[ownSide].score}–${latestOwn.game.result[otherSide].score}` : "";
  const status = !data.qualified ? "Your team missed the playoffs. Follow the league through the championship."
    : selectedChampion ? `Congratulations! ${data.team.city} are Season ${data.season} champions!`
    : latestOwn && !won ? `Sorry! ${data.team.city} lost ${score} in the ${latestOwn.round.name} and has been eliminated. You can still follow the remaining rounds.`
    : data.eliminated ? "Sorry! Your team has been eliminated. You can still follow the remaining rounds."
    : won ? `Congratulations! ${data.team.city} won ${score} in the ${latestOwn.round.name}. Your team is still in the title race.`
    : data.completed_round === 0 && data.field.some(team => team.team.id === activeTeamId && team.bye)
      ? "Your team earned a Wild Card bye. Advance the round to see your quarterfinal opponent."
    : "Your team is still in the title race.";
  const statusBox = document.querySelector("#postseason-status");
  statusBox.textContent = status;
  statusBox.dataset.outcome = !data.qualified ? "neutral" : selectedChampion ? "win"
    : data.eliminated ? "loss" : latestOwn ? (won ? "win" : "loss") : "neutral";
  document.querySelector("#season-status").textContent = data.champion
    ? `Season ${data.season} champions: ${data.champion.team.city}.`
    : data.completed_round ? `${data.rounds.at(-1).name} complete. ${status}` : status;
  const banner = document.querySelector("#champion-banner");
  banner.hidden = !champion;
  banner.textContent = champion ? `Season ${data.season} champions: ${champion.team.city} · Seed #${champion.seed}` : "";
  updateOffseasonActions();
  updatePhaseActions();
  playoffSimulate.disabled = careerEnded() || data.postseason_complete;
  playoffSimulate.textContent = careerEnded() ? "Career over" : data.upcoming ? `Simulate ${data.upcoming.name}` : "Postseason complete";

  const ownGame = document.querySelector("#your-playoff-game");
  ownGame.hidden = !latestOwn;
  // Later rounds leave completed team games unchanged. Keep the existing
  // box score so its open or closed state is preserved.
  if (latestOwn && latestOwn.round.number > previousRound) {
    const { round, game } = latestOwn;
    ownGame.innerHTML = `<h3>Your ${round.name} game · ${won ? "Win" : "Loss"}</h3>
      ${playoffGameCard(game)}
      <details><summary>Your player box score</summary><div class="player-stats">${playerStatsMarkup(game.result[ownSide])}</div></details>`;
  }
  renderPlayoffBracket(data);
  renderRetirements();
}

async function loadPlayoffRound(number) {
  if (cutBusy || playoffBusy || weekSimulationBusy || restoring || careerEnded() || currentWeek !== 17
      || number !== (playoffState ? completedPlayoffRound + 1 : 0) || playoffState?.postseason_complete) return;
  playoffBusy = true;
  updatePhaseActions();
  errorBox.hidden = true;
  playoffsStart.disabled = true;
  playoffSimulate.disabled = true;
  document.querySelector("#change-team-button").disabled = true;
  try {
    let data;
    if (hasLineupContext()) data = await careerRequest("playoffs", { round_number: number });
    else {
      const response = await fetch(`/api/playoffs/${activeTeamId}/round/${number}?season=${activeSeason}&run_seed=${activeRunSeed}${priorStandingsQuery()}&lineup_rules=${activeLineupRules}&development_start=${activeDevelopmentStart ?? 1}${rebuildQuery()}`);
      if (!response.ok) throw new Error("The playoff round could not be loaded. Please try again.");
      data = await response.json();
    }
    renderPostseason(data);
    if (data.postseason_complete && activeLineupRules >= 42 && activeSeason < 999 && !careerEnded()) {
      loadNextSchedule().catch(() => {});
    }
    saveProgress();
    activateView("playoffs", { focus: true });
  } catch (error) {
    showError(error.message);
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  } finally {
    playoffBusy = false;
    updatePhaseActions();
    playoffsStart.disabled = false;
    document.querySelector("#change-team-button").disabled = false;
    playoffSimulate.disabled = careerEnded() || (playoffState?.postseason_complete ?? false);
  }
}

playoffsStart.addEventListener("click", () => {
  if (currentWeek === 17 && !playoffState && !playoffsStart.hidden && !playoffsStart.disabled) loadPlayoffRound(0);
});
playoffSimulate.addEventListener("click", () => {
  if (playoffState?.next_round && !playoffSimulate.hidden && !playoffSimulate.disabled) loadPlayoffRound(completedPlayoffRound + 1);
});

async function careerRequest(action, extra = {}, context = null) {
  const teamId = context?.teamId ?? activeTeamId;
  const ranks = context?.priorStandings ?? activePriorStandings;
  const response = await fetch(`/api/career/${teamId}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action,
      ...(context?.restoreId ? {restore_id: context.restoreId} : {}),
      ...((context?.lineupRules??activeLineupRules)>=42 && ['own_players','free_agency','cuts','trades'].includes(action) ? {own_actions:context?.ownActions??activeOwnActions} : {}),
      ...((context?.lineupRules??activeLineupRules)>=41 && ["own_players","free_agency","camp","cuts","resign","trades"].includes(action) ? {trade_actions:context?.tradeActions??activeTradeActions} : {}),
      ...((context?.lineupRules??activeLineupRules)>=31 && ['own_players','free_agency','camp','cuts','resign','trades'].includes(action) ? {free_agency:context?.freeAgency??activeFreeAgency??[],pre_camp_actions:context?.preCampActions??activePreCampActions,camp_actions:context?.campActions??activeCampActions} : {}), roster_actions: context?.rosterActions ?? activeRosterActions, training_camp: context?.trainingCamp ?? activeTrainingCamp, draft_rounds: context?.draftRounds ?? activeDraftRounds, season: context?.season ?? activeSeason,
      run_seed: context?.runSeed ?? activeRunSeed,
      prior_standings: Object.keys(ranks).length ? ranks : null,
      season_drops: context?.seasonDrops ?? activeSeasonDrops, career: context?.career ?? activeCareer, lineup_changes: context?.lineupChanges ?? activeLineupChanges, lineup_rules: context?.lineupRules ?? activeLineupRules, development_start: context?.developmentStart ?? activeDevelopmentStart ?? 1, rebuild_team: rebuildOrigin(context), ...extra }),
  });
  if (!response.ok) {
    let detail;
    try { const data = await response.json(); if (typeof data.detail === "string") detail = data.detail; } catch {}
    throw new Error(detail ?? "Roster progress could not be loaded. Please try again.");
  }
  return response.json();
}

function draftChoicesMatch(data, choices, autoDraft, rounds) {
  if (data.rounds !== rounds) return false;
  if (!autoDraft) return JSON.stringify(data.manual_picks) === JSON.stringify(choices);
  return data.complete && Array.isArray(data.manual_picks) && data.manual_picks.length === rounds
    && choices.every((id, index) => data.manual_picks[index] === id);
}

async function fetchDraft(choices, context = null, autoDraft = false) {
  const teamId = context?.teamId ?? activeTeamId;
  const season = context?.season ?? activeSeason;
  const seed = context?.runSeed ?? activeRunSeed;
  const ranks = context?.priorStandings ?? activePriorStandings;
  const dropped = context?.dropped ?? activeDropped;
  const camp = context?.trainingCamp ?? activeTrainingCamp;
  const market = context ? context.freeAgency : activeFreeAgency;
  if ((context?.lineupRules??activeLineupRules)>=31 && market !== undefined && market !== null) {
    const data = await careerRequest((context?.lineupRules??activeLineupRules)>=42 ? "cuts" : camp ? "camp" : "cuts", {manual_picks:choices,dropped:[]},context);
    if (data.team.id!==teamId || data.run_seed!==seed || data.season!==season) throw new Error("Offseason could not be restored.");
    return data;
  }
  if (camp) {
    const data = await careerRequest("camp", { manual_picks: choices, dropped }, context);
    if (data.team.id !== teamId || data.season !== season || data.run_seed !== seed || !data.training_camp || !draftChoicesMatch(data, choices, false, context?.draftRounds ?? activeDraftRounds)) throw new Error("Training camp could not be restored.");
    return data;
  }
  if (hasLineupContext(context) || dropped.length) {
    const data = await careerRequest(dropped.length ? "cuts" : "draft", { manual_picks: choices, dropped, auto_draft: autoDraft }, context);
    if (data.team.id !== teamId || data.season !== season || data.run_seed !== seed
        || !draftChoicesMatch(data, choices, autoDraft, context?.draftRounds ?? activeDraftRounds)) throw new Error("Draft could not be restored.");
    return data;
  }
  const response = await fetch(`/api/draft/${teamId}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ draft_rounds: context?.draftRounds ?? activeDraftRounds, season, run_seed: seed, lineup_rules: context?.lineupRules ?? activeLineupRules, development_start: context?.developmentStart ?? activeDevelopmentStart ?? 1, rebuild_team: rebuildOrigin(context),
      prior_standings: Object.keys(ranks).length ? ranks : null, manual_picks: choices, auto_draft: autoDraft }),
  });
  if (!response.ok) throw new Error("The draft could not be loaded. Please try again.");
  const data = await response.json();
  if (data.team.id !== teamId || data.season !== season || data.run_seed !== seed
      || !draftChoicesMatch(data, choices, autoDraft, context?.draftRounds ?? activeDraftRounds)) {
    throw new Error("The draft could not be loaded. Please try again.");
  }
  return data;
}

function applyDraft(data) {
  draftState = data;
  if(activeLineupRules>=42){ownSigningState=data.own_players??null;activeOwnActions=data.own_players?.actions??[];if(ownSigningState)activeFreeAgency=[];}
  if (activeLineupRules>=41) {
    tradingState=data.trading??null;activeTradeActions=data.trading?.actions??[];tradePreview=null;
  }
  if (activeLineupRules>=31 && data.free_agency) {
    activeFreeAgency=data.free_agency.actions;
    freeAgencyState={...data.free_agency,profile:data.profile};
    activePreCampActions=data.pre_camp_actions??[];
    activeCampActions=data.camp_actions??[];
  }
  activeTrainingCamp = data.training_camp === true;
  activeDraftChoices = data.manual_picks;
  activeDropped = data.dropped ?? [];
  activeRosterActions = data.roster_actions ?? [];
  // Extend the finished season's snapshots with zero-production rookies, without
  // losing any existing player totals or attributing last season's stats to rookies.
  const previous = rosterTotals;
  const mode = rosterMode;
  const competition = rosterCompetition.value;
  const collapsed = [...document.querySelectorAll("#roster-groups .roster-group")]
    .filter(group => !group.open).map(group => group.dataset.position);
  renderTeamProfile(data.profile, data.draft_season);
  for (const type of ["regular", "playoffs"]) {
    const old = new Map(previous[type].players.map(player => [player.player_id, player]));
    rosterTotals[type] = { games: previous[type].games,
      players: [...data.profile.roster_stats.players.map(player => old.get(player.player_id) ?? player),
        ...seasonRetirees.filter(p => !data.profile.roster.some(current => current.id === p.id)).map(p => old.get(p.id)).filter(Boolean)] };
  }
  rosterMode = mode;
  rosterCompetition.value = competition;
  renderRosterStats();
  for (const position of collapsed) document.querySelector(`#roster-groups [data-position="${position}"]`).open = false;
  updateOffseasonActions();
  draftButton.textContent = data.complete ? "Review draft" : "Resume draft";
  renderDraft();
  renderCuts();
  renderRetirements();
  if (activeLineupRules>=31) renderFreeAgency();
  renderTrading();
  renderOwnSigning();
  if (activeTrainingCamp && data.development_roster) setDevelopmentRecap({ lineup_rules: activeLineupRules, roster: data.development_roster }, data.development_season);

}

function renderDraftRecap(grade) {
  // Use the immutable selection log, not the retained roster: cuts must not
  // erase picks or replace their draft-day estimates with later ratings.
  const ownPicks = draftState.picks.filter(pick => pick.team.id === activeTeamId);
  const gradeSummary = document.querySelector("#draft-recap-grade");
  gradeSummary.textContent = grade ? `Draft grade ${grade}` : "";
  gradeSummary.hidden = !grade;
  const paid = activeLineupRules >= 15;
  const head = document.querySelector("#draft-recap-table-wrap thead tr");
  head.replaceChildren(...["Round", "Pick", "Player", "Position", "Current", "Potential", ...(paid ? ["Salary / term"] : [])].map(label => {
    const th = document.createElement("th"); th.scope = "col"; th.textContent = label; return th;
  }));
  const rows = ownPicks.map(pick => {
    const row = document.createElement("tr");
    row.dataset.playerId = pick.player.id;
    for (const value of [pick.round, pick.overall, pick.player.name, pick.player.position,
      pick.player.current_rating, pick.player.potential_rating]) {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    }
    if (paid) addSalaryCell(row, pick.player.contract ?? pick.player.contract_offer);
    return row;
  });
  document.querySelector("#draft-recap-rows").replaceChildren(...rows);
  document.querySelector("#draft-recap-caption").textContent = `Season ${draftState.draft_season} · Draft-day ratings`;
  document.querySelector("#draft-recap-empty").hidden = ownPicks.length > 0;
  document.querySelector("#draft-recap-table-wrap").hidden = ownPicks.length === 0;
  document.querySelector("#draft-recap").hidden = false;
}

function renderDraft() {
  if (!draftState) return;
  const grades = draftState.complete ? draftState.grades ?? [] : [];
  renderDraftRecap(grades.find(({ team }) => team.id === activeTeamId)?.grade);
  const gradesBody = document.querySelector("#draft-grades-rows");
  gradesBody.replaceChildren();
  for (const { team, grade, value, needs_filled } of grades) {
    const row = gradesBody.insertRow();
    const ownTeam = team.id === activeTeamId;
    row.classList.toggle("your-draft-grade", ownTeam);
    const teamName = document.createElement("th");
    teamName.scope = "row";
    teamName.textContent = ownTeam ? `${team.city} (you)` : team.city;
    row.append(teamName);
    row.insertCell().textContent = grade;
    row.insertCell().textContent = `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
    row.insertCell().textContent = needs_filled == null
      ? "—" : `${needs_filled}%`;
  }
  document.querySelector("#draft-grades").hidden = grades.length === 0;
  document.querySelector("#draft-close").hidden = draftState.complete;
  autoDraftButton.hidden = !AUTO_DRAFT_ENABLED;
  autoDraftButton.disabled = !AUTO_DRAFT_ENABLED || draftBusy || draftState.complete;
  document.querySelector("#draft-position").disabled = draftBusy;
  for (const button of document.querySelectorAll("[data-draft-sort]")) {
    button.disabled = draftBusy;
    const selected = button.dataset.draftSort === draftSort;
    const ascending = button.dataset.draftSort === "value" ? draftSortDirection === "desc" : draftSortDirection === "asc";
    button.closest("th").setAttribute("aria-sort", selected ? (ascending ? "ascending" : "descending") : "none");
    button.querySelector(".draft-sort-indicator").textContent = selected ? (ascending ? " ↑" : " ↓") : " ↕";
  }
  draftPanel.setAttribute("aria-busy", String(draftBusy));
  document.querySelector("#draft-title").textContent = `Season ${draftState.draft_season} rookie draft`;
  document.querySelector("#draft-status").textContent = draftState.complete
    ? `All ${draftState.total_picks} picks are complete. Your ${draftState.rounds} rookies have joined your offseason roster.`
    : `Your turn · Round ${draftState.next_round} of ${draftState.rounds} · Overall pick ${draftState.next_pick} of ${draftState.total_picks}`;
  document.querySelector("#draft-format").textContent = `${draftState.rounds} rounds · Same order each round · CPU teams balance player quality and position needs. Rookies join your roster without replacing anyone. The regular-season ${rosterMinimum() ? "roster range" : "limit"} is ${rosterLimitText()}.`;
  if (draftState.next_contract) document.querySelector("#draft-status").textContent += ` · ${salaryLabel(draftState.next_contract)}`;
  const filter = document.querySelector("#draft-position").value;
  const rows = [];
  const sort = draftSort;
  const average = player => (player.current_rating+player.potential_rating)/2;
  const primary = player => sort === "potential" ? player.potential_rating : sort === "current" ? player.current_rating : player.draft_value ?? player.current_rating;
  const ranks = new Map([...draftState.available].sort((a,b) => (b.draft_value ?? b.current_rating)-(a.draft_value ?? a.current_rating) || average(b)-average(a) || a.id.localeCompare(b.id)).map((player,index) => [player.id,index+1]));
  const ordered = [...draftState.available].sort((a,b) => {
    const difference = sort === "value" ? ranks.get(b.id)-ranks.get(a.id) : sort === "name" || sort === "position" ? a[sort].localeCompare(b[sort]) : sort === "age" ? a.age-b.age : primary(a)-primary(b);
    return (draftSortDirection === "asc" ? difference : -difference) || (sort === "potential" ? b.current_rating-a.current_rating : average(b)-average(a)) || a.id.localeCompare(b.id);
  });
  ordered.forEach(player => {
    if (filter && player.position !== filter) return;
    const row = document.createElement("tr");
    row.dataset.prospectId = player.id;
    row.setAttribute("role", "row");
    const labels = ["Rank", "Player", "Position", "Age", "Current", "Potential"];
    [ranks.get(player.id), player.name, player.position, player.age, player.current_rating, player.potential_rating].forEach((value, column) => {
      const cell = document.createElement("td"); cell.textContent = value;
      cell.dataset.label = labels[column]; cell.setAttribute("role", "cell"); row.append(cell);
    });
    const action = document.createElement("td"); action.setAttribute("role", "cell");
    const button = document.createElement("button"); button.type = "button";
    button.textContent = "Draft"; button.dataset.draftId = player.id;
    button.setAttribute("aria-label", `Draft ${player.name}, ${player.position}`);
    button.disabled = draftBusy || draftState.complete;
    action.append(button); row.append(action); rows.push(row);
  });
  document.querySelector("#draft-prospects").replaceChildren(...rows);
  document.querySelector("#draft-no-matches").hidden = rows.length > 0;
  const picks = draftState.picks.map(pick => {
    const item = document.createElement("li");
    item.value = pick.overall;
    item.textContent = `Round ${pick.round} · ${pick.team.city}: ${pick.player.name} · ${pick.player.position} · Current ${pick.player.current_rating} · Potential ${pick.player.potential_rating}${pick.player.contract || pick.player.contract_offer ? ` · ${salaryLabel(pick.player.contract ?? pick.player.contract_offer)}` : ""}`;
    if (pick.team.id === activeTeamId) item.className = "your-draft-pick";
    return item;
  });
  document.querySelector("#draft-picks").replaceChildren(...picks);
  document.querySelector("#draft-available").textContent = `${rows.length} shown · ${draftState.available.length} prospects available · Ratings out of 99`;
  document.querySelector("#draft-board").hidden = draftState.complete;
}

async function loadDraft(choice = null, autoDraft = false) {
  if (autoDraft && !AUTO_DRAFT_ENABLED) return;
  if (careerEnded() || draftBusy || campBusy || activeTrainingCamp || advancingSeason || !playoffState?.postseason_complete || activeSeason >= 999) return;
  if (autoDraft && draftState?.complete) return;
  const list = document.querySelector("#draft-prospect-list");
  const previousScroll = { top: list.scrollTop, left: list.scrollLeft };
  let committedPick = false;
  draftBusy = true;
  draftPanel.setAttribute("aria-busy", "true");
  document.querySelector("#draft-position").disabled = true;
  draftPendingChoice = choice;
  draftPendingAuto = autoDraft;
  autoDraftButton.disabled = true;
  draftButton.disabled = true;
  document.querySelector("#change-team-button").disabled = true;
  nextSeasonButton.disabled = true;
  document.querySelector("#draft-error").hidden = true;
  document.querySelector("#draft-retry").hidden = true;
  activateView("draft");
  if (draftState) renderDraft();
  document.querySelector("#draft-status").textContent = autoDraft ? "Auto-drafting your remaining picks…" : choice ? "Recording your pick and simulating CPU picks…" : "Loading rookie draft…";
  const teamId = activeTeamId, seed = activeRunSeed, season = activeSeason;
  const choices = [...(activeDraftChoices ?? []), ...(choice ? [choice] : [])];
  try {
    const data = await fetchDraft(choices, null, autoDraft);
    if (teamId !== activeTeamId || seed !== activeRunSeed || season !== activeSeason) return;
    applyDraft(data);
    saveProgress();
    committedPick = Boolean(choice || autoDraft);
    draftPendingChoice = null;
    draftPendingAuto = false;
  } catch (error) {
    if (teamId !== activeTeamId || seed !== activeRunSeed || season !== activeSeason) return;
    document.querySelector("#draft-error").textContent = error.message;
    document.querySelector("#draft-error").hidden = false;
    document.querySelector("#draft-retry").hidden = false;
  } finally {
    draftBusy = false;
    draftButton.disabled = false;
    document.querySelector("#change-team-button").disabled = false;
    updateOffseasonActions();
    if (draftState) renderDraft();
    else {
      document.querySelector("#draft-status").textContent = "Draft not started. Your saved season is unchanged.";
    }
    draftPanel.setAttribute("aria-busy", "false");
    document.querySelector("#draft-position").disabled = false;
    if (committedPick) {
      draftScrollPending = true;
      if (!draftPanel.hidden) returnToDraftTop();
    } else {
      list.scrollTop = previousScroll.top; list.scrollLeft = previousScroll.left;
      if (!draftPanel.hidden && !document.querySelector("#draft-retry").hidden) document.querySelector("#draft-retry").focus({ preventScroll: true });
    }
  }
}

function returnToDraftTop() {
  draftScrollPending = false;
  const list = document.querySelector("#draft-prospect-list");
  list.scrollTop = 0; list.scrollLeft = 0;
  const target = draftState?.complete ? document.querySelector("#draft-title") : list;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start", behavior: "auto" });
}

draftButton.addEventListener("click", () => {
  if (draftButton.hidden || draftButton.disabled || !draftNavigationAvailable()) return;
  if (draftState) { renderDraft(); activateView("draft", { focus: true }); }
  else loadDraft();
});
document.querySelector("#draft-close").addEventListener("click", () => activateView("schedule", { focus: true }));
document.querySelector("#draft-roster").addEventListener("click", () => activateView("roster", { focus: true }));
document.querySelector("#roster-draft-return").addEventListener("click", () => activateView("draft", { focus: true }));
for (const button of document.querySelectorAll("[data-draft-sort]")) button.addEventListener("click", () => {
  if (!draftState || draftBusy) return;
  const key = button.dataset.draftSort;
  draftSortDirection = key === draftSort ? (draftSortDirection === "desc" ? "asc" : "desc") : draftSortDefault(key);
  draftSort = key;
  renderDraft();
  document.querySelector("#draft-prospect-list").scrollTop = 0;
  saveProgress();
});
document.querySelector("#draft-position").addEventListener("change", () => {
  renderDraft();
  document.querySelector("#draft-prospect-list").scrollTop = 0;
  if (draftState && !draftBusy) saveProgress();
});
document.querySelector("#draft-retry").addEventListener("click", () => loadDraft(draftPendingChoice, draftPendingAuto));
autoDraftButton.addEventListener("click", () => loadDraft(null, true));
document.querySelector("#draft-prospects").addEventListener("click", event => {
  const button = event.target.closest("[data-draft-id]");
  if (button && !button.disabled) loadDraft(button.dataset.draftId);
});

function captureCutPlace(id, removing = false) {
  const row = [...document.querySelectorAll("#roster-groups .roster-player")]
    .find(row => row.dataset.playerId === id);
  if (!row) return null;
  const group = row.closest(".roster-group");
  const peers = [...group.querySelectorAll(".roster-player")];
  const index = peers.indexOf(row);
  const neighbor = removing ? peers[index + 1] ?? peers[index - 1] : row;
  return {
    id: neighbor?.dataset.playerId,
    visible: !document.querySelector("#panel-roster").hidden && rosterMode === "ratings" && group.open,
    // The next player takes the released player's place; the previous player
    // stays where it was when cutting the last row of a position.
    top: (removing && peers[index + 1] ? row : neighbor ?? row).getBoundingClientRect().top,
    x: window.scrollX,
    horizontal: [...document.querySelectorAll("#roster-groups .roster-group")]
      .map(group => [group.dataset.position, group.querySelector(".roster-rating-wrap").scrollLeft]),
  };
}

function restoreCutPlace(place) {
  if (!place) return;
  for (const [position, left] of place.horizontal) {
    document.querySelector(`#roster-groups [data-position="${position}"] .roster-rating-wrap`).scrollLeft = left;
  }
  if (!place.visible || document.querySelector("#panel-roster").hidden) return;
  const row = [...document.querySelectorAll("#roster-groups .roster-player")]
    .find(row => row.dataset.playerId === place.id);
  if (!row) return;
  const button = row.querySelector("[data-drop-id]");
  // A position at its minimum has only disabled Drop buttons. Its summary is
  // the nearby keyboard destination rather than the top of the whole roster.
  const target = button && !button.disabled ? button : row.closest(".roster-group").querySelector("summary");
  target.focus({ preventScroll: true });
  window.scrollTo({ left: place.x, top: window.scrollY + row.getBoundingClientRect().top - place.top, behavior: "instant" });
}

function seasonDropsAvailable(){
  return activeLineupRules>=42&&Boolean(activeTeamId)&&activeDraftChoices===null&&!careerEnded();
}
function seasonDropBlocked(player){
  return !player||rosterProfile.roster.length<=rosterMinimum()||rosterProfile.roster.filter(p=>p.position===player.position).length<=rosterProfile.roster_rules.find(r=>r.position===player.position).minimum;
}
function renderCuts() {
  if (activeLineupRules>=31) renderFreeAgency();
  // Park the same controls before removing/rebuilding their surrounding row.
  rosterManagement.append(cutConfirmation);
  for (const row of document.querySelectorAll("#roster-groups .cut-confirmation-row")) row.remove();
  const available = seasonDropsAvailable() || !careerEnded() && !(activeLineupRules>=42&&activeLineupRules<48&&ownSigningState?.complete&&!freeAgencyState?.complete) && Boolean(draftState?.complete) && (activeLineupRules>=31 ? activeFreeAgency!==null : activeFreeAgency===null && (activeLineupRules<18 || activeTrainingCamp));
  rosterManagement.hidden = !available;
  // Reuse the rating rows so ages, trends, rookies, and starters stay together.
  for (const cell of document.querySelectorAll("#roster-groups .roster-cut-action")) cell.remove();
  if (!available || !rosterProfile) return;
  document.querySelector("#cut-count").textContent = `${rosterProfile.roster.length}/${rosterLimit()} players${rosterMinimum() ? ` (minimum ${rosterMinimum()})` : ""} · ${seasonDropsAvailable()?"Releases must preserve roster and position minimums.":rosterCutStatus(rosterProfile.roster.length)}`;
  const atRosterMinimum = rosterProfile.roster.length <= rosterMinimum();
  const capCut = capOverage() > 0;
  for (const group of document.querySelectorAll("#roster-groups .roster-group")) {
    const rule = rosterProfile.roster_rules.find(rule => rule.position === group.dataset.position);
    const count = rosterProfile.roster.filter(player => player.position === rule.position).length;
    const heading = document.createElement("th");
    heading.className = "roster-cut-action";
    heading.scope = "col";
    heading.textContent = "Action";
    group.querySelector(".roster-rating-wrap thead tr").append(heading);
    for (const row of group.querySelectorAll(".roster-rating-wrap .roster-player")) {
      const player = rosterProfile.roster.find(player => player.id === row.dataset.playerId);
      const cell = document.createElement("td");
      cell.className = "roster-cut-action";
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.dropId = player.id;
      const flexible = activeLineupRules>=48&&!seasonDropsAvailable();
      const canReplace = !seasonDropsAvailable() && (capCut || (activeLineupRules >= 23 && Boolean(player.renewal_offer)) || (activeLineupRules>=42&&Boolean(player.contract_offer)));
      button.textContent = flexible || canReplace ? "Drop" : count <= rule.minimum ? "Minimum reached" : atRosterMinimum ? "Roster minimum reached" : "Drop";
      button.disabled = freeAgencyBusy || tradeBusy || weekSimulationBusy || playoffBusy || seasonSimulationActive || activeTradeActions.length>0 || cutBusy || advancingSeason || (!flexible && !canReplace && (count <= rule.minimum || atRosterMinimum));
      button.setAttribute("aria-label", `Drop ${player.name}, ${player.position}`);
      if (flexible) button.title = "Roster and position minimums apply before season start.";
      else if (canReplace) button.title = `Any vacancy receives a weak ${replacementPay()} replacement to preserve minimums`;
      else if (count <= rule.minimum) button.title = `Keep at least ${rule.minimum} ${player.position} players`;
      else if (atRosterMinimum) button.title = `Keep at least ${rosterMinimum()} players on the roster`;
      if (!seasonDropsAvailable() && (player.renewal_offer || (activeLineupRules>=42&&!ownSigningState?.complete&&player.contract_offer))) {
        const resign = document.createElement("button"); resign.type = "button";
        resign.className = "secondary-button"; resign.dataset.resignId = player.id;
        resign.textContent = player.renewal_offer ? "Re-sign" : "Sign rookie"; resign.disabled = freeAgencyBusy || tradeBusy || cutBusy || advancingSeason;
        if (player.renewal_offer?.affordable === false) resign.title = "Review the offer and projected cap overage. Clear cap space before confirming.";
        resign.setAttribute("aria-label", `${player.renewal_offer ? "Re-sign" : "Sign rookie"} ${player.name}, ${player.position}`);
        cell.append(resign, document.createTextNode(" "));
      }
      cell.append(button);
      row.append(cell);
    }
  }
  if (pendingCut && !cutConfirmation.hidden) {
    const selected = [...document.querySelectorAll("#roster-groups .roster-player")]
      .find(row => row.dataset.playerId === pendingCut);
    if (selected) {
      const row = document.createElement("tr");
      row.className = "cut-confirmation-row";
      const cell = document.createElement("td");
      cell.colSpan = selected.children.length;
      cell.append(cutConfirmation);
      row.append(cell);
      selected.after(row);
    }
  }
}
function openCuts() {
  if ((activeLineupRules<31 && activeFreeAgency !== null) || careerEnded() || (!draftState?.complete&&!seasonDropsAvailable()) || cutBusy || advancingSeason || (activeLineupRules >= 18 && activeLineupRules<31 && !activeTrainingCamp)) return;
  draftScrollPending = false;
  activateView("roster", { focus: true });
  rosterMode = "ratings";
  renderRosterStats();
  renderCuts();
}
manageRoster.addEventListener("click", openCuts);
function rosterActionBlocked() {
  const player = rosterProfile?.roster.find(p => p.id === pendingCut);
  if(pendingRosterKind==="sign")return activeLineupRules>=45
    ? (rosterProfile?.payroll?.total??0)+(player?.contract_offer?.annual_salary??0)>(rosterProfile?.payroll?.cap??0)
    : (rosterProfile?.payroll?.over_cap??0)>0;
  if(seasonDropsAvailable())return seasonDropBlocked(player);
  return pendingRosterKind !== "drop" ? player?.renewal_offer?.affordable === false : player?.release_preview?.allowed === false;
}
function impactLine(area, label, value) {
  const p = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = label;
  p.append(strong, document.createTextNode(` ${value}`));
  area.append(p);
}
function showSigningPayrollImpact(area, pay, projected, signing) {
  area.replaceChildren();
  const over = projected - pay.cap;
  impactLine(area, "Current payroll:", faMoney(pay.total));
  if (pay.total > pay.cap) impactLine(area, "Currently over cap:", faMoney(pay.total - pay.cap));
  impactLine(area, `Payroll after ${signing}:`, faMoney(projected));
  impactLine(area, "Salary cap:", faMoney(pay.cap));
  impactLine(area, over > 0 ? `Over cap after ${signing}:` : `Cap space after ${signing}:`, faMoney(Math.abs(over)));
}
function showRosterActionImpact(player) {
  const area = document.querySelector("#cut-impact");
  area.replaceChildren();
  const preview = pendingRosterKind === "drop" ? player.release_preview : null;
  area.hidden = pendingRosterKind !== "drop" ? !rosterProfile?.payroll : !preview;
  document.querySelector("#cut-confirm").disabled = rosterActionBlocked();
  const money = value => `${value < 0 ? "−" : ""}$${(Math.abs(value)/1e6).toFixed(2)}M`;
  const line = (label, value) => impactLine(area, label, value);
  if (pendingRosterKind !== "drop") {
    const pay = rosterProfile?.payroll;
    if (!pay) return;
    // Legacy budgets replace a hold; current budgets add only the accepted deal.
    const offer=player.renewal_offer??player.contract_offer;
    const priorHold = activeLineupRules>=45 ? 0 : (player.contract?.annual_salary??offer.annual_salary);
    const projected = pay.total - priorHold + offer.annual_salary;
    const signing=pendingRosterKind==="sign"?"signing":"re-signing";
    showSigningPayrollImpact(area, pay, projected, signing);
    if (rosterActionBlocked()) line(pendingRosterKind==="sign"?"Signing unavailable:":"Re-signing unavailable:", "Clear cap space before confirming. Signed salaries remain guaranteed.");
    return;
  }
  if (!preview) return;
  line(`Season ${preview.season} new dead cap:`, money(preview.new_dead_cap));
  if (preview.cap_space_change !== undefined) {
    line(preview.cap_space_change >= 0 ? "Cap space freed:" : "Cap space change:", money(preview.cap_space_change));
    line("Cap space after release:", money(preview.cap_space_after));
    if (preview.replacements.length) line("Required minimum-pay replacements:", `${preview.replacements.map(p => p.position).join(", ")} · ${money(preview.replacement_cost)}/year`);
  }
  if (preview.dead_cap_schedule.length) {
    const table = document.createElement("table");
    const caption = table.createCaption(); caption.textContent = "New dead-cap charges from this release";
    const header = table.createTHead().insertRow();
    for (const title of ["Season", "Dead cap"]) { const th = document.createElement("th"); th.scope = "col"; th.textContent = title; header.append(th); }
    const body = table.createTBody();
    for (const charge of preview.dead_cap_schedule) {
      const row = body.insertRow(); row.insertCell().textContent = `Season ${charge.season}`; row.insertCell().textContent = money(charge.amount);
    }
    area.append(table);
    line("Remaining guaranteed obligation:", money(preview.total_obligation));
    line("Signed salary remains guaranteed.", "Charges stay in their original seasons; they are not accelerated.");
  } else {
    line("No dead-cap penalty.", activeLineupRules>=45 ? "Unsigned offers create no salary obligation." : player.contract_offer ? "The unsigned rookie hold is removed." : player.renewal_offer ? "The expired-contract hold is removed." : "This career's release rules do not retain the salary.");
  }
  if (preview.allowed === false) line("Release unavailable:", preview.reason);
  else if (preview.cap_space_after < 0) line("Still over cap:", `${money(-preview.cap_space_after)} after this release.`);
}
function cancelCut() {
  const place = captureCutPlace(pendingCut);
  pendingCut = null;
  document.querySelector("#cut-impact").hidden = true;
  document.querySelector("#cut-confirmation").hidden = true;
  document.querySelector("#cut-error").hidden = true;
  renderCuts();
  restoreCutPlace(place);
}
document.querySelector("#cut-cancel").addEventListener("click", cancelCut);
document.querySelector("#roster-groups").addEventListener("click", event => {
  const button = event.target.closest("[data-drop-id], [data-resign-id]");
  if ((activeLineupRules<31 && activeFreeAgency !== null) || careerEnded() || !button || button.disabled || weekSimulationBusy || playoffBusy || seasonSimulationActive || cutBusy || advancingSeason || (!draftState?.complete&&!seasonDropsAvailable()) || (activeLineupRules >= 18 && activeLineupRules<31 && !activeTrainingCamp) || (!button.dataset.resignId && rosterProfile.roster.length <= rosterMinimum() && !capOverage() && activeLineupRules < 23)) return;
  pendingRosterKind = button.dataset.resignId ? "resign" : "drop";
  pendingCut = button.dataset.resignId ?? button.dataset.dropId;
  const player = rosterProfile.roster.find(p => p.id === pendingCut);
  document.querySelector("#cut-error").hidden = true;
  if(pendingRosterKind==="resign"&&activeLineupRules>=42&&player.contract_offer)pendingRosterKind="sign";
  if (pendingRosterKind !== "drop" && !(player.renewal_offer??player.contract_offer)) { pendingCut = null; return; }
  document.querySelector("#cut-confirm").textContent = pendingRosterKind === "sign" ? "Confirm signing" : pendingRosterKind === "resign" ? "Confirm re-sign" : "Confirm drop";
  document.querySelector("#cut-confirm-text").textContent = pendingRosterKind === "resign" ? `Re-sign ${player.name} (${player.position}) for $${(player.renewal_offer.annual_salary/1000000).toFixed(2)}M/year, ${player.renewal_offer.years} years, starting Season ${player.renewal_offer.starts_season}? Final payroll must fit the cap before continuing.` : `Drop ${player.name} (${player.position})? This removes the player from your ${seasonDropsAvailable()?'current':'next-season'} roster.${!player.release_preview && activeLineupRules >= 23 && player.contract?.years_remaining > 0 ? ` Remaining signed salary stays on the cap through Season ${player.contract.expires_after_season}.` : ""}${activeLineupRules<48 && !player.release_preview && (capOverage() || activeLineupRules >= 23) ? ` Any vacancy receives a weak ${replacementPay()} replacement to preserve minimums.` : ""}`;
  if(pendingRosterKind==='sign'){
    const offer=player.contract_offer;
    document.querySelector('#cut-confirm-text').textContent=`Sign ${player.name} (${player.position}) for ${faMoney(offer.annual_salary)}/year, ${offer.years} years, starting Season ${offer.starts_season}?`;
  }
  showRosterActionImpact(player);
  cutConfirmation.hidden = false;
  renderCuts();
  // Confirmation is now beside the chosen player, not above the whole roster.
  document.querySelector(rosterActionBlocked() ? "#cut-cancel" : "#cut-confirm").focus({ preventScroll: true });
  const bottom = cutConfirmation.getBoundingClientRect().bottom;
  if (bottom > window.innerHeight) window.scrollTo({ left: window.scrollX,
    top: window.scrollY + bottom - window.innerHeight + 16, behavior: "instant" });
});
document.querySelector("#cut-confirm").addEventListener("click", async () => {
  if ((activeLineupRules<31 && activeFreeAgency !== null) || rosterActionBlocked() || careerEnded() || !pendingCut || weekSimulationBusy || playoffBusy || seasonSimulationActive || cutBusy || advancingSeason || (!draftState?.complete&&!seasonDropsAvailable()) || (activeLineupRules >= 18 && activeLineupRules<31 && !activeTrainingCamp) || (pendingRosterKind === "drop" && rosterProfile.roster.length <= rosterMinimum() && !capOverage() && activeLineupRules < 23)) return;
  cutBusy = true;
  updateSimulationControls();
  document.querySelector("#cut-confirm").disabled = true;
  document.querySelector("#cut-cancel").disabled = true;
  document.querySelector("#cut-error").hidden = true;
  document.querySelector("#change-team-button").disabled = true;
  nextSeasonButton.disabled = true;
  renderCuts();
  let place;
  try {
    const kind = pendingRosterKind;
    let data;
    if(seasonDropsAvailable()){
      const drops=[...activeSeasonDrops,{week:currentWeek<17?currentWeek+1:18+(playoffState?.completed_round??0),player_id:pendingCut}];
      data=await careerRequest('season_drop',{season_drops:drops,week:currentWeek<17?currentWeek+1:18,round_number:playoffState?.completed_round??0});
      if(data.team?.id!==activeTeamId||data.run_seed!==activeRunSeed||data.lineup_rules!==activeLineupRules||data.roster.some(p=>p.id===pendingCut))throw new Error('The release could not be loaded correctly. Please try again.');
      // The release response contains the updated roster and empty stat totals.
      renderTeamProfile(data, activeSeason, { preserveStats: true });
      activeSeasonDrops = drops;
    } else if(activeLineupRules>=42&&!ownSigningState?.complete){
      data=await careerRequest('own_players',{manual_picks:activeDraftChoices,own_actions:[...activeOwnActions,{kind,player_id:pendingCut}]});
    } else if (activeLineupRules>=48) {
      data=await careerRequest("free_agency",{manual_picks:activeDraftChoices,free_agency:[...(activeFreeAgency??[]),{kind,player_id:pendingCut}]});
    } else if (activeLineupRules>=31) {
      if (!freeAgencyState?.complete) {
        data=await careerRequest("free_agency",{manual_picks:activeDraftChoices,free_agency:[...(activeFreeAgency??[]),{kind,player_id:pendingCut}]});
      } else {
        if (kind!=="drop") throw new Error("Contract renewals must be completed before training camp.");
        const key=activeTrainingCamp&&activeLineupRules<42?"camp_actions":"pre_camp_actions";
        const old=activeTrainingCamp&&activeLineupRules<42?activeCampActions:activePreCampActions;
        data=await careerRequest("cuts",{manual_picks:activeDraftChoices,[key]:[...old,{kind,player_id:pendingCut}]});
      }
    } else {
      data = await careerRequest(kind === "resign" ? "resign" : "cuts", {
        manual_picks: activeDraftChoices,
        dropped: kind === "drop" ? [...activeDropped, pendingCut] : activeDropped,
        ...(activeLineupRules >= 20 ? { roster_actions: [...activeRosterActions, {kind,player_id:pendingCut}] } : {}),
      });
    }
    place = captureCutPlace(pendingCut, kind === "drop");
    pendingCut = null;
    cutConfirmation.hidden = true;
    if(!seasonDropsAvailable())applyDraft(data);
    saveProgress();
  } catch (error) {
    document.querySelector("#cut-error").textContent = error.message;
    document.querySelector("#cut-error").hidden = false;
  } finally {
    cutBusy = false;
    updateSimulationControls();
    document.querySelector("#cut-confirm").disabled = rosterActionBlocked();
    document.querySelector("#cut-cancel").disabled = false;
    document.querySelector("#change-team-button").disabled = false;
    updateOffseasonActions();
    renderCuts();
    if (place) restoreCutPlace(place);
    else if (pendingCut && !document.querySelector("#panel-roster").hidden) document.querySelector("#cut-confirm").focus({ preventScroll: true });
  }
});

campButton.addEventListener("click", async () => {
  if (campButton.hidden || campButton.disabled || campBusy || draftBusy || cutBusy || advancingSeason || careerEnded() || !draftState?.complete || activeTrainingCamp) return;
  campBusy = true;
  updateOffseasonActions();
  document.querySelector("#change-team-button").disabled = true;
  errorBox.hidden = true;
  try {
    const data = await careerRequest("camp", { manual_picks: activeDraftChoices, dropped: [] });
    if (data.team?.id !== activeTeamId || data.run_seed !== activeRunSeed || data.season !== activeSeason || !data.training_camp || data.development_season !== activeSeason+1 || !draftChoicesMatch(data, activeDraftChoices, false, activeDraftRounds)) throw new Error("Training camp could not be loaded. Please try again.");
    applyDraft(data);
    saveProgress();
    activateView("roster", { focus: true });
    if (developmentRecap) developmentDialog.showModal();
    if(tradingState&&!tradingState.complete) activateView("roster");
  } catch (error) { showError(error.message); }
  finally {
    campBusy = false;
    document.querySelector("#change-team-button").disabled = false;
    updateOffseasonActions();
    renderCuts();
  }
});

function nextSeasonRules() {
  return activeLineupRules >= 50 ? activeLineupRules : activeLineupRules >= 49 ? 49 : activeLineupRules >= 48 ? 48 : activeLineupRules >= 47 ? 47 : activeLineupRules >= 46 ? 46 : activeLineupRules >= 44 ? 45 : activeLineupRules >= 43 ? 43 : activeLineupRules >= 42 ? 42 : activeLineupRules >= 41 ? 41 : activeLineupRules >= 40 ? 40 : activeLineupRules >= 39 ? 39 : activeLineupRules >= 38 ? 38 : activeLineupRules >= 37 ? 37 : activeLineupRules >= 36 ? 36 : activeLineupRules >= 35 ? 35 : activeLineupRules >= 34 ? 34 : activeLineupRules >= 33 ? 33 : activeLineupRules >= 32 ? 32 : activeLineupRules >= 28 ? 31 : activeLineupRules >= 11 ? 28 : 10;
}

function nextSeasonRanks() {
  return Object.fromEntries(regularSnapshot.standings.groups.flatMap(group => group.teams)
    .map(row => [row.team.id, row.rank]));
}

function loadNextSchedule() {
  const team = activeTeamId, season = activeSeason + 1;
  const url = `/api/schedule/${team}?season=${season}&lineup_rules=${nextSeasonRules()}${priorStandingsQuery(nextSeasonRanks())}`;
  if (nextSchedule?.url === url) return nextSchedule.promise;
  const entry = { url, promise: null };
  entry.promise = (async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error("The next season could not be loaded. Please try again.");
    const schedule = await response.json();
    if (schedule.team.id !== team || schedule.season !== season) {
      throw new Error("The next season could not be loaded. Please try again.");
    }
    return schedule;
  })().catch(error => {
    if (nextSchedule === entry) nextSchedule = null;
    throw error;
  });
  nextSchedule = entry;
  return entry.promise;
}

nextSeasonButton.addEventListener("click", async () => {
  if (careerEnded() || advancingSeason || nextSeasonButton.disabled || (activeDraftChoices?.length !== activeDraftRounds || !draftState?.complete || (activeLineupRules<31 && !rosterReady()) || (activeLineupRules >= 18 && activeLineupRules<31 && !activeTrainingCamp)) || cutBusy || draftBusy || campBusy || !playoffState?.postseason_complete || !regularSnapshot || activeSeason >= 999) return;
  if(activeLineupRules>=42&&!ownSigningState?.complete){await loadOwnPlayers(ownSigningState?'finish':null);return;}
  if (activeLineupRules >= 29 && !freeAgencyState?.complete) { await loadFreeAgency(); return; }
  if (activeLineupRules>=31 && (!activeTrainingCamp || !rosterReady())) return;
  if (activeLineupRules>=41 && !tradingState?.complete) {
    loadNextSchedule().catch(() => {});
    const done=await finishLegacyTrading();if(!done)return;
  }
  advancingSeason = true;
  nextSeasonButton.disabled = true;
  manageRoster.disabled = true;
  renderCuts();
  draftButton.disabled = true;
  document.querySelector("#change-team-button").disabled = true;
  errorBox.hidden = true;
  const hadCamp = activeTrainingCamp;
  const nextSeason = activeSeason + 1;
  const ranks = nextSeasonRanks();
  const lastOwnRound = playoffState.rounds.filter(round => round.games.some(game =>
    game.home.team.id === activeTeamId || game.away.team.id === activeTeamId)).at(-1);
  const summary = { season: activeSeason, ...regularSnapshot.record,
    ...(activeGmExtensionRules >= 2 ? {gmExtensionRules:activeGmExtensionRules} : {}),
    ...(activeCareerStartWeek === 17 && activeSeason === 1 ? { gmRecord: managedRecord(regularSnapshot) } : {}),
    championId: playoffState.champion.team.id,
    playoffWins: currentPlayoffRecord().wins, playoffLosses: currentPlayoffRecord().losses,
    playoffFinish: playoffState.champion.team.id === activeTeamId ? "Champions"
      : !playoffState.qualified ? "Missed playoffs" : `Lost in ${lastOwnRound.name}` };
  try {
    const developmentStart = activeDevelopmentStart ?? nextSeason;
    const lineupRules = nextSeasonRules();
    // Re-rank the new roster after development and draft/cuts. Prior-season
    // overrides remain only in career history, where completed games need them.
    const lineupChanges = [];
    const career = [...activeCareer, {
      season: activeSeason, prior_standings: Object.keys(activePriorStandings).length ? activePriorStandings : null,
      manual_picks: activeDraftChoices, draft_rounds: activeDraftRounds, dropped: activeDropped, lineup_rules: activeLineupRules,
      ...(activeRosterActions.length ? { roster_actions: activeRosterActions } : {}),
      ...(activeLineupRules >= 29 ? {free_agency:activeFreeAgency ?? []} : {}),
      ...(activeLineupRules>=42 ? {own_actions:activeOwnActions} : {}),
      ...(activeLineupRules>=41 ? {trade_actions:activeTradeActions} : {}),
      ...(activeLineupRules>=31 ? {pre_camp_actions:activePreCampActions,camp_actions:activeCampActions} : {}),
      ...(activeSeasonDrops.length ? { season_drops: activeSeasonDrops } : {}),
      ...(activeLineupChanges.length ? { lineup_changes: activeLineupChanges } : {}),
    }];
    const history = [...careerHistory, summary];
    const [schedule, profile] = await Promise.all([loadNextSchedule(),
      careerRequest("profile", { season: nextSeason, career, lineup_rules: lineupRules, development_start: developmentStart,
        lineup_changes: lineupChanges, season_drops: [], ...(lineupRules >= 42 ? {save_checkpoint: true} : {}) })]);
    if (profile.team?.id !== activeTeamId || profile.run_seed !== activeRunSeed || profile.lineup_rules !== lineupRules) {
      throw new Error("The next season could not be loaded. Please try again.");
    }
    renderTeamProfile(profile, nextSeason);
    renderSchedule(schedule, activeRunSeed, { priorStandings: ranks, history, career, lineupRules, developmentStart, rebuildTeam: activeRebuildTeam, contracts: activeContracts, lineupChanges, careerStartWeek: activeCareerStartWeek, contractHistory: playerContractHistory });
    renderWelcome();
    setDevelopmentRecap(profile, nextSeason);
    saveProgress();
    storeLeagueCheckpoint(profile.checkpoint);
    if (developmentRecap && (!hadCamp||activeLineupRules>=42)) developmentDialog.showModal();
  } catch (error) {
    showError(error.message);
  } finally {
    advancingSeason = false;
    updatePhaseActions();
    updateOffseasonActions();
    manageRoster.disabled = false;
    renderCuts();
    draftButton.disabled = false;
    document.querySelector("#change-team-button").disabled = false;
  }
});

function renderFloorControls() {
  const plan=draftState?.payroll_floor_adjustment;
  const button=document.querySelector("#meet-payroll-floor");
  button.hidden=activeLineupRules<31 || !freeAgencyState?.complete || (activeTrainingCamp&&activeLineupRules<42) || !plan;
  button.disabled=cutBusy||campBusy||freeAgencyBusy||!plan?.allowed;
}
document.querySelector("#roster-fa-return").addEventListener("click",()=>activateView("free-agency",{focus:true}));
document.querySelector("#fa-review-own").addEventListener("click",()=>activateView("roster",{focus:true}));
document.querySelector("#meet-payroll-floor").addEventListener("click",()=>{
  const plan=draftState?.payroll_floor_adjustment;if (!plan || !plan.allowed) return;
  document.querySelector("#floor-confirm-text").textContent=`Increase ${plan.name}'s salary by ${faMoney(plan.added_salary)} to ${faMoney(plan.annual_salary)}/year for ${plan.years} remaining years to meet the payroll minimum? The increased salary is fully guaranteed.`;
  document.querySelector("#floor-confirmation").hidden = false;
  document.querySelector("#floor-cancel").focus();
});
document.querySelector("#floor-cancel").addEventListener("click", () => {
  document.querySelector("#floor-confirmation").hidden = true;
  document.querySelector("#meet-payroll-floor").focus();
});
document.querySelector("#floor-confirm").addEventListener("click",async()=>{
  const plan=draftState?.payroll_floor_adjustment;if (!plan || !plan.allowed || cutBusy || (activeTrainingCamp&&activeLineupRules<42)) return;
  cutBusy=true;document.querySelector("#floor-confirm").disabled=true;
  try {
    const data=activeLineupRules>=48
      ? await careerRequest("free_agency",{manual_picks:activeDraftChoices,free_agency:[...(activeFreeAgency??[]),{kind:"raise",player_id:plan.player_id}]})
      : await careerRequest("cuts",{manual_picks:activeDraftChoices,pre_camp_actions:[...activePreCampActions,{kind:"raise",player_id:plan.player_id}]});
    applyDraft(data);saveProgress();document.querySelector("#floor-confirmation").hidden=true;
  } catch(error){showError(error.message);}
  finally{cutBusy=false;document.querySelector("#floor-confirm").disabled=false;updateOffseasonActions();}
});
function faMoney(value) { return `$${(value/1e6).toFixed(2)}M`; }
function applyFreeAgency(data) {
  if (data.team?.id !== activeTeamId || data.season !== activeSeason || data.run_seed !== activeRunSeed || !Array.isArray(data.actions)) throw new Error("Free agency could not be loaded.");
  activeFreeAgency = data.actions;
  freeAgencyState = data;
  renderTeamProfile(data.profile, activeSeason+1);
  renderFreeAgency();
  updateOffseasonActions();
}

const freeAgentFilterIds = ["fa-position", "fa-age-min", "fa-age-max", "fa-cap-space"];
const clearFreeAgentFilters = document.querySelector("#fa-clear-filters");
clearFreeAgentFilters.addEventListener("click", () => {
  for (const id of freeAgentFilterIds) document.getElementById(id).value = "";
  renderFreeAgency();
  document.querySelector("#fa-position").focus();
});

function renderFreeAgency() {
  const data = freeAgencyState;
  document.querySelector("#fa-review-own").hidden=activeLineupRules<31||activeLineupRules>=42;
  document.querySelector("#fa-pass").hidden=activeLineupRules>=42;
  document.querySelector("#fa-pricing-guide").hidden=activeLineupRules>=42;
  document.querySelector("#fa-flow-guide").textContent=activeLineupRules>=31 ? "Your team picks first each wave. You can sign above 38 players. Review your own players to renew or release expired contracts. Finish advances to roster and payroll review, before training camp and development." : "You pick first each wave. Sign one player or pass, then the other 29 teams act. Waiting lowers prices but risks losing your target. Finish resolves the remaining CPU turns and advances to next season.";
  if(activeLineupRules>=42)document.querySelector('#fa-flow-guide').textContent='Sign players at fixed asking prices or end free agency. CPU teams can sign players after each signing and when you finish. Only UDFAs, released players and one-season carryovers enter this market. Prices do not fall while you wait. Signings may temporarily exceed 38 players; finalize cuts before starting the season.';
  const panel = document.querySelector("#free-agency");
  const available = Boolean(data && (!data.complete || activeLineupRules>=48));
  faConfirmation.hidden = true;
  document.querySelector("#view-free-agency").hidden = !available;
  document.querySelector("#roster-fa-return").hidden = !available;
  panel.hidden = !available;
  if (!available && document.querySelector("#view-free-agency").getAttribute("aria-selected") === "true") activateView("roster");
  if (!data || (data.complete && activeLineupRules<48)) return;
  const priceNote = activeLineupRules >= 42
    ? "Fixed asking prices"
    : `${data.percent}% wave price`;
  document.querySelector("#fa-status").textContent = `${activeLineupRules>=42 ? "Free agency" : `Your turn · Wave ${data.wave}`} · ${priceNote} · Cap space ${faMoney(data.profile.payroll.cap_space)} · ${data.profile.roster.length}/38 players`;
  const sort = document.querySelector("#fa-sort").value;
  const position = document.querySelector("#fa-position").value;
  const minAgeInput = document.querySelector("#fa-age-min");
  const maxAgeInput = document.querySelector("#fa-age-max");
  const ageInputs = [minAgeInput, maxAgeInput];
  const minAge = minAgeInput.valueAsNumber;
  const maxAge = maxAgeInput.valueAsNumber;
  const invalidAge = ageInputs.some(input => !input.validity.valid);
  const reversedAgeRange = !invalidAge && minAge > maxAge;
  const fitsCap = document.querySelector("#fa-cap-space").value === "fits";
  clearFreeAgentFilters.disabled = !invalidAge && !freeAgentFilterIds.some(id => document.getElementById(id).value);
  const players = invalidAge || reversedAgeRange ? [] : data.available.filter(p => (!position || p.position === position)
    && (!Number.isFinite(minAge) || p.age >= minAge)
    && (!Number.isFinite(maxAge) || p.age <= maxAge)
    && (!fitsCap || p.annual_salary <= data.profile.payroll.cap_space));
  const direction = sort === "annual_salary" ? 1 : -1;
  players.sort((a, b) => direction * (a[sort] - b[sort])
    || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  if (!players.includes(pendingFreeAgent) || !pendingFreeAgent?.affordable) pendingFreeAgent = null;
  const busy = freeAgencyBusy || cutBusy || campBusy;
  const rows = players.map(p => {
    const row = document.createElement("tr");
    for (const value of [p.name,p.position,p.age,p.current_rating,p.potential_rating,faMoney(p.annual_salary),`${p.years} years`]) {
      const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
    }
    addMobilePlayerDetails(row.cells[0], p, p);
    const cell = document.createElement("td"); const button = document.createElement("button");
    cell.className = "fa-player-action";
    button.type = "button"; button.textContent = "Sign"; button.dataset.faId = p.id; button.disabled = busy || !p.affordable;
    button.setAttribute("aria-label", `Sign ${p.name}, ${p.position}`);
    button.setAttribute("aria-expanded", String(p === pendingFreeAgent));
    button.setAttribute("aria-controls", "fa-confirmation");
    if (!p.affordable) {
      button.title = activeLineupRules >= 31
        ? "Requires enough cap space for this contract and required roster minimums"
        : "Requires cap space and an open roster spot, with room for required minimums";
    }
    cell.append(button); row.append(cell); return row;
  });
  const body = document.querySelector("#fa-players");
  body.replaceChildren(...rows);
  if (pendingFreeAgent) {
    const player = pendingFreeAgent;
    const pay = data.profile.payroll;
    const playerRow = rows[players.indexOf(player)];
    const confirmationRow = body.insertRow(playerRow.sectionRowIndex + 1);
    confirmationRow.className = "fa-confirmation-row";
    const cell = confirmationRow.insertCell();
    cell.colSpan = playerRow.cells.length;
    cell.append(faConfirmation);
    document.querySelector("#fa-confirm-text").textContent = `Sign ${player.name} (${player.position}) for ${faMoney(player.annual_salary)}/year, ${player.years} years, starting Season ${pay.season ?? activeSeason + 1}?`;
    showSigningPayrollImpact(document.querySelector("#fa-impact"), pay, pay.total + player.annual_salary, "signing");
    document.querySelector("#fa-confirm").disabled = busy;
    document.querySelector("#fa-cancel").disabled = busy;
    faConfirmation.hidden = false;
  } else {
    panel.insertBefore(faConfirmation, panel.querySelector(".table-wrap"));
  }
  const empty = document.querySelector("#fa-empty");
  if (invalidAge) {
    empty.textContent = `Enter a whole-number age of ${minAgeInput.min} or older.`;
  } else if (reversedAgeRange) {
    empty.textContent = "Age to must be at least Age from.";
  } else {
    empty.textContent = data.available.length
      ? "No available players match these filters."
      : "There are no free agents available.";
  }
  for (const input of ageInputs) {
    if (!input.validity.valid || (input === maxAgeInput && reversedAgeRange)) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", empty.id);
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
  }
  empty.hidden = rows.length > 0;
  document.querySelector("#fa-pass").disabled = freeAgencyBusy || cutBusy || campBusy;
  document.querySelector("#fa-finish").disabled = freeAgencyBusy || cutBusy || campBusy || data.complete;
  document.querySelector("#fa-order").textContent = `${activeLineupRules>=42 ? "CPU signing priority" : "Turn order"}: ${data.order.map(t => t.city).join(' → ')}`;
  renderFreeAgencySignings(data.transactions);
}
function renderFreeAgencySignings(transactions) {
  const showWave = activeLineupRules < 42;
  const rows = transactions.map(signing => {
    const row = document.createElement("tr");
    const ownSigning = signing.team.id === activeTeamId;
    row.classList.toggle("your-fa-signing", ownSigning);
    const team = ownSigning ? `${signing.team.city} (your team)` : signing.team.city;
    const values = [team, signing.name, faMoney(signing.annual_salary)];
    if (showWave) values.push(signing.wave);
    for (const value of values) {
      row.insertCell().textContent = value;
    }
    return row;
  });
  document.querySelector("#fa-log").replaceChildren(...rows);
  document.querySelector("#fa-log-wave").hidden = !showWave;
  document.querySelector("#fa-log-wrap").hidden = rows.length === 0;
  document.querySelector("#fa-log-empty").hidden = rows.length > 0;
}
async function loadFreeAgency(kind=null, player_id='') {
  if (freeAgencyBusy || cutBusy || campBusy || careerEnded() || activeLineupRules < 29 || (activeLineupRules<31 && !activeTrainingCamp) || (freeAgencyState?.complete && activeLineupRules<48) || activeTradeActions.length>0) return;
  if(activeLineupRules>=42&&!ownSigningState?.complete)return;
  if (kind === "sign" && (pendingFreeAgent?.id !== player_id || !pendingFreeAgent.affordable)) return;
  if (kind !== "sign") pendingFreeAgent = null;
  const enteringMarket = !freeAgencyState;
  const actions = [...(activeFreeAgency ?? []), ...(kind ? [{kind,player_id}] : [])];
  freeAgencyBusy = true; renderFreeAgency(); updateOffseasonActions();
  document.querySelector("#fa-error").hidden = true;
  try {
    const data = await careerRequest("free_agency", {manual_picks:activeDraftChoices,dropped:activeDropped,free_agency:actions});
    if (activeLineupRules>=31) {
      if (data.team?.id!==activeTeamId || data.run_seed!==activeRunSeed || data.season!==activeSeason || !data.free_agency) throw new Error("Free agency could not be loaded.");
      applyDraft(data); saveProgress();
      if(data.free_agency.complete)activateView("roster",{focus:true});
      else if (enteringMarket || activeLineupRules>=48) activateView("free-agency",{focus:true});
    } else { applyFreeAgency(data); saveProgress(); }
    if (activeLineupRules<31 && data.complete) { freeAgencyBusy = false; updateOffseasonActions(); nextSeasonButton.click(); }
    else if (activeLineupRules<31 && enteringMarket) activateView("free-agency",{focus:true});
  } catch (error) {
    document.querySelector("#fa-error").textContent = error.message;
    document.querySelector("#fa-error").hidden = false;
    showError(error.message);
  } finally {
    freeAgencyBusy = false;
    renderFreeAgency();
    updateOffseasonActions();
    renderCuts();
    if (kind === "sign" && !document.querySelector("#panel-free-agency").hidden) {
      const target = pendingFreeAgent ? "#fa-confirm" : "#fa-title";
      document.querySelector(target).focus({ preventScroll: true });
    }
  }
}
document.querySelector("#fa-players").addEventListener("click", event => {
  const button = event.target.closest("[data-fa-id]");
  if (!button || button.disabled) return;
  pendingFreeAgent = freeAgencyState.available.find(player => player.id === button.dataset.faId);
  document.querySelector("#fa-error").hidden = true;
  renderFreeAgency();
  document.querySelector("#fa-confirm").focus({ preventScroll: true });
  document.querySelector("#fa-confirm").scrollIntoView({ block: "nearest", inline: "nearest" });
});
document.querySelector("#fa-confirm").addEventListener("click", () => {
  if (pendingFreeAgent) loadFreeAgency("sign", pendingFreeAgent.id);
});
document.querySelector("#fa-cancel").addEventListener("click", () => {
  if (!pendingFreeAgent || freeAgencyBusy) return;
  const id = pendingFreeAgent.id;
  pendingFreeAgent = null;
  document.querySelector("#fa-error").hidden = true;
  renderFreeAgency();
  [...document.querySelectorAll("[data-fa-id]")].find(button => button.dataset.faId === id)?.focus();
});
document.querySelector("#fa-pass").addEventListener("click", () => loadFreeAgency('pass'));
document.querySelector("#fa-finish").addEventListener("click", () => loadFreeAgency('finish'));
for (const id of ['fa-sort','fa-position','fa-cap-space']) document.querySelector(`#${id}`).addEventListener('change',renderFreeAgency);

function pendingOwnSigningDecisions(){
  return (rosterProfile?.roster??[]).filter(p=>p.renewal_offer||p.contract_offer).length;
}

for (const id of ['fa-age-min','fa-age-max']) document.querySelector(`#${id}`).addEventListener('input',renderFreeAgency);

function renderOwnSigning(){
  const available=activeLineupRules>=42&&ownSigningState&&!ownSigningState.complete;
  document.querySelector('#own-signing').hidden=!available;
  if(!available)return;
  const pending=pendingOwnSigningDecisions();
  document.querySelector('#own-signing-status').textContent=`Sign or release your expiring players and drafted rookies. ${pending} decisions remaining. Active contracts continue automatically. Finish this stage before opening free agency.`;
  document.querySelector('#own-signing-finish').disabled=freeAgencyBusy||cutBusy||campBusy||pending>0;
}
async function loadOwnPlayers(kind=null){
  if(cutBusy||freeAgencyBusy||campBusy||careerEnded()||ownSigningState?.complete)return;
  if(kind==='finish'&&(!ownSigningState||pendingOwnSigningDecisions()))return;
  freeAgencyBusy=true;updateOffseasonActions();renderOwnSigning();
  try{
    const own=kind?[...activeOwnActions,{kind,player_id:''}]:activeOwnActions;
    const data=await careerRequest('own_players',{manual_picks:activeDraftChoices,own_actions:own});
    if(data.team?.id!==activeTeamId||data.run_seed!==activeRunSeed||data.season!==activeSeason||!data.own_players)throw new Error('Own-player signing could not be loaded.');
    applyDraft(data);saveProgress();activateView(data.own_players.complete?'free-agency':'roster',{focus:true});
  }catch(error){showError(error.message);}
  finally{freeAgencyBusy=false;renderFreeAgency();updateOffseasonActions();renderOwnSigning();renderCuts();}
}
document.querySelector('#own-signing-finish').addEventListener('click',()=>loadOwnPlayers('finish'));

function renderTrading() {
  // Retain recorded trade state for legacy save replay; no trading stage is exposed.
  document.querySelector('#view-trades').hidden=true;
  document.querySelector('#panel-trades').hidden=true;
  if(document.querySelector('#view-trades').getAttribute('aria-selected')==='true') activateView('roster');
}
async function finishLegacyTrading() {
  // Close the saved trading stage without accepting any new offers.
  if(freeAgencyBusy||tradeBusy||campBusy||cutBusy||advancingSeason||!tradingState||tradingState.complete)return false;
  tradeBusy=true;campBusy=true;document.querySelector('#change-team-button').disabled=true;
  renderTrading();updateOffseasonActions();
  try {
    const data=await careerRequest('trades',{manual_picks:activeDraftChoices,dropped:[],trade_actions:[...activeTradeActions,{kind:'finish',other_team:'',give_id:'',receive_id:''}]});
    if(data.team?.id!==activeTeamId||data.run_seed!==activeRunSeed||data.season!==activeSeason||!data.trading?.complete)throw new Error('The season could not be started. Please try again.');
    applyDraft(data);saveProgress();return true;
  } catch(error) {showError(error.message);return false;}
  finally {tradeBusy=false;campBusy=false;document.querySelector('#change-team-button').disabled=false;renderTrading();updateOffseasonActions();renderCuts();}
}
loadTeams();
