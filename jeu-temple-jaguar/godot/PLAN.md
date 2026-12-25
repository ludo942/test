# Plan Godot 4 : *Le temple du jaguar d’or*, duo mobile portrait

> **À savoir.** La vidéo n’est pas arrivée jusqu’à moi : ce plan part de votre description, du second document et du code du jeu actuel. Ce jeu tourne dans le navigateur (three.js), pas dans Godot. Ce dossier est donc un point de départ à ouvrir dans Godot 4.6, pas une conversion.

**Verdict.** La base est bonne : deux personnages identifiables, un vrai changement d’ambiance et une énigme lisible. Le frein principal n’est pas graphique : le partenaire qui attend ne sert à rien. Corrigez cela avant d’ajouter des salles.

Ouvrir `project.godot`, puis F5. Partie automatique : `godot --headless --path . res://tests/partie.tscn`.

## 1. Cohérence graphique et scénario

### Code couleur : trois couleurs vives, pas une de plus

| Sens | Couleur | Règle |
|---|---|---|
| Interactif, au repos | turquoise `#2fc7b0` | filet gravé, jamais une surface entière |
| Juste ou accompli | or `#ffc45e` | même gravure, qui change de couleur |
| Danger | braise `#ff5a1f` | dans les fentes, toujours avec un mouvement ou un son |

Tout le reste est en pierre, bronze, bois ou mousse. Les valeurs sont dans `scripts/palette.gd`.

### Remplacement des éléments provisoires

| Aujourd’hui | Devient | Fichier |
|---|---|---|
| Monstre en blocs et bandes | gardien de pierre brisé, yeux d’ambre seulement quand il repère le duo | `gardien.gd` |
| Dalle rose | grès gravé, anneau de bronze qui passe du turquoise à l’or | `sceau_duo.gd` |
| Cubes colorés | glyphes creusés, cadre de bronze patiné, arêtes usées | `glyphe.gdshader` |
| Triangles blancs, pics | pierre noircie, braises qui battent dans les fentes | `pierre.gdshader`, réglage `danger` |
| Disques et bandes des murs | médaillons gravés cerclés de bronze | idem |

`pierre.gdshader` projette la texture depuis le monde : aucun dépliage à faire, un simple bloc devient un mur. Il ne lit qu’une projection sur trois pour rester léger sur téléphone.

### Mini-scénario

J’ai gardé votre histoire plutôt que celle des « archéologues-voleurs » : dans le jeu, le duo **rapporte** l’idole à sa cité. Voler sept gemmes contredirait la fin. Léo et Maya peuvent remplacer Jaguar et Quetzal : ce ne sont que des noms.

- **Jaguar, la force.** Cinq cœurs, plus rapide. Il lit la pierre : poids, mécanismes, fissures.
- **Quetzal, l’air.** Trois cœurs, double saut. Elle lit la lumière : glyphes, reflets, ombres.
- **Pourquoi la porte réagit.** Les bâtisseurs ne croyaient pas une personne seule : « une main peut mentir, deux mains jurent ». Le temple écoute deux présences.
- **Pourquoi cet ordre.** Soleil, serpent, lune, jaguar : le jour tombe, le vent tourne, la lune monte, le jaguar marche. L’ordre raconte la nuit du temple.
- **Les sept jades.** Sept gardiens ont chacun laissé un masque, un par chapitre. Chaque masque ajoute une phrase à la même légende. Avec les sept, l’autel répond au lever du soleil.

### Raconter par le décor

1. **Ruines.** Deux paires d’empreintes dans la boue séchée. Une seule repart.
2. **Couloir.** Des dards anciens plantés à hauteur d’une seule épaule : quelqu’un est passé sans être couvert.
3. **Salle des glyphes.** Un cube usé par les mains, les autres presque neufs : on a cherché, puis abandonné.
4. **Sortie.** Deux silhouettes gravées, main dans la main. Leurs visages sont effacés.

### HUD portrait

- **Haut gauche :** cœurs en grand, puis jades et pièces. **Haut droite :** son et pause.
- **« Agir »** est effacé à 45 % quand il ne sert à rien. À portée, il devient or, grossit une fois et prend le nom du geste : « Tourner », « Prendre ».
- **« Attends »** devient « Viens » tant que le partenaire attend, et un anneau doré flotte au-dessus de lui.
- **Joystick flottant :** il naît sous le pouce gauche.
- **Pièces :** préférez « 45 » à « 45/46 » pendant la course. Le total va dans l’écran de fin.

## 2. Gameplay duo et sensations

### La boucle, environ 90 secondes

| Temps | Phase | Rôle du partenaire |
|---|---|---|
| 0 à 30 s | exploration libre, jade caché | montre du regard ce qui est proche |
| 30 à 55 s | passage rapide : pics, dards, lames | suit et passe au même rythme |
| 55 à 85 s | énigme à deux | tient un sceau ou éclaire |
| 85 à 90 s | récompense, porte, nouvelle vue | rejoint sans qu’on l’appelle |

