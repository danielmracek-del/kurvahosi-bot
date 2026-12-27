import "dotenv/config";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  Guild,
  GatewayIntentBits,
  GuildMember,
  LabelBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error("Chybí DISCORD_TOKEN v .env.");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

mkdirSync(join(process.cwd(), "data"), { recursive: true });
const database = new DatabaseSync(join(process.cwd(), "data", "profiles.sqlite"));
database.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    character TEXT NOT NULL,
    first_name TEXT NOT NULL DEFAULT '',
    second_name TEXT NOT NULL DEFAULT '',
    about TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    main_specs_json TEXT NOT NULL DEFAULT '{}',
    off_specs_json TEXT NOT NULL DEFAULT '{}',
    PRIMARY KEY (guild_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS role_mappings (
    guild_id TEXT NOT NULL,
    target TEXT NOT NULL,
    role_id TEXT NOT NULL,
    PRIMARY KEY (guild_id, target)
  );
  CREATE TABLE IF NOT EXISTS icon_mappings (
    guild_id TEXT NOT NULL,
    target TEXT NOT NULL,
    emoji TEXT NOT NULL,
    PRIMARY KEY (guild_id, target)
  );
`);

const initialProfileColumns = database.prepare("PRAGMA table_info(profiles)").all() as Array<{ name: string }>;
if (!initialProfileColumns.some((column) => column.name === "classes_json")) {
  database.exec("ALTER TABLE profiles ADD COLUMN classes_json TEXT NOT NULL DEFAULT '[]'");
}
if (!initialProfileColumns.some((column) => column.name === "professions_json")) {
  database.exec("ALTER TABLE profiles ADD COLUMN professions_json TEXT NOT NULL DEFAULT '[]'");
}
if (!initialProfileColumns.some((column) => column.name === "main_specs_json")) {
  database.exec("ALTER TABLE profiles ADD COLUMN main_specs_json TEXT NOT NULL DEFAULT '{}'");
}
if (!initialProfileColumns.some((column) => column.name === "off_specs_json")) {
  database.exec("ALTER TABLE profiles ADD COLUMN off_specs_json TEXT NOT NULL DEFAULT '{}'");
}
if (!initialProfileColumns.some((column) => column.name === "first_name")) {
  database.exec("ALTER TABLE profiles ADD COLUMN first_name TEXT NOT NULL DEFAULT ''");
}
if (!initialProfileColumns.some((column) => column.name === "second_name")) {
  database.exec("ALTER TABLE profiles ADD COLUMN second_name TEXT NOT NULL DEFAULT ''");
}
if (!initialProfileColumns.some((column) => column.name === "raid_wednesday")) {
  database.exec("ALTER TABLE profiles ADD COLUMN raid_wednesday INTEGER NOT NULL DEFAULT 0");
}
if (!initialProfileColumns.some((column) => column.name === "raid_sunday")) {
  database.exec("ALTER TABLE profiles ADD COLUMN raid_sunday INTEGER NOT NULL DEFAULT 0");
}
if (!initialProfileColumns.some((column) => column.name === "raid_preparation")) {
  database.exec("ALTER TABLE profiles ADD COLUMN raid_preparation INTEGER NOT NULL DEFAULT 0");
}
database.prepare("DELETE FROM role_mappings WHERE target = ?").run("history:tbc");
database.prepare("DELETE FROM role_mappings WHERE target = ?").run("member:verified");

const classes = [
  { name: "Warrior", slug: "warrior", emoji: "⚔️" },
  { name: "Paladin", slug: "paladin", emoji: "🛡️" },
  { name: "Hunter", slug: "hunter", emoji: "🏹" },
  { name: "Rogue", slug: "rogue", emoji: "🗡️" },
  { name: "Priest", slug: "priest", emoji: "✨" },
  { name: "Shaman", slug: "shaman", emoji: "⚡" },
  { name: "Mage", slug: "mage", emoji: "🔮" },
  { name: "Warlock", slug: "warlock", emoji: "😈" },
  { name: "Druid", slug: "druid", emoji: "🌿" },
];

const professions = [
  { name: "Alchemy", slug: "alchemy", emoji: "🧪" },
  { name: "Blacksmithing", slug: "blacksmithing", emoji: "⚒️" },
  { name: "Enchanting", slug: "enchanting", emoji: "✨" },
  { name: "Engineering", slug: "engineering", emoji: "⚙️" },
  { name: "Herbalism", slug: "herbalism", emoji: "🌱" },
  { name: "Leatherworking", slug: "leatherworking", emoji: "🧵" },
  { name: "Mining", slug: "mining", emoji: "⛏️" },
  { name: "Skinning", slug: "skinning", emoji: "🐾" },
  { name: "Tailoring", slug: "tailoring", emoji: "🪡" },
];

const specsByClass: Record<string, Array<{ name: string; slug: string }>> = {
  Warrior: [{ name: "Arms", slug: "arms" }, { name: "Fury", slug: "fury" }, { name: "Protection", slug: "protection" }],
  Paladin: [{ name: "Holy", slug: "holy" }, { name: "Protection", slug: "protection" }, { name: "Retribution", slug: "retribution" }],
  Hunter: [{ name: "Beast Mastery", slug: "beast-mastery" }, { name: "Marksmanship", slug: "marksmanship" }, { name: "Survival", slug: "survival" }],
  Rogue: [{ name: "Assassination", slug: "assassination" }, { name: "Combat", slug: "combat" }, { name: "Subtlety", slug: "subtlety" }],
  Priest: [{ name: "Discipline", slug: "discipline" }, { name: "Holy", slug: "holy" }, { name: "Shadow", slug: "shadow" }],
  Shaman: [{ name: "Elemental", slug: "elemental" }, { name: "Enhancement", slug: "enhancement" }, { name: "Restoration", slug: "restoration" }],
  Mage: [{ name: "Arcane", slug: "arcane" }, { name: "Fire", slug: "fire" }, { name: "Frost", slug: "frost" }],
  Warlock: [{ name: "Affliction", slug: "affliction" }, { name: "Demonology", slug: "demonology" }, { name: "Destruction", slug: "destruction" }],
  Druid: [{ name: "Balance", slug: "balance" }, { name: "Feral Combat", slug: "feral-combat" }, { name: "Restoration", slug: "restoration" }],
};

type ProfileDraft = {
  guildId: string;
  userId: string;
  firstName: string;
  secondName: string;
  classes: string[];
  mainSpecs: Record<string, string>;
  offSpecs: Record<string, string>;
  mainSpecIndex: number;
  offSpecIndex: number;
  professions: string[];
  raidWednesday: boolean;
  raidSunday: boolean;
  raidPreparation: boolean;
  about: string;
  updatedAt: number;
};

type SavedProfile = {
  character: string;
  first_name: string;
  second_name: string;
  about: string;
  classes_json: string;
  professions_json: string;
  main_specs_json: string;
  off_specs_json: string;
  raid_wednesday: number;
  raid_sunday: number;
  raid_preparation: number;
};

const drafts = new Map<string, ProfileDraft>();
const DRAFT_TTL_MS = 30 * 60 * 1000;
const sessionKey = (guildId: string, userId: string) => `${guildId}:${userId}`;
const characterName = (draft: ProfileDraft) => [draft.firstName.trim(), draft.secondName.trim()].filter(Boolean).join(" ");

function readProfile(guildId: string, userId: string): ProfileDraft | undefined {
  const saved = database
    .prepare("SELECT character, first_name, second_name, about, classes_json, professions_json, main_specs_json, off_specs_json, raid_wednesday, raid_sunday, raid_preparation FROM profiles WHERE guild_id = ? AND user_id = ?")
    .get(guildId, userId) as SavedProfile | undefined;
  if (!saved) return undefined;

  const parseList = (value: string) => {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
    } catch {
      return [];
    }
  };
  const parseMap = (value: string) => {
    try {
      const parsed: unknown = JSON.parse(value);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
    } catch {
      return {};
    }
  };
  return {
    guildId,
    userId,
    firstName: saved.first_name || saved.character.trim().split(/\s+/)[0] || "",
    secondName: saved.second_name || saved.character.trim().split(/\s+/).slice(1).join(" "),
    about: saved.about,
    classes: parseList(saved.classes_json),
    mainSpecs: parseMap(saved.main_specs_json),
    offSpecs: parseMap(saved.off_specs_json),
    mainSpecIndex: 0,
    offSpecIndex: 0,
    professions: parseList(saved.professions_json),
    raidWednesday: saved.raid_wednesday === 1,
    raidSunday: saved.raid_sunday === 1,
    raidPreparation: saved.raid_preparation === 1,
    updatedAt: Date.now(),
  };
}

function getDraft(guildId: string | null, userId: string) {
  if (!guildId) return undefined;
  const key = sessionKey(guildId, userId);
  const draft = drafts.get(key);
  if (!draft || Date.now() - draft.updatedAt > DRAFT_TTL_MS) {
    drafts.delete(key);
    return undefined;
  }
  return draft;
}

function touch(draft: ProfileDraft) {
  draft.updatedAt = Date.now();
}

function beginDraft(guildId: string, userId: string) {
  const draft = readProfile(guildId, userId) ?? {
    guildId,
    userId,
    firstName: "",
    secondName: "",
    about: "",
    classes: [],
    mainSpecs: {},
    offSpecs: {},
    mainSpecIndex: 0,
    offSpecIndex: 0,
    professions: [],
    raidWednesday: false,
    raidSunday: false,
    raidPreparation: false,
    updatedAt: Date.now(),
  };
  draft.updatedAt = Date.now();
  drafts.set(sessionKey(guildId, userId), draft);
  return draft;
}

function makeCharacterModal(draft: ProfileDraft) {
  const firstName = new TextInputBuilder()
    .setCustomId("firstName")
    .setPlaceholder("Např. Fat")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(16)
    .setRequired(true);
  if (draft.firstName) firstName.setValue(draft.firstName);

  const secondName = new TextInputBuilder()
    .setCustomId("secondName")
    .setPlaceholder("Příjmení herní postavy")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(16)
    .setRequired(true);
  if (draft.secondName) secondName.setValue(draft.secondName);

  const raidDays = [
    { label: "Středa i neděle", value: "both", default: draft.raidWednesday && draft.raidSunday },
    { label: "Jen středa", value: "wednesday", default: draft.raidWednesday && !draft.raidSunday },
    { label: "Jen neděle", value: "sunday", default: !draft.raidWednesday && draft.raidSunday },
    { label: "Ani jeden den", value: "neither", default: !draft.raidWednesday && !draft.raidSunday },
  ];
  const prepOptions = [
    { label: "ANO", value: "yes", default: draft.raidPreparation },
    { label: "NE", value: "no", default: !draft.raidPreparation },
  ];
  const raidAvailability = new StringSelectMenuBuilder().setCustomId("raidAvailability").setPlaceholder("Vyber dostupné dny").setMinValues(1).setMaxValues(1).setRequired(true).addOptions(raidDays);
  const raidPreparation = new StringSelectMenuBuilder().setCustomId("raidPreparation").setPlaceholder("Vyber ANO nebo NE").setMinValues(1).setMaxValues(1).setRequired(true).addOptions(prepOptions);
  const about = new TextInputBuilder()
    .setCustomId("about")
    .setPlaceholder("Napiš něco o sobě (nepovinné)")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(400)
    .setRequired(false);
  if (draft.about) about.setValue(draft.about);

  return new ModalBuilder()
    .setCustomId("profile:character")
    .setTitle("Kurvahosi onboarding")
    .addLabelComponents(
      new LabelBuilder().setLabel("Nick postavy · First name").setTextInputComponent(firstName),
      new LabelBuilder().setLabel("Nick postavy · Last name").setTextInputComponent(secondName),
      new LabelBuilder().setLabel("Raid time 20:00–23:00 · vyhovují ti dny?").setStringSelectMenuComponent(raidAvailability),
      new LabelBuilder()
        .setLabel("Jsi schopný přijít na raid připravený?")
        .setDescription("Consumky, enchanty atd.")
        .setStringSelectMenuComponent(raidPreparation),
      new LabelBuilder().setLabel("Něco o sobě (nepovinné)").setTextInputComponent(about),
    );
}

function makeChoicesPanel(draft: ProfileDraft) {
  const classSelect = new StringSelectMenuBuilder()
    .setCustomId("profile:wizard:classes")
    .setPlaceholder("Vyber jednu nebo více class")
    .setMinValues(1)
    .setMaxValues(classes.length)
    .addOptions(classes.map((option) => ({
      label: option.name,
      value: option.name,
      default: draft.classes.includes(option.name),
      emoji: getSelectEmoji(draft.guildId, `class:${option.slug}`, option.emoji),
    })));
  const professionSelect = new StringSelectMenuBuilder()
    .setCustomId("profile:wizard:professions")
    .setPlaceholder("Vyber přesně dvě hlavní profese")
    .setMinValues(2)
    .setMaxValues(2)
    .addOptions(professions.map((option) => ({
      label: option.name,
      value: option.name,
      default: draft.professions.includes(option.name),
      emoji: getSelectEmoji(draft.guildId, `profession:${option.slug}`, option.emoji),
    })));
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle("Krok 2 · Classy a profese")
    .setDescription("Vyber jednu nebo více class a přesně dvě hlavní profese. Výběr se průběžně ukládá do tohoto panelu.");
  const next = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("profile:wizard:choices:next").setLabel("Pokračovat na specializace →").setStyle(ButtonStyle.Primary),
  );
  return {
    content: "",
    embeds: [embed],
    components: [
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(classSelect),
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(professionSelect),
      next,
    ],
  };
}

function makeSpecPanel(draft: ProfileDraft) {
  const classIndex = draft.mainSpecIndex;
  const className = draft.classes[classIndex];
  const specs = specsByClass[className] ?? [];
  const main = new StringSelectMenuBuilder()
    .setCustomId("profile:wizard:mainSpec")
    .setPlaceholder("Vyber povinnou main spec")
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(specs.map((spec) => ({ label: spec.name, value: spec.name, default: draft.mainSpecs[className] === spec.name })));
  const off = new StringSelectMenuBuilder()
    .setCustomId("profile:wizard:offSpec")
    .setPlaceholder("Off spec je nepovinná")
    .setMinValues(0)
    .setMaxValues(1)
    .addOptions(
      { label: "Bez off spec", value: "none", default: !draft.offSpecs[className] },
      ...specs.filter((spec) => spec.name !== draft.mainSpecs[className]).map((spec) => ({
        label: spec.name,
        value: spec.name,
        default: draft.offSpecs[className] === spec.name,
      })),
    );
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Krok 3 · ${className} specializace`)
    .setDescription(`Classa ${classIndex + 1} z ${draft.classes.length}. Main spec je povinná, off spec můžeš nechat prázdnou.`);
  const previous = new ButtonBuilder().setCustomId("profile:wizard:spec:back").setLabel("← Zpět").setStyle(ButtonStyle.Secondary);
  const next = new ButtonBuilder()
    .setCustomId("profile:wizard:spec:next")
    .setLabel(classIndex + 1 < draft.classes.length ? "Další classa →" : "Zkontrolovat profil →")
    .setStyle(ButtonStyle.Primary);
  return {
    content: "",
    embeds: [embed],
    components: [
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(main),
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(off),
      new ActionRowBuilder<ButtonBuilder>().addComponents(previous, next),
    ],
  };
}

