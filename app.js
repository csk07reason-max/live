const { createClient } = supabase;
const sb = createClient(window.CRICKET_CONFIG.SUPABASE_URL, window.CRICKET_CONFIG.SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
let currentUser = null, teams = [], players = [], matches = [], activeMatch = null, activeInnings = null, deliveries = [], realtimeChannel = null;
const toast = msg => { const el=$('toast'); el.textContent=msg; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2600); };
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img = (url, fallback='') => url || fallback;
function tab(name){document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.tab-panel').forEach(p=>p.classList.toggle('hidden',p.id!=='tab-'+name));}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.goto)));
$('newMatchShortcut').onclick=()=>tab('matches');

async function init(){
  $('connection').textContent='Checking connection…';
  const {data:{session}}=await sb.auth.getSession();
  $('connection').textContent='Supabase connected';
  if(session){currentUser=session.user;await enterApp();}
  sb.auth.onAuthStateChange(async (_event,session)=>{if(session){currentUser=session.user;await enterApp();}else{currentUser=null;$('appView').classList.add('hidden');$('loginView').classList.remove('hidden');$('logoutBtn').classList.add('hidden');}});
}
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();$('loginMessage').textContent='Signing in…';
 const {error}=await sb.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPassword').value});
 $('loginMessage').textContent=error?error.message:'';
 if(error)return;
});
$('logoutBtn').onclick=()=>sb.auth.signOut();

