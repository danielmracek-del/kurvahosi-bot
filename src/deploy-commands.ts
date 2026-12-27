import "dotenv/config";
import { ChannelType, PermissionFlagsBits, REST, Routes, SlashCommandBuilder } from "discord.js";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !clientId || !guildId) {
  throw new Error("Doplň DISCORD_TOKEN, DISCORD_CLIENT_ID a DISCORD_GUILD_ID v .env.");
}

const botToken = token;
const applicationId = clientId;
const serverId = guildId;

const classOptions = ["warrior", "paladin", "hunter", "rogue", "priest", "shaman", "mage", "warlock", "druid"];
const professionOptions = ["alchemy", "blacksmithing", "enchanting", "engineering", "herbalism", "leatherworking", "mining", "skinning", "tailoring"];
const roleTargets = [
  { name: "Onboarding · Trial role", value: "onboarding:trial" },
  ...classOptions.map((name) => ({ name: `Class · ${name}`, value: `class:${name}` })),
  ...professionOptions.map((name) => ({ name: `Profession · ${name}`, value: `profession:${name}` })),
];
const iconTargets = roleTargets;

const commands = [
  new SlashCommandBuilder()
    .setName("onboarding")
    .setDescription("Spustí soukromý guild onboarding."),
  new SlashCommandBuilder()
    .setName("profil")
    .setDescription("Zobrazí a upraví tvůj guild profil."),
  new SlashCommandBuilder()
    .setName("exportprofiles")
    .setDescription("Stáhne přehled uložených onboarding profilů pro vedení.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
  new SlashCommandBuilder()
    .setName("postonboarding")
    .setDescription("Pošle uvítací panel se startem onboardingu do kanálu.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((option) => option
      .setName("channel")
      .setDescription("Kanál, který uvidí noví členové")
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(true)),
  new SlashCommandBuilder()
    .setName("setrole")
    .setDescription("Propojí onboarding volbu s Discord rolí.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption((option) => option
      .setName("target")
      .setDescription("Členská role, classa nebo profese")
      .setRequired(true)
      .addChoices(...roleTargets))
    .addRoleOption((option) => option
      .setName("role")
      .setDescription("Discord role, kterou má bot přidělit")
      .setRequired(true)),
  new SlashCommandBuilder()
    .setName("seticon")
    .setDescription("Nastaví emoji/ikonu pro volbu classy nebo profese.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption((option) => option
      .setName("target")
      .setDescription("Classa nebo profese")
      .setRequired(true)
      .addChoices(...iconTargets))
    .addStringOption((option) => option
      .setName("emoji")
      .setDescription("Jedno emoji nebo vlastní serverové emoji")
      .setRequired(true)),
].map((command) => command.toJSON());

async function main() {
  const rest = new REST({ version: "10" }).setToken(botToken);
  await rest.put(Routes.applicationGuildCommands(applicationId, serverId), { body: commands });
  console.log("Slash příkazy byly zaregistrovány na zvoleném serveru.");
}

main().catch((error: unknown) => {
  console.error("Nepodařilo se zaregistrovat slash příkazy:", error);
  process.exitCode = 1;
});