function getConfiguredEmoji(guildId: string, target: string, fallback: string) {
  const row = database.prepare("SELECT emoji FROM icon_mappings WHERE guild_id = ? AND target = ?").get(guildId, target) as { emoji: string } | undefined;
  return row?.emoji ?? fallback;
}

function getSelectEmoji(guildId: string, target: string, fallback: string) {
  const emoji = getConfiguredEmoji(guildId, target, fallback);
  const custom = emoji.match(/^<(a?):([\w]+):(\d+)>$/);
  return custom
    ? { name: custom[2], id: custom[3], animated: custom[1] === "a" }
    : { name: emoji };
}

function makeContinueButton(customId: string, label: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(ButtonStyle.Secondary),
  );
}

function mainSpecPanel(draft: ProfileDraft) {
  const className = draft.classes[draft.mainSpecIndex];
  const options = specsByClass[className] ?? [];
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`${className} · Main spec`)
    .setDescription(`Vyber svůj hlavní talentový strom. Classa ${draft.mainSpecIndex + 1} z ${draft.classes.length}.`)
    .setFooter({ text: "Pro každou vybranou class je potřeba zvolit main spec." });
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const option of options) {
    const selected = draft.mainSpecs[className] === option.name;
    row.addComponents(new ButtonBuilder()
      .setCustomId(`profile:main-spec:${option.slug}`)
      .setLabel(option.name)
      .setStyle(selected ? ButtonStyle.Success : ButtonStyle.Secondary));
  }
  return {
    embeds: [embed],
    components: [row, makeContinueButton("profile:main-spec:back", "← Zpět k výběru")],
  };
}

