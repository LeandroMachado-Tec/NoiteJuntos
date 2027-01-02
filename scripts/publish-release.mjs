#!/usr/bin/env node
/**
 * Publica uma versão do app nas Releases do GitHub.
 *
 * Uso:
 *   npm run release:android
 *   npm run release:android -- --version 3.5.1 --skip-build
 *   npm run release:android -- --version 3.5.2 --allow-dirty
 *
 * O script:
 *   1. lê a versão de android/app/build.gradle (ou de --version);
 *   2. lê o resumo público em releases/<versão>.md (ou de --notes);
 *   3. gera o site, sincroniza o Capacitor e compila o APK de release (a menos
 *      que --skip-build seja usado);
 *   4. cria/atualiza a tag v<versão> e a Release "Noite Juntos <versão>";
 *   5. envia o APK como "NoiteJuntos <versão>.apk".
 *
 * Token: variável GITHUB_TOKEN/GH_TOKEN ou, no Windows, a credencial do GitHub
 * já salva pelo Git Credential Manager. O token nunca é impresso.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OWNER = 'LeandroMachado-Tec';
const REPO = 'NoiteJuntos';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

function fail(message) {
  console.error(`\nERRO: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const options = { skipBuild: false, allowDirty: false, version: '', apk: '', notes: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--skip-build') options.skipBuild = true;
    else if (arg === '--allow-dirty') options.allowDirty = true;
    else if (arg === '--version') options.version = argv[++i] ?? '';
    else if (arg.startsWith('--version=')) options.version = arg.slice('--version='.length);
    else if (arg === '--apk') options.apk = argv[++i] ?? '';
    else if (arg.startsWith('--apk=')) options.apk = arg.slice('--apk='.length);
    else if (arg === '--notes') options.notes = argv[++i] ?? '';
    else if (arg.startsWith('--notes=')) options.notes = arg.slice('--notes='.length);
    else if (arg === '--help' || arg === '-h') {
      console.log('Uso: npm run release:android -- [--version X.Y.Z] [--apk caminho] [--notes caminho] [--skip-build] [--allow-dirty]');
      process.exit(0);
    } else {
      fail(`Opção desconhecida: ${arg}`);
    }
  }
  return options;
}

function readGradleVersion() {
  const file = path.join(ROOT, 'android', 'app', 'build.gradle');
  if (!existsSync(file)) return { version: '', code: '' };
  const source = readFileSync(file, 'utf8');
  const name =
    source.match(/def\s+appVersionName\s*=\s*["']([^"']+)["']/)?.[1] ??
    source.match(/versionName\s+["']([^"']+)["']/)?.[1] ??
    '';
  const code = source.match(/versionCode\s+(\d+)/)?.[1] ?? '';
  return { version: name.trim(), code: code.trim() };
}

function run(command, args, cwd = ROOT) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  });
}

function runCapture(command, args, cwd = ROOT, extra = {}) {
  return execFileSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    env: process.env,
    ...extra,
  });
}

function readGitHubToken() {
  for (const key of ['GITHUB_TOKEN', 'GH_TOKEN']) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }

  if (process.platform === 'win32') {
    try {
      const ps = `
$code = @'
using System;
using System.Runtime.InteropServices;
public static class NjCred {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct CREDENTIAL {
    public uint Flags; public uint Type; public string TargetName; public string Comment;
    public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
    public uint CredentialBlobSize; public IntPtr CredentialBlob;
    public uint Persist; public uint AttributeCount; public IntPtr Attributes;
    public string TargetAlias; public string UserName;
  }
  [DllImport("advapi32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern bool CredRead(string target, uint type, uint reservedFlag, out IntPtr credentialPtr);
  [DllImport("advapi32.dll", SetLastError=true)]
  public static extern void CredFree(IntPtr cred);
  public static string Read(string target) {
    IntPtr ptr;
    if (!CredRead(target, 1, 0, out ptr)) return "";
    try {
      var c = Marshal.PtrToStructure<CREDENTIAL>(ptr);
      byte[] bytes = new byte[c.CredentialBlobSize];
      Marshal.Copy(c.CredentialBlob, bytes, 0, bytes.Length);
      return System.Text.Encoding.Unicode.GetString(bytes);
    } finally { CredFree(ptr); }
  }
}
'@
Add-Type -TypeDefinition $code
[NjCred]::Read('git:https://github.com')
`;
      const encoded = Buffer.from(ps, 'utf16le').toString('base64');
      const output = runCapture('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-EncodedCommand',
        encoded,
      ]);
      const match = output.match(/gh[pousr]_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+/);
      if (match) return match[0];
    } catch {
      // segue para a próxima forma de obter o token
    }
  }

  try {
    const output = runCapture('git', ['credential', 'fill'], ROOT, {
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
      input: 'protocol=https\nhost=github.com\n\n',
    });
    const line = output.split(/\r?\n/).find((item) => item.startsWith('password='));
    if (line && line.length > 'password='.length) return line.slice('password='.length);
  } catch {
    // sem credencial
  }

  fail(
    'Token do GitHub não encontrado. Defina a variável GITHUB_TOKEN (com permissão de repositório) ou faça login pelo Git Credential Manager.',
  );
}

const options = parseArgs(process.argv.slice(2));
const gradleInfo = readGradleVersion();
const version = (options.version || gradleInfo.version).trim();
if (!/^\d+\.\d+(?:\.\d+)?$/.test(version)) {
  fail('Não foi possível determinar a versão. Use --version 3.5.2 ou ajuste appVersionName no build.gradle.');
}
if (options.version && gradleInfo.version && options.version !== gradleInfo.version) {
  console.warn(
    `\nAviso: --version ${options.version} difere de appVersionName (${gradleInfo.version}) no build.gradle.`,
  );
}
const tag = `v${version}`;
const assetName = `NoiteJuntos ${version}.apk`;
const notesPath = path.resolve(ROOT, options.notes || path.join('releases', `${version}.md`));
if (!existsSync(notesPath)) {
  fail(`Resumo da versão não encontrado em ${path.relative(ROOT, notesPath)}. Crie o arquivo com as novidades públicas.`);
}
const notes = readFileSync(notesPath, 'utf8').trim();
if (!notes) fail('O resumo da versão está vazio.');

const status = runCapture('git', ['status', '--porcelain']).trim();
if (status && !options.allowDirty) {
  fail('Há alterações não commitadas. Faça o commit antes de publicar (ou use --allow-dirty para ignorar).');
}

if (!options.skipBuild) {
  run('npm', ['run', 'build']);
  run('npx', ['cap', 'sync', 'android']);
  const gradleCommand = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
  run(gradleCommand, ['assembleRelease', '--no-daemon', '--console=plain'], path.join(ROOT, 'android'));
}

const apkPath = options.apk
  ? path.resolve(process.cwd(), options.apk)
  : path.join(ROOT, 'android', 'app', 'build', 'outputs', 'apk-nomeado', assetName);
if (!existsSync(apkPath)) {
  fail(`APK não encontrado em ${apkPath}. Rode sem --skip-build ou informe --apk.`);
}
const apkSize = statSync(apkPath).size;
if (apkSize < 1024 * 1024) fail(`O APK em ${apkPath} parece pequeno demais (${apkSize} bytes).`);

// A tag v<versão> é criada pela própria API do GitHub ao publicar a Release
// (não é preciso fazer push de tag pelo git, o que poderia pedir login interativo).
const token = readGitHubToken();
const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': `NoiteJuntos-release/${version}`,
};

async function apiRequest(url, { method = 'GET', body, extraHeaders = {} } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      ...headers,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...extraHeaders,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`${method} ${url} respondeu ${response.status}: ${text.slice(0, 400)}`);
  }
  if (response.status === 204) return null;
  return response.json();
}

async function main() {
  const releaseTitle = `Noite Juntos ${version}`;
  let release = null;
  const existing = await fetch(`${API}/releases/tags/${encodeURIComponent(tag)}`, { headers });
  if (existing.status === 200) {
    release = await existing.json();
  } else if (existing.status !== 404) {
    const text = await existing.text().catch(() => '');
    throw new Error(`Consulta da Release respondeu ${existing.status}: ${text.slice(0, 400)}`);
  }

  if (!release) {
    console.log(`\nCriando Release ${tag}…`);
    release = await apiRequest(`${API}/releases`, {
      method: 'POST',
      body: {
        tag_name: tag,
        target_commitish: 'main',
        name: releaseTitle,
        body: notes,
        draft: false,
        prerelease: false,
        make_latest: 'true',
      },
    });
  } else {
    console.log(`\nAtualizando Release ${tag}…`);
    release = await apiRequest(`${API}/releases/${release.id}`, {
      method: 'PATCH',
      body: {
        name: releaseTitle,
        body: notes,
        draft: false,
        prerelease: false,
        make_latest: 'true',
      },
    });
  }

  for (const asset of release.assets ?? []) {
    if (asset.name === assetName) {
      console.log(`Removendo anexo antigo ${asset.name}…`);
      await apiRequest(`${API}/releases/assets/${asset.id}`, { method: 'DELETE' });
    }
  }

  // O GitHub troca espaços por pontos no nome do arquivo (name). O label mantém
  // o nome bonito "NoiteJuntos <versão>.apk" na página da Release.
  const uploadUrl =
    `${String(release.upload_url).replace(/\{.*\}$/, '')}` +
    `?name=${encodeURIComponent(assetName)}&label=${encodeURIComponent(assetName)}`;
  console.log(`\nEnviando ${assetName} (${(apkSize / (1024 * 1024)).toFixed(2)} MB)…`);
  const data = readFileSync(apkPath);
  const uploadResponse = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Length': String(data.length),
    },
    body: data,
  });
  if (!uploadResponse.ok) {
    const text = await uploadResponse.text().catch(() => '');
    throw new Error(`Upload do APK respondeu ${uploadResponse.status}: ${text.slice(0, 400)}`);
  }
  const uploaded = await uploadResponse.json();
  console.log(`\nRelease publicada: ${release.html_url}`);
  console.log(`APK: ${uploaded.browser_download_url ?? assetName}`);
  console.log(`Versão: ${version} (${releaseTitle})`);
}

main().catch((error) => {
  console.error(`\nERRO: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
