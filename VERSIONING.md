# Versionamento e publicação do APK (Noite Juntos)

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
```

- Depois de uma versão menor (ex.: `3.5`), os próximos builds recebem um
  sufixo de `.1` até `.9`.
- Ao chegar em `.9`, o próximo build é a próxima versão menor (`3.6`), sem `.0`.
- A versão do app fica em `android/app/build.gradle` (`versionName` e `versionCode`).
  A versão do site fica em `package.json` (`version`) e é injetada no build.
- `versionCode` = `major * 10000 + minor * 100 + patch`:
  - `3.5` → `30500`
  - `3.5.1` → `30501`
  - `3.5.2` → `30502`
  - `3.5.9` → `30509`
  - `3.6` → `30600`

## Nome do APK

- `assembleDebug` copia o APK para `android/app/build/outputs/apk-nomeado/NoiteJuntos <versão>.apk` (task `exportDebugApk`).
- `assembleRelease` copia o APK assinado para o mesmo caminho (task `exportReleaseApk`).
- O nome usado nas Releases é sempre **`NoiteJuntos <versão>.apk`**.

## Publicando uma versão no GitHub

O projeto Android fica fora do repositório (regra do `.gitignore`), então o APK é
gerado e publicado localmente com o script `scripts/publish-release.mjs`:

1. Atualize a versão em `android/app/build.gradle` e em `package.json`.
2. Crie `releases/<versão>.md` com um resumo **público, curto e simples** das
   novidades (sem detalhes internos ou informações confidenciais).
3. Faça commit e push das mudanças do site/repositório na `main`.
4. Rode:

   ```bash
   npm run release:android
   ```

   O script confere se o repositório está limpo, roda `npm run build`,
   `npx cap sync android` e `gradlew assembleRelease`, cria a tag `v<versão>`,
   cria/atualiza a Release **Noite Juntos <versão>** no GitHub com o texto de
   `releases/<versão>.md` e envia o APK como anexo.

   Opções úteis:
   - `--version 3.5.1`: publica uma versão específica.
   - `--skip-build`: não compila de novo; usa o APK já existente.
   - `--apk <caminho>`: envia um APK específico.
   - `--allow-dirty`: permite publicar com alterações não commitadas.

   O token vem de `GITHUB_TOKEN`/`GH_TOKEN` ou, no Windows, da credencial do
   GitHub já salva pelo Git Credential Manager. O token nunca é impresso.

### Como o app se atualiza

- No Android, o app consulta a última Release pública em
  `https://api.github.com/repos/LeandroMachado-Tec/NoiteJuntos/releases/latest`
  ao abrir (e também pelo botão **Ajustes → Verificar atualização**).
- Se a versão da Release for maior que a instalada e houver um `.apk` anexado,
  o app mostra as novidades e o botão **Atualizar agora**.
- Ao confirmar, o app baixa o APK em segundo plano para o próprio cache, confere
  que é do mesmo aplicativo e de uma versão mais nova, e abre o instalador do
  Android. O sistema sempre pede a confirmação do usuário antes de instalar.
- Por isso, só publique uma Release depois que o APK com a versão nova já
  contiver o verificador de atualizações (a partir da 3.5.2).

## Histórico

| Versão | versionCode | APK |
| --- | --- | --- |
| 3.2 | 302 | app-debug.apk |
| 3.3 | 303 | app-debug.apk |
| 3.4 | 304 | app-debug.apk |
| 3.5 | 30500 | app-debug.apk |
| 3.5.1 | 30501 | NoiteJuntos 3.5.1.apk |
| 3.5.2 | 30502 | NoiteJuntos 3.5.2.apk |
| 3.5.3 | 30503 | NoiteJuntos 3.5.3.apk |