function offSpecPanel(draft: ProfileDraft) {
  const className = draft.classes[draft.offSpecIndex];
  const mainSpec = draft.mainSpecs[className];
  const options = (specsByClass[className] ?? []).filter((option) => option.name !== mainSpec);
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`${className} · Off spec (nepovinný)`)
    .setDescription(`Můžeš vybrat druhý talentový strom, nebo tento krok přeskočit. Classa ${draft.offSpecIndex + 1} z ${draft.classes.length}.`)
    .setFooter({ text: mainSpec ? `Main spec: ${mainSpec}` : "Off spec je nepovinný." });
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const option of options) {
    const selected = draft.offSpecs[className] === option.name;
    row.addComponents(new ButtonBuilder()
      .setCustomId(`profile:off-spec:${option.slug}`)
      .setLabel(option.name)
      .setStyle(selected ? ButtonStyle.Success : ButtonStyle.Secondary));
  }
  return {
    embeds: [embed],
    components: [row, makeContinueButton("profile:off-spec:skip", "Přeskočit off spec"), makeContinueButton("profile:off-spec:back", "← Zpět k výběru")],
  };
}

function reviewPanel(draft: ProfileDraft) {
  const classSummary = draft.classes.map((name) => {
    const item = classes.find((entry) => entry.name === name);
    return `${item ? getConfiguredEmoji(draft.guildId, `class:${item.slug}`, item.emoji) : ""} ${name}`;
  }).join(", ");
  const professionSummary = draft.professions.map((name) => {
    const item = professions.find((entry) => entry.name === name);
    return `${item ? getConfiguredEmoji(draft.guildId, `profession:${item.slug}`, item.emoji) : ""} ${name}`;
  }).join(", ");
  const specSummary = draft.classes.map((className) => {
    const main = draft.mainSpecs[className] ?? "chybí";
    const off = draft.offSpecs[className];
    return `**${className}:** ${main}${off ? ` (off: ${off})` : ""}`;
  }).join("\n");
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle("Zkontroluj svůj hráčský profil")
    .addFields(
      { name: "WoW: Forever · jméno postavy", value: characterName(draft) || "—", inline: true },
      { name: "Tvoje classy", value: classSummary || "Neuvedeno", inline: true },
      { name: "Main / off spec", value: specSummary || "Neuvedeno", inline: false },
      { name: "Hlavní profese", value: professionSummary || "Neuvedeno", inline: false },
      { name: "Raidy", value: `Středa: ${draft.raidWednesday ? "ANO" : "NE"} · Neděle: ${draft.raidSunday ? "ANO" : "NE"}\nRaid připravený (consumky/enchanty): ${draft.raidPreparation ? "ANO" : "NE"}`, inline: false },
      { name: "O mně", value: draft.about.trim() || "Neuvedeno", inline: false },
    )
    .setFooter({ text: "Potvrzením uložíš profil a použiješ výběr rolí." });
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("profile:review:edit").setLabel("Upravit úvod").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("profile:wizard:review:back").setLabel("← Specializace").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("profile:confirm").setLabel("Potvrdit profil").setStyle(ButtonStyle.Success),
  );
  return { content: "", embeds: [embed], components: [row] };
}

