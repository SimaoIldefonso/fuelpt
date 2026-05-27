# FuelPT — Mobile

React Native + Expo (TypeScript) app for FuelPT.
See the [root README](../README.md) for the full project overview.

## Stack

- React Native 0.81 + Expo SDK 54 + TypeScript 5.9
- React Navigation 7 (stack + tabs)
- Zustand (client state) + TanStack Query (server state)
- React Hook Form + Zod (typed forms)
- Reanimated 4, expo-camera, expo-barcode-scanner
- @react-native-voice/voice (STT), react-native-health (HealthKit)
- axios with JWT interceptors

## Layout

```
src/
├── screens/        # UI screens (Today, Log, Coach, Progress, Profile, Onboarding, …)
├── navigation/     # Root + Main tab navigators
├── components/     # Reusable UI
├── services/       # axios client, HealthKit bridge, speech recognition
├── hooks/          # useDashboard, useHealthKit, useFoods, useMealItems, …
├── store/          # Zustand stores (auth, nutrition, onboarding)
├── design/         # Design tokens, light + dark theme
└── types/
```

## Run locally

```bash
npm install
cp .env.example .env              # point EXPO_PUBLIC_API_URL at your backend
npx expo start
```

Scan the QR code with Expo Go on your iPhone, or press `i` for the iOS simulator on macOS.

## Configuration

Only one env var, exposed to the JS bundle:

| Key                    | Purpose                              |
| ---------------------- | ------------------------------------ |
| `EXPO_PUBLIC_API_URL`  | Base URL of the FuelPT FastAPI server |
