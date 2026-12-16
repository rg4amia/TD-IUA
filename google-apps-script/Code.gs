/**
 * QCM Android et Flutter — enregistrement des résultats dans Google Sheets.
 * Une ligne par étudiant (clé = nom + filière + groupe, sans accents ni casse).
 * Un étudiant déjà présent dans la feuille ne peut pas recommencer.
 * Pour autoriser une nouvelle tentative : supprimer sa ligne dans la feuille.
 */
const FEUILLE = 'Résultats';
const ENTETES = ['Clé', 'Nom et prénoms', 'Filière', 'Groupe', 'Début', 'Fin', 'Statut',
  'Score', 'Total', 'Note /20', 'Répondues', 'Durée (min)', 'Détail par cours', 'Code', 'Jeton', 'Navigateur'];
const COL = Object.fromEntries(ENTETES.map((h, i) => [h, i]));

function feuille_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(FEUILLE);
  if (!sh) {
    sh = ss.insertSheet(FEUILLE);
    sh.appendRow(ENTETES);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, ENTETES.length).setFontWeight('bold');
  }
  return sh;
}

// Normalise pour comparer : « Kouassi  Aya » == « KOUASSI aya », accents ignorés.
function cle_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Texte saisi par l'étudiant : longueur bornée, pas d'injection de formule.
function texte_(s, max) {
  s = String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sh = feuille_();
    const lignes = sh.getDataRange().getValues();

    if (d.action === 'start') {
      const nom = texte_(d.nom, 80), fil = texte_(d.fil, 60), grp = texte_(d.grp, 30);
      if (!cle_(nom) || !cle_(fil) || !cle_(grp)) return json_({ ok: false, error: 'champs' });
      const cle = [cle_(nom), cle_(fil), cle_(grp)].join('|');
      for (let i = 1; i < lignes.length; i++) {
        if (lignes[i][COL['Clé']] === cle) return json_({ ok: false, error: 'deja', statut: lignes[i][COL['Statut']] });
      }
      const jeton = Utilities.getUuid();
      const ligne = new Array(ENTETES.length).fill('');
      ligne[COL['Clé']] = cle; ligne[COL['Nom et prénoms']] = nom; ligne[COL['Filière']] = fil;
      ligne[COL['Groupe']] = grp; ligne[COL['Début']] = new Date(); ligne[COL['Statut']] = 'En cours';
      ligne[COL['Jeton']] = jeton; ligne[COL['Navigateur']] = texte_(d.ua, 200);
      sh.appendRow(ligne);
      return json_({ ok: true, token: jeton });
    }

    if (d.action === 'finish') {
      for (let i = 1; i < lignes.length; i++) {
        if (lignes[i][COL['Jeton']] !== d.token) continue;
        if (lignes[i][COL['Statut']] === 'Terminé') return json_({ ok: true, deja: true });
        const total = Number(d.total) || 0, score = Math.max(0, Math.min(total, Number(d.score) || 0));
        const r = lignes[i].slice();
        r[COL['Fin']] = new Date(); r[COL['Statut']] = 'Terminé';
        r[COL['Score']] = score; r[COL['Total']] = total;
        r[COL['Note /20']] = total ? Math.round(200 * score / total) / 10 : 0;
        r[COL['Répondues']] = Number(d.rep) || 0;
        r[COL['Durée (min)']] = Number(d.duree) || 0;
        r[COL['Détail par cours']] = texte_(d.detail, 300);
        r[COL['Code']] = texte_(d.code, 20);
        sh.getRange(i + 1, 1, 1, r.length).setValues([r]);
        return json_({ ok: true });
      }
      return json_({ ok: false, error: 'jeton' });
    }

    return json_({ ok: false, error: 'action' });
  } catch (err) {
    return json_({ ok: false, error: 'serveur', detail: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, service: 'QCM Android et Flutter' });
}