function saveProfile(draft: ProfileDraft) {
  database.prepare(`
    INSERT INTO profiles (guild_id, user_id, character, first_name, second_name, about, classes_json, professions_json, main_specs_json, off_specs_json, raid_wednesday, raid_sunday, raid_preparation, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(guild_id, user_id) DO UPDATE SET
      character = excluded.character,
      first_name = excluded.first_name,
      second_name = excluded.second_name,
      about = excluded.about,
      classes_json = excluded.classes_json,
      professions_json = excluded.professions_json,
      main_specs_json = excluded.main_specs_json,
      off_specs_json = excluded.off_specs_json,
      raid_wednesday = excluded.raid_wednesday,
      raid_sunday = excluded.raid_sunday,
      raid_preparation = excluded.raid_preparation,
      updated_at = CURRENT_TIMESTAMP
  `).run(
    draft.guildId,
    draft.userId,
    characterName(draft),
    draft.firstName,
    draft.secondName,
    draft.about,
    JSON.stringify(draft.classes),
    JSON.stringify(draft.professions),
    JSON.stringify(draft.mainSpecs),
    JSON.stringify(draft.offSpecs),
    draft.raidWednesday ? 1 : 0,
    draft.raidSunday ? 1 : 0,
    draft.raidPreparation ? 1 : 0,
  );
}

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function exportProfiles(guildId: string) {
  const rows = database.prepare(`
    SELECT user_id, character, classes_json, main_specs_json, off_specs_json,
      professions_json, raid_wednesday, raid_sunday, raid_preparation, about, updated_at
    FROM profiles WHERE guild_id = ? ORDER BY character COLLATE NOCASE
  `).all(guildId) as Array<{
    user_id: string;
    character: string;
    classes_json: string;
    main_specs_json: string;
    off_specs_json: string;
    professions_json: string;
    raid_wednesday: number;
    raid_sunday: number;
    raid_preparation: number;
    about: string;
    updated_at: string;
  }>;
  const headers = ["Discord user ID", "WoW jméno", "Classy", "Main spec", "Off spec", "Hlavní profese", "Raid středa", "Raid neděle", "Raid připravenost", "O mně", "Aktualizováno"];
  const lines = [headers, ...rows.map((row) => {
    const parse = (value: string): unknown => {
      try { return JSON.parse(value); } catch { return value; }
    };
    const specs = parse(row.main_specs_json) as Record<string, string>;
    const offSpecs = parse(row.off_specs_json) as Record<string, string>;
    return [
      row.user_id,
      row.character,
      JSON.stringify(parse(row.classes_json)),
      JSON.stringify(specs),
      JSON.stringify(offSpecs),
      JSON.stringify(parse(row.professions_json)),
      row.raid_wednesday ? "ANO" : "NE",
      row.raid_sunday ? "ANO" : "NE",
      row.raid_preparation ? "ANO" : "NE",
      row.about,
      row.updated_at,
    ];
  })].map((line) => line.map(csvCell).join(",")).join("\r\n");
  return { csv: `\uFEFF${lines}`, count: rows.length };
}

