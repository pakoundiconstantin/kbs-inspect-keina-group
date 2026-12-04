# KEINA GROUP – KBS Inspect

Application web de contrôle des équipements de sécurité incendie.

## Architecture

- `frontend/` : React, TypeScript, TanStack Start.
- `backend/` : API Java 21 / Spring Boot, sessions sécurisées et rôles.
- `database/` : configuration PostgreSQL locale; Flyway gère le schéma.

## Démarrage local (Windows)

1. Démarrez PostgreSQL et vérifiez que la base `keina_group` existe.
2. Dans un terminal PowerShell, démarrez l’API. Le mot de passe PostgreSQL est demandé sans être affiché :

   ```powershell
   cd "C:\Users\PC\Documents\projet keina group\studio-spark-professionnel-main\keina_group\backend"
   $secure = Read-Host "Mot de passe PostgreSQL" -AsSecureString
   $env:DB_PASSWORD = [System.Net.NetworkCredential]::new("", $secure).Password
   $env:KBS_COOKIE_SECURE = "false"
   .\start-backend.ps1
   ```

3. Dans un second terminal, démarrez le frontend :

   ```powershell
   cd "C:\Users\PC\Documents\projet keina group\studio-spark-professionnel-main\keina_group\frontend"
   .\start-frontend.ps1
   ```

4. Ouvrez `http://127.0.0.1:5173/inscription`, créez un compte technicien avec une adresse email professionnelle et un mot de passe d’au moins 8 caractères. L’inscription ouvre directement une session.

5. Après une inspection, choisissez **Valider et finaliser**. Le rapport PDF est téléchargé automatiquement et envoyé immédiatement à l’adresse interne configurée. Il reste aussi disponible dans **Mes rapports** (`/rapports`); chaque technicien ne voit que ses propres rapports.

6. L’envoi automatique du PDF à l’adresse interne configurée (`pakoundiconstantin@gmail.com` par défaut) nécessite les paramètres SMTP de l’entreprise. Définissez-les dans le terminal backend avant son démarrage :

   ```powershell
   $env:KBS_SMTP_HOST = "smtp.exemple.com"
   $env:KBS_SMTP_PORT = "587"
   $env:KBS_SMTP_USERNAME = "compte-email"
   $env:KBS_SMTP_PASSWORD = "mot-de-passe-ou-mot-de-passe-application"
   $env:KBS_REPORT_FROM = "adresse-expediteur@exemple.com"
   $env:KBS_REPORT_RECIPIENT = "adresse-interne@exemple.com"
   ```

   Sans configuration SMTP, les rapports restent téléchargeables et leur envoi est marqué **en attente** dans l’historique. Ne partagez pas le mot de passe SMTP et ne le stockez pas dans le code.

Les comptes sont créés par les techniciens via `/inscription`; l’administrateur ne crée pas de compte dans l’application et reçoit les rapports par email. Les mots de passe sont stockés avec BCrypt; le backend utilise des cookies de session `HttpOnly` et une protection CSRF. N’exposez pas ce serveur local à Internet. En production, utilisez HTTPS (`KBS_COOKIE_SECURE=true`), une configuration SMTP dédiée et des secrets gérés hors du code.

## Préparation de la production

- Utilisez un VPS Linux avec Java 21, Node.js compatible avec Vite 8, PostgreSQL et un reverse proxy HTTPS. Servez l’interface et l’API sous le même domaine, en redirigeant `/api` vers le backend.
- Configurez `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `KBS_COOKIE_SECURE=true` et `KBS_CORS_ALLOWED_ORIGINS` pour votre domaine. Gardez le port de l’API accessible uniquement depuis le reverse proxy.
- Pour conserver les photos hors de la base PostgreSQL, créez un bucket **privé** OVHcloud Object Storage compatible S3 et une clé d’application limitée à ce bucket. Définissez côté backend `KBS_PHOTO_STORAGE_ENDPOINT` (URL S3 de la région du bucket), `KBS_PHOTO_STORAGE_REGION`, `KBS_PHOTO_STORAGE_BUCKET`, `KBS_PHOTO_STORAGE_ACCESS_KEY` et `KBS_PHOTO_STORAGE_SECRET_KEY`. Ne mettez jamais ces clés dans le frontend ou dans le dépôt. Les rapports PDF lisent les photos privées via le backend.
- Configurez également les paramètres SMTP de production pour l’envoi des rapports. Les migrations Flyway, dont celle ajoutant l’identifiant anti-doublon des synchronisations, s’exécutent au démarrage du backend.

Les formulaires et les photos d’un brouillon sont enregistrés dans IndexedDB sur l’appareil du technicien. Une validation hors connexion est mise en attente puis synchronisée avec le même identifiant lors du retour du réseau; le backend évite ainsi de créer deux rapports si la réponse du serveur s’est perdue. Les brouillons non synchronisés ne sont pas encore partagés entre appareils et seront perdus si les données du navigateur sont effacées. Le technicien doit avoir ouvert son inspection avant la coupure réseau; le fonctionnement hors connexion après fermeture ou actualisation de l’application nécessite encore une application installable avec son interface mise en cache.

## État fonctionnel

- Le catalogue centralisé permet de rechercher par nom, description ou code, et les six catégories ouvrent un parcours d’inspection enregistrable.
- Le parcours RIA utilise son référentiel et ses mesures; les autres catégories consignent des contrôles qualitatifs sans déclarer de conformité normative.
- Les seuils de référentiel sont marqués non validés par défaut. Les exemples du premier schéma ne sont pas utilisés pour déclarer une conformité.
- Les PDF sont téléchargés lors de la finalisation et envoyés automatiquement par email si le SMTP est configuré. Sans SMTP, leur statut indique clairement que l’envoi est en attente.
- Les photos des rapports sont conservées dans le bucket privé configuré et intégrées aux PDF; sans configuration Object Storage, une inspection qui comporte des photos ne peut pas être finalisée.

Voir `backend/README.md` pour les routes et la sécurité, et `database/README.md` pour PostgreSQL.
