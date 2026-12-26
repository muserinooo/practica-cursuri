# Practică interactivă

Site static de practică: exerciții, quizuri și laboratoare interactive pentru
trei clase — Proiectare Logică, Algebră Liniară și Analiză Matematică.
HTML/CSS/JS simplu, fără build step, fără imagini externe (doar SVG inline).

## Rulare locală

`fetch()` pentru partials și `data/classes.json` nu funcționează sub `file://`
(CORS). Rulează mereu printr-un server local, din rădăcina repo-ului:

```bash
python -m http.server 8000
```

Apoi deschide <http://localhost:8000/>.

## Deploy pe GitHub Pages

1. Repo-ul se publică din ramura principală, rădăcina repo-ului.
2. Fișierul `.nojekyll` (gol) din rădăcină oprește procesarea Jekyll — fără el,
   fișierele/directoarele cu `_` ar fi ignorate.
3. Toate căile sunt relative (niciodată `/`-prefixed), pentru că site-ul este
   servit dintr-un sub-path (`https://<utilizator>.github.io/<repo>/`).

## Structură

```
index.html                  hub: hero, carduri de clasă, „Continuă", widget progres
data/classes.json           registrul claselor (sursa unică de adevăr pentru hub)
partials/header.html        header comun
partials/footer.html        footer comun
css/main.css                tokeni + tipografie de bază + utilitare (.hub-*, .chrome-*)
css/chrome.css              stiluri header/footer/nav
css/classes/logica.css      accent + ajustări Proiectare Logică
css/classes/algebra.css     accent + ajustări Algebră Liniară
css/classes/analiza.css     accent + ajustări Analiză Matematică
js/core/chrome.js           incarcaChrome(): header/footer + clasa activă
js/core/progress.js         SINGURUL scriitor în localStorage (API de progres)
js/core/migrations.js       migrări numerotate de schemă (v1 = bază)
js/core/prefs.js            temă (light/dark/auto) + limbă
js/core/hub.js              randează cardurile din classes.json + progres
js/core/glossary.js         click pe [data-termen] → definiție
pages/progres/index.html    tablou global de progres + export/import/reset
classes/logica/             Proiectare Logică (12 săptămâni + laboratoare)
classes/algebra/index.html  Algebră Liniară (pagină existentă, integrată minimal)
classes/analiza/index.html  Analiză Matematică (pagină existentă, integrată minimal)
404.html                    fallback grațios, cu linkuri relative
.nojekyll                   oprește Jekyll pe GitHub Pages
```

## Progres (localStorage)

Chei versionate, cu namespace per clasă — progresul se scrie DOAR prin
`js/core/progress.js`, niciodată direct cu `localStorage.setItem` în pagini:

- `st:global:progres:v1` — agregat global + streak
- `st:logica:progres:v1`, `st:algebra:progres:v1`, `st:analiza:progres:v1`
- `st:global:prefs:v1` — preferințe (temă, limbă)

Export/import JSON din pagina de progres (`pages/progres/`).

## Checklist pre-deploy

- [ ] `node --check` trece pe toate fișierele din `js/core/`
- [ ] Nicio cale absolută (`/-prefixed`) în fișierele site-ului
- [ ] `.nojekyll` există în rădăcină
- [ ] Hubul randează 3 carduri din `data/classes.json`, fiecare cu link valid
- [ ] Header/footer identice pe hub, pe paginile de clasă și pe pagina de progres;
      „Toate clasele" este primul item din nav peste tot
- [ ] Paginile de algebră/analiză funcționează neschimbate, deschise direct
      (deep link) și din hub
- [ ] Testat pe mobil (carduri suprapuse, nav derulant) și desktop
- [ ] Testat printr-un server local, nu `file://`
