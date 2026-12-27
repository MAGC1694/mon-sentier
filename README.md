# Mon sentier

Carnet de santé et d'activités, en français, pensé pour le téléphone. Une seule page, sans compte ni serveur.

- Les données restent sur l'appareil. Rien n'est envoyé ailleurs.
- « Mes données » permet de faire une copie du carnet et de la remettre.
- « Importer un programme » lit du texte, Excel, CSV, un calendrier (.ics), Word ou PDF, sans rien envoyer.
- L'app fonctionne hors connexion après la première ouverture.

## Installer sur iPhone

Ouvrir la page dans Safari ou Chrome, toucher Partager, puis « Sur l'écran d'accueil ».

## Modifier

L'app est dans `index.html` et la lecture des programmes importés dans `lecture.js`. Après un changement à `lecture.js`, augmenter `?v=` dans `index.html` et dans `sw.js`. Après un changement aux polices ou aux icônes, augmenter le numéro dans `sw.js` (`mon-sentier-3`).

Polices : Kalam et Nunito, sous licence SIL Open Font License. Lecture des PDF : PDF.js (Mozilla), licence Apache 2.0.
