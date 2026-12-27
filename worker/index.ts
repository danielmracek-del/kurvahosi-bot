interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
interface D1Database { prepare(query: string): D1PreparedStatement }
interface Env { DB: D1Database; DISCORD_TOKEN: string; DISCORD_PUBLIC_KEY: string; DISCORD_APPLICATION_ID: string }
interface ExecutionContext { waitUntil(promise: Promise<unknown>): void }
type Draft = {
  guildId: string; userId: string; firstName: string; secondName: string; about: string;
  classes: string[]; professions: string[]; mainSpecs: Record<string, string>; offSpecs: Record<string, string>;
  mainSpecIndex: number; raidWednesday: boolean; raidSunday: boolean; raidPreparation: boolean; updatedAt: number;
};
type Interaction = {
  id: string; application_id: string; token: string; type: number; guild_id?: string;
  member?: { user: { id: string }; permissions?: string }; user?: { id: string };
  data?: { name?: string; custom_id?: string; component_type?: number; values?: string[]; options?: Array<{ name: string; value?: string; type: number }>;
    components?: Array<{ component?: { custom_id: string; value?: string; values?: string[] }; components?: Array<{ custom_id: string; value?: string; values?: string[] }> }> };
};
const API = "https://discord.com/api/v10";
const classes = ["Warrior", "Paladin", "Hunter", "Rogue", "Priest", "Shaman", "Mage", "Warlock", "Druid"];
const classSlugs: Record<string, string> = { Warrior:"warrior", Paladin:"paladin", Hunter:"hunter", Rogue:"rogue", Priest:"priest", Shaman:"shaman", Mage:"mage", Warlock:"warlock", Druid:"druid" };
const classEmoji: Record<string, string> = { Warrior:"⚔️", Paladin:"🛡️", Hunter:"🏹", Rogue:"🗡️", Priest:"✨", Shaman:"⚡", Mage:"🔮", Warlock:"😈", Druid:"🌿" };
const professions = ["Alchemy", "Blacksmithing", "Enchanting", "Engineering", "Herbalism", "Leatherworking", "Mining", "Skinning", "Tailoring"];
const professionSlugs: Record<string, string> = Object.fromEntries(professions.map((x) => [x, x.toLowerCase()]));
const professionEmoji: Record<string, string> = { Alchemy:"🧪", Blacksmithing:"⚒️", Enchanting:"✨", Engineering:"⚙️", Herbalism:"🌱", Leatherworking:"🧵", Mining:"⛏️", Skinning:"🐾", Tailoring:"🪡" };
const specs: Record<string, string[]> = {
  Warrior:["Arms","Fury","Protection"], Paladin:["Holy","Protection","Retribution"], Hunter:["Beast Mastery","Marksmanship","Survival"],
  Rogue:["Assassination","Combat","Subtlety"], Priest:["Discipline","Holy","Shadow"], Shaman:["Elemental","Enhancement","Restoration"],
  Mage:["Arcane","Fire","Frost"], Warlock:["Affliction","Demonology","Destruction"], Druid:["Balance","Feral Combat","Restoration"],
};
const ephemeral = 64;
const reply = (data: Record<string, unknown>, type = 4) => Response.json({ type, data });
const message = (content: string, extra: Record<string, unknown> = {}) => ({ content, flags: ephemeral, ...extra });
const row = (...components: unknown[]) => ({ type: 1, components });
const button = (custom_id: string, label: string, style = 2) => ({ type: 2, custom_id, label, style });
const embed = (title: string, description: string, fields?: Array<Record<string, unknown>>) => ({ title, description, color: 0x5865f2, ...(fields ? { fields } : {}) });
const textInput = (custom_id: string, placeholder: string, required: boolean, max_length: number, style = 1, value?: string) => ({ type: 4, custom_id, style, placeholder, required, max_length, ...(value ? { value } : {}) });
const select = (custom_id: string, placeholder: string, options: Array<Record<string, unknown>>, min_values = 1, max_values = 1) => ({ type: 3, custom_id, placeholder, min_values, max_values, options });
function modal(draft?: Draft) {
  const day = draft?.raidWednesday && draft.raidSunday ? "both" : draft?.raidWednesday ? "wednesday" : draft?.raidSunday ? "sunday" : "neither";
  return { custom_id: "profile:character", title: "Kurvahosi onboarding", components: [
    { type: 18, label: "Nick postavy · First name", component: textInput("firstName", "Např. Fat", true, 16, 1, draft?.firstName) },
    { type: 18, label: "Nick postavy · Last name", component: textInput("secondName", "Druhá část jména", true, 16, 1, draft?.secondName) },
    { type: 18, label: "Raid time 20:00–23:00 · vyhovují ti dny?", component: select("raidAvailability", "Vyber dostupné dny", [
      {label:"Středa i neděle",value:"both",default:day==="both"},{label:"Jen středa",value:"wednesday",default:day==="wednesday"},{label:"Jen neděle",value:"sunday",default:day==="sunday"},{label:"Ani jeden den",value:"neither",default:day==="neither"},
    ]) },
    { type: 18, label: "Jsi schopný přijít na raid připravený?", description: "Consumky, enchanty atd.", component: select("raidPreparation", "Vyber ANO nebo NE", [{label:"ANO",value:"yes",default:draft?.raidPreparation ?? true},{label:"NE",value:"no",default:draft ? !draft.raidPreparation : false}]) },
    { type: 18, label: "Něco o sobě (nepovinné)", component: textInput("about", "Napiš něco o sobě", false, 400, 2, draft?.about) },
  ] };
}
function slugTarget(kind: "class" | "profession", value: string) { return `${kind}:${(kind === "class" ? classSlugs[value] : professionSlugs[value]) ?? value.toLowerCase()}`; }
async function emojiFor(env: Env, guildId: string, target: string, fallback: string) {
  const found = await env.DB.prepare("SELECT emoji FROM icon_mappings WHERE guild_id=? AND target=?").bind(guildId,target).first<{emoji:string}>();
  const emoji = found?.emoji ?? fallback;
  const custom = emoji.match(/^<(a?):([\w]+):(\d+)>$/);
  return custom ? {name:custom[2],id:custom[3],animated:custom[1] === "a"} : {name:emoji};
}
async function emojiText(env: Env,guildId:string,target:string,fallback:string){
  return (await env.DB.prepare("SELECT emoji FROM icon_mappings WHERE guild_id=? AND target=?").bind(guildId,target).first<{emoji:string}>())?.emoji??fallback;
}
async function choicePanel(env: Env, draft: Draft) {
  const classOptions = await Promise.all(classes.map(async (name) => ({ label:name,value:name,default:draft.classes.includes(name),emoji:await emojiFor(env,draft.guildId,slugTarget("class",name),classEmoji[name]) })));
  const profOptions = await Promise.all(professions.map(async (name) => ({ label:name,value:name,default:draft.professions.includes(name),emoji:await emojiFor(env,draft.guildId,slugTarget("profession",name),professionEmoji[name]) })));
  return { content:"", embeds:[embed("Krok 2 · Classy a profese","Vyber jednu nebo více class a přesně dvě hlavní profese.")], components:[
    row(select("profile:wizard:classes","Vyber jednu nebo více class",classOptions,1,classes.length)),
    row(select("profile:wizard:professions","Vyber přesně dvě hlavní profese",profOptions,2,2)),
    row(button("profile:wizard:choices:next","Pokračovat na specializace →",1)),
  ] };
}
function specPanel(draft: Draft) {
  const name = draft.classes[draft.mainSpecIndex]; const options = specs[name] ?? [];
  return { content:"", embeds:[embed(`Krok 3 · ${name} specializace`,`Classa ${draft.mainSpecIndex+1} z ${draft.classes.length}. Main spec je povinná, off spec je volitelná.`)], components:[
    row(select("profile:wizard:mainSpec","Vyber povinnou main spec",options.map((x)=>({label:x,value:x,default:draft.mainSpecs[name]===x})))),
    row(select("profile:wizard:offSpec","Off spec je nepovinná",[{label:"Bez off spec",value:"none",default:!draft.offSpecs[name]},...options.filter((x)=>x!==draft.mainSpecs[name]).map((x)=>({label:x,value:x,default:draft.offSpecs[name]===x}))],0,1)),
    row(button("profile:wizard:spec:back","← Zpět"),button("profile:wizard:spec:next",draft.mainSpecIndex+1<draft.classes.length?"Další classa →":"Zkontrolovat profil →",1)),
  ] };
}
async function reviewPanel(env: Env, draft: Draft) {
  const classText = await Promise.all(draft.classes.map(async (x)=>`${await emojiText(env,draft.guildId,slugTarget("class",x),classEmoji[x])} ${x}`));
  const profText = await Promise.all(draft.professions.map(async (x)=>`${await emojiText(env,draft.guildId,slugTarget("profession",x),professionEmoji[x])} ${x}`));
  const specText = draft.classes.map((x) => "**" + x + ":** " + (draft.mainSpecs[x] ?? "missing") + (draft.offSpecs[x] ? " (off: " + draft.offSpecs[x] + ")" : "")).join("\n");
  return { content:"", embeds:[{...embed("Zkontroluj svůj hráčský profil","",[
    {name:"WoW: Forever · jméno postavy",value:[draft.firstName,draft.secondName].filter(Boolean).join(" ")||"—",inline:true},
    {name:"Tvoje classy",value:classText.join(", ")||"Neuvedeno",inline:true},{name:"Main / off spec",value:specText||"Neuvedeno"},
    {name:"Hlavní profese",value:profText.join(", ")||"Neuvedeno"},
    {name:"Raidy",value:`Středa: ${draft.raidWednesday?"ANO":"NE"} · Neděle: ${draft.raidSunday?"ANO":"NE"}\nRaid připravený: ${draft.raidPreparation?"ANO":"NE"}`},
    {name:"O mně",value:draft.about.trim()||"Neuvedeno"},
  ]),color:0x57f287}],components:[row(button("profile:review:edit","Upravit úvod"),button("profile:wizard:review:back","← Specializace"),button("profile:confirm","Potvrdit profil",3))] };
}
function memberId(i: Interaction) { return i.member?.user.id ?? i.user?.id ?? ""; }
async function readDraft(env: Env,guildId: string,userId: string): Promise<Draft|null> {
  const found=await env.DB.prepare("SELECT draft_json, updated_at FROM drafts WHERE guild_id=? AND user_id=?").bind(guildId,userId).first<{draft_json:string;updated_at:number}>();
  if(!found || Date.now()-found.updated_at>30*60*1000){ if(found) await env.DB.prepare("DELETE FROM drafts WHERE guild_id=? AND user_id=?").bind(guildId,userId).run(); return null; }
  try{return JSON.parse(found.draft_json) as Draft;}catch{return null;}
}
async function writeDraft(env:Env,draft:Draft){draft.updatedAt=Date.now();await env.DB.prepare("INSERT INTO drafts(guild_id,user_id,draft_json,updated_at) VALUES(?,?,?,?) ON CONFLICT(guild_id,user_id) DO UPDATE SET draft_json=excluded.draft_json,updated_at=excluded.updated_at").bind(draft.guildId,draft.userId,JSON.stringify(draft),draft.updatedAt).run();}
async function startDraft(env:Env,guildId:string,userId:string):Promise<Draft>{
  const profile=await env.DB.prepare("SELECT * FROM profiles WHERE guild_id=? AND user_id=?").bind(guildId,userId).first<Record<string,unknown>>();
  const draft:Draft={guildId,userId,firstName:String(profile?.first_name??""),secondName:String(profile?.second_name??""),about:String(profile?.about??""),classes:parseJson(profile?.classes_json,[]),professions:parseJson(profile?.professions_json,[]),mainSpecs:parseJson(profile?.main_specs_json,{}),offSpecs:parseJson(profile?.off_specs_json,{}),mainSpecIndex:0,raidWednesday:profile?.raid_wednesday===1,raidSunday:profile?.raid_sunday===1,raidPreparation:profile?.raid_preparation===1,updatedAt:Date.now()};
  await writeDraft(env,draft); return draft;
}
function parseJson<T>(value:unknown,fallback:T):T{try{return typeof value==="string"?JSON.parse(value) as T:fallback;}catch{return fallback;}}
function field(i:Interaction,id:string):string|undefined{for(const r of i.data?.components??[]){for(const c of r.components??[]){if(c.custom_id===id)return c.value??c.values?.[0];}if(r.component?.custom_id===id)return r.component.value??r.component.values?.[0];}return undefined;}
function values(i:Interaction):string[]{return i.data?.values??[];}
async function discord(env:Env,path:string,init:RequestInit={}){const response=await fetch(`${API}${path}`,{...init,headers:{Authorization:`Bot ${env.DISCORD_TOKEN}`,"Content-Type":"application/json",...(init.headers??{})}});if(!response.ok){const text=await response.text();throw new Error(`Discord API ${response.status}: ${text.slice(0,500)}`);}return response.status===204?null:response.json();}
function canManageRoles(i:Interaction){try{return (BigInt(i.member?.permissions??"0") & (1n<<28n))!==0n;}catch{return false;}}
async function editOriginal(env:Env,i:Interaction,data:Record<string,unknown>){await fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});}
async function roleMapping(env:Env,guildId:string,target:string){return (await env.DB.prepare("SELECT role_id FROM role_mappings WHERE guild_id=? AND target=?").bind(guildId,target).first<{role_id:string}>())?.role_id;}
async function applyRoles(env:Env,draft:Draft){
  const guildId=draft.guildId;const allRoles=await discord(env,`/guilds/${guildId}/roles`) as Array<{id:string;name:string}>;
  const targets=[{target:"onboarding:trial",name:"Trial",selected:true},...classes.map((name)=>({target:slugTarget("class",name),name,selected:draft.classes.includes(name)})),...professions.map((name)=>({target:slugTarget("profession",name),name,selected:draft.professions.includes(name)}))];
  const current=await discord(env,`/guilds/${guildId}/members/${draft.userId}`) as {roles:string[]};let changed=0,failed=0;const missing:string[]=[];
  for(const item of targets){const mapped=await roleMapping(env,guildId,item.target);const role=allRoles.find((r)=>r.id===mapped)??allRoles.find((r)=>r.name.toLowerCase()===item.name.toLowerCase());if(!role){if(item.selected)missing.push(item.name);continue;}const has=current.roles.includes(role.id);if(has===item.selected)continue;try{await discord(env,`/guilds/${guildId}/members/${draft.userId}/roles/${role.id}`,{method:item.selected?"PUT":"DELETE"});changed++;}catch{failed++;}}
  return{changed,failed,missing};
}
function csvCell(value:unknown){let text=String(value??"");if(/^[=+@\-\t\r]/.test(text))text="'"+text;return `"${text.replaceAll('"','""')}"`;}
async function exportCsv(env:Env,guildId:string){const {results}=await env.DB.prepare("SELECT * FROM profiles WHERE guild_id=? ORDER BY character COLLATE NOCASE").bind(guildId).all<Record<string,unknown>>();const header=["Discord user ID","WoW jméno","Classy","Main spec","Off spec","Hlavní profese","Raid středa","Raid neděle","Raid připravenost","O mně","Aktualizováno"];
  const lines=[header,...results.map((r)=>[r.user_id,r.character,JSON.stringify(parseJson(r.classes_json,[])),JSON.stringify(parseJson(r.main_specs_json,{})),JSON.stringify(parseJson(r.off_specs_json,{})),JSON.stringify(parseJson(r.professions_json,[])),r.raid_wednesday?"ANO":"NE",r.raid_sunday?"ANO":"NE",r.raid_preparation?"ANO":"NE",r.about,r.updated_at])].map((line)=>line.map(csvCell).join(",")).join("\r\n");return{csv:`\uFEFF${lines}`,count:results.length};}
