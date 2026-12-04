# Database

Ce dossier contient la configuration locale PostgreSQL utilisée par le backend Spring Boot.

## Démarrage

Depuis la racine du projet :

```powershell
docker compose -f database/docker-compose.yml up -d postgres
```

Arrêt :

```powershell
docker compose -f database/docker-compose.yml down
```

Arrêt avec suppression des données locales :

```powershell
docker compose -f database/docker-compose.yml down -v
```

La configuration Docker Compose reste disponible avec ses propres valeurs par défaut :

- Base : `kbs`
- Utilisateur : `kbs`
- Mot de passe local : `kbs_local_dev_only`
- Port : `5432`

Pour la base `keina_group` créée avec PostgreSQL/pgAdmin 4, Spring Boot utilise `postgres` par défaut sur `127.0.0.1:5432/keina_group`. Fournissez le mot de passe PostgreSQL dans la variable d’environnement `DB_PASSWORD` au démarrage, sans l’écrire dans le dépôt.
