import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

const databasePath = join(process.cwd(), "data", "profiles.sqlite");
const outputPath = join(process.cwd(), "data", "d1-import.sql");
if (!existsSync(databasePath)) {
  throw new Error(`Nenalezeno ${databasePath}. Spusť export jen na počítači, kde máš lokální SQLite databázi.`);
}
const db = new DatabaseSync(databasePath, { readOnly: true });
const quote = (value: unknown) => value === null || value === undefined
  ? "NULL"
  : `'${String(value).replaceAll("'", "''")}'`;
const rows = (table: string) => db.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
const insert = (table: string, values: Array<Record<string, unknown>>) => values.map((entry) => {
  const columns = Object.keys(entry);
  return `INSERT OR REPLACE INTO ${table} (${columns.join(",")}) VALUES (${columns.map((column) => quote(entry[column])).join(",")});`;
});

const statements = [
  ...insert("profiles", db.prepare("SELECT guild_id,user_id,character,first_name,second_name,about,classes_json,professions_json,main_specs_json,off_specs_json,raid_wednesday,raid_sunday,raid_preparation,updated_at FROM profiles").all() as Array<Record<string, unknown>>),
  ...insert("role_mappings", rows("role_mappings")),
  ...insert("icon_mappings", rows("icon_mappings")),
];
mkdirSync(join(process.cwd(), "data"), { recursive: true });
writeFileSync(outputPath, `${statements.join("\n")}\n`, "utf8");
console.log(`D1 import SQL vytvořen lokálně: ${outputPath} (${statements.length} záznamů). Soubor zůstává ignorovaný Gitem.`);
db.close();