async function handle(i:Interaction,env:Env,ctx:ExecutionContext):Promise<Response>{
  if(i.type===1)return Response.json({type:1});
  const guildId=i.guild_id;const userId=memberId(i);const name=i.data?.name;const custom=i.data?.custom_id??"";
  if(i.type===2&&name){
    if(name==="onboarding"||name==="profil"){if(!guildId)return reply(message("Spusť onboarding na serveru."));const draft=await startDraft(env,guildId,userId);return reply({custom_id:"profile:character",title:"Kurvahosi onboarding",components:modal(draft).components},9);}
    if(name==="postonboarding"){
      if(!guildId||!canManageRoles(i))return reply(message("Tento příkaz mohou použít jen správci rolí na serveru."));const channelId=String(i.data?.options?.find((x)=>x.name==="channel")?.value??"");
      await discord(env,`/channels/${channelId}/messages`,{method:"POST",body:JSON.stringify({embeds:[{title:"Vítej v KurvahosiLootntag.",description:"Vyplň informace o své postavě. Po dokončení onboardingu získáš roli Trial a zpřístupní se ti ostatní kanály.",color:0x5865f2}],components:[row(button("profile:start","Začít onboarding",1))]})});return reply(message("Uvítací panel byl odeslán."));
    }
    if(name==="setrole"||name==="seticon"){
      if(!guildId||!canManageRoles(i))return reply(message("Tento příkaz mohou použít jen správci rolí na serveru."));const target=String(i.data?.options?.find((x)=>x.name==="target")?.value??"");
      if(name==="setrole"){const roleId=String(i.data?.options?.find((x)=>x.name==="role")?.value??"");await env.DB.prepare("INSERT INTO role_mappings(guild_id,target,role_id) VALUES(?,?,?) ON CONFLICT(guild_id,target) DO UPDATE SET role_id=excluded.role_id").bind(guildId,target,roleId).run();return reply(message(`Možnost **${target}** je propojená s rolí <@&${roleId}>.`));}
      const emoji=String(i.data?.options?.find((x)=>x.name==="emoji")?.value??"").trim();await env.DB.prepare("INSERT INTO icon_mappings(guild_id,target,emoji) VALUES(?,?,?) ON CONFLICT(guild_id,target) DO UPDATE SET emoji=excluded.emoji").bind(guildId,target,emoji).run();return reply(message(`Ikona pro **${target}** je nastavená na ${emoji}.`));
    }
    if(name==="exportprofiles"){
      if(!guildId||!canManageRoles(i))return reply(message("Export mohou použít jen správci rolí."));const {csv,count}=await exportCsv(env,guildId);const form=new FormData();form.set("payload_json",JSON.stringify({type:4,data:{content:`Export hotov: ${count} uložených profilů.`,flags:ephemeral,attachments:[{id:0,filename:"guild-profiles.csv"}]}}));form.set("files[0]",new Blob([csv],{type:"text/csv;charset=utf-8"}),"guild-profiles.csv");return fetch(`${API}/interactions/${i.id}/${i.token}/callback`,{method:"POST",body:form});
    }
  }
  if(i.type===5&&custom==="profile:character"){
    if(!guildId)return reply(message("Onboarding spusť na serveru."));const draft=await readDraft(env,guildId,userId);if(!draft)return reply(message("Onboarding vypršel. Spusť znovu `/profil`."));
    draft.firstName=(field(i,"firstName")??"").trim();draft.secondName=(field(i,"secondName")??"").trim();draft.about=(field(i,"about")??"").trim();const day=field(i,"raidAvailability");draft.raidWednesday=day==="both"||day==="wednesday";draft.raidSunday=day==="both"||day==="sunday";draft.raidPreparation=field(i,"raidPreparation")==="yes";await writeDraft(env,draft);return reply(message("",await choicePanel(env,draft)));
  }
  if(i.type===3&&guildId){
    if(custom==="profile:start"){const draft=await startDraft(env,guildId,userId);return reply(modal(draft),9);}
    const draft=await readDraft(env,guildId,userId);if(!draft)return reply(message("Onboarding vypršel. Spusť znovu `/profil`."));
    if(custom==="profile:wizard:classes"){const next=values(i);for(const old of draft.classes)if(!next.includes(old)){delete draft.mainSpecs[old];delete draft.offSpecs[old];}draft.classes=next.filter((x)=>classes.includes(x));await writeDraft(env,draft);return reply(await choicePanel(env,draft),7);}
    if(custom==="profile:wizard:professions"){draft.professions=values(i).filter((x)=>professions.includes(x));await writeDraft(env,draft);return reply(await choicePanel(env,draft),7);}
    if(custom==="profile:wizard:mainSpec"){const selected=values(i)[0],cls=draft.classes[draft.mainSpecIndex];if(!specs[cls]?.includes(selected))return reply(message("Neplatná specializace."));draft.mainSpecs[cls]=selected;if(draft.offSpecs[cls]===selected)delete draft.offSpecs[cls];await writeDraft(env,draft);return reply(specPanel(draft),7);}
    if(custom==="profile:wizard:offSpec"){const cls=draft.classes[draft.mainSpecIndex],selected=values(i)[0];if(selected==="none")delete draft.offSpecs[cls];else if(specs[cls]?.includes(selected)&&selected!==draft.mainSpecs[cls])draft.offSpecs[cls]=selected;await writeDraft(env,draft);return reply(specPanel(draft),7);}
    if(custom==="profile:wizard:choices:next"){if(draft.classes.length<1||draft.professions.length!==2)return reply({...await choicePanel(env,draft),content:"Vyber alespoň jednu classu a přesně dvě hlavní profese."},7);draft.mainSpecIndex=0;await writeDraft(env,draft);return reply(specPanel(draft),7);}
    if(custom==="profile:wizard:spec:back"){await writeDraft(env,draft);return reply(await choicePanel(env,draft),7);}
    if(custom==="profile:wizard:spec:next"){const cls=draft.classes[draft.mainSpecIndex];if(!draft.mainSpecs[cls])return reply({...specPanel(draft),content:"Vyber main spec, než budeš pokračovat."},7);if(draft.mainSpecIndex+1<draft.classes.length){draft.mainSpecIndex++;await writeDraft(env,draft);return reply(specPanel(draft),7);}return reply(await reviewPanel(env,draft),7);}
    if(custom==="profile:wizard:review:back"){draft.mainSpecIndex=Math.max(0,draft.classes.length-1);await writeDraft(env,draft);return reply(specPanel(draft),7);}
    if(custom==="profile:review:edit"){return reply(modal(draft),9);}
    if(custom==="profile:confirm"){
      if(draft.classes.some((x)=>!draft.mainSpecs[x])){draft.mainSpecIndex=draft.classes.findIndex((x)=>!draft.mainSpecs[x]);await writeDraft(env,draft);return reply(specPanel(draft),7);}
      const character=[draft.firstName,draft.secondName].filter(Boolean).join(" ");await env.DB.prepare("INSERT INTO profiles(guild_id,user_id,character,first_name,second_name,about,classes_json,professions_json,main_specs_json,off_specs_json,raid_wednesday,raid_sunday,raid_preparation,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(guild_id,user_id) DO UPDATE SET character=excluded.character,first_name=excluded.first_name,second_name=excluded.second_name,about=excluded.about,classes_json=excluded.classes_json,professions_json=excluded.professions_json,main_specs_json=excluded.main_specs_json,off_specs_json=excluded.off_specs_json,raid_wednesday=excluded.raid_wednesday,raid_sunday=excluded.raid_sunday,raid_preparation=excluded.raid_preparation,updated_at=CURRENT_TIMESTAMP").bind(guildId,userId,character,draft.firstName,draft.secondName,draft.about,JSON.stringify(draft.classes),JSON.stringify(draft.professions),JSON.stringify(draft.mainSpecs),JSON.stringify(draft.offSpecs),Number(draft.raidWednesday),Number(draft.raidSunday),Number(draft.raidPreparation)).run();
      await env.DB.prepare("DELETE FROM drafts WHERE guild_id=? AND user_id=?").bind(guildId,userId).run();ctx.waitUntil((async()=>{let nick="",roleText="";try{await discord(env,`/guilds/${guildId}/members/${userId}`,{method:"PATCH",body:JSON.stringify({nick:character.slice(0,32),reason:"HrĂˇÄŤ nastavil jmĂ©na pĹ™es onboarding"})});nick="✅ Serverová přezdívka byla nastavena.";}catch{nick="⚠️ Přezdívku se nepodařilo změnit; ověř Manage Nicknames a hierarchii rolí.";}let roleResult={changed:0,failed:0,missing:[] as string[]};try{roleResult=await applyRoles(env,draft);}catch{roleResult.failed=1;}roleText=[roleResult.changed?`✅ Aktualizováno rolí: ${roleResult.changed}.`:"",roleResult.missing.length?`⚠️ Chybí role: ${roleResult.missing.join(", ")}. Nastav je přes /setrole.`:"",roleResult.failed?"⚠️ Některé role nešly upravit; ověř Manage Roles a hierarchii rolí.":""].filter(Boolean).join("\n");await editOriginal(env,i,{content:[`✅ Profil pro **${character}** je uložený.`,nick,roleText,"Údaje můžeš kdykoliv změnit příkazem `/profil`."].filter(Boolean).join("\n"),embeds:[],components:[]});})());return reply({},6);
    }
  }
  if(i.type===3&&custom==="profile:start"){
    if(!guildId)return reply(message("Onboarding spusť na serveru."));const draft=await startDraft(env,guildId,userId);return reply(modal(draft),9);
  }
  return reply(message("Tahle akce se nepodařila zpracovat."));
}
async function verify(request:Request,body:ArrayBuffer,publicKey:string){
  const signature=request.headers.get("x-signature-ed25519"),timestamp=request.headers.get("x-signature-timestamp");if(!signature||!timestamp)return false;
  try{const key=await crypto.subtle.importKey("raw",hex(publicKey),{name:"Ed25519"},false,["verify"]);return crypto.subtle.verify({name:"Ed25519"},key,hex(signature),new Uint8Array([...new TextEncoder().encode(timestamp),...new Uint8Array(body)]));}catch{return false;}
}
function hex(value:string){if(!/^(?:[\da-f]{2})+$/i.test(value))throw new Error("invalid hex");return Uint8Array.from(value.match(/.{2}/g)!,x=>parseInt(x,16));}
export default { async fetch(request:Request,env:Env,ctx:ExecutionContext){if(request.method!=="POST")return new Response("Kurvahosi bot Worker online",{status:200});const body=await request.arrayBuffer();if(!await verify(request,body,env.DISCORD_PUBLIC_KEY))return new Response("Invalid request signature",{status:401});let interaction:Interaction;try{interaction=JSON.parse(new TextDecoder().decode(body)) as Interaction;}catch{return new Response("Bad JSON",{status:400});}try{return await handle(interaction,env,ctx);}catch(error){console.error("Interaction processing failed",error);return reply(message("Něco se nepovedlo. Zkus to prosím znovu nebo kontaktuj vedení."));}} };