function configuredRoleId(guildId: string, target: string) {
  const row = database.prepare("SELECT role_id FROM role_mappings WHERE guild_id = ? AND target = ?").get(guildId, target) as { role_id: string } | undefined;
  return row?.role_id;
}

async function applyProfileRoles(guild: Guild, member: GuildMember, draft: ProfileDraft) {
  const targets = [
    { target: "onboarding:trial", name: "Trial", selected: true },
    ...classes.map((item) => ({ target: `class:${item.slug}`, name: item.name, selected: draft.classes.includes(item.name) })),
    ...professions.map((item) => ({ target: `profession:${item.slug}`, name: item.name, selected: draft.professions.includes(item.name) })),
  ];
  const result = { changed: 0, failed: 0, missing: [] as string[] };

  for (const item of targets) {
    const mappedId = configuredRoleId(draft.guildId, item.target);
    const role = (mappedId ? guild.roles.cache.get(mappedId) : undefined)
      ?? guild.roles.cache.find((candidate) => candidate.name.toLowerCase() === item.name.toLowerCase());
    if (!role || role.id === guild.id) {
      if (item.selected) {
        result.missing.push(item.name);
        console.warn(`Vybraná role ${item.name} nemá serverovou roli ani propojení přes /setrole.`);
      }
      continue;
    }
    const hasRole = member.roles.cache.has(role.id);
    if (item.selected === hasRole) continue;
    try {
      if (item.selected) await member.roles.add(role, "Guild onboarding profile selection");
      else await member.roles.remove(role, "Guild onboarding profile update");
      result.changed++;
    } catch (error) {
      console.warn(`Nepodařilo se upravit roli ${role.name}:`, error);
      result.failed++;
    }
  }
  return result;
}

