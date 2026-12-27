# Samostatný guild onboarding přes bota

Celý průchod běží přes `/onboarding` nebo `/profil`, v soukromých interakcích bota. Nevyžaduje Community Onboarding Discordu.

## Co hráč vyplní

1. First name a nepovinný Second name postavy na WoW: Forever.
2. Jednu nebo více class z: Warrior, Paladin, Hunter, Rogue, Priest, Shaman, Mage, Warlock, Druid.
3. Přesně dvě hlavní profese z: Alchemy, Blacksmithing, Enchanting, Engineering, Herbalism, Leatherworking, Mining, Skinning, Tailoring.
4. Pro každou classu povinný hlavní talentový strom (main spec) a nepovinně druhý strom (off spec).
5. Nepovinné krátké představení.

Možnosti talentových stromů odpovídají devíti classám WoW: Forever a jejich třem stromům; výběr obsahuje například Warrior: Arms/Fury/Protection, Priest: Discipline/Holy/Shadow a Druid: Balance/Feral Combat/Restoration.

Jména postavy, classy a profese jsou v prvním soukromém modalu. Classy a profese se vybírají selectboxy; specializace zůstávají v navazujícím soukromém panelu, kde se jejich možnosti mění podle classy. Při další návštěvě `/profil` formulář načte uložené hodnoty.

## Role

Bot umí role najít automaticky podle názvu. Pokud se názvy neshodují, správce je propojí příkazem `/setrole`:

- `/setrole target:Class · warrior role:@Warrior`
- `/setrole target:Profession · alchemy role:@Alchemy`
- `/setrole target:History · TBC Veteran role:@TBC Veteran`

Opakuj příkaz pro role, které mají jiné názvy než class/profese. Vybranou sadu bot při potvrzení profilu synchronizuje a odebere už nevybrané class/profession/TBC role, pro které má nastavené mapování nebo najde shodný název.

## Ikony

Tlačítka mají výchozí tematické emoji. Pro vlastní WoW ikony nejdřív nahraj malé obrázky class/profesí jako Discord server emoji, potom v příkazu `/seticon` vyber možnost a vlož příslušné emoji.

## Oprávnění a pořadí rolí

Bot musí mít `Manage Roles` a `Manage Nicknames`. Jeho nejvyšší role musí být výš než role, které přiděluje nebo mění přezdívky jejich členům. Nedávej mu `Administrator`.

Správce potřebuje `Manage Roles`, aby mohl použít `/setrole` a `/seticon`.

## Data a vývoj

Profil a konfigurace rolí/ikon se ukládají do `data/profiles.sqlite`. Složka `data/` je v `.gitignore`. Zálohování této složky je potřeba při migraci na jiný počítač nebo hosting.
