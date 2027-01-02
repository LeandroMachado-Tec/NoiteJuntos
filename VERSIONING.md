# Versionamento do APK (Noite Juntos)

Cada novo APK recebe uma nova versão no padrão:

```
3.5
3.5.1
3.5.2
...
3.5.9
3.6
3.6.1
...
3.6.9
3.7
...
```

- Depois de uma versão menor (ex.: `3.5`), os próximos builds recebem um
  sufixo de `.1` até `.9`.
- Ao chegar em `.9`, o próximo build é a próxima versão menor (`3.6`), sem `.0`.
- A versão fica em `android/app/build.gradle` (`versionName` e `versionCode`).
- `versionCode` = `major * 10000 + minor * 100 + patch`:
  - `3.5` → `30500`
  - `3.5.1` → `30501`
  - `3.5.9` → `30509`
  - `3.6` → `30600`
- O APK gerado é copiado com o nome **`NoiteJuntos <versão>.apk`** na pasta
  `android/app/build/outputs/apk-nomeado/` (ex.: `NoiteJuntos 3.5.1.apk`). A task
  `exportDebugApk` do Gradle faz essa cópia automaticamente ao rodar
  `assembleDebug`.

## Histórico

| Versão | versionCode | APK |
| --- | --- | --- |
| 3.2 | 302 | app-debug.apk |
| 3.3 | 303 | app-debug.apk |
| 3.4 | 304 | app-debug.apk |
| 3.5 | 30500 | app-debug.apk |
| 3.5.1 | 30501 | NoiteJuntos 3.5.1.apk |
