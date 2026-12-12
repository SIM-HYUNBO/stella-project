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

signed_app="output/ios/testflight/archive/App.xcarchive/Products/Applications/App.app"
if [[ ! -d "$signed_app" ]]; then
  signed_app=$(find output/ios/testflight/archive -path '*/Products/Applications/App.app' -type d -print -quit)
fi
if [[ -z "$signed_app" ]]; then
  echo "Could not locate the signed WAGIE app to verify Apple sign-in capability." >&2
  exit 1
fi
codesign -d --entitlements :- "$signed_app" > "$signing_dir/app-entitlements.plist"
if [[ "$(/usr/libexec/PlistBuddy -c 'Print :com.apple.developer.applesignin:0' "$signing_dir/app-entitlements.plist")" != "Default" ]]; then
  echo "The signed WAGIE app is missing its Sign in with Apple entitlement." >&2
  exit 1
fi