**Règle contre les temps morts :** jamais plus de 6 secondes sans action utile. Si le trajet entre deux gestes dure plus, rapprochez-les.

### Mécanique 1 : le serment de pierre (`sceau_duo.gd`)

Deux dalles à tenir ensemble pendant 1,6 seconde. « Attends » pose le partenaire sur la sienne, « Changer » vous fait prendre l’autre. L’ancien chef **garde son poste**. Si quelqu’un lâche, la charge redescend lentement au lieu de repartir de zéro.

*Pour corser :* une dalle qui s’enfonce, puis deux dalles séparées par des lames.

### Mécanique 2 : le relais de braise (`braise.gd`)

Une seule flamme pour deux. Elle rend les glyphes lisibles autour d’elle. Courir la fait faiblir, **attendre la ravive**. « Changer » la lance au partenaire s’il est à moins de 7 mètres. Attendre devient donc un choix.

*Pour corser :* un courant d’air qui la souffle, puis un cube lisible seulement de loin.

### Retours

| Moment | Image | Caméra | Vibration | Son à prévoir |
|---|---|---|---|---|
| « Agir » disponible | bouton or | rien | rien | souffle léger |
| Cube tourné | poussière au socle | rien | 20 ms | pierre qui frotte |
| Cube juste | gravure or, frise allumée | rien | 45 ms | note, une par cube |
| Sceau en charge | anneau du turquoise à l’or | rien | rien | bourdon qui monte |
| Énigme résolue | silence 0,25 s, étincelles en cascade | regarde la porte 1,1 s | 25 ms par cube, puis 120 | accord complet |
| Coup reçu | arrêt sur image 60 ms | secousse 0,35 s | 60 ms | choc sourd |
| Relais de braise | flamme en cloche | rien | 30 ms | souffle |

La caméra ne prend jamais la main plus de 1,1 seconde et les commandes restent actives. Les sons ne sont pas fournis.

## 3. Le code du second document

Les bonnes idées sont reprises : gardien brisé, frise au-dessus de la porte, repère d’attente. **Ne collez pas les scripts tels quels :**

1. **Le shader ne compile pas.** `uniform float pulse_speed : float = 2.0;` est refusé par Godot 4.6. Écrire `uniform float pulse_speed = 2.0;`.
2. **Le compagnon passe devant.** Dans Godot, l’avant est `-Z` : `- basis.z * distance` le place face au héros. Il faut `+ basis.z`.
3. **« Attends » le fait partir.** Il marche 1,5 m plus loin, donc hors de la dalle où vous l’avez posé.
4. **« Changer » annule l’attente.** Le sceau à deux devient impossible.
5. **Pas de gravité** pour le compagnon : il flotte au bord d’une marche.
6. **Le shader fait briller toute la surface.** C’est l’effet « placeholder » que vous voulez supprimer.

## 4. Plan d’action

### Quick wins

- [ ] Appliquer `pierre.gdshader` aux murs, sols et pièges
- [ ] Remplacer toute couleur vive par `Palette`
- [ ] Brancher `Signaux` et le HUD : « Agir » contextuel, repère d’attente
- [ ] Activer `Retours` : vibration, poussière, étincelles

*Terminé quand :* une personne qui découvre le jeu trouve « Agir » sans explication.

### V1 jouable propre

- [ ] Énigme à quatre cubes, avec frise et porte
- [ ] Un sceau à deux et un relais de braise, chacun dans sa salle
- [ ] Personnages et gardien définitifs au format `.glb`, à la place des capsules et des blocs
- [ ] Sons du tableau ci-dessus

*Terminé quand :* trois personnes finissent la salle sans aide, en moins de deux minutes.

### V2

- [ ] Transition des ruines au temple : un `Tween` de 1,5 s sur la brume, la lumière et la musique, dans un sas de 6 m
- [ ] Animations : `AnimationTree`, pieds posés au sol, regard vers l’objet utile
- [ ] Caméra : recul en course, resserrement dans les couloirs
- [ ] Réglage mobile : viser 60 images par seconde, deux lumières dynamiques par salle au plus

## Ce qui est vérifié, ce qui ne l’est pas

- **Vérifié dans Godot 4.6 :** une partie automatique joue la salle en entier, du sceau à la porte.
- **Pas vérifié :** la fluidité sur un vrai téléphone, la vibration et le toucher réel.
- **Provisoire :** les héros sont des capsules et le gardien reste en blocs habillés de pierre.
- **Pas fourni :** les sons, les sept jades et les sauvegardes.

Textures de pierre et de sol : Poly Haven, licence CC0.
