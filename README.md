# Scout Feud

Jeu de culture générale pour patrouilles, en français et en anglais. Une roue, une question, 10 réponses cachées.

## La roue (le jeu principal)

1. Une patrouille tourne la roue et tombe sur une catégorie, ou choisit directement la sienne.
2. Une question apparaît avec 10 réponses cachées, de la plus connue (10 points) à la plus rare (100 points).
3. Les scouts répondent à voix haute, chacun à son tour. Le chef tape ce qu'il entend et appuie sur Entrée.
4. Réponse fausse ou absente des 10 (grand X rouge) ou temps écoulé : la main passe à la patrouille suivante, sur le même tableau. « Annuler » corrige une faute de frappe.
   En bas de l'écran, « Points pour » choisit la patrouille qui reçoit les points. Clique sur la pastille d'une réponse trouvée pour donner ses points à une autre.
5. Quand les 10 réponses sont trouvées, la patrouille suivante tourne la roue. Si toutes les patrouilles passent deux fois de suite sans rien trouver, le jeu montre ce qui manque.

L'ancien jeu, « La montée », reste disponible au choix sur l'écran de départ.

## Jouer

- **`dist/ScoutFeud.exe`** (Windows) : double-clic. Le grand écran s'ouvre sur le PC et, dans « La montée », les jeunes peuvent répondre sur leur téléphone, connecté au même Wi-Fi. Garde la fenêtre noire ouverte pendant le jeu. Si Windows pose la question, autorise l'accès au réseau.
- **`dist/ScoutFeud.html`** : le même jeu, sans les téléphones. S'ouvre dans n'importe quel navigateur, sans Internet.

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

- Le nombre est le niveau : 10 Escargot, 25 Écureuil, 45 Renard, 65 Loup, 85 Aigle, 100 Un sur un million.
- `;` sépare les réponses, `~` sépare le français de l'anglais, `/` ajoute d'autres orthographes.
- L'anglais est facultatif. Les accents et les petites fautes sont déjà acceptés par le jeu.

On peut aussi ajouter des questions dans le jeu avec le bouton « Mes questions ». Elles restent sur ce PC.

## Reconstruire

Il faut Node.js et Go 1.21 ou plus.

```
node build.js                  # refait dist/
node tests/questions.test.js   # vérifie toutes les réponses
node tests/wheel.test.js       # joue une partie de la roue (demande Playwright)
node tests/play.test.js        # joue une partie avec trois téléphones (demande Playwright)
```

`art/render.js` repeint les décors. `server/main.go` est le programme Windows.
