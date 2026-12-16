# Enregistrer les résultats du QCM dans Google Sheets

Le QCM envoie chaque passage à un script Google qui écrit dans une feuille Google Sheets.
Un étudiant déjà présent dans la feuille (même nom, filière et groupe, sans tenir compte des accents ni des majuscules) ne peut pas recommencer, quel que soit l'appareil.

## Mise en place (une seule fois, environ 5 minutes)

1. Créez une feuille Google Sheets vide, par exemple « QCM Android Flutter — Résultats ».
2. Dans la feuille, ouvrez **Extensions → Apps Script**.
3. Supprimez le contenu de `Code.gs` et collez à la place le contenu de [Code.gs](Code.gs). Enregistrez.
4. Cliquez sur **Déployer → Nouveau déploiement**.
   - Type : **Application Web**
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
5. Cliquez sur **Déployer** et autorisez l'accès à votre compte. Google affiche un avertissement « application non validée » : cliquez sur **Paramètres avancés → Accéder au projet**.
6. Copiez l'**URL de l'application Web** (elle se termine par `/exec`).
7. Dans `QCM Android et Flutter.html`, remplacez `const API="";` par `const API="https://script.google.com/macros/s/…/exec";`, puis poussez sur GitHub.

Tant que l'URL n'est pas renseignée, le QCM affiche « L'évaluation n'est pas encore ouverte » et le bouton de démarrage reste désactivé.

## Pendant l'évaluation

- L'onglet **Résultats** est créé automatiquement au premier passage.
- Une ligne apparaît dès qu'un étudiant commence (statut **En cours**), puis elle est complétée à la fin (statut **Terminé**, score, note sur 20, détail par cours).
- **Autoriser une nouvelle tentative** : supprimez la ligne de l'étudiant.
- **Fermer l'évaluation** : dans Apps Script, **Déployer → Gérer les déploiements**, puis archivez le déploiement.

## Si vous modifiez Code.gs

Faites **Déployer → Gérer les déploiements → Modifier (crayon) → Version : Nouvelle version**. L'URL reste la même.
