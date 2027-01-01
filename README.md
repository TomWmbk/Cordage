# Cordage

Application responsive de gestion d’activité pour cordeurs de raquettes.

## Fonctionnalités

- comptes privés pour cordeurs ;
- suivi des poses, paiements et retours ;
- carnet clients : coordonnées, historique, tension habituelle et reste dû ;
- stock de bobines au mètre : chaque raquette faite retire la longueur réglée pour son sport (Paramètres → Longueurs de cordage), montants et travers séparés pour un hybride ;
- même encadré d’activité sur le dashboard, les stats et l’app Android : période, sport, état des raquettes, bénéfice et solde à encaisser ;
- bobines consommées par période (en bobines, en mètres, par cordage ou par mois) et état de chaque bobine achetée, dans les stats ;
- alertes de stock : seuil général et seuil par cordage (Paramètres → Alertes de stock), affichées sur le plan de travail et envoyées par e-mail si on le souhaite ;
- export CSV ;
- espace client : suivi des raquettes et demandes de cordage ;
- interface claire/sombre adaptée au mobile.

Une pose est décomptée du solde du client et comptée « à encaisser » dès son entrée au plan de travail, qu’elle soit faite, rendue ou non. Ses étapes suivent toujours l’ordre fait, rendu, payé. Un trop-perçu règle automatiquement ses autres raquettes : le total à encaisser est donc identique sur le dashboard, les stats et la page Clients.

## Installation locale

Prérequis : Node.js 22 ou ultérieur.

```bash
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run dev
```

Remplacez impérativement `AUTH_SECRET` dans `.env` par une valeur longue et aléatoire avant tout déploiement.

## Mise en production

Cette version utilise SQLite : déployez-la dans un conteneur unique avec un volume persistant. Les plateformes à système de fichiers éphémère ou plusieurs instances en parallèle ne conviennent pas sans migrer la base vers PostgreSQL.

```bash
export AUTH_SECRET="$(openssl rand -base64 48)"
export NEXTAUTH_URL="https://votre-domaine.fr"
docker compose -f docker-compose.prod.yml up -d --build
```

Placez le conteneur derrière un reverse proxy HTTPS et contrôlez l’état de l’application via `/api/health`. Le limiteur des tentatives de connexion est volontairement local au processus ; utilisez un stockage partagé avant de passer à plusieurs instances. Il identifie le client par la dernière adresse de `X-Forwarded-For` : le reverse proxy doit l’ajouter (`proxy_add_x_forwarded_for` sous nginx).

Chaque push sur `main` lance les vérifications puis, si elles passent, le déploiement sur le VPS (`.github/workflows/deploy.yml`). Les pull requests lancent uniquement les vérifications.

### E-mails

Quand une pose est marquée faite, le client reçoit « Votre raquette est prête » s'il a une adresse e-mail dans sa fiche. Les réponses arrivent sur l'adresse du cordeur. L'envoi passe par l'API transactionnelle de [Brevo](https://www.brevo.com) :

1. créez un compte Brevo, vérifiez le domaine d'envoi (enregistrements DNS fournis par Brevo) et créez une clé API ;
2. sur le VPS, ajoutez `BREVO_API_KEY` et `MAIL_FROM` (par exemple `notifications@votre-domaine.fr`) au fichier `.env` du dossier de l'application, à côté d'`AUTH_SECRET` : `docker compose` le relit à chaque déploiement, contrairement à un `export` fait dans votre terminal.

Sans ces variables, rien n'est envoyé : en développement, l'e-mail s'affiche dans la console.

### Sauvegardes

Chaque déploiement sauvegarde la base avant d’appliquer les migrations, et s’arrête si la sauvegarde échoue. En plus, planifiez sur le VPS une sauvegarde quotidienne :

```bash
crontab -e
# 0 3 * * * /home/ubuntu/Cordage/scripts/backup-db.sh >> /home/ubuntu/cordage-backups/backup.log 2>&1
```

Le script produit une copie cohérente (`VACUUM INTO`) compressée dans `~/cordage-backups` et garde 30 jours (`KEEP_DAYS`). Une sauvegarde restée sur le VPS ne protège pas d’une panne du serveur : rapatriez-la ailleurs, par exemple depuis votre ordinateur :

```bash
rsync -av ubuntu@votre-vps:cordage-backups/ ~/cordage-backups/
```

Pour restaurer, arrêtez l’application, remplacez la base du volume puis redémarrez :

```bash
gunzip -k cordage-AAAA-MM-JJ-HHMM.db.gz
docker compose -f docker-compose.prod.yml stop app
docker compose -f docker-compose.prod.yml cp cordage-AAAA-MM-JJ-HHMM.db app:/app/data/cordage.db
# docker cp crée le fichier en root : on le rend à l’utilisateur de l’application
docker compose -f docker-compose.prod.yml run --rm --no-deps -u root --entrypoint chown app nextjs:nodejs /app/data/cordage.db
docker compose -f docker-compose.prod.yml start app
```

## Vérification

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
npm audit
```

## Stack

Next.js 16, React 19, TypeScript, Prisma, SQLite, NextAuth, Tailwind CSS et Recharts.
