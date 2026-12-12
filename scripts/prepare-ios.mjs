import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(resolve(root,"ios/App/App.xcodeproj/project.pbxproj"))) throw Error("The iOS project is missing. Run npx cap add ios --packagemanager SPM first.");
const sync = spawnSync(process.execPath,[resolve(root,"node_modules/@capacitor/cli/bin/capacitor"),"sync","ios"],{cwd:root,stdio:"inherit"});
if (sync.status !== 0) process.exit(sync.status || 1);
const nativeConfig = JSON.parse(readFileSync(resolve(root, "ios/App/App/capacitor.config.json"), "utf8"));
if (!nativeConfig.packageClassList?.includes("SignInWithApple")) {
  throw Error("SignInWithApple is missing from the generated iOS Capacitor configuration.");
}
// Windows-generated Swift paths must also work on GitHub's macOS runners.
const spm = resolve(root,"ios/App/CapApp-SPM/Package.swift");
writeFileSync(spm,readFileSync(spm,"utf8").replaceAll("\\","/"));
const pkg = JSON.parse(readFileSync(resolve(root,"package.json"),"utf8"));
if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) throw Error("Use a three-part app version.");
const project = resolve(root,"ios/App/App.xcodeproj/project.pbxproj");
writeFileSync(project,readFileSync(project,"utf8").replace(/MARKETING_VERSION = [^;]+;/g,`MARKETING_VERSION = ${pkg.version};`));
console.log(`iOS project ready: WAGIE ${pkg.version}. Build with Xcode on macOS.`);
