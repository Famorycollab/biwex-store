# 🛒 Biwex Store
### Plateforme e-commerce et chaîne DevOps automatisée

> **Projet académique DevOps** · ISG Sousse — 3 LIG · 2026–2027
>
> **Réalisé par :** Famory TOURÉ & Abdoul TRAORÉ

---

## 1. Présentation

**Biwex Store** est une application e-commerce de matériel informatique développée avec **Python, Flask et SQLAlchemy**, et une base de données **SQLite**.

Le dépôt met en œuvre une chaîne **CI/CD** avec **GitHub, Jenkins et Docker** afin d’automatiser la validation du code, les tests de l’application, les contrôles de sécurité et la préparation des versions.

```text
Pull Request → validation Jenkins → intégration sur dev → release par tag
```

### Fonctionnalités de l’application

* **Catalogue :** 38 produits classés en 7 catégories (Smartphones, PC Portables, Audio, Gaming, TV, Tablettes, Accessoires), affichés par pages de 12 articles.
* **Recherche et filtres :** recherche par mot-clé et tri par catégorie.
* **Parcours d’achat :** panier, calcul du total et simulation de commande.
* **Comptes :** inscription, connexion et espace d’administration avec mots de passe hachés.
* **Supervision :** `/health` vérifie la disponibilité de l’application ; `/api/products` expose le catalogue au format JSON.

---

## 2. Gestion des branches Git

Pour travailler à deux sans casser le code principal, nous avons utilisé plusieurs branches :

