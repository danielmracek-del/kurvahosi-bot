CREATE TABLE IF NOT EXISTS profiles (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  character TEXT NOT NULL,
  first_name TEXT NOT NULL DEFAULT '',
  second_name TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  classes_json TEXT NOT NULL DEFAULT '[]',
  professions_json TEXT NOT NULL DEFAULT '[]',
  main_specs_json TEXT NOT NULL DEFAULT '{}',
  off_specs_json TEXT NOT NULL DEFAULT '{}',
  raid_wednesday INTEGER NOT NULL DEFAULT 0,
  raid_sunday INTEGER NOT NULL DEFAULT 0,
  raid_preparation INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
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

CREATE TABLE IF NOT EXISTS drafts (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  draft_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (guild_id, user_id)
);
