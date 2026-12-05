#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?Run this script on a temporary GitHub macOS runner}"
: "${BUILD_NUMBER:?Build number is required}"
node scripts/check-ios-signing.mjs

signing_dir="$RUNNER_TEMP/wagie-ios-signing"
keychain_path="$RUNNER_TEMP/wagie-signing.keychain-db"
# Xcode 16+ only resolves provisioning profiles from this location at archive time,
# so profiles must be fetched straight here rather than into a throwaway staging dir.
profiles_dir="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$signing_dir/certificates" "$profiles_dir" output/ios/testflight/ipa

create_args=()
if [[ "${ALLOW_CREATE_SIGNING:-false}" == true ]]; then
  create_args+=(--create)
fi

# Credentials are read from environment variables, never command-line literals.
app-store-connect fetch-signing-files com.WAGIE.app \
  --type IOS_APP_STORE --strict-match-identifier \
  --certificates-dir "$signing_dir/certificates" \
  --profiles-dir "$profiles_dir" \
  "${create_args[@]:+"${create_args[@]}"}"

keychain initialize --path "$keychain_path"
keychain add-certificates --path "$keychain_path" --certificate "$signing_dir/certificates/*.p12"
xcode-project use-profiles \
  --project ios/App/App.xcodeproj \
  --profile "$profiles_dir/*.mobileprovision" \
  --archive-method app-store \
  --export-options-plist "$signing_dir/export.plist"

xcode-project build-ipa \
  --project ios/App/App.xcodeproj \
  --scheme App --config Release \
  --archive-xcargs "CURRENT_PROJECT_VERSION=$BUILD_NUMBER" \
  --archive-directory output/ios/testflight/archive \
  --ipa-directory output/ios/testflight/ipa \
  --export-options-plist "$signing_dir/export.plist" \
  --disable-xcpretty

