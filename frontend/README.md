# Frontend

Application React + TypeScript de KBS Inspect.

```powershell
cd frontend
npm install
npm run dev
```

Le frontend appelle l'API Spring via le proxy Vite `/api`. Avant de démarrer le frontend, démarrez PostgreSQL et l'API sur le port `8080`. L'API doit disposer d'un compte créé via la page `/initialisation`; le mot de passe est vérifié côté serveur.

Commandes disponibles :

- `npm run dev` : démarrer le serveur de développement
- `npm run build` : compiler le frontend
- `npm run test` : exécuter les tests
- `npm run lint` : vérifier le code
