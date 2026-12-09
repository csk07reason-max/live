const { createClient } = supabase;
const sb = createClient(window.CRICKET_CONFIG.SUPABASE_URL, window.CRICKET_CONFIG.SUPABASE_ANON_KEY);
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),matchId=params.get('match');
let match=null,innings=null,deliveries=[],players={},teams={};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function load(){
 if(!matchId){$('overlayError').classList.remove('hidden');return;}
 const {data:m,error}=await sb.from('matches').select('*,team_a:teams!matches_team_a_id_fkey(*),team_b:teams!matches_team_b_id_fkey(*)').eq('id',matchId).maybeSingle();
 if(error||!m){$('overlayError').classList.remove('hidden');return;}match=m;
 teams[match.team_a_id]=match.team_a;teams[match.team_b_id]=match.team_b;
 const {data:p}=await sb.from('players').select('*');(p||[]).forEach(x=>players[x.id]=x);
 await refresh();
 sb.channel('overlay-'+matchId)
 .on('postgres_changes',{event:'*',schema:'public',table:'deliveries'},async payload=>{if(innings&&payload.new?.innings_id===innings.id){await refresh(true);}})
 .on('postgres_changes',{event:'*',schema:'public',table:'matches',filter:'id=eq.'+matchId},async()=>{await refresh();})
 .on('postgres_changes',{event:'*',schema:'public',table:'innings',filter:'match_id=eq.'+matchId},async()=>{await refresh();})
 .subscribe();
}
async function refresh(animate=false){
 const {data:ins}=await sb.from('innings').select('*').eq('match_id',matchId).order('innings_number');
 innings=(ins||[]).filter(x=>x.status==='live').slice(-1)[0]||(ins||[]).slice(-1)[0]||null;
 if(!innings){draw(null);return;}
 const {data:d}=await sb.from('deliveries').select('*').eq('innings_id',innings.id).order('delivery_number');
 deliveries=d||[];draw(animate);
}
function stats(){
 let runs=0,wkts=0,legal=0;
 deliveries.forEach(d=>{runs+=Number(d.batter_runs||0)+Number(d.extra_runs||0);if(d.is_wicket)wkts++;if(!['wide','no_ball'].includes(d.extra_type))legal++;});
 return {runs,wkts,legal,overs:`${Math.floor(legal/6)}.${legal%6}`,crr:legal?(runs/(legal/6)).toFixed(2):'0.00'};
}
function playerBat(id){
 let runs=0,balls=0;
 deliveries.filter(d=>d.striker_id===id).forEach(d=>{runs+=Number(d.batter_runs||0);if(d.extra_type!=='wide')balls++;});
 return `${runs} (${balls})`;
}
function bowlerStats(id){
 let balls=0,runs=0,wickets=0;
 deliveries.filter(d=>d.bowler_id===id).forEach(d=>{if(!['wide','no_ball'].includes(d.extra_type))balls++;if(!['bye','leg_bye','penalty'].includes(d.extra_type))runs+=Number(d.batter_runs||0)+Number(d.extra_runs||0);if(d.is_wicket&&!['run_out','retired_out'].includes(d.wicket_type))wickets++;});
 return `${wickets}/${runs} • ${Math.floor(balls/6)}.${balls%6}`;
}
function draw(animate=false){
 $('ovTeamA').textContent=match.team_a?.short_name||'TEAM A';$('ovTeamB').textContent=match.team_b?.short_name||'TEAM B';
 $('ovLogoA').src=match.team_a?.logo_url||'';$('ovLogoB').src=match.team_b?.logo_url||'';
 const s=stats();
 const first=(innings?.innings_number===1);
 const teamAIsBat=innings?.batting_team_id===match.team_a_id;
 const batting=innings?teams[innings.batting_team_id]:null;
 const bowling=innings?teams[innings.bowling_team_id]:null;
 $('ovScoreA').textContent=innings?(teamAIsBat?`${s.runs}/${s.wkts}`:'Yet to bat'):'0/0';
 $('ovScoreB').textContent=innings?(!teamAIsBat?`${s.runs}/${s.wkts}`:'Yet to bat'):'Yet to bat';
 $('ovInnings').textContent=innings?`${innings.innings_number}${innings.innings_number===1?'ST':'ND'} INNINGS`:'MATCH CENTRE';
 $('ovOvers').textContent=`${s.overs} OV`;$('ovCRR').textContent=`CRR ${s.crr}`;
 const last=deliveries.slice(-6).map(d=>d.is_wicket?'W':d.extra_type==='wide'?'Wd':d.extra_type==='no_ball'?'Nb':d.extra_type==='bye'?'B':d.extra_type==='leg_bye'?'Lb':String(d.batter_runs)).join('  ');
 $('ovLastBalls').textContent=last||'—';
 const selection=JSON.parse(localStorage.getItem('clp_players_'+innings?.id)||'{}');
 const striker=innings?.striker_id||selection.striker||deliveries.slice(-1)[0]?.striker_id,non=innings?.non_striker_id||selection.non_striker||deliveries.slice(-1)[0]?.non_striker_id,bowler=innings?.bowler_id||selection.bowler||deliveries.slice(-1)[0]?.bowler_id;
 $('ovStriker').textContent=players[striker]?.full_name||'Striker';$('ovStrikerStats').textContent=playerBat(striker);
 $('ovNonStriker').textContent=players[non]?.full_name||'Non-striker';$('ovNonStrikerStats').textContent=playerBat(non);
 $('ovBowler').textContent=players[bowler]?.full_name||'Bowler';$('ovBowlerStats').textContent=bowlerStats(bowler);
 if(animate&&deliveries.length){const d=deliveries[deliveries.length-1];let msg=d.is_wicket?'WICKET':d.batter_runs===6?'SIX':d.batter_runs===4?'FOUR':'';if(msg){const el=$('eventBanner');el.textContent=msg;el.className='event-banner '+(d.is_wicket?'wicket':'');setTimeout(()=>el.classList.add('hidden'),2400);}}
}
load();
