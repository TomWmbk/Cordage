# Cordage

Application responsive de gestion d’activité pour cordeurs de raquettes.

## Fonctionnalités

- comptes privés pour cordeurs ;
- suivi des poses, paiements et retours ;
- carnet clients : coordonnées, historique, tension habituelle et reste dû ;
- catalogue de cordages en stock ;
- historique, filtres, statistiques et export CSV ;
- interface claire/sombre adaptée au mobile.

L’espace joueur est désactivé pour cette version. Il n’est ni proposé à l’inscription, ni accessible publiquement.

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

### Sauvegardes

Sur le VPS, planifiez une sauvegarde quotidienne de la base :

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
