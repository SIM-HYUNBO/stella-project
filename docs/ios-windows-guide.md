# 윈도우에서 WAGIE iOS 준비하기

현재 단계: Apple Developer 멤버십 활성화와 `com.WAGIE.app` 등록을 확인했고, App Store Connect에 WAGIE 앱을 생성했다(앱 ID `6843371992`). 시뮬레이터 빌드는 통과했으며, 기기용 서명과 TestFlight 업로드 연결을 준비 중이다. 아직 App Store 배포가 아니다.

## 인증서 없이 빌드 확인하기

1. GitHub 저장소의 **Actions → iOS build check**를 연다.
2. 자동 실행이 없으면 **Run workflow → main → Run workflow**를 누른다.
3. 초록 체크가 나오면 Xcode 컴파일이 통과한 것이다.
4. 실패하면 실행 결과의 빨간 단계를 열어 오류를 확인한다. 빌드 로그도 Artifacts에 저장된다.

macOS 실행 환경은 GitHub가 제공한다. 이 노트북에 Xcode를 설치할 필요는 없다. Actions의 계정별 포함 사용량과 과금 설정을 확인할 수 있다.

결과물 `WAGIE-iOS-Simulator-...`는 **Mac의 iOS Simulator 전용**이다. 아이폰에 설치할 수 없고, App Store Connect에 업로드할 수 없다.

## 프로젝트 구조

- `ios/App/App.xcodeproj`: Xcode 프로젝트
- `ios/App/App/Info.plist`: 카메라·마이크·사진 사용 목적
- `ios/App/CapApp-SPM`: Capacitor와 플러그인의 Swift Package Manager 의존성
- `.github/workflows/ios-build.yml`: macOS 빌드 검사
- `scripts/prepare-ios.mjs`: 플랫폼 동기화, Windows 경로 정리, 앱 버전 반영
- `scripts/update-ios-icon.ps1`: 기존 앱 아이콘을 iOS용 1024px RGB 이미지로 복사

윈도우 또는 Codespaces에서 `npm ci --ignore-scripts` 후 `npm run ios:sync`로 프로젝트를 동기화할 수 있다. Xcode 컴파일은 macOS에서만 실행된다.

## 멤버십 승인 후 이어갈 순서

1. developer.apple.com/account에서 멤버십 활성화를 확인한다. 이미 결제했다면 다시 결제하지 않는다.
2. 앱 식별자를 Apple에 등록한다. 현재 프로젝트 식별자는 `com.WAGIE.app`이며 등록 가능 여부를 먼저 확인한다.
3. App Store Connect에 앱을 만든다.
4. 배포 인증서·프로비저닝 프로파일·App Store Connect API 연결을 준비한다.
5. 인증서나 `.p8` 키는 GitHub Actions Secrets에만 저장한다. 코드나 채팅에 올리지 않는다.
6. 서명된 기기용 빌드와 TestFlight 업로드용 워크플로를 별도로 추가한다.
7. TestFlight에서 아이폰으로 로그인·사진·카메라·통화·음성을 확인한다.
8. 개인정보 공개, 스크린샷, 심사용 계정과 앱 설명을 준비해 심사를 제출한다.

## Windows에서 TestFlight 업로드 준비

`.github/workflows/ios-testflight.yml`은 **main에서 수동으로만 실행**한다. 공개 출시나 외부 베타 심사를 자동 제출하지 않고 서명된 빌드를 업로드한다. Codemagic의 오픈소스 CLI를 GitHub macOS 러너에서 사용하며 Codemagic 계정은 필요 없다.

저장소 Settings → Secrets and variables → Actions → New repository secret에 아래 네 항목을 저장한다. 키 원문은 채팅·코드·커밋에 넣지 않는다.

| Secret 이름 | 값 |
| --- | --- |
| `APP_STORE_CONNECT_ISSUER_ID` | Apple의 팀 키 화면 상단 Issuer ID |
| `APP_STORE_CONNECT_KEY_IDENTIFIER` | WAGIE Upload 팀 키의 Key ID |
| `APP_STORE_CONNECT_PRIVATE_KEY` | 다운로드한 `.p8` 파일 전체 내용(시작·끝 줄 포함) |
| `CERTIFICATE_PRIVATE_KEY` | 아래 명령으로 만드는 배포 인증서용 RSA 개인키 전체 내용 |

```powershell
node scripts/create-ios-certificate-key.mjs
```

결과 파일은 `output/ios/signing/certificate-key.pem`이다. 이미 존재하면 새로 생성하지 않는다. Apple API 키와 별개이며, 같은 키를 계속 재사용해야 불필요한 인증서 생성을 피할 수 있다. 파일은 Git에서 제외된다. 개인키를 저장하면 이 저장소의 Actions 작업이 Apple의 서명·업로드 권한을 사용할 수 있으므로 저장소 관리자와 workflow 변경 권한을 신뢰할 수 있는 사람에게만 둔다.

설정 완료 후 Actions → **iOS TestFlight upload** → Run workflow → main을 선택한다. 최초 실행에서만 배포 인증서·프로파일 생성 허용(`create_signing`)을 켠다. 이 옵션은 Apple Developer 계정에 실제 서명 자원을 만든다. 이후에는 끄고 기존 자원을 사용한다. 기존 인증서는 자동 폐기하지 않는다. 키 권한 또는 인증서 수 제한으로 실패하면 로그의 해당 원인을 해결한 뒤 새 실행을 시작한다.

성공 후 App Store Connect → WAGIE → TestFlight에서 Apple의 빌드 처리가 끝나기를 기다린다. 암호화 설문과 내부 테스트 그룹을 설정한 후 아이폰의 TestFlight 앱으로 설치한다. IPA 파일만 내려받아서 일반 아이폰에 직접 설치하는 방식은 아니다. 현재 웹 연결형 앱의 기능과 푸시를 기기에서 검증한 뒤 공개 심사를 별도로 준비한다.

참고: [CLI의 GitHub Actions 연결 예시](https://blog.codemagic.io/deploy-your-app-to-app-store-with-codemagic-cli-tools-and-github-actions/), [서명 파일 생성·다운로드 옵션](https://github.com/codemagic-ci-cd/cli-tools/blob/master/docs/app-store-connect/fetch-signing-files.md).

## 아직 완료하지 않은 부분

- 현재는 `https://www.wagie.net`에 연결하는 온라인 테스트 셸이다. 웹을 감싼 빌드가 App Store 심사 통과를 보장하지 않는다. 배포용 패키징과 네이티브 기능 검토가 별도로 필요하다.
- iOS APNs/Firebase 푸시 연결은 아직 없다. 기존 Android 푸시 설정을 iOS 푸시로 사용할 수 없다.
- 인증서·실제 Team ID·배포 프로파일은 입력하지 않았다. GitHub Actions에 Apple 계정 비밀번호도 저장하지 않는다.
- 실제 iPhone 기기 테스트와 App Store 심사는 아직 진행하지 않았다.

참고: [Capacitor iOS](https://capacitorjs.com/docs/v8/ios), [GitHub의 Xcode 서명 안내](https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications).
