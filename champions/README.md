# 🤖 Dossier des Champions (Migré)

## ⚠️ IronFortress a été intégré au Backend

Le champion **IronFortress** a été migré du modèle "serveur autonome" au modèle "intégré au backend".

### Ancien Modèle ❌
- `IronFortress.js` : Script Node.js autonome
- Se connectait directement à `wss://24hc26.haum.org/ws`
- Créait son propre serveur/équipe
- Processus séparé du backend

### Nouveau Modèle ✅
- `IronFortress` : Classe TypeScript (`/backend/src/champions/IronFortress.ts`)
- S'exécute **dans le processus backend**
- S'attache à une instance `Vessel` existante
- Partage l'infrastructure WebSocket du backend existant
- Lancé via variable d'environnement : `CHAMPION_AI=ironfortress`

## 📁 Nouvelle Structure

```
/backend/src/champions/
└── IronFortress.ts          # Champion intégré (NEW)
```

## 🚀 Comment Lancer

**Sur Windows (PowerShell) :**
```powershell
.\run-ironfortress.ps1
```

**Sur Linux/Mac (Bash) :**
```bash
./run-ironfortress.sh
```

**Ou directement :**
```bash
cd backend
export CHAMPION_AI=ironfortress
npm run dev
```

## 📖 Documentation

Voir [CHAMPION_GUIDE.md](../CHAMPION_GUIDE.md) pour la documentation complète.

## 🗑️ Fichiers Obsolètes

Le fichier `IronFortress.js` dans ce dossier n'est plus utilisé et peut être supprimé :
- ❌ `IronFortress.js` (ancien serveur autonome)
- ❌ `package.json` et `package-lock.json` (dépendances du serveur autonome)

Ces fichiers peuvent être conservés à titre historique ou pour référence.