function hasManageRoles(interaction: { memberPermissions: { has: (permission: bigint) => boolean } | null }) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles) ?? false;
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Přihlášen jako ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "exportprofiles") {
        if (!interaction.inGuild() || !interaction.guildId) {
          await interaction.reply({ content: "Export lze spustit jen na serveru.", ephemeral: true });
          return;
        }
        if (!hasManageRoles(interaction)) {
          await interaction.reply({ content: "Export mohou použít jen správci rolí.", ephemeral: true });
          return;
        }
        const { csv, count } = exportProfiles(interaction.guildId);
        const attachment = new AttachmentBuilder(Buffer.from(csv, "utf8"), { name: "guild-profiles.csv" });
        await interaction.reply({
          content: `Export hotov: ${count} uložených profilů. Soubor otevřeš v Excelu nebo LibreOffice.`,
          files: [attachment],
          ephemeral: true,
        });
        return;
      }
      if (interaction.commandName === "postonboarding") {
        if (!interaction.inGuild() || !interaction.guildId || !hasManageRoles(interaction)) {
          await interaction.reply({ content: "Tento příkaz mohou použít jen správci rolí na serveru.", ephemeral: true });
          return;
        }
        const channel = interaction.options.getChannel("channel", true) as TextChannel;
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId("profile:start").setLabel("Začít onboarding").setStyle(ButtonStyle.Primary),
        );
        await channel.send({
          embeds: [new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle("Vítej v KurvahosiLootntag.")
            .setDescription("Vyplň informace o své postavě. Po dokončení onboardingu získáš roli Trial a zpřístupní se ti ostatní kanály.")],
          components: [row],
        });
        await interaction.reply({ content: `Uvítací panel jsem poslal do ${channel}.`, ephemeral: true });
        return;
      }
      if (interaction.commandName === "profil" || interaction.commandName === "onboarding") {
        if (!interaction.inGuild() || !interaction.guildId) {
          await interaction.reply({ content: "Onboarding můžeš spustit jen na serveru.", ephemeral: true });
          return;
        }
        const draft = beginDraft(interaction.guildId, interaction.user.id);
        await interaction.showModal(makeCharacterModal(draft));
        return;
      }

      if (interaction.commandName === "setrole") {
        if (!interaction.inGuild() || !interaction.guildId || !hasManageRoles(interaction)) {
          await interaction.reply({ content: "Tento příkaz mohou použít jen správci rolí na serveru.", ephemeral: true });
          return;
        }
        const target = interaction.options.getString("target", true);
        const role = interaction.options.getRole("role", true);
        database.prepare(`
          INSERT INTO role_mappings (guild_id, target, role_id) VALUES (?, ?, ?)
          ON CONFLICT(guild_id, target) DO UPDATE SET role_id = excluded.role_id
        `).run(interaction.guildId, target, role.id);
        await interaction.reply({ content: `Možnost **${target}** je propojená s rolí ${role}.`, ephemeral: true });
        return;
      }

      if (interaction.commandName === "seticon") {
        if (!interaction.inGuild() || !interaction.guildId || !hasManageRoles(interaction)) {
          await interaction.reply({ content: "Tento příkaz mohou použít jen správci rolí na serveru.", ephemeral: true });
          return;
        }
        const target = interaction.options.getString("target", true);
        const emoji = interaction.options.getString("emoji", true).trim();
        const customEmoji = emoji.match(/^<a?:[\w]+:\d+>$/);
        if (!customEmoji && Array.from(emoji).length > 8) {
          await interaction.reply({ content: "Vlož jedno emoji, případně vlastní emoji ve formátu `<:nazev:id>`. ", ephemeral: true });
          return;
        }
        database.prepare(`
          INSERT INTO icon_mappings (guild_id, target, emoji) VALUES (?, ?, ?)
          ON CONFLICT(guild_id, target) DO UPDATE SET emoji = excluded.emoji
        `).run(interaction.guildId, target, emoji);
        await interaction.reply({ content: `Ikona pro **${target}** je nastavená na ${emoji}.`, ephemeral: true });
        return;
      }
    }

    if (interaction.isButton() && interaction.customId === "profile:start") {
      if (!interaction.inGuild() || !interaction.guildId) {
        await interaction.reply({ content: "Onboarding spusť na serveru.", ephemeral: true });
        return;
      }
      const draft = beginDraft(interaction.guildId, interaction.user.id);
      await interaction.showModal(makeCharacterModal(draft));
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === "profile:character") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      draft.firstName = interaction.fields.getTextInputValue("firstName").trim();
      draft.secondName = interaction.fields.getTextInputValue("secondName").trim();
      const raidAvailability = interaction.fields.getStringSelectValues("raidAvailability")[0];
      draft.raidWednesday = raidAvailability === "both" || raidAvailability === "wednesday";
      draft.raidSunday = raidAvailability === "both" || raidAvailability === "sunday";
      draft.raidPreparation = interaction.fields.getStringSelectValues("raidPreparation")[0] === "yes";
      draft.about = interaction.fields.getTextInputValue("about").trim();
      touch(draft);
      await interaction.reply({ ...makeChoicesPanel(draft), ephemeral: true });
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "profile:wizard:classes") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const selectedClasses = [...interaction.values];
      for (const oldClass of draft.classes) {
        if (!selectedClasses.includes(oldClass)) {
          delete draft.mainSpecs[oldClass];
          delete draft.offSpecs[oldClass];
        }
      }
      draft.classes = selectedClasses;
      touch(draft);
      await interaction.update(makeChoicesPanel(draft));
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "profile:wizard:professions") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      draft.professions = [...interaction.values];
      touch(draft);
      await interaction.update(makeChoicesPanel(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:wizard:choices:next") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      if (draft.classes.length < 1 || draft.professions.length !== 2) {
        await interaction.update({ ...makeChoicesPanel(draft), content: "Vyber alespoň jednu classu a přesně dvě hlavní profese." });
        return;
      }
      draft.mainSpecIndex = 0;
      touch(draft);
      await interaction.update(makeSpecPanel(draft));
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "profile:wizard:mainSpec") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const className = draft.classes[draft.mainSpecIndex];
      const main = interaction.values[0];
      if (!(specsByClass[className] ?? []).some((spec) => spec.name === main)) return;
      draft.mainSpecs[className] = main;
      if (draft.offSpecs[className] === main) delete draft.offSpecs[className];
      touch(draft);
      await interaction.update(makeSpecPanel(draft));
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "profile:wizard:offSpec") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const className = draft.classes[draft.mainSpecIndex];
      const off = interaction.values[0] === "none" ? undefined : interaction.values[0];
      if (off && (!(specsByClass[className] ?? []).some((spec) => spec.name === off) || off === draft.mainSpecs[className])) return;
      if (off) draft.offSpecs[className] = off;
      else delete draft.offSpecs[className];
      touch(draft);
      await interaction.update(makeSpecPanel(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:wizard:spec:back") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      await interaction.update(makeChoicesPanel(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:wizard:spec:next") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const className = draft.classes[draft.mainSpecIndex];
      if (!draft.mainSpecs[className]) {
        await interaction.update({ ...makeSpecPanel(draft), content: "Vyber main spec, než budeš pokračovat." });
        return;
      }
      if (draft.mainSpecIndex + 1 < draft.classes.length) {
        draft.mainSpecIndex++;
        touch(draft);
        await interaction.update(makeSpecPanel(draft));
      } else {
        await interaction.update(reviewPanel(draft));
      }
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:wizard:review:back") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      draft.mainSpecIndex = Math.max(0, draft.classes.length - 1);
      await interaction.update(makeSpecPanel(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:choices:open") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      await interaction.update(makeChoicesPanel(draft));
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === "profile:choices") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const selectedClasses = [...interaction.fields.getStringSelectValues("classes")];
      const selectedProfessions = [...interaction.fields.getStringSelectValues("professions")];
      const validClasses = new Set(classes.map((item) => item.name));
      const validProfessions = new Set(professions.map((item) => item.name));
      if (selectedClasses.length < 1 || selectedClasses.some((name) => !validClasses.has(name)) || selectedProfessions.length !== 2 || selectedProfessions.some((name) => !validProfessions.has(name))) {
        await interaction.reply({ content: "Vyber alespoň jednu classu a přesně dvě hlavní profese.", ephemeral: true });
        return;
      }
      for (const oldClass of draft.classes) {
        if (!selectedClasses.includes(oldClass)) {
          delete draft.mainSpecs[oldClass];
          delete draft.offSpecs[oldClass];
        }
      }
      draft.classes = selectedClasses;
      draft.professions = selectedProfessions;
      draft.mainSpecIndex = 0;
      touch(draft);
      await interaction.reply({ ...makeSpecPanel(draft), ephemeral: true });
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("profile:spec:continue:")) {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const index = Number(interaction.customId.split(":")[3]);
      if (!Number.isInteger(index) || index < 0 || index >= draft.classes.length) return;
      draft.mainSpecIndex = index;
      await interaction.update(makeSpecPanel(draft));
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith("profile:spec:")) {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const index = Number(interaction.customId.split(":")[2]);
      const className = draft.classes[index];
      if (!className) return;
      const main = interaction.fields.getStringSelectValues("mainSpec")[0];
      const off = interaction.fields.getStringSelectValues("offSpec")[0];
      const valid = specsByClass[className] ?? [];
      if (!valid.some((spec) => spec.name === main) || (off && (!valid.some((spec) => spec.name === off) || off === main))) {
        await interaction.reply({ content: "Off spec musí být jiná než main spec. Zkus formulář znovu.", ephemeral: true, components: [makeContinueButton(`profile:spec:continue:${index}`, "Upravit specializace")] });
        return;
      }
      draft.mainSpecs[className] = main;
      if (off) draft.offSpecs[className] = off;
      else delete draft.offSpecs[className];
      draft.mainSpecIndex = index;
      touch(draft);
      if (index + 1 < draft.classes.length) {
        draft.mainSpecIndex = index + 1;
        await interaction.reply({ ...makeSpecPanel(draft), ephemeral: true });
      } else {
        draft.about = interaction.fields.getTextInputValue("about").trim();
        await interaction.reply({ ...reviewPanel(draft), ephemeral: true });
      }
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:main-spec:back") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      await interaction.showModal(makeCharacterModal(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("profile:main-spec:")) {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const className = draft.classes[draft.mainSpecIndex];
      const option = (specsByClass[className] ?? []).find((item) => item.slug === interaction.customId.split(":")[2]);
      if (!option) return;
      draft.mainSpecs[className] = option.name;
      touch(draft);
      if (draft.mainSpecIndex + 1 < draft.classes.length) {
        draft.mainSpecIndex++;
        await interaction.update(mainSpecPanel(draft));
      } else {
        draft.offSpecIndex = 0;
        await interaction.update(offSpecPanel(draft));
      }
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:off-spec:back") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      await interaction.showModal(makeCharacterModal(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("profile:off-spec:")) {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const className = draft.classes[draft.offSpecIndex];
      if (interaction.customId === "profile:off-spec:skip") {
        delete draft.offSpecs[className];
      } else {
        const option = (specsByClass[className] ?? []).find((item) => item.slug === interaction.customId.split(":")[2]);
        if (!option || option.name === draft.mainSpecs[className]) return;
        draft.offSpecs[className] = option.name;
      }
      touch(draft);
      if (draft.offSpecIndex + 1 < draft.classes.length) {
        draft.offSpecIndex++;
        await interaction.update(offSpecPanel(draft));
      } else {
        await interaction.update(reviewPanel(draft));
      }
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:about:open") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      await interaction.update(reviewPanel(draft));
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId === "profile:about") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      draft.about = interaction.fields.getTextInputValue("about").trim();
      touch(draft);
      await interaction.reply({ ...reviewPanel(draft), ephemeral: true });
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:review:edit") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      await interaction.showModal(makeCharacterModal(draft));
      return;
    }

    if (interaction.isButton() && interaction.customId === "profile:confirm") {
      const draft = getDraft(interaction.guildId, interaction.user.id);
      if (!draft) {
        await interaction.reply({ content: "Tento onboarding vypršel. Spusť znovu `/profil`.", ephemeral: true });
        return;
      }
      const missingMainSpec = draft.classes.some((className) => !draft.mainSpecs[className]);
      if (missingMainSpec) {
        draft.mainSpecIndex = draft.classes.findIndex((className) => !draft.mainSpecs[className]);
        await interaction.update(makeSpecPanel(draft));
        return;
      }
      await interaction.deferUpdate();
      saveProfile(draft);
      let nicknameUpdated = false;
      let nicknameFailed = false;
      let roleResult = { changed: 0, failed: 0, missing: [] as string[] };
      if (interaction.inGuild() && interaction.guildId) {
        const guild = await client.guilds.fetch(interaction.guildId);
        const member = await guild.members.fetch(interaction.user.id);
        try {
          const fullCharacterName = characterName(draft);
          const serverNickname = fullCharacterName.slice(0, 32);
          await member.setNickname(serverNickname, "Hráč nastavil jména přes onboarding");
          nicknameUpdated = true;
        } catch (error) {
          console.warn("Přezdívku se nepodařilo změnit; ověř Manage Nicknames a hierarchii rolí.", error);
          nicknameFailed = true;
        }
        const botMember = guild.members.me ?? await guild.members.fetchMe();
        if (botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
          roleResult = await applyProfileRoles(guild, member, draft);
        } else {
          roleResult.failed = draft.classes.length + draft.professions.length;
        }
      }
      drafts.delete(sessionKey(draft.guildId, draft.userId));
      const lines = [
        `✅ Profil pro **${characterName(draft)}** je uložený.`,
        nicknameUpdated ? "✅ Serverová přezdívka byla nastavena." : nicknameFailed ? "⚠️ Přezdívku se nepodařilo změnit; ověř botovi `Manage Nicknames` a pořadí jeho role." : "",
        roleResult.changed ? `✅ Aktualizováno rolí: ${roleResult.changed}.` : "",
        roleResult.missing.length ? `⚠️ Chybí propojení pro tyto role: ${roleResult.missing.join(", ")}. Správce je může napojit příkazem /setrole.` : "",
        roleResult.failed ? `⚠️ Některé role nešly upravit (${roleResult.failed}); ověř Manage Roles a hierarchii rolí.` : "",
        "Údaje můžeš kdykoliv změnit příkazem `/profil`.",
      ].filter(Boolean);
      await interaction.editReply({ content: lines.join("\n"), embeds: [], components: [] });
    }
  } catch (error) {
    console.error("Chyba při zpracování interakce:", error);
    if (interaction.isRepliable() && interaction.deferred) {
      await interaction.editReply({ content: "Něco se nepovedlo. Zkus to prosím znovu nebo kontaktuj vedení.", embeds: [], components: [] });
    } else if (interaction.isRepliable() && !interaction.replied) {
      await interaction.reply({ content: "Něco se nepovedlo. Zkus to prosím znovu nebo kontaktuj vedení.", ephemeral: true });
    }
  }
});

client.login(token);
