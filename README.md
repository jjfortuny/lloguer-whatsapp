# Lloguer WhatsApp

Aplicació web local per preparar i enviar cada mes el WhatsApp de cobrament del lloguer d'un o més pisos:

- Llegeix les factures noves (PDF) de la carpeta de factures refacturables i n'extreu tipus, període i import.
- Proposa el missatge (lloguer + despeses fixes + factures noves) i el total.
- Es connecta a WhatsApp amb un codi QR i envia el missatge amb les factures adjuntes quan l'usuari ho confirma.
- Porta un registre de les factures ja facturades perquè no es tornin a cobrar.
- El dia d'enviament és el 29 de cada mes (el 28 al febrer).
- **Multi pis:** cada pis té la seva carpeta de factures, contracte, inquilins, xat de WhatsApp, imports i registre.
  Es tria el pis amb el selector de la pàgina principal i es gestionen a **Configuració** (afegir, editar, esborrar).

## 👉 [Obrir l'aplicació](https://jjfortuny.github.io/lloguer-whatsapp/)

**https://jjfortuny.github.io/lloguer-whatsapp/**

Les pàgines es publiquen a GitHub Pages, però **la feina la fa un petit programa local** (Node.js + `whatsapp-web.js`)
que s'executa al PC de qui fa servir l'aplicació: llegeix les carpetes de factures, guarda les dades i es connecta a WhatsApp.
GitHub no guarda cap dada. Si el programa local no està en marxa, la pàgina explica com instal·lar-lo i arrencar-lo.
També es pot fer servir sense internet obrint directament http://localhost:3029.

## Instal·lació en un PC (Windows)

1. Instal·la [Node.js](https://nodejs.org) (versió LTS) i Google Chrome o Microsoft Edge.
2. Descarrega el codi: [ZIP](https://github.com/jjfortuny/lloguer-whatsapp/archive/refs/heads/main.zip) (i descomprimeix-lo), o bé `git clone`.
3. Fes doble clic a **`Arrencar.bat`**. El primer cop instal·la les llibreries (1-2 minuts) i obre http://localhost:3029
   (també pots obrir la [pàgina publicada](https://jjfortuny.github.io/lloguer-whatsapp/); si el navegador demana permís per accedir a la xarxa local, accepta'l).
4. El primer cop s'obre l'assistent de **Configuració**: omple les dades o **importa una còpia de seguretat** d'un altre PC.
5. Escaneja el QR amb el mòbil (WhatsApp › Dispositius vinculats › Vincula un dispositiu).
6. Opcional: **`Programar-recordatori.bat`** fa que la pàgina s'obri sola el dia 29 a les 9:00 (el 28 al febrer).

## Ús mensual

1. Obre `Arrencar.bat` i tria el pis al selector.
2. Revisa les factures noves (pots canviar tipus, %, import o desmarcar-ne) i el text del missatge.
3. **Envia a WhatsApp** i confirma. Les factures queden registrades com a facturades.
   Si l'envies a mà, prem **Ja l'he enviat jo: marca les factures**.

## On es guarden les dades

Les dades personals **no** formen part del codi ni del repositori. Es guarden a:

| Què | On |
| --- | --- |
| Configuració de tots els pisos (inquilins, telèfons, rutes, imports, textos) | `%APPDATA%\LloguerWhatsApp\config.json` |
| Registre de factures facturades | `%APPDATA%\LloguerWhatsApp\facturades.json` |
| Sessió de WhatsApp | `%LOCALAPPDATA%\lloguer-whatsapp\sessio` |

Es pot canviar la carpeta de dades amb la variable d'entorn `LLOGUER_DADES`.
`pis.exemple.json` mostra l'estructura de la configuració d'un pis (sense dades reals).

## Còpia de seguretat

A la pàgina **Còpia de seguretat** es descarrega un fitxer `.json` amb la configuració i el registre,
de tots els pisos, i es pot restaurar en un altre PC. La sessió de WhatsApp no s'hi inclou (cal tornar a escanejar el QR).
El fitxer de còpia conté dades personals: guarda'l en lloc segur i no el pugis al repositori.

## Estructura

```
server.js            servidor Express (API + pàgines)
lib/factures.js      lectura de PDF i extracció d'import, període i nº de factura
lib/whatsapp.js      connexió a WhatsApp, QR i enviament
lib/dades.js         carpeta de dades, configuració, còpia de seguretat
lib/registre.js      registre de factures facturades
lib/dates.js         calendari d'enviament (29, o 28 al febrer)
docs/                pàgines web (missatge, configuració, còpia), publicades a GitHub Pages
```

## Seguretat

- El servidor local només escolta a `127.0.0.1`: no és accessible des d'altres ordinadors ni des d'internet.
- Només accepta peticions adreçades a `localhost:3029` (protecció contra *DNS rebinding*) i, de webs externes,
  només de l'adreça de GitHub Pages indicada a `homepage` de `package.json`. Si fas un fork, canvia aquest camp.
- Només llegeix els PDF de la carpeta de factures configurada i el PDF del contracte.
- La configuració i les còpies de seguretat es validen: no poden fer executar cap programa que no sigui Chrome o Edge.
- Qui tingui accés al teu compte de GitHub podria modificar les pàgines publicades: protegeix-lo amb verificació en dos passos.
