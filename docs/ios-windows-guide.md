# 윈도우에서 WAGIE iOS 준비하기

현재 단계: Apple Developer 멤버십 승인 대기 중. iOS 프로젝트와 **인증서 없는 시뮬레이터 빌드 검사**를 준비했다. 아직 아이폰 설치 파일(IPA)이나 App Store 배포가 아니다.

## 승인 기다리는 동안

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

## 아직 완료하지 않은 부분

- 현재는 `https://www.wagie.net`에 연결하는 온라인 테스트 셸이다. 웹을 감싼 빌드가 App Store 심사 통과를 보장하지 않는다. 배포용 패키징과 네이티브 기능 검토가 별도로 필요하다.
- iOS APNs/Firebase 푸시 연결은 아직 없다. 기존 Android 푸시 설정을 iOS 푸시로 사용할 수 없다.
- 인증서·실제 Team ID·배포 프로파일은 입력하지 않았다. GitHub Actions에 Apple 계정 비밀번호도 저장하지 않는다.
- 실제 iPhone 기기 테스트와 App Store 심사는 아직 진행하지 않았다.

참고: [Capacitor iOS](https://capacitorjs.com/docs/v8/ios), [GitHub의 Xcode 서명 안내](https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications).
