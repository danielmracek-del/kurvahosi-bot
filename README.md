# Kurvahosi Guild Manager

Základ pro Discord bota, který bude spravovat guild onboarding a hráčské profily.

## Co víme

- V Discord Developer Portalu existuje aplikace **Kurvahosi Guild Manager** a její bot.
- Bot je podle informací od autora už na serveru.
- V současné složce zatím nejsou žádné zdrojové soubory.
- Token bota je tajný přístupový údaj. Nevkládejte ho do chatu, repozitáře ani screenshotu. Pokud unikne, v Developer Portalu ho resetujte.

## Funkce

- `/onboarding` a `/profil` spustí samostatný soukromý průchod bota.
- Člen vyplní First name a volitelný Second name, vybere classy a přesně dvě hlavní profese selectboxy v prvním modalu, potom zvolí main/off spec a může doplnit krátké představení.
- Po potvrzení se profil trvale uloží do SQLite, bot nastaví serverový nickname podle zadaného jména postavy a synchronizuje namapované role.
- Správce může propojit role příkazem `/setrole` a vlastní emoji příkazem `/seticon`.
- Pro každou vybranou classu hráč zvolí povinnou main spec a může přidat volitelnou off spec; obě hodnoty se ukládají do profilu.

## Nastavení aplikace v Developer Portalu

- Pro tento typ bota není potřeba zapínat `Message Content Intent` ani `Server Members Intent`; používáme slash příkazy a interakce.
- Při instalaci vyberte OAuth2 scope `bot` a `applications.commands`.
- Bot potřebuje `Manage Roles` a `Manage Nicknames`; jeho nejvyšší role musí být nad rolemi, které spravuje. `Administrator` není potřeba.

## Spuštění při vývoji

Projekt používá Node.js + TypeScript + discord.js. Je potřeba nainstalovat Node.js LTS, poté v této složce spustit `npm install`.

1. Zkopírujte `.env.example` na `.env` a doplňte hodnoty. Token zůstává pouze ve vašem počítači.
2. Zaregistrujte příkazy: `npm run deploy:commands`.
3. Spusťte bota: `npm run dev`.

Nastavení rolí a emoji popisuje [návod](docs/ONBOARDING-SETUP.md). Profily a mapování se ukládají do `data/profiles.sqlite`, která není verzovaná. Zálohuj složku `data/`.

## Bezpečnostní pravidla

- Nikdy neukládat bot token do zdrojového kódu nebo Git historie.
- Nežádat členy o heslo k WoW ani jiné přihlašovací údaje.
- Před změnou role nebo přezdívky ověřovat, že příkaz či formulář patří uživateli, který ho spustil.
- Změny ranků a administrátorské akce zaznamenávat do auditního logu.