async function enterApp(){
 $('loginView').classList.add('hidden');$('appView').classList.remove('hidden');$('logoutBtn').classList.remove('hidden');
 const {data:profile,error}=await sb.from('profiles').select('*').eq('id',currentUser.id).maybeSingle();
 if(error){toast('Profile read failed: '+error.message);return;}
 if(!profile || profile.role!=='admin'){await sb.auth.signOut();$('loginMessage').textContent='This account is not an admin. Set profiles.role = admin in Supabase.';return;}
 await loadAll();
}
async function loadAll(){
 const [t,p,m]=await Promise.all([
  sb.from('teams').select('*').order('name'),
  sb.from('players').select('*').order('full_name'),
  sb.from('matches').select('*,team_a:teams!matches_team_a_id_fkey(*),team_b:teams!matches_team_b_id_fkey(*)').order('created_at',{ascending:false})
 ]);
 if(t.error||p.error||m.error){toast((t.error||p.error||m.error).message);return;}
 teams=t.data||[];players=p.data||[];matches=m.data||[];
 renderTeams();renderPlayers();renderMatches();renderStats();fillTeamSelects();
}
function renderStats(){
 $('statMatches').textContent=matches.length;$('statTeams').textContent=teams.length;$('statPlayers').textContent=players.length;$('statLive').textContent=matches.filter(m=>m.status==='live').length;
}
function renderTeams(){
 $('teamsList').innerHTML=teams.length?teams.map(t=>`<div class="entity-card"><img src="${esc(img(t.logo_url))}" onerror="this.style.visibility='hidden'"><div><b>${esc(t.name)} (${esc(t.short_name)})</b><small>${esc(t.country||'')}</small></div></div>`).join(''):'<div class="empty-state">No teams added yet.</div>';
}
function renderPlayers(){
 $('playersList').innerHTML=players.length?players.map(p=>`<div class="entity-card"><img src="${esc(img(p.photo_url))}" onerror="this.style.visibility='hidden'"><div><b>${esc(p.full_name)}</b><small>${esc(p.playing_role||'Player')} • ${esc(p.country||'')}</small></div></div>`).join(''):'<div class="empty-state">No players added yet.</div>';
}
function matchCard(m){
 return `<article class="match-card"><div class="match-meta"><span class="badge ${m.status==='live'?'live':''}">${esc(m.status)}</span><b>${esc(m.title)}</b><small>${esc(m.team_a?.short_name||'TBD')} vs ${esc(m.team_b?.short_name||'TBD')} • ${esc(m.venue||'Venue not set')}</small></div><div class="match-actions"><button class="btn btn-secondary" data-score-match="${m.id}">Scoring console</button><button class="btn btn-ghost" data-copy-match="${m.id}">Overlay URL</button></div></article>`;
}
function renderMatches(){
 const html=matches.length?matches.map(matchCard).join(''):'<div class="empty-state">No matches created yet.</div>';
 $('matchesList').innerHTML=html;$('recentMatches').innerHTML=html;
 document.querySelectorAll('[data-score-match]').forEach(b=>b.onclick=()=>openScoring(b.dataset.scoreMatch));
 document.querySelectorAll('[data-copy-match]').forEach(b=>b.onclick=()=>copyOverlay(b.dataset.copyMatch));
}
function fillTeamSelects(){
 const opts='<option value="">Select team</option>'+teams.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('');
 $('matchTeamA').innerHTML=opts;$('matchTeamB').innerHTML=opts;
}
$('teamForm').onsubmit=async e=>{
 e.preventDefault();const {error}=await sb.from('teams').insert({name:$('teamName').value.trim(),short_name:$('teamShort').value.trim().toUpperCase(),logo_url:$('teamLogo').value.trim()||null,country:$('teamCountry').value.trim()||null});
 if(error){toast(error.message);return;}e.target.reset();toast('Team added');await loadAll();
};
$('playerForm').onsubmit=async e=>{
 e.preventDefault();const {error}=await sb.from('players').insert({full_name:$('playerName').value.trim(),photo_url:$('playerPhoto').value.trim()||null,country:$('playerCountry').value.trim()||null,playing_role:$('playerRole').value||null,batting_style:$('battingStyle').value.trim()||null,bowling_style:$('bowlingStyle').value.trim()||null});
 if(error){toast(error.message);return;}e.target.reset();toast('Player added');await loadAll();
};
$('matchForm').onsubmit=async e=>{
 e.preventDefault();const a=$('matchTeamA').value,b=$('matchTeamB').value;if(a===b){toast('Choose two different teams');return;}
 const payload={title:$('matchTitle').value.trim(),team_a_id:a,team_b_id:b,venue:$('matchVenue').value.trim()||null,match_date:$('matchDate').value?new Date($('matchDate').value).toISOString():null,overs_limit:Number($('matchOvers').value)||20};
 const {error}=await sb.from('matches').insert(payload);if(error){toast(error.message);return;}e.target.reset();$('matchOvers').value=20;toast('Match created');await loadAll();
};
function playerOptions(teamId,selected=''){
 const ids=activeMatch?players.filter(p=>true):players;
 return '<option value="">Select player</option>'+ids.map(p=>`<option value="${p.id}" ${p.id===selected?'selected':''}>${esc(p.full_name)}</option>`).join('');
}
async function openScoring(matchId){
 activeMatch=matches.find(m=>m.id===matchId);if(!activeMatch)return;
 $('scoringPanel').classList.remove('hidden');$('scoringTitle').textContent=activeMatch.title;
 const {data:innings,error}=await sb.from('innings').select('*').eq('match_id',matchId).order('innings_number');
 if(error){toast(error.message);return;}
 activeInnings=innings?.filter(i=>i.status==='live').slice(-1)[0]||innings?.slice(-1)[0]||null;
 if(activeInnings)await loadDeliveries();
 else{deliveries=[];$('scoreSummary').innerHTML='<b>No innings started</b><small>Choose the batting and bowling teams by creating the first innings.</small>';}
 const teamPlayers=await sb.from('match_players').select('*,player:players(*)').eq('match_id',matchId);
 const roster=(teamPlayers.data||[]).map(x=>x.player).filter(Boolean);
 const rosterPlayers=roster.length?roster:players;
 ['strikerSelect','nonStrikerSelect','bowlerSelect','dismissedSelect'].forEach(id=>$(id).innerHTML='<option value="">Select player</option>'+rosterPlayers.map(p=>`<option value="${p.id}">${esc(p.full_name)}</option>`).join(''));
 if(activeInnings){$('strikerSelect').value=activeInnings.striker_id||'';$('nonStrikerSelect').value=activeInnings.non_striker_id||'';$('bowlerSelect').value=activeInnings.bowler_id||'';}
 renderScoring();
 if(realtimeChannel)sb.removeChannel(realtimeChannel);
 realtimeChannel=sb.channel('admin-match-'+matchId).on('postgres_changes',{event:'*',schema:'public',table:'deliveries'},async payload=>{if(activeInnings&&payload.new?.innings_id===activeInnings.id){await loadDeliveries();}}).subscribe();
}
$('closeScoring').onclick=()=>{$('scoringPanel').classList.add('hidden');if(realtimeChannel)sb.removeChannel(realtimeChannel);};
$('startInningsBtn').onclick=async()=>{
 if(!activeMatch)return;
 const {data:existing}=await sb.from('innings').select('*').eq('match_id',activeMatch.id).order('innings_number');
 const n=(existing?.length||0)+1;if(n>2){toast('This match already has two innings');return;}
 const batting= n===1?activeMatch.team_a_id:activeMatch.team_b_id;
 const bowling=n===1?activeMatch.team_b_id:activeMatch.team_a_id;
 const {data,error}=await sb.from('innings').insert({match_id:activeMatch.id,innings_number:n,batting_team_id:batting,bowling_team_id:bowling,target_runs:n===2?null:null}).select().single();
 if(error){toast(error.message);return;}
 activeInnings=data;await sb.from('matches').update({status:'live'}).eq('id',activeMatch.id);await loadAll();await openScoring(activeMatch.id);toast('Innings started');
};
$('savePlayers').onclick=async()=>{
 if(!activeInnings){toast('Start an innings first');return;}
 const update={striker_id:$('strikerSelect').value||null,non_striker_id:$('nonStrikerSelect').value||null,bowler_id:$('bowlerSelect').value||null};
 const {error}=await sb.from('innings').update(update).eq('id',activeInnings.id);
 if(error){toast('Run the innings player-columns SQL from README: '+error.message);return;}
 activeInnings={...activeInnings,...update};
 localStorage.setItem('clp_players_'+activeInnings.id,JSON.stringify({striker:update.striker_id,non_striker:update.non_striker_id,bowler:update.bowler_id}));
 toast('Player selection saved');
};
function selectedPlayers(){return JSON.parse(localStorage.getItem('clp_players_'+activeInnings?.id)||'{}');}
function compute(){
 let runs=0,wickets=0,legal=0,batRuns=0,extras=0;
 deliveries.forEach(d=>{runs+=Number(d.batter_runs||0)+Number(d.extra_runs||0);batRuns+=Number(d.batter_runs||0);extras+=Number(d.extra_runs||0);if(d.is_wicket)wickets++;if(!['wide','no_ball'].includes(d.extra_type))legal++;});
 return {runs,wickets,legal,batRuns,extras,overs:`${Math.floor(legal/6)}.${legal%6}`,crr:legal?(runs/(legal/6)).toFixed(2):'0.00'};
}
function renderScoring(){
 if(!activeInnings)return;
 const s=compute();$('scoreSummary').innerHTML=`<div><strong>${s.runs}/${s.wickets}</strong><small>${esc(activeMatch.title)} • Innings ${activeInnings.innings_number}</small></div><div><strong>${s.overs}</strong><small>OVERS • CRR ${s.crr}</small></div>`;
 $('ballHistory').innerHTML=deliveries.slice(-24).reverse().map(d=>{let label=d.is_wicket?'W':d.extra_type==='wide'?'Wd':d.extra_type==='no_ball'?'Nb':d.extra_type==='bye'?'B':d.extra_type==='leg_bye'?'Lb':String(d.batter_runs);let cls=d.is_wicket?'wicket':(d.batter_runs===4||d.batter_runs===6)?'boundary':'';return `<span class="ball-chip ${cls}" title="Over ${d.over_number+1}.${d.ball_number}">${label}</span>`}).join('')||'<span class="muted">No deliveries yet</span>';
}
async function loadDeliveries(){
 const {data,error}=await sb.from('deliveries').select('*').eq('innings_id',activeInnings.id).order('delivery_number');
 if(error){toast(error.message);return;}deliveries=data||[];renderScoring();
}
async function addDelivery({batRuns=0,extraRuns=0,extraType='none',wicket=false,wicketType=null, dismissed=null}={}){
 if(!activeInnings){toast('Start an innings first');return;}
 const sel=selectedPlayers();
 const striker=activeInnings.striker_id||sel.striker||$('strikerSelect').value,nonStriker=activeInnings.non_striker_id||sel.non_striker||$('nonStrikerSelect').value,bowler=activeInnings.bowler_id||sel.bowler||$('bowlerSelect').value;
 if(!striker||!nonStriker||!bowler){toast('Select striker, non-striker and bowler, then save selection');return;}
 const legalBefore=deliveries.filter(d=>!['wide','no_ball'].includes(d.extra_type)).length;
 const row={innings_id:activeInnings.id,delivery_number:deliveries.length+1,over_number:Math.floor(legalBefore/6),ball_number:(legalBefore%6)+1,striker_id:striker,non_striker_id:nonStriker,bowler_id:bowler,batter_runs:batRuns,extra_runs:extraRuns,extra_type:extraType,is_wicket:wicket,wicket_type:wicketType,dismissed_player_id:dismissed};
 const {error}=await sb.from('deliveries').insert(row);if(error){toast(error.message);return;}
 await loadDeliveries();
 let totalRuns=batRuns+extraRuns;
 let nextStriker=striker,nextNon=nonStriker;
 if(totalRuns%2===1)[nextStriker,nextNon]=[nextNon,nextStriker];
 const legalAfter=legalBefore+(['wide','no_ball'].includes(extraType)?0:1);
 if(legalAfter>0&&legalAfter%6===0)[nextStriker,nextNon]=[nextNon,nextStriker];
 if(wicket && dismissed===nextStriker)nextStriker='';
 if(wicket && dismissed===nextNon)nextNon='';
 const newSel={striker:nextStriker,non_striker:nextNon,bowler};
 localStorage.setItem('clp_players_'+activeInnings.id,JSON.stringify(newSel));
 const {error:selectionError}=await sb.from('innings').update({striker_id:nextStriker||null,non_striker_id:nextNon||null,bowler_id:bowler||null}).eq('id',activeInnings.id);
 if(!selectionError)activeInnings={...activeInnings,striker_id:nextStriker||null,non_striker_id:nextNon||null,bowler_id:bowler||null};
 $('strikerSelect').value=nextStriker;$('nonStrikerSelect').value=nextNon;
 const s=compute();if(s.legal%6===0&&s.legal>0)toast('Over complete • Select the next bowler if required');else if(wicket)toast('Wicket recorded');else toast('Score updated');
 await refreshStats();
}
async function refreshStats(){
 if(!activeInnings)return;
 // Rebuild score tables from the authoritative delivery log.
 const bat={},bowl={};
 deliveries.forEach(d=>{
  const sid=d.striker_id,bid=d.bowler_id;
  bat[sid]??={runs:0,balls:0,fours:0,sixes:0,is_out:false};
  bat[sid].runs+=Number(d.batter_runs||0);
  if(d.extra_type!=='wide')bat[sid].balls++;
  if(d.batter_runs===4)bat[sid].fours++;if(d.batter_runs===6)bat[sid].sixes++;
  if(d.is_wicket&&d.dismissed_player_id) {bat[d.dismissed_player_id]??={runs:0,balls:0,fours:0,sixes:0,is_out:false};bat[d.dismissed_player_id].is_out=true;}
  bowl[bid]??={balls_bowled:0,runs_conceded:0,wickets:0,maidens:0};
  if(!['wide','no_ball'].includes(d.extra_type))bowl[bid].balls_bowled++;
  if(!['bye','leg_bye','penalty'].includes(d.extra_type))bowl[bid].runs_conceded+=Number(d.batter_runs||0)+Number(d.extra_runs||0);
  if(d.is_wicket&&!['run_out','retired_out'].includes(d.wicket_type))bowl[bid].wickets++;
 });
 for(const [player_id,v] of Object.entries(bat)){
  await sb.from('batting_stats').upsert({innings_id:activeInnings.id,player_id,...v},{onConflict:'innings_id,player_id'});
 }
 for(const [player_id,v] of Object.entries(bowl)){
  await sb.from('bowling_stats').upsert({innings_id:activeInnings.id,player_id,...v},{onConflict:'innings_id,player_id'});
 }
}
document.querySelectorAll('[data-score]').forEach(b=>b.onclick=()=>addDelivery({batRuns:Number(b.dataset.score)}));
document.querySelectorAll('[data-extra]').forEach(b=>b.onclick=()=>{const type=b.dataset.extra;const val=type==='wide'||type==='no_ball'?1:0;addDelivery({extraRuns:val,extraType:type});});
$('wicketBtn').onclick=()=>addDelivery({wicket:true,wicketType:$('wicketType').value,dismissed:$('dismissedSelect').value||$('strikerSelect').value});
$('completeMatchBtn').onclick=async()=>{
 if(!activeMatch)return;
 const {error}=await sb.from('matches').update({status:'completed'}).eq('id',activeMatch.id);
 if(error){toast(error.message);return;}toast('Match marked completed');await loadAll();
};
function copyOverlay(id){const url=new URL('overlay.html',location.href);url.searchParams.set('match',id);navigator.clipboard.writeText(url.href).then(()=>toast('Overlay URL copied')).catch(()=>prompt('Copy overlay URL',url.href));}
$('copyOverlay').onclick=()=>activeMatch&&copyOverlay(activeMatch.id);
init();
