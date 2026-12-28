# Scoutillion

Jeu de culture générale pour patrouilles, en français et en anglais. Plus la réponse est rare, plus on grimpe.

## Jouer

- **`dist/Scoutillion.exe`** (Windows) : double-clic. Le grand écran s'ouvre sur le PC et les jeunes répondent sur leur téléphone, connecté au même Wi-Fi. Garde la fenêtre noire ouverte pendant le jeu. Si Windows pose la question, autorise l'accès au réseau.
- **`dist/Scoutillion.html`** : la même partie sans téléphones, avec papier et stylo. S'ouvre dans n'importe quel navigateur, sans Internet.

## Ajouter des questions

Un fichier par thème dans `src/questions/` : `scout`, `noel`, `nature`, `liban`, `culture`, `cuisine`, `sport`, `quotidien`.

```
# Une question en français | The question in English
10: Réponse facile~Easy answer; Autre réponse~Other answer
25: ...
45: ...
65: ...
85: ...
100: Réponse très rare~Very rare answer/autre orthographe/other spelling
```

- Le nombre est le niveau : 10 Escargot, 25 Écureuil, 45 Renard, 65 Loup, 85 Aigle, 100 Un sur un scoutillion.
- `;` sépare les réponses, `~` sépare le français de l'anglais, `/` ajoute d'autres orthographes.
- L'anglais est facultatif. Les accents et les petites fautes sont déjà acceptés par le jeu.

On peut aussi ajouter des questions dans le jeu avec le bouton « Mes questions ». Elles restent sur ce PC.

## Reconstruire

Il faut Node.js et Go 1.21 ou plus.

```
node build.js                  # refait dist/
node tests/questions.test.js   # vérifie toutes les réponses
node tests/play.test.js        # joue une partie avec trois téléphones (demande Playwright)
```

`art/render.js` repeint les décors. `server/main.go` est le programme Windows.
