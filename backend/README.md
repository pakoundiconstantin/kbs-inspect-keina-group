# KBS Inspect API

API Java 21 / Spring Boot avec PostgreSQL et migrations Flyway.

## Lancement local

Depuis `backend/`, fournissez le mot de passe PostgreSQL par variable d’environnement :

```powershell
$env:DB_PASSWORD = "mot-de-passe-postgresql"
.\start-backend.ps1
```

Les techniciens créent leur propre compte via `/inscription`. Aucun compte administrateur n’est créé dans l’application.

## Authentification et rôles

- Les comptes applicatifs sont des comptes techniciens; l’administrateur reçoit les rapports par email.
- Les mots de passe sont hachés avec BCrypt.
- L’authentification utilise une session serveur via cookie `HttpOnly`, la protection CSRF et SameSite `Lax`.
- `POST /api/v1/inspections` est réservé aux techniciens; l’identité est dérivée du compte connecté, pas du corps de la requête.
- Les référentiels et le catalogue nécessitent une session.
- Le parcours RIA utilise un référentiel; les contrôles qualitatifs des autres catégories sont enregistrés sans seuil ni conformité normative par défaut.
- À la finalisation d’une inspection, le backend tente immédiatement d’envoyer le rapport PDF à l’adresse configurée par `KBS_REPORT_RECIPIENT`.

Routes principales :

- Public : `GET /api/v1/health`, `GET /api/v1/auth/csrf`, `GET /api/v1/auth/needs-setup`, `POST /api/v1/auth/login`, `POST /api/v1/auth/register`.
- Session : `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`.
- Technicien connecté : `GET /api/v1/equipments`, `GET /api/v1/referentials`, `POST /api/v1/inspections`.
L’envoi email requiert une configuration SMTP (`KBS_SMTP_HOST`, `KBS_SMTP_USERNAME`, `KBS_SMTP_PASSWORD`) ainsi qu’une adresse de réception. Si l’envoi échoue, l’état `PENDING` ou `FAILED` est visible dans l’historique des rapports.

Pour la production, configurer `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `KBS_CORS_ALLOWED_ORIGINS`, un secret de session géré hors dépôt et HTTPS (`KBS_COOKIE_SECURE=true`). Ne réutilisez pas les paramètres locaux.

Pour la conservation des photos de constat, créez un bucket **privé** OVHcloud Object Storage compatible S3 et fournissez au processus backend :

- `KBS_PHOTO_STORAGE_ENDPOINT` : URL S3 régionale du bucket;
- `KBS_PHOTO_STORAGE_REGION` : code de région utilisé par le endpoint;
- `KBS_PHOTO_STORAGE_BUCKET` : nom du bucket;
- `KBS_PHOTO_STORAGE_ACCESS_KEY` et `KBS_PHOTO_STORAGE_SECRET_KEY` : clés gardées dans le gestionnaire de secrets du serveur, limitées au bucket.

Les objets sont privés et leurs clés ne sont jamais exposées dans l’interface. Le backend contrôle la propriété du rapport avant de générer un PDF qui lit les photos dans Object Storage. Si le stockage n’est pas configuré, la finalisation d’une inspection comportant des photos retourne une erreur explicite; les inspections sans photos restent disponibles.

Les brouillons du frontend sont sauvegardés dans IndexedDB sur l’appareil et une inspection validée sans réseau est mise en file d’attente. À la reconnexion, l’écran Équipements relance la synchronisation; l’identifiant de soumission empêche les doublons en cas de réponse réseau perdue. Les données en attente ne sont pas répliquées sur un autre appareil.
