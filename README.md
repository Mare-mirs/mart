# ✝ Gloria — Application de Musique Catholique

Application mobile React Native (Expo) pour stocker, écouter et lire les paroles de vos chansons catholiques.

---

## Fonctionnalités

- 🎵 **Bibliothèque personnelle** — stockage local sur l'appareil
- 📂 **Import de fichiers** — MP3, AAC, M4A depuis votre téléphone
- ▶️ **Lecteur audio complet** — play/pause, slider, avance/retour 15s
- 📝 **Paroles** — affichage pendant la lecture
- ❤️ **Favoris** — marquez vos chansons préférées
- 🗂️ **Catégories** — Messe, Psaumes, Cantiques, Noël, Marie
- 🔍 **Recherche** — par titre, artiste ou paroles

---

## Installation

### Prérequis
- [Node.js](https://nodejs.org) 18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/) : `npm install -g expo-cli`
- Application **Expo Go** sur votre téléphone (Android ou iOS)

### Démarrage

```bash
# 1. Entrez dans le dossier
cd gloria

# 2. Installez les dépendances
npm install

# 3. Lancez l'application
npx expo start
```

Scannez le QR code avec **Expo Go** (Android) ou l'app Appareil Photo (iOS).

---

## Structure du projet

```
gloria/
├── App.js                        # Point d'entrée
├── app.json                      # Config Expo
├── src/
│   ├── screens/
│   │   ├── HomeScreen.js         # Accueil + recherche
│   │   ├── CategoriesScreen.js   # Grille des catégories
│   │   ├── AddSongScreen.js      # Importer une chanson
│   │   ├── FavoritesScreen.js    # Chansons favorites
│   │   ├── ProfileScreen.js      # Stats + paramètres
│   │   └── SongDetailScreen.js   # Lecteur plein écran + paroles
│   ├── components/
│   │   ├── SongItem.js           # Ligne de chanson
│   │   └── MiniPlayer.js         # Lecteur compact (barre du bas)
│   ├── store/
│   │   ├── LibraryContext.js     # Gestion de la bibliothèque (AsyncStorage)
│   │   └── PlayerContext.js      # Lecture audio (expo-av)
│   ├── navigation/
│   │   └── MainNavigator.js      # Navigation (tabs + stack)
│   └── utils/
│       └── theme.js              # Couleurs, polices, espacements
```

---

## Comment ajouter une chanson

1. Appuyez sur l'onglet **+** (Ajouter)
2. Appuyez sur **"Sélectionner un fichier audio"** → choisissez un MP3/AAC
3. Remplissez le titre, l'artiste, la catégorie
4. (Optionnel) Collez les paroles dans le champ prévu
5. Appuyez sur **"Ajouter à la bibliothèque"**

---

## Build (APK Android)

```bash
# Installer EAS CLI
npm install -g eas-cli

# Configurer
eas build:configure

# Build APK
eas build -p android --profile preview
```

---

## Technologies

| Outil | Rôle |
|---|---|
| React Native + Expo | Framework mobile |
| expo-av | Lecture audio |
| expo-document-picker | Sélection de fichiers |
| expo-file-system | Stockage des fichiers MP3 |
| AsyncStorage | Sauvegarde des métadonnées |
| React Navigation | Navigation entre écrans |