* `main` : la branche de production, **protégée** sur GitHub (personne ne peut faire de `push` direct dessus, il faut obligatoirement passer par une Pull Request).
* `dev` : la branche d'intégration où on regroupe notre travail validé.
* `feature/famory-toure` : ma branche de travail (Dockerfile multi-stage, catalogue, Pipeline Dev avec parallélisation).
* `feature/abdoul-traore` : la branche de mon binôme (Pipeline PR, Pipeline Tag, API JSON, Docker Compose).
* **Tags (`vX.Y.Z`) :** pour marquer les versions officielles du projet (`v1.0.0` jusqu'à `v1.6.0`).

---

## 3. Conteneurisation avec Docker

Pour que l'application tourne de la même façon sur n'importe quelle machine, nous avons écrit un **Dockerfile Multi-Stage** (en 2 étapes) :
1. **Étape 1 (`builder`) :** on crée un environnement virtuel et on installe les bibliothèques de `requirements.txt`.
2. **Étape 2 (image finale) :** on repart d'une image `python:3.11-slim` propre et on copie uniquement les bibliothèques prêtes et le code du site.

### Ce que ça apporte
* **Image plus légère :** on passe d'environ **800 Mo à ~180 Mo**.
* **Sécurité :** le conteneur utilise un utilisateur simple `appuser` et jamais `root` (si quelqu'un attaque le site, il n'a pas les droits administrateur).
* **Serveur web de production :** on utilise **Gunicorn** sur le port `5000` au lieu du serveur de test de Flask.

---

## 4. Les 4 Pipelines Jenkins

Nous utilisons le principe **Pipeline-as-Code** : les étapes de Jenkins sont écrites dans des fichiers directement enregistrés dans Git :

| Pipeline | Fichier | Quand il se lance | Ce qu'il fait |
| :--- | :--- | :--- | :--- |
| **Pipeline 1 — PR** | `Jenkinsfile-PR` | Toutes les 2 minutes pour chaque PR découverte par le Multibranch Pipeline | Vérifie la cible, construit l'image et lance le smoke test sur le port `5011`. |
| **Pipeline 2 — Dev** | `Jenkinsfile` | Toutes les 2 minutes, même sans changement sur `dev` | Construit en **parallèle** sur **Python 3.11** et **Python 3.12**, teste sur le port `5002` et sauvegarde les rapports. |
| **Pipeline 3 — Release** | `Jenkinsfile-Tag` | Toutes les 2 minutes pour chaque tag découvert ; les tags déjà publiés sont ignorés | Vérifie le format SemVer, construit une nouvelle release une seule fois par tag et archive `release-manifest.txt`. |
| **Pipeline 4 — Sécurité** | `Jenkinsfile-Nightly-Security` | Toutes les 2 minutes, même sans changement SCM | Vérifie la syntaxe Python, `requirements.txt`, la sécurité du Dockerfile et la base de données. |

### Détection automatique dans Jenkins

Chaque Jenkinsfile utilise `cron('H/2 * * * *')` pour programmer des builds toutes les deux minutes, même sans changement. Jenkins décale légèrement l'heure avec `H` pour répartir les exécutions. Les builds ne démarrent que lorsqu'un exécuteur Jenkins est disponible ; comme certains pipelines durent plus de deux minutes, la file d'attente peut augmenter.

Les déclencheurs du Jenkinsfile ne suffisent pas à configurer les jobs Jenkins : chaque job doit aussi pointer vers le dépôt et vers le bon fichier. Utilisez cette configuration :

| Job Jenkins | Type et configuration SCM |
| :--- | :--- |
| Dev | **Pipeline from SCM**, branche `*/dev`, Script Path `Jenkinsfile`. |
| PR | **Multibranch Pipeline**, découverte des PR GitHub ciblant `dev`, Script Path `Jenkinsfile-PR`. Configurez aussi un scan périodique toutes les 2 minutes (ou un webhook) pour découvrir les nouvelles PR. |
| Release | **Multibranch Pipeline séparé**, découverte des tags `v*`, Script Path `Jenkinsfile-Tag`. Configurez aussi un scan périodique toutes les 2 minutes (ou un webhook) ; les publications déjà réussies sont ignorées par le Jenkinsfile. |
| Sécurité | **Pipeline from SCM**, branche à auditer (par exemple `*/dev`), Script Path `Jenkinsfile-Nightly-Security`. |

Configurez l'URL du dépôt et les identifiants GitHub dans Jenkins. Faites une première exécution manuelle de chaque job Pipeline pour enregistrer les déclencheurs ; pour PR et tags, activez aussi le scan Multibranch ou un webhook. Les exécutions répétées peuvent encombrer la file Jenkins : surveillez la capacité des agents et l'historique des builds.

Chaque pipeline suit les **6 stages** du sujet :  
`1. Checkout` → `2. Setup` → `3. Build Docker` → `4. Run Docker` → `5. Smoke Test` → `6. Archive Artifacts` + nettoyage automatique du conteneur de test à la fin (`post { always }`), tout en gardant le cache Docker pour que les prochains builds soient rapides (~30 secondes).

---

## 5. Smoke Test et Archivage

* Le script `scripts/smoke_test.py` envoie une requête HTTP sur le conteneur démarré par Jenkins :
  * S'il reçoit le code **HTTP 200** avec du HTML → **PASSED** (`sys.exit(0)`), l'étape devient verte.
  * Sinon → **FAILED** (`sys.exit(1)`), Jenkins arrête le pipeline et bloque la fusion.
* À la fin, Jenkins sauvegarde les rapports (`pipeline-report.txt`, `smoke-test.txt`, `release-manifest.txt`, `security-audit-report.txt`) avec une **empreinte MD5** (`fingerprint: true`) pour prouver qu'ils n'ont pas été modifiés.

---

## 6. Lancer le projet sur son PC

### Avec Docker Compose
```bash
git clone https://github.com/Famorycollab/biwex-store.git
cd biwex-store
docker compose up --build -d
```
Le site s'ouvre sur `http://localhost:5000` (et `/health` sur `http://localhost:5000/health`).

### En Python direct
```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

### Lancer les tests
```bash
pytest tests/
python scripts/smoke_test.py http://127.0.0.1:5000/
```
