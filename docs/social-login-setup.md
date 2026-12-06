# WAGIE 소셜 로그인 연결

## 구현 범위와 현재 제한

- 웹: Google Identity Services 인증 후 기존 계정 검사 → 비밀번호 계정은 비밀번호 인증 후 명시적 연결. Apple은 Firebase 팝업 인증.
- iOS: 기존 SignInWithApple 플러그인 경로 유지. Google는 아직 네이티브 브리지가 없으므로 웹뷰에 OAuth를 띄우지 않고 안내한다. Google의 네이티브 로그인은 별도 구현·새 빌드·기기 테스트가 필요하다.
- 이메일 가입 유지. 소셜 인증 후 처음 온 사용자는 `/signup?social=1`에서 닉네임·연락처·약관 절차를 마쳐야 한다. 인증만으로 멤버십이나 관리자 권한이 생기지 않는다.
- 외부 제공자 실제 로그인은 사용자 본인 계정·동의 화면으로 테스트해야 한다. 단위 테스트 통과가 실제 로그인 검증을 대신하지 않는다.

## Google (웹)

Firebase Authentication → Sign-in method → Google 활성화. 현재 프로젝트는 활성화되어 있다.
설정 → Authorized domains에 `www.wagie.net`, `wagie.net`을 확인한다.
Google Cloud OAuth 동의 화면의 앱 이름·지원 이메일·게시 상태도 확인한다.
Google Identity Services 사용을 위해 Firebase Google 제공자에 설정된 OAuth 웹 클라이언트의 **승인된 JavaScript 원본**에 `https://www.wagie.net`과 `https://wagie.net`이 있어야 한다. Firebase의 Authorized domains와 별도 설정이다. 로컬 테스트는 실제 포트를 포함한 원본을 별도로 등록한다.
Google 버튼은 Firebase `signInWithPopup`을 호출하지 않는다. 서버는 Google 액세스 토큰의 클라이언트 대상과 만료를 검사한 뒤 Google userinfo로 소유자를 확인한다. 기존 비밀번호 계정이 발견되면 Firebase 로그인/계정 변경 없이 비밀번호 인증을 요구한다. 비밀번호 인증 성공 후에만 `linkWithCredential`로 Google을 연결한다. 이미 Google이 연결된 계정은 검증된 Google subject로 기존 UID에 로그인한다. 미연결 Apple 계정 등은 자동 병합하지 않는다.
인증 토큰과 연결 대기 정보는 메모리에만 보관하며 로그/스토리지에 저장하지 않는다. 기존에 제거된 비밀번호는 복원할 수 없으므로 사용자가 재설정 메일에서 새 비밀번호를 정해야 한다. Apple 제공자는 별도 기존 동작이며 이 변경이 Apple의 자동 연결 정책까지 방지한다고 간주하지 않는다.
브라우저 팝업을 차단하면 오류 안내가 표시된다. 네이티브 웹뷰에서 Google OAuth 웹페이지를 직접 열지 않는다.

## Apple

Firebase Authentication → Sign-in method에 Apple 제공자 등록 필요. 확인 당시 등록되어 있지 않았다.
Apple Developer에서 Sign in with Apple을 켠 App ID와 웹용 Services ID를 구성한다.
웹 도메인 `www.wagie.net` / `wagie.net`과 Firebase 반환 URL `https://wagchat-e17ae.firebaseapp.com/__/auth/handler`를 등록한다.
Firebase Apple 설정에 Services ID, Team ID, Apple Key ID, 전용 Sign in with Apple 키를 입력한다.
실제 로그인 검증 후 Vercel 서버 환경 변수 `APPLE_SIGN_IN_ENABLED=true`를 추가하고 재배포해야 버튼이 활성화된다. Google은 기본 활성화이며 `GOOGLE_SIGN_IN_ENABLED=false`로 비활성화할 수 있다.
App Store Connect 업로드용 API 키와 Sign in with Apple 키는 다른 용도이므로 재사용하지 않는다.
iOS App ID/entitlement/프로비저닝 프로필에도 Sign in with Apple이 필요하다. 기존 빌드에 플러그인이 없으면 새 빌드를 설치한다.
Apple 이메일 릴레이, 계정 삭제 시 Apple 토큰 철회 요구도 출시 전 기기에서 확인해야 한다.

## 확인할 흐름

기존 계정 재로그인 / 신규 계정 추가 정보 / 동의 취소 / 팝업 차단 / 잘못된 state / 제공자 설정 누락 / 같은 이메일 계정 충돌 / 닉네임 충돌 후 재시도 / 개인정보 처리방침 / 소셜 계정 재인증과 삭제.
Firestore 한도 초과 시 인증 제공자 성공과 별개로 프로필 저장·조회가 실패할 수 있다. 한도 오류를 로그인 비밀번호 오류로 안내하지 않는다.
